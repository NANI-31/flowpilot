from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, get_database, require_roles
from app.core.constants import Role, ToolName, ToolRiskLevel
from app.schemas.tool import ToolPolicyOut, ToolPolicyUpdateIn
from app.services.audit_service import record_audit_log

router = APIRouter(prefix="/tools", tags=["tools"])


def _serialize_policy(doc: dict) -> ToolPolicyOut:
    """Convert a toolRegistry MongoDB document into ToolPolicyOut."""
    return ToolPolicyOut(
        id=str(doc["_id"]),
        tool_name=ToolName(doc["toolName"]),
        display_name=doc["displayName"],
        description=doc["description"],
        risk_level=ToolRiskLevel(doc["riskLevel"]),
        is_enabled=doc["isEnabled"],
        requires_approval=doc["requiresApproval"],
        allowed_roles=doc.get("allowedRoles", []),
        rate_limit_per_run=doc.get("rateLimitPerRun", 3),
        updated_at=doc["updatedAt"],
    )


def _serialize_docs(docs: list[dict]) -> list[dict]:
    """Convert MongoDB ObjectId fields to strings for JSON sandbox views."""
    serialized = []
    for doc in docs:
        item = dict(doc)
        item["id"] = str(item.pop("_id"))
        serialized.append(item)
    return serialized


@router.get("", response_model=list[ToolPolicyOut])
async def list_tool_policies(
    current_user: Annotated[dict, Depends(get_current_user)],
    db: Annotated[object, Depends(get_database)],
):
    """List all governed tool policies configured for the current organization."""
    docs = (
        await db["toolRegistry"]
        .find({"organizationId": current_user["organizationId"]})
        .sort("toolName", 1)
        .to_list(length=50)
    )
    return [_serialize_policy(doc) for doc in docs]


@router.patch("/{tool_name}", response_model=ToolPolicyOut)
async def update_tool_policy(
    tool_name: ToolName,
    payload: ToolPolicyUpdateIn,
    current_user: Annotated[dict, Depends(require_roles(Role.ADMIN))],
    db: Annotated[object, Depends(get_database)],
):
    """Update tenant-level permissions, approval gate, or rate limit for a tool."""
    org_id = current_user["organizationId"]
    existing = await db["toolRegistry"].find_one(
        {"organizationId": org_id, "toolName": tool_name.value}
    )
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tool policy not found.",
        )

    updates = {"updatedAt": datetime.now(UTC)}
    if payload.is_enabled is not None:
        updates["isEnabled"] = payload.is_enabled
    if payload.requires_approval is not None:
        updates["requiresApproval"] = payload.requires_approval
    if payload.allowed_roles is not None:
        updates["allowedRoles"] = payload.allowed_roles
    if payload.rate_limit_per_run is not None:
        updates["rateLimitPerRun"] = payload.rate_limit_per_run

    await db["toolRegistry"].update_one(
        {"_id": existing["_id"], "organizationId": org_id},
        {"$set": updates},
    )
    updated = await db["toolRegistry"].find_one(
        {"_id": existing["_id"], "organizationId": org_id}
    )

    await record_audit_log(
        db,
        organization_id=org_id,
        actor_id=current_user["id"],
        event_type="tool.policy_updated",
        details={"toolName": tool_name.value, "changes": payload.model_dump(exclude_none=True)},
    )

    return _serialize_policy(updated or existing)


@router.get("/sandbox-state")
async def get_sandbox_state(
    current_user: Annotated[dict, Depends(get_current_user)],
    db: Annotated[object, Depends(get_database)],
):
    """Return sandbox CRM, task, email, and report records for the current organization."""
    org_id = current_user["organizationId"]
    customers = (
        await db["sandboxCustomers"]
        .find({"organizationId": org_id})
        .sort("customerCode", 1)
        .to_list(length=50)
    )
    tasks = (
        await db["sandboxTasks"]
        .find({"organizationId": org_id})
        .sort("createdAt", -1)
        .to_list(length=50)
    )
    emails = (
        await db["sandboxEmails"]
        .find({"organizationId": org_id})
        .sort("createdAt", -1)
        .to_list(length=50)
    )
    reports = (
        await db["sandboxReports"]
        .find({"organizationId": org_id})
        .sort("createdAt", -1)
        .to_list(length=50)
    )

    return {
        "customers": _serialize_docs(customers),
        "tasks": _serialize_docs(tasks),
        "emails": _serialize_docs(emails),
        "reports": _serialize_docs(reports),
    }
