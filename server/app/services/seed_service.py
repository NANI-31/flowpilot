from datetime import UTC, datetime

from bson import ObjectId

from app.core.constants import (
    DEFAULT_MAX_STEPS,
    DEFAULT_MAX_TOKENS,
    DEFAULT_MAX_TOOL_CALLS,
    Role,
    ToolName,
    ToolRiskLevel,
)


def _default_tools(organization_id: str, now: datetime) -> list[dict]:
    """Return the 4 default governed tools for a newly registered organization."""
    return [
        {
            "_id": ObjectId(),
            "organizationId": organization_id,
            "toolName": ToolName.CRM_LOOKUP_UPDATE.value,
            "displayName": "CRM Lookup & Account Update",
            "description": "Looks up sandbox CRM customer records or updates tier/refund status.",
            "riskLevel": ToolRiskLevel.WRITE.value,
            "isEnabled": True,
            "requiresApproval": False,
            "allowedRoles": [Role.ADMIN.value, Role.OPERATOR.value],
            "rateLimitPerRun": 3,
            "updatedAt": now,
        },
        {
            "_id": ObjectId(),
            "organizationId": organization_id,
            "toolName": ToolName.TASK_CREATE_ASSIGN.value,
            "displayName": "Operations Task Creator",
            "description": "Creates and assigns follow-up tasks on the internal ops board.",
            "riskLevel": ToolRiskLevel.WRITE.value,
            "isEnabled": True,
            "requiresApproval": False,
            "allowedRoles": [Role.ADMIN.value, Role.OPERATOR.value],
            "rateLimitPerRun": 3,
            "updatedAt": now,
        },
        {
            "_id": ObjectId(),
            "organizationId": organization_id,
            "toolName": ToolName.EMAIL_DRAFT_SEND.value,
            "displayName": "Customer Email Dispatch",
            "description": "Sends external customer communication via sandbox inbox (approval-gated).",
            "riskLevel": ToolRiskLevel.SENSITIVE.value,
            "isEnabled": True,
            "requiresApproval": True,
            "allowedRoles": [Role.ADMIN.value, Role.OPERATOR.value],
            "rateLimitPerRun": 2,
            "updatedAt": now,
        },
        {
            "_id": ObjectId(),
            "organizationId": organization_id,
            "toolName": ToolName.REPORT_GENERATE.value,
            "displayName": "Execution Report Builder",
            "description": "Compiles structured workflow summaries and stores final audit reports.",
            "riskLevel": ToolRiskLevel.READ.value,
            "isEnabled": True,
            "requiresApproval": False,
            "allowedRoles": [Role.ADMIN.value, Role.OPERATOR.value, Role.REVIEWER.value],
            "rateLimitPerRun": 2,
            "updatedAt": now,
        },
    ]


def _default_workflows(organization_id: str, actor_id: str, now: datetime) -> tuple[list[dict], list[dict]]:
    """Build 3 starter workflow templates and their v1 version records."""
    templates = [
        {
            "slug": "refund-escalation-triage",
            "name": "Refund & Escalation Triage",
            "category": "Customer Ops",
            "description": "Looks up customer billing history, creates an ops review task, requests human approval before emailing a refund confirmation, and compiles a summary report.",
            "allowedTools": [
                ToolName.CRM_LOOKUP_UPDATE.value,
                ToolName.TASK_CREATE_ASSIGN.value,
                ToolName.EMAIL_DRAFT_SEND.value,
                ToolName.REPORT_GENERATE.value,
            ],
            "approvalRequiredTools": [ToolName.EMAIL_DRAFT_SEND.value],
            "systemPrompt": "Triage customer refund/escalation requests safely. Always look up CRM records before proposing actions.",
            "stepBlueprints": [
                "Look up CRM customer record",
                "Create billing review task",
                "Send customer resolution email (approval required)",
                "Generate final triage report",
            ],
        },
        {
            "slug": "vip-lead-onboarding",
            "name": "VIP Lead Onboarding",
            "category": "Revenue Ops",
            "description": "Upgrades high-value CRM accounts, assigns an onboarding specialist task, drafts a welcome email for approval, and records an onboarding brief.",
            "allowedTools": [
                ToolName.CRM_LOOKUP_UPDATE.value,
                ToolName.TASK_CREATE_ASSIGN.value,
                ToolName.EMAIL_DRAFT_SEND.value,
                ToolName.REPORT_GENERATE.value,
            ],
            "approvalRequiredTools": [ToolName.EMAIL_DRAFT_SEND.value],
            "systemPrompt": "Coordinate VIP customer onboarding across CRM, task tracking, and welcome outreach.",
            "stepBlueprints": [
                "Verify & update VIP CRM status",
                "Assign onboarding kickoff task",
                "Send VIP welcome email (approval required)",
                "Generate onboarding summary report",
            ],
        },
        {
            "slug": "vendor-invoice-approval",
            "name": "Vendor Invoice & Ops Audit",
            "category": "Finance Ops",
            "description": "Inspects vendor/account status, logs finance verification tasks, and produces a governance audit report without sending external emails.",
            "allowedTools": [
                ToolName.CRM_LOOKUP_UPDATE.value,
                ToolName.TASK_CREATE_ASSIGN.value,
                ToolName.REPORT_GENERATE.value,
            ],
            "approvalRequiredTools": [],
            "systemPrompt": "Audit vendor invoice discrepancies and log finance verification actions strictly using approved internal tools.",
            "stepBlueprints": [
                "Look up vendor/account record in CRM",
                "Create finance verification task",
                "Generate compliance audit report",
            ],
        },
    ]

    definitions = []
    versions = []
    for item in templates:
        wf_id = ObjectId()
        definitions.append(
            {
                "_id": wf_id,
                "organizationId": organization_id,
                "name": item["name"],
                "slug": item["slug"],
                "category": item["category"],
                "description": item["description"],
                "allowedTools": item["allowedTools"],
                "approvalRequiredTools": item["approvalRequiredTools"],
                "activeVersion": 1,
                "isTemplate": True,
                "createdAt": now,
                "updatedAt": now,
            }
        )
        versions.append(
            {
                "_id": ObjectId(),
                "organizationId": organization_id,
                "workflowId": str(wf_id),
                "version": 1,
                "systemPrompt": item["systemPrompt"],
                "stepBlueprints": item["stepBlueprints"],
                "budgetConfig": {
                    "maxSteps": DEFAULT_MAX_STEPS,
                    "maxToolCalls": DEFAULT_MAX_TOOL_CALLS,
                    "maxTokens": DEFAULT_MAX_TOKENS,
                },
                "createdBy": actor_id,
                "createdAt": now,
            }
        )

    return definitions, versions


