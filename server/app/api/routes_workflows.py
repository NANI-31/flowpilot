import re
import secrets
from datetime import UTC, datetime
from typing import Annotated

from bson import ObjectId
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status

from app.api.deps import (
    find_tenant_record_or_404,
    get_current_user,
    get_database,
    require_roles,
)
from app.core.constants import Role
from app.schemas.execution import ExecutionSummaryOut
from app.schemas.workflow import (
    WorkflowBudgetIn,
    WorkflowCreateIn,
    WorkflowOut,
    WorkflowRunIn,
    WorkflowVersionCreateIn,
)
from app.services.audit_service import record_audit_log
from app.services.execution_runner import create_execution_record, run_execution_graph

router = APIRouter(prefix="/workflows", tags=["workflows"])


def _slugify(name: str) -> str:
    """Build a unique URL-safe workflow slug."""
    base = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-") or "workflow"
    return f"{base}-{secrets.token_hex(2)}"


def _serialize_workflow(doc: dict, version_doc: dict | None) -> WorkflowOut:
    """Combine a workflowDefinition document and its active version into WorkflowOut."""
    raw_budget = (version_doc or {}).get("budgetConfig") or {}
    budget = WorkflowBudgetIn(
        max_steps=raw_budget.get("maxSteps", 8),
        max_tool_calls=raw_budget.get("maxToolCalls", 6),
        max_tokens=raw_budget.get("maxTokens", 12000),
    )
    return WorkflowOut(
        id=str(doc["_id"]),
        name=doc["name"],
        slug=doc["slug"],
        category=doc["category"],
        description=doc["description"],
        allowed_tools=doc.get("allowedTools", []),
        approval_required_tools=doc.get("approvalRequiredTools", []),
        active_version=doc.get("activeVersion", 1),
        is_template=doc.get("isTemplate", False),
        system_prompt=(version_doc or {}).get("systemPrompt", ""),
        step_blueprints=(version_doc or {}).get("stepBlueprints", []),
        budget=budget,
        created_at=doc["createdAt"],
        updated_at=doc["updatedAt"],
    )


@router.get("", response_model=list[WorkflowOut])
async def list_workflows(
    current_user: Annotated[dict, Depends(get_current_user)],
    db: Annotated[object, Depends(get_database)],
):
    """List all workflow definitions and active versions for the current organization."""
    org_id = current_user["organizationId"]
    defs = (
        await db["workflowDefinitions"]
        .find({"organizationId": org_id})
        .sort("createdAt", -1)
        .to_list(length=50)
    )
    results = []
    for doc in defs:
        version_doc = await db["workflowVersions"].find_one(
            {
                "organizationId": org_id,
                "workflowId": str(doc["_id"]),
                "version": doc.get("activeVersion", 1),
            }
        )
        results.append(_serialize_workflow(doc, version_doc))
    return results


@router.post("", response_model=WorkflowOut, status_code=status.HTTP_201_CREATED)
async def create_workflow(
    payload: WorkflowCreateIn,
    current_user: Annotated[dict, Depends(require_roles(Role.ADMIN, Role.OPERATOR))],
    db: Annotated[object, Depends(get_database)],
):
    """Create a new governed workflow definition with its initial v1 version."""
    now = datetime.now(UTC)
    org_id = current_user["organizationId"]
    wf_oid = ObjectId()
    wf_doc = {
        "_id": wf_oid,
        "organizationId": org_id,
        "name": payload.name.strip(),
        "slug": _slugify(payload.name),
        "category": payload.category.strip(),
        "description": payload.description.strip(),
        "allowedTools": list(dict.fromkeys(payload.allowed_tools)),
        "approvalRequiredTools": list(dict.fromkeys(payload.approval_required_tools)),
        "activeVersion": 1,
        "isTemplate": False,
        "createdAt": now,
        "updatedAt": now,
    }
    version_doc = {
        "_id": ObjectId(),
        "organizationId": org_id,
        "workflowId": str(wf_oid),
        "version": 1,
        "systemPrompt": payload.system_prompt.strip(),
        "stepBlueprints": [s.strip() for s in payload.step_blueprints if s.strip()],
        "budgetConfig": {
            "maxSteps": payload.budget.max_steps,
            "maxToolCalls": payload.budget.max_tool_calls,
            "maxTokens": payload.budget.max_tokens,
        },
        "createdBy": current_user["id"],
        "createdAt": now,
    }
    await db["workflowDefinitions"].insert_one(wf_doc)
    await db["workflowVersions"].insert_one(version_doc)

    await record_audit_log(
        db,
        organization_id=org_id,
        actor_id=current_user["id"],
        event_type="workflow.created",
        details={"workflowId": str(wf_oid), "name": wf_doc["name"]},
    )
    return _serialize_workflow(wf_doc, version_doc)


