import { requireAdmin } from '@/lib/auth';
import { period, REPORTS, runReport } from '@/lib/reports';
import { toCsv, toPdf, toXlsx } from '@/lib/report-files';

const TYPES = {
  csv: 'text/csv; charset=utf-8', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf',
} as const;

export async function GET(request: Request) {
  await requireAdmin();
  const q = new URL(request.url).searchParams;
  const name = q.get('type') ?? '', format = q.get('format') ?? '';
  if (!Object.hasOwn(REPORTS, name) || !Object.hasOwn(TYPES, format)) return new Response('Unknown report or format.', { status: 400 });
  const report = REPORTS[name]!;
  const [from, to] = period(q.get('from'), q.get('to'));
  const rows = await runReport(report, from, to);
  const when = report.dated ? `${from} to ${to}` : `as of ${period()[1]}`;
  const body = format === 'csv' ? toCsv(report.columns, rows)
    : format === 'xlsx' ? new Uint8Array(await toXlsx(report.columns, rows))
    : await toPdf(report.title, `${when}. ${rows.length} rows. Amounts in rupees.`, report.columns, rows);
  return new Response(body as BodyInit, { headers: {
    'content-type': TYPES[format as keyof typeof TYPES], 'cache-control': 'no-store',
    'content-disposition': `attachment; filename="craftifue-${name}-${report.dated ? `${from}_${to}` : to}.${format}"`,
  } });
}
