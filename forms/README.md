# Student entry forms (v1)

Students submit their yearbook entry through a Google Form. Their card appears on the site a few minutes later, with no backend involved.

## Files

| File | What it does |
|---|---|
| `create_yearbook_form.gs` | One-click Apps Script. It builds the student form, the testimonials form, the private responses sheet and the `Public_*` tabs. Setup steps are at the top of the file. |
| `yearbook-live.js` | Site loader. It fetches the published `Public_*` CSVs and returns the `students.json` shape. If Google is unreachable it falls back to `data/students.json`. |
| `sheet_to_json.py` | Converts an offline `.xlsx` to `students.json` (used for snapshots or a backup). |
| `fields.py`, `build_template.py`, `Yearbook_2026_Entries.xlsx` | Offline spreadsheet template. |
| `questions.json` | Maps each question key to the wording printed in the yearbook. |
| `students.sample.json` | Example of the data shape. |

## Privacy and anti-tamper

- Only the `Public_*` tabs are published. Phone number, personal Gmail and sign-in email never leave the private responses tab.
- Signing in with Google is required. Each account can submit one response and edit only that response.
- A card is published only when the signed-in institute email starts with the roll number (`22cs01013@iitbbs.ac.in` matches `22CS01013`).
- To hide a card, type `No` in the `approved` column.

## Photo uploads (add by hand, because Apps Script can't create upload questions)

1. `Profile Picture`: required. No AI images and no back shots, only photos with your face visible.
2. `Group photo with your friends`: required.
3. `Your personal favourite picture`: required.
4. `One more picture (optional)`.

After adding these questions, open the sheet and run **Yearbook > Rebuild public tab**.
