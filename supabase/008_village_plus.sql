-- 마을 4차: 학년, 매일 출석, 집 가구 배치, 낙서 그림판, 신고, 기도 나무, 반 순위표,
-- 칭찬 스티커, 마을 잠금, 새 마을 물건 (Supabase SQL Editor에 붙여 넣고 Run)
-- 007_church_house.sql 다음에 실행해요. 여러 번 Run 해도 괜찮아요.

-- ───────── 1) 학년 ─────────
alter table public.students add column if not exists grade text;
alter table public.students drop constraint if exists students_grade_check;
alter table public.students add constraint students_grade_check
  check (grade is null or grade in ('유치부', '1학년', '2학년', '3학년', '4학년', '5학년', '6학년'));
grant select (id, name, cls, grade) on public.students to anon, authenticated;

create or replace function public._grade_ok(p_grade text) returns boolean
language sql immutable as $$ select p_grade in ('유치부', '1학년', '2학년', '3학년', '4학년', '5학년', '6학년') $$;

-- 새 친구 가입 (학년 포함)
create or replace function public.student_join(p_cls text, p_name text, p_pw text, p_grade text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_res json;
begin
  if p_grade is not null and not public._grade_ok(p_grade) then raise exception '학년을 다시 골라 주세요.'; end if;
  v_res := public.student_join(p_cls, p_name, p_pw);
  if p_grade is not null then update students set grade = p_grade where id = (v_res ->> 'id')::uuid; end if;
  return v_res;
end $$;

-- 처음 비밀번호 만들 때 학년도 함께
create or replace function public.student_set_pw(p_id uuid, p_pw text, p_grade text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_res json;
begin
  if p_grade is not null and not public._grade_ok(p_grade) then raise exception '학년을 다시 골라 주세요.'; end if;
  v_res := public.student_set_pw(p_id, p_pw);
  if p_grade is not null then update students set grade = p_grade where id = p_id; end if;
  return v_res;
end $$;

-- 학생이 마을에서 학년 고르기 (아직 학년이 없는 아이들)
create or replace function public.town_set_grade(p_token uuid, p_grade text) returns void
language plpgsql security definer set search_path = public as $$
declare v_s uuid := public._student_of(p_token);
begin
  if v_s is null then raise exception '다시 로그인해 주세요.'; end if;
  if not public._grade_ok(p_grade) then raise exception '학년을 다시 골라 주세요.'; end if;
  update students set grade = p_grade where id = v_s;
end $$;

-- 선생님이 학년 바꾸기
create or replace function public.teacher_set_grade(p_token uuid, p_id uuid, p_grade text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public._teacher_of(p_token) is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  if p_grade is not null and p_grade <> '' and not public._grade_ok(p_grade) then raise exception '학년을 다시 골라 주세요.'; end if;
  update students set grade = nullif(p_grade, '') where id = p_id;
end $$;

create or replace function public.teacher_students(p_token uuid) returns json
language plpgsql security definer set search_path = public, extensions stable as $$
begin
  if public._teacher_of(p_token) is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  return coalesce((select json_agg(json_build_object('id', id, 'name', name, 'cls', cls, 'grade', grade, 'is_new', is_new,
    'has_pw', pw_hash is not null, 'created_at', created_at)) from students), '[]'::json);
end $$;

-- 이름 표기: 학생은 이름만, 선생님은 이름 + 직분
create or replace function public._display_name(p_id uuid) returns text
language sql security definer set search_path = public stable as $$
  select coalesce((select s.name from students s where s.id = p_id),
                  (select t.name || ' ' || t.title from teachers t where t.id = p_id), '')
$$;
revoke all on function public._display_name(uuid) from public, anon, authenticated;

-- ───────── 2) 출석: 매일 한 번, 2 달란트 ─────────
update public.settings set value = '2' where key = 'attend_talent' and value = '3';
insert into public.settings(key, value) values ('attend_talent', '2') on conflict (key) do nothing;

create or replace function public.town_attend(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare p record; v_today date := public._kst_today(); v_amt int := public._setting_int('attend_talent', 2);
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if p.kind = 'teacher' then return json_build_object('teacher', true); end if;
  insert into attendance(student_id, day) values (p.pid, v_today) on conflict do nothing;
  if not found then return json_build_object('already', true, 'count', (select count(*) from attendance where student_id = p.pid)); end if;
  if v_amt <> 0 then
    insert into talent_logs(student_id, amount, reason, teacher_name) values (p.pid, v_amt, '출석 도장', '교회');
  end if;
  return json_build_object('ok', true, 'talent', v_amt, 'count', (select count(*) from attendance where student_id = p.pid));
end $$;

-- 선생님: 날짜별 출석 (p_day 비우면 오늘)
create or replace function public.teacher_attendance(p_token uuid, p_day date) returns json
language plpgsql security definer set search_path = public stable as $$
declare v_day date := coalesce(p_day, public._kst_today());
begin
  if public._teacher_of(p_token) is null then raise exception '선생님으로 다시 로그인해 주세요.'; end if;
  return json_build_object(
    'day', v_day,
    'ids', coalesce((select json_agg(student_id) from attendance where day = v_day), '[]'::json),
    'days', coalesce((select json_agg(json_build_object('day', day, 'n', n) order by day desc) from (
      select day, count(*) n from attendance group by day order by day desc limit 14) d), '[]'::json));
end $$;

-- ───────── 3) 집 꾸미기: 이불·러그·벽지 + 가구 배치 (무료) ─────────
create or replace function public.town_house_save(p_token uuid, p_house jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare p record; k text; v_c int; v_p int; v_out jsonb := '{}'::jsonb; v_items jsonb := '[]'::jsonb; it jsonb;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  foreach k in array array['bed', 'desk', 'rug', 'wall'] loop
    if p_house ? k and jsonb_typeof(p_house -> k) = 'object' then
      v_c := case when (p_house -> k ->> 'c') ~ '^[0-8]$' then (p_house -> k ->> 'c')::int else 0 end;
      v_p := case when (p_house -> k ->> 'p') ~ '^[0-6]$' then (p_house -> k ->> 'p')::int else 0 end;
      v_out := v_out || jsonb_build_object(k, jsonb_build_object('c', v_c, 'p', v_p));
    end if;
  end loop;
  if jsonb_typeof(p_house -> 'items') = 'array' then
    if jsonb_array_length(p_house -> 'items') > 60 then raise exception '집 안 물건은 60개까지 둘 수 있어요.'; end if;
    for it in select * from jsonb_array_elements(p_house -> 'items') loop
      if coalesce(it ->> 'k', '') ~ '^[a-z0-9_]{1,24}$'
         and coalesce(it ->> 'x', '') ~ '^-?[0-9]{1,2}(\.[0-9]+)?$' and coalesce(it ->> 'z', '') ~ '^-?[0-9]{1,2}(\.[0-9]+)?$' then
        v_items := v_items || jsonb_build_array(jsonb_build_object(
          'k', it ->> 'k',
          'x', round(greatest(-6.5, least(6.5, (it ->> 'x')::numeric)), 1),
          'z', round(greatest(-5, least(5, (it ->> 'z')::numeric)), 1),
          'r', case when coalesce(it ->> 'r', '') ~ '^[0-3]$' then (it ->> 'r')::int else 0 end));
      end if;
    end loop;
    v_out := v_out || jsonb_build_object('items', v_items);
  elsif exists (select 1 from town_homes where owner_id = p.pid and house ? 'items') then
    v_out := v_out || jsonb_build_object('items', (select house -> 'items' from town_homes where owner_id = p.pid));
  end if;
  insert into town_homes(owner_id, house) values (p.pid, v_out)
  on conflict (owner_id) do update set house = excluded.house, updated_at = now();
end $$;

-- ───────── 4) 낙서 그림판 (집 벽 액자 6개) ─────────
create table if not exists public.doodles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  slot int not null check (slot between 0 and 5),
  writer_id uuid not null,
  writer_name text not null,
  image text not null check (char_length(image) between 50 and 200000 and image like 'data:image/%'),
  created_at timestamptz not null default now(),
  unique (owner_id, slot)
);
alter table public.doodles enable row level security;

create or replace function public.doodle_list(p_owner uuid) returns json
language sql security definer set search_path = public stable as $$
  select coalesce(json_agg(json_build_object('id', id, 'slot', slot, 'writer_id', writer_id, 'writer_name', writer_name,
    'image', image, 'created_at', created_at) order by slot), '[]'::json) from doodles where owner_id = p_owner
$$;

-- 빈 액자에 그리기. 이미 그림이 있으면 그린 사람·집 주인·선생님만 바꿀 수 있어요.
create or replace function public.doodle_add(p_token uuid, p_owner uuid, p_slot int, p_image text) returns uuid
language plpgsql security definer set search_path = public as $$
declare p record; d doodles; v_id uuid;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if public._owner_info(p_owner) is null then raise exception '집을 찾지 못했어요.'; end if;
  if p_slot is null or p_slot not between 0 and 5 then raise exception '액자를 다시 골라 주세요.'; end if;
  if p_image is null or p_image not like 'data:image/%' or char_length(p_image) > 200000 then raise exception '그림이 너무 커요.'; end if;
  if (select count(*) from doodles where writer_id = p.pid and created_at > now() - interval '10 minutes') >= 8 then
    raise exception '조금 쉬었다가 그려 주세요.';
  end if;
  select * into d from doodles where owner_id = p_owner and slot = p_slot for update;
  if found then
    if not (d.writer_id = p.pid or p_owner = p.pid or p.kind = 'teacher') then raise exception '이미 친구 그림이 있어요. 빈 액자에 그려 주세요.'; end if;
    delete from doodles where id = d.id;
  end if;
  insert into doodles(owner_id, slot, writer_id, writer_name, image)
    values (p_owner, p_slot, p.pid, public._display_name(p.pid), p_image) returning id into v_id;
  return v_id;
end $$;

-- 지우기: 그린 사람, 집 주인, 선생님
create or replace function public.doodle_delete(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  delete from doodles where id = p_id and (writer_id = p.pid or owner_id = p.pid or p.kind = 'teacher');
  if not found then raise exception '지울 수 없는 그림이에요.'; end if;
end $$;

-- ───────── 5) 기도 나무 ─────────
create table if not exists public.prayers (
  id uuid primary key default gen_random_uuid(),
  writer_id uuid not null,
  writer_name text not null,
  hide_name boolean not null default false,
  body text not null check (char_length(body) between 1 and 100),
  created_at timestamptz not null default now()
);
create index if not exists prayers_created_idx on public.prayers(created_at desc);
alter table public.prayers enable row level security;

create table if not exists public.prayer_amens (
  prayer_id uuid not null references public.prayers(id) on delete cascade,
  giver_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (prayer_id, giver_id)
);
alter table public.prayer_amens enable row level security;

create or replace function public.prayer_list(p_token uuid) returns json
language plpgsql security definer set search_path = public stable as $$
declare p record;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  return coalesce((select json_agg(x order by x.created_at desc) from (
    select r.id, r.body, r.created_at,
      case when r.hide_name and p.kind <> 'teacher' and r.writer_id <> p.pid then '' else r.writer_name end as writer_name,
      r.hide_name, r.writer_id = p.pid as mine,
      (select count(*) from prayer_amens a where a.prayer_id = r.id) as amens,
      exists (select 1 from prayer_amens a where a.prayer_id = r.id and a.giver_id = p.pid) as amened
    from prayers r order by r.created_at desc limit 80) x), '[]'::json);
end $$;

create or replace function public.prayer_write(p_token uuid, p_body text, p_hide boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare p record; v_id uuid; v_body text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if v_body = '' then raise exception '기도 제목을 적어 주세요.'; end if;
  if (select count(*) from prayers where writer_id = p.pid and created_at > now() - interval '10 minutes') >= 3 then
    raise exception '조금 뒤에 또 적어 주세요.';
  end if;
  insert into prayers(writer_id, writer_name, hide_name, body)
    values (p.pid, public._display_name(p.pid), coalesce(p_hide, false), left(v_body, 100)) returning id into v_id;
  return v_id;
end $$;

create or replace function public.prayer_amen(p_token uuid, p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare p record; v_on boolean;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if not exists (select 1 from prayers where id = p_id) then raise exception '기도 제목을 찾지 못했어요.'; end if;
  delete from prayer_amens where prayer_id = p_id and giver_id = p.pid;
  if found then v_on := false;
  else insert into prayer_amens(prayer_id, giver_id) values (p_id, p.pid); v_on := true;
  end if;
  return json_build_object('on', v_on, 'amens', (select count(*) from prayer_amens where prayer_id = p_id));
end $$;

create or replace function public.prayer_delete(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  delete from prayers where id = p_id and (writer_id = p.pid or p.kind = 'teacher');
  if not found then raise exception '지울 수 없는 기도 제목이에요.'; end if;
end $$;

-- ───────── 6) 신고 (방명록·낙서·기도 제목) ─────────
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('guestbook', 'doodle', 'prayer')),
  target_id uuid not null,
  reporter_id uuid not null,
  reporter_name text not null,
  reason text not null default '' check (char_length(reason) <= 60),
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (kind, target_id, reporter_id)
);
alter table public.reports enable row level security;

create or replace function public.report_add(p_token uuid, p_kind text, p_target uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if p_kind not in ('guestbook', 'doodle', 'prayer') then raise exception '무엇을 신고하는지 알 수 없어요.'; end if;
  if (p_kind = 'guestbook' and not exists (select 1 from guestbook where id = p_target))
     or (p_kind = 'doodle' and not exists (select 1 from doodles where id = p_target))
     or (p_kind = 'prayer' and not exists (select 1 from prayers where id = p_target)) then
    raise exception '이미 지워진 글이에요.';
  end if;
  if (select count(*) from reports where reporter_id = p.pid and created_at > now() - interval '1 hour') >= 10 then
    raise exception '조금 뒤에 다시 해 주세요.';
  end if;
  insert into reports(kind, target_id, reporter_id, reporter_name, reason)
    values (p_kind, p_target, p.pid, public._display_name(p.pid), left(btrim(coalesce(p_reason, '')), 60))
  on conflict (kind, target_id, reporter_id) do update set resolved = false, created_at = now();
end $$;

-- 선생님: 처리 안 한 신고 (내용 함께)
create or replace function public.teacher_reports(p_token uuid) returns json
language plpgsql security definer set search_path = public stable as $$
begin
  if public._teacher_of(p_token) is null then raise exception '선생님만 볼 수 있어요.'; end if;
  return coalesce((select json_agg(x order by x.created_at desc) from (
    select r.kind, r.target_id, max(r.created_at) as created_at, count(*) as n,
      string_agg(distinct r.reporter_name, ', ') as reporters,
      string_agg(distinct nullif(r.reason, ''), ' / ') as reasons,
      case r.kind
        when 'guestbook' then (select json_build_object('writer', g.writer_name, 'body', g.body, 'owner', public._display_name(g.owner_id)) from guestbook g where g.id = r.target_id)
        when 'doodle' then (select json_build_object('writer', d.writer_name, 'image', d.image, 'owner', public._display_name(d.owner_id)) from doodles d where d.id = r.target_id)
        when 'prayer' then (select json_build_object('writer', pr.writer_name, 'body', pr.body) from prayers pr where pr.id = r.target_id)
      end as content
    from reports r where not r.resolved group by r.kind, r.target_id) x), '[]'::json);
end $$;

-- 선생님: 신고 처리 (p_delete = true 면 글/그림도 지워요)
create or replace function public.report_resolve(p_token uuid, p_kind text, p_target uuid, p_delete boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public._teacher_of(p_token) is null then raise exception '선생님만 처리할 수 있어요.'; end if;
  if coalesce(p_delete, false) then
    if p_kind = 'guestbook' then delete from guestbook where id = p_target;
    elsif p_kind = 'doodle' then delete from doodles where id = p_target;
    elsif p_kind = 'prayer' then delete from prayers where id = p_target;
    end if;
  end if;
  update reports set resolved = true where kind = p_kind and target_id = p_target;
end $$;

-- ───────── 7) 반 순위표 (이번 달 출석·달란트) ─────────
create or replace function public.class_ranking(p_token uuid) returns json
language plpgsql security definer set search_path = public stable as $$
declare p record; v_from date := date_trunc('month', public._kst_today())::date;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  return json_build_object('month', to_char(v_from, 'FMMM'), 'classes', coalesce((select json_agg(x order by x.attend desc, x.talent desc) from (
    select s.cls, count(distinct s.id) as kids,
      (select count(*) from attendance a join students s2 on s2.id = a.student_id where s2.cls = s.cls and a.day >= v_from) as attend,
      (select coalesce(sum(l.amount), 0) from talent_logs l join students s3 on s3.id = l.student_id
        where s3.cls = s.cls and l.amount > 0 and (l.created_at at time zone 'Asia/Seoul')::date >= v_from) as talent
    from students s where coalesce(s.cls, '') <> '' group by s.cls) x), '[]'::json));
end $$;

-- ───────── 8) 칭찬 스티커 (선생님 → 학생, 집 앞 게시판에 붙어요) ─────────
create table if not exists public.stickers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.students(id) on delete cascade,
  kind text not null check (kind in ('star', 'heart', 'pray', 'bible', 'smile', 'crown')),
  note text not null default '' check (char_length(note) <= 30),
  teacher_name text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists stickers_owner_idx on public.stickers(owner_id, created_at desc);
alter table public.stickers enable row level security;

create or replace function public.sticker_give(p_token uuid, p_ids uuid[], p_kind text, p_note text) returns int
language plpgsql security definer set search_path = public as $$
declare v_t uuid := public._teacher_of(p_token); v_n int;
begin
  if v_t is null then raise exception '선생님만 스티커를 줄 수 있어요.'; end if;
  if p_kind not in ('star', 'heart', 'pray', 'bible', 'smile', 'crown') then raise exception '스티커를 다시 골라 주세요.'; end if;
  insert into stickers(owner_id, kind, note, teacher_name)
    select s.id, p_kind, left(btrim(coalesce(p_note, '')), 30), public._display_name(v_t) from students s where s.id = any(p_ids);
  get diagnostics v_n = row_count;
  return v_n;
end $$;

create or replace function public.sticker_delete(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public._teacher_of(p_token) is null then raise exception '선생님만 지울 수 있어요.'; end if;
  delete from stickers where id = p_id;
end $$;

-- ───────── 9) 마을 잠금 (예배·수업 시간) ─────────
-- settings.town_lock = {"slots":[{"d":0,"from":"11:00","to":"12:30"}], "until":"2026-12-20T03:00:00Z"}
create or replace function public._town_lock() returns json
language plpgsql security definer set search_path = public stable as $$
declare v jsonb; s jsonb; v_now timestamp := now() at time zone 'Asia/Seoul'; v_t text := to_char(now() at time zone 'Asia/Seoul', 'HH24:MI');
begin
  select value::jsonb into v from settings where key = 'town_lock';
  if v is null then return json_build_object('locked', false); end if;
  if v ? 'until' and (v ->> 'until')::timestamptz > now() then
    return json_build_object('locked', true, 'until', v ->> 'until', 'msg', coalesce(v ->> 'msg', ''));
  end if;
  for s in select * from jsonb_array_elements(coalesce(v -> 'slots', '[]'::jsonb)) loop
    if (s ->> 'd')::int = extract(dow from v_now)::int and v_t >= (s ->> 'from') and v_t < (s ->> 'to') then
      return json_build_object('locked', true, 'to', s ->> 'to', 'msg', coalesce(v ->> 'msg', ''));
    end if;
  end loop;
  return json_build_object('locked', false);
exception when others then
  return json_build_object('locked', false);
end $$;
revoke all on function public._town_lock() from public, anon, authenticated;

-- 학생 화면에서 잠금 확인 (선생님은 늘 열림)
create or replace function public.town_lock_state(p_token uuid) returns json
language plpgsql security definer set search_path = public stable as $$
declare p record;
begin
  select * into p from public._player(p_token);
  if p.pid is null then raise exception '다시 로그인해 주세요.'; end if;
  if p.kind = 'teacher' then return json_build_object('locked', false, 'teacher', true, 'state', public._town_lock()); end if;
  return public._town_lock();
end $$;

create or replace function public.town_lock_get(p_token uuid) returns json
language plpgsql security definer set search_path = public stable as $$
begin
  if public._teacher_of(p_token) is null then raise exception '선생님만 볼 수 있어요.'; end if;
  return json_build_object('conf', coalesce((select value::jsonb from settings where key = 'town_lock'), '{}'::jsonb), 'state', public._town_lock());
end $$;

-- p_slots: [{"d":0~6,"from":"HH:MM","to":"HH:MM"}], p_minutes: 지금부터 몇 분 잠글지 (0 = 지금 잠금 풀기)
create or replace function public.town_lock_set(p_token uuid, p_slots jsonb, p_minutes int, p_msg text) returns json
language plpgsql security definer set search_path = public as $$
declare s jsonb; v_slots jsonb := '[]'::jsonb; v_conf jsonb;
begin
  if public._teacher_of(p_token) is null then raise exception '선생님만 바꿀 수 있어요.'; end if;
  if jsonb_typeof(p_slots) = 'array' then
    if jsonb_array_length(p_slots) > 14 then raise exception '잠금 시간은 14개까지예요.'; end if;
    for s in select * from jsonb_array_elements(p_slots) loop
      if coalesce(s ->> 'd', '') ~ '^[0-6]$' and coalesce(s ->> 'from', '') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
         and coalesce(s ->> 'to', '') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and (s ->> 'from') < (s ->> 'to') then
        v_slots := v_slots || jsonb_build_array(jsonb_build_object('d', (s ->> 'd')::int, 'from', s ->> 'from', 'to', s ->> 'to'));
      end if;
    end loop;
  end if;
  v_conf := jsonb_build_object('slots', v_slots, 'msg', left(btrim(coalesce(p_msg, '')), 40));
  if p_minutes is not null and p_minutes > 0 then
    v_conf := v_conf || jsonb_build_object('until', to_char((now() + make_interval(mins => least(p_minutes, 600))) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'));
  end if;
  insert into settings(key, value) values ('town_lock', v_conf::text) on conflict (key) do update set value = excluded.value;
  return public._town_lock();
end $$;

-- ───────── 10) 새 마을 물건 ─────────
insert into public.village_shop(item, price) values
  ('flower_white', 1), ('hedge', 2), ('chick', 3), ('picnic', 4), ('big_tree', 4), ('fountain', 6)
on conflict (item) do update set price = excluded.price;

-- ───────── 방명록: 선생님은 직분까지 ─────────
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
    values (p_owner, p.pid, p.kind, public._display_name(p.pid), left(v_body, 100)) returning id into v_id;
  return v_id;
end $$;
update public.guestbook g set writer_name = t.name || ' ' || t.title
  from public.teachers t where g.writer_kind = 'teacher' and g.writer_id = t.id and g.writer_name = t.name;

-- ───────── 마을 불러오기 / 내 정보 (스티커·학년·잠금 추가) ─────────
create or replace function public._owner_info(p_id uuid) returns json
language sql security definer set search_path = public stable as $$
  select coalesce(
    (select json_build_object('id', s.id, 'kind', 'student', 'name', s.name, 'cls', s.cls, 'grade', s.grade) from students s where s.id = p_id),
    (select json_build_object('id', t.id, 'kind', 'teacher', 'name', t.name, 'title', t.title) from teachers t where t.id = p_id))
$$;
revoke all on function public._owner_info(uuid) from public, anon, authenticated;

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
    'bday', public._is_bday(p_owner),
    'stickers', coalesce((select json_agg(x order by x.created_at desc) from (
      select id, kind, note, teacher_name, created_at from stickers where owner_id = p_owner order by created_at desc limit 24) x), '[]'::json),
    'doodles', (select count(*) from doodles where owner_id = p_owner));
end $$;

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
    'attend_talent', public._setting_int('attend_talent', 2),
    'quiz', case when v_quiz.id is null then null else json_build_object('id', v_quiz.id, 'ref', v_quiz.ref, 'verse', v_quiz.verse) end,
    'quiz_done', v_quiz.id is not null and exists (select 1 from quiz_done where owner_id = p.pid and quiz_id = v_quiz.id),
    'quiz_talent', public._setting_int('quiz_talent', 2),
    'hearted', coalesce((select json_agg(owner_id) from village_hearts where giver_id = p.pid), '[]'::json),
    'bdays', coalesce((select json_agg(json_build_object('id', s.id, 'name', s.name, 'cls', s.cls)) from students s
      join birthdays b on b.owner_id = s.id where to_char(b.birth, 'MM-DD') = to_char(v_today, 'MM-DD')), '[]'::json),
    'lock', case when p.kind = 'teacher' then json_build_object('locked', false) else public._town_lock() end);
