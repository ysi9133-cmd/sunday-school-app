-- 주일학교 앱 데이터베이스 (Supabase SQL)
create extension if not exists pgcrypto;

create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  pw_hash text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.sessions (
  token uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 20),
  cls text not null default '' check (char_length(cls) <= 20),
  created_at timestamptz not null default now(),
  unique (name, cls)
);
create table if not exists public.settings (
  key text primary key,
  value text not null
);

alter table public.teachers enable row level security;
alter table public.sessions enable row level security;
alter table public.students enable row level security;
alter table public.settings enable row level security;

-- 학생 명단은 로그인 화면에서 누구나 볼 수 있음 (이름과 반만)
grant usage on schema public to anon, authenticated;
grant select on public.students to anon, authenticated;
drop policy if exists "students readable" on public.students;
create policy "students readable" on public.students for select to anon, authenticated using (true);

-- 선생님 확인 코드 (바꾸려면 이 값만 수정)
insert into public.settings(key, value) values ('teacher_code', '0315') on conflict (key) do nothing;

create or replace function public._teacher_of(p_token uuid) returns uuid
language sql security definer set search_path = public, extensions stable as $$
  select teacher_id from sessions where token = p_token and created_at > now() - interval '180 days'
$$;
revoke all on function public._teacher_of(uuid) from public, anon, authenticated;

