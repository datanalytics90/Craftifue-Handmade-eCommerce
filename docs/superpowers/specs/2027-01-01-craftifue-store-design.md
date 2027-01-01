# Craftifue store: design

Source of requirements: the Handmade E-Commerce SOW v1.0 and Craftifue Brand Identity Guideline
supplied by the Client. This file records only decisions and deviations.

## Intent
A Craftifue online store selling finished handmade items, DIY kits and craft supplies, run by
staff from an admin panel.

## Approaches considered
1. Extend the 27 December build. Rejected: its code is not available.
2. Fresh Next.js + TypeScript + PostgreSQL (Neon) app in one deployable. **Chosen.**
3. WordPress/WooCommerce. Faster admin, but weak homepage fidelity and SOW data rules.

## Decisions
- Homepage follows the reference's section order and composition.
- Colours: cream #FAF4EA background, indigo #2A2D43 text and footer, terracotta #E07856 accent;
  sage #8FA376, ochre #D4A04C, coral #F2B6A0 sparingly. About 60/30/10.
- Fonts: Montserrat (UI), Lato (body), Dancing Script (wordmark only, inside the logo), plus one
  serif for large headlines only (deviation from the brand guide, required by SOW 3.2).
- No reference claims (customer, store or country counts). Proof points hidden until supplied.
- Existing database is not modified. New schema goes on a separate Neon branch.
- Razorpay in test mode; INR, money stored as integer paise.
- All demo content is marked as demo.

## Phases
1. Foundation and homepage (Client approval gate)
2. Database, catalogue, listing and product pages
3. Cart, checkout, Razorpay test payments, accounts
4. Admin
5. Editorial pages, forms, SEO, QA, deployment

## Open (Client)
Product and workshop photos, policies, tax/GST, shipping rules, Razorpay keys, hosting plan
(Vercel Hobby does not allow commercial use).
