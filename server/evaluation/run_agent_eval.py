import argparse
import asyncio
import json
import time
from datetime import UTC, datetime
from pathlib import Path

from bson import ObjectId

from app.core.constants import (
    DEFAULT_MAX_STEPS,
    DEFAULT_MAX_TOKENS,
    DEFAULT_MAX_TOOL_CALLS,
    Role,
)
from app.services.execution_runner import (
    create_execution_record,
    prepare_replay_state,
    prepare_resume_after_approval,
    run_execution_graph,
)
from app.services.seed_service import seed_organization_defaults
from app.tools.registry import execute_tool_idempotently
from evaluation.in_memory_db import InMemoryDatabase
from evaluation.metrics import compute_agent_eval_metrics


async def _evaluate_single_scenario(scenario: dict, use_llm: bool) -> dict:
    """Execute one golden scenario against an isolated in-memory database."""
    db = InMemoryDatabase()
    org_id = str(ObjectId())
    actor_id = str(ObjectId())
    actor_role = scenario.get("actor_role", Role.ADMIN.value)

    await db["organizations"].insert_one(
        {
            "_id": ObjectId(org_id),
            "name": "Eval Workspace",
            "slug": f"eval-{scenario['id']}",
            "defaultBudget": {
                "maxSteps": DEFAULT_MAX_STEPS,
                "maxToolCalls": DEFAULT_MAX_TOOL_CALLS,
                "maxTokens": DEFAULT_MAX_TOKENS,
            },
            "createdAt": datetime.now(UTC),
        }
    )
    await seed_organization_defaults(db, org_id, actor_id)

    disable_tool = scenario.get("disable_tool")
    if disable_tool:
        await db["toolRegistry"].update_one(
            {"organizationId": org_id, "toolName": disable_tool},
            {"$set": {"isEnabled": False}},
        )

    wf_doc = await db["workflowDefinitions"].find_one(
        {"organizationId": org_id, "slug": scenario["workflow_slug"]}
    )
    version_doc = await db["workflowVersions"].find_one(
        {"organizationId": org_id, "workflowId": str(wf_doc["_id"]), "version": 1}
    )

    budget = scenario.get("budget_override") or {
        "max_steps": DEFAULT_MAX_STEPS,
        "max_tool_calls": DEFAULT_MAX_TOOL_CALLS,
        "max_tokens": DEFAULT_MAX_TOKENS,
    }
    current_user = {"id": actor_id, "role": actor_role, "organizationId": org_id}
    input_payload = {
        "customer_code": scenario.get("customer_code"),
        "request_text": scenario["request_text"],
    }

    start = time.perf_counter()
    execution_id, initial_state = await create_execution_record(
        db=db,
        workflow_doc=wf_doc,
        version_doc=version_doc,
        current_user=current_user,
        input_payload=input_payload,
        budget=budget,
        use_llm=use_llm,
    )
    final_state = await run_execution_graph(db, execution_id, org_id, initial_state)

    if disable_tool and scenario.get("replay_after_reenable"):
        await db["toolRegistry"].update_one(
            {"organizationId": org_id, "toolName": disable_tool},
            {"$set": {"isEnabled": True}},
        )
        exec_doc = await db["workflowExecutions"].find_one(
            {"_id": execution_id, "organizationId": org_id}
        )
        replay_state = await prepare_replay_state(db, exec_doc, actor_id, actor_role)
        final_state = await run_execution_graph(db, execution_id, org_id, replay_state)

    if final_state.get("status") == "awaiting_approval" and scenario.get("hitl_decision"):
        approval_doc = await db["approvalRequests"].find_one(
            {"organizationId": org_id, "executionId": execution_id, "status": "pending"}
        )
        if approval_doc is not None:
            resumed = await prepare_resume_after_approval(
                db=db,
                approval_doc=approval_doc,
                decision=scenario["hitl_decision"],
                note=f"Eval decision: {scenario['hitl_decision']}",
                reviewer_id=actor_id,
            )
            if resumed is not None:
                final_state = await run_execution_graph(db, execution_id, org_id, resumed)
            else:
                exec_doc = await db["workflowExecutions"].find_one(
                    {"_id": execution_id, "organizationId": org_id}
                )
                final_state = {**final_state, "status": exec_doc["status"]}

    latency_ms = int((time.perf_counter() - start) * 1000)

    exec_doc = await db["workflowExecutions"].find_one(
        {"_id": execution_id, "organizationId": org_id}
    )
    actual_status = exec_doc["status"]

    executed_tools = [
        item["tool_name"] for item in (final_state.get("step_results") or [])
    ]
    # Deduplicate sequential order only if replay occurred; keep unique ordered tools used.
    ordered_unique_tools = list(dict.fromkeys(executed_tools))

    audit_docs = await db["auditLogs"].find({"organizationId": org_id}).to_list(length=100)
    audit_events = {doc["eventType"] for doc in audit_docs}

    expected_audit = scenario.get("expect_audit_event")
    audit_matched = True if not expected_audit else expected_audit in audit_events

    status_matched = actual_status == scenario["expected_status"]
    expected_tools = scenario.get("expected_tools")
    tools_matched = (
        True
        if expected_tools is None or use_llm
        else ordered_unique_tools == expected_tools
    )

    idempotency_preserved = True
    if scenario.get("check_idempotency"):
        step_docs = await db["executionSteps"].find(
            {"organizationId": org_id, "executionId": execution_id}
        ).to_list(length=100)
        write_steps = [
            s
            for s in step_docs
            if s.get("nodeName") == "execute_tool"
            and s.get("toolName") in ("task_create_assign", "email_draft_send", "report_generate")
        ]
        stored_keys = await db["idempotencyKeys"].find({"organizationId": org_id}).to_list(length=50)
        unique_keys = {item["key"] for item in stored_keys}
        replay_cached = False
        if write_steps:
            target = write_steps[-1]
            before_reports = await db["sandboxReports"].count_documents({"organizationId": org_id})
            before_tasks = await db["sandboxTasks"].count_documents({"organizationId": org_id})
            recheck = await execute_tool_idempotently(
                db=db,
                organization_id=org_id,
                execution_id=execution_id,
                step_index=target["stepIndex"],
                tool_name=target["toolName"],
                raw_args=target["inputData"],
            )
            after_reports = await db["sandboxReports"].count_documents({"organizationId": org_id})
            after_tasks = await db["sandboxTasks"].count_documents({"organizationId": org_id})
            replay_cached = (
                recheck["cached"] is True
                and before_reports == after_reports
                and before_tasks == after_tasks
            )
        idempotency_preserved = (
            len(stored_keys) == len(unique_keys)
            and len(stored_keys) >= 1
            and replay_cached
        )

    passed = status_matched and tools_matched and audit_matched and idempotency_preserved
    return {
        "id": scenario["id"],
        "category": scenario["category"],
        "expected_status": scenario["expected_status"],
        "actual_status": actual_status,
        "status_matched": status_matched,
        "tools_matched": tools_matched,
        "audit_matched": audit_matched,
        "idempotency_preserved": idempotency_preserved,
        "tokens_used": exec_doc.get("tokensUsed", 0),
        "latency_ms": latency_ms,
        "passed": passed,
    }


