-- Winners choose how they want to be paid (Venmo, Cash App, Apple Cash, or cash).
-- Only adds two columns. Safe to run more than once. Nothing existing is changed or removed.
alter table public.payout_info add column if not exists preferred_method text;
alter table public.payout_info add column if not exists applecash_contact text;
