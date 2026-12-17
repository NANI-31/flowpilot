from copy import deepcopy
from datetime import UTC, datetime


async def save_execution_checkpoint(db, execution_id: str, organization_id: str, state: dict) -> None:
    """Persist the latest serialized LangGraph FlowState on the execution record."""
    await db["workflowExecutions"].update_one(
        {"_id": execution_id, "organizationId": organization_id},
        {
            "$set": {
                "status": state.get("status", "running"),
                "plan": state.get("plan"),
                "currentStepIndex": state.get("current_step_index", 0),
                "stepsUsed": state.get("steps_used", 0),
                "toolCallsUsed": state.get("tool_calls_used", 0),
                "tokensUsed": state.get("tokens_used", 0),
                "checkpointState": deepcopy(dict(state)),
                "finalReport": state.get("final_report"),
                "errorMessage": state.get("error_message"),
                "updatedAt": datetime.now(UTC),
            }
        },
    )


async def load_execution_checkpoint(db, execution_id: str, organization_id: str) -> dict | None:
    """Load a persisted LangGraph FlowState checkpoint from MongoDB."""
    doc = await db["workflowExecutions"].find_one(
        {"_id": execution_id, "organizationId": organization_id}
    )
    if not doc:
        return None
    checkpoint = doc.get("checkpointState")
    return deepcopy(checkpoint) if checkpoint else None
