-- 3D 양 마을 (Supabase SQL Editor에 붙여 넣고 Run)
-- 1) 학생 비밀번호 가입/로그인  2) 양 캐릭터와 꾸미기 상점  3) 3D 마을 물건(선생님도)
-- 4) 마을 게시판(선생님만 쓰기)  5) 마을 방명록(누구나 쓰기)
-- 여러 번 Run 해도 괜찮아요.

-- ───────── 1) 학생 계정 ─────────
alter table public.students add column if not exists pw_hash text;
alter table public.students add column if not exists is_new boolean not null default false;
alter table public.students add column if not exists pw_fails int not null default 0;
alter table public.students add column if not exists locked_until timestamptz;

-- 학생 표는 이름과 반만 누구나 볼 수 있게 (비밀번호 칸은 숨김)
revoke select on public.students from anon, authenticated;
grant select (id, name, cls) on public.students to anon, authenticated;

create table if not exists public.student_sessions (
  token uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.student_sessions enable row level security;

create or replace function public._student_of(p_token uuid) returns uuid
language sql security definer set search_path = public, extensions stable as $$
  select student_id from student_sessions where token = p_token and created_at > now() - interval '365 days'
$$;
revoke all on function public._student_of(uuid) from public, anon, authenticated;

-- 학생이든 선생님이든 토큰 주인
create or replace function public._player(p_token uuid, out pid uuid, out kind text, out pname text)
language plpgsql security definer set search_path = public, extensions stable as $$
begin
  select s.id, 'student', s.name into pid, kind, pname from students s where s.id = public._student_of(p_token);
  if pid is null then
    select t.id, 'teacher', t.name into pid, kind, pname from teachers t where t.id = public._teacher_of(p_token);
  end if;
end $$;
revoke all on function public._player(uuid) from public, anon, authenticated;

create or replace function public._student_session(s students) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_tok uuid;
begin
  insert into student_sessions(student_id) values (s.id) returning token into v_tok;
  return json_build_object('token', v_tok, 'id', s.id, 'name', s.name, 'cls', s.cls);
end $$;
revoke all on function public._student_session(students) from public, anon, authenticated;

-- 로그인 (이름 눌러서 + 비밀번호). 비밀번호가 아직 없으면 need_pw 를 돌려줘요.
create or replace function public.student_login(p_id uuid, p_pw text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  select * into s from students where id = p_id;
  if not found then raise exception '명단에서 이름을 찾지 못했어요.'; end if;
  if s.pw_hash is null then return json_build_object('need_pw', true); end if;
  if s.locked_until is not null and s.locked_until > now() then raise exception '비밀번호를 여러 번 틀렸어요. 1분 뒤에 다시 해 주세요.'; end if;
  if s.pw_hash <> crypt(coalesce(p_pw, ''), s.pw_hash) then
    update students set
      locked_until = case when pw_fails + 1 >= 5 then now() + interval '1 minute' else null end,
      pw_fails = case when pw_fails + 1 >= 5 then 0 else pw_fails + 1 end
      where id = s.id;
    -- 예외를 던지면 틀린 횟수 기록이 취소되므로 error 로 돌려줘요
    return json_build_object('error', '비밀번호가 맞지 않아요.');
  end if;
  update students set pw_fails = 0, locked_until = null where id = s.id;
  return public._student_session(s);
end $$;

-- 명단에 있는 학생이 처음 비밀번호 만들기 (비밀번호가 비어 있을 때만)
create or replace function public.student_set_pw(p_id uuid, p_pw text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
begin
  if char_length(coalesce(p_pw, '')) < 4 then raise exception '비밀번호는 4자 이상이에요.'; end if;
  select * into s from students where id = p_id for update;
  if not found then raise exception '명단에서 이름을 찾지 못했어요.'; end if;
  if s.pw_hash is not null then raise exception '이미 비밀번호가 있어요. 잊었으면 선생님께 말씀해 주세요.'; end if;
  update students set pw_hash = crypt(p_pw, gen_salt('bf')), pw_fails = 0, locked_until = null where id = s.id;
  return public._student_session(s);
end $$;

-- 새 친구 가입 (명단에 이름이 없을 때). 선생님 화면에서 "새친구"로 보여요.
create or replace function public.student_join(p_cls text, p_name text, p_pw text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare s students;
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_cls text := btrim(regexp_replace(coalesce(p_cls, ''), '\s+', ' ', 'g'));
begin
  if v_name = '' or char_length(v_name) > 20 then raise exception '이름을 확인해 주세요.'; end if;
  if char_length(coalesce(p_pw, '')) < 4 then raise exception '비밀번호는 4자 이상이에요.'; end if;
  if not exists (select 1 from students where cls = v_cls) then raise exception '반을 다시 골라 주세요.'; end if;
  if exists (select 1 from students where name = v_name and cls = v_cls) then
    raise exception '이미 명단에 있는 이름이에요. 위에서 내 이름을 눌러 주세요.';
  end if;
  if (select count(*) from students where is_new and created_at > now() - interval '1 hour') >= 40 then
    raise exception '지금은 가입이 많아요. 잠시 뒤에 해 주세요.';
  end if;
  insert into students(name, cls, pw_hash, is_new) values (v_name, v_cls, crypt(p_pw, gen_salt('bf')), true) returning * into s;
  return public._student_session(s);
end $$;

create or replace function public.student_me(p_token uuid) returns json
language sql security definer set search_path = public, extensions stable as $$
  select json_build_object('id', s.id, 'name', s.name, 'cls', s.cls) from students s where s.id = public._student_of(p_token)
$$;

create or replace function public.student_logout(p_token uuid) returns void
language sql security definer set search_path = public, extensions as $$
  delete from student_sessions where token = p_token
$$;

-- 선생님: 명단(기존/새친구, 비밀번호 있는지)
create or replace function public.teacher_students(p_token uuid) returns json
language plpgsql security definer set search_path = public, extensions stable as $$
begin
  if public._teacher_of(p_token) is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  return coalesce((select json_agg(json_build_object('id', id, 'name', name, 'cls', cls, 'is_new', is_new,
    'has_pw', pw_hash is not null, 'created_at', created_at)) from students), '[]'::json);
end $$;

-- 선생님: 학생 비밀번호 초기화 (다음에 들어올 때 새로 만들어요)
create or replace function public.student_reset_pw(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if public._teacher_of(p_token) is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  update students set pw_hash = null, pw_fails = 0, locked_until = null where id = p_id;
  delete from student_sessions where student_id = p_id;
end $$;

-- 선생님: 기존 아이 / 새친구 바꾸기
create or replace function public.student_set_new(p_token uuid, p_id uuid, p_new boolean) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if public._teacher_of(p_token) is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  update students set is_new = coalesce(p_new, false) where id = p_id;
end $$;

grant execute on function public.student_login(uuid,text), public.student_set_pw(uuid,text), public.student_join(text,text,text),
  public.student_me(uuid), public.student_logout(uuid), public.teacher_students(uuid), public.student_reset_pw(uuid,uuid),
  public.student_set_new(uuid,uuid,boolean) to anon, authenticated;

-- ───────── 2) 양 캐릭터 ─────────
create table if not exists public.avatars (
  owner_id uuid primary key,
  kind text not null check (kind in ('student', 'teacher')),
  gender text check (gender in ('boy', 'girl')),
  look jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.avatars enable row level security;
drop policy if exists "avatars readable" on public.avatars;
create policy "avatars readable" on public.avatars for select to anon, authenticated using (true);
grant select on public.avatars to anon, authenticated;

-- 꾸미기 상점: slot = wool(털 염색) / hat / neck / eyes / back
create table if not exists public.avatar_shop (
  item text primary key,
  slot text not null check (slot in ('wool', 'hat', 'neck', 'eyes', 'back')),
  price int not null check (price between 0 and 1000)
);
insert into public.avatar_shop(item, slot, price) values
  ('wool_pink', 'wool', 5), ('wool_sky', 'wool', 5), ('wool_mint', 'wool', 5), ('wool_lemon', 'wool', 5),
  ('wool_lavender', 'wool', 6), ('wool_cocoa', 'wool', 6), ('wool_gray', 'wool', 4),
  ('hat_beanie', 'hat', 4), ('hat_santa', 'hat', 6), ('hat_flower', 'hat', 5), ('hat_ribbon', 'hat', 3),
  ('hat_crown', 'hat', 10), ('hat_halo', 'hat', 8), ('hat_earmuff', 'hat', 4),
  ('neck_scarf_red', 'neck', 3), ('neck_scarf_green', 'neck', 3), ('neck_bowtie', 'neck', 2),
  ('eyes_round', 'eyes', 3), ('eyes_star', 'eyes', 4),
  ('back_wings', 'back', 10), ('back_cape', 'back', 6)
on conflict (item) do update set slot = excluded.slot, price = excluded.price;

create table if not exists public.avatar_owned (
  owner_id uuid not null,
  item text not null references public.avatar_shop(item),
  price int not null default 0,
  created_at timestamptz not null default now(),
  primary key (owner_id, item)
);
alter table public.avatar_shop enable row level security;
alter table public.avatar_owned enable row level security;
drop policy if exists "avatar shop readable" on public.avatar_shop;
create policy "avatar shop readable" on public.avatar_shop for select to anon, authenticated using (true);
grant select on public.avatar_shop to anon, authenticated;

-- ───────── 3) 마을 물건: 선생님 마을도, 더 넓은 땅(10x10), 돌리기 ─────────
alter table public.village_items drop constraint if exists village_items_student_id_fkey;
alter table public.village_items add column if not exists owner_kind text not null default 'student';
alter table public.village_items add column if not exists rot smallint not null default 0;
alter table public.village_items drop constraint if exists village_items_x_check;
alter table public.village_items drop constraint if exists village_items_y_check;
alter table public.village_items drop constraint if exists village_items_xy_range;
alter table public.village_items add constraint village_items_xy_range check ((x is null or x between 0 and 9) and (y is null or y between 0 and 9));

insert into public.village_shop(item, price) values
  ('snowman', 3), ('pine', 2), ('xmas_tree', 6), ('campfire', 4), ('gift', 2),
  ('sled', 3), ('igloo', 7), ('star_lamp', 4), ('lamp_post', 3)
on conflict (item) do update set price = excluded.price;

-- 학생·선생님을 지우면 그 사람의 마을과 캐릭터도 함께 정리
create or replace function public._owner_cleanup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from village_items where student_id = old.id;
  delete from avatars where owner_id = old.id;
  delete from avatar_owned where owner_id = old.id;
  delete from guestbook where owner_id = old.id;
  return old;
end $$;

-- 남은 달란트 = 받은 달란트 - 마을 물건 값 - 꾸미기 값
create or replace function public.village_balance(p_student uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select sum(amount) from talent_logs where student_id = p_student), 0)::int
       - coalesce((select sum(price) from village_items where student_id = p_student), 0)::int
       - coalesce((select sum(price) from avatar_owned where owner_id = p_student), 0)::int
$$;
-- 예전 2D 마을 함수는 로그인 없이 부를 수 있어서 막아요 (새 3D 마을 함수로 대체)
revoke execute on function public.village_buy(uuid, text), public.village_place(uuid, uuid, int, int) from public, anon, authenticated;

-- ───────── 4) 게시판 / 5) 방명록 ─────────
create table if not exists public.board_posts (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid references public.teachers(id) on delete set null,
  author text not null default '',
  title text not null check (char_length(title) between 1 and 40),
  body text not null default '' check (char_length(body) <= 1000),
  created_at timestamptz not null default now()
);
alter table public.board_posts enable row level security;
drop policy if exists "board readable" on public.board_posts;
create policy "board readable" on public.board_posts for select to anon, authenticated using (true);
grant select on public.board_posts to anon, authenticated;

create table if not exists public.guestbook (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  writer_id uuid not null,
  writer_kind text not null,
  writer_name text not null,
  body text not null check (char_length(body) between 1 and 100),
  created_at timestamptz not null default now()
);
create index if not exists guestbook_owner_idx on public.guestbook(owner_id, created_at desc);
alter table public.guestbook enable row level security;

drop trigger if exists students_cleanup on public.students;
create trigger students_cleanup after delete on public.students for each row execute function public._owner_cleanup();
drop trigger if exists teachers_cleanup on public.teachers;
create trigger teachers_cleanup after delete on public.teachers for each row execute function public._owner_cleanup();

-- ───────── 마을 함수들 ─────────
create or replace function public._owner_info(p_id uuid) returns json
language sql security definer set search_path = public stable as $$
  select coalesce(
    (select json_build_object('id', s.id, 'kind', 'student', 'name', s.name, 'cls', s.cls) from students s where s.id = p_id),
    (select json_build_object('id', t.id, 'kind', 'teacher', 'name', t.name, 'title', t.title) from teachers t where t.id = p_id))
$$;
revoke all on function public._owner_info(uuid) from public, anon, authenticated;

-- 친구 목록: 학생(이름·반), 선생님(이름·직분), 각자 캐릭터
create or replace function public.town_directory() returns json
language sql security definer set search_path = public stable as $$
  select json_build_object(
    'students', coalesce((select json_agg(json_build_object('id', id, 'name', name, 'cls', cls)) from students), '[]'::json),
    'teachers', coalesce((select json_agg(json_build_object('id', id, 'name', name, 'title', title)) from teachers), '[]'::json))
$$;

-- 마을 하나 불러오기 (구경용)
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
      select id, writer_id, writer_kind, writer_name, body, created_at from guestbook where owner_id = p_owner order by created_at desc limit 60) g), '[]'::json));
