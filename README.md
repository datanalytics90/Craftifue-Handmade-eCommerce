# Craftifue

Handmade products and DIY craft kits store. Next.js (App Router) and TypeScript.

## Run

    npm ci
    npm run dev

`npm test` runs the unit tests, `npm run build` makes the production build.
Images in `public/photos` are AI-generated illustrations. Replace product images with photos of real stock before selling; paths are set in `lib/photos.ts`.

## Status
Phase 1 (homepage) is ready for review. Catalogue, checkout, accounts and admin are not built.
No environment variables are needed yet. Design decisions: `docs/superpowers/specs/`.

## Before launch
Product photography (replace the paths in `lib/photos.ts`), business contact details
(`lib/content.ts`), policies, GST and shipping rules, Razorpay keys, and a hosting plan
that allows commercial use.

## Database and admin panel

The admin panel is at `/admin`. It needs one server-side environment variable, `DATABASE_URL` (a Postgres connection string). Add it in Vercel under Project > Settings > Environment Variables and redeploy. Never commit it.

- Without `DATABASE_URL` the store shows the demo catalogue; admin sign-in, saved carts and forms are off.
- Sign in with an `ADMIN` or `STAFF` account from the `User` table. To reset a password: `DATABASE_URL=... node scripts/set-admin-password.mjs <email>`.
- Admin covers products and their options, categories, order status, saved carts and messages.
- Product photos upload to the private `assets` bucket and are served from `/media/`. The server reads `STOREFRONT_V2_AWS_ENDPOINT_URL_S3`, `..._ACCESS_KEY_ID`, `..._SECRET_ACCESS_KEY` and `..._REGION` (or the unprefixed names).
- Shoppers can sign up and sign in (`/sign-in`, `/account`). Forgot password (store and `/admin/forgot-password`) emails a one-time, 30-minute link through Resend; set `RESEND_API_KEY` and `EMAIL_FROM` (a sender on a domain verified in Resend). Sign-up does not verify the email address yet.
- Not built yet: placing orders and payments, reminder emails, coupons, banner and page editing.
- `db/test-schema.sql` is for local testing only. Do not run it on the real database.
