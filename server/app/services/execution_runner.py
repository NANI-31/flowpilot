from datetime import UTC, datetime

from bson import ObjectId
from pymongo.errors import PyMongoError

from app.core.constants import ApprovalStatus, ExecutionStatus
from app.graph.checkpointer import load_execution_checkpoint, save_execution_checkpoint
from app.graph.workflow_graph import compiled_flowpilot_graph
from app.services.audit_service import record_audit_log


async def run_execution_graph(
    db,
    execution_id: str,
    organization_id: str,
    state: dict,
) -> dict:
    """Invoke the compiled LangGraph orchestrator and persist checkpoints/approvals."""
    await db["workflowExecutions"].update_one(
        {"_id": execution_id, "organizationId": organization_id},
        {"$set": {"status": ExecutionStatus.RUNNING.value, "updatedAt": datetime.now(UTC)}},
    )

    try:
        final_state = await compiled_flowpilot_graph.ainvoke(
            state,
            config={"configurable": {"db": db}, "recursion_limit": 60},
        )
    except (PyMongoError, RuntimeError, ValueError, TypeError, KeyError) as exc:
        error_state = dict(state)
        error_state["status"] = ExecutionStatus.FAILED.value
        error_state["error_message"] = str(exc)
        await save_execution_checkpoint(db, execution_id, organization_id, error_state)
        return error_state

    await save_execution_checkpoint(db, execution_id, organization_id, final_state)

    if final_state.get("status") == ExecutionStatus.AWAITING_APPROVAL.value:
        pending = final_state.get("pending_approval") or {}
        existing_pending = await db["approvalRequests"].find_one(
            {
                "organizationId": organization_id,
                "executionId": execution_id,
                "stepIndex": pending.get("step_index", 0),
                "status": ApprovalStatus.PENDING.value,
            }
        )
        if not existing_pending:
            approval_id = ObjectId()
            await db["approvalRequests"].insert_one(
                {
                    "_id": approval_id,
                    "organizationId": organization_id,
                    "executionId": execution_id,
                    "workflowName": final_state.get("workflow_name", ""),
                    "stepIndex": pending.get("step_index", 0),
                    "toolName": pending.get("tool_name", ""),
                    "proposedArgs": pending.get("proposed_args", {}),
                    "riskReason": pending.get("risk_reason", "Approval required."),
                    "status": ApprovalStatus.PENDING.value,
                    "decidedBy": None,
                    "decisionNote": None,
                    "decidedAt": None,
                    "createdAt": datetime.now(UTC),
                }
            )
            await record_audit_log(
                db,
                organization_id=organization_id,
                actor_id=final_state["actor_id"],
                execution_id=execution_id,
                event_type="approval_requested",
                details={
                    "approvalId": str(approval_id),
                    "stepIndex": pending.get("step_index", 0),
                    "toolName": pending.get("tool_name", ""),
                },
            )

    return final_state


async def create_execution_record(
    db,
    workflow_doc: dict,
    version_doc: dict,
    current_user: dict,
    input_payload: dict,
    budget: dict,
    use_llm: bool,
) -> tuple[str, dict]:
    """Create a workflowExecutions document and initial LangGraph FlowState."""
    now = datetime.now(UTC)
    execution_id = str(ObjectId())
    org_id = current_user["organizationId"]

    initial_state = {
        "execution_id": execution_id,
        "organization_id": org_id,
        "actor_id": current_user["id"],
        "actor_role": current_user["role"],
        "workflow_id": str(workflow_doc["_id"]),
        "workflow_slug": workflow_doc["slug"],
        "workflow_name": workflow_doc["name"],
        "system_prompt": version_doc["systemPrompt"],
        "input_payload": input_payload,
        "allowed_tools": list(workflow_doc["allowedTools"]),
        "approval_required_tools": list(workflow_doc.get("approvalRequiredTools", [])),
        "budget": budget,
        "use_llm": use_llm,
        "steps_used": 0,
        "tool_calls_used": 0,
        "tokens_used": 0,
        "plan": None,
        "current_step_index": 0,
        "step_results": [],
        "status": ExecutionStatus.QUEUED.value,
        "pending_approval": None,
        "approval_decision": "",
        "error_message": None,
        "final_report": None,
        "injection_flagged": False,
    }

    await db["workflowExecutions"].insert_one(
        {
            "_id": execution_id,
            "organizationId": org_id,
            "workflowId": str(workflow_doc["_id"]),
            "workflowName": workflow_doc["name"],
            "version": version_doc["version"],
            "status": ExecutionStatus.QUEUED.value,
            "inputPayload": input_payload,
            "plan": None,
            "budget": budget,
            "currentStepIndex": 0,
            "stepsUsed": 0,
            "toolCallsUsed": 0,
            "tokensUsed": 0,
            "checkpointState": initial_state,
            "finalReport": None,
            "errorMessage": None,
            "createdAt": now,
            "updatedAt": now,
        }
    )

    await record_audit_log(
        db,
        organization_id=org_id,
        actor_id=current_user["id"],
        execution_id=execution_id,
        event_type="run_started",
        details={"workflowSlug": workflow_doc["slug"], "version": version_doc["version"]},
    )

    return execution_id, initial_state


