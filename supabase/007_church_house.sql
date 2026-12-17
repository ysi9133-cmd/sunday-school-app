-- 교회·집 안·계절·출석 도장·말씀 퀴즈·하트·생일 (Supabase SQL Editor에 붙여 넣고 Run)
-- 006_town3d.sql 다음에 실행해요. 여러 번 Run 해도 괜찮아요.

-- ───────── 표 ─────────
-- 마을 주인별 설정: 계절, 집 안 가구 색·무늬
create table if not exists public.town_homes (
  owner_id uuid primary key,
  season text not null default 'winter' check (season in ('spring', 'summer', 'autumn', 'winter')),
  house jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.town_homes enable row level security;

-- 생년월일 (학생·선생님). 다른 사람에게는 "오늘 생일인지"만 알려줘요.
create table if not exists public.birthdays (
  owner_id uuid primary key,
  birth date not null check (birth >= date '1920-01-01'),
  updated_at timestamptz not null default now()
);
alter table public.birthdays enable row level security;

-- 출석 도장 (주일에 교회 강대상 앞에서)
create table if not exists public.attendance (
  student_id uuid not null references public.students(id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (student_id, day)
);
create index if not exists attendance_day_idx on public.attendance(day);
alter table public.attendance enable row level security;

-- 친구 마을 하트 (한 사람이 한 마을에 하나)
create table if not exists public.village_hearts (
  owner_id uuid not null,
  giver_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, giver_id)
);
create index if not exists village_hearts_giver_idx on public.village_hearts(giver_id);
alter table public.village_hearts enable row level security;

-- 이번 주 암송 말씀 (선생님이 등록, 가장 최근 것이 퀴즈로 나와요)
create table if not exists public.verse_quiz (
  id uuid primary key default gen_random_uuid(),
  ref text not null check (char_length(ref) between 1 and 40),
  verse text not null check (char_length(verse) between 4 and 300),
  teacher_name text not null default '',
  created_at timestamptz not null default now()
);
alter table public.verse_quiz enable row level security;
drop policy if exists "verse readable" on public.verse_quiz;
create policy "verse readable" on public.verse_quiz for select to anon, authenticated using (true);
grant select on public.verse_quiz to anon, authenticated;

create table if not exists public.quiz_done (
  owner_id uuid not null,
  quiz_id uuid not null references public.verse_quiz(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, quiz_id)
);
alter table public.quiz_done enable row level security;

-- 달란트 개수 (settings 표에서 바꿀 수 있어요)
insert into public.settings(key, value) values ('attend_talent', '3'), ('quiz_talent', '2') on conflict (key) do nothing;

-- 학생·선생님을 지우면 함께 정리
create or replace function public._owner_cleanup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from village_items where student_id = old.id;
  delete from avatars where owner_id = old.id;
  delete from avatar_owned where owner_id = old.id;
  delete from guestbook where owner_id = old.id;
  delete from town_homes where owner_id = old.id;
  delete from birthdays where owner_id = old.id;
  delete from village_hearts where owner_id = old.id or giver_id = old.id;
  delete from quiz_done where owner_id = old.id;
  return old;
end $$;

-- ───────── 도우미 ─────────
create or replace function public._kst_today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Seoul')::date $$;

create or replace function public._is_bday(p_owner uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from birthdays b where b.owner_id = p_owner
    and to_char(b.birth, 'MM-DD') = to_char(public._kst_today(), 'MM-DD'))
$$;
revoke all on function public._is_bday(uuid) from public, anon, authenticated;

create or replace function public._setting_int(p_key text, p_default int) returns int
language sql security definer set search_path = public stable as $$
  select coalesce((select case when value ~ '^-?[0-9]{1,3}$' then value::int end from settings where key = p_key), p_default)
$$;
revoke all on function public._setting_int(text, int) from public, anon, authenticated;

-- ───────── 마을 불러오기 (계절, 집, 하트, 생일 추가) ─────────
create or replace function public.town_village(p_owner uuid) returns json
language plpgsql security definer set search_path = public stable as $$
declare v_info json := public._owner_info(p_owner);
begin
  if v_info is null then raise exception '마을을 찾지 못했어요.'; end if;
  return json_build_object(
    'owner', v_info,
    'avatar', (select json_build_object('gender', gender, 'look', look) from avatars where owner_id = p_owner),
    'items', coalesce((select json_agg(json_build_object('id', id, 'item', item, 'x', x, 'y', y, 'rot', rot)) from village_items where student_id = p_owner and x is not null), '[]'::json),
    'guestbook', coalesce((select json_agg(g order by g.created_at desc) from (
      select id, writer_id, writer_kind, writer_name, body, created_at from guestbook where owner_id = p_owner order by created_at desc limit 60) g), '[]'::json),
    'season', coalesce((select season from town_homes where owner_id = p_owner), 'winter'),
    'house', coalesce((select house from town_homes where owner_id = p_owner), '{}'::jsonb),
    'hearts', (select count(*) from village_hearts where owner_id = p_owner),
    'bday', public._is_bday(p_owner));
end $$;

-- 내 정보 (+ 생일, 출석, 말씀 퀴즈, 내가 준 하트, 오늘 생일인 친구)
create or replace function public.town_me(p_token uuid) returns json
language plpgsql security definer set search_path = public stable as $$
declare p record; v_quiz verse_quiz; v_today date := public._kst_today();
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  select * into v_quiz from verse_quiz order by created_at desc limit 1;
  return json_build_object(
    'owner', public._owner_info(p.pid),
    'balance', case when p.kind = 'teacher' then null else public.village_balance(p.pid) end,
    'avatar', (select json_build_object('gender', gender, 'look', look) from avatars where owner_id = p.pid),
    'owned', coalesce((select json_agg(item) from avatar_owned where owner_id = p.pid), '[]'::json),
    'items', coalesce((select json_agg(json_build_object('id', id, 'item', item, 'x', x, 'y', y, 'rot', rot)) from village_items where student_id = p.pid), '[]'::json),
    'birth', (select birth from birthdays where owner_id = p.pid),
    'today', v_today,
    'is_sunday', extract(dow from v_today) = 0,
    'attended_today', exists (select 1 from attendance where student_id = p.pid and day = v_today),
    'attend_count', (select count(*) from attendance where student_id = p.pid),
    'attend_talent', public._setting_int('attend_talent', 3),
    'quiz', case when v_quiz.id is null then null else json_build_object('id', v_quiz.id, 'ref', v_quiz.ref, 'verse', v_quiz.verse) end,
    'quiz_done', v_quiz.id is not null and exists (select 1 from quiz_done where owner_id = p.pid and quiz_id = v_quiz.id),
    'quiz_talent', public._setting_int('quiz_talent', 2),
    'hearted', coalesce((select json_agg(owner_id) from village_hearts where giver_id = p.pid), '[]'::json),
    'bdays', coalesce((select json_agg(json_build_object('id', s.id, 'name', s.name, 'cls', s.cls)) from students s
      join birthdays b on b.owner_id = s.id where to_char(b.birth, 'MM-DD') = to_char(v_today, 'MM-DD')), '[]'::json));
end $$;

-- ───────── 계절 / 집 꾸미기 / 생일 ─────────
create or replace function public.town_set_season(p_token uuid, p_season text) returns void
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if p_season not in ('spring', 'summer', 'autumn', 'winter') then raise exception '계절을 다시 골라 주세요.'; end if;
  insert into town_homes(owner_id, season) values (p.pid, p_season)
  on conflict (owner_id) do update set season = excluded.season, updated_at = now();
end $$;

-- 가구: bed / desk / rug, 각각 c = 색(0~8), p = 무늬(0~6). 무료.
create or replace function public.town_house_save(p_token uuid, p_house jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare p record; k text; v_c int; v_p int; v_out jsonb := '{}'::jsonb;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  foreach k in array array['bed', 'desk', 'rug'] loop
    if p_house ? k and jsonb_typeof(p_house -> k) = 'object' then
      v_c := case when (p_house -> k ->> 'c') ~ '^[0-8]$' then (p_house -> k ->> 'c')::int else 0 end;
      v_p := case when (p_house -> k ->> 'p') ~ '^[0-6]$' then (p_house -> k ->> 'p')::int else 0 end;
      v_out := v_out || jsonb_build_object(k, jsonb_build_object('c', v_c, 'p', v_p));
    end if;
  end loop;
  insert into town_homes(owner_id, house) values (p.pid, v_out)
  on conflict (owner_id) do update set house = excluded.house, updated_at = now();
end $$;

create or replace function public.town_set_birth(p_token uuid, p_birth date) returns void
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if p_birth is null or p_birth < date '1920-01-01' or p_birth > public._kst_today() then raise exception '생년월일을 다시 확인해 주세요.'; end if;
  insert into birthdays(owner_id, birth) values (p.pid, p_birth)
  on conflict (owner_id) do update set birth = excluded.birth, updated_at = now();
end $$;

-- ───────── 출석 도장 ─────────
create or replace function public.town_attend(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare p record; v_today date := public._kst_today(); v_amt int := public._setting_int('attend_talent', 3);
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if p.kind = 'teacher' then return json_build_object('teacher', true); end if;
  if extract(dow from v_today) <> 0 then return json_build_object('not_sunday', true); end if;
  insert into attendance(student_id, day) values (p.pid, v_today) on conflict do nothing;
  if not found then return json_build_object('already', true, 'count', (select count(*) from attendance where student_id = p.pid)); end if;
  if v_amt <> 0 then
    insert into talent_logs(student_id, amount, reason, teacher_name) values (p.pid, v_amt, '출석 도장', '교회');
  end if;
  return json_build_object('ok', true, 'talent', v_amt, 'count', (select count(*) from attendance where student_id = p.pid));
end $$;

-- 선생님: 날짜별 출석 (p_day 비우면 가장 최근 주일)
create or replace function public.teacher_attendance(p_token uuid, p_day date) returns json
language plpgsql security definer set search_path = public stable as $$
declare v_day date := coalesce(p_day, public._kst_today() - extract(dow from public._kst_today())::int);
begin
  if public._teacher_of(p_token) is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  return json_build_object(
    'day', v_day,
    'ids', coalesce((select json_agg(student_id) from attendance where day = v_day), '[]'::json),
    'days', coalesce((select json_agg(json_build_object('day', day, 'n', n) order by day desc) from (
      select day, count(*) n from attendance group by day order by day desc limit 12) d), '[]'::json));
end $$;

-- ───────── 하트 ─────────
create or replace function public.town_heart(p_token uuid, p_owner uuid) returns json
language plpgsql security definer set search_path = public as $$
declare p record; v_on boolean;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if p.pid = p_owner then raise exception '내 마을에는 하트를 줄 수 없어요.'; end if;
  if public._owner_info(p_owner) is null then raise exception '마을을 찾지 못했어요.'; end if;
  delete from village_hearts where owner_id = p_owner and giver_id = p.pid;
  if found then v_on := false;
  else insert into village_hearts(owner_id, giver_id) values (p_owner, p.pid); v_on := true;
  end if;
  return json_build_object('on', v_on, 'hearts', (select count(*) from village_hearts where owner_id = p_owner));
end $$;

-- 선생님: 하트 많은 마을
create or replace function public.town_heart_top(p_token uuid) returns json
language plpgsql security definer set search_path = public stable as $$
begin
  if public._teacher_of(p_token) is null then raise exception '선생님만 볼 수 있어요.'; end if;
  return coalesce((select json_agg(json_build_object('id', h.owner_id, 'n', h.n, 'owner', public._owner_info(h.owner_id)) order by h.n desc) from (
    select owner_id, count(*) n from village_hearts group by owner_id order by count(*) desc limit 30) h
    where public._owner_info(h.owner_id) is not null), '[]'::json);
end $$;

-- ───────── 말씀 퀴즈 ─────────
create or replace function public.quiz_set(p_token uuid, p_ref text, p_verse text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_t uuid := public._teacher_of(p_token); v_id uuid;
  v_ref text := btrim(regexp_replace(coalesce(p_ref, ''), '\s+', ' ', 'g'));
  v_verse text := btrim(regexp_replace(coalesce(p_verse, ''), '\s+', ' ', 'g'));
begin
  if v_t is null then raise exception '선생님만 말씀을 등록할 수 있어요.'; end if;
  if v_ref = '' then raise exception '말씀 장절을 적어 주세요. (예: 요한복음 3:16)'; end if;
  if char_length(v_verse) < 4 or array_length(regexp_split_to_array(v_verse, ' '), 1) < 3 then raise exception '말씀을 세 낱말 이상 적어 주세요.'; end if;
  insert into verse_quiz(ref, verse, teacher_name)
    select left(v_ref, 40), left(v_verse, 300), t.name || ' ' || t.title from teachers t where t.id = v_t returning id into v_id;
  return v_id;
end $$;

create or replace function public.quiz_solve(p_token uuid, p_quiz uuid) returns json
language plpgsql security definer set search_path = public as $$
declare p record; v_amt int := public._setting_int('quiz_talent', 2);
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if not exists (select 1 from verse_quiz where id = p_quiz) then raise exception '말씀 퀴즈를 찾지 못했어요.'; end if;
  insert into quiz_done(owner_id, quiz_id) values (p.pid, p_quiz) on conflict do nothing;
  if not found then return json_build_object('already', true); end if;
  if p.kind = 'student' and v_amt <> 0 then
    insert into talent_logs(student_id, amount, reason, teacher_name) values (p.pid, v_amt, '말씀 퀴즈', '교회');
    return json_build_object('ok', true, 'talent', v_amt);
  end if;
  return json_build_object('ok', true, 'talent', 0);
end $$;

grant execute on function public.town_village(uuid), public.town_me(uuid), public.town_set_season(uuid,text),
  public.town_house_save(uuid,jsonb), public.town_set_birth(uuid,date), public.town_attend(uuid),
  public.teacher_attendance(uuid,date), public.town_heart(uuid,uuid), public.town_heart_top(uuid),
  public.quiz_set(uuid,text,text), public.quiz_solve(uuid,uuid) to anon, authenticated;
