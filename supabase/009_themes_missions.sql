-- 009: 테마 꾸미기·옷·펫, 주간 미션, 계절 이벤트(성탄 트리·부활절 달걀), 새친구 관리, 첫 화면 공지, 선생님 권한(담임·부장), 달란트 표 입력
-- 여러 번 실행해도 괜찮아요 (if not exists / on conflict / create or replace).

-- ───────── 1) 꾸미기 상점: 옷(body)·펫(pet) 자리 + 테마 모자 ─────────
alter table public.avatar_shop drop constraint if exists avatar_shop_slot_check;
alter table public.avatar_shop add constraint avatar_shop_slot_check check (slot in ('wool', 'hat', 'neck', 'eyes', 'back', 'body', 'pet'));
insert into public.avatar_shop(item, slot, price) values
  ('body_camo', 'body', 8), ('body_space', 'body', 10), ('body_soccer', 'body', 7), ('body_dino', 'body', 9), ('body_diver', 'body', 7), ('body_raincoat', 'body', 5),
  ('hat_army', 'hat', 6), ('hat_space', 'hat', 9), ('hat_cap', 'hat', 4), ('hat_dino', 'hat', 7), ('hat_captain', 'hat', 6),
  ('pet_puppy', 'pet', 15), ('pet_chick', 'pet', 10), ('pet_kitty', 'pet', 15), ('pet_bunny', 'pet', 12), ('pet_dino', 'pet', 18), ('pet_turtle', 'pet', 12)
on conflict (item) do update set slot = excluded.slot, price = excluded.price;

create or replace function public.avatar_save(p_token uuid, p_gender text, p_look jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare p record; k text; v text; v_look jsonb := '{}'::jsonb;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if p_gender is not null and p_gender not in ('boy', 'girl') then raise exception '가방 색을 다시 골라 주세요.'; end if;
  for k, v in select key, value from jsonb_each_text(coalesce(p_look, '{}'::jsonb)) loop
    if k not in ('wool', 'hat', 'neck', 'eyes', 'back', 'body', 'pet') then continue; end if;
    if v is null or v = '' then continue; end if;
    if not exists (select 1 from avatar_owned o join avatar_shop s on s.item = o.item where o.owner_id = p.pid and o.item = v and s.slot = k) then
      raise exception '아직 사지 않은 꾸미기예요.';
    end if;
    v_look := v_look || jsonb_build_object(k, v);
  end loop;
  insert into avatars(owner_id, kind, gender, look, updated_at) values (p.pid, p.kind, p_gender, v_look, now())
  on conflict (owner_id) do update set gender = excluded.gender, look = excluded.look, updated_at = now();
end $$;

-- ───────── 2) 테마 마을 물건 (밀리터리·우주·공룡·스포츠·바다 탐험) ─────────
insert into public.village_shop(item, price) values
  ('army_tent', 5), ('sandbags', 2), ('toy_tank', 7), ('army_flag', 3), ('watchtower', 8), ('jeep', 6),
  ('rocket', 8), ('ufo', 7), ('planet_lamp', 4), ('sat_dish', 4), ('moon_rocks', 2), ('astro_flag', 3),
  ('trex', 9), ('longneck', 9), ('dino_nest', 3), ('volcano', 6), ('fossil', 4), ('fern', 2),
  ('soccer_goal', 5), ('hoop', 5), ('trophy', 6), ('balls', 2), ('podium', 4), ('skate_ramp', 5),
  ('lighthouse', 9), ('boat', 6), ('treasure', 5), ('anchor', 3), ('submarine', 8), ('beach_set', 4)
on conflict (item) do update set price = excluded.price;

-- ───────── 3) 선생님 권한: 부장(전체) / 담임(맡은 반만) ─────────
alter table public.teachers add column if not exists role text not null default 'head';
alter table public.teachers drop constraint if exists teachers_role_check;
alter table public.teachers add constraint teachers_role_check check (role in ('head', 'homeroom'));
alter table public.teachers add column if not exists classes text[] not null default '{}';

-- 이 선생님이 이 학생을 맡을 수 있나요? (부장·관리자 = 모두, 담임 = 맡은 반)
create or replace function public._may_manage(p_t uuid, p_student uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from teachers t where t.id = p_t and (t.is_admin or t.role = 'head'
    or exists (select 1 from students s where s.id = p_student and s.cls = any(t.classes))))
