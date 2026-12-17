from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.core.constants import ApprovalStatus


class ApprovalDecisionIn(BaseModel):
    """Reviewer decision payload to approve or reject a paused tool step."""

    decision: Literal["approved", "rejected"]
    note: str = Field(default="", max_length=500)


class ApprovalRequestOut(BaseModel):
    """Serialized human-in-the-loop approval request."""

    id: str
    execution_id: str
    workflow_name: str = ""
    step_index: int
    tool_name: str
    proposed_args: dict[str, Any]
    risk_reason: str
    status: ApprovalStatus
    decided_by: str | None = None
    decision_note: str | None = None
    decided_at: datetime | None = None
    created_at: datetime
