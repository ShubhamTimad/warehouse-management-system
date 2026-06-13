from openpyxl import Workbook


def create_template(
    headers: list[str],
):
    workbook = Workbook()

    worksheet = workbook.active

    worksheet.append(headers)

    return workbook