end $$;

-- ───────── 정리 (학생·선생님을 지우면 함께) ─────────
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
  delete from doodles where owner_id = old.id or writer_id = old.id;
  delete from prayers where writer_id = old.id;
  delete from prayer_amens where giver_id = old.id;
  delete from reports where reporter_id = old.id;
  return old;
end $$;

grant execute on function public.student_join(text,text,text,text), public.student_set_pw(uuid,text,text),
  public.town_set_grade(uuid,text), public.teacher_set_grade(uuid,uuid,text), public.teacher_students(uuid),
  public.town_attend(uuid), public.teacher_attendance(uuid,date), public.town_house_save(uuid,jsonb),
  public.doodle_list(uuid), public.doodle_add(uuid,uuid,int,text), public.doodle_delete(uuid,uuid),
  public.prayer_list(uuid), public.prayer_write(uuid,text,boolean), public.prayer_amen(uuid,uuid), public.prayer_delete(uuid,uuid),
  public.report_add(uuid,text,uuid,text), public.teacher_reports(uuid), public.report_resolve(uuid,text,uuid,boolean),
  public.class_ranking(uuid), public.sticker_give(uuid,uuid[],text,text), public.sticker_delete(uuid,uuid),
  public.town_lock_state(uuid), public.town_lock_get(uuid), public.town_lock_set(uuid,jsonb,int,text),
  public.guestbook_write(uuid,uuid,text), public.town_village(uuid), public.town_me(uuid) to anon, authenticated;
