// Reads CSV, Excel and JSON files and checks them before anything in the store changes.
import { randomUUID } from 'node:crypto';
import { readSheet } from 'read-excel-file/node';
import { paise, saveProduct, whole, type ProductInput } from './admin';
import { pool, query } from './db';

export type Record_ = Record<string, string>;
export type Kind = 'stock' | 'pincodes';
export const MAX_ROWS = 2000;

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  // Excel in some regions saves with semicolons or tabs.
  const first = s.split(/\r?\n/, 1)[0] ?? '';
  const sep = [',', ';', '\t'].reduce((a, b) => (first.split(b).length > first.split(a).length ? b : a));
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const key = (h: unknown) => String(h ?? '').toLowerCase().replace(/[^a-z]/g, '');

/** A header row followed by data rows becomes one object per non-empty row. */
export function toRecords([head = [], ...body]: unknown[][]): Record_[] {
  const keys = head.map(key);
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, String(r[i] ?? '').trim().replace(/^'(?=[=+\-@])/, '')])))
    .filter((r) => Object.values(r).some(Boolean));
}

export async function readRecords(name: string, data: Buffer): Promise<Record_[]> {
  const type = name.toLowerCase().split('.').pop();
  if (type === 'csv' || type === 'tsv' || type === 'txt') return toRecords(parseCsv(data.toString('utf8')));
  if (type === 'xlsx') return toRecords(await readSheet(data) as unknown[][]);
  if (type === 'json') {
    const list: unknown = JSON.parse(data.toString('utf8').replace(/^\uFEFF/, ''));
    if (!Array.isArray(list) || list.some((r) => !r || typeof r !== 'object')) throw new Error('The JSON file must be a list of objects.');
    return (list as Record<string, unknown>[]).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [key(k), String(v ?? '').trim()])));
  }
  throw new Error('Use a .csv, .xlsx or .json file. Save old .xls, Numbers or PDF files as one of these first.');
}

const money = (s: string) => paise(s.replace(/[₹,\s]/g, ''));
const yes = (s: string, otherwise: boolean) => (/^(yes|true|1|y)$/i.test(s) ? true : /^(no|false|0|n)$/i.test(s) ? false : s === '' ? otherwise : null);

export type Existing = { sku: string; variantId: string; productId: string; price: number; mrp: number; stock: number };
export type StockPlan = { updates: (Existing & { before: Existing })[]; creates: ProductInput[]; unchanged: number; errors: string[]; changes: string[] };

/** Decides what a product file would do. Nothing is written here. */
export function planStock(records: Record_[], existing: Existing[], categories: { id: string; name: string }[], names: string[]): StockPlan {
  const plan: StockPlan = { updates: [], creates: [], unchanged: 0, errors: [], changes: [] };
  const bySku = new Map(existing.map((e) => [e.sku.toLowerCase(), e]));
  const taken = new Set(names.map((n) => n.toLowerCase()));
  const seen = new Set<string>();
  const creates = new Map<string, ProductInput>();
  const rs = (p: number) => `₹${p / 100}`;
  records.forEach((r, i) => {
    const line = `Row ${i + 2}`;
    const fail = (why: string) => { plan.errors.push(`${line}: ${why}`); };
    if (r.sku) {
      const old = bySku.get(r.sku.toLowerCase());
      if (!old) return fail(`SKU ${r.sku} is not in the store. Leave the SKU empty to add a new product.`);
      if (seen.has(old.sku)) return fail(`SKU ${r.sku} appears twice.`);
      seen.add(old.sku);
      const price = r.price ? money(r.price) : old.price, mrp = r.mrp ? money(r.mrp) : Math.max(old.mrp, price ?? 0), stock = r.stock ? whole(r.stock) : old.stock;
      if (!price) return fail('price must be above zero.');
      if (mrp === null || mrp < price) return fail('MRP must be a number, not lower than the price.');
      if (stock === null) return fail('stock must be a whole number.');
      if (price === old.price && mrp === old.mrp && stock === old.stock) { plan.unchanged++; return; }
      plan.updates.push({ ...old, price, mrp, stock, before: old });
      plan.changes.push([old.sku, price !== old.price && `price ${rs(old.price)} → ${rs(price)}`, mrp !== old.mrp && `MRP ${rs(old.mrp)} → ${rs(mrp)}`, stock !== old.stock && `stock ${old.stock} → ${stock}`].filter(Boolean).join(', '));
      return;
    }
    const name = r.product || r.name || '';
    if (!name) return fail('give a SKU to update, or a product name to add.');
    if (taken.has(name.toLowerCase())) return fail(`"${name}" is already in the store. Include its SKU to update it.`);
    const category = categories.find((c) => c.name.toLowerCase() === (r.category ?? '').toLowerCase());
    if (!category) return fail(`category "${r.category ?? ''}" does not exist. Add it under Categories first.`);
    const price = money(r.price ?? ''), mrp = r.mrp ? money(r.mrp) : price, stock = whole(r.stock || '0');
    if (!price) return fail('price must be above zero.');
    if (mrp === null || mrp < price) return fail('MRP must be a number, not lower than the price.');
    if (stock === null) return fail('stock must be a whole number.');
    const product = creates.get(name.toLowerCase()) ?? {
      name: name.slice(0, 200), categoryId: category.id, summary: (r.summary ?? '').slice(0, 500), description: (r.description ?? '').slice(0, 5000), image: '',
      // New products stay hidden until you add a photo and switch them on.
      active: false, bestseller: false, isNew: true, material: '', dimensions: '', care: '', pairsWith: '', customRequired: false, customLabel: '', customColours: '', customDesigns: '', variants: [],
    };
    product.variants.push({ name: (r.option || 'Standard').slice(0, 80), price, mrp, stock });
    creates.set(name.toLowerCase(), product);
  });
  plan.creates = [...creates.values()];
  plan.changes.push(...plan.creates.map((p) => `New, hidden: ${p.name} (${p.variants.length} option${p.variants.length > 1 ? 's' : ''})`));
  return plan;
}