$$;
create or replace function public._may_cls(p_t uuid, p_cls text) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from teachers t where t.id = p_t and (t.is_admin or t.role = 'head' or coalesce(p_cls, '') = any(t.classes)))
$$;
revoke all on function public._may_manage(uuid, uuid), public._may_cls(uuid, text) from public, anon, authenticated;

create or replace function public.teacher_me(p_token uuid) returns json
language sql security definer set search_path = public, extensions stable as $$
  select json_build_object('name', t.name, 'is_admin', t.is_admin, 'title', t.title, 'role', t.role, 'classes', t.classes)
  from teachers t where t.id = public._teacher_of(p_token)
$$;

create or replace function public.admin_overview(p_token uuid) returns json
language plpgsql security definer set search_path = public, extensions stable as $$
begin
  if public._admin_of(p_token) is null then raise exception '관리자만 볼 수 있어요.'; end if;
  return json_build_object(
    'teacher_code', (select value from settings where key = 'teacher_code'),
    'teachers', coalesce((select json_agg(json_build_object('id', id, 'name', name, 'is_admin', is_admin, 'title', title, 'role', role, 'classes', classes, 'created_at', created_at) order by name) from teachers), '[]'::json));
end $$;

create or replace function public.admin_set_role(p_token uuid, p_id uuid, p_role text, p_classes text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public._admin_of(p_token) is null then raise exception '관리자만 바꿀 수 있어요.'; end if;
  if p_role not in ('head', 'homeroom') then raise exception '역할을 다시 골라 주세요.'; end if;
  update teachers set role = p_role,
    classes = coalesce((select array_agg(distinct left(btrim(c), 20)) from unnest(coalesce(p_classes, '{}')) c where btrim(c) <> ''), '{}')
  where id = p_id;
end $$;

-- ───────── 4) 새친구 관리: 데려온 친구 · 정착 여부 ─────────
alter table public.students add column if not exists brought_by text not null default '' check (char_length(brought_by) <= 20);
alter table public.students add column if not exists settled boolean not null default false;

create or replace function public.teacher_students(p_token uuid) returns json
language plpgsql security definer set search_path = public, extensions stable as $$
declare v_t uuid := public._teacher_of(p_token);
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  return coalesce((select json_agg(json_build_object('id', id, 'name', name, 'cls', cls, 'grade', grade, 'is_new', is_new,
    'has_pw', pw_hash is not null, 'created_at', created_at, 'brought_by', brought_by, 'settled', settled))
    from students where public._may_cls(v_t, cls)), '[]'::json);
end $$;

