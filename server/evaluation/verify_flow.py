from fastapi.testclient import TestClient

from app.api.deps import get_database
from app.core.config import settings
from app.main import app
from evaluation.in_memory_db import InMemoryDatabase


def run_smoke_verification() -> None:
    """Exercise auth, RBAC, tenant isolation, LangGraph HITL, replay, and audit endpoints."""
    fake_db = InMemoryDatabase()
    if not settings.jwt_access_secret:
        settings.jwt_access_secret = "smoke-access-secret-key-32bytes-ok"
    if not settings.jwt_refresh_secret:
        settings.jwt_refresh_secret = "smoke-refresh-secret-key-32bytes-ok"

    app.dependency_overrides[get_database] = lambda: fake_db

    try:
        with TestClient(app) as client:
            health = client.get("/api/v1/health")
            assert health.status_code == 200 and health.json()["status"] == "ok"

            reg_a = client.post(
                "/api/v1/auth/register",
                json={
                    "name": "Alice Admin",
                    "email": "alice@smoke-a.io",
                    "password": "Password123!",
                    "organization_name": "Smoke Org A",
                },
            )
            assert reg_a.status_code == 201, reg_a.text
            headers_a = {"Authorization": f"Bearer {reg_a.json()['tokens']['access_token']}"}

            reg_b = client.post(
                "/api/v1/auth/register",
                json={
                    "name": "Bob Admin",
                    "email": "bob@smoke-b.io",
                    "password": "Password123!",
                    "organization_name": "Smoke Org B",
                },
            )
            assert reg_b.status_code == 201, reg_b.text
            headers_b = {"Authorization": f"Bearer {reg_b.json()['tokens']['access_token']}"}

            workflows = client.get("/api/v1/workflows", headers=headers_a).json()
            assert len(workflows) == 3
            by_slug = {wf["slug"]: wf for wf in workflows}

            # Tenant isolation: Org B cannot run Org A's workflow
            cross_run = client.post(
                f"/api/v1/workflows/{by_slug['vendor-invoice-approval']['id']}/run?wait=true",
                headers=headers_b,
                json={"customer_code": "CUST-1004", "request_text": "Cross-tenant test", "use_llm": False},
            )
            assert cross_run.status_code == 404

            # Happy path + SSE stream
            happy = client.post(
                f"/api/v1/workflows/{by_slug['vendor-invoice-approval']['id']}/run?wait=true",
                headers=headers_a,
                json={"customer_code": "CUST-1004", "request_text": "Audit INV-8841", "use_llm": False},
            )
            assert happy.status_code == 201 and happy.json()["status"] == "completed"
            sse = client.get(f"/api/v1/executions/{happy.json()['id']}/stream", headers=headers_a)
            assert sse.status_code == 200 and '"type": "status"' in sse.text

            # HITL pause + approve resume
            paused = client.post(
                f"/api/v1/workflows/{by_slug['refund-escalation-triage']['id']}/run?wait=true",
                headers=headers_a,
                json={"customer_code": "CUST-1001", "request_text": "Refund duplicate charge", "use_llm": False},
            )
            assert paused.json()["status"] == "awaiting_approval"
            pending = client.get("/api/v1/approvals?status=pending", headers=headers_a).json()
            assert len(pending) == 1
            decided = client.post(
                f"/api/v1/approvals/{pending[0]['id']}/decide?wait=true",
                headers=headers_a,
                json={"decision": "approved", "note": "Smoke verified"},
            )
            assert decided.status_code == 200 and decided.json()["status"] == "approved"
            resumed = client.get(f"/api/v1/executions/{paused.json()['id']}", headers=headers_a).json()
            assert resumed["status"] == "completed"

            # Policy block + replay recovery
            client.patch("/api/v1/tools/task_create_assign", headers=headers_a, json={"is_enabled": False})
            blocked = client.post(
                f"/api/v1/workflows/{by_slug['vendor-invoice-approval']['id']}/run?wait=true",
                headers=headers_a,
                json={"customer_code": "CUST-1004", "request_text": "Blocked test", "use_llm": False},
            )
            assert blocked.json()["status"] == "failed"
            client.patch("/api/v1/tools/task_create_assign", headers=headers_a, json={"is_enabled": True})
            replayed = client.post(
                f"/api/v1/executions/{blocked.json()['id']}/replay?wait=true",
                headers=headers_a,
            )
            assert replayed.status_code == 200 and replayed.json()["status"] == "completed"

            # Audit logs check
            logs = client.get("/api/v1/audit-logs", headers=headers_a).json()
            events = {item["event_type"] for item in logs}
            assert {"run_started", "policy_blocked", "approval_requested", "approval_decided", "replayed"}.issubset(events)
    finally:
        app.dependency_overrides.clear()

    print("verify_flow passed: health, auth, isolation, SSE, HITL resume, policy block, replay, and audit.")


if __name__ == "__main__":
    run_smoke_verification()
