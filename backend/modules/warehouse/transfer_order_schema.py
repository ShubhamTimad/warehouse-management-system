import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator


REQUEST_ID_DESCRIPTION = (
    "Client-generated UUID for this action. Generate a new UUID for each new action; "
    "reuse the same UUID and identical body only when retrying that action. "
    "Do not copy an order ID, item ID or scan ID into this field."
)
ACTION_REQUEST_IDS = {
    "scan": "70000000-0000-4000-8000-000000000001",
    "confirm": "70000000-0000-4000-8000-000000000002",
    "dispatch": "70000000-0000-4000-8000-000000000003",
    "receive": "70000000-0000-4000-8000-000000000004",
}
ACTION_REQUEST_EXAMPLES = {
    "scan": {
        "scan": {
            "summary": "Save a new source scan",
            "description": REQUEST_ID_DESCRIPTION,
            "value": {
                "request_id": ACTION_REQUEST_IDS["scan"],
                "order_item_id": "22222222-2222-4222-8222-222222222222",
                "material_code": "EP1011",
                "quantity": "1",
                "source_bin_code": "BIN_05",
                "serial_numbers": [],
            },
        },
    },
    "confirm": {
        "confirm": {
            "summary": "Confirm a Bin or Storage Location transfer",
            "description": REQUEST_ID_DESCRIPTION,
            "value": {"request_id": ACTION_REQUEST_IDS["confirm"]},
        },
    },
    "dispatch": {
        "dispatch": {
            "summary": "Dispatch a Warehouse or Plant transfer",
            "description": REQUEST_ID_DESCRIPTION,
            "value": {"request_id": ACTION_REQUEST_IDS["dispatch"]},
        },
    },
    "receive": {
        "receive": {
            "summary": "Receive one dispatched scan",
            "description": REQUEST_ID_DESCRIPTION,
            "value": {
                "request_id": ACTION_REQUEST_IDS["receive"],
                "scan_id": "33333333-3333-4333-8333-333333333333",
                "destination_bin_code": "BIN_07",
            },
        },
    },
}


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class OrderLine(Input):
    source_bin_code: str | None = Field(default=None, min_length=1, max_length=64)
    destination_bin_code: str | None = Field(default=None, min_length=1, max_length=64)
    material_code: str = Field(min_length=1, max_length=64)
    quantity: Decimal = Field(gt=0, max_digits=14, decimal_places=3, json_schema_extra={"example": "1"})
    uom: str = Field(min_length=1, max_length=32)

    @field_validator("source_bin_code", "destination_bin_code", mode="before")
    @classmethod
    def blank_bin_to_none(cls, value):
        if isinstance(value, str) and not value.strip():
            return None
        return value


# Documentation examples only; quantities remain Decimal for stock calculations.
ORDER_CREATE_EXAMPLE = {
    "transfer_type": "BIN",
    "source_warehouse_code": "P01-WH01",
    "destination_warehouse_code": "P01-WH01",
    "source_storage_location_code": "ENP-SL02",
    "destination_storage_location_code": "ENP-SL02",
    "remarks": "Transfer one unit",
    "items": [{"material_code": "EP1011", "quantity": "1", "uom": "UNIT", "source_bin_code": "BIN_05"}],
}


class OrderCreate(Input):
    model_config = ConfigDict(json_schema_extra={"example": ORDER_CREATE_EXAMPLE})
    transfer_type: Literal["BIN", "STORAGE_LOCATION", "WAREHOUSE", "PLANT"]
    source_warehouse_code: str = Field(min_length=1, max_length=64)
    destination_warehouse_code: str | None = Field(default=None, min_length=1, max_length=64)
    destination_plant_code: str | None = Field(default=None, min_length=1, max_length=64)
    source_storage_location_codes: list[Annotated[str, Field(min_length=1, max_length=64)]] = Field(
        default_factory=list, max_length=200,
        description="Selected source storage locations for WAREHOUSE and PLANT transfers only. BIN and STORAGE_LOCATION transfers use the singular source location field.",
    )
    source_storage_location_code: str | None = None
    destination_storage_location_code: str | None = None

    @field_validator("source_storage_location_codes")
    @classmethod
    def normalize_source_locations(cls, values):
        codes = list(dict.fromkeys(value.strip().upper() for value in values))
        if any(not value or len(value) > 64 for value in codes):
            raise ValueError("Source storage location codes must contain 1 to 64 characters")
        return codes
    external_reference_no: str | None = Field(default=None, max_length=64)
    remarks: str | None = Field(default=None, max_length=2000)
    items: list[OrderLine] = Field(min_length=1, max_length=200)


