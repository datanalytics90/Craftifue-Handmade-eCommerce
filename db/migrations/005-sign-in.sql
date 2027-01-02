-- One-time email codes, and a record of which accounts have proved their email. Additive.
-- Roll back with: drop table "LoginCode"; alter table "User" drop column "emailVerifiedAt";
alter table "User" add column if not exists "emailVerifiedAt" timestamp;
create table if not exists "LoginCode" (email text primary key, code text not null, "expiresAt" timestamp not null, attempts integer not null default 0);
