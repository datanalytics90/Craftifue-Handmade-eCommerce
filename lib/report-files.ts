// Turns report rows into CSV, Excel and PDF files.
import { PDFDocument, rgb, StandardFonts, type PDFFont } from 'pdf-lib';
import writeExcelFile from 'write-excel-file/node';
import type { Column, Row } from './reports';

/** A cell starting with =, +, - or @ would run as a formula when opened in a spreadsheet. */
const safe = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

export function toCsv(columns: Column[], rows: Row[]): string {
  const cell = (v: Row[string] | undefined) => {
    const s = typeof v === 'number' ? String(v) : safe(v ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // The first character tells Excel the file is UTF-8.
  return `\uFEFF${[columns.map((c) => cell(c.label)), ...rows.map((r) => columns.map((c) => cell(r[c.key])))].map((line) => line.join(',')).join('\r\n')}\r\n`;
}

export async function toXlsx(columns: Column[], rows: Row[]): Promise<Buffer> {
  const header = columns.map((c) => ({ value: c.label, fontWeight: 'bold' as const }));
  const body = rows.map((r) => columns.map((c) => {
    const v = r[c.key];
    if (v === null || v === undefined || v === '') return null;
    return typeof v === 'number' ? { value: v, type: Number, ...(c.money ? { format: '#,##0.00' } : {}) } : { value: String(v), type: String };
  }));
  const widths = columns.map((c) => ({ width: Math.min(45, Math.max(c.label.length, ...rows.slice(0, 200).map((r) => String(r[c.key] ?? '').length)) + 3) }));
  return writeExcelFile([header, ...body], { columns: widths }).toBuffer();
}

/** The built-in PDF fonts only cover Western European characters. */
const plain = (s: string) => s.replace(/₹/g, 'Rs ').replace(/[^\x20-\x7E\xA0-\xFF–—‘’“”…]/g, '?');

export async function toPdf(title: string, subtitle: string, allColumns: Column[], rows: Row[]): Promise<Uint8Array> {
  const columns = allColumns.filter((c) => c.pdf !== false);
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const [W, H, M, SIZE, LINE] = [842, 595, 32, 8, 15];
  const text = (v: Row[string] | undefined, c: Column) => plain(typeof v === 'number' && c.money ? v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(v ?? ''));
  const want = columns.map((c) => Math.min(170, Math.max(bold.widthOfTextAtSize(c.label, SIZE), ...rows.slice(0, 200).map((r) => font.widthOfTextAtSize(text(r[c.key], c), SIZE))) + 10));
  const scale = (W - 2 * M) / want.reduce((a, b) => a + b, 0);
  const widths = want.map((w) => w * scale);
  const fit = (s: string, width: number, f: PDFFont) => {
    if (f.widthOfTextAtSize(s, SIZE) <= width) return s;
    let end = s.length;
    while (end > 0 && f.widthOfTextAtSize(`${s.slice(0, end)}…`, SIZE) > width) end--;
    return `${s.slice(0, end)}…`;
  };
  const ink = rgb(0.08, 0.09, 0.17), line = rgb(0.86, 0.84, 0.8);

  let page = doc.addPage([W, H]), y = 0;
  const row = (values: string[], f: PDFFont) => {
    let x = M;
    values.forEach((v, i) => {
      const s = fit(v, widths[i]! - 8, f);
      const right = typeof rows[0]?.[columns[i]!.key] === 'number';
      page.drawText(s, { x: right ? x + widths[i]! - 4 - f.widthOfTextAtSize(s, SIZE) : x + 4, y, size: SIZE, font: f, color: ink });
      x += widths[i]!;
    });
    page.drawLine({ start: { x: M, y: y - 4 }, end: { x: W - M, y: y - 4 }, thickness: 0.5, color: line });
    y -= LINE;
  };
  const head = () => { row(columns.map((c) => c.label), bold); };

  page.drawText(plain(`Craftifue: ${title}`), { x: M, y: H - M - 10, size: 16, font: bold, color: ink });
  page.drawText(plain(subtitle), { x: M, y: H - M - 26, size: 9, font, color: ink });
  y = H - M - 48;
  head();
  for (const r of rows) {
    if (y < M + 10) { page = doc.addPage([W, H]); y = H - M; head(); }
    row(columns.map((c) => text(r[c.key], c)), font);
  }
  doc.getPages().forEach((p, i, all) => p.drawText(`Page ${i + 1} of ${all.length}`, { x: W - M - 60, y: 18, size: 8, font, color: ink }));
  return doc.save();
}
