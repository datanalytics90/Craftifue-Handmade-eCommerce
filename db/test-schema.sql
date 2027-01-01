-- Local test copy of the tables the app uses (columns mirror the Neon schema). Never run against production.
create type "Role" as enum ('CUSTOMER','STAFF','ADMIN');
create type "OrderStatus" as enum ('PENDING_PAYMENT','CONFIRMED','PROCESSING','PACKED','SHIPPED','DELIVERED','CANCELLED','RETURNED');
create type "PaymentStatus" as enum ('PENDING','PAID','FAILED','PARTIALLY_REFUNDED','REFUNDED');
create table "User" (id text primary key, email text unique not null, name text not null, "passwordHash" text not null, role "Role" not null default 'CUSTOMER', blocked boolean not null default false);
create table "Session" (id text primary key, "userId" text not null references "User", "expiresAt" timestamp not null, "createdAt" timestamp not null default current_timestamp);
create table "PasswordReset" (id text primary key, "userId" text not null references "User", "expiresAt" timestamp not null, "usedAt" timestamp);
create table "RateLimit" (key text primary key, count int not null, "resetAt" timestamp not null);
create table "AbandonedCart" (id text primary key, email text not null, items jsonb not null, value int not null, consent boolean not null default false, "remindedAt" timestamp, recovered boolean not null default false, "updatedAt" timestamp not null);
create table "ContactMessage" (id text primary key, name text not null, email text not null, phone text not null default '', message text not null, handled boolean not null default false, "createdAt" timestamp not null default current_timestamp);
create table "Category" (id text primary key, name text not null, slug text unique not null, active boolean not null default true, "parentId" text references "Category");
create table "Product" (id text primary key, name text not null, slug text unique not null, summary text not null default '', description text not null default '', "categoryId" text not null references "Category", price int not null default 0, mrp int not null default 0, stock int not null default 0, bestseller boolean not null default false, "isNew" boolean not null default false, active boolean not null default true, "createdAt" timestamp not null default current_timestamp, "updatedAt" timestamp not null);
create table "ProductImage" (id text primary key, "productId" text not null references "Product" on delete cascade, url text not null, alt text not null default '', "sortOrder" int not null default 0);
create table "Variant" (id text primary key, "productId" text not null references "Product" on delete cascade, name text not null, sku text unique not null, price int not null, mrp int not null, stock int not null, "sortOrder" int not null default 0, active boolean not null default true);
create table "Order" (id text primary key, number text not null, email text not null, total int not null, status "OrderStatus" not null, "paymentStatus" "PaymentStatus" not null default 'PENDING', "createdAt" timestamp not null default current_timestamp, "deliveredAt" timestamp);
create table "OrderItem" (id text primary key, "orderId" text not null references "Order", name text not null, quantity int not null);
create table "OrderEvent" (id text primary key, "orderId" text not null references "Order", status "OrderStatus" not null, note text not null default '', "createdAt" timestamp not null default current_timestamp);
