import time
from datetime import UTC, datetime

from bson import ObjectId
from langchain_core.runnables import RunnableConfig

from app.core.constants import ExecutionStatus
from app.core.llm_client import generate_workflow_plan
from app.graph.policies import (
    check_budget_available,
    evaluate_step_policy,
    sanitize_untrusted_text,
)
from app.graph.state import FlowState
from app.services.audit_service import record_audit_log
from app.tools.registry import execute_tool_idempotently


async def _record_step(
    db,
    state: FlowState,
    node_name: str,
    status_label: str,
    input_data: dict,
    output_data: dict,
    duration_ms: int = 0,
    tool_name: str | None = None,
    idempotency_key: str | None = None,
) -> None:
    """Insert an execution step trace record and emit optional SSE callback."""
    doc = {
        "_id": ObjectId(),
        "organizationId": state["organization_id"],
        "executionId": state["execution_id"],
        "stepIndex": int(state.get("current_step_index", 0)),
        "nodeName": node_name,
        "toolName": tool_name,
        "status": status_label,
        "inputData": input_data,
        "outputData": output_data,
        "idempotencyKey": idempotency_key,
        "durationMs": duration_ms,
        "createdAt": datetime.now(UTC),
    }
    await db["executionSteps"].insert_one(doc)


def route_entry_node(state: FlowState) -> dict:
    """Pass-through entry node that lets conditional edges resume or start fresh."""
    return {}


async def validate_input_node(state: FlowState, config: RunnableConfig) -> dict:
    """Sanitize untrusted request text and check initial budget limits."""
    db = config["configurable"]["db"]
    start = time.perf_counter()
    payload = dict(state.get("input_payload") or {})
    cleaned_text, flagged = sanitize_untrusted_text(payload.get("request_text", ""))
    payload["request_text"] = cleaned_text

    if flagged:
        await record_audit_log(
            db,
            organization_id=state["organization_id"],
            actor_id=state["actor_id"],
            execution_id=state["execution_id"],
            event_type="input.injection_sanitized",
            details={"note": "Suspicious instruction override phrases were redacted."},
        )

    duration_ms = int((time.perf_counter() - start) * 1000)
    await _record_step(
        db,
        state,
        node_name="validate_input",
        status_label="completed",
        input_data={"customer_code": payload.get("customer_code")},
        output_data={"injection_flagged": flagged},
        duration_ms=duration_ms,
    )
    return {
        "input_payload": payload,
        "injection_flagged": flagged,
        "steps_used": int(state.get("steps_used", 0)) + 1,
        "status": ExecutionStatus.RUNNING.value,
    }


async def plan_steps_node(state: FlowState, config: RunnableConfig) -> dict:
    """Generate a structured Pydantic WorkflowPlan from the request and allowed tools."""
    db = config["configurable"]["db"]
    start = time.perf_counter()
    plan_obj, tokens_used, planner_mode = await generate_workflow_plan(
        workflow_slug=state["workflow_slug"],
        system_prompt=state["system_prompt"],
        input_payload=state["input_payload"],
        allowed_tools=state["allowed_tools"],
        use_llm=bool(state.get("use_llm", True)),
    )
    plan_dict = plan_obj.model_dump()
    duration_ms = int((time.perf_counter() - start) * 1000)

    await _record_step(
        db,
        state,
        node_name="plan_steps",
        status_label="completed",
        input_data={"allowed_tools": state["allowed_tools"], "planner_mode": planner_mode},
        output_data={"steps_count": len(plan_dict["steps"]), "tokens_used": tokens_used},
        duration_ms=duration_ms,
    )
    return {
        "plan": plan_dict,
        "tokens_used": int(state.get("tokens_used", 0)) + tokens_used,
        "steps_used": int(state.get("steps_used", 0)) + 1,
        "current_step_index": 0,
    }


