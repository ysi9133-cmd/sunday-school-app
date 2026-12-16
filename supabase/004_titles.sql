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
