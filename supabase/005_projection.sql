-- Proyección del mes siguiente: ingresos planificados y cuotas extra de préstamos.
-- Ejecutar en proyectos que ya tienen el schema base.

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

alter table public.projection_plans add column if not exists savings_monthly numeric(14,2) not null default 0;
alter table public.projection_plans add column if not exists spending_monthly numeric(14,2);

alter table public.projection_plans enable row level security;

drop policy if exists "projection_plans_own" on public.projection_plans;
create policy "projection_plans_own" on public.projection_plans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
