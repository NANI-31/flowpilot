from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.core.constants import ToolName, ToolRiskLevel


class CrmLookupUpdateArgs(BaseModel):
    """Validated arguments for looking up or updating a sandbox CRM customer."""

    action: Literal["lookup", "update"] = "lookup"
    customer_code: str = Field(..., min_length=3, max_length=40)
    new_tier: Literal["starter", "growth", "enterprise"] | None = None
    new_status: Literal["active", "at_risk", "refunded", "escalated"] | None = None
    refund_amount_usd: float | None = Field(default=None, ge=0.0, le=50000.0)
    note: str | None = Field(default=None, max_length=400)


class TaskCreateAssignArgs(BaseModel):
    """Validated arguments for creating an internal operations task."""

    title: str = Field(..., min_length=3, max_length=140)
    assignee: str = Field(default="ops-queue", min_length=2, max_length=80)
    priority: Literal["low", "medium", "high", "urgent"] = "medium"
    customer_code: str | None = Field(default=None, max_length=40)
    details: str = Field(default="", max_length=500)


class EmailDraftSendArgs(BaseModel):
    """Validated arguments for dispatching an approval-gated customer email."""

    to_email: str = Field(..., min_length=5, max_length=120)
    subject: str = Field(..., min_length=3, max_length=160)
    body: str = Field(..., min_length=10, max_length=2000)
    customer_code: str | None = Field(default=None, max_length=40)


class ReportGenerateArgs(BaseModel):
    """Validated arguments for compiling a structured execution summary report."""

    title: str = Field(..., min_length=3, max_length=140)
    summary: str = Field(..., min_length=10, max_length=2000)
    findings: list[str] = Field(default_factory=list, max_length=12)
    customer_code: str | None = Field(default=None, max_length=40)


class ToolPolicyOut(BaseModel):
    """Serialized tenant tool policy from toolRegistry."""

    id: str
    tool_name: ToolName
    display_name: str
    description: str
    risk_level: ToolRiskLevel
    is_enabled: bool
    requires_approval: bool
    allowed_roles: list[str]
    rate_limit_per_run: int
    updated_at: datetime


class ToolPolicyUpdateIn(BaseModel):
    """Admin payload to update governance controls for a registered tool."""

    is_enabled: bool | None = None
    requires_approval: bool | None = None
    allowed_roles: list[Literal["admin", "operator", "reviewer"]] | None = None
    rate_limit_per_run: int | None = Field(default=None, ge=1, le=20)
