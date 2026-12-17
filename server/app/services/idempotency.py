import hashlib
import json
from datetime import UTC, datetime

from bson import ObjectId
from pymongo.errors import DuplicateKeyError


def build_idempotency_key(
    execution_id: str,
    step_index: int,
    tool_name: str,
    args: dict,
) -> str:
    """Build a deterministic SHA-256 idempotency key for a tool call step."""
    canonical_args = json.dumps(args, sort_keys=True, separators=(",", ":"), default=str)
    digest = hashlib.sha256(canonical_args.encode("utf-8")).hexdigest()[:16]
    return f"{execution_id}:{step_index}:{tool_name}:{digest}"


async def get_cached_tool_result(db, organization_id: str, key: str) -> dict | None:
    """Return a previously stored idempotent tool output, if present."""
    return await db["idempotencyKeys"].find_one(
        {"organizationId": organization_id, "key": key}
    )


async def save_tool_result(
    db,
    organization_id: str,
    key: str,
    tool_name: str,
    execution_id: str,
    result: dict,
) -> None:
    """Persist a tool output under its unique organization idempotency key."""
    doc = {
        "_id": ObjectId(),
        "organizationId": organization_id,
        "key": key,
        "toolName": tool_name,
        "executionId": execution_id,
        "cachedResult": result,
        "createdAt": datetime.now(UTC),
    }
    try:
        await db["idempotencyKeys"].insert_one(doc)
    except DuplicateKeyError:
        return
