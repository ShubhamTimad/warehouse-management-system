from pydantic import BaseModel


class ImportRowError(BaseModel):
    row: int
    field: str
    message: str


class ImportSummary(BaseModel):
    total_rows: int
    success_count: int
    failed_count: int


class ImportResult(BaseModel):
    summary: ImportSummary
    errors: list[ImportRowError] = []
    error_workbook_base64: str | None = None