class ScanCreate(Input):
    request_id: uuid.UUID = Field(
        description=REQUEST_ID_DESCRIPTION, json_schema_extra={"example": ACTION_REQUEST_IDS["scan"]},
    )
    order_item_id: uuid.UUID
    material_code: str = Field(min_length=1, max_length=64)
    quantity: Decimal = Field(gt=0, max_digits=14, decimal_places=3, json_schema_extra={"example": "1"})
    source_bin_code: str | None = Field(default=None, min_length=1, max_length=64)
    destination_bin_code: str | None = Field(default=None, min_length=1, max_length=64)
    quant_id: uuid.UUID | None = None
    batch_code: str | None = None
    su_no: str | None = None
    serial_numbers: list[str] = Field(default_factory=list, max_length=10000)

    @field_validator("source_bin_code", "destination_bin_code", mode="before")
    @classmethod
    def blank_scan_bin_to_none(cls, value):
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("serial_numbers")
    @classmethod
    def unique_serials(cls, value):
        cleaned = [s.strip().upper() for s in value]
        if any(not s for s in cleaned) or len(set(cleaned)) != len(cleaned):
            raise ValueError("Serial numbers must be nonempty and unique")
        return cleaned


class Execute(Input):
    request_id: uuid.UUID = Field(
        description=REQUEST_ID_DESCRIPTION, json_schema_extra={"example": ACTION_REQUEST_IDS["confirm"]},
    )


class Receipt(Execute):
    scan_id: uuid.UUID
    destination_bin_code: str = Field(min_length=1, max_length=64)


class DestinationScan(Input):
    destination_bin_code: str = Field(min_length=1, max_length=64)


class OrderLinePublic(OrderLine):
    id: uuid.UUID
    executed_quantity: Decimal = Field(json_schema_extra={"example": "0"})
    scanned_quantity: Decimal = Field(json_schema_extra={"example": "0"})
    received_quantity: Decimal = Field(json_schema_extra={"example": "0"})
    remaining_quantity: Decimal = Field(json_schema_extra={"example": "1"})
    cancelled_quantity: Decimal = Field(json_schema_extra={"example": "0"})


class ScanPublic(BaseModel):
    id: uuid.UUID
    order_item_id: uuid.UUID
    material_code: str
    quantity: Decimal = Field(json_schema_extra={"example": "1"})
    uom: str
    source_bin_code: str
    destination_bin_code: str | None
    serial_numbers: list[str]
    quant_id: uuid.UUID
    batch_code: str | None
    su_no: str | None
    state: Literal["PENDING", "IN_TRANSIT", "COMPLETED"]
    actor_user_id: int
    posted_by_user_id: int | None = None
    received_by_user_id: int | None = None
    document_id: uuid.UUID | None = None
    transaction_no: str | None = None


class OrderPublic(OrderCreate):
    model_config = ConfigDict(json_schema_extra={"example": {
        **ORDER_CREATE_EXAMPLE,
        "id": "11111111-1111-4111-8111-111111111111",
        "order_no": "TRO-20261216-0001",
        "status": "DRAFT",
        "items": [{
            "id": "22222222-2222-4222-8222-222222222222",
            "material_code": "EP1011", "quantity": "1", "uom": "UNIT",
            "source_bin_code": "BIN_05", "destination_bin_code": "BIN_06",
            "executed_quantity": "0", "scanned_quantity": "0",
            "received_quantity": "0", "remaining_quantity": "1",
            "cancelled_quantity": "0",
        }],
        "scans": [],
        "created_at": "2026-12-07T10:00:00Z",
        "updated_at": "2026-12-07T10:00:00Z",
    }})
    id: uuid.UUID
    order_no: str
    status: Literal["DRAFT", "RELEASED", "IN_PROGRESS", "IN_TRANSIT", "COMPLETED", "CANCELLED"]
    transaction_id: str | None = None
    transaction_code: str | None = None
    items: list[OrderLinePublic]
    scans: list[ScanPublic]
    created_at: datetime
    updated_at: datetime


class OrderActionPublic(OrderPublic):
    # The inherited DRAFT example describes a resource read, rather than an action response.
    model_config = ConfigDict(json_schema_extra={})
    request_id: uuid.UUID = Field(
        description="The client-supplied UUID for this action, echoed on success and exact retries.",
        json_schema_extra={"example": ACTION_REQUEST_IDS["confirm"]},
    )
