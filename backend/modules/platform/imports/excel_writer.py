from openpyxl import Workbook


def create_excel(
    headers: list[str],
    rows: list[list],
) -> Workbook:

    workbook = Workbook()

    worksheet = workbook.active

    worksheet.append(headers)

    for row in rows:
        worksheet.append(row)

    return workbook