create or replace function public.teacher_newfriend_set(p_token uuid, p_id uuid, p_brought text, p_settled boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_t uuid := public._teacher_of(p_token);
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if not public._may_manage(v_t, p_id) then raise exception '맡은 반 학생만 바꿀 수 있어요.'; end if;
  update students set brought_by = left(btrim(coalesce(p_brought, brought_by)), 20), settled = coalesce(p_settled, settled),
    is_new = case when coalesce(p_settled, settled) then false else is_new end
  where id = p_id;
end $$;

-- 맡은 반만 (담임)
create or replace function public.student_save(p_token uuid, p_id uuid, p_name text, p_cls text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare v_t uuid := public._teacher_of(p_token); v_id uuid; v_name text := btrim(regexp_replace(coalesce(p_name,''), '\s+', ' ', 'g')); v_cls text := btrim(regexp_replace(coalesce(p_cls,''), '\s+', ' ', 'g'));
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if v_name = '' then raise exception '학생 이름을 적어 주세요.'; end if;
  if not public._may_cls(v_t, v_cls) or (p_id is not null and not public._may_manage(v_t, p_id)) then raise exception '맡은 반 학생만 바꿀 수 있어요.'; end if;
  if exists (select 1 from students where name = v_name and cls = v_cls and id is distinct from p_id) then raise exception '같은 반에 같은 이름이 이미 있어요.'; end if;
  if p_id is null then
    insert into students(name, cls) values (v_name, v_cls) returning id into v_id;
  else
    update students set name = v_name, cls = v_cls where id = p_id returning id into v_id;
  end if;
  return v_id;
end $$;

create or replace function public.student_delete(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_t uuid := public._teacher_of(p_token);
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if not public._may_manage(v_t, p_id) then raise exception '맡은 반 학생만 바꿀 수 있어요.'; end if;
  delete from students where id = p_id;
end $$;

create or replace function public.student_reset_pw(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_t uuid := public._teacher_of(p_token);
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if not public._may_manage(v_t, p_id) then raise exception '맡은 반 학생만 바꿀 수 있어요.'; end if;
  update students set pw_hash = null, pw_fails = 0, locked_until = null where id = p_id;
  delete from student_sessions where student_id = p_id;
end $$;

create or replace function public.student_set_new(p_token uuid, p_id uuid, p_new boolean) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_t uuid := public._teacher_of(p_token);
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if not public._may_manage(v_t, p_id) then raise exception '맡은 반 학생만 바꿀 수 있어요.'; end if;
  update students set is_new = coalesce(p_new, false) where id = p_id;
end $$;

create or replace function public.teacher_set_grade(p_token uuid, p_id uuid, p_grade text) returns void
language plpgsql security definer set search_path = public as $$
declare v_t uuid := public._teacher_of(p_token);
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if not public._may_manage(v_t, p_id) then raise exception '맡은 반 학생만 바꿀 수 있어요.'; end if;
  if p_grade is not null and p_grade <> '' and not public._grade_ok(p_grade) then raise exception '학년을 다시 골라 주세요.'; end if;
  update students set grade = nullif(p_grade, '') where id = p_id;
end $$;

create or replace function public.talent_add(p_token uuid, p_student_ids uuid[], p_amount int, p_reason text) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare v_t uuid := public._teacher_of(p_token); v_name text; v_n int;
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) > 100 then raise exception '달란트 수를 확인해 주세요.'; end if;
  select name into v_name from teachers where id = v_t;
  insert into talent_logs(student_id, amount, reason, teacher_name)
    select s.id, p_amount, left(btrim(coalesce(p_reason, '')), 30), v_name from students s where s.id = any(p_student_ids) and public._may_manage(v_t, s.id);
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- 달란트 표: 학생마다 다른 개수를 한 번에 [{id, amount, reason}]
create or replace function public.talent_add_many(p_token uuid, p_rows jsonb) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare v_t uuid := public._teacher_of(p_token); v_name text; v_n int := 0; r jsonb; v_amt int; v_id uuid;
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 200 then raise exception '저장할 내용을 확인해 주세요.'; end if;
  select name into v_name from teachers where id = v_t;
  for r in select * from jsonb_array_elements(p_rows) loop
    begin v_id := (r ->> 'id')::uuid; v_amt := (r ->> 'amount')::int; exception when others then continue; end;
    if v_amt is null or v_amt = 0 or abs(v_amt) > 100 then continue; end if;
    if not exists (select 1 from students where id = v_id) or not public._may_manage(v_t, v_id) then continue; end if;
    insert into talent_logs(student_id, amount, reason, teacher_name) values (v_id, v_amt, left(btrim(coalesce(r ->> 'reason', '')), 30), v_name);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

create or replace function public.sticker_give(p_token uuid, p_ids uuid[], p_kind text, p_note text) returns int
language plpgsql security definer set search_path = public as $$
declare v_t uuid := public._teacher_of(p_token); v_n int;
begin
  if v_t is null then raise exception '선생님만 스티커를 줄 수 있어요.'; end if;
  if p_kind not in ('star', 'heart', 'pray', 'bible', 'smile', 'crown') then raise exception '스티커를 다시 골라 주세요.'; end if;
  insert into stickers(owner_id, kind, note, teacher_name)
    select s.id, p_kind, left(btrim(coalesce(p_note, '')), 30), public._display_name(v_t) from students s where s.id = any(p_ids) and public._may_manage(v_t, s.id);
  get diagnostics v_n = row_count;
  return v_n;
end $$;

create or replace function public.teacher_attendance(p_token uuid, p_day date) returns json
language plpgsql security definer set search_path = public stable as $$
declare v_day date := coalesce(p_day, public._kst_today()); v_t uuid := public._teacher_of(p_token);
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  return json_build_object(
    'day', v_day,
    'ids', coalesce((select json_agg(a.student_id) from attendance a join students s on s.id = a.student_id where a.day = v_day and public._may_cls(v_t, s.cls)), '[]'::json),
    'days', coalesce((select json_agg(json_build_object('day', day, 'n', n) order by day desc) from (
      select a.day, count(*) n from attendance a join students s on s.id = a.student_id where public._may_cls(v_t, s.cls) group by a.day order by a.day desc limit 14) d), '[]'::json));
end $$;

-- ───────── 5) 첫 화면 공지 (게시판 글에 "공지" 표시) ─────────
alter table public.board_posts add column if not exists pinned boolean not null default false;
create or replace function public.board_pin(p_token uuid, p_id uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public._teacher_of(p_token) is null then raise exception '선생님만 공지를 정할 수 있어요.'; end if;
  if coalesce(p_on, false) then update board_posts set pinned = false where pinned and id <> p_id; end if;
  update board_posts set pinned = coalesce(p_on, false) where id = p_id;
end $$;
create or replace function public.notice_now() returns json
language sql security definer set search_path = public stable as $$
  select json_build_object('id', id, 'title', title, 'body', body, 'author', author, 'created_at', created_at)
  from board_posts where pinned and created_at > now() - interval '60 days' order by created_at desc limit 1
$$;

-- ───────── 6) 주간 미션 (월요일 시작, 한국 시간) ─────────
create table if not exists public.town_visits (
  visitor_id uuid not null,
  owner_id uuid not null,
  day date not null,
  primary key (visitor_id, owner_id, day)
);
alter table public.town_visits enable row level security;
create table if not exists public.mission_claims (
  owner_id uuid not null,
  week date not null,
  mission text not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, week, mission)
);
alter table public.mission_claims enable row level security;

create or replace function public.town_visit(p_token uuid, p_owner uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select * into p from public._player(p_token);
  if p.pid is null or p_owner is null or p_owner = p.pid then return; end if;
  if not exists (select 1 from students where id = p_owner) and not exists (select 1 from teachers where id = p_owner) then return; end if;
  insert into town_visits(visitor_id, owner_id, day) values (p.pid, p_owner, public._kst_today()) on conflict do nothing;
end $$;

create or replace function public._week_start() returns date
language sql stable as $$ select public._kst_today() - ((extract(isodow from public._kst_today())::int) - 1) $$;

-- 미션 목록과 이번 주 진행도
create or replace function public._missions(p_pid uuid) returns table(mission text, title text, goal int, cur int, reward int)
language sql security definer set search_path = public stable as $$
  with w as (select public._week_start() ws, (public._week_start()::timestamp at time zone 'Asia/Seoul') wts)
  select 'visit3', '친구 마을 3곳 놀러 가기', 3, (select count(distinct owner_id)::int from town_visits, w where visitor_id = p_pid and day >= w.ws), 2
  union all select 'attend3', '이번 주 출석 도장 3번 찍기', 3, (select count(*)::int from attendance, w where student_id = p_pid and day >= w.ws), 2
  union all select 'prayer1', '기도 나무에 기도 1개 쓰기', 1, (select count(*)::int from prayers, w where writer_id = p_pid and created_at >= w.wts), 1
  union all select 'guest2', '친구 방명록 2개 쓰기', 2, (select count(*)::int from guestbook, w where writer_id = p_pid and owner_id <> p_pid and created_at >= w.wts), 1
  union all select 'heart3', '친구 마을에 하트 3개 주기', 3, (select count(*)::int from village_hearts, w where giver_id = p_pid and created_at >= w.wts), 1
$$;
revoke all on function public._missions(uuid) from public, anon, authenticated;

create or replace function public.mission_state(p_token uuid) returns json
language plpgsql security definer set search_path = public stable as $$
declare p record;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  return json_build_object('week', public._week_start(), 'teacher', p.kind = 'teacher', 'list', coalesce((select json_agg(json_build_object(
    'key', m.mission, 'title', m.title, 'goal', m.goal, 'now', least(m.cur, m.goal), 'reward', m.reward,
    'claimed', exists (select 1 from mission_claims c where c.owner_id = p.pid and c.week = public._week_start() and c.mission = m.mission)))
    from public._missions(p.pid) m), '[]'::json));
end $$;

create or replace function public.mission_claim(p_token uuid, p_key text) returns int
language plpgsql security definer set search_path = public as $$
declare p record; m record;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  select * into m from public._missions(p.pid) x where x.mission = p_key;
  if m.mission is null then raise exception '없는 미션이에요.'; end if;
  if m.cur < m.goal then raise exception '아직 미션을 다 못 했어요.'; end if;
  insert into mission_claims(owner_id, week, mission) values (p.pid, public._week_start(), p_key) on conflict do nothing;
  if not found then raise exception '이번 주에 이미 받았어요.'; end if;
  if p.kind = 'student' then
    insert into talent_logs(student_id, amount, reason, teacher_name) values (p.pid, m.reward, left('주간 미션: ' || m.title, 30), '마을');
  end if;
  return m.reward;
end $$;

-- ───────── 7) 계절 이벤트: 성탄 트리 꾸미기 · 부활절 달걀 찾기 ─────────
create table if not exists public.ornaments (
  id uuid primary key default gen_random_uuid(),
  season text not null check (season ~ '^[a-z0-9]{1,16}$'),
  owner_id uuid not null,
  owner_name text not null,
  kind text not null check (kind in ('ball_red', 'ball_blue', 'ball_gold', 'star', 'heart', 'bell', 'candy', 'angel')),
  a real not null check (a between -7 and 7),
  h real not null check (h between 0 and 1),
  created_at timestamptz not null default now()
);
create index if not exists ornaments_season_idx on public.ornaments(season);
alter table public.ornaments enable row level security;

create or replace function public.ornament_list(p_season text) returns json
language sql security definer set search_path = public stable as $$
  select coalesce(json_agg(json_build_object('id', id, 'owner', owner_id, 'name', owner_name, 'kind', kind, 'a', a, 'h', h) order by created_at), '[]'::json)
  from (select * from ornaments where season = p_season order by created_at desc limit 240) o
$$;
create or replace function public.ornament_add(p_token uuid, p_season text, p_kind text, p_a real, p_h real) returns uuid
language plpgsql security definer set search_path = public as $$
declare p record; v_id uuid;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if (select count(*) from ornaments where season = p_season and owner_id = p.pid) >= 3 then raise exception '장식은 한 사람에 3개까지 달 수 있어요.'; end if;
  insert into ornaments(season, owner_id, owner_name, kind, a, h) values (p_season, p.pid, public._display_name(p.pid), p_kind, p_a, p_h) returning id into v_id;
  return v_id;
end $$;
create or replace function public.ornament_delete(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  delete from ornaments where id = p_id and (owner_id = p.pid or p.kind = 'teacher');
end $$;

-- 부활절 달걀: 하루에 5개, 다 찾으면 달란트 1개 (하루 한 번)
create table if not exists public.egg_finds (
  owner_id uuid not null,
  day date not null,
  n smallint not null check (n between 0 and 4),
  primary key (owner_id, day, n)
);
alter table public.egg_finds enable row level security;
create or replace function public.egg_state(p_token uuid) returns json
language plpgsql security definer set search_path = public stable as $$
declare p record;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  return json_build_object('day', public._kst_today(), 'found', coalesce((select json_agg(n) from egg_finds where owner_id = p.pid and day = public._kst_today()), '[]'::json));
end $$;
create or replace function public.egg_find(p_token uuid, p_n int) returns json
language plpgsql security definer set search_path = public as $$
declare p record; v_cnt int; v_reward int := 0;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if p_n is null or p_n < 0 or p_n > 4 then raise exception '달걀을 다시 찾아 주세요.'; end if;
  insert into egg_finds(owner_id, day, n) values (p.pid, public._kst_today(), p_n) on conflict do nothing;
  if not found then return json_build_object('found', (select count(*) from egg_finds where owner_id = p.pid and day = public._kst_today()), 'reward', 0); end if;
  select count(*) into v_cnt from egg_finds where owner_id = p.pid and day = public._kst_today();
  if v_cnt = 5 and p.kind = 'student' then
    insert into talent_logs(student_id, amount, reason, teacher_name) values (p.pid, 1, '부활절 달걀 찾기', '마을');
    v_reward := 1;
  end if;
  return json_build_object('found', v_cnt, 'reward', v_reward);
end $$;

grant execute on function public.admin_set_role(uuid,uuid,text,text[]), public.teacher_newfriend_set(uuid,uuid,text,boolean),
  public.talent_add_many(uuid,jsonb), public.board_pin(uuid,uuid,boolean), public.notice_now(),
  public.town_visit(uuid,uuid), public.mission_state(uuid), public.mission_claim(uuid,text),
  public.ornament_list(text), public.ornament_add(uuid,text,text,real,real), public.ornament_delete(uuid,uuid),
  public.egg_state(uuid), public.egg_find(uuid,int) to anon, authenticated;
grant execute on function public.avatar_save(uuid,text,jsonb), public.teacher_me(uuid), public.admin_overview(uuid), public.teacher_students(uuid),
  public.student_save(uuid,uuid,text,text), public.student_delete(uuid,uuid), public.student_reset_pw(uuid,uuid), public.student_set_new(uuid,uuid,boolean),
  public.teacher_set_grade(uuid,uuid,text), public.talent_add(uuid,uuid[],int,text), public.sticker_give(uuid,uuid[],text,text), public.teacher_attendance(uuid,date) to anon, authenticated;
