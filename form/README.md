# Student form

Builds the Google Form and sheet that feed live entries into the site.

- `create_yearbook_form.gs`: paste into script.google.com and run `createYearbook`. The steps are at the top of the file. Sign-in is locked to institute accounts, and the email's roll number must match the roll the student types.
- Phone numbers, personal Gmail and sign-in emails stay in the private response tabs. Publish only the `Public_*` tabs, as CSV, and paste their links into `src/config.ts`.
- `fields.py` is the source of truth for the field keys, `Yearbook_2026_Entries.xlsx` is the template (example rows only), and `sheet_to_json.py` converts an exported sheet to JSON.
- Live site: https://msreeganeshnaik.github.io/2026-Yearbook-IITBBS/

## Photo uploads

Apps Script can't create upload questions, so add these 4 by hand in the form. Each one takes 1 file, images only, up to 10 MB. Use these exact titles:

1. `Profile Picture` (required). Help text: No AI images and no back shots, only photos with your face visible.
2. `Group photo with your friends` (required).
3. `Your personal favourite picture` (required).
4. `One more picture (optional)`.

Then run **Yearbook > Rebuild public tab** in the sheet.
