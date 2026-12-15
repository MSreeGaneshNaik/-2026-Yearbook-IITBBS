"""Convert the filled yearbook sheet into the site's data file.
Usage: python sheet_to_json.py Yearbook_2026_Entries.xlsx students.json
Reads 'Students' and 'Testimonials' sheets (row 1 = keys, row 2 = labels, data from row 3).
"""
import json, re, sys
from openpyxl import load_workbook

Q = ["precious_memory", "life_lesson", "will_miss", "best_about_batch", "funny_moment",
     "personality_change", "partners_in_crime", "confession"]
ROLL = re.compile(r"^\d{2}[A-Z]{2}\d{5}$")

def rows(ws):
    keys = [c.value for c in ws[1]]
    for r in ws.iter_rows(min_row=3, values_only=True):
        d = {k: (str(v).strip() if v is not None else "") for k, v in zip(keys, r) if k}
        if any(d.values()): yield d

wb = load_workbook(sys.argv[1], data_only=True)
out, warn = {}, []
for s in rows(wb["Students"]):
    roll = s["roll"].upper().replace(" ", "")
    if roll == "22CS01999": continue  # template example row
    if not ROLL.match(roll): warn.append(f"bad roll: {s['roll']!r}"); continue
    if s.get("consent", "").lower() != "yes": warn.append(f"{roll}: no consent, skipped"); continue
    if roll in out: warn.append(f"{roll}: duplicate, keeping latest")
    answers = {k: s.get(k, "") for k in Q if s.get(k) and k != "partners_in_crime"}
    if len(answers) + bool(s.get("partners_in_crime")) < 4: warn.append(f"{roll}: fewer than 4 answers")
    out[roll] = {
        "roll": roll, "name": s["name"].upper(), "nickname": s.get("nickname", ""),
        "program": s["program"],
        "branch": s.get("branch_other") if s["branch"].startswith("Other") else s["branch"],
        "photo": f"photos/{roll.lower()}.jpg",
        "answers": answers,
        "partners_in_crime": [n.strip() for n in s.get("partners_in_crime", "").split(",") if n.strip()],
        "testimonials": [],
    }
if "Testimonials" in wb.sheetnames:
    for t in rows(wb["Testimonials"]):
        to = t["to_roll"].upper().replace(" ", "")
        if to in out and t.get("text"):
            out[to]["testimonials"].append({"from": t["from_name"], "text": t["text"]})
        elif to != "22CS01999": warn.append(f"testimonial for unknown roll {to}")

data = sorted(out.values(), key=lambda x: (x["program"], x["branch"], x["name"]))
json.dump(data, open(sys.argv[2], "w"), indent=2, ensure_ascii=False)  # ensure_ascii=False keeps emojis/Telugu intact
print(f"{len(data)} students written"); print("\n".join(warn))
