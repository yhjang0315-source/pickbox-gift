-- pickbox v2: 모두 고른 뒤 방장이 한 번에 나눈다. 나누기 전에는 누가 무엇을 가졌는지에 대한 정보가 전혀 없다.
drop function if exists public.pb_join(text, text, text[]);
drop function if exists public.pb_me(text, uuid);
drop function if exists public.pb_room_info(text);
drop function if exists public.pb_create_room(text);
drop table if exists public.members;
drop table if exists public.rooms;

create table public.rooms (
  id text primary key,
  owner_token uuid not null default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 20),
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now(),
  assigned_at timestamptz,
  expires_at timestamptz not null default now() + interval '45 days'
);
create table public.members (
  id bigint generated always as identity primary key,
  room_id text not null references public.rooms(id) on delete cascade,
  token uuid not null default gen_random_uuid() unique,
  nickname text not null check (char_length(nickname) between 1 and 12),
  ranking text[] not null,
  budget_lo int not null check (budget_lo >= 0),
  budget_hi int check (budget_hi is null or budget_hi >= budget_lo),
  pick text,
  created_at timestamptz not null default now()
);
create unique index members_room_pick on public.members(room_id, pick) where pick is not null;
create index members_room on public.members(room_id);
-- 품목별 대략적인 가격대(원). src/lib/gift/gifts.ts 와 같아야 한다.
create table public.gifts (key text primary key, min int not null, max int not null, ord int not null);
insert into public.gifts(key, min, max, ord) values
  ('products-health-vitamins',30000,150000,1),('products-food-tea',20000,80000,2),('products-food-coffee',20000,60000,3),
  ('products-health-massage',50000,500000,4),('products-health-monitors',40000,200000,5),('products-health-sleep',30000,200000,6),
  ('products-home-bedding',30000,300000,7),('products-food-wine',20000,150000,8),('products-food-makgeolli',20000,100000,9),
  ('products-beauty-skincare',30000,200000,10),('products-beauty-fragrance',50000,300000,11),('products-fashion-bags',50000,1000000,12),
  ('products-fashion-watches',100000,1000000,13),('products-sports-camping',50000,400000,14),('products-home-appliances-small',50000,400000,15),
  ('products-home-air',100000,600000,16);
-- 남용 방지: 요청 IP별 최근 기록
create table public.hits (ip text not null, kind text not null, at timestamptz not null default now());
create index hits_ip on public.hits(ip, kind, at);
alter table public.rooms enable row level security;
alter table public.members enable row level security;
alter table public.gifts enable row level security;
alter table public.hits enable row level security;
revoke all on public.rooms, public.members, public.gifts, public.hits from anon, authenticated;

create or replace function public.pb_throttle(p_kind text, p_max int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_ip text := coalesce(nullif(split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1), ''), 'unknown');
begin
  if (select count(*) from public.hits where ip = v_ip and kind = p_kind and at > now() - interval '1 hour') >= p_max then
    raise exception 'too many requests';
  end if;
  insert into public.hits(ip, kind) values (v_ip, p_kind);
end $$;

create or replace function public.pb_check(p_ranking text[], p_lo int, p_hi int) returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_ranking is null or cardinality(p_ranking) not between 1 and 16
     or (select count(distinct x) from unnest(p_ranking) x) <> cardinality(p_ranking)
     or exists (select 1 from unnest(p_ranking) x where x not in (select key from public.gifts)) then
    raise exception 'bad ranking';
  end if;
  if p_lo is null or p_lo < 0 or (p_hi is not null and p_hi < p_lo) then raise exception 'bad budget'; end if;
end $$;

create or replace function public.pb_create_room(p_title text) returns json
language plpgsql security definer set search_path = '' as $$
declare r public.rooms;
begin
  perform public.pb_throttle('create', 10);
  p_title := btrim(coalesce(p_title, ''));
  if char_length(p_title) not between 1 and 20 then raise exception 'bad title'; end if;
  insert into public.rooms(id, title) values (encode(extensions.gen_random_bytes(10), 'hex'), p_title) returning * into r;
  return json_build_object('room', r.id, 'owner', r.owner_token);
end $$;

