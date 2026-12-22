-- =============================================================================
-- Debtia — Row Level Security (RLS) + trigger de usuario nuevo
-- Ejecutar DESPUÉS de 001_schema.sql
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.notification_prefs enable row level security;
alter table public.debts enable row level security;
alter table public.months enable row level security;
alter table public.month_items enable row level security;
alter table public.payments enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notification_log enable row level security;

do $$
begin
  if to_regclass('public.projection_plans') is not null then
    alter table public.projection_plans enable row level security;
    drop policy if exists "projection_plans_own" on public.projection_plans;
    create policy "projection_plans_own" on public.projection_plans
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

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

drop policy if exists "notif_log_own" on public.notification_log;
create policy "notif_log_own" on public.notification_log
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Al crear un usuario en Auth, crea profile + prefs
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