export type Pincode = { prefix: string; label: string; serviceable: boolean; cod: boolean; fee: number | null };

export function planPincodes(records: Record_[]) {
  const rules: Pincode[] = [], errors: string[] = [];
  records.forEach((r, i) => {
    const prefix = r.prefix || r.pincode || '';
    const serviceable = yes(r.serviceable || r.deliver || '', true), cod = yes(r.cod || r.codavailable || '', true);
    const fee = r.fee ? money(r.fee) : null;
    const why = !/^\d{1,6}$/.test(prefix) ? 'prefix must be 1 to 6 digits.' : serviceable === null || cod === null ? 'write yes or no for delivery and COD.'
      : r.fee && fee === null ? 'fee must be a number.' : rules.some((x) => x.prefix === prefix) ? `prefix ${prefix} appears twice.` : '';
    if (why) errors.push(`Row ${i + 2}: ${why}`);
    else rules.push({ prefix, label: (r.label || r.area || '').slice(0, 80), serviceable: serviceable!, cod: cod!, fee });
  });
  return { rules, errors };
}

export type Preview = { summary: string; changes: string[]; errors: string[]; applied: boolean };
const result = (summary: string, changes: string[], errors: string[], applied = false): Preview => ({ summary, changes: changes.slice(0, 100), errors: errors.slice(0, 50), applied });

/** Checks a file and, only when `apply` is set and every row is valid, saves it. */
export async function runImport(kind: Kind, records: Record_[], apply: boolean): Promise<Preview> {
  if (!records.length) return result('The file has no data rows.', [], []);
  if (records.length > MAX_ROWS) return result(`Import at most ${MAX_ROWS} rows at a time.`, [], []);
  if (kind === 'pincodes') {
    const { rules, errors } = planPincodes(records);
    const changes = rules.map((r) => `${r.prefix} ${r.label}: ${r.serviceable ? 'deliver' : 'no delivery'}, COD ${r.cod ? 'yes' : 'no'}${r.fee === null ? '' : `, fee ₹${r.fee / 100}`}`);
    if (errors.length || !apply) return result(`${rules.length} pincode rules ready, ${errors.length} rows with problems.`, changes, errors);
    const client = await pool().connect();
    try {
      await client.query('begin');
      for (const r of rules) await client.query(`insert into "PincodeRule" (id, prefix, label, serviceable, "codAvailable", fee) values ($1,$2,$3,$4,$5,$6)
        on conflict (prefix) do update set label = $3, serviceable = $4, "codAvailable" = $5, fee = $6`, [randomUUID(), r.prefix, r.label, r.serviceable, r.cod, r.fee]);
      await client.query('commit');
    } catch (e) { await client.query('rollback'); throw e; } finally { client.release(); }
    return result(`Saved ${rules.length} pincode rules.`, changes, [], true);
  }

  const existing = await query<Existing>(`select sku, id "variantId", "productId", price, mrp, stock from "Variant" where active`);
  const categories = await query<{ id: string; name: string }>('select id, name from "Category"');
  const names = await query<{ name: string }>('select name from "Product"');
  const plan = planStock(records, existing, categories, names.map((n) => n.name));
  const summary = `${plan.updates.length} options to update, ${plan.creates.length} new products, ${plan.unchanged} unchanged, ${plan.errors.length} rows with problems.`;
  if (plan.errors.length || !apply) return result(summary, plan.changes, plan.errors);

  const client = await pool().connect();
  try {
    await client.query('begin');
    for (const u of plan.updates) await client.query('update "Variant" set price = $2, mrp = $3, stock = $4 where id = $1', [u.variantId, u.price, u.mrp, u.stock]);
    // The product shows its cheapest option and its total stock.
    await client.query(`update "Product" p set price = s.price, mrp = s.mrp, stock = s.stock, "updatedAt" = (now() at time zone 'utc') from (
      select "productId", min(price)::int price, ((array_agg(mrp order by price))[1])::int mrp, sum(stock)::int stock from "Variant" where "productId" = any($1) and active group by 1
    ) s where p.id = s."productId"`, [[...new Set(plan.updates.map((u) => u.productId))]]);
    await client.query('commit');
  } catch (e) { await client.query('rollback'); throw e; } finally { client.release(); }
  for (const p of plan.creates) await saveProduct(null, p);
  return result(`Updated ${plan.updates.length} options and added ${plan.creates.length} hidden products.`, plan.changes, [], true);
}
