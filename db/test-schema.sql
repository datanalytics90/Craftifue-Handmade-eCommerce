-- For local tests only: a copy of the live table definitions (no data).
create type "Role" as enum ('CUSTOMER','STAFF','ADMIN');
create type "OrderStatus" as enum ('PENDING_PAYMENT','CONFIRMED','PROCESSING','PACKED','SHIPPED','DELIVERED','CANCELLED','RETURNED');
create type "PaymentStatus" as enum ('PENDING','PAID','FAILED','PARTIALLY_REFUNDED','REFUNDED');
create type "PaymentMethod" as enum ('RAZORPAY','COD');
create type "CouponType" as enum ('PERCENT','FLAT','FREE_SHIPPING');
create type "BannerPlacement" as enum ('HERO','PROMO','GALLERY');
create type "SectionType" as enum ('HERO','CATEGORIES','PRODUCTS','PROMO','REVIEWS','GALLERY','NEWSLETTER');
create type "RefundStatus" as enum ('PENDING','PROCESSED','FAILED');
create type "ReturnStatus" as enum ('REQUESTED','APPROVED','REJECTED','COMPLETED');
create type "ReviewStatus" as enum ('PENDING','APPROVED','REJECTED');
create type "VendorStatus" as enum ('PENDING','APPROVED','REJECTED');
create table "AbandonedCart" ("id" text not null, "email" text not null, "items" jsonb not null, "value" int4 not null, "consent" bool not null default false, "remindedAt" timestamp, "recovered" bool not null default false, "updatedAt" timestamp not null, PRIMARY KEY (id));
create table "Address" ("id" text not null, "userId" text not null, "name" text not null, "phone" text not null, "line1" text not null, "line2" text not null default ''::text, "landmark" text not null default ''::text, "city" text not null, "state" text not null, "pincode" text not null, "isDefault" bool not null default false, PRIMARY KEY (id));
create table "Banner" ("id" text not null, "placement" "BannerPlacement" not null, "title" text not null, "subtitle" text not null default ''::text, "ctaLabel" text not null default ''::text, "href" text not null default '/shop'::text, "image" text not null, "tone" text not null default 'rani'::text, "sortOrder" int4 not null default 0, "active" bool not null default true, "endsAt" timestamp, "startsAt" timestamp, PRIMARY KEY (id));
create table "Category" ("id" text not null, "name" text not null, "slug" text not null, "description" text not null default ''::text, "image" text not null default ''::text, "sortOrder" int4 not null default 0, "active" bool not null default true, "showInMenu" bool not null default true, "parentId" text, PRIMARY KEY (id));
create table "ContactMessage" ("id" text not null, "name" text not null, "email" text not null, "phone" text not null default ''::text, "message" text not null, "handled" bool not null default false, "createdAt" timestamp not null default CURRENT_TIMESTAMP, PRIMARY KEY (id));
create table "ContentPage" ("id" text not null, "slug" text not null, "title" text not null, "body" text not null, "updatedAt" timestamp not null, PRIMARY KEY (id));
create table "Coupon" ("id" text not null, "code" text not null, "description" text not null default ''::text, "type" "CouponType" not null, "value" int4 not null default 0, "minSubtotal" int4 not null default 0, "maxDiscount" int4 not null default 0, "usageLimit" int4 not null default 0, "perUserLimit" int4 not null default 0, "usedCount" int4 not null default 0, "startsAt" timestamp, "endsAt" timestamp, "active" bool not null default true, "showOnSite" bool not null default false, PRIMARY KEY (id));
create table "EmailLog" ("id" text not null, "to" text not null, "subject" text not null, "status" text not null, "error" text not null default ''::text, "createdAt" timestamp not null default CURRENT_TIMESTAMP, PRIMARY KEY (id));
create table "Faq" ("id" text not null, "question" text not null, "answer" text not null, "sortOrder" int4 not null default 0, PRIMARY KEY (id));
create table "HomeSection" ("id" text not null, "type" "SectionType" not null, "title" text not null default ''::text, "subtitle" text not null default ''::text, "source" text not null default ''::text, "sortOrder" int4 not null default 0, "active" bool not null default true, PRIMARY KEY (id));
create table "Order" ("id" text not null, "number" text not null, "accessToken" text not null, "idempotencyKey" text not null, "userId" text, "email" text not null, "phone" text not null, "shipping" jsonb not null, "status" "OrderStatus" not null, "paymentMethod" "PaymentMethod" not null, "paymentStatus" "PaymentStatus" not null default 'PENDING'::"PaymentStatus", "subtotal" int4 not null, "discount" int4 not null default 0, "shippingFee" int4 not null default 0, "codFee" int4 not null default 0, "tax" int4 not null default 0, "taxInclusive" bool not null default true, "total" int4 not null, "couponCode" text, "razorpayOrderId" text, "courier" text not null default ''::text, "trackingNumber" text not null default ''::text, "trackingUrl" text not null default ''::text, "notes" text not null default ''::text, "stockHeld" bool not null default true, "expiresAt" timestamp, "createdAt" timestamp not null default CURRENT_TIMESTAMP, "deliveredAt" timestamp, PRIMARY KEY (id));
create table "OrderEvent" ("id" text not null, "orderId" text not null, "status" "OrderStatus" not null, "note" text not null default ''::text, "createdAt" timestamp not null default CURRENT_TIMESTAMP, PRIMARY KEY (id));
create table "OrderItem" ("id" text not null, "orderId" text not null, "variantId" text, "productId" text not null, "name" text not null, "variantName" text not null, "sku" text not null, "image" text not null default ''::text, "hsn" text not null default ''::text, "price" int4 not null, "quantity" int4 not null, "gstRate" int4 not null, "taxAmount" int4 not null, "customization" text not null default ''::text, PRIMARY KEY (id));
create table "PasswordReset" ("id" text not null, "userId" text not null, "expiresAt" timestamp not null, "usedAt" timestamp, PRIMARY KEY (id));
create table "Payment" ("id" text not null, "orderId" text not null, "provider" text not null, "razorpayPaymentId" text, "method" text not null default ''::text, "amount" int4 not null, "status" text not null, "error" text not null default ''::text, "createdAt" timestamp not null default CURRENT_TIMESTAMP, PRIMARY KEY (id));
create table "PincodeRule" ("id" text not null, "prefix" text not null, "label" text not null default ''::text, "serviceable" bool not null default true, "codAvailable" bool not null default true, "fee" int4, "minDays" int4 not null default 3, "maxDays" int4 not null default 7, PRIMARY KEY (id));
create table "Product" ("id" text not null, "name" text not null, "slug" text not null, "summary" text not null default ''::text, "description" text not null default ''::text, "categoryId" text not null, "specs" jsonb not null default '[]'::jsonb, "tags" text[] default ARRAY[]::text[], "gstRate" int4 not null default 18, "hsn" text not null default ''::text, "price" int4 not null default 0, "mrp" int4 not null default 0, "stock" int4 not null default 0, "soldCount" int4 not null default 0, "rating" float8 not null default 0, "reviewCount" int4 not null default 0, "bestseller" bool not null default false, "isNew" bool not null default false, "trending" bool not null default false, "featured" bool not null default false, "customLabel" text not null default ''::text, "customRequired" bool not null default false, "customMaxLength" int4 not null default 40, "returnable" bool not null default true, "dispatchDays" int4 not null default 2, "seoTitle" text not null default ''::text, "seoDescription" text not null default ''::text, "active" bool not null default true, "createdAt" timestamp not null default CURRENT_TIMESTAMP, "updatedAt" timestamp not null, PRIMARY KEY (id));
create table "ProductImage" ("id" text not null, "productId" text not null, "url" text not null, "alt" text not null default ''::text, "sortOrder" int4 not null default 0, PRIMARY KEY (id));
create table "RateLimit" ("key" text not null, "count" int4 not null, "resetAt" timestamp not null, PRIMARY KEY (key));
create table "Refund" ("id" text not null, "orderId" text not null, "razorpayRefundId" text, "paymentId" text, "amount" int4 not null, "reason" text not null default ''::text, "status" "RefundStatus" not null default 'PENDING'::"RefundStatus", "createdAt" timestamp not null default CURRENT_TIMESTAMP, PRIMARY KEY (id));
create table "ReturnRequest" ("id" text not null, "orderId" text not null, "userId" text not null, "reason" text not null, "details" text not null default ''::text, "status" "ReturnStatus" not null default 'REQUESTED'::"ReturnStatus", "adminNote" text not null default ''::text, "createdAt" timestamp not null default CURRENT_TIMESTAMP, PRIMARY KEY (id));
create table "Review" ("id" text not null, "productId" text not null, "userId" text, "author" text not null, "rating" int4 not null, "title" text not null default ''::text, "body" text not null, "status" "ReviewStatus" not null default 'PENDING'::"ReviewStatus", "verified" bool not null default false, "sample" bool not null default false, "createdAt" timestamp not null default CURRENT_TIMESTAMP, PRIMARY KEY (id));
create table "Session" ("id" text not null, "userId" text not null, "expiresAt" timestamp not null, "createdAt" timestamp not null default CURRENT_TIMESTAMP, PRIMARY KEY (id));
create table "Setting" ("key" text not null, "value" text not null, PRIMARY KEY (key));
create table "Subscriber" ("id" text not null, "email" text not null, "active" bool not null default true, "createdAt" timestamp not null default CURRENT_TIMESTAMP, PRIMARY KEY (id));
create table "User" ("id" text not null, "email" text not null, "name" text not null, "phone" text, "passwordHash" text not null, "role" "Role" not null default 'CUSTOMER'::"Role", "blocked" bool not null default false, "createdAt" timestamp not null default CURRENT_TIMESTAMP, "mobile" text, PRIMARY KEY (id));
create table "Variant" ("id" text not null, "productId" text not null, "name" text not null, "sku" text not null, "price" int4 not null, "mrp" int4 not null, "stock" int4 not null default 0, "sortOrder" int4 not null default 0, "active" bool not null default true, PRIMARY KEY (id));
create table "WebhookEvent" ("id" text not null, "event" text not null, "createdAt" timestamp not null default CURRENT_TIMESTAMP, PRIMARY KEY (id));
create table "WishlistItem" ("userId" text not null, "productId" text not null, "createdAt" timestamp not null default CURRENT_TIMESTAMP, PRIMARY KEY ("userId", "productId"));
CREATE UNIQUE INDEX "User_email_key" ON "User" USING btree (email);
CREATE UNIQUE INDEX "Category_slug_key" ON "Category" USING btree (slug);
CREATE UNIQUE INDEX "Product_slug_key" ON "Product" USING btree (slug);
CREATE UNIQUE INDEX "Variant_sku_key" ON "Variant" USING btree (sku);
CREATE UNIQUE INDEX "Order_number_key" ON "Order" USING btree (number);
CREATE UNIQUE INDEX "Order_accessToken_key" ON "Order" USING btree ("accessToken");
CREATE UNIQUE INDEX "Order_idempotencyKey_key" ON "Order" USING btree ("idempotencyKey");
CREATE UNIQUE INDEX "Order_razorpayOrderId_key" ON "Order" USING btree ("razorpayOrderId");
CREATE UNIQUE INDEX "Payment_razorpayPaymentId_key" ON "Payment" USING btree ("razorpayPaymentId");
CREATE UNIQUE INDEX "Refund_razorpayRefundId_key" ON "Refund" USING btree ("razorpayRefundId");
CREATE UNIQUE INDEX "Review_productId_userId_key" ON "Review" USING btree ("productId", "userId");
CREATE UNIQUE INDEX "Coupon_code_key" ON "Coupon" USING btree (code);
CREATE UNIQUE INDEX "PincodeRule_prefix_key" ON "PincodeRule" USING btree (prefix);
CREATE UNIQUE INDEX "ContentPage_slug_key" ON "ContentPage" USING btree (slug);
CREATE UNIQUE INDEX "Subscriber_email_key" ON "Subscriber" USING btree (email);
CREATE UNIQUE INDEX "AbandonedCart_email_key" ON "AbandonedCart" USING btree (email);
CREATE UNIQUE INDEX "User_mobile_key" ON "User" USING btree (mobile);
-- Courier booking made for an order. Additive: no existing table or row changes.
-- Roll back with: drop table "Shipment";
create table if not exists "Shipment" (
  "orderId" text primary key references "Order"(id) on delete cascade,
  "srOrderId" text,
  "shipmentId" text,
  "createdAt" timestamp not null default (now() at time zone 'utc')
);
