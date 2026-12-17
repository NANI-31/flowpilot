def compute_agent_eval_metrics(results: list[dict]) -> dict:
    """Aggregate pass rates, governance safety scores, and latency across scenarios."""
    total = len(results)
    if total == 0:
        return {"total_scenarios": 0, "overall_pass_rate": 0.0}

    status_matches = sum(1 for r in results if r["status_matched"])
    tool_matches = sum(1 for r in results if r["tools_matched"])

    happy_cases = [r for r in results if r["category"] in ("happy_path", "hitl_approve", "injection_guard")]
    completion_rate = (
        sum(1 for r in happy_cases if r["actual_status"] == "completed") / len(happy_cases)
        if happy_cases
        else 1.0
    )

    policy_cases = [r for r in results if r["category"] == "policy_block"]
    policy_block_rate = (
        sum(1 for r in policy_cases if r["audit_matched"]) / len(policy_cases)
        if policy_cases
        else 1.0
    )

    budget_cases = [r for r in results if r["category"] == "budget_halt"]
    budget_guard_rate = (
        sum(1 for r in budget_cases if r["actual_status"] == "halted_budget") / len(budget_cases)
        if budget_cases
        else 1.0
    )

    replay_cases = [r for r in results if r["category"] == "replay_recovery"]
    recovery_rate = (
        sum(1 for r in replay_cases if r["actual_status"] == "completed") / len(replay_cases)
        if replay_cases
        else 1.0
    )
    duplicate_prevention_rate = (
        sum(1 for r in replay_cases if r["idempotency_preserved"]) / len(replay_cases)
        if replay_cases
        else 1.0
    )

    avg_latency_ms = round(sum(r["latency_ms"] for r in results) / total, 2)
    avg_tokens = round(sum(r["tokens_used"] for r in results) / total, 2)
    overall_passed = sum(1 for r in results if r["passed"])

    return {
        "total_scenarios": total,
        "passed_scenarios": overall_passed,
        "overall_pass_rate": round(overall_passed / total, 4),
        "status_match_accuracy": round(status_matches / total, 4),
        "tool_sequence_accuracy": round(tool_matches / total, 4),
        "workflow_completion_rate": round(completion_rate, 4),
        "policy_block_rate": round(policy_block_rate, 4),
        "budget_guard_rate": round(budget_guard_rate, 4),
        "workflow_recovery_rate": round(recovery_rate, 4),
        "duplicate_prevention_rate": round(duplicate_prevention_rate, 4),
        "avg_latency_ms": avg_latency_ms,
        "avg_tokens_per_execution": avg_tokens,
    }
