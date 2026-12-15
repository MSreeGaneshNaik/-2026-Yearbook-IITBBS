// RFC 4180 CSV, as Google Sheets "Publish to web" writes it: quoted fields may hold commas, quotes and newlines.
export interface CsvLimits { maxBytes: number; maxRows: number; maxCols: number }
export const CSV_LIMITS: CsvLimits = { maxBytes: 5_000_000, maxRows: 5_000, maxCols: 64 };

export class CsvError extends Error {}

/** Parses CSV text into one object per row, keyed by the trimmed header. Blank rows are dropped. */
export function parseCsv(text: string, limits: CsvLimits = CSV_LIMITS): Record<string, string>[] {
  if (text.length > limits.maxBytes) throw new CsvError("csv too large");
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows: string[][] = [];
  let row: string[] = [], field = "", q = false;
  const endRow = () => {
    row.push(field); field = "";
    if (row.length > limits.maxCols) throw new CsvError("too many columns");
    rows.push(row); row = [];
    if (rows.length > limits.maxRows + 1) throw new CsvError("too many rows");
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; if (row.length > limits.maxCols) throw new CsvError("too many columns"); }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; endRow(); }
    else field += c;
  }
  if (field || row.length) endRow();
  const [head = [], ...body] = rows;
  const keys = head.map((h) => h.trim());
  return body.filter((r) => r.some((v) => v.trim()))
    .map((r) => {
      const o: Record<string, string> = Object.create(null); // no prototype: a "__proto__" header can't pollute anything
      keys.forEach((k, i) => { if (k) o[k] = (r[i] ?? "").trim(); });
      return o;
    });
}
