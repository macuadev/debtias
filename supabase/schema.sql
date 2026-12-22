-- =============================================================================
-- Debtia — script único para pegar en SQL Editor de Supabase
-- (incluye tablas, índices, RLS y trigger)
-- =============================================================================

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.notification_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email_enabled boolean not null default true,
  push_enabled boolean not null default true,
  remind_days integer[] not null default '{3,1,0}',
  weekly_unpaid_reminder boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('card', 'subscription', 'loan', 'other')),
  is_subscription boolean not null default false,
  total_amount numeric(14,2) not null default 0,
  monthly_amount numeric(14,2) not null default 0,
  due_day integer,
  next_due_date date,
  months_remaining numeric(10,4),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.months (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  year integer not null,
  month integer not null check (month between 1 and 12),
  salary numeric(14,2) not null default 0,
  spent numeric(14,2) not null default 0,
  still_to_pay numeric(14,2) not null default 0,
  net_total numeric(14,2) not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  unique (user_id, year, month)
);

create table if not exists public.month_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  month_id uuid not null references public.months (id) on delete cascade,
  debt_id uuid references public.debts (id) on delete set null,
  name text not null,
  kind text not null check (kind in ('card', 'subscription', 'loan', 'other')),
  is_subscription boolean not null default false,
  total_amount numeric(14,2) not null default 0,
  monthly_amount numeric(14,2) not null default 0,
  paid_amount numeric(14,2) not null default 0,
  remaining_amount numeric(14,2) not null default 0,
  next_month_balance numeric(14,2) not null default 0,
  months_remaining numeric(10,4),
  emission_date date,
  due_date date,
  next_due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  month_item_id uuid not null references public.month_items (id) on delete cascade,
  amount numeric(14,2) not null,
  paid_at date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

create table if not exists public.projection_plans (
  user_id uuid not null references auth.users (id) on delete cascade,
  target_year integer not null,
  target_month integer not null check (target_month between 1 and 12),
  income_salary numeric(14,2),
  income_extra numeric(14,2) not null default 0,
  loans jsonb not null default '{}'::jsonb,
  savings_monthly numeric(14,2) not null default 0,
  spending_monthly numeric(14,2),
  updated_at timestamptz not null default now(),
  primary key (user_id, target_year, target_month)
);

create table if not exists public.notification_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  channel text not null,
  kind text not null,
  payload jsonb not null default '{}',
  sent_at timestamptz not null default now()
);

create index if not exists month_items_month_id_idx on public.month_items (month_id);
create index if not exists month_items_due_date_idx on public.month_items (due_date);
create index if not exists month_items_user_id_idx on public.month_items (user_id);
create index if not exists payments_month_item_id_idx on public.payments (month_item_id);
create index if not exists debts_user_id_idx on public.debts (user_id);
create index if not exists months_user_id_idx on public.months (user_id);

alter table public.profiles enable row level security;
alter table public.notification_prefs enable row level security;
alter table public.debts enable row level security;
alter table public.months enable row level security;
alter table public.month_items enable row level security;
alter table public.payments enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.projection_plans enable row level security;
alter table public.notification_log enable row level security;

drop policy if exists "profiles_own" on public.profiles;
create policy "profiles_own" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "prefs_own" on public.notification_prefs;
create policy "prefs_own" on public.notification_prefs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "debts_own" on public.debts;
create policy "debts_own" on public.debts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "months_own" on public.months;
create policy "months_own" on public.months
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "month_items_own" on public.month_items;
create policy "month_items_own" on public.month_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "payments_own" on public.payments;
create policy "payments_own" on public.payments
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "push_own" on public.push_subscriptions;
create policy "push_own" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "projection_plans_own" on public.projection_plans;
create policy "projection_plans_own" on public.projection_plans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "notif_log_own" on public.notification_log;
create policy "notif_log_own" on public.notification_log
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;

  insert into public.notification_prefs (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
