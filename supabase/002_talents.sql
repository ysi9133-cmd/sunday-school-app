-- 달란트 기록 (Supabase SQL Editor에 붙여 넣고 Run)
create table if not exists public.talent_logs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  amount int not null check (amount between -100 and 100 and amount <> 0),
  reason text not null default '' check (char_length(reason) <= 30),
  teacher_name text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists talent_logs_student_idx on public.talent_logs(student_id);
alter table public.talent_logs enable row level security;
drop policy if exists "talents readable" on public.talent_logs;
create policy "talents readable" on public.talent_logs for select to anon, authenticated using (true);
grant select on public.talent_logs to anon, authenticated;

create or replace function public.talent_add(p_token uuid, p_student_ids uuid[], p_amount int, p_reason text) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare v_t uuid := public._teacher_of(p_token); v_name text; v_n int;
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) > 100 then raise exception '달란트 수를 확인해 주세요.'; end if;
  select name into v_name from teachers where id = v_t;
  insert into talent_logs(student_id, amount, reason, teacher_name)
    select s.id, p_amount, left(btrim(coalesce(p_reason, '')), 30), v_name from students s where s.id = any(p_student_ids);
  get diagnostics v_n = row_count;
  return v_n;
end $$;

create or replace function public.talent_delete(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if public._teacher_of(p_token) is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  delete from talent_logs where id = p_id;
end $$;

grant execute on function public.talent_add(uuid,uuid[],int,text), public.talent_delete(uuid,uuid) to anon, authenticated;
