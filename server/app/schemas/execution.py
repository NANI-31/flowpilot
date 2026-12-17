from datetime import datetime
from typing import Any

from pydantic import BaseModel

from app.core.constants import ExecutionStatus


class ExecutionStepOut(BaseModel):
    """Serialized trace of one graph node or tool step execution."""

    id: str
    execution_id: str
    step_index: int
    node_name: str
    tool_name: str | None = None
    status: str
    input_data: dict[str, Any]
    output_data: dict[str, Any]
    idempotency_key: str | None = None
    duration_ms: int
    created_at: datetime


class ExecutionSummaryOut(BaseModel):
    """Compact workflow execution row for list views."""

    id: str
    workflow_id: str
    workflow_name: str
    version: int
    status: ExecutionStatus
    steps_used: int
    tool_calls_used: int
    tokens_used: int
    error_message: str | None = None
    created_at: datetime
    updated_at: datetime


class ExecutionDetailOut(ExecutionSummaryOut):
    """Full execution state including plan, budget, report, and step history."""

    input_payload: dict[str, Any]
    plan: dict[str, Any] | None = None
    budget: dict[str, Any]
    current_step_index: int
    final_report: dict[str, Any] | None = None
    steps: list[ExecutionStepOut]