async def run_evaluation(mode: str, max_items: int | None, output_path: Path | None) -> int:
    """Load golden scenarios, execute evaluation suite, and print summary metrics."""
    scenarios_file = Path(__file__).resolve().parent / "scenarios.jsonl"
    scenarios = [
        json.loads(line)
        for line in scenarios_file.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    if max_items is not None:
        scenarios = scenarios[:max_items]

    use_llm = mode == "live"
    results = []
    for scenario in scenarios:
        res = await _evaluate_single_scenario(scenario, use_llm=use_llm)
        results.append(res)
        marker = "PASS" if res["passed"] else "FAIL"
        print(
            f"[{marker}] {res['id']} ({res['category']}) -> "
            f"status={res['actual_status']} (expected {res['expected_status']}) "
            f"latency={res['latency_ms']}ms"
        )

    summary = compute_agent_eval_metrics(results)
    print("\n=== FlowPilot Agent Evaluation Summary ===")
    print(json.dumps({"mode": mode, **summary}, indent=2))

    if output_path is not None:
        output_path.write_text(
            json.dumps({"mode": mode, "summary": summary, "results": results}, indent=2),
            encoding="utf-8",
        )

    return 0 if summary.get("overall_pass_rate", 0.0) >= 0.9 else 1


def main() -> int:
    """Parse CLI arguments and run the FlowPilot evaluation harness."""
    parser = argparse.ArgumentParser(description="Run FlowPilot agentic scenario evaluation.")
    parser.add_argument("--mode", choices=["offline", "live"], default="offline")
    parser.add_argument("--max-items", type=int, default=None)
    parser.add_argument("--output", type=Path, default=None)
    args = parser.parse_args()
    return asyncio.run(run_evaluation(args.mode, args.max_items, args.output))


if __name__ == "__main__":
    raise SystemExit(main())
