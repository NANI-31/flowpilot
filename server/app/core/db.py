import certifi
from motor.motor_asyncio import AsyncIOMotorClient

from app.core.config import settings

client = None
db = None


async def connect_to_mongo():
    """Open the MongoDB Atlas client and initialize collection indexes."""
    global client, db
    uri = settings.db_uri
    if not uri:
        return None

    if client is None:
        if uri.startswith("mongodb+srv://") or "tls=true" in uri.lower():
            new_client = AsyncIOMotorClient(
                uri,
                serverSelectionTimeoutMS=10000,
                tlsCAFile=certifi.where(),
            )
        else:
            new_client = AsyncIOMotorClient(uri, serverSelectionTimeoutMS=10000)

        try:
            new_db = new_client[settings.mongodb_db_name]
            await ensure_indexes(new_db)
            client = new_client
            db = new_db
        except Exception:
            new_client.close()
            raise

    return db


async def close_mongo_connection():
    """Close the active MongoDB client when the FastAPI app shuts down."""
    global client, db
    if client is not None:
        client.close()
    client = None
    db = None


def get_db_instance():
    """Return the currently connected MongoDB database object, if any."""
    return db


async def ensure_indexes(database):
    """Create unique and query-performance indexes across FlowPilot collections."""
    await database["users"].create_index([("email", 1)], unique=True)
    await database["users"].create_index([("organizationId", 1), ("role", 1)])

    await database["organizations"].create_index([("slug", 1)], unique=True)

    await database["workflowDefinitions"].create_index(
        [("organizationId", 1), ("slug", 1)], unique=True
    )
    await database["workflowVersions"].create_index(
        [("organizationId", 1), ("workflowId", 1), ("version", -1)], unique=True
    )

    await database["workflowExecutions"].create_index(
        [("organizationId", 1), ("createdAt", -1)]
    )
    await database["workflowExecutions"].create_index(
        [("organizationId", 1), ("status", 1)]
    )

    await database["executionSteps"].create_index(
        [("organizationId", 1), ("executionId", 1), ("stepIndex", 1)]
    )

    await database["approvalRequests"].create_index(
        [("organizationId", 1), ("status", 1), ("createdAt", -1)]
    )

    await database["toolRegistry"].create_index(
        [("organizationId", 1), ("toolName", 1)], unique=True
    )

    await database["auditLogs"].create_index(
        [("organizationId", 1), ("createdAt", -1)]
    )
    await database["auditLogs"].create_index(
        [("organizationId", 1), ("executionId", 1)]
    )

    await database["idempotencyKeys"].create_index(
        [("organizationId", 1), ("key", 1)], unique=True
    )

    await database["sandboxCustomers"].create_index(
        [("organizationId", 1), ("customerCode", 1)], unique=True
    )
    await database["sandboxTasks"].create_index(
        [("organizationId", 1), ("createdAt", -1)]
    )
    await database["sandboxEmails"].create_index(
        [("organizationId", 1), ("createdAt", -1)]
    )
    await database["sandboxReports"].create_index(
        [("organizationId", 1), ("createdAt", -1)]
    )
