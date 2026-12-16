-- 우리 마을 꾸미기 (Supabase SQL Editor에 붙여 넣고 Run)
-- 학생이 모은 달란트로 마을 물건을 사서 자기 마을에 놓아요.

-- 1) 상점 물건과 가격 (가격을 바꾸려면 여기 숫자만 고치고 다시 Run)
create table if not exists public.village_shop (
  item text primary key,
  price int not null check (price between 0 and 1000)
);
insert into public.village_shop(item, price) values
  ('flower_red', 1), ('flower_yellow', 1), ('grass', 1), ('path', 1), ('fence', 1),
  ('bush', 2), ('tree', 2), ('mailbox', 2), ('rock', 1),
  ('apple_tree', 3), ('bench', 3), ('lamp', 3),
  ('pond', 4), ('tent', 5), ('house', 8), ('chapel', 12)
on conflict (item) do update set price = excluded.price;

-- 2) 학생이 산 물건 (x, y가 비어 있으면 가방 속에 있는 물건)
create table if not exists public.village_items (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  item text not null references public.village_shop(item),
  price int not null,
  x int check (x between 0 and 5),
  y int check (y between 0 and 7),
  created_at timestamptz not null default now(),
  check ((x is null) = (y is null))
);
create index if not exists village_items_student_idx on public.village_items(student_id);
create unique index if not exists village_items_spot on public.village_items(student_id, x, y) where x is not null;

alter table public.village_shop enable row level security;
alter table public.village_items enable row level security;
drop policy if exists "shop readable" on public.village_shop;
create policy "shop readable" on public.village_shop for select to anon, authenticated using (true);
drop policy if exists "village readable" on public.village_items;
create policy "village readable" on public.village_items for select to anon, authenticated using (true);
grant select on public.village_shop, public.village_items to anon, authenticated;

-- 남은 달란트 = 받은 달란트 합계 - 마을 물건 산 값
create or replace function public.village_balance(p_student uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select sum(amount) from talent_logs where student_id = p_student), 0)::int
       - coalesce((select sum(price) from village_items where student_id = p_student), 0)::int
$$;

-- 물건 사기: 가방에 들어가요
create or replace function public.village_buy(p_student uuid, p_item text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_price int; v_id uuid;
begin
  if not exists (select 1 from students where id = p_student) then raise exception '다시 로그인해 주세요.'; end if;
  perform pg_advisory_xact_lock(hashtext(p_student::text));
  select price into v_price from village_shop where item = p_item;
  if v_price is null then raise exception '상점에 없는 물건이에요.'; end if;
  if (select count(*) from village_items where student_id = p_student) >= 200 then raise exception '물건이 너무 많아요.'; end if;
  if public.village_balance(p_student) < v_price then raise exception '달란트가 모자라요.'; end if;
  insert into village_items(student_id, item, price) values (p_student, p_item, v_price) returning id into v_id;
  return v_id;
end $$;

-- 물건 놓기 / 옮기기 / 가방에 넣기 (x, y를 비우면 가방으로)
create or replace function public.village_place(p_student uuid, p_id uuid, p_x int, p_y int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if (p_x is null) <> (p_y is null) then raise exception '자리를 다시 골라 주세요.'; end if;
  if p_x is not null and exists (select 1 from village_items where student_id = p_student and x = p_x and y = p_y and id <> p_id) then
    raise exception '거기엔 벌써 물건이 있어요.';
  end if;
  update village_items set x = p_x, y = p_y where id = p_id and student_id = p_student;
  if not found then raise exception '물건을 찾지 못했어요.'; end if;
end $$;

grant execute on function public.village_balance(uuid), public.village_buy(uuid, text),
  public.village_place(uuid, uuid, int, int) to anon, authenticated;
