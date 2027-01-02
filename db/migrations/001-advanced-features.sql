-- Advanced features. Only adds tables and columns, so it is safe to run on a live database and to run twice.
begin;
alter table "Product" add column if not exists "material" text not null default '';
alter table "Product" add column if not exists "dimensions" text not null default '';
alter table "Product" add column if not exists "care" text not null default '';
alter table "Product" add column if not exists "customColours" text not null default '';
alter table "Product" add column if not exists "customDesigns" text not null default '';
alter table "Product" add column if not exists "pairsWith" text not null default '';
alter table "Review" add column if not exists "media" jsonb not null default '[]'::jsonb;
alter table "Order" add column if not exists "whatsappOptIn" bool not null default false;
alter table "User" add column if not exists "birthday" date;
alter table "User" add column if not exists "referralCode" text;
alter table "User" add column if not exists "referredBy" text;
alter table "Coupon" add column if not exists "ownerEmail" text;
alter table "AbandonedCart" add column if not exists "remindCount" int4 not null default 0;
alter table "ContactMessage" add column if not exists "handledAt" timestamp;
create unique index if not exists "User_referralCode_key" on "User" ("referralCode");

create table if not exists "Event" ("id" bigserial primary key, "type" text not null, "session" text not null, "productId" text, "value" text not null default '', "createdAt" timestamp not null default (now() at time zone 'utc'));
create index if not exists "Event_type_time" on "Event" ("type", "createdAt");
create table if not exists "AiQuestion" ("id" text primary key, "session" text not null, "question" text not null, "answer" text not null, "mode" text not null, "answered" bool not null, "correct" bool, "createdAt" timestamp not null default (now() at time zone 'utc'));
create table if not exists "LoyaltyEntry" ("id" text primary key, "userId" text not null, "points" int4 not null, "reason" text not null, "ref" text not null unique, "createdAt" timestamp not null default (now() at time zone 'utc'));
create index if not exists "LoyaltyEntry_user" on "LoyaltyEntry" ("userId");
create table if not exists "WhatsAppLog" ("id" text primary key, "orderId" text not null, "kind" text not null, "status" text not null, "error" text not null default '', "createdAt" timestamp not null default (now() at time zone 'utc'), unique ("orderId", "kind"));
commit;
