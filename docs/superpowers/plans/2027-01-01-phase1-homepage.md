# Phase 1: foundation and homepage

> For agentic workers: use superpowers:executing-plans. Executed natively in this session.

**Goal:** The branded homepage, following the reference layout, for Client approval.
**Stack:** Next.js (App Router), TypeScript, plain CSS tokens, Vitest, self-hosted fonts.
**Spec:** ../specs/2027-01-01-craftifue-store-design.md

## Global constraints
Money is integer paise, INR. No reference-brand claims. Demo content marked. No database writes.

## Review focus
Zero or missing MRP; MRP not above price (no "0% off"); filter with no matches (message);
360px width (no sideways scroll); keyboard use of the mobile menu.

## Tasks
1. `lib/money.ts` `formatINR(paise:number):string`, `discountPercent(price:number,mrp?:number):number|null`,
   `lib/filter.ts` `filterProducts(list:Product[],chip:'all'|'bestsellers'|'new'|'kits'):Product[]`.
   Test: `tests/commerce.test.ts`.
2. `lib/content.ts` (editable homepage copy, later CMS), `lib/catalog.ts` (demo export of 16 products).
3. `app/` homepage sections in reference order, header, footer, `/[page]` holding page.
4. Verify: tests, production build, screenshots at 390, 834 and 1440; check overflow and menu.
