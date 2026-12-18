-- 010: 주일 출석부(선생님이 현장에서 체크) + 생일 보기
-- 마을 출석 도장(attendance, 매일)은 그대로 두고, 주일 출석은 따로 저장해요.

-- ───────── 1) 주일 출석 (선생님 체크) ─────────
create table if not exists public.sunday_attendance (
  student_id uuid not null references public.students(id) on delete cascade,
  day date not null,
  teacher_name text not null default '',
  talent_log uuid,                       -- 함께 준 달란트 기록 (체크를 풀면 같이 지워요)
  created_at timestamptz not null default now(),
  primary key (student_id, day)
);
create index if not exists sunday_attendance_day_idx on public.sunday_attendance(day);
alter table public.sunday_attendance enable row level security;

insert into public.settings(key, value) values ('sunday_talent', '2') on conflict (key) do nothing;

-- 체크하기/풀기. 체크하면 달란트를 주고, 풀면 그 달란트를 거둬요.
create or replace function public.sunday_check(p_token uuid, p_student uuid, p_day date, p_on boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_t uuid := public._teacher_of(p_token); v_name text; v_amt int := public._setting_int('sunday_talent', 2); v_log uuid; v_old uuid;
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if p_day is null or p_day > public._kst_today() + 1 or p_day < date '2024-01-01' then raise exception '날짜를 확인해 주세요.'; end if;
  if not public._may_manage(v_t, p_student) then raise exception '이 아이는 맡은 반이 아니에요.'; end if;
  select name || ' ' || title into v_name from teachers where id = v_t;
  if p_on then
    if exists (select 1 from sunday_attendance where student_id = p_student and day = p_day) then
      return json_build_object('on', true, 'talent', 0);
    end if;
    if v_amt > 0 then
      insert into talent_logs(student_id, amount, reason, teacher_name)
        values (p_student, least(v_amt, 100), '주일 출석 ' || to_char(p_day, 'FMMM/FMDD'), coalesce(v_name, ''))
        returning id into v_log;
    end if;
    insert into sunday_attendance(student_id, day, teacher_name, talent_log) values (p_student, p_day, coalesce(v_name, ''), v_log);
    return json_build_object('on', true, 'talent', greatest(v_amt, 0));
  else
    delete from sunday_attendance where student_id = p_student and day = p_day returning talent_log into v_old;
    if v_old is not null then delete from talent_logs where id = v_old; end if;
    return json_build_object('on', false, 'talent', case when v_old is null then 0 else -v_amt end);
  end if;
end $$;

-- 기간 안의 주일 출석 (맡은 반만)
create or replace function public.sunday_range(p_token uuid, p_from date, p_to date) returns json
language plpgsql security definer set search_path = public stable as $$
declare v_t uuid := public._teacher_of(p_token);
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then raise exception '기간을 확인해 주세요.'; end if;
  return coalesce((select json_agg(json_build_object('id', a.student_id, 'day', a.day, 'by', a.teacher_name) order by a.day)
    from sunday_attendance a join students s on s.id = a.student_id
    where a.day between p_from and p_to and public._may_cls(v_t, s.cls)), '[]'::json);
end $$;

-- ───────── 2) 생일 (선생님이 보기·대신 넣기) ─────────
create or replace function public.teacher_birthdays(p_token uuid) returns json
language plpgsql security definer set search_path = public stable as $$
declare v_t uuid := public._teacher_of(p_token);
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  return coalesce((select json_agg(json_build_object('id', b.owner_id, 'birth', b.birth))
    from birthdays b join students s on s.id = b.owner_id where public._may_cls(v_t, s.cls)), '[]'::json);
end $$;

create or replace function public.teacher_set_birth(p_token uuid, p_student uuid, p_birth date) returns void
language plpgsql security definer set search_path = public as $$
declare v_t uuid := public._teacher_of(p_token);
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if not public._may_manage(v_t, p_student) or not exists (select 1 from students where id = p_student) then raise exception '이 아이는 맡은 반이 아니에요.'; end if;
  if p_birth is null then delete from birthdays where owner_id = p_student; return; end if;
  if p_birth < date '1990-01-01' or p_birth > public._kst_today() then raise exception '생년월일을 다시 확인해 주세요.'; end if;
  insert into birthdays(owner_id, birth) values (p_student, p_birth)
  on conflict (owner_id) do update set birth = excluded.birth, updated_at = now();
end $$;

revoke all on function public.sunday_check(uuid,uuid,date,boolean), public.sunday_range(uuid,date,date),
  public.teacher_birthdays(uuid), public.teacher_set_birth(uuid,uuid,date) from public;
grant execute on function public.sunday_check(uuid,uuid,date,boolean), public.sunday_range(uuid,date,date),
  public.teacher_birthdays(uuid), public.teacher_set_birth(uuid,uuid,date) to anon, authenticated;