end $$;

-- 내 정보 (달란트, 가진 물건, 캐릭터)
create or replace function public.town_me(p_token uuid) returns json
language plpgsql security definer set search_path = public stable as $$
declare p record;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  return json_build_object(
    'owner', public._owner_info(p.pid),
    'balance', case when p.kind = 'teacher' then null else public.village_balance(p.pid) end,
    'avatar', (select json_build_object('gender', gender, 'look', look) from avatars where owner_id = p.pid),
    'owned', coalesce((select json_agg(item) from avatar_owned where owner_id = p.pid), '[]'::json),
    'items', coalesce((select json_agg(json_build_object('id', id, 'item', item, 'x', x, 'y', y, 'rot', rot)) from village_items where student_id = p.pid), '[]'::json));
end $$;

-- 마을 물건 사기 (가방에 들어가요). 선생님은 달란트 무제한.
create or replace function public.town_buy(p_token uuid, p_item text) returns uuid
language plpgsql security definer set search_path = public as $$
declare p record; v_price int; v_id uuid;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  perform pg_advisory_xact_lock(hashtext(p.pid::text));
  select price into v_price from village_shop where item = p_item;
  if v_price is null then raise exception '상점에 없는 물건이에요.'; end if;
  if (select count(*) from village_items where student_id = p.pid) >= 150 then raise exception '물건이 너무 많아요.'; end if;
  if p.kind = 'student' and public.village_balance(p.pid) < v_price then raise exception '달란트가 모자라요.'; end if;
  insert into village_items(student_id, owner_kind, item, price)
    values (p.pid, p.kind, p_item, case when p.kind = 'teacher' then 0 else v_price end) returning id into v_id;
  return v_id;