def _default_sandbox_customers(organization_id: str, now: datetime) -> list[dict]:
    """Return 4 realistic sandbox CRM customer records for demo workflows."""
    return [
        {
            "_id": ObjectId(),
            "organizationId": organization_id,
            "customerCode": "CUST-1001",
            "name": "Aarav Mehta",
            "company": "Northstar Logistics",
            "email": "aarav.mehta@northstar-demo.io",
            "tier": "enterprise",
            "mrrUsd": 2400,
            "accountStatus": "active",
            "openRefundAmountUsd": 480,
            "notes": "Reported duplicate March invoice charge; polite escalation.",
            "updatedAt": now,
        },
        {
            "_id": ObjectId(),
            "organizationId": organization_id,
            "customerCode": "CUST-1002",
            "name": "Priya Nair",
            "company": "FinBridge Analytics",
            "email": "priya.nair@finbridge-demo.io",
            "tier": "growth",
            "mrrUsd": 850,
            "accountStatus": "active",
            "openRefundAmountUsd": 0,
            "notes": "Requested VIP onboarding workshop for 18 analysts.",
            "updatedAt": now,
        },
        {
            "_id": ObjectId(),
            "organizationId": organization_id,
            "customerCode": "CUST-1003",
            "name": "Daniel Park",
            "company": "Helios Retail Group",
            "email": "daniel.park@helios-demo.io",
            "tier": "enterprise",
            "mrrUsd": 3900,
            "accountStatus": "at_risk",
            "openRefundAmountUsd": 1200,
            "notes": "SLA breach during Q1 migration; awaiting executive follow-up.",
            "updatedAt": now,
        },
        {
            "_id": ObjectId(),
            "organizationId": organization_id,
            "customerCode": "CUST-1004",
            "name": "Elena Rostova",
            "company": "Vanguard Cloud Ops",
            "email": "elena.rostova@vanguard-demo.io",
            "tier": "starter",
            "mrrUsd": 199,
            "accountStatus": "active",
            "openRefundAmountUsd": 0,
            "notes": "Vendor invoice INV-8841 pending quarterly compliance check.",
            "updatedAt": now,
        },
    ]


async def seed_organization_defaults(db, organization_id: str, actor_id: str) -> dict:
    """Seed tools, workflow templates, and sandbox CRM data once per organization."""
    now = datetime.now(UTC)
    seeded = {"tools": 0, "workflows": 0, "customers": 0}

    existing_tools = await db["toolRegistry"].count_documents({"organizationId": organization_id})
    if existing_tools == 0:
        tools = _default_tools(organization_id, now)
        await db["toolRegistry"].insert_many(tools)
        seeded["tools"] = len(tools)

    existing_workflows = await db["workflowDefinitions"].count_documents(
        {"organizationId": organization_id}
    )
    if existing_workflows == 0:
        definitions, versions = _default_workflows(organization_id, actor_id, now)
        await db["workflowDefinitions"].insert_many(definitions)
        await db["workflowVersions"].insert_many(versions)
        seeded["workflows"] = len(definitions)

    existing_customers = await db["sandboxCustomers"].count_documents(
        {"organizationId": organization_id}
    )
    if existing_customers == 0:
        customers = _default_sandbox_customers(organization_id, now)
        await db["sandboxCustomers"].insert_many(customers)
        seeded["customers"] = len(customers)

    return seeded
