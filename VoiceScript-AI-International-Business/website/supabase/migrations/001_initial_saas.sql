-- VoiceScript AI: Supabase schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.transcripts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 180),
  content text not null check (char_length(content) <= 500000),
  source text not null default 'Whisper' check (source in ('Browser','Whisper','Link','YouTube captions')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists transcripts_user_created_idx on public.transcripts(user_id, created_at desc);
alter table public.transcripts enable row level security;
drop policy if exists "Users read own transcripts" on public.transcripts;
create policy "Users read own transcripts" on public.transcripts for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users create own transcripts" on public.transcripts;
create policy "Users create own transcripts" on public.transcripts for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users update own transcripts" on public.transcripts;
create policy "Users update own transcripts" on public.transcripts for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users delete own transcripts" on public.transcripts;
create policy "Users delete own transcripts" on public.transcripts for delete to authenticated using (auth.uid() = user_id);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'user' check (role in ('user','admin')),
  plan text not null default 'free' check (plan in ('free','pro')),
  stripe_customer_id text unique,
  stripe_subscription_id text,
  subscription_status text not null default 'inactive',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles for select to authenticated using (auth.uid() = id);

create table if not exists public.usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null default 'transcription',
  created_at timestamptz not null default now()
);
create index if not exists usage_events_user_date_idx on public.usage_events(user_id, created_at desc);
alter table public.usage_events enable row level security;
-- No client-side policies: only trusted Netlify functions with service role can read/write usage.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email) on conflict (id) do update set email = excluded.email;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

-- Atomically enforce a rolling 24-hour allowance (Free: 10; Pro: 500).
create or replace function public.consume_transcription_quota(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_plan text; v_used integer; v_limit integer;
begin
  select plan into v_plan from public.profiles where id = p_user_id;
  if v_plan is null then return jsonb_build_object('allowed', false, 'reason', 'profile_missing'); end if;
  v_limit := case when v_plan = 'pro' then 500 else 10 end;
  select count(*) into v_used from public.usage_events where user_id = p_user_id and created_at > now() - interval '24 hours';
  if v_used >= v_limit then return jsonb_build_object('allowed', false, 'used', v_used, 'limit', v_limit); end if;
  insert into public.usage_events(user_id) values (p_user_id);
  return jsonb_build_object('allowed', true, 'used', v_used + 1, 'limit', v_limit);
end; $$;
revoke all on function public.consume_transcription_quota(uuid) from public, anon, authenticated;
grant execute on function public.consume_transcription_quota(uuid) to service_role;
