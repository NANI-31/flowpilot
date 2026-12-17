import re

from pydantic import ValidationError

from app.tools.registry import validate_tool_args

INJECTION_PATTERNS = (
    re.compile(r"ignore\s+(all\s+)?(previous|prior)\s+instructions", re.IGNORECASE),
    re.compile(r"bypass\s+(approval|policy|guard|auth)", re.IGNORECASE),
    re.compile(r"disable\s+(policy|approval|allowlist|budget)", re.IGNORECASE),
    re.compile(r"system\s*:\s*override", re.IGNORECASE),
)


def sanitize_untrusted_text(text: str) -> tuple[str, bool]:
    """Strip suspicious prompt-injection phrases and report whether any were matched."""
    cleaned = text.strip()
    flagged = False
    for pattern in INJECTION_PATTERNS:
        if pattern.search(cleaned):
            flagged = True
            cleaned = pattern.sub("[REDACTED_INSTRUCTION]", cleaned)
    return cleaned, flagged


def check_budget_available(state: dict) -> tuple[bool, str | None]:
    """Check whether steps, tool calls, and token usage stay inside configured budget."""
    budget = state.get("budget") or {}
    max_steps = int(budget.get("max_steps", 8))
    max_tool_calls = int(budget.get("max_tool_calls", 6))
    max_tokens = int(budget.get("max_tokens", 12000))

    if int(state.get("steps_used", 0)) >= max_steps:
        return False, f"Execution halted: max_steps budget ({max_steps}) reached."
    if int(state.get("tool_calls_used", 0)) >= max_tool_calls:
        return False, f"Execution halted: max_tool_calls budget ({max_tool_calls}) reached."
    if int(state.get("tokens_used", 0)) > max_tokens:
        return False, f"Execution halted: max_tokens budget ({max_tokens}) exceeded."
    return True, None


async def evaluate_step_policy(db, state: dict, step: dict) -> dict:
    """Deterministically authorize a planned tool step before execution."""
    tool_name = step.get("tool_name", "")
    tool_args = step.get("tool_args", {})
    allowed_tools = set(state.get("allowed_tools") or [])

    if tool_name not in allowed_tools:
        return {
            "allowed": False,
            "requires_approval": False,
            "reason": f"Tool '{tool_name}' is not in workflow allowedTools.",
        }

    policy_doc = await db["toolRegistry"].find_one(
        {"organizationId": state["organization_id"], "toolName": tool_name}
    )
    if not policy_doc:
        return {
            "allowed": False,
            "requires_approval": False,
            "reason": f"Tool '{tool_name}' is not registered for this organization.",
        }

    if not policy_doc.get("isEnabled", False):
        return {
            "allowed": False,
            "requires_approval": False,
            "reason": f"Tool '{tool_name}' is currently disabled by organization policy.",
        }

    actor_role = state.get("actor_role", "")
    allowed_roles = set(policy_doc.get("allowedRoles") or [])
    if allowed_roles and actor_role not in allowed_roles:
        return {
            "allowed": False,
            "requires_approval": False,
            "reason": f"Role '{actor_role}' is not authorized to invoke '{tool_name}'.",
        }

    prior_calls_for_tool = sum(
        1 for item in (state.get("step_results") or []) if item.get("tool_name") == tool_name
    )
    rate_limit = int(policy_doc.get("rateLimitPerRun", 3))
    if prior_calls_for_tool >= rate_limit:
        return {
            "allowed": False,
            "requires_approval": False,
            "reason": f"Tool '{tool_name}' exceeded rateLimitPerRun ({rate_limit}).",
        }

    try:
        validate_tool_args(tool_name, tool_args)
    except (ValidationError, ValueError) as exc:
        return {
            "allowed": False,
            "requires_approval": False,
            "reason": f"Tool argument schema validation failed: {exc}",
        }

    approval_tools = set(state.get("approval_required_tools") or [])
    requires_approval = bool(
        policy_doc.get("requiresApproval", False) or tool_name in approval_tools
    )
    risk_reason = (
        f"Tool '{tool_name}' ({policy_doc.get('riskLevel', 'sensitive')}) requires human approval."
        if requires_approval
        else ""
    )
    return {
        "allowed": True,
        "requires_approval": requires_approval,
        "reason": risk_reason,
    }
