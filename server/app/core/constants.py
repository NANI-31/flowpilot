from enum import StrEnum


class Role(StrEnum):
    """Organization-scoped RBAC roles."""

    ADMIN = "admin"
    OPERATOR = "operator"
    REVIEWER = "reviewer"


class ExecutionStatus(StrEnum):
    """Lifecycle states for a workflow execution run."""

    QUEUED = "queued"
    RUNNING = "running"
    AWAITING_APPROVAL = "awaiting_approval"
    COMPLETED = "completed"
    REJECTED = "rejected"
    FAILED = "failed"
    HALTED_BUDGET = "halted_budget"


class ApprovalStatus(StrEnum):
    """States for a human-in-the-loop approval checkpoint."""

    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class ToolName(StrEnum):
    """Canonical names of the 4 governed FlowPilot tools."""

    CRM_LOOKUP_UPDATE = "crm_lookup_update"
    TASK_CREATE_ASSIGN = "task_create_assign"
    EMAIL_DRAFT_SEND = "email_draft_send"
    REPORT_GENERATE = "report_generate"


class ToolRiskLevel(StrEnum):
    """Governance risk tier assigned to each registered tool."""

    READ = "read"
    WRITE = "write"
    SENSITIVE = "sensitive"


DEFAULT_MAX_STEPS = 8
DEFAULT_MAX_TOOL_CALLS = 6
DEFAULT_MAX_TOKENS = 12000
