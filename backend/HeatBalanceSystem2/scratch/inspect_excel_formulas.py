import openpyxl
import sys

sys.stdout.reconfigure(encoding='utf-8')

wb = openpyxl.load_workbook("frontend/2 Тепловой баланс камерной сушильной печи.xlsx", data_only=False)

for name in wb.sheetnames:
    sheet = wb[name]
    print(f"\n===== Sheet: {name} =====")
    for r in range(1, sheet.max_row + 1):
        for c in range(1, sheet.max_column + 1):
            cell = sheet.cell(r, c)
            val = cell.value
            if val is not None and isinstance(val, str) and val.startswith('='):
                # print formula and label in column A if exists
                label = sheet.cell(r, 1).value
                print(f"Cell {cell.coordinate} (Row {r}, Label: {label}): {val}")