-- 인원 수와 상태만. 별명이나 품목은 돌려주지 않는다.
create or replace function public.pb_room_info(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('title', r.title, 'status', r.status, 'count', (select count(*) from public.members m where m.room_id = r.id))
  from public.rooms r where r.id = p_room and r.expires_at > now()
$$;

create or replace function public.pb_join(p_room text, p_nickname text, p_ranking text[], p_lo int, p_hi int) returns json
language plpgsql security definer set search_path = '' as $$
declare m public.members;
begin
  perform public.pb_throttle('join', 30);
  if not exists (select 1 from public.rooms where id = p_room and status = 'open' and expires_at > now()) then raise exception 'room closed'; end if;
  p_nickname := btrim(coalesce(p_nickname, ''));
  if char_length(p_nickname) not between 1 and 12 then raise exception 'bad nickname'; end if;
  perform public.pb_check(p_ranking, p_lo, p_hi);
  perform pg_advisory_xact_lock(hashtext(p_room));
  if (select count(*) from public.members where room_id = p_room) >= 12 then raise exception 'room full'; end if;
  insert into public.members(room_id, nickname, ranking, budget_lo, budget_hi) values (p_room, p_nickname, p_ranking, p_lo, p_hi) returning * into m;
  return json_build_object('token', m.token);
end $$;

create or replace function public.pb_update(p_room text, p_token uuid, p_nickname text, p_ranking text[], p_lo int, p_hi int) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.rooms where id = p_room and status = 'open' and expires_at > now()) then raise exception 'room closed'; end if;
  p_nickname := btrim(coalesce(p_nickname, ''));
  if char_length(p_nickname) not between 1 and 12 then raise exception 'bad nickname'; end if;
  perform public.pb_check(p_ranking, p_lo, p_hi);
  update public.members set nickname = p_nickname, ranking = p_ranking, budget_lo = p_lo, budget_hi = p_hi where room_id = p_room and token = p_token;
  return found;
end $$;

-- 내 기록. 품목은 나눈 뒤에만 보인다.
create or replace function public.pb_me(p_room text, p_token uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('nickname', m.nickname, 'ranking', m.ranking, 'lo', m.budget_lo, 'hi', m.budget_hi,
    'status', r.status, 'pick', case when r.status = 'done' then m.pick end)
  from public.members m join public.rooms r on r.id = m.room_id
  where m.room_id = p_room and m.token = p_token and r.expires_at > now()
$$;

create or replace function public.pb_leave(p_room text, p_token uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.members m using public.rooms r
  where m.room_id = p_room and m.token = p_token and r.id = m.room_id and r.status = 'open';
  return found;
end $$;

-- 방장이 나누기: 무작위 순서로 한 명씩, 자기 순위 중 예산 안이고 아직 안 나간 품목. 없으면 예산 안의 남은 품목, 그래도 없으면 남은 아무 품목.
create or replace function public.pb_assign(p_room text, p_owner uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare m record; k text; chosen text; n int := 0;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  for m in select * from public.members where room_id = p_room order by random() loop
    chosen := null;
    foreach k in array m.ranking loop
      if exists (select 1 from public.gifts g where g.key = k and g.max >= m.budget_lo and (m.budget_hi is null or g.min <= m.budget_hi))
         and not exists (select 1 from public.members x where x.room_id = p_room and x.pick = k) then chosen := k; exit; end if;
    end loop;
    if chosen is null then
      select g.key into chosen from public.gifts g
      where not exists (select 1 from public.members x where x.room_id = p_room and x.pick = g.key)
      order by (g.max >= m.budget_lo and (m.budget_hi is null or g.min <= m.budget_hi)) desc, g.ord limit 1;
    end if;
    update public.members set pick = chosen where id = m.id;
    n := n + 1;
  end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $$;

create or replace function public.pb_delete_room(p_room text, p_owner uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.rooms where id = p_room and owner_token = p_owner;
  return found;
end $$;

create or replace function public.pb_cleanup() returns void
language sql security definer set search_path = '' as $$
  delete from public.rooms where expires_at < now();
  delete from public.hits where at < now() - interval '1 day';
$$;

revoke all on function public.pb_throttle(text, int), public.pb_check(text[], int, int), public.pb_cleanup(),
  public.pb_create_room(text), public.pb_room_info(text), public.pb_join(text, text, text[], int, int),
  public.pb_update(text, uuid, text, text[], int, int), public.pb_me(text, uuid), public.pb_leave(text, uuid),
  public.pb_assign(text, uuid), public.pb_delete_room(text, uuid) from public, anon, authenticated;
grant execute on function public.pb_create_room(text), public.pb_room_info(text), public.pb_join(text, text, text[], int, int),
  public.pb_update(text, uuid, text, text[], int, int), public.pb_me(text, uuid), public.pb_leave(text, uuid),
  public.pb_assign(text, uuid), public.pb_delete_room(text, uuid) to anon;
drop function if exists public.pb_gift_keys();