end $$;

-- 놓기 / 옮기기 / 돌리기 / 가방에 넣기(x, y 비우기)
create or replace function public.town_place(p_token uuid, p_id uuid, p_x int, p_y int, p_rot int) returns void
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if (p_x is null) <> (p_y is null) then raise exception '자리를 다시 골라 주세요.'; end if;
  if p_x is not null and exists (select 1 from village_items where student_id = p.pid and x = p_x and y = p_y and id <> p_id) then
    raise exception '거기엔 벌써 물건이 있어요.';
  end if;
  update village_items set x = p_x, y = p_y, rot = ((coalesce(p_rot, 0) % 4) + 4) % 4 where id = p_id and student_id = p.pid;
  if not found then raise exception '물건을 찾지 못했어요.'; end if;
end $$;

-- 꾸미기 사기
create or replace function public.avatar_buy(p_token uuid, p_item text) returns void
language plpgsql security definer set search_path = public as $$
declare p record; v_price int;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  perform pg_advisory_xact_lock(hashtext(p.pid::text));
  select price into v_price from avatar_shop where item = p_item;
  if v_price is null then raise exception '상점에 없는 물건이에요.'; end if;
  if exists (select 1 from avatar_owned where owner_id = p.pid and item = p_item) then raise exception '이미 가지고 있어요.'; end if;
  if p.kind = 'student' and public.village_balance(p.pid) < v_price then raise exception '달란트가 모자라요.'; end if;
  insert into avatar_owned(owner_id, item, price) values (p.pid, p_item, case when p.kind = 'teacher' then 0 else v_price end);