async def prepare_resume_after_approval(
    db,
    approval_doc: dict,
    decision: str,
    note: str,
    reviewer_id: str,
) -> dict | None:
    """Record reviewer decision and return resumed FlowState if approved."""
    now = datetime.now(UTC)
    org_id = approval_doc["organizationId"]
    execution_id = approval_doc["executionId"]

    await db["approvalRequests"].update_one(
        {"_id": approval_doc["_id"], "organizationId": org_id},
        {
            "$set": {
                "status": decision,
                "decidedBy": reviewer_id,
                "decisionNote": note,
                "decidedAt": now,
            }
        },
    )

    await record_audit_log(
        db,
        organization_id=org_id,
        actor_id=reviewer_id,
        execution_id=execution_id,
        event_type="approval_decided",
        details={
            "approvalId": str(approval_doc["_id"]),
            "decision": decision,
            "note": note,
            "toolName": approval_doc["toolName"],
        },
    )

    checkpoint = await load_execution_checkpoint(db, execution_id, org_id)
    if checkpoint is None:
        return None

    if decision == ApprovalStatus.REJECTED.value:
        checkpoint["status"] = ExecutionStatus.REJECTED.value
        checkpoint["approval_decision"] = ApprovalStatus.REJECTED.value
        checkpoint["error_message"] = note or f"Rejected by reviewer for tool '{approval_doc['toolName']}'."
        await save_execution_checkpoint(db, execution_id, org_id, checkpoint)
        return None

    checkpoint["approval_decision"] = ApprovalStatus.APPROVED.value
    checkpoint["status"] = ExecutionStatus.RUNNING.value
    checkpoint["error_message"] = None
    await save_execution_checkpoint(db, execution_id, org_id, checkpoint)
    return checkpoint


async def prepare_replay_state(
    db,
    execution_doc: dict,
    actor_id: str,
    actor_role: str,
) -> dict:
    """Restore a failed or halted execution checkpoint for safe idempotent replay."""
    org_id = execution_doc["organizationId"]
    execution_id = execution_doc["_id"]
    checkpoint = await load_execution_checkpoint(db, execution_id, org_id)
    if not checkpoint:
        checkpoint = {
            "execution_id": execution_id,
            "organization_id": org_id,
            "actor_id": actor_id,
            "actor_role": actor_role,
            "workflow_id": execution_doc["workflowId"],
            "workflow_name": execution_doc["workflowName"],
            "input_payload": execution_doc["inputPayload"],
            "budget": execution_doc["budget"],
            "current_step_index": execution_doc.get("currentStepIndex", 0),
            "steps_used": execution_doc.get("stepsUsed", 0),
            "tool_calls_used": execution_doc.get("toolCallsUsed", 0),
            "tokens_used": execution_doc.get("tokensUsed", 0),
            "step_results": [],
        }

    checkpoint["actor_id"] = actor_id
    checkpoint["actor_role"] = actor_role
    checkpoint["status"] = ExecutionStatus.RUNNING.value
    checkpoint["error_message"] = None
    checkpoint["approval_decision"] = ""

    await save_execution_checkpoint(db, execution_id, org_id, checkpoint)
    await record_audit_log(
        db,
        organization_id=org_id,
        actor_id=actor_id,
        execution_id=execution_id,
        event_type="replayed",
        details={"resumedFromStep": checkpoint.get("current_step_index", 0)},
    )
    return checkpoint
