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
