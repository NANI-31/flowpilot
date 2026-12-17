from pydantic import BaseModel

from app.core.constants import ToolName
from app.schemas.tool import (
    CrmLookupUpdateArgs,
    EmailDraftSendArgs,
    ReportGenerateArgs,
    TaskCreateAssignArgs,
)
from app.services.idempotency import (
    build_idempotency_key,
    get_cached_tool_result,
    save_tool_result,
)
from app.tools.crm_tool import run_crm_lookup_update
from app.tools.email_tool import run_email_draft_send
from app.tools.report_tool import run_report_generate
from app.tools.task_tool import run_task_create_assign

TOOL_SPECS = {
    ToolName.CRM_LOOKUP_UPDATE.value: {
        "args_model": CrmLookupUpdateArgs,
        "runner": run_crm_lookup_update,
        "side_effect": True,
    },
    ToolName.TASK_CREATE_ASSIGN.value: {
        "args_model": TaskCreateAssignArgs,
        "runner": run_task_create_assign,
        "side_effect": True,
    },
    ToolName.EMAIL_DRAFT_SEND.value: {
        "args_model": EmailDraftSendArgs,
        "runner": run_email_draft_send,
        "side_effect": True,
    },
    ToolName.REPORT_GENERATE.value: {
        "args_model": ReportGenerateArgs,
        "runner": run_report_generate,
        "side_effect": True,
    },
}


def validate_tool_args(tool_name: str, raw_args: dict) -> BaseModel:
    """Validate raw tool arguments against the tool's Pydantic v2 schema."""
    spec = TOOL_SPECS.get(tool_name)
    if spec is None:
        raise ValueError(f"Unknown tool '{tool_name}'.")
    return spec["args_model"].model_validate(raw_args)


async def execute_tool_idempotently(
    db,
    organization_id: str,
    execution_id: str,
    step_index: int,
    tool_name: str,
    raw_args: dict,
) -> dict:
    """Validate arguments, enforce idempotency keys, and execute a governed tool."""
    validated_args = validate_tool_args(tool_name, raw_args)
    spec = TOOL_SPECS[tool_name]

    # CRM lookups are pure reads; CRM updates and all write tools use idempotency keys.
    is_read_only = (
        tool_name == ToolName.CRM_LOOKUP_UPDATE.value
        and validated_args.action == "lookup"
    )
    normalized_args = validated_args.model_dump()
    idempotency_key = build_idempotency_key(
        execution_id=execution_id,
        step_index=step_index,
        tool_name=tool_name,
        args=normalized_args,
    )

    if not is_read_only:
        cached = await get_cached_tool_result(db, organization_id, idempotency_key)
        if cached is not None:
            return {
                "cached": True,
                "idempotencyKey": idempotency_key,
                "output": cached["cachedResult"],
            }

    output = await spec["runner"](db, organization_id, validated_args, execution_id)

    if not is_read_only:
        await save_tool_result(
            db=db,
            organization_id=organization_id,
            key=idempotency_key,
            tool_name=tool_name,
            execution_id=execution_id,
            result=output,
        )

    return {
        "cached": False,
        "idempotencyKey": idempotency_key,
        "output": output,
    }
