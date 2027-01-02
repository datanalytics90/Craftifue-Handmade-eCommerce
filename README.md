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

The admin panel is at `/admin`. The store runs on MySQL 8 or MariaDB 10.5+ and needs one server-side environment variable, `MYSQL_URL` (`mysql://user:password@host:3306/database`). Add it in Vercel under Project > Settings > Environment Variables and redeploy. Never commit it.

- Without `MYSQL_URL` the store shows the demo catalogue; admin sign-in, saved carts and forms are off. A Vercel production build that has only an old Postgres `DATABASE_URL` fails on purpose, so the live site keeps running.
- A database server on another machine must be reached over TLS: add `?ssl={"rejectUnauthorized":true}` to the URL. If the provider gives you its own CA certificate, put its text in `MYSQL_CA` instead.
- Create the tables with `mysql -h <host> -u <user> -p <database> < db/mysql/schema.sql`.
- Sign in with an `ADMIN` or `STAFF` account from the `User` table. To reset a password: `MYSQL_URL=... node scripts/set-admin-password.mjs <email>`.
- Admin covers products and their options, categories, order status, saved carts and messages.
- Product photos upload to the private `assets` bucket and are served from `/media/`. The server reads `STOREFRONT_V2_AWS_ENDPOINT_URL_S3`, `..._ACCESS_KEY_ID`, `..._SECRET_ACCESS_KEY` and `..._REGION` (or the unprefixed names).
- Shoppers can sign up and sign in (`/sign-in`, `/account`). Forgot password (store and `/admin/forgot-password`) emails a one-time, 30-minute link over SMTP. Sign-up does not verify the email address yet.

## Email, analytics and SEO

- Email goes over SMTP. Set `SMTP_USER` (the mailbox) and `SMTP_PASS` (for Zoho, an app password) in Vercel. Defaults: `SMTP_HOST=smtp.zoho.in`, `SMTP_PORT=465`, `EMAIL_FROM` = `SMTP_USER`.
- Contact, custom order, review, return, saved cart, new account and new order notices go to `admin@craftifue.store` (`NOTIFY_EMAIL` changes it). Every submission is also kept in the admin panel.
- Google Analytics 4: uses `G-TMDMCRC1C7` unless another ID (or `off`) is saved in `/admin/settings`. Nothing is sent from `/admin`, `/order` or `/reset-password`.
- SEO: per-page titles, descriptions and canonical addresses, `/sitemap.xml`, `/robots.txt` and product structured data.

## Assistant, rewards, WhatsApp and reminders

All tables for these features are in `db/mysql/schema.sql`.

| Feature | Where to manage it | Needs in Vercel |
| --- | --- | --- |
| Shopping assistant and product questions | `/admin/assistant`, Settings | `GEMINI_API_KEY`, `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` for AI answers (with several saved, the model setting picks; empty means Gemini, then OpenAI, then Claude; `GEMINI_API_TOKEN` and `CHATGPT_API_TOKEN` work too); without any a free keyword finder answers |
| Photo search | Settings | `GEMINI_API_KEY`, `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` |
| Comparison, personal picks, bundles, personalisation | Product form, Settings | none |
| Loyalty, referrals, birthdays (off by default) | `/admin/rewards`, Settings | `CRON_SECRET` for birthdays |
| WhatsApp updates | Order page (one-click link); automatic when set up | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, and an approved template with four text fields: name, order number, status, link |
| Cart reminders (off by default) | `/admin/carts`, Settings | SMTP, and `CRON_SECRET` for the daily run |
| Photo and video reviews | `/admin/reviews` | product photo storage |
| Analytics | `/admin/analytics` | none |

## Moving the data from Postgres to MySQL

The copy reads Postgres, writes only into an empty MySQL database, and stops if any row count or link differs.

1. Pause ordering in the admin settings.
2. `DATABASE_URL=<postgres url> MYSQL_URL=<mysql url> node scripts/copy-postgres-to-mysql.mjs`
3. Set `MYSQL_URL` in Vercel and deploy.
4. Check sign-in, a product page, the admin orders list and a test order, then turn ordering on.

To go back, promote the previous deployment in Vercel. It still uses Postgres, which the copy never changes. Orders taken on MySQL in the meantime would have to be copied across by hand.

Uploaded photos and videos are files in object storage, not rows in the database, and this move does not touch them.

## Database tests

`TEST_MYSQL_URL=mysql://user:password@127.0.0.1:3306/throwaway npm test` runs the database tests. They empty that database first.

