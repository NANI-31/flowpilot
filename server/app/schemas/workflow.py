from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class WorkflowBudgetIn(BaseModel):
    """Execution budget caps configured for a workflow version."""

    max_steps: int = Field(default=8, ge=1, le=20)
    max_tool_calls: int = Field(default=6, ge=1, le=15)
    max_tokens: int = Field(default=12000, ge=500, le=50000)


class WorkflowCreateIn(BaseModel):
    """Payload to create a new workflow definition and initial v1 version."""

    name: str = Field(..., min_length=3, max_length=120)
    category: str = Field(default="Operations", min_length=2, max_length=60)
    description: str = Field(..., min_length=10, max_length=500)
    allowed_tools: list[
        Literal[
            "crm_lookup_update",
            "task_create_assign",
            "email_draft_send",
            "report_generate",
        ]
    ] = Field(..., min_length=1)
    approval_required_tools: list[
        Literal[
            "crm_lookup_update",
            "task_create_assign",
            "email_draft_send",
            "report_generate",
        ]
    ] = Field(default_factory=list)
    system_prompt: str = Field(..., min_length=10, max_length=2000)
    step_blueprints: list[str] = Field(default_factory=list, max_length=10)
    budget: WorkflowBudgetIn = Field(default_factory=WorkflowBudgetIn)


class WorkflowVersionCreateIn(BaseModel):
    """Payload to publish a new immutable version of an existing workflow."""

    system_prompt: str = Field(..., min_length=10, max_length=2000)
    step_blueprints: list[str] = Field(default_factory=list, max_length=10)
    budget: WorkflowBudgetIn = Field(default_factory=WorkflowBudgetIn)


class WorkflowRunIn(BaseModel):
    """Business request payload to launch a governed workflow execution."""

    customer_code: str | None = Field(default=None, max_length=40)
    request_text: str = Field(..., min_length=5, max_length=2000)
    budget_override: WorkflowBudgetIn | None = None
    use_llm: bool = True


class WorkflowOut(BaseModel):
    """Serialized workflow definition with active version metadata."""

    id: str
    name: str
    slug: str
    category: str
    description: str
    allowed_tools: list[str]
    approval_required_tools: list[str]
    active_version: int
    is_template: bool
    system_prompt: str = ""
    step_blueprints: list[str] = Field(default_factory=list)
    budget: WorkflowBudgetIn = Field(default_factory=WorkflowBudgetIn)
    created_at: datetime
    updated_at: datetime
