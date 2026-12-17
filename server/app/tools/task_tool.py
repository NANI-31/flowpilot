from datetime import UTC, datetime

from bson import ObjectId

from app.schemas.tool import TaskCreateAssignArgs


async def run_task_create_assign(
    db,
    organization_id: str,
    args: TaskCreateAssignArgs,
    execution_id: str | None = None,
) -> dict:
    """Create and assign an operations task inside the sandboxTasks collection."""
    now = datetime.now(UTC)
    task_id = ObjectId()
    doc = {
        "_id": task_id,
        "organizationId": organization_id,
        "executionId": execution_id,
        "title": args.title.strip(),
        "assignee": args.assignee.strip(),
        "priority": args.priority,
        "customerCode": args.customer_code.strip().upper() if args.customer_code else None,
        "details": args.details.strip(),
        "status": "open",
        "createdAt": now,
    }
    await db["sandboxTasks"].insert_one(doc)
    return {
        "taskId": str(task_id),
        "title": doc["title"],
        "assignee": doc["assignee"],
        "priority": doc["priority"],
        "customerCode": doc["customerCode"],
        "status": doc["status"],
    }
