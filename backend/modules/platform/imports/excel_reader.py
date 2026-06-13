from pathlib import Path

from openpyxl import load_workbook


def read_excel(
    file_path: str,
) -> list[dict]:

    workbook = load_workbook(
        filename=Path(file_path),
        data_only=True,
    )

    worksheet = workbook.active

    rows = list(
        worksheet.iter_rows(
            values_only=True
        )
    )

    if not rows:
        return []

    headers = [
        str(h).strip()
        for h in rows[0]
    ]

    data = []

    for row in rows[1:]:
        data.append(
            dict(
                zip(
                    headers,
                    row,
                    strict=False,
                )
            )
        )

    return data