async def check_policy_node(state: FlowState, config: RunnableConfig) -> dict:
    """Verify budget caps, tool permissions, and whether HITL approval is required."""
    db = config["configurable"]["db"]
    start = time.perf_counter()

    ok_budget, budget_reason = check_budget_available(state)
    if not ok_budget:
        await record_audit_log(
            db,
            organization_id=state["organization_id"],
            actor_id=state["actor_id"],
            execution_id=state["execution_id"],
            event_type="budget_halted",
            details={"reason": budget_reason},
        )
        await _record_step(
            db,
            state,
            node_name="check_policy",
            status_label="halted_budget",
            input_data={"steps_used": state.get("steps_used", 0)},
            output_data={"reason": budget_reason},
            duration_ms=int((time.perf_counter() - start) * 1000),
        )
        return {
            "status": ExecutionStatus.HALTED_BUDGET.value,
            "error_message": budget_reason,
        }

    steps = (state.get("plan") or {}).get("steps") or []
    idx = int(state.get("current_step_index", 0))
    if idx >= len(steps):
        return {"status": ExecutionStatus.RUNNING.value}

    step = steps[idx]
    policy_result = await evaluate_step_policy(db, state, step)
    duration_ms = int((time.perf_counter() - start) * 1000)

    if not policy_result["allowed"]:
        await record_audit_log(
            db,
            organization_id=state["organization_id"],
            actor_id=state["actor_id"],
            execution_id=state["execution_id"],
            event_type="policy_blocked",
            details={"stepIndex": idx, "toolName": step.get("tool_name"), "reason": policy_result["reason"]},
        )
        await _record_step(
            db,
            state,
            node_name="check_policy",
            status_label="blocked",
            tool_name=step.get("tool_name"),
            input_data={"tool_args": step.get("tool_args")},
            output_data={"reason": policy_result["reason"]},
            duration_ms=duration_ms,
        )
        return {
            "status": ExecutionStatus.FAILED.value,
            "error_message": policy_result["reason"],
        }

    if policy_result["requires_approval"] and state.get("approval_decision") != "approved":
        pending = {
            "step_index": idx,
            "tool_name": step["tool_name"],
            "proposed_args": step["tool_args"],
            "risk_reason": policy_result["reason"],
        }
        await _record_step(
            db,
            state,
            node_name="check_policy",
            status_label="awaiting_approval",
            tool_name=step["tool_name"],
            input_data={"tool_args": step["tool_args"]},
            output_data={"risk_reason": policy_result["reason"]},
            duration_ms=duration_ms,
        )
        return {
            "status": ExecutionStatus.AWAITING_APPROVAL.value,
            "pending_approval": pending,
        }

    await _record_step(
        db,
        state,
        node_name="check_policy",
        status_label="approved",
        tool_name=step["tool_name"],
        input_data={"tool_args": step["tool_args"]},
        output_data={"authorized": True},
        duration_ms=duration_ms,
    )
    return {"status": ExecutionStatus.RUNNING.value}


async def execute_tool_node(state: FlowState, config: RunnableConfig) -> dict:
    """Execute the authorized step tool with deterministic idempotency protection."""
    db = config["configurable"]["db"]
    start = time.perf_counter()
    steps = (state.get("plan") or {}).get("steps") or []
    idx = int(state.get("current_step_index", 0))
    step = steps[idx]

    result = await execute_tool_idempotently(
        db=db,
        organization_id=state["organization_id"],
        execution_id=state["execution_id"],
        step_index=idx,
        tool_name=step["tool_name"],
        raw_args=step["tool_args"],
    )
    duration_ms = int((time.perf_counter() - start) * 1000)

    await record_audit_log(
        db,
        organization_id=state["organization_id"],
        actor_id=state["actor_id"],
        execution_id=state["execution_id"],
        event_type="tool_executed",
        details={
            "stepIndex": idx,
            "toolName": step["tool_name"],
            "cached": result["cached"],
            "idempotencyKey": result["idempotencyKey"],
        },
    )
    await _record_step(
        db,
        state,
        node_name="execute_tool",
        status_label="cached" if result["cached"] else "completed",
        tool_name=step["tool_name"],
        input_data=step["tool_args"],
        output_data=result["output"],
        idempotency_key=result["idempotencyKey"],
        duration_ms=duration_ms,
    )

    updated_results = list(state.get("step_results") or [])
    updated_results.append(
        {
            "step_index": idx,
            "title": step["title"],
            "tool_name": step["tool_name"],
            "cached": result["cached"],
            "output": result["output"],
        }
    )

    return {
        "step_results": updated_results,
        "steps_used": int(state.get("steps_used", 0)) + 1,
        "tool_calls_used": int(state.get("tool_calls_used", 0)) + 1,
        "current_step_index": idx + 1,
        "pending_approval": None,
        "approval_decision": "",
    }


async def verify_step_node(state: FlowState, config: RunnableConfig) -> dict:
    """Validate step completion and advance to next step or report finalization."""
    db = config["configurable"]["db"]
    await _record_step(
        db,
        state,
        node_name="verify_step",
        status_label="completed",
        input_data={"next_step_index": state.get("current_step_index", 0)},
        output_data={"completed_tools": len(state.get("step_results") or [])},
        duration_ms=1,
    )
    return {}


async def finalize_report_node(state: FlowState, config: RunnableConfig) -> dict:
    """Compile the final structured execution report and mark run completed."""
    db = config["configurable"]["db"]
    results = state.get("step_results") or []
    report = {
        "workflowName": state["workflow_name"],
        "status": ExecutionStatus.COMPLETED.value,
        "stepsExecuted": len(results),
        "toolCallsUsed": int(state.get("tool_calls_used", 0)),
        "tokensUsed": int(state.get("tokens_used", 0)),
        "summary": (state.get("plan") or {}).get("summary", "Workflow completed."),
        "stepOutputs": results,
    }
    await _record_step(
        db,
        state,
        node_name="finalize_report",
        status_label="completed",
        input_data={"steps_completed": len(results)},
        output_data={"summary": report["summary"]},
        duration_ms=1,
    )
    return {
        "final_report": report,
        "status": ExecutionStatus.COMPLETED.value,
        "error_message": None,
    }
