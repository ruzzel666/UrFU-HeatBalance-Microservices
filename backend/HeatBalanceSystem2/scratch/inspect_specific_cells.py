import openpyxl
wb = openpyxl.load_workbook("frontend/2 Тепловой баланс камерной сушильной печи.xlsx", data_only=False)
sheet = wb['Тепловой баланс']

print("===== ТЕМПЕРАТУРНЫЕ ФОРМУЛЫ =====")
for r in range(4, 11):
    print(f"Row {r:02d}: Col 2 Formula: {sheet.cell(r, 2).value}")
