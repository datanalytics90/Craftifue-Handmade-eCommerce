-- Guides, gallery, workshops, back-in-stock requests and gift wrap. Additive: nothing existing changes.
-- Roll back with: drop table "WorkshopBooking", "Workshop", "Guide", "GalleryPhoto", "StockAlert"; alter table "Order" drop column "giftWrap", drop column "giftMessage", drop column "giftFee";
alter table "Order" add column if not exists "giftWrap" boolean not null default false;
alter table "Order" add column if not exists "giftMessage" text not null default '';
alter table "Order" add column if not exists "giftFee" integer not null default 0;
create table if not exists "Guide" (id text primary key, slug text not null unique, title text not null, "videoUrl" text not null default '', steps text not null default '', active boolean not null default true);
create table if not exists "GalleryPhoto" (id text primary key, image text not null, caption text not null default '', name text not null default '', slug text not null default '',
  consent boolean not null default false, active boolean not null default true, "sortOrder" integer not null default 0);
create table if not exists "Workshop" (id text primary key, title text not null, description text not null default '', mode text not null default 'ONLINE', place text not null default '',
  "startsAt" timestamp not null, price integer not null default 0, seats integer not null default 10, active boolean not null default true);
create table if not exists "WorkshopBooking" (id text primary key, "workshopId" text not null references "Workshop"(id) on delete cascade, name text not null, email text not null,
  phone text not null default '', seats integer not null default 1, status text not null default 'NEW', "createdAt" timestamp not null default (now() at time zone 'utc'));
create table if not exists "StockAlert" (id text primary key, slug text not null, email text not null, "createdAt" timestamp not null default (now() at time zone 'utc'), "notifiedAt" timestamp);
create unique index if not exists "StockAlert_waiting" on "StockAlert" (slug, lower(email)) where "notifiedAt" is null;
