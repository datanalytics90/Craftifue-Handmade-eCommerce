import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { period, REPORTS, runReport } from '@/lib/reports';
import ImportBox from './ImportBox';

const SHOWN = 100;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ type?: string; from?: string; to?: string }> }) {
  await requireAdmin();
  const q = await searchParams;
  const type = q.type && Object.hasOwn(REPORTS, q.type) ? q.type : 'orders';
  const report = REPORTS[type]!;
  const [from, to] = period(q.from, q.to);
  const rows = await runReport(report, from, to);
  const money = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const href = (format: string) => `/admin/reports/export?type=${type}&from=${from}&to=${to}&format=${format}`;

  return (
    <>
      <h1>Reports</h1>
      <nav className="tabs" aria-label="Report">
        {Object.entries(REPORTS).map(([k, r]) => <Link key={k} className="chip" aria-current={k === type ? 'page' : undefined} href={`/admin/reports?type=${k}&from=${from}&to=${to}`}>{r.title}</Link>)}
      </nav>
      <section className="card-a">
        <div className="head">
          <div><h2>{report.title}</h2><p>{report.note}</p></div>
          <span className="exports">
            <a className="pill small" href={href('pdf')} download>PDF</a>
            <a className="pill small" href={href('csv')} download>CSV</a>
            <a className="pill small" href={href('xlsx')} download>Excel</a>
          </span>
        </div>
        {report.dated && (
          <form className="bar" action="/admin/reports">
            <input type="hidden" name="type" value={type} />
            <label>From<input type="date" name="from" defaultValue={from} /></label>
            <label>To<input type="date" name="to" defaultValue={to} /></label>
            <button className="pill pill-ink small">Show</button>
          </form>
        )}
        {rows.length ? (
          <div className="scroll"><table>
            <thead><tr>{report.columns.map((c) => <th key={c.key}>{c.label}{c.money && ' (₹)'}</th>)}</tr></thead>
            <tbody>{rows.slice(0, SHOWN).map((r, i) => <tr key={i}>{report.columns.map((c) => { const v = r[c.key]; return <td key={c.key}>{typeof v === 'number' && c.money ? money(v) : v}</td>; })}</tr>)}</tbody>
          </table></div>
        ) : <p className="empty">No records{report.dated ? ' in this period' : ' yet'}.</p>}
        {rows.length > SHOWN && <p>Showing the first {SHOWN} of {rows.length} rows. The exported file has them all.</p>}
      </section>
      <section className="card-a">
        <h2>Import</h2>
        <p>Check the file first; nothing changes until you press Apply. Existing products are matched by SKU and only price, MRP and stock change. Rows without a SKU are added as hidden products.</p>
        <ImportBox />
      </section>
    </>
  );
}
