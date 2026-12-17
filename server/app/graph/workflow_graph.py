from langgraph.graph import END, START, StateGraph

from app.core.constants import ExecutionStatus
from app.graph.nodes import (
    check_policy_node,
    execute_tool_node,
    finalize_report_node,
    plan_steps_node,
    route_entry_node,
    validate_input_node,
    verify_step_node,
)
from app.graph.state import FlowState


def _decide_entry_route(state: FlowState) -> str:
    """Route fresh runs to validate_input, approved pauses to execute_tool, or replays to check_policy."""
    if state.get("plan"):
        if state.get("approval_decision") == "approved":
            return "execute_tool"
        return "check_policy"
    return "validate_input"


def _decide_after_policy(state: FlowState) -> str:
    """Determine next graph node after deterministic policy and budget checks."""
    status = state.get("status")
    if status in (
        ExecutionStatus.FAILED.value,
        ExecutionStatus.HALTED_BUDGET.value,
        ExecutionStatus.AWAITING_APPROVAL.value,
    ):
        return END

    steps = (state.get("plan") or {}).get("steps") or []
    if int(state.get("current_step_index", 0)) >= len(steps):
        return "finalize_report"
    return "execute_tool"


def _decide_after_verify(state: FlowState) -> str:
    """Loop back to check_policy if more planned steps remain, else finalize_report."""
    steps = (state.get("plan") or {}).get("steps") or []
    if int(state.get("current_step_index", 0)) < len(steps):
        return "check_policy"
    return "finalize_report"


def build_workflow_graph():
    """Compile the single governed LangGraph StateGraph for FlowPilot."""
    graph = StateGraph(FlowState)

    graph.add_node("route_entry", route_entry_node)
    graph.add_node("validate_input", validate_input_node)
    graph.add_node("plan_steps", plan_steps_node)
    graph.add_node("check_policy", check_policy_node)
    graph.add_node("execute_tool", execute_tool_node)
    graph.add_node("verify_step", verify_step_node)
    graph.add_node("finalize_report", finalize_report_node)

    graph.add_edge(START, "route_entry")
    graph.add_conditional_edges(
        "route_entry",
        _decide_entry_route,
        {
            "validate_input": "validate_input",
            "check_policy": "check_policy",
            "execute_tool": "execute_tool",
        },
    )
    graph.add_edge("validate_input", "plan_steps")
    graph.add_edge("plan_steps", "check_policy")
    graph.add_conditional_edges(
        "check_policy",
        _decide_after_policy,
        {
            "execute_tool": "execute_tool",
            "finalize_report": "finalize_report",
            END: END,
        },
    )
    graph.add_edge("execute_tool", "verify_step")
    graph.add_conditional_edges(
        "verify_step",
        _decide_after_verify,
        {
            "check_policy": "check_policy",
            "finalize_report": "finalize_report",
        },
    )
    graph.add_edge("finalize_report", END)

    return graph.compile()


compiled_flowpilot_graph = build_workflow_graph()
