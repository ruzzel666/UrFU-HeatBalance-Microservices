import openpyxl
import sys

sys.stdout.reconfigure(encoding='utf-8')

wb = openpyxl.load_workbook("frontend/2 Тепловой баланс камерной сушильной печи.xlsx", data_only=False)
sheet = wb['Расчет горения топлива']
print(f"--- Sheet: {sheet.title} ---")
for r in range(1, 15):
    row_vals = []
    for c in range(1, sheet.max_column + 1):
        val = sheet.cell(r, c).value
        if val is not None:
            row_vals.append((c, val))
    if row_vals:
        print(f"Row {r:02d}: {row_vals}")
