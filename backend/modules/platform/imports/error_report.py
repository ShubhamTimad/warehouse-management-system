from modules.platform.imports.schemas import (
    ImportResult,
    ImportRowError,
    ImportSummary,
)


def build_import_result(
    total_rows: int,
    success_count: int,
    errors: list[ImportRowError],
) -> ImportResult:

    return ImportResult(
        summary=ImportSummary(
            total_rows=total_rows,
            success_count=success_count,
            failed_count=len(errors),
        ),
        errors=errors,
    )
