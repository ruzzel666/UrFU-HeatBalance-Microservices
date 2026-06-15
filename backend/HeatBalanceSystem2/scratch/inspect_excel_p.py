import openpyxl
import sys

sys.stdout.reconfigure(encoding='utf-8')

wb = openpyxl.load_workbook("frontend/2 Тепловой баланс камерной сушильной печи.xlsx", data_only=True)
print("Sheet names:", wb.sheetnames)

for sheet_name in wb.sheetnames:
    sheet = wb[sheet_name]
    print(f"\n--- Sheet: {sheet_name} ({sheet.max_row} rows, {sheet.max_column} cols) ---")
    # print first 30 rows
    for r in range(1, min(35, sheet.max_row + 1)):
        row_vals = [sheet.cell(r, c).value for c in range(1, min(8, sheet.max_column + 1))]
        if any(v is not None for v in row_vals):
            # clean values for printing
            clean_vals = []
            for v in row_vals:
                if isinstance(v, str):
                    # remove annoying non-ascii symbols if any
                    v = v.encode('utf-8', errors='replace').decode('utf-8')
                clean_vals.append(v)
            print(f"Row {r:02d}: {clean_vals}")
