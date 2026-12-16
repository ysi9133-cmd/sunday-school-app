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
