from datetime import UTC, datetime

from bson import ObjectId

from app.schemas.tool import EmailDraftSendArgs


async def run_email_draft_send(
    db,
    organization_id: str,
    args: EmailDraftSendArgs,
    execution_id: str | None = None,
) -> dict:
    """Persist an approved outbound email dispatch into the sandboxEmails inbox."""
    now = datetime.now(UTC)
    email_id = ObjectId()
    doc = {
        "_id": email_id,
        "organizationId": organization_id,
        "executionId": execution_id,
        "toEmail": args.to_email.strip().lower(),
        "subject": args.subject.strip(),
        "body": args.body.strip(),
        "customerCode": args.customer_code.strip().upper() if args.customer_code else None,
        "status": "sent_sandbox",
        "createdAt": now,
    }
    await db["sandboxEmails"].insert_one(doc)
    return {
        "emailId": str(email_id),
        "toEmail": doc["toEmail"],
        "subject": doc["subject"],
        "status": doc["status"],
    }
