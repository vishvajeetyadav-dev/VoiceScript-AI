-- Agency enquiry storage. The Netlify function writes with the service-role key;
-- browser clients must never receive that key. RLS blocks public reads/writes.
create table if not exists public.agency_leads (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 2 and 100),
  email text not null check (char_length(email) <= 200),
  company text,
  service text not null,
  message text not null check (char_length(message) between 20 and 4000),
  status text not null default 'new' check (status in ('new','contacted','qualified','closed','spam')),
  created_at timestamptz not null default now()
);
alter table public.agency_leads enable row level security;
revoke all on public.agency_leads from anon, authenticated;
grant all on public.agency_leads to service_role;
create index if not exists agency_leads_created_at_idx on public.agency_leads (created_at desc);
