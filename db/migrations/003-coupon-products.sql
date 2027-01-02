-- Coupons for particular products, with a badge on those products. Additive: existing coupons keep working on the whole cart.
-- Roll back with: alter table "Coupon" drop column "products", drop column "showBadge";
alter table "Coupon" add column if not exists "products" text not null default '';
alter table "Coupon" add column if not exists "showBadge" boolean not null default true;
