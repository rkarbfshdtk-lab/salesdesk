-- SALES DESK v7.4: Non-destructive DAILY LEADS improvements.
-- Apply only after SUPABASE_LEADS_SETUP.sql, in your EXISTING Supabase project.
-- Existing contacts / CRM / sales data are NOT deleted or rewritten.

alter table public.sw_lead_candidates add column if not exists permit_date date;
alter table public.sw_lead_candidates add column if not exists change_date date;
alter table public.sw_lead_candidates add column if not exists target_segment text not null default '';
alter table public.sw_lead_candidates add column if not exists recommended_products text not null default '';
alter table public.sw_lead_candidates add column if not exists first_call_cta text not null default '';
create index if not exists sw_lead_candidates_owner_permit_date on public.sw_lead_candidates(owner_id,permit_date desc);

create table if not exists public.sw_lead_daily_history (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  lead_id uuid not null references public.sw_lead_candidates(id) on delete cascade,
  selected_date date not null,
  created_at timestamptz not null default now(),
  unique(owner_id,lead_id,selected_date)
);
create index if not exists sw_lead_history_owner_date on public.sw_lead_daily_history(owner_id,selected_date desc);
alter table public.sw_lead_daily_history enable row level security;
drop policy if exists "lead_history_select_own" on public.sw_lead_daily_history;
drop policy if exists "lead_history_insert_own" on public.sw_lead_daily_history;
create policy "lead_history_select_own" on public.sw_lead_daily_history for select to authenticated using(auth.uid()=owner_id);
create policy "lead_history_insert_own" on public.sw_lead_daily_history for insert to authenticated with check(auth.uid()=owner_id);
-- Prevent assigning a lead owned by another account to one's own history.
create or replace function public.sw_validate_lead_history_owner() returns trigger
language plpgsql set search_path = '' as $$
begin
 if not exists (select 1 from public.sw_lead_candidates c where c.id=new.lead_id and c.owner_id=new.owner_id) then
   raise exception 'lead owner does not match history owner';
 end if;
 return new;
end; $$;
drop trigger if exists sw_lead_history_owner_guard on public.sw_lead_daily_history;
create trigger sw_lead_history_owner_guard before insert or update on public.sw_lead_daily_history
for each row execute function public.sw_validate_lead_history_owner();
