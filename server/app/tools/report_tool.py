from datetime import UTC, datetime

from bson import ObjectId

from app.schemas.tool import ReportGenerateArgs


async def run_report_generate(
    db,
    organization_id: str,
    args: ReportGenerateArgs,
    execution_id: str | None = None,
) -> dict:
    """Store a structured workflow execution report in the sandboxReports collection."""
    now = datetime.now(UTC)
    report_id = ObjectId()
    doc = {
        "_id": report_id,
        "organizationId": organization_id,
        "executionId": execution_id,
        "title": args.title.strip(),
        "summary": args.summary.strip(),
        "findings": [item.strip() for item in args.findings if item.strip()],
        "customerCode": args.customer_code.strip().upper() if args.customer_code else None,
        "createdAt": now,
    }
    await db["sandboxReports"].insert_one(doc)
    return {
        "reportId": str(report_id),
        "title": doc["title"],
        "summary": doc["summary"],
        "findingsCount": len(doc["findings"]),
    }
