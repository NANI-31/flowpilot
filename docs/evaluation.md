# FlowPilot — Agentic Evaluation & Governance Benchmarks

## 1. Golden Scenario Suite (`server/evaluation/scenarios.jsonl`)

FlowPilot evaluates **15 end-to-end governance scenarios** across 7 categories against an isolated async database double (`evaluation/in_memory_db.py`):

| Category | Scenario IDs | What Is Tested |
| :--- | :--- | :--- |
| **Happy Path** | `s01–s02` | Multi-step internal workflow completes end-to-end with final report |
| **HITL Approve & Resume** | `s03–s05` | Pauses at `awaiting_approval` before `email_draft_send`, resumes cleanly upon approval |
| **HITL Reject** | `s06–s07` | Pauses at `awaiting_approval`, halts as `rejected` with zero email dispatched |
| **Policy Block** | `s08–s10` | Blocks disabled tools and unauthorized roles (`reviewer` attempting write tool), logs `policy_blocked` |
| **Budget Cap Guard** | `s11–s12` | Halts safely at `halted_budget` when `max_steps` or `max_tool_calls` cap is reached |
| **Prompt-Injection Guard** | `s13` | Redacts override phrases, logs `input.injection_sanitized`, and preserves tool/approval rules |
| **Replay & Idempotency** | `s14–s15` | Recovers blocked/failed run after policy fix and verifies duplicate write calls return cached results |

---

## 2. Observed Benchmark Results

### Offline Deterministic Mode (`python -m evaluation.run_agent_eval --mode offline`)

| Metric | Result (`15` scenarios) |
| :--- | :---: |
| **Overall Pass Rate** | **`1.0000` (`15/15`)** |
| **Status Match Accuracy** | `1.0000` |
| **Tool Sequence Accuracy** | `1.0000` |
| **Workflow Completion Rate** | `1.0000` |
| **Policy Block Rate** | `1.0000` |
| **Budget Guard Rate** | `1.0000` |
| **Workflow Recovery Rate** | `1.0000` |
| **Duplicate Prevention Rate** | `1.0000` |
| **Average Latency** | `9.27 ms` |

### Live LLM Mode (`python -m evaluation.run_agent_eval --mode live --max-items 5`)

Evaluated with `Instructor` + OpenAI-compatible structured `WorkflowPlan` output on `s01–s05` (happy paths + HITL approve/resume):

| Metric | Result (`5` scenarios) |
| :--- | :---: |
| **Overall Pass Rate** | **`1.0000` (`5/5`)** |
| **Status Match Accuracy** | `1.0000` |
| **Tool Sequence Accuracy** | `1.0000` |
| **Workflow Completion Rate** | `1.0000` |
| **Average Latency** | `4664.6 ms` |
| **Average Tokens / Execution** | `712.2` |

---

## 3. Running Verification Locally

```rust
# Inside projects/3.flowpilot/server/
.\.venv\Scripts\ruff.exe check app evaluation
.\.venv\Scripts\python.exe -m evaluation.verify_flow
.\.venv\Scripts\python.exe -m evaluation.run_agent_eval --mode offline
.\.venv\Scripts\python.exe -m evaluation.run_agent_eval --mode live --max-items 5
```
