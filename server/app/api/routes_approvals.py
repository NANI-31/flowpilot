from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status

from app.api.deps import (
    find_tenant_record_or_404,
    get_current_user,
    get_database,
    require_roles,
)
from app.core.constants import ApprovalStatus, Role
from app.schemas.approval import ApprovalDecisionIn, ApprovalRequestOut
from app.services.execution_runner import (
    prepare_resume_after_approval,
    run_execution_graph,
)

router = APIRouter(prefix="/approvals", tags=["approvals"])


def _serialize_approval(doc: dict) -> ApprovalRequestOut:
    """Convert an approvalRequests MongoDB document into ApprovalRequestOut."""
    return ApprovalRequestOut(
        id=str(doc["_id"]),
        execution_id=doc["executionId"],
        workflow_name=doc.get("workflowName", ""),
        step_index=doc["stepIndex"],
        tool_name=doc["toolName"],
        proposed_args=doc.get("proposedArgs", {}),
        risk_reason=doc.get("riskReason", ""),
        status=ApprovalStatus(doc["status"]),
        decided_by=doc.get("decidedBy"),
        decision_note=doc.get("decisionNote"),
        decided_at=doc.get("decidedAt"),
        created_at=doc["createdAt"],
    )


@router.get("", response_model=list[ApprovalRequestOut])
async def list_approvals(
    current_user: Annotated[dict, Depends(get_current_user)],
    db: Annotated[object, Depends(get_database)],
    status_filter: Annotated[str | None, Query(alias="status")] = None,
):
    """List human-in-the-loop approval requests scoped to the current organization."""
    query: dict = {"organizationId": current_user["organizationId"]}
    if status_filter:
        query["status"] = status_filter

    docs = (
        await db["approvalRequests"]
        .find(query)
        .sort("createdAt", -1)
        .to_list(length=100)
    )
    return [_serialize_approval(doc) for doc in docs]


@router.post("/{approval_id}/decide", response_model=ApprovalRequestOut)
async def decide_approval(
    approval_id: str,
    payload: ApprovalDecisionIn,
    background_tasks: BackgroundTasks,
    current_user: Annotated[dict, Depends(require_roles(Role.ADMIN, Role.REVIEWER))],
    db: Annotated[object, Depends(get_database)],
    wait: Annotated[bool, Query()] = False,
):
    """Approve or reject a pending tool step and resume or halt the paused graph."""
    org_id = current_user["organizationId"]
    approval_doc = await find_tenant_record_or_404(
        db, "approvalRequests", approval_id, org_id, label="approval request"
    )
    if approval_doc["status"] != ApprovalStatus.PENDING.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Approval request already decided ({approval_doc['status']}).",
        )

    resumed_state = await prepare_resume_after_approval(
        db=db,
        approval_doc=approval_doc,
        decision=payload.decision,
        note=payload.note.strip(),
        reviewer_id=current_user["id"],
    )

    if resumed_state is not None:
        if wait:
            await run_execution_graph(db, approval_doc["executionId"], org_id, resumed_state)
        else:
            background_tasks.add_task(
                run_execution_graph,
                db,
                approval_doc["executionId"],
                org_id,
                resumed_state,
            )

    updated = await db["approvalRequests"].find_one(
        {"_id": approval_doc["_id"], "organizationId": org_id}
    )
    return _serialize_approval(updated or approval_doc)