@router.post("/{workflow_id}/versions", response_model=WorkflowOut)
async def publish_workflow_version(
    workflow_id: str,
    payload: WorkflowVersionCreateIn,
    current_user: Annotated[dict, Depends(require_roles(Role.ADMIN, Role.OPERATOR))],
    db: Annotated[object, Depends(get_database)],
):
    """Publish a new immutable workflow version and promote it to active."""
    org_id = current_user["organizationId"]
    wf_doc = await find_tenant_record_or_404(
        db, "workflowDefinitions", workflow_id, org_id, label="workflow"
    )
    next_version = int(wf_doc.get("activeVersion", 1)) + 1
    now = datetime.now(UTC)

    version_doc = {
        "_id": ObjectId(),
        "organizationId": org_id,
        "workflowId": workflow_id,
        "version": next_version,
        "systemPrompt": payload.system_prompt.strip(),
        "stepBlueprints": [s.strip() for s in payload.step_blueprints if s.strip()],
        "budgetConfig": {
            "maxSteps": payload.budget.max_steps,
            "maxToolCalls": payload.budget.max_tool_calls,
            "maxTokens": payload.budget.max_tokens,
        },
        "createdBy": current_user["id"],
        "createdAt": now,
    }
    await db["workflowVersions"].insert_one(version_doc)
    await db["workflowDefinitions"].update_one(
        {"_id": wf_doc["_id"], "organizationId": org_id},
        {"$set": {"activeVersion": next_version, "updatedAt": now}},
    )
    wf_doc["activeVersion"] = next_version
    wf_doc["updatedAt"] = now

    await record_audit_log(
        db,
        organization_id=org_id,
        actor_id=current_user["id"],
        event_type="workflow.version_published",
        details={"workflowId": workflow_id, "version": next_version},
    )
    return _serialize_workflow(wf_doc, version_doc)


@router.post("/{workflow_id}/run", response_model=ExecutionSummaryOut, status_code=status.HTTP_201_CREATED)
async def run_workflow(
    workflow_id: str,
    payload: WorkflowRunIn,
    background_tasks: BackgroundTasks,
    current_user: Annotated[dict, Depends(require_roles(Role.ADMIN, Role.OPERATOR))],
    db: Annotated[object, Depends(get_database)],
    wait: Annotated[bool, Query()] = False,
):
    """Start a governed LangGraph workflow execution asynchronously or wait for completion."""
    org_id = current_user["organizationId"]
    wf_doc = await find_tenant_record_or_404(
        db, "workflowDefinitions", workflow_id, org_id, label="workflow"
    )
    version_doc = await db["workflowVersions"].find_one(
        {
            "organizationId": org_id,
            "workflowId": workflow_id,
            "version": wf_doc.get("activeVersion", 1),
        }
    )
    if not version_doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active workflow version not found.",
        )

    raw_budget = version_doc.get("budgetConfig") or {}
    if payload.budget_override is not None:
        budget = {
            "max_steps": payload.budget_override.max_steps,
            "max_tool_calls": payload.budget_override.max_tool_calls,
            "max_tokens": payload.budget_override.max_tokens,
        }
    else:
        budget = {
            "max_steps": raw_budget.get("maxSteps", 8),
            "max_tool_calls": raw_budget.get("maxToolCalls", 6),
            "max_tokens": raw_budget.get("maxTokens", 12000),
        }

    input_payload = {
        "customer_code": payload.customer_code.strip().upper() if payload.customer_code else None,
        "request_text": payload.request_text.strip(),
    }

    execution_id, initial_state = await create_execution_record(
        db=db,
        workflow_doc=wf_doc,
        version_doc=version_doc,
        current_user=current_user,
        input_payload=input_payload,
        budget=budget,
        use_llm=payload.use_llm,
    )

    if wait:
        await run_execution_graph(db, execution_id, org_id, initial_state)
    else:
        background_tasks.add_task(run_execution_graph, db, execution_id, org_id, initial_state)

    exec_doc = await db["workflowExecutions"].find_one(
        {"_id": execution_id, "organizationId": org_id}
    )
    return ExecutionSummaryOut(
        id=exec_doc["_id"],
        workflow_id=exec_doc["workflowId"],
        workflow_name=exec_doc["workflowName"],
        version=exec_doc["version"],
        status=exec_doc["status"],
        steps_used=exec_doc.get("stepsUsed", 0),
        tool_calls_used=exec_doc.get("toolCallsUsed", 0),
        tokens_used=exec_doc.get("tokensUsed", 0),
        error_message=exec_doc.get("errorMessage"),
        created_at=exec_doc["createdAt"],
        updated_at=exec_doc["updatedAt"],
    )
