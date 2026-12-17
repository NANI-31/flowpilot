# FlowPilot Server (`server/`) — Code Reading Guide

This folder is the unified **FastAPI + LangGraph** backend for FlowPilot. Every function is written in straightforward Python with explicit docstrings and deterministic governance checks outside the LLM.

## Folder Tree

```rust
server/
├── app/
│   ├── main.py                         # FastAPI entrypoint, lifespan Mongo setup, routers
│   ├── core/                           # Config, constants, MongoDB, JWT security, LLM planner
│   ├── schemas/                        # Pydantic v2 API request/response contracts
│   ├── tools/                          # 4 governed sandbox tools + idempotent registry
│   ├── graph/                          # LangGraph StateGraph, policies, nodes, checkpointer
│   ├── services/                       # Audit logging, idempotency, seed data, graph runner
│   └── api/                            # Auth, RBAC, tenant deps & REST/SSE route handlers
├── evaluation/                         # Golden scenarios, offline/live evals & smoke tests
├── requirements.txt
└── requirements-dev.txt
```

## Quick Commands

```rust
# Run FastAPI dev server (inside server/)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000

# Lint, smoke test, and offline/live agent evaluation
.\.venv\Scripts\ruff.exe check app evaluation
.\.venv\Scripts\python.exe -m evaluation.verify_flow
.\.venv\Scripts\python.exe -m evaluation.run_agent_eval --mode offline
```

---

## Step-by-Step Code Reading Order

Read the backend in this exact order to understand how requests flow from configuration to LangGraph execution and governance:

### Stage 1 — App Boot, Config & Database (`app/core/`)
1. `requirements.txt` & `requirements-dev.txt` — Production dependencies (`fastapi`, `langgraph`, `langchain-openai`, `instructor`, `motor`, `pyjwt`) and dev linter (`ruff`).
2. `app/core/config.py` — `Settings` loading `.env` values (`MONGODB_URI`, `JWT_*`, `LLM_*`) and `db_uri` / `cors_origins_list` helpers.
3. `app/core/constants.py` — Canonical enums (`Role`, `ExecutionStatus`, `ApprovalStatus`, `ToolName`, `ToolRiskLevel`) and default budget caps.
4. `app/core/db.py` — `connect_to_mongo()`, `close_mongo_connection()`, `get_db_instance()`, and `ensure_indexes()` for all 14 MongoDB collections.
5. `app/core/security.py` — `bcrypt` password hashing and `PyJWT` access/refresh token creation & verification.
6. `app/main.py` — FastAPI app initialization, lifespan DB startup/shutdown, CORS middleware, and `/api/v1/*` router registration.

### Stage 2 — Auth, Tenant Isolation & Seeding (`app/api/`, `app/services/`, `app/schemas/`)
7. `app/schemas/auth.py` — Pydantic v2 schemas for registration, login, token refresh, team members, and audit logs.
8. `app/api/deps.py` — `get_database()`, `get_current_user()`, `require_roles()`, and `find_tenant_record_or_404()` enforcing `organizationId` scoping.
9. `app/services/audit_service.py` — `record_audit_log()` writing immutable events to `auditLogs`.
10. `app/services/seed_service.py` — `seed_organization_defaults()` creating the 4 default tools, 3 workflow templates, and 4 sandbox CRM customers on org registration.
11. `app/api/routes_health.py` — `GET /api/v1/health` checking MongoDB ping and LLM config readiness.
12. `app/api/routes_auth.py` — `/register`, `/login`, `/refresh` (token rotation + reuse detection), `/logout`, `/me`, and `/members`.

