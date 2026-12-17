# FlowPilot — Governed AI Business Workflow Automation

A multi-tenant **Agentic AI Workflow Automation Platform** built with **LangGraph**, **FastAPI**, **Pydantic v2 / Instructor**, **MongoDB Atlas**, and **React 19 + Vite 8 + Tailwind CSS v4**.

> **Core Engineering Principle**: The LLM proposes structured plans and tool calls, never possesses unrestricted authority to execute them. Deterministic Python guards enforce tool allowlists, RBAC permissions, execution budgets, idempotency keys, and human-in-the-loop (HITL) approval gates outside the LLM.

---

## Architecture Overview

- **`client/`** (Vercel): React 19 + Vite 8 + Tailwind CSS v4 + Redux Toolkit + Radix UI + Axios + SSE live monitor.
- **`server/`** (Render): Unified FastAPI backend with `PyJWT` + `bcrypt` RBAC (`admin`, `operator`, `reviewer`), `Motor` (MongoDB Atlas), `LangGraph` stateful orchestrator, `Instructor` structured planner, idempotent sandbox tools, and agentic evaluation harness.
- **Documentation**:
  - [Architecture & State Machine](file:///d:/Data/Github/portfolio/projects/3.flowpilot/docs/architecture.md)
  - [Evaluation & Governance Benchmarks](file:///d:/Data/Github/portfolio/projects/3.flowpilot/docs/evaluation.md)
  - [Server Code Reading Guide](file:///d:/Data/Github/portfolio/projects/3.flowpilot/server/README.md)
  - [Implementation Blueprint](file:///d:/Data/Github/portfolio/projects/3.flowpilot/plan.md)

---

## Key Capabilities

1. **Multi-Tenant Workflows & Versioning**: Register an organization to auto-seed 3 enterprise templates (`Refund & Escalation Triage`, `VIP Lead Onboarding`, `Vendor Invoice & Ops Audit`), 4 governed tools, and 4 sandbox CRM records (`CUST-1001`–`CUST-1004`).
2. **Deterministic Policy & Budget Guard**: Every planned step is checked against `allowedTools`, `toolRegistry.isEnabled`, `allowedRoles`, `rateLimitPerRun`, Pydantic v2 schemas, and `max_steps` / `max_tool_calls` / `max_tokens` caps.
3. **Human-in-the-Loop (HITL) Pause & Resume**: Sensitive actions (e.g., `email_draft_send`) checkpoint `FlowState` in MongoDB (`awaiting_approval`) and resume cleanly from the exact paused step upon reviewer approval—or terminate with an audit entry on rejection.
4. **Idempotent Replay & Prompt-Injection Defense**: SHA-256 `idempotencyKeys` prevent duplicate mutations during failure recovery, while untrusted inputs are sanitized and logged (`input.injection_sanitized`).
5. **Live SSE Execution Trace & Audit Logs**: Watch LangGraph nodes stream live into `ExecutionDetailPage`, inspect input/output payloads, and audit every governance decision.

---

## Local Development Setup

### 1. Backend (`server/`)

Configure `server/.env` with `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `LLM_API_KEY` (OpenRouter or OpenAI), then start FastAPI:

```rust
cd server
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (`client/`)

```rust
cd client
pnpm install
pnpm dev
```

Open `http://localhost:5173/register` to provision a workspace and launch workflows, or inspect Swagger at `http://127.0.0.1:8000/docs`.

---

## Verification & Evaluation Summary

| Check | Scope | Result |
| :--- | :--- | :--- |
| **`pnpm --dir client run lint`** | `oxlint` across `43` files (`104` rules) | **0 warnings, 0 errors** |
| **`pnpm --dir client run build`** | `vite v8.4.3` Rolldown production chunks | **Passed** (`289ms`) |
| **`ruff check app evaluation`** | All backend & eval Python modules | **All checks passed!** |
| **`python -m evaluation.verify_flow`** | Health, Auth, Isolation, SSE, HITL, Policy Block, Replay, Audit | **Passed** |
| **`python -m evaluation.run_agent_eval --mode offline`** | `15` golden governance scenarios | **`15/15` passed (`1.0` pass rate, `9.27 ms` avg)** |
| **`python -m evaluation.run_agent_eval --mode live --max-items 5`** | Live `Instructor` LLM planner (`s01–s05`) | **`5/5` passed (`1.0` pass rate, `712.2` avg tokens)** |
