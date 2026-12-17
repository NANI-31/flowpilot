# FlowPilot — System & Agentic Architecture

## 1. Deployment & Service Topology (Docker-Free)

FlowPilot uses a clean two-service deployment topology with **zero Docker** and **zero Redis** required for the MVP:

```rust
React Workflow Studio (Vercel — client/)
        │   VITE_API_URL + Bearer JWT + CORS
        ▼  REST + SSE (/api/v1/*)
Unified Python FastAPI + LangGraph Service (Render — server/)
   ├── Auth & RBAC Layer (PyJWT Access/Refresh · admin / operator / reviewer · organizationId guard)
   ├── LangGraph Orchestrator (Single StateGraph + MongoDB Checkpointer)
   ├── Deterministic Policy & Budget Guard (Allowlist · Role Check · Rate Limit · Pydantic v2 · Budget Caps)
   ├── Idempotent Sandbox Tools (crm_lookup_update · task_create_assign · email_draft_send · report_generate)
   └── MongoDB Atlas (10 core collections + 4 sandbox collections)
```

---

## 2. LangGraph State Machine & HITL Pause/Resume

The compiled graph in `server/app/graph/workflow_graph.py` uses **one orchestrator** (`StateGraph(FlowState)`) rather than multiple uncontrolled autonomous agents:

```rust
START ─► route_entry
           ├── (fresh run)         ─► validate_input ─► plan_steps ─► check_policy
           ├── (replay)            ─────────────────────────────────► check_policy
           └── (approval_approved) ─────────────────────────────────► execute_tool

check_policy
  ├── budget exceeded               ─► END (status = halted_budget, audit = budget_halted)
  ├── policy/schema violation       ─► END (status = failed, audit = policy_blocked)
  ├── approval required & unapproved ─► END (status = awaiting_approval, creates approvalRequests doc)
  └── authorized                    ─► execute_tool ─► verify_step
                                                         ├── more steps ─► check_policy
                                                         └── done       ─► finalize_report ─► END
```

### Why This Pattern Matters
1. **The LLM Only Proposes**: `llm_client.py` generates a Pydantic-validated `WorkflowPlan`, never executes tools directly.
2. **Deterministic Authorization Outside the LLM**: `policies.py` checks `workflowDefinitions.allowedTools`, `toolRegistry.isEnabled`, `allowedRoles`, `rateLimitPerRun`, and Pydantic argument schemas before every step.
3. **Restart-Safe HITL Checkpoints**: `checkpointer.py` persists full JSON-serializable `FlowState` inside `workflowExecutions.checkpointState`. When a reviewer approves via `POST /api/v1/approvals/{id}/decide`, `execution_runner.py` reloads the checkpoint and resumes directly at `execute_tool`.
4. **Idempotent Replay**: Every write tool computes `idempotencyKey = "{executionId}:{stepIndex}:{toolName}:{argsSha256[:16]}"` and caches outputs in `idempotencyKeys`, preventing duplicate emails or double CRM updates during retries.
5. **Prompt-Injection Isolation**: `sanitize_untrusted_text()` strips override phrases, tags `input.injection_sanitized` in `auditLogs`, and wraps user inputs in `<UNTRUSTED_INPUT>` delimiters.

---

## 3. MongoDB Atlas Collections & Scoping

Every tenant collection stores `organizationId` and enforces isolation inside `deps.py` and route queries:

| Collection | Responsibility | Key Indexes |
| :--- | :--- | :--- |
| **`users`** | Auth accounts, bcrypt hashes, RBAC roles, refresh token hashes | `{ email: 1 }` (unique), `{ organizationId: 1, role: 1 }` |
| **`organizations`** | Tenant workspace metadata and default budget caps | `{ slug: 1 }` (unique) |
| **`workflowDefinitions`** | Workflow metadata, `allowedTools[]`, `approvalRequiredTools[]` | `{ organizationId: 1, slug: 1 }` (unique) |
| **`workflowVersions`** | Immutable versioned system prompts, blueprints, and budgets | `{ organizationId: 1, workflowId: 1, version: -1 }` (unique) |
| **`workflowExecutions`** | Run status, budget counters, `checkpointState`, `finalReport` | `{ organizationId: 1, createdAt: -1 }`, `{ organizationId: 1, status: 1 }` |
| **`executionSteps`** | Step-by-step node inputs, outputs, latency, and `idempotencyKey` | `{ organizationId: 1, executionId: 1, stepIndex: 1 }` |
| **`approvalRequests`** | Pending/approved/rejected HITL checkpoints and reviewer notes | `{ organizationId: 1, status: 1, createdAt: -1 }` |
| **`toolRegistry`** | Per-tenant tool enablement, `requiresApproval`, `allowedRoles`, limits | `{ organizationId: 1, toolName: 1 }` (unique) |
| **`auditLogs`** | Immutable governance trail (`policy_blocked`, `budget_halted`, etc.) | `{ organizationId: 1, createdAt: -1 }`, `{ organizationId: 1, executionId: 1 }` |
| **`idempotencyKeys`** | Atomic unique key store preventing duplicate side effects | `{ organizationId: 1, key: 1 }` (unique) |
| **`sandbox*` (4 collections)** | `sandboxCustomers`, `sandboxTasks`, `sandboxEmails`, `sandboxReports` | Scoped by `organizationId` |
