-- Courier booking made for an order. Additive: no existing table or row changes.
-- Roll back with: drop table "Shipment";
create table if not exists "Shipment" (
  "orderId" text primary key references "Order"(id) on delete cascade,
  "srOrderId" text,
  "shipmentId" text,
  "createdAt" timestamp not null default (now() at time zone 'utc')
);