create or replace function public.teacher_signup(p_name text, p_pw text, p_code text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_id uuid; v_tok uuid; v_name text := btrim(regexp_replace(p_name, '\s+', ' ', 'g'));
begin
  if v_name = '' or char_length(v_name) > 20 then raise exception '이름을 확인해 주세요.'; end if;
  if char_length(coalesce(p_pw, '')) < 4 then raise exception '비밀번호는 4자 이상이에요.'; end if;
  if coalesce(p_code, '') <> (select value from settings where key = 'teacher_code') then raise exception '선생님 확인 코드가 맞지 않아요.'; end if;
  if exists (select 1 from teachers where name = v_name) then raise exception '같은 이름이 이미 있어요. 로그인하거나 이름 뒤에 숫자를 붙여 주세요.'; end if;
  insert into teachers(name, pw_hash) values (v_name, crypt(p_pw, gen_salt('bf'))) returning id into v_id;
  insert into sessions(teacher_id) values (v_id) returning token into v_tok;
  return json_build_object('token', v_tok, 'name', v_name);
end $$;

create or replace function public.teacher_login(p_name text, p_pw text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare t teachers; v_tok uuid;
begin
  select * into t from teachers where name = btrim(regexp_replace(p_name, '\s+', ' ', 'g'));
  if not found then raise exception '가입한 기록이 없어요. 먼저 가입해 주세요.'; end if;
  if t.pw_hash <> crypt(coalesce(p_pw, ''), t.pw_hash) then raise exception '비밀번호가 맞지 않아요.'; end if;
  insert into sessions(teacher_id) values (t.id) returning token into v_tok;
  return json_build_object('token', v_tok, 'name', t.name);
end $$;

create or replace function public.teacher_me(p_token uuid) returns json
language sql security definer set search_path = public, extensions stable as $$
  select json_build_object('name', t.name) from teachers t where t.id = public._teacher_of(p_token)
$$;

create or replace function public.teacher_logout(p_token uuid) returns void
language sql security definer set search_path = public, extensions as $$
  delete from sessions where token = p_token
$$;

create or replace function public.student_save(p_token uuid, p_id uuid, p_name text, p_cls text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare v_id uuid; v_name text := btrim(regexp_replace(coalesce(p_name,''), '\s+', ' ', 'g')); v_cls text := btrim(regexp_replace(coalesce(p_cls,''), '\s+', ' ', 'g'));
begin
  if public._teacher_of(p_token) is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if v_name = '' then raise exception '학생 이름을 적어 주세요.'; end if;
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
begin
  if public._teacher_of(p_token) is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  delete from students where id = p_id;
end $$;

grant execute on function public.teacher_signup(text,text,text), public.teacher_login(text,text), public.teacher_me(uuid),
  public.teacher_logout(uuid), public.student_save(uuid,uuid,text,text), public.student_delete(uuid,uuid) to anon, authenticated;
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
-- 관리자 기능 (Supabase SQL Editor에 붙여 넣고 Run)
-- 관리자 코드는 이 파일에 넣지 않아요. 처음 한 번 아래처럼 따로 넣어요:
--   insert into public.settings(key, value) values ('admin_code', '여기에 코드') on conflict (key) do update set value = excluded.value;
alter table public.teachers add column if not exists is_admin boolean not null default false;

create or replace function public._admin_of(p_token uuid) returns uuid
language sql security definer set search_path = public, extensions stable as $$
  select t.id from teachers t where t.id = public._teacher_of(p_token) and t.is_admin
$$;
revoke all on function public._admin_of(uuid) from public, anon, authenticated;

create or replace function public.teacher_login(p_name text, p_pw text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare t teachers; v_tok uuid;
begin
  select * into t from teachers where name = btrim(regexp_replace(p_name, '\s+', ' ', 'g'));
  if not found then raise exception '가입한 기록이 없어요. 먼저 가입해 주세요.'; end if;
  if t.pw_hash <> crypt(coalesce(p_pw, ''), t.pw_hash) then raise exception '비밀번호가 맞지 않아요.'; end if;
  insert into sessions(teacher_id) values (t.id) returning token into v_tok;
  return json_build_object('token', v_tok, 'name', t.name, 'is_admin', t.is_admin);
end $$;

create or replace function public.teacher_me(p_token uuid) returns json
language sql security definer set search_path = public, extensions stable as $$
  select json_build_object('name', t.name, 'is_admin', t.is_admin) from teachers t where t.id = public._teacher_of(p_token)
$$;

create or replace function public.admin_claim(p_token uuid, p_code text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_t uuid := public._teacher_of(p_token); v_code text := (select value from settings where key = 'admin_code');
begin
  if v_t is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if v_code is null or v_code = '' or coalesce(p_code, '') <> v_code then raise exception '관리자 코드가 맞지 않아요.'; end if;
  update teachers set is_admin = true where id = v_t;
end $$;

create or replace function public.admin_overview(p_token uuid) returns json
language plpgsql security definer set search_path = public, extensions stable as $$
begin
  if public._admin_of(p_token) is null then raise exception '관리자만 볼 수 있어요.'; end if;
  return json_build_object(
    'teacher_code', (select value from settings where key = 'teacher_code'),
    'teachers', coalesce((select json_agg(json_build_object('id', id, 'name', name, 'is_admin', is_admin, 'created_at', created_at) order by name) from teachers), '[]'::json));
end $$;

create or replace function public.admin_set_teacher_code(p_token uuid, p_code text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if public._admin_of(p_token) is null then raise exception '관리자만 할 수 있어요.'; end if;
  if char_length(btrim(coalesce(p_code, ''))) < 4 then raise exception '확인 코드는 4자 이상이에요.'; end if;
  update settings set value = btrim(p_code) where key = 'teacher_code';
end $$;

create or replace function public.admin_reset_password(p_token uuid, p_id uuid, p_pw text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if public._admin_of(p_token) is null then raise exception '관리자만 할 수 있어요.'; end if;
  if char_length(coalesce(p_pw, '')) < 4 then raise exception '새 비밀번호는 4자 이상이에요.'; end if;
  update teachers set pw_hash = crypt(p_pw, gen_salt('bf')) where id = p_id;
  delete from sessions where teacher_id = p_id and p_id <> public._admin_of(p_token);
end $$;

create or replace function public.admin_set_admin(p_token uuid, p_id uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if public._admin_of(p_token) is null then raise exception '관리자만 할 수 있어요.'; end if;
  if p_id = public._admin_of(p_token) then raise exception '내 관리자 권한은 여기서 바꿀 수 없어요.'; end if;
  update teachers set is_admin = coalesce(p_on, false) where id = p_id;
end $$;

create or replace function public.admin_delete_teacher(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if public._admin_of(p_token) is null then raise exception '관리자만 할 수 있어요.'; end if;
  if p_id = public._admin_of(p_token) then raise exception '내 계정은 지울 수 없어요.'; end if;
  delete from teachers where id = p_id;
end $$;

grant execute on function public.admin_claim(uuid,text), public.admin_overview(uuid), public.admin_set_teacher_code(uuid,text),
  public.admin_reset_password(uuid,uuid,text), public.admin_set_admin(uuid,uuid,boolean), public.admin_delete_teacher(uuid,uuid) to anon, authenticated;
-- 직분 표기 (선생님, 전도사 등)
alter table public.teachers add column if not exists title text not null default '선생님' check (char_length(title) between 1 and 10);

create or replace function public.teacher_login(p_name text, p_pw text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare t teachers; v_tok uuid;
begin
  select * into t from teachers where name = btrim(regexp_replace(p_name, '\s+', ' ', 'g'));
  if not found then raise exception '가입한 기록이 없어요. 먼저 가입해 주세요.'; end if;
  if t.pw_hash <> crypt(coalesce(p_pw, ''), t.pw_hash) then raise exception '비밀번호가 맞지 않아요.'; end if;
  insert into sessions(teacher_id) values (t.id) returning token into v_tok;
  return json_build_object('token', v_tok, 'name', t.name, 'is_admin', t.is_admin, 'title', t.title);
end $$;

create or replace function public.teacher_signup(p_name text, p_pw text, p_code text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_id uuid; v_tok uuid; v_title text; v_name text := btrim(regexp_replace(p_name, '\s+', ' ', 'g'));
begin
  if v_name = '' or char_length(v_name) > 20 then raise exception '이름을 확인해 주세요.'; end if;
  if char_length(coalesce(p_pw, '')) < 4 then raise exception '비밀번호는 4자 이상이에요.'; end if;
  if coalesce(p_code, '') <> (select value from settings where key = 'teacher_code') then raise exception '선생님 확인 코드가 맞지 않아요.'; end if;
  if exists (select 1 from teachers where name = v_name) then raise exception '같은 이름이 이미 있어요. 로그인하거나 이름 뒤에 숫자를 붙여 주세요.'; end if;
  v_title := coalesce((select value from settings where key = 'title:' || v_name), '선생님');
  insert into teachers(name, pw_hash, title) values (v_name, crypt(p_pw, gen_salt('bf')), v_title) returning id into v_id;
  insert into sessions(teacher_id) values (v_id) returning token into v_tok;
  return json_build_object('token', v_tok, 'name', v_name, 'is_admin', false, 'title', v_title);
end $$;

create or replace function public.teacher_me(p_token uuid) returns json
language sql security definer set search_path = public, extensions stable as $$
  select json_build_object('name', t.name, 'is_admin', t.is_admin, 'title', t.title) from teachers t where t.id = public._teacher_of(p_token)
$$;

create or replace function public.admin_overview(p_token uuid) returns json
language plpgsql security definer set search_path = public, extensions stable as $$
begin
  if public._admin_of(p_token) is null then raise exception '관리자만 볼 수 있어요.'; end if;
  return json_build_object(
    'teacher_code', (select value from settings where key = 'teacher_code'),
    'teachers', coalesce((select json_agg(json_build_object('id', id, 'name', name, 'is_admin', is_admin, 'title', title, 'created_at', created_at) order by name) from teachers), '[]'::json));
end $$;

create or replace function public.admin_set_title(p_token uuid, p_id uuid, p_title text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if public._admin_of(p_token) is null then raise exception '관리자만 할 수 있어요.'; end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 10 then raise exception '직분을 확인해 주세요.'; end if;
  update teachers set title = btrim(p_title) where id = p_id;
end $$;
grant execute on function public.admin_set_title(uuid,uuid,text) to anon, authenticated;

-- 미리 정해 둔 직분 (가입하면 자동 적용, 이미 가입했으면 바로 적용)
insert into public.settings(key, value) values ('title:양승일', '전도사') on conflict (key) do update set value = excluded.value;
update public.teachers set title = '전도사' where name = '양승일';
