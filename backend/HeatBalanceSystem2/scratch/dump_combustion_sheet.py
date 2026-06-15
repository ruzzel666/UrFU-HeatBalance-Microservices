import openpyxl
import sys

sys.stdout.reconfigure(encoding='utf-8')

wb = openpyxl.load_workbook("frontend/2 Тепловой баланс камерной сушильной печи.xlsx", data_only=False)
sheet = wb['Расчет горения топлива']

wb_val = openpyxl.load_workbook("frontend/2 Тепловой баланс камерной сушильной печи.xlsx", data_only=True)
sheet_val = wb_val['Расчет горения топлива']

print("===== РАСЧЕТ ГОРЕНИЯ ТОПЛИВА =====")
for r in range(1, sheet.max_row + 1):
    row_text = []
    has_content = False
    for c in range(1, sheet.max_column + 1):
        cell = sheet.cell(r, c)
        cell_val = sheet_val.cell(r, c)
        
        formula = cell.value
        val = cell_val.value
        
        if formula is not None:
            has_content = True
            if str(formula).startswith('='):
                row_text.append(f"Col {c}: [{formula}] ({val})")
            else:
                row_text.append(f"Col {c}: {formula}")
    if has_content:
        print(f"Row {r:02d}: " + " | ".join(row_text))
