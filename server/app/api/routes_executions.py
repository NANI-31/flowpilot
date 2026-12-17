import asyncio
import json
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse

from app.api.deps import get_current_user, get_database, require_roles
from app.core.constants import ExecutionStatus, Role
from app.schemas.execution import (
    ExecutionDetailOut,
    ExecutionStepOut,
    ExecutionSummaryOut,
)
from app.services.execution_runner import prepare_replay_state, run_execution_graph

router = APIRouter(prefix="/executions", tags=["executions"])

TERMINAL_OR_PAUSED_STATUSES = {
    ExecutionStatus.COMPLETED.value,
    ExecutionStatus.AWAITING_APPROVAL.value,
    ExecutionStatus.REJECTED.value,
    ExecutionStatus.FAILED.value,
    ExecutionStatus.HALTED_BUDGET.value,
}


def _serialize_step(doc: dict) -> ExecutionStepOut:
    """Convert an executionSteps MongoDB document into ExecutionStepOut."""
    return ExecutionStepOut(
        id=str(doc["_id"]),
        execution_id=doc["executionId"],
        step_index=doc["stepIndex"],
        node_name=doc["nodeName"],
        tool_name=doc.get("toolName"),
        status=doc["status"],
        input_data=doc.get("inputData", {}),
        output_data=doc.get("outputData", {}),
        idempotency_key=doc.get("idempotencyKey"),
        duration_ms=doc.get("durationMs", 0),
        created_at=doc["createdAt"],
    )


def _serialize_summary(doc: dict) -> ExecutionSummaryOut:
    """Convert a workflowExecutions document into ExecutionSummaryOut."""
    return ExecutionSummaryOut(
        id=doc["_id"],
        workflow_id=doc["workflowId"],
        workflow_name=doc["workflowName"],
        version=doc["version"],
        status=doc["status"],
        steps_used=doc.get("stepsUsed", 0),
        tool_calls_used=doc.get("toolCallsUsed", 0),
        tokens_used=doc.get("tokensUsed", 0),
        error_message=doc.get("errorMessage"),
        created_at=doc["createdAt"],
        updated_at=doc["updatedAt"],
    )


@router.get("", response_model=list[ExecutionSummaryOut])
async def list_executions(
    current_user: Annotated[dict, Depends(get_current_user)],
    db: Annotated[object, Depends(get_database)],
    status_filter: Annotated[str | None, Query(alias="status")] = None,
):
    """List workflow executions scoped to the current organization."""
    query: dict = {"organizationId": current_user["organizationId"]}
    if status_filter:
        query["status"] = status_filter

    docs = (
        await db["workflowExecutions"]
        .find(query)
        .sort("createdAt", -1)
        .to_list(length=100)
    )
    return [_serialize_summary(doc) for doc in docs]


@router.get("/{execution_id}", response_model=ExecutionDetailOut)
async def get_execution_detail(
    execution_id: str,
    current_user: Annotated[dict, Depends(get_current_user)],
    db: Annotated[object, Depends(get_database)],
):
    """Return full execution state, budget usage, final report, and step trace."""
    org_id = current_user["organizationId"]
    doc = await db["workflowExecutions"].find_one(
        {"_id": execution_id, "organizationId": org_id}
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Execution not found.",
        )

    step_docs = (
        await db["executionSteps"]
        .find({"organizationId": org_id, "executionId": execution_id})
        .sort("createdAt", 1)
        .to_list(length=200)
    )
    return ExecutionDetailOut(
        id=doc["_id"],
        workflow_id=doc["workflowId"],
        workflow_name=doc["workflowName"],
        version=doc["version"],
        status=doc["status"],
        steps_used=doc.get("stepsUsed", 0),
        tool_calls_used=doc.get("toolCallsUsed", 0),
        tokens_used=doc.get("tokensUsed", 0),
        error_message=doc.get("errorMessage"),
        created_at=doc["createdAt"],
        updated_at=doc["updatedAt"],
        input_payload=doc.get("inputPayload", {}),
        plan=doc.get("plan"),
        budget=doc.get("budget", {}),
        current_step_index=doc.get("currentStepIndex", 0),
        final_report=doc.get("finalReport"),
        steps=[_serialize_step(step) for step in step_docs],
    )


@router.get("/{execution_id}/stream")
async def stream_execution_events(
    execution_id: str,
    current_user: Annotated[dict, Depends(get_current_user)],
    db: Annotated[object, Depends(get_database)],
):
    """Stream live execution step transitions via Server-Sent Events (SSE)."""
    org_id = current_user["organizationId"]
    doc = await db["workflowExecutions"].find_one(
        {"_id": execution_id, "organizationId": org_id}
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Execution not found.",
        )

    async def event_generator():
        """Emit step events and final execution status updates as SSE frames."""
        seen_ids: set[str] = set()
        for _ in range(90):
            steps = (
                await db["executionSteps"]
                .find({"organizationId": org_id, "executionId": execution_id})
                .sort("createdAt", 1)
                .to_list(length=200)
            )
            for step in steps:
                sid = str(step["_id"])
                if sid not in seen_ids:
                    seen_ids.add(sid)
                    payload = {
                        "type": "step",
                        "step": _serialize_step(step).model_dump(mode="json"),
                    }
                    yield f"data: {json.dumps(payload)}\n\n"

            latest = await db["workflowExecutions"].find_one(
                {"_id": execution_id, "organizationId": org_id}
            )
            if latest and latest.get("status") in TERMINAL_OR_PAUSED_STATUSES:
                status_payload = {
                    "type": "status",
                    "status": latest["status"],
                    "errorMessage": latest.get("errorMessage"),
                }
                yield f"data: {json.dumps(status_payload)}\n\n"
                return

            await asyncio.sleep(0.4)

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.post("/{execution_id}/replay", response_model=ExecutionSummaryOut)
async def replay_execution(
    execution_id: str,
    background_tasks: BackgroundTasks,
    current_user: Annotated[dict, Depends(require_roles(Role.ADMIN, Role.OPERATOR))],
    db: Annotated[object, Depends(get_database)],
    wait: Annotated[bool, Query()] = False,
):
    """Replay a failed or halted execution from its last persisted checkpoint safely."""
    org_id = current_user["organizationId"]
    exec_doc = await db["workflowExecutions"].find_one(
        {"_id": execution_id, "organizationId": org_id}
    )
    if not exec_doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Execution not found.",
        )

    if exec_doc.get("status") == ExecutionStatus.RUNNING.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Execution is currently running.",
        )

    replay_state = await prepare_replay_state(
        db=db,
        execution_doc=exec_doc,
        actor_id=current_user["id"],
        actor_role=current_user["role"],
    )

    if wait:
        await run_execution_graph(db, execution_id, org_id, replay_state)
    else:
        background_tasks.add_task(run_execution_graph, db, execution_id, org_id, replay_state)

    updated = await db["workflowExecutions"].find_one(
        {"_id": execution_id, "organizationId": org_id}
    )
    return _serialize_summary(updated or exec_doc)