end $$;

-- 캐릭터 저장 (남녀 = 가방 색, look = 입은 것들). 가진 것만 입을 수 있어요.
create or replace function public.avatar_save(p_token uuid, p_gender text, p_look jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare p record; k text; v text; v_look jsonb := '{}'::jsonb;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if p_gender is not null and p_gender not in ('boy', 'girl') then raise exception '가방 색을 다시 골라 주세요.'; end if;
  for k, v in select key, value from jsonb_each_text(coalesce(p_look, '{}'::jsonb)) loop
    if k not in ('wool', 'hat', 'neck', 'eyes', 'back') then continue; end if;
    if v is null or v = '' then continue; end if;
    if not exists (select 1 from avatar_owned o join avatar_shop s on s.item = o.item where o.owner_id = p.pid and o.item = v and s.slot = k) then
      raise exception '아직 사지 않은 꾸미기예요.';
    end if;
    v_look := v_look || jsonb_build_object(k, v);
  end loop;
  insert into avatars(owner_id, kind, gender, look, updated_at) values (p.pid, p.kind, p_gender, v_look, now())
  on conflict (owner_id) do update set gender = excluded.gender, look = excluded.look, updated_at = now();
end $$;

-- 게시판
create or replace function public.board_write(p_token uuid, p_title text, p_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_t uuid := public._teacher_of(p_token); v_id uuid;
begin
  if v_t is null then raise exception '선생님만 게시판에 글을 쓸 수 있어요.'; end if;
  if char_length(btrim(coalesce(p_title, ''))) = 0 then raise exception '제목을 적어 주세요.'; end if;
  insert into board_posts(teacher_id, author, title, body)
    select v_t, t.name || ' ' || t.title, left(btrim(p_title), 40), left(btrim(coalesce(p_body, '')), 1000) from teachers t where t.id = v_t
    returning id into v_id;
  return v_id;
end $$;

create or replace function public.board_delete(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public._teacher_of(p_token) is null then raise exception '선생님만 지울 수 있어요.'; end if;
  delete from board_posts where id = p_id;
end $$;

-- 방명록
create or replace function public.guestbook_write(p_token uuid, p_owner uuid, p_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare p record; v_id uuid; v_body text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if public._owner_info(p_owner) is null then raise exception '마을을 찾지 못했어요.'; end if;
  if v_body = '' then raise exception '남길 말을 적어 주세요.'; end if;
  if (select count(*) from guestbook where writer_id = p.pid and created_at > now() - interval '1 minute') >= 5 then
    raise exception '조금 천천히 써 주세요.';
  end if;
  insert into guestbook(owner_id, writer_id, writer_kind, writer_name, body)
    values (p_owner, p.pid, p.kind, p.pname, left(v_body, 100)) returning id into v_id;
  return v_id;
end $$;

-- 지우기: 쓴 사람, 마을 주인, 선생님
create or replace function public.guestbook_delete(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  delete from guestbook where id = p_id and (writer_id = p.pid or owner_id = p.pid or p.kind = 'teacher');
  if not found then raise exception '지울 수 없는 글이에요.'; end if;
end $$;

grant execute on function public.town_directory(), public.town_village(uuid), public.town_me(uuid), public.town_buy(uuid,text),
  public.town_place(uuid,uuid,int,int,int), public.avatar_buy(uuid,text), public.avatar_save(uuid,text,jsonb),
  public.board_write(uuid,text,text), public.board_delete(uuid,uuid), public.guestbook_write(uuid,uuid,text),
  public.guestbook_delete(uuid,uuid) to anon, authenticated;