### Stage 3 — Governed Tools & Idempotency (`app/tools/`, `app/services/idempotency.py`)
13. `app/schemas/tool.py` — Strict Pydantic argument schemas (`CrmLookupUpdateArgs`, `TaskCreateAssignArgs`, `EmailDraftSendArgs`, `ReportGenerateArgs`) and policy update schemas.
14. `app/services/idempotency.py` — Deterministic SHA-256 `build_idempotency_key()`, `get_cached_tool_result()`, and `save_tool_result()`.
15. `app/tools/crm_tool.py` — `run_crm_lookup_update()` reading/updating `sandboxCustomers`.
16. `app/tools/task_tool.py` — `run_task_create_assign()` creating tasks in `sandboxTasks`.
17. `app/tools/email_tool.py` — `run_email_draft_send()` saving approved messages to `sandboxEmails`.
18. `app/tools/report_tool.py` — `run_report_generate()` storing reports in `sandboxReports`.
19. `app/tools/registry.py` — `TOOL_SPECS`, `validate_tool_args()`, and `execute_tool_idempotently()`.
20. `app/api/routes_tools.py` — `GET /tools`, `PATCH /tools/{tool_name}`, and `GET /tools/sandbox-state`.

### Stage 4 — LangGraph Orchestrator, Policies & HITL (`app/graph/`, `app/core/llm_client.py`)
21. `app/graph/state.py` — `PlannedStep`, `WorkflowPlan`, and JSON-serializable `FlowState` TypedDict.
22. `app/core/llm_client.py` — `generate_workflow_plan()` using `Instructor` + OpenAI-compatible client, plus `build_deterministic_fallback_plan()` for offline/CI runs.
23. `app/graph/policies.py` — `sanitize_untrusted_text()`, `check_budget_available()`, and `evaluate_step_policy()` (allowlist, enabled flag, role check, rate limit, schema check, HITL gate).
24. `app/graph/checkpointer.py` — `save_execution_checkpoint()` and `load_execution_checkpoint()` persisting `FlowState` in MongoDB.
25. `app/graph/nodes.py` — All LangGraph nodes: `route_entry_node`, `validate_input_node`, `plan_steps_node`, `check_policy_node`, `execute_tool_node`, `verify_step_node`, `finalize_report_node`.
26. `app/graph/workflow_graph.py` — `build_workflow_graph()` wiring conditional transitions for fresh runs, HITL pause/resume, and replay into `compiled_flowpilot_graph`.

### Stage 5 — Execution Runner & Workflow/Approval/Audit APIs
27. `app/schemas/workflow.py`, `app/schemas/execution.py`, `app/schemas/approval.py` — Contracts for workflows, step traces, and HITL decisions.
28. `app/services/execution_runner.py` — `create_execution_record()`, `run_execution_graph()`, `prepare_resume_after_approval()`, and `prepare_replay_state()`.
29. `app/api/routes_workflows.py` — CRUD, immutable version publishing, and `POST /workflows/{id}/run`.
30. `app/api/routes_executions.py` — Execution list/detail, SSE `GET /executions/{id}/stream`, and `POST /executions/{id}/replay`.
31. `app/api/routes_approvals.py` — `GET /approvals` and `POST /approvals/{id}/decide` (approve/reject + resume).
32. `app/api/routes_audit.py` — `GET /audit-logs` filterable by `execution_id` and `event_type`.

### Stage 6 — Evaluation & Smoke Verification (`evaluation/`)
33. `evaluation/in_memory_db.py` — Lightweight async MongoDB double for fast, isolated verification.
34. `evaluation/scenarios.jsonl` — `15` golden governance scenarios (`s01–s15`).
35. `evaluation/metrics.py` — `compute_agent_eval_metrics()` calculating completion, policy-block, budget, recovery, and duplicate-prevention rates.
36. `evaluation/run_agent_eval.py` — CLI benchmark runner (`--mode offline` / `--mode live`).
37. `evaluation/verify_flow.py` — End-to-end FastAPI `TestClient` smoke script covering all endpoints and safety guards.

*(Plus package `__init__.py` markers in `app/`, `app/api/`, `app/core/`, `app/graph/`, `app/schemas/`, `app/services/`, `app/tools/`, and `evaluation/`.)*
