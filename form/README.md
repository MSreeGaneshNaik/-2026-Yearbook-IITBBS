# Student form

Builds the Google Form and sheet that feed live entries into the site.

- `create_yearbook_form.gs`: paste into script.google.com and run `createYearbook`. The steps are at the top of the file. Sign-in is locked to institute accounts, and the email's roll number must match the roll the student types.
- Phone numbers, personal Gmail and sign-in emails stay in the private response tabs. Publish only the `Public_*` tabs, as CSV, and paste their links into `src/config.ts`.
- `fields.py` is the source of truth for the field keys, `Yearbook_2026_Entries.xlsx` is the template (example rows only), and `sheet_to_json.py` converts an exported sheet to JSON.
