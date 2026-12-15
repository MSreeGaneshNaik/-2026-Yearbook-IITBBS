import sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation
sys.path.insert(0, sys.argv[1]); from fields import *

HDR = PatternFill("solid", fgColor="7A1F1F"); SUB = PatternFill("solid", fgColor="F3E3C3")
wb = Workbook()

def sheet(ws, cols, example):
    for c, (k, label, req, _) in enumerate(cols, 1):
        a = ws.cell(1, c, k); a.font = Font(bold=True, color="FFFFFF"); a.fill = HDR
        b = ws.cell(2, c, label + (" *" if req else "")); b.fill = SUB; b.font = Font(italic=True)
        b.alignment = Alignment(wrap_text=True, vertical="top")
        ws.cell(3, c, example.get(k, "")).font = Font(color="888888")
        ws.column_dimensions[b.column_letter].width = 28
    ws.row_dimensions[2].height = 60; ws.freeze_panes = "A3"

students = CORE + [(k, l, False, QUESTION_RULE) for k, l in QUESTIONS] + [CONSENT]
ex = dict(roll="22CS01999", name="Example Student", nickname="EX", email="22cs01999@iitbbs.ac.in",
          program="B.Tech", branch="Computer Science and Engineering", photo="photos/22cs01999.jpg",
          precious_memory="Late-night maggi at the canteen before endsems",
          life_lesson="People matter more than CGPA", partners_in_crime="Name One, Name Two", consent="Yes")
ws = wb.active; ws.title = "Students"; sheet(ws, students, ex)

lists = wb.create_sheet("Lists")
for i, p in enumerate(PROGRAMS, 1): lists.cell(i, 1, p)
for i, b in enumerate(BRANCHES, 1): lists.cell(i, 2, b)
lists.cell(1, 3, "Yes"); lists.cell(2, 3, "No")
keys = [k for k, *_ in students]
def col(k): return ws.cell(1, keys.index(k) + 1).column_letter
for k, rng in [("program", f"Lists!$A$1:$A${len(PROGRAMS)}"), ("branch", f"Lists!$B$1:$B${len(BRANCHES)}"), ("consent", "Lists!$C$1:$C$2")]:
    dv = DataValidation(type="list", formula1=rng, allow_blank=True); ws.add_data_validation(dv); dv.add(f"{col(k)}3:{col(k)}1000")
dv = DataValidation(type="textLength", operator="lessThanOrEqual", formula1="40"); ws.add_data_validation(dv); dv.add(f"{col('name')}3:{col('name')}1000")
dv = DataValidation(type="custom", formula1=f'=COUNTIF(${col("roll")}$3:${col("roll")}$1000,{col("roll")}3)=1', showErrorMessage=True, error="Duplicate roll number")
ws.add_data_validation(dv); dv.add(f"{col('roll')}3:{col('roll')}1000")

t = wb.create_sheet("Testimonials")
sheet(t, TESTIMONIAL, dict(to_roll="22CS01999", from_name="A Friend", from_roll="22CS01998", text="Best lab partner, worst alarm clock."))

g = wb.create_sheet("Field Guide")
g.append(["sheet", "key (column = JSON key)", "question / label", "required", "rule"])
for c in g[1]: c.font = Font(bold=True, color="FFFFFF"); c.fill = HDR
for k, l, r, rule in students: g.append(["Students", k, l, "Yes" if r else "No", rule])
for k, l, r, rule in TESTIMONIAL: g.append(["Testimonials", k, l, "Yes" if r else "No", rule])
for c, w in zip("ABCDE", [14, 22, 60, 10, 70]): g.column_dimensions[c].width = w
for row in g.iter_rows(min_row=2):
    for c in row: c.alignment = Alignment(wrap_text=True, vertical="top")
g.append([]); g.append(["", "", "Row 1 = machine keys (don't edit). Row 2 = human labels. Row 3 = grey example, delete before export. Data starts row 3."])
wb.save(sys.argv[2])
