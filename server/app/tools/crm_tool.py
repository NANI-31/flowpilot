from datetime import UTC, datetime

from app.schemas.tool import CrmLookupUpdateArgs


def _serialize_customer(doc: dict) -> dict:
    """Convert a MongoDB sandbox customer document into a JSON-safe dict."""
    return {
        "id": str(doc["_id"]),
        "customerCode": doc["customerCode"],
        "name": doc["name"],
        "company": doc["company"],
        "email": doc["email"],
        "tier": doc["tier"],
        "mrrUsd": doc["mrrUsd"],
        "accountStatus": doc["accountStatus"],
        "openRefundAmountUsd": doc.get("openRefundAmountUsd", 0),
        "notes": doc.get("notes", ""),
    }


async def run_crm_lookup_update(
    db,
    organization_id: str,
    args: CrmLookupUpdateArgs,
    execution_id: str | None = None,
) -> dict:
    """Look up a sandbox CRM customer or apply governed field updates."""
    code = args.customer_code.strip().upper()
    customer = await db["sandboxCustomers"].find_one(
        {"organizationId": organization_id, "customerCode": code}
    )
    if not customer:
        return {
            "found": False,
            "action": args.action,
            "customerCode": code,
            "message": f"Customer {code} not found in sandbox CRM.",
        }

    if args.action == "lookup":
        return {
            "found": True,
            "action": "lookup",
            "customer": _serialize_customer(customer),
        }

    updates = {"updatedAt": datetime.now(UTC)}
    if args.new_tier is not None:
        updates["tier"] = args.new_tier
    if args.new_status is not None:
        updates["accountStatus"] = args.new_status
    if args.refund_amount_usd is not None:
        updates["openRefundAmountUsd"] = args.refund_amount_usd
    if args.note:
        existing_notes = customer.get("notes", "").strip()
        updates["notes"] = f"{existing_notes} | {args.note}".strip(" |")

    await db["sandboxCustomers"].update_one(
        {"_id": customer["_id"], "organizationId": organization_id},
        {"$set": updates},
    )
    updated_doc = await db["sandboxCustomers"].find_one(
        {"_id": customer["_id"], "organizationId": organization_id}
    )
    return {
        "found": True,
        "action": "update",
        "executionId": execution_id,
        "customer": _serialize_customer(updated_doc or customer),
    }
