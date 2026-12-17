from typing import Any, Literal, TypedDict

from pydantic import BaseModel, Field


class PlannedStep(BaseModel):
    """Single planned tool invocation generated for a workflow execution."""

    step_index: int = Field(..., ge=0)
    title: str
    tool_name: Literal[
        "crm_lookup_update",
        "task_create_assign",
        "email_draft_send",
        "report_generate",
    ]
    tool_args: dict[str, Any] = Field(default_factory=dict)
    rationale: str


class WorkflowPlan(BaseModel):
    """Structured multi-step execution plan proposed by the planner."""

    request_category: Literal[
        "refund_escalation",
        "vip_onboarding",
        "vendor_approval",
        "ops_triage",
    ]
    summary: str
    steps: list[PlannedStep] = Field(..., min_length=1, max_length=8)


class FlowState(TypedDict, total=False):
    """JSON-serializable state passed across all LangGraph workflow nodes."""

    execution_id: str
    organization_id: str
    actor_id: str
    actor_role: str
    workflow_id: str
    workflow_slug: str
    workflow_name: str
    system_prompt: str
    input_payload: dict[str, Any]
    allowed_tools: list[str]
    approval_required_tools: list[str]
    budget: dict[str, int]
    use_llm: bool
    steps_used: int
    tool_calls_used: int
    tokens_used: int
    plan: dict[str, Any] | None
    current_step_index: int
    step_results: list[dict[str, Any]]
    status: str
    pending_approval: dict[str, Any] | None
    approval_decision: str
    error_message: str | None
    final_report: dict[str, Any] | None
    injection_flagged: bool
