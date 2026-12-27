-- supabase/migrations의 파일을 번호 순서대로 이어 붙인 것. 새 프로젝트에 이 파일 하나만 실행하면 된다. 다시 만들기: npm run sql

-- 0001_pickbox.sql
-- pickbox: 선물 방과 참여자. 표는 직접 읽을 수 없고(RLS, 정책 없음) 아래 함수로만 다룬다.
-- 다른 사람이 어떤 품목을 받았는지는 어떤 함수도 돌려주지 않는다.
create table public.rooms (
  id text primary key,
  owner_token uuid not null default gen_random_uuid(),
  recipient text not null check (char_length(recipient) between 1 and 20),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '45 days'
);
create table public.members (
  id bigint generated always as identity primary key,
  room_id text not null references public.rooms(id) on delete cascade,
  token uuid not null default gen_random_uuid() unique,
  nickname text not null check (char_length(nickname) between 1 and 12),
  ranking text[] not null,
  pick text,
  created_at timestamptz not null default now()
);
create unique index members_room_pick on public.members(room_id, pick) where pick is not null;
create index members_room on public.members(room_id);
alter table public.rooms enable row level security;
alter table public.members enable row level security;
revoke all on public.rooms, public.members from anon, authenticated;

create or replace function public.pb_gift_keys() returns text[] language sql immutable set search_path = '' as $$
  select array['products-health-vitamins','products-food-tea','products-food-coffee','products-health-massage',
    'products-health-monitors','products-health-sleep','products-home-bedding','products-food-wine',
    'products-food-makgeolli','products-beauty-skincare','products-beauty-fragrance','products-fashion-bags',
    'products-fashion-watches','products-sports-camping','products-home-appliances-small','products-home-air']
$$;

create or replace function public.pb_create_room(p_recipient text) returns json
language plpgsql security definer set search_path = '' as $$
declare r public.rooms;
begin
  delete from public.rooms where expires_at < now();
  p_recipient := btrim(coalesce(p_recipient, ''));
  if char_length(p_recipient) not between 1 and 20 then raise exception 'bad recipient'; end if;
  insert into public.rooms(id, recipient) values (encode(extensions.gen_random_bytes(6), 'hex'), p_recipient) returning * into r;
  return json_build_object('room', r.id, 'owner', r.owner_token);
end $$;

create or replace function public.pb_room_info(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('recipient', r.recipient, 'expires_at', r.expires_at,
    'nicknames', coalesce((select json_agg(m.nickname order by m.created_at) from public.members m where m.room_id = r.id), '[]'::json))
  from public.rooms r where r.id = p_room and r.expires_at > now()
$$;

create or replace function public.pb_join(p_room text, p_nickname text, p_ranking text[]) returns json
language plpgsql security definer set search_path = '' as $$
declare k text; chosen text; m public.members;
begin
  if not exists (select 1 from public.rooms where id = p_room and expires_at > now()) then raise exception 'no room'; end if;
  p_nickname := btrim(coalesce(p_nickname, ''));
  if char_length(p_nickname) not between 1 and 12 then raise exception 'bad nickname'; end if;
  if p_ranking is null or cardinality(p_ranking) not between 1 and 16 or not (p_ranking <@ public.pb_gift_keys()) then raise exception 'bad ranking'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  if (select count(*) from public.members where room_id = p_room) >= 12 then raise exception 'room full'; end if;
  foreach k in array p_ranking loop
    if not exists (select 1 from public.members where room_id = p_room and pick = k) then chosen := k; exit; end if;
  end loop;
  insert into public.members(room_id, nickname, ranking, pick) values (p_room, p_nickname, p_ranking, chosen) returning * into m;
  return json_build_object('token', m.token, 'pick', m.pick);
end $$;

create or replace function public.pb_me(p_room text, p_token uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('nickname', m.nickname, 'pick', m.pick, 'ranking', m.ranking)
  from public.members m join public.rooms r on r.id = m.room_id
  where m.room_id = p_room and m.token = p_token and r.expires_at > now()
$$;

create or replace function public.pb_leave(p_room text, p_token uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.members where room_id = p_room and token = p_token;
  return found;
end $$;

create or replace function public.pb_delete_room(p_room text, p_owner uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.rooms where id = p_room and owner_token = p_owner;
  return found;
end $$;

revoke all on function public.pb_gift_keys(), public.pb_create_room(text), public.pb_room_info(text), public.pb_join(text, text, text[]),
  public.pb_me(text, uuid), public.pb_leave(text, uuid), public.pb_delete_room(text, uuid) from public;
grant execute on function public.pb_create_room(text), public.pb_room_info(text), public.pb_join(text, text, text[]),
  public.pb_me(text, uuid), public.pb_leave(text, uuid), public.pb_delete_room(text, uuid) to anon;

-- 0002_pickbox_batch.sql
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

-- 0003_owner_info.sql
-- 방장에게만 누가 골랐는지(별명) 보여 준다. 품목은 보이지 않는다.
create or replace function public.pb_owner_info(p_room text, p_owner uuid) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(m.nickname order by m.created_at), '[]'::json)
  from public.members m join public.rooms r on r.id = m.room_id
  where r.id = p_room and r.owner_token = p_owner
$$;
revoke all on function public.pb_owner_info(text, uuid) from public, anon, authenticated;
grant execute on function public.pb_owner_info(text, uuid) to anon;

-- 0004_result.sql
-- 나누기가 끝난 방에서만, 방 링크를 가진 가족에게 누가 무엇을 맡았는지 보여 준다(산 물건이 겹치지 않게 서로 확인).
create or replace function public.pb_result(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('nickname', m.nickname, 'pick', m.pick) order by m.created_at), '[]'::json)
  from public.members m join public.rooms r on r.id = m.room_id
  where r.id = p_room and r.status = 'done' and r.expires_at > now()
$$;
revoke all on function public.pb_result(text) from public, anon, authenticated;
grant execute on function public.pb_result(text) to anon;

-- 0005_fair_assign.sql
-- 공정한 나누기: 무작위 순서 300가지를 시도해 "받은 순위의 합"이 가장 작고, 같으면 가장 나쁜 순위가 가장 좋은 배정을 고른다.
-- 순위 안에서 못 받은 사람은 남은 품목 중 예산 안이고 AI 합의가 강한 품목(gifts.ai: 대표 브랜드 3개가 받은 AI 표 수)으로 채운다.
alter table public.gifts add column if not exists ai int not null default 0;
update public.gifts g set ai = v.ai from (values
  ('products-health-vitamins',16),('products-food-tea',15),('products-food-coffee',16),('products-health-massage',17),
  ('products-health-monitors',18),('products-health-sleep',13),('products-home-bedding',16),('products-food-wine',14),
  ('products-food-makgeolli',17),('products-beauty-skincare',18),('products-beauty-fragrance',13),('products-fashion-bags',17),
  ('products-fashion-watches',18),('products-sports-camping',16),('products-home-appliances-small',14),('products-home-air',18)
) as v(key, ai) where g.key = v.key;

create or replace function public.pb_assign(p_room text, p_owner uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  ids bigint[]; rks jsonb; fits jsonb; keys text[]; n int;
  perm int[]; taken text[]; asg text[]; cost int; worst int; best_cost int; best_worst int; best text[];
  i int; j int; k text; chosen text; r int; t int;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  select array_agg(m.id order by m.id), jsonb_agg(to_jsonb(m.ranking) order by m.id),
         jsonb_agg((select coalesce(jsonb_agg(g.key), '[]'::jsonb) from public.gifts g where g.max >= m.budget_lo and (m.budget_hi is null or g.min <= m.budget_hi)) order by m.id)
    into ids, rks, fits from public.members m where m.room_id = p_room;
  n := coalesce(array_length(ids, 1), 0);
  if n = 0 then raise exception 'empty room'; end if;
  select array_agg(key order by ai desc, ord) into keys from public.gifts;
  for t in 1..300 loop
    select array_agg(x order by random()) into perm from generate_series(1, n) x;
    taken := '{}'; asg := array_fill(null::text, array[n]); cost := 0; worst := 0;
    foreach i in array perm loop
      for j in 0 .. jsonb_array_length(rks->(i-1)) - 1 loop
        k := rks->(i-1)->>j;
        if (fits->(i-1)) ? k and not (k = any(taken)) then asg[i] := k; taken := taken || k; cost := cost + j + 1; worst := greatest(worst, j + 1); exit; end if;
      end loop;
    end loop;
    foreach i in array perm loop
      if asg[i] is null then
        chosen := null;
        foreach k in array keys loop
          if not (k = any(taken)) and (fits->(i-1)) ? k then chosen := k; exit; end if;
        end loop;
        r := 20;
        if chosen is null then
          foreach k in array keys loop if not (k = any(taken)) then chosen := k; exit; end if; end loop;
          r := 30;
        end if;
        asg[i] := chosen; taken := taken || chosen; cost := cost + r; worst := greatest(worst, r);
      end if;
    end loop;
    if best is null or cost < best_cost or (cost = best_cost and worst < best_worst) then
      best := asg; best_cost := cost; best_worst := worst;
    end if;
  end loop;
  for i in 1..n loop update public.members set pick = best[i] where id = ids[i]; end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $$;

-- 결과에 각자 몇 순위를 받았는지도(순위에 없으면 null)
create or replace function public.pb_result(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('nickname', m.nickname, 'pick', m.pick, 'rank', array_position(m.ranking, m.pick)) order by m.created_at), '[]'::json)
  from public.members m join public.rooms r on r.id = m.room_id
  where r.id = p_room and r.status = 'done' and r.expires_at > now()
$$;

-- 0006_expected.sql
-- 방장이 "가족 몇 명이 고를지"를 정하면 "4명 중 3명 골랐어요"로 보여 준다.
alter table public.rooms add column if not exists expected int check (expected is null or expected between 2 and 12);
create or replace function public.pb_set_expected(p_room text, p_owner uuid, p_n int) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_n is not null and p_n not between 2 and 12 then raise exception 'bad number'; end if;
  update public.rooms set expected = p_n where id = p_room and owner_token = p_owner and status = 'open';
  return found;
end $$;
create or replace function public.pb_room_info(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('title', r.title, 'status', r.status, 'expected', r.expected, 'count', (select count(*) from public.members m where m.room_id = r.id))
  from public.rooms r where r.id = p_room and r.expires_at > now()
$$;
revoke all on function public.pb_set_expected(text, uuid, int) from public, anon, authenticated;
grant execute on function public.pb_set_expected(text, uuid, int) to anon;

-- 0007_monitors.sql
-- 건강 측정기: 연속혈당측정기(의료용)를 선물 추천에서 빼면서 AI 합의 점수도 다시 계산한 값으로
update public.gifts set ai = 9 where key = 'products-health-monitors';

-- 0008_bought.sql
-- 나눈 뒤 각자 "샀어요"를 표시하면 가족 결과에 보인다(누가 아직 안 샀는지 확인용)
alter table public.members add column if not exists bought boolean not null default false;
create or replace function public.pb_set_bought(p_room text, p_token uuid, p_b boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.members m set bought = p_b from public.rooms r
   where m.room_id = r.id and r.id = p_room and m.token = p_token and r.status = 'done';
  return found;
end $$;
create or replace function public.pb_result(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('nickname', m.nickname, 'pick', m.pick, 'rank', array_position(m.ranking, m.pick), 'bought', m.bought, 'first', m.ranking[1]) order by m.created_at), '[]'::json)
  from public.members m join public.rooms r on r.id = m.room_id
  where r.id = p_room and r.status = 'done' and r.expires_at > now()
$$;
revoke all on function public.pb_set_bought(text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.pb_set_bought(text, uuid, boolean) to anon;
create or replace function public.pb_me(p_room text, p_token uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('nickname', m.nickname, 'ranking', m.ranking, 'lo', m.budget_lo, 'hi', m.budget_hi,
    'status', r.status, 'pick', case when r.status = 'done' then m.pick end, 'bought', m.bought)
  from public.members m join public.rooms r on r.id = m.room_id
  where m.room_id = p_room and m.token = p_token and r.expires_at > now()
$$;

-- 0009_overlap_only.sql
-- 개인별 1순위는 내려보내지 않고, 1순위가 겹친 품목과 개수만 따로 돌려준다
create or replace function public.pb_result(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('nickname', m.nickname, 'pick', m.pick, 'rank', array_position(m.ranking, m.pick), 'bought', m.bought) order by m.created_at), '[]'::json)
  from public.members m join public.rooms r on r.id = m.room_id
  where r.id = p_room and r.status = 'done' and r.expires_at > now()
$$;
create or replace function public.pb_overlap(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('key', t.k, 'n', t.n) order by t.n desc, t.k), '[]'::json)
  from (select m.ranking[1] as k, count(*) as n from public.members m join public.rooms r on r.id = m.room_id
        where r.id = p_room and r.status = 'done' and r.expires_at > now() group by 1 having count(*) > 1) t
$$;
revoke all on function public.pb_overlap(text) from public, anon, authenticated;
grant execute on function public.pb_overlap(text) to anon;

-- 0010_clues.sql
-- 품목 대신 "부모님에게서 눈치챈 단서"를 고른다. 단서 하나가 GenRank 질문 하나와 이어진다(src/lib/gift/clues.ts).
-- 예전 품목 행은 지우지 않고 active=false로만 둔다(이미 만든 방이 그대로 열리도록).
alter table public.gifts add column if not exists active boolean not null default false;
insert into public.gifts(key, min, max, ord, ai, active) values
  ('c-neck',50000,200000,1,6,true),
  ('c-calf',50000,300000,2,6,true),
  ('c-sleep',30000,200000,3,10,true),
  ('c-light',10000,40000,4,6,true),
  ('c-pillow',30000,150000,5,4,true),
  ('c-warm',100000,400000,6,17,true),
  ('c-hot',50000,200000,7,5,true),
  ('c-tea',20000,80000,8,6,true),
  ('c-herb',10000,40000,9,8,true),
  ('c-coffee',20000,50000,10,12,true),
  ('c-wine',30000,100000,11,4,true),
  ('c-makgeolli',20000,50000,12,18,true),
  ('c-ginseng',50000,200000,13,11,true),
  ('c-vitamin',30000,150000,14,9,true),
  ('c-quilt',100000,500000,15,13,true),
  ('c-fruit',100000,500000,16,11,true),
  ('c-fry',80000,300000,17,6,true),
  ('c-garbage',200000,800000,18,11,true),
  ('c-damp',200000,600000,19,15,true),
  ('c-dust',200000,800000,20,10,true),
  ('c-hike',100000,300000,21,4,true),
  ('c-bag',30000,150000,22,4,true),
  ('c-skin',30000,200000,23,9,true),
  ('c-scent',50000,300000,24,10,true)
on conflict (key) do update set min = excluded.min, max = excluded.max, ord = excluded.ord, ai = excluded.ai, active = true;

-- 나누기: 가족이 모은 단서에서 한 사람에 하나씩. 무작위 순서 300가지를 해 보고 점수 합이 가장 작은 것을 고른다.
--   내가 고른 단서 = 내 순위(1~6), 다른 가족만 고른 단서 = 7, 아무도 안 고른 것 = 20에서 AI 답이 모이는 정도를 뺀 값
--   여러 명이 고른 단서는 한 명당 1점씩 먼저, 예산 밖이면 40점 뒤로
create or replace function public.pb_assign(p_room text, p_owner uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  ids bigint[]; keys text[]; c real[]; n int; m int;
  perm int[]; taken boolean[]; asg int[]; best int[]; cost real; best_cost real;
  i int; j int; t int; bj int; bc real; v real;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  select array_agg(id order by id) into ids from public.members where room_id = p_room;
  n := coalesce(array_length(ids, 1), 0);
  if n = 0 then raise exception 'empty room'; end if;
  select array_agg(g.key order by g.ai desc, g.ord) into keys from public.gifts g
   where g.active or exists (select 1 from public.members x where x.room_id = p_room and g.key = any(x.ranking));
  m := array_length(keys, 1);
  select array_agg(
      case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6) when vt.n > 0 then 7 else 20 - g.ai / 6.0 end
      - greatest(vt.n - 1, 0)
      + case when g.max >= x.budget_lo and (x.budget_hi is null or g.min <= x.budget_hi) then 0 else 40 end
      order by x.id, g.ai desc, g.ord)::real[] into c
    from public.members x cross join public.gifts g
    cross join lateral (select count(*) as n from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
   where x.room_id = p_room and g.key = any(keys);
  for t in 1..300 loop
    select array_agg(s order by random()) into perm from generate_series(1, n) s;
    taken := array_fill(false, array[m]); asg := array_fill(0, array[n]); cost := 0;
    foreach i in array perm loop
      bj := 0; bc := 1e9;
      for j in 1..m loop
        if not taken[j] then
          v := c[(i - 1) * m + j];
          if v < bc then bc := v; bj := j; end if;
        end if;
      end loop;
      taken[bj] := true; asg[i] := bj; cost := cost + bc;
    end loop;
    if best is null or cost < best_cost then best := asg; best_cost := cost; end if;
  end loop;
  for i in 1..n loop update public.members set pick = keys[best[i]] where id = ids[i]; end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $$;

-- 가족 결과: 담당 단서와 그 단서를 고른 사람 수(누가 골랐는지는 내려보내지 않는다)
create or replace function public.pb_result(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('nickname', m.nickname, 'pick', m.pick, 'bought', m.bought,
    'votes', (select count(*) from public.members y where y.room_id = p_room and m.pick = any(y.ranking))) order by m.created_at), '[]'::json)
  from public.members m join public.rooms r on r.id = m.room_id
  where r.id = p_room and r.status = 'done' and r.expires_at > now()
$$;
-- 가족이 모은 단서 전체: 이름 없이 몇 명이 골랐는지만
create or replace function public.pb_clues(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('key', t.k, 'n', t.n) order by t.n desc, t.k), '[]'::json)
  from (select k, count(*) as n from public.members m join public.rooms r on r.id = m.room_id, unnest(m.ranking) k
        where r.id = p_room and r.status = 'done' and r.expires_at > now() group by k) t
$$;
revoke all on function public.pb_clues(text) from public, anon, authenticated;
grant execute on function public.pb_clues(text) to anon;

-- 0011_clue_weights.sql
-- 단서표의 ai 값을 4주 반복 측정(24번 중 나온 횟수) 기준으로 바꾼다. src/lib/gift/clues.ts의 clueStrength와 같아야 한다.
insert into public.gifts(key, min, max, ord, ai, active) values
  ('c-neck',50000,200000,1,7,true),
  ('c-calf',50000,300000,2,8,true),
  ('c-sleep',50000,300000,3,8,true),
  ('c-light',10000,40000,4,6,true),
  ('c-pillow',30000,150000,5,3,true),
  ('c-warm',100000,400000,6,17,true),
  ('c-hot',50000,200000,7,4,true),
  ('c-tea',20000,80000,8,7,true),
  ('c-herb',10000,40000,9,8,true),
  ('c-coffee',20000,50000,10,13,true),
  ('c-wine',30000,100000,11,4,true),
  ('c-makgeolli',20000,50000,12,16,true),
  ('c-ginseng',50000,200000,13,10,true),
  ('c-vitamin',30000,150000,14,8,true),
  ('c-quilt',100000,500000,15,13,true),
  ('c-fruit',100000,500000,16,11,true),
  ('c-fry',80000,300000,17,6,true),
  ('c-garbage',200000,800000,18,9,true),
  ('c-damp',200000,600000,19,13,true),
  ('c-dust',200000,800000,20,7,true),
  ('c-hike',100000,300000,21,3,true),
  ('c-bag',30000,150000,22,4,true),
  ('c-skin',30000,200000,23,9,true),
  ('c-scent',50000,300000,24,9,true)
on conflict (key) do update set min = excluded.min, max = excluded.max, ord = excluded.ord, ai = excluded.ai, active = true;

-- 점수(작을수록 먼저): 내가 고른 단서 = 내 순서(1~6), 다른 가족만 고른 단서 = 7, 아무도 안 고른 것 = 20
--   여러 명이 고르면 한 명당 1점, AI 답이 또렷하면 최대 1.5점 먼저
--   예산보다 비싸면 40점 뒤로, 예산보다 싸면 2점만 뒤로(가족이 눈치챈 단서가 먼저)
create or replace function public.pb_assign(p_room text, p_owner uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  ids bigint[]; keys text[]; c real[]; n int; m int;
  perm int[]; taken boolean[]; asg int[]; best int[]; cost real; best_cost real;
  i int; j int; t int; bj int; bc real; v real;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  select array_agg(id order by id) into ids from public.members where room_id = p_room;
  n := coalesce(array_length(ids, 1), 0);
  if n = 0 then raise exception 'empty room'; end if;
  select array_agg(g.key order by g.ai desc, g.ord) into keys from public.gifts g
   where g.active or exists (select 1 from public.members x where x.room_id = p_room and g.key = any(x.ranking));
  m := array_length(keys, 1);
  select array_agg(
      case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6) when vt.n > 0 then 7 else 20 end
      - greatest(vt.n - 1, 0) - g.ai / 12.0
      + case when g.min > x.budget_hi then 40 when g.max < x.budget_lo then 2 else 0 end
      order by x.id, g.ai desc, g.ord)::real[] into c
    from public.members x cross join public.gifts g
    cross join lateral (select count(*) as n from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
   where x.room_id = p_room and g.key = any(keys);
  for t in 1..300 loop
    select array_agg(s order by random()) into perm from generate_series(1, n) s;
    taken := array_fill(false, array[m]); asg := array_fill(0, array[n]); cost := 0;
    foreach i in array perm loop
      bj := 0; bc := 1e9;
      for j in 1..m loop
        if not taken[j] then
          v := c[(i - 1) * m + j];
          if v < bc then bc := v; bj := j; end if;
        end if;
      end loop;
      taken[bj] := true; asg[i] := bj; cost := cost + bc;
    end loop;
    if best is null or cost < best_cost then best := asg; best_cost := cost; end if;
  end loop;
  for i in 1..n loop update public.members set pick = keys[best[i]] where id = ids[i]; end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $$;

-- 0012_clue_handover.sql
-- 부모님과 안 맞는 질문(1인 가구용 음식물처리기)을 빼고 단서표를 맞춘다. src/lib/gift/clues.ts와 같아야 한다.
update public.gifts set active = false where key = 'c-garbage';
insert into public.gifts(key, min, max, ord, ai, active) values
  ('c-neck',50000,200000,1,7,true),
  ('c-calf',50000,300000,2,8,true),
  ('c-sleep',50000,300000,3,8,true),
  ('c-light',10000,40000,4,6,true),
  ('c-pillow',30000,150000,5,8,true),
  ('c-warm',100000,400000,6,17,true),
  ('c-hot',50000,200000,7,4,true),
  ('c-tea',20000,80000,8,7,true),
  ('c-herb',10000,40000,9,8,true),
  ('c-coffee',20000,50000,10,13,true),
  ('c-wine',30000,100000,11,4,true),
  ('c-makgeolli',20000,50000,12,16,true),
  ('c-ginseng',50000,200000,13,10,true),
  ('c-vitamin',30000,150000,14,8,true),
  ('c-quilt',100000,500000,15,13,true),
  ('c-fruit',100000,500000,16,11,true),
  ('c-fry',80000,300000,17,6,true),
  ('c-damp',200000,600000,18,13,true),
  ('c-dust',200000,800000,19,7,true),
  ('c-hike',100000,300000,20,3,true),
  ('c-chair',50000,200000,21,6,true),
  ('c-bag',30000,150000,22,4,true),
  ('c-skin',30000,200000,23,9,true),
  ('c-scent',50000,300000,24,9,true)
on conflict (key) do update set min = excluded.min, max = excluded.max, ord = excluded.ord, ai = excluded.ai, active = true;

-- 점수(작을수록 먼저): 내가 고른 단서 = 내 순서(1~6), 다른 가족만 고른 단서 = 7(누른 가족 모두에게 비싸면 2), 아무도 안 고른 것 = 20
--   여러 명이 고르면 한 명당 1점, AI 답이 또렷하면 최대 2점쯤 먼저
--   예산보다 비싸면 40점 뒤로, 예산보다 싸면 2점만 뒤로(가족이 눈치챈 단서가 먼저)
create or replace function public.pb_assign(p_room text, p_owner uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  ids bigint[]; keys text[]; c real[]; n int; m int;
  perm int[]; taken boolean[]; asg int[]; best int[]; cost real; best_cost real;
  i int; j int; t int; bj int; bc real; v real;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  select array_agg(id order by id) into ids from public.members where room_id = p_room;
  n := coalesce(array_length(ids, 1), 0);
  if n = 0 then raise exception 'empty room'; end if;
  select array_agg(g.key order by g.ai desc, g.ord) into keys from public.gifts g
   where g.active or exists (select 1 from public.members x where x.room_id = p_room and g.key = any(x.ranking));
  m := array_length(keys, 1);
  select array_agg(
      case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6) when vt.poor then 2 when vt.n > 0 then 7 else 20 end
      - greatest(vt.n - 1, 0) - g.ai / 8.0
      + case when g.min > x.budget_hi then 40 when g.max < x.budget_lo then 2 else 0 end
      order by x.id, g.ai desc, g.ord)::real[] into c
    from public.members x cross join public.gifts g
    -- poor: 이 단서를 누른 가족 모두에게 예산보다 비쌈 → 예산이 되는 다른 가족에게 먼저 넘긴다
    cross join lateral (select count(*) as n, bool_and(g.min > coalesce(y.budget_hi, 2000000000)) as poor from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
   where x.room_id = p_room and g.key = any(keys);
  for t in 1..300 loop
    select array_agg(s order by random()) into perm from generate_series(1, n) s;
    taken := array_fill(false, array[m]); asg := array_fill(0, array[n]); cost := 0;
    foreach i in array perm loop
      bj := 0; bc := 1e9;
      for j in 1..m loop
        if not taken[j] then
          v := c[(i - 1) * m + j];
          if v < bc then bc := v; bj := j; end if;
        end if;
      end loop;
      taken[bj] := true; asg[i] := bj; cost := cost + bc;
    end loop;
    if best is null or cost < best_cost then best := asg; best_cost := cost; end if;
  end loop;
  for i in 1..n loop update public.members set pick = keys[best[i]] where id = ids[i]; end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $$;

-- 0013_fair_reasons.sql
-- 예산 상한과 최저가가 같은 경우(5만 원 상한, 5만 원부터)는 예산 밖으로 본다.
-- 누른 가족 모두에게 비싼 단서는, 내 예산에 맞는 내 단서가 없는 가족에게만 먼저 넘긴다.
-- src/pages/r.astro의 "왜 이걸 맡았는지"가 같은 점수를 쓰므로 함께 고쳐야 한다.
create or replace function public.pb_assign(p_room text, p_owner uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  ids bigint[]; keys text[]; c real[]; n int; m int;
  perm int[]; taken boolean[]; asg int[]; best int[]; cost real; best_cost real;
  i int; j int; t int; bj int; bc real; v real;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  select array_agg(id order by id) into ids from public.members where room_id = p_room;
  n := coalesce(array_length(ids, 1), 0);
  if n = 0 then raise exception 'empty room'; end if;
  select array_agg(g.key order by g.ai desc, g.ord) into keys from public.gifts g
   where g.active or exists (select 1 from public.members x where x.room_id = p_room and g.key = any(x.ranking));
  m := array_length(keys, 1);
  select array_agg(
      case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6) when vt.poor and not own.fits then 2 when vt.n > 0 then 7 else 20 end
      - greatest(vt.n - 1, 0) - g.ai / 8.0
      + case when g.min >= x.budget_hi then 40 when g.max < x.budget_lo then 2 else 0 end
      order by x.id, g.ai desc, g.ord)::real[] into c
    from public.members x cross join public.gifts g
    -- poor: 이 단서를 누른 가족 모두에게 예산보다 비쌈 → 예산이 되는 다른 가족에게 먼저 넘긴다
    cross join lateral (select count(*) as n, bool_and(g.min >= coalesce(y.budget_hi, 2000000000)) as poor from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
    -- own.fits: 내가 누른 단서 중 내 예산에 맞는 게 하나라도 있는가(있으면 남의 비싼 단서를 떠맡지 않는다)
    cross join lateral (select exists (select 1 from public.gifts h where h.key = any(x.ranking) and h.max >= x.budget_lo and (x.budget_hi is null or h.min < x.budget_hi)) as fits) own
   where x.room_id = p_room and g.key = any(keys);
  for t in 1..300 loop
    select array_agg(s order by random()) into perm from generate_series(1, n) s;
    taken := array_fill(false, array[m]); asg := array_fill(0, array[n]); cost := 0;
    foreach i in array perm loop
      bj := 0; bc := 1e9;
      for j in 1..m loop
        if not taken[j] then
          v := c[(i - 1) * m + j];
          if v < bc then bc := v; bj := j; end if;
        end if;
      end loop;
      taken[bj] := true; asg[i] := bj; cost := cost + bc;
    end loop;
    if best is null or cost < best_cost then best := asg; best_cost := cost; end if;
  end loop;
  for i in 1..n loop update public.members set pick = keys[best[i]] where id = ids[i]; end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $$;

-- 0014_without_ai.sql
-- "AI 답을 빼고 나눴다면" 비교: 나눌 때 AI 점수만 뺀 같은 식으로 한 번 더 나눠 본 결과를 저장한다.
-- 내 비교 결과(plain)는 본인에게만, 가족에게는 달라진 사람 수만 보여 준다.
alter table public.members add column if not exists plain text;
create or replace function public.pb_assign(p_room text, p_owner uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  ids bigint[]; keys text[]; c real[]; c0 real[]; w real[]; n int; m int;
  perm int[]; taken boolean[]; asg int[]; best int[]; alt int[]; cost real; best_cost real; alt_cost real;
  i int; j int; t int; bj int; bc real; v real;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  select array_agg(id order by id) into ids from public.members where room_id = p_room;
  n := coalesce(array_length(ids, 1), 0);
  if n = 0 then raise exception 'empty room'; end if;
  select array_agg(g.key order by g.ai desc, g.ord) into keys from public.gifts g
   where g.active or exists (select 1 from public.members x where x.room_id = p_room and g.key = any(x.ranking));
  m := array_length(keys, 1);
  select array_agg(
      case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6) when vt.poor and not own.fits then 2 when vt.n > 0 then 7 else 20 end
      - greatest(vt.n - 1, 0) - g.ai / 8.0
      + case when g.min >= x.budget_hi then 40 when g.max < x.budget_lo then 2 else 0 end
      order by x.id, g.ai desc, g.ord)::real[] into c
    from public.members x cross join public.gifts g
    -- poor: 이 단서를 누른 가족 모두에게 예산보다 비쌈 → 예산이 되는 다른 가족에게 먼저 넘긴다
    cross join lateral (select count(*) as n, bool_and(g.min >= coalesce(y.budget_hi, 2000000000)) as poor from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
    -- own.fits: 내가 누른 단서 중 내 예산에 맞는 게 하나라도 있는가(있으면 남의 비싼 단서를 떠맡지 않는다)
    cross join lateral (select exists (select 1 from public.gifts h where h.key = any(x.ranking) and h.max >= x.budget_lo and (x.budget_hi is null or h.min < x.budget_hi)) as fits) own
   where x.room_id = p_room and g.key = any(keys);
  -- c0: 같은 식에서 AI 점수만 뺀 것. "AI 답 없이 나눴다면"을 실제로 다시 나눠 본다.
  select array_agg(c[(a.i - 1) * m + b.j] + g.ai / 8.0 order by a.i, b.j)::real[] into c0
    from generate_series(1, n) a(i) cross join generate_series(1, m) b(j) join public.gifts g on g.key = keys[b.j];
  for t in 1..600 loop
    if t = 301 then -- AI를 빼도 지금 결과만큼 좋으면 "같다"고 본다(동점은 달라진 것으로 치지 않음)
      alt := best; alt_cost := 0;
      for i in 1..n loop alt_cost := alt_cost + c0[(i - 1) * m + best[i]]; end loop;
    end if;
    w := case when t <= 300 then c else c0 end;
    select array_agg(s order by random()) into perm from generate_series(1, n) s;
    taken := array_fill(false, array[m]); asg := array_fill(0, array[n]); cost := 0;
    foreach i in array perm loop
      bj := 0; bc := 1e9;
      for j in 1..m loop
        if not taken[j] then
          v := w[(i - 1) * m + j];
          if v < bc then bc := v; bj := j; end if;
        end if;
      end loop;
      taken[bj] := true; asg[i] := bj; cost := cost + bc;
    end loop;
    if t <= 300 then
      if best is null or cost < best_cost then best := asg; best_cost := cost; end if;
    elsif cost < alt_cost - 0.001 then alt := asg; alt_cost := cost; end if;
  end loop;
  for i in 1..n loop update public.members set pick = keys[best[i]], plain = keys[alt[i]] where id = ids[i]; end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $$;
create or replace function public.pb_me(p_room text, p_token uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('nickname', m.nickname, 'ranking', m.ranking, 'lo', m.budget_lo, 'hi', m.budget_hi,
    'status', r.status, 'pick', case when r.status = 'done' then m.pick end, 'plain', case when r.status = 'done' then m.plain end, 'bought', m.bought)
  from public.members m join public.rooms r on r.id = m.room_id
  where m.room_id = p_room and m.token = p_token and r.expires_at > now()
$$;
-- AI 답 때문에 선물이 달라진 사람 수. 이 기능이 생기기 전에 나눈 방이면 null
create or replace function public.pb_effect(p_room text) returns int
language sql stable security definer set search_path = '' as $$
  select case when bool_and(m.plain is not null) then (count(*) filter (where m.plain <> m.pick))::int end
  from public.members m join public.rooms r on r.id = m.room_id
  where r.id = p_room and r.status = 'done' and r.expires_at > now()
$$;
revoke all on function public.pb_effect(text) from public, anon, authenticated;
grant execute on function public.pb_effect(text) to anon;

-- 0015_unique_names.sql
-- 한 방에 같은 이름이 둘이면 결과에서 누가 누군지 알 수 없다. 띄어쓰기만 다른 것도 같은 이름으로 본다.
create or replace function public.pb_name_taken(p_room text, p_name text, p_except uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.room_id = p_room
    and lower(regexp_replace(m.nickname, '\s', '', 'g')) = lower(regexp_replace(p_name, '\s', '', 'g'))
    and (p_except is null or m.token <> p_except));
$$;
revoke all on function public.pb_name_taken(text, text, uuid) from public, anon, authenticated;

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
  if public.pb_name_taken(p_room, p_nickname, null) then raise exception 'name taken'; end if;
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
  perform pg_advisory_xact_lock(hashtext(p_room));
  if public.pb_name_taken(p_room, p_nickname, p_token) then raise exception 'name taken'; end if;
  update public.members set nickname = p_nickname, ranking = p_ranking, budget_lo = p_lo, budget_hi = p_hi where room_id = p_room and token = p_token;
  return found;
end $$;

-- 0016_occasion.sql
-- 언제 드리는 선물인지(설날, 생신 등)를 방에 두고, 나눌 때 철과 때를 함께 본다. src/lib/gift/clues.ts의 SEASON, VARIANTS와 같아야 한다.
alter table public.rooms add column if not exists occ text check (occ is null or occ in ('seollal','parents','chuseok','xmas','newyear','birthday','jubilee'));
alter table public.rooms add column if not exists day date;
alter table public.gifts add column if not exists on_months int[] not null default '{}';
alter table public.gifts add column if not exists off_months int[] not null default '{}';
update public.gifts g set on_months = v.a, off_months = v.b from (values
  ('c-warm','{10,11,12,1,2}'::int[],'{4,5,6,7,8}'::int[]),
  ('c-quilt','{10,11,12,1,2}'::int[],'{5,6,7,8}'::int[]),
  ('c-herb','{10,11,12,1,2}'::int[],'{}'::int[]),
  ('c-hot','{5,6,7,8}'::int[],'{10,11,12,1,2,3}'::int[]),
  ('c-damp','{5,6,7,8}'::int[],'{10,11,12,1,2}'::int[]),
  ('c-dust','{2,3,4,5}'::int[],'{}'::int[]),
  ('c-hike','{3,4,9,10}'::int[],'{}'::int[]),
  ('c-chair','{3,4,5,9,10}'::int[],'{12,1,2}'::int[])
) v(k, a, b) where g.key = v.k;

-- 때가 맞으면 같은 단서라도 다른 질문의 답으로 바꿔 끼운다(명절이면 막걸리 대신 전통주 선물세트)
create table if not exists public.gift_variants (key text not null references public.gifts(key), tag text not null, min int not null, max int not null, ai int not null, primary key (key, tag));
alter table public.gift_variants enable row level security;
revoke all on public.gift_variants from anon, authenticated;
insert into public.gift_variants(key, tag, min, max, ai) values
  ('c-makgeolli','holiday',30000,100000,3),
  ('c-wine','party',30000,100000,5)
on conflict (key, tag) do update set min = excluded.min, max = excluded.max, ai = excluded.ai;

-- 그 방에서 쓰는 선물표. fit: 때에 맞으면 -0.75(조금 먼저), 철이 지났으면 +3(세 칸 뒤로), 날을 안 정했으면 0
create or replace function public.pb_room_gifts(p_room text) returns table(key text, min int, max int, ord int, ai int, active boolean, fit real)
language sql stable security definer set search_path = '' as $$
  select g.key, coalesce(v.min, g.min), coalesce(v.max, g.max), g.ord, coalesce(v.ai, g.ai), g.active,
    (case when v.key is not null or extract(month from r.day)::int = any(g.on_months) then -0.75 when extract(month from r.day)::int = any(g.off_months) then 3 else 0 end)::real
  from public.rooms r cross join public.gifts g
  left join public.gift_variants v on v.key = g.key and v.tag = case when r.occ in ('seollal','chuseok') then 'holiday' when r.occ in ('xmas','jubilee') then 'party' end
  where r.id = p_room
$$;
revoke all on function public.pb_room_gifts(text) from public, anon, authenticated;

-- 방은 45일 뒤, 더 먼 날의 선물이면 그날에서 일주일 뒤 지운다
drop function if exists public.pb_create_room(text);
create or replace function public.pb_create_room(p_title text, p_occ text default null, p_day date default null) returns json
language plpgsql security definer set search_path = '' as $$
declare r public.rooms;
begin
  perform public.pb_throttle('create', 10);
  p_title := btrim(coalesce(p_title, ''));
  if char_length(p_title) not between 1 and 20 then raise exception 'bad title'; end if;
  if p_occ is null then p_day := null; end if;
  if p_day is not null and p_day not between current_date - 1 and current_date + 370 then raise exception 'bad day'; end if;
  insert into public.rooms(id, title, occ, day, expires_at)
    values (encode(extensions.gen_random_bytes(10), 'hex'), p_title, p_occ, p_day, greatest(now() + interval '45 days', p_day + interval '7 days')) returning * into r;
  return json_build_object('room', r.id, 'owner', r.owner_token);
end $$;
revoke all on function public.pb_create_room(text, text, date) from public, anon, authenticated;
grant execute on function public.pb_create_room(text, text, date) to anon;

create or replace function public.pb_room_info(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('title', r.title, 'status', r.status, 'expected', r.expected, 'occ', r.occ, 'day', r.day, 'count', (select count(*) from public.members m where m.room_id = r.id))
  from public.rooms r where r.id = p_room and r.expires_at > now()
$$;

create or replace function public.pb_assign(p_room text, p_owner uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  ids bigint[]; keys text[]; c real[]; c0 real[]; w real[]; n int; m int;
  perm int[]; taken boolean[]; asg int[]; best int[]; alt int[]; cost real; best_cost real; alt_cost real;
  i int; j int; t int; bj int; bc real; v real;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  select array_agg(id order by id) into ids from public.members where room_id = p_room;
  n := coalesce(array_length(ids, 1), 0);
  if n = 0 then raise exception 'empty room'; end if;
  select array_agg(g.key order by g.ai desc, g.ord) into keys from public.pb_room_gifts(p_room) g
   where g.active or exists (select 1 from public.members x where x.room_id = p_room and g.key = any(x.ranking));
  m := array_length(keys, 1);
  with gg as materialized (select * from public.pb_room_gifts(p_room))
  select array_agg(
      case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6) when vt.poor and not own.fits then 2 when vt.n > 0 then 7 else 20 end
      - greatest(vt.n - 1, 0) - g.ai / 8.0 + g.fit
      + case when g.min >= x.budget_hi then 40 when g.max < x.budget_lo then 2 else 0 end
      order by x.id, g.ai desc, g.ord)::real[] into c
    from public.members x cross join gg g
    -- poor: 이 단서를 누른 가족 모두에게 예산보다 비쌈 → 예산이 되는 다른 가족에게 먼저 넘긴다
    cross join lateral (select count(*) as n, bool_and(g.min >= coalesce(y.budget_hi, 2000000000)) as poor from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
    -- own.fits: 내가 누른 단서 중 내 예산에 맞는 게 하나라도 있는가(있으면 남의 비싼 단서를 떠맡지 않는다)
    cross join lateral (select exists (select 1 from gg h where h.key = any(x.ranking) and h.max >= x.budget_lo and (x.budget_hi is null or h.min < x.budget_hi)) as fits) own
   where x.room_id = p_room and g.key = any(keys);
  -- c0: 같은 식에서 AI 점수만 뺀 것. "AI 답 없이 나눴다면"을 실제로 다시 나눠 본다.
  select array_agg(c[(a.i - 1) * m + b.j] + g.ai / 8.0 order by a.i, b.j)::real[] into c0
    from generate_series(1, n) a(i) cross join generate_series(1, m) b(j) join public.pb_room_gifts(p_room) g on g.key = keys[b.j];
  for t in 1..600 loop
    if t = 301 then -- AI를 빼도 지금 결과만큼 좋으면 "같다"고 본다(동점은 달라진 것으로 치지 않음)
      alt := best; alt_cost := 0;
      for i in 1..n loop alt_cost := alt_cost + c0[(i - 1) * m + best[i]]; end loop;
    end if;
    w := case when t <= 300 then c else c0 end;
    select array_agg(s order by random()) into perm from generate_series(1, n) s;
    taken := array_fill(false, array[m]); asg := array_fill(0, array[n]); cost := 0;
    foreach i in array perm loop
      bj := 0; bc := 1e9;
      for j in 1..m loop
        if not taken[j] then
          v := w[(i - 1) * m + j];
          if v < bc then bc := v; bj := j; end if;
        end if;
      end loop;
      taken[bj] := true; asg[i] := bj; cost := cost + bc;
    end loop;
    if t <= 300 then
      if best is null or cost < best_cost then best := asg; best_cost := cost; end if;
    elsif cost < alt_cost - 0.001 then alt := asg; alt_cost := cost; end if;
  end loop;
  for i in 1..n loop update public.members set pick = keys[best[i]], plain = keys[alt[i]] where id = ids[i]; end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $$;

-- 0017_same_names.sql
-- 표기만 다른 같은 제품을 합쳐 다시 센 AI 점수(src/lib/gift/clues.ts의 SAME). 이미 나눈 방의 결과는 바뀌지 않는다.
update public.gifts set ai = 14 where key = 'c-damp';
update public.gifts set ai = 4 where key = 'c-hike';
update public.gift_variants set ai = 4 where key = 'c-makgeolli' and tag = 'holiday';

-- 0018_more_people.sql
-- 부모님 말고도 친구·부부·동료, 아이 선물을 고를 수 있게 한다. 방마다 단서표 하나(aud)만 쓴다. src/lib/gift/clues.ts, clues-more.ts와 같아야 한다.
alter table public.gifts add column if not exists aud text not null default 'parents' check (aud in ('parents','friend','kid'));
-- grp: 단서 묶음 번호. 아이는 묶음이 자란 정도라, 여분을 채울 때 같은 묶음을 앞세운다
alter table public.gifts add column if not exists grp int not null default 0;
alter table public.rooms add column if not exists aud text not null default 'parents' check (aud in ('parents','friend','kid'));
alter table public.rooms drop constraint if exists rooms_occ_check;
alter table public.rooms add constraint rooms_occ_check check (occ is null or occ in ('seollal','valentine','white','child','parents','teacher','adult','couple','chuseok','pepero','xmas','newyear','birthday','jubilee','retire','house','wedding','bday','anniv','love','job','open','leave','exam','birth','d100','dol','school','grad'));

insert into public.gifts(key, min, max, ord, ai, aud, grp, on_months, off_months, active)
select v.key, v.min, v.max, v.ord, v.ai, v.aud, v.grp, v.a::int[], v.b::int[], true from (values
  ('f-paper',10000,50000,25,5,'friend',0,'{}','{}'),
  ('f-towel',20000,100000,26,3,'friend',0,'{}','{}'),
  ('f-light',20000,150000,27,3,'friend',0,'{}','{}'),
  ('f-decor',20000,200000,28,6,'friend',0,'{}','{}'),
  ('f-plant',50000,300000,29,10,'friend',0,'{}','{}'),
  ('f-robot',300000,1500000,30,9,'friend',0,'{}','{}'),
  ('f-bowl',50000,300000,31,6,'friend',1,'{}','{}'),
  ('f-spoon',20000,150000,32,8,'friend',1,'{}','{}'),
  ('f-pot',80000,500000,33,7,'friend',1,'{}','{}'),
  ('f-pan',30000,120000,34,4,'friend',1,'{}','{}'),
  ('f-capsule',80000,300000,35,9,'friend',1,'{}','{}'),
  ('f-glass',30000,200000,36,14,'friend',1,'{}','{}'),
  ('f-coffee',15000,60000,37,4,'friend',2,'{}','{}'),
  ('f-wine',20000,100000,38,5,'friend',2,'{}','{}'),
  ('f-whisky',60000,400000,39,10,'friend',2,'{}','{}'),
  ('f-choco',10000,80000,40,8,'friend',2,'{}','{}'),
  ('f-hand',10000,60000,41,8,'friend',3,'{10,11,12,1,2}','{6,7,8}'),
  ('f-candle',20000,120000,42,12,'friend',3,'{}','{}'),
  ('f-music',50000,400000,43,14,'friend',3,'{}','{}'),
  ('f-pen',20000,200000,44,6,'friend',3,'{}','{}'),
  ('f-read',100000,300000,45,9,'friend',3,'{}','{}'),
  ('f-ring',50000,1000000,46,10,'friend',3,'{}','{}'),
  ('f-scarf',30000,300000,47,11,'friend',3,'{10,11,12,1,2}','{4,5,6,7,8}'),
  ('f-tumbler',20000,70000,48,13,'friend',3,'{}','{}'),
  ('k-cuddle',20000,90000,49,3,'kid',0,'{}','{}'),
  ('k-clothes',30000,150000,50,12,'kid',0,'{}','{}'),
  ('k-wear',15000,70000,51,11,'kid',0,'{}','{}'),
  ('k-lotion',10000,60000,52,6,'kid',0,'{}','{}'),
  ('k-block',20000,150000,53,5,'kid',1,'{}','{}'),
  ('k-sound',10000,60000,54,9,'kid',1,'{}','{}'),
  ('k-ride',40000,250000,55,4,'kid',1,'{}','{}'),
  ('k-all',20000,150000,56,10,'kid',1,'{}','{}'),
  ('k-doll',15000,80000,57,4,'kid',2,'{}','{}'),
  ('k-magnet',30000,200000,58,11,'kid',2,'{}','{}'),
  ('k-first',10000,60000,59,7,'kid',2,'{}','{}'),
  ('k-figure',15000,80000,60,10,'kid',2,'{}','{}'),
  ('k-board',15000,60000,61,12,'kid',3,'{}','{}'),
  ('k-game',200000,800000,62,10,'kid',3,'{}','{}'),
  ('k-style',30000,150000,63,13,'kid',3,'{}','{}'),
  ('k-lamp',30000,200000,64,4,'kid',3,'{}','{}')
) v(key, min, max, ord, ai, aud, grp, a, b)
on conflict (key) do update set min = excluded.min, max = excluded.max, ord = excluded.ord, ai = excluded.ai, aud = excluded.aud, grp = excluded.grp, on_months = excluded.on_months, off_months = excluded.off_months, active = true;

-- 기념일에 특히 어울리는 단서(OCC_FIT)
create table if not exists public.gift_occ (occ text not null, key text not null references public.gifts(key), primary key (occ, key));
alter table public.gift_occ enable row level security;
revoke all on public.gift_occ from anon, authenticated;
insert into public.gift_occ(occ, key) values
  ('house','f-paper'),('house','f-towel'),('house','f-light'),('house','f-decor'),('house','f-plant'),('house','f-spoon'),('wedding','f-bowl'),('wedding','f-spoon'),('wedding','f-pot'),('wedding','f-glass'),('wedding','f-capsule'),('wedding','f-robot'),('love','f-ring'),('love','f-candle'),('love','f-wine'),('anniv','f-wine'),('anniv','f-glass'),('anniv','f-ring'),('couple','f-wine'),('couple','f-glass'),('couple','f-ring'),('valentine','f-choco'),('valentine','f-wine'),('white','f-choco'),('white','f-ring'),('pepero','f-choco'),('adult','f-ring'),('adult','f-wine'),('grad','f-pen'),('grad','f-read'),('grad','f-music'),('grad','k-lamp'),('grad','k-style'),('job','f-pen'),('job','f-tumbler'),('job','f-capsule'),('leave','f-tumbler'),('leave','f-read'),('leave','f-hand'),('open','f-plant'),('open','f-paper'),('open','f-coffee'),('exam','f-choco'),('exam','f-tumbler'),('xmas','f-candle'),('xmas','f-wine'),('xmas','k-figure'),('xmas','k-doll'),('birth','k-clothes'),('birth','k-wear'),('birth','k-lotion'),('d100','k-cuddle'),('d100','k-clothes'),('dol','k-block'),('dol','k-sound'),('dol','k-ride'),('dol','k-all'),('child','k-ride'),('child','k-magnet'),('child','k-figure'),('child','k-board'),('school','k-lamp'),('school','k-style')
on conflict do nothing;

-- 그 방에서 쓰는 선물표. fit: 때에 맞으면 -0.75, 철이 지났으면 +3, 아이 방에서 아무도 안 누른 묶음(나이가 다른 선물)은 +8
create or replace function public.pb_room_gifts(p_room text) returns table(key text, min int, max int, ord int, ai int, active boolean, fit real)
language sql stable security definer set search_path = '' as $$
  select g.key, coalesce(v.min, g.min), coalesce(v.max, g.max), g.ord, coalesce(v.ai, g.ai), g.active,
    ((case when v.key is not null or extract(month from r.day)::int = any(g.on_months) or exists (select 1 from public.gift_occ o where o.occ = r.occ and o.key = g.key) then -0.75
          when extract(month from r.day)::int = any(g.off_months) then 3 else 0 end)
     + (case when r.aud = 'kid' and not exists (select 1 from public.members x join public.gifts h on h.key = any(x.ranking) where x.room_id = p_room and h.grp = g.grp) then 8 else 0 end))::real
  from public.rooms r join public.gifts g on g.aud = r.aud
  left join public.gift_variants v on v.key = g.key and v.tag = case when r.occ in ('seollal','chuseok') then 'holiday' when r.occ in ('xmas','jubilee','anniv') then 'party' end
  where r.id = p_room
$$;
revoke all on function public.pb_room_gifts(text) from public, anon, authenticated;

drop function if exists public.pb_create_room(text, text, date);
create or replace function public.pb_create_room(p_title text, p_occ text default null, p_day date default null, p_aud text default 'parents') returns json
language plpgsql security definer set search_path = '' as $$
declare r public.rooms;
begin
  perform public.pb_throttle('create', 10);
  p_title := btrim(coalesce(p_title, ''));
  if char_length(p_title) not between 1 and 20 then raise exception 'bad title'; end if;
  if p_occ is null then p_day := null; end if;
  if p_day is not null and p_day not between current_date - 1 and current_date + 370 then raise exception 'bad day'; end if;
  insert into public.rooms(id, title, occ, day, aud, expires_at)
    values (encode(extensions.gen_random_bytes(10), 'hex'), p_title, p_occ, p_day, coalesce(p_aud, 'parents'), greatest(now() + interval '45 days', p_day + interval '7 days')) returning * into r;
  return json_build_object('room', r.id, 'owner', r.owner_token);
end $$;
revoke all on function public.pb_create_room(text, text, date, text) from public, anon, authenticated;
grant execute on function public.pb_create_room(text, text, date, text) to anon;

create or replace function public.pb_room_info(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('title', r.title, 'status', r.status, 'expected', r.expected, 'occ', r.occ, 'day', r.day, 'aud', r.aud, 'count', (select count(*) from public.members m where m.room_id = r.id))
  from public.rooms r where r.id = p_room and r.expires_at > now()
$$;

-- 다른 단서표의 단서는 그 방에 넣을 수 없다
create or replace function public.pb_member_aud() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from unnest(new.ranking) k join public.gifts g on g.key = k join public.rooms r on r.id = new.room_id where g.aud <> r.aud) then raise exception 'bad ranking'; end if;
  return new;
end $$;
revoke all on function public.pb_member_aud() from public, anon, authenticated;
drop trigger if exists members_aud on public.members;
create trigger members_aud before insert or update of ranking on public.members for each row execute function public.pb_member_aud();

-- 0019_invites_secret.sql
-- 1) 초대받은 사람만 들어오는 방: 방장이 이름마다 초대장(무작위 열쇠)을 만들고, 초대장 하나로 한 사람만 들어온다.
-- 2) 나눈 뒤에는 각자 자기 선물만: 남의 선물과 모인 단서를 돌려주던 함수를 없애고, 방장에게도 주지 않는다.
alter table public.rooms add column if not exists invite_only boolean not null default false;
create table if not exists public.invites (
  token uuid primary key default gen_random_uuid(),
  room_id text not null references public.rooms(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 12),
  member_id bigint unique references public.members(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists invites_room on public.invites(room_id);
alter table public.invites enable row level security;
revoke all on public.invites from public, anon, authenticated;

-- 방 만들기: p_invite가 참이면 초대받은 사람만(예전 화면은 이 값 없이 부른다)
drop function if exists public.pb_create_room(text, text, date, text);
create or replace function public.pb_create_room(p_title text, p_occ text default null, p_day date default null, p_aud text default 'parents', p_invite boolean default false) returns json
language plpgsql security definer set search_path = '' as $$
declare r public.rooms;
begin
  perform public.pb_throttle('create', 10);
  p_title := btrim(coalesce(p_title, ''));
  if char_length(p_title) not between 1 and 20 then raise exception 'bad title'; end if;
  if p_occ is null then p_day := null; end if;
  if p_day is not null and p_day not between current_date - 1 and current_date + 370 then raise exception 'bad day'; end if;
  insert into public.rooms(id, title, occ, day, aud, invite_only, expires_at)
    values (encode(extensions.gen_random_bytes(10), 'hex'), p_title, p_occ, p_day, coalesce(p_aud, 'parents'), coalesce(p_invite, false), greatest(now() + interval '45 days', p_day + interval '7 days')) returning * into r;
  return json_build_object('room', r.id, 'owner', r.owner_token);
end $$;
revoke all on function public.pb_create_room(text, text, date, text, boolean) from public, anon, authenticated;
grant execute on function public.pb_create_room(text, text, date, text, boolean) to anon;

create or replace function public.pb_room_info(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('title', r.title, 'status', r.status, 'expected', r.expected, 'occ', r.occ, 'day', r.day, 'aud', r.aud, 'invite', r.invite_only,
    'waiting', (select count(*) from public.invites i where i.room_id = r.id and i.member_id is null),
    'count', (select count(*) from public.members m where m.room_id = r.id))
  from public.rooms r where r.id = p_room and r.expires_at > now()
$$;

create or replace function public.pb_invite(p_room text, p_owner uuid, p_name text) returns json
language plpgsql security definer set search_path = '' as $$
declare i public.invites;
begin
  perform public.pb_throttle('invite', 60);
  p_name := btrim(coalesce(p_name, ''));
  if char_length(p_name) not between 1 and 12 then raise exception 'bad nickname'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and invite_only and status = 'open' and expires_at > now()) then raise exception 'not allowed'; end if;
  if (select count(*) from public.invites where room_id = p_room) >= 11 then raise exception 'room full'; end if;
  if exists (select 1 from public.invites where room_id = p_room and lower(name) = lower(p_name)) or public.pb_name_taken(p_room, p_name, null) then raise exception 'name taken'; end if;
  insert into public.invites(room_id, name) values (p_room, p_name) returning * into i;
  return json_build_object('token', i.token);
end $$;

-- 초대 거두기: 이미 골랐으면 그 사람이 고른 것도 함께 지운다(나누기 전까지만)
create or replace function public.pb_uninvite(p_room text, p_owner uuid, p_invite uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare i public.invites;
begin
  perform pg_advisory_xact_lock(hashtext(p_room));
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  delete from public.invites where token = p_invite and room_id = p_room returning * into i;
  if i.member_id is not null then delete from public.members where id = i.member_id; end if;
  return i.token is not null;
end $$;

-- 방장이 보는 초대 목록: 누가 골랐는지와 샀는지만. 무엇을 골랐고 맡았는지는 없다
create or replace function public.pb_invites(p_room text, p_owner uuid) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('token', i.token, 'name', coalesce(m.nickname, i.name), 'done', m.id is not null, 'bought', coalesce(m.bought, false)) order by i.created_at), '[]'::json)
  from public.invites i join public.rooms r on r.id = i.room_id left join public.members m on m.id = i.member_id
  where r.id = p_room and r.owner_token = p_owner and r.expires_at > now()
$$;

-- 초대장을 연 사람에게: 적힌 이름과, 이미 쓴 초대장인지
create or replace function public.pb_invite_open(p_room text, p_invite uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('name', i.name, 'used', i.member_id is not null)
  from public.invites i join public.rooms r on r.id = i.room_id where i.token = p_invite and r.id = p_room and r.expires_at > now()
$$;

drop function if exists public.pb_join(text, text, text[], int, int);
create or replace function public.pb_join(p_room text, p_nickname text, p_ranking text[], p_lo int, p_hi int, p_key uuid default null) returns json
language plpgsql security definer set search_path = '' as $$
declare m public.members; r public.rooms;
begin
  perform public.pb_throttle('join', 30);
  perform pg_advisory_xact_lock(hashtext(p_room));
  select * into r from public.rooms where id = p_room and status = 'open' and expires_at > now();
  if r.id is null then raise exception 'room closed'; end if;
  -- 초대받은 사람만 들어오는 방이면 방장 열쇠나 아직 안 쓴 초대장이 있어야 한다
  if r.invite_only and p_key is distinct from r.owner_token and not exists (select 1 from public.invites where token = p_key and room_id = p_room and member_id is null) then raise exception 'not invited'; end if;
  p_nickname := btrim(coalesce(p_nickname, ''));
  if char_length(p_nickname) not between 1 and 12 then raise exception 'bad nickname'; end if;
  perform public.pb_check(p_ranking, p_lo, p_hi);
  if (select count(*) from public.members where room_id = p_room) >= 12 then raise exception 'room full'; end if;
  if public.pb_name_taken(p_room, p_nickname, null) then raise exception 'name taken'; end if;
  insert into public.members(room_id, nickname, ranking, budget_lo, budget_hi) values (p_room, p_nickname, p_ranking, p_lo, p_hi) returning * into m;
  update public.invites set member_id = m.id where token = p_key and room_id = p_room;
  return json_build_object('token', m.token);
end $$;

-- 나눈 뒤 함께 보는 것: 방에 있는 사람(참여자 열쇠나 방장 열쇠)에게만, 이름과 "샀어요"까지만. 남의 선물 이름은 어디에도 없다.
--  spare: 각자 첫 번째 단서대로 샀다면 겹쳤을 개수, votes: 내가 맡은 단서를 누른 사람 수,
--  lost: 내가 더 먼저 누른 것이 겹치지 않게 나누느라 빠졌는지(무엇인지는 말하지 않는다), mine: 내가 누른 단서를 각각 몇 명이 눌렀는지
create or replace function public.pb_mates(p_room text, p_token uuid) returns json
language sql stable security definer set search_path = '' as $$
  with r as (select * from public.rooms where id = p_room and status = 'done' and expires_at > now()),
       ms as (select m.* from public.members m join r on r.id = m.room_id),
       me as (select * from ms where token = p_token)
  select json_build_object(
    'mates', (select json_agg(json_build_object('nickname', nickname, 'bought', bought) order by created_at) from ms),
    'effect', (select case when bool_and(plain is not null) then (count(*) filter (where plain <> pick))::int end from ms),
    'spare', (select count(*) - count(distinct ranking[1]) from ms),
    'votes', (select count(*) from ms where (select pick from me) = any(ranking)),
    'mine', (select json_object_agg(k, (select count(*) from ms where k = any(ms.ranking))) from me, unnest(me.ranking) k),
    'lost', (select exists (select 1 from ms o where o.id <> me.id and o.pick = any(me.ranking[1:coalesce(array_position(me.ranking, me.pick) - 1, 5)])) from me))
  from r where p_token = r.owner_token or exists (select 1 from me)
$$;

drop function if exists public.pb_result(text);
drop function if exists public.pb_clues(text);
drop function if exists public.pb_overlap(text);
drop function if exists public.pb_effect(text);

revoke all on function public.pb_invite(text, uuid, text), public.pb_uninvite(text, uuid, uuid), public.pb_invites(text, uuid), public.pb_invite_open(text, uuid), public.pb_join(text, text, text[], int, int, uuid), public.pb_mates(text, uuid) from public, anon, authenticated;
grant execute on function public.pb_invite(text, uuid, text), public.pb_uninvite(text, uuid, uuid), public.pb_invites(text, uuid), public.pb_invite_open(text, uuid), public.pb_join(text, text, text[], int, int, uuid), public.pb_mates(text, uuid) to anon;

-- 0020_two_people.sql
-- 둘이서만 나눈 방에서는 "먼저 누른 것이 다른 사람에게 갔다"는 말이 곧 상대의 선물을 알려 준다. 그래서 둘뿐이면 그 까닭을 돌려주지 않는다(lost: null).
create or replace function public.pb_mates(p_room text, p_token uuid) returns json
language sql stable security definer set search_path = '' as $$
  with r as (select * from public.rooms where id = p_room and status = 'done' and expires_at > now()),
       ms as (select m.* from public.members m join r on r.id = m.room_id),
       me as (select * from ms where token = p_token)
  select json_build_object(
    'mates', (select json_agg(json_build_object('nickname', nickname, 'bought', bought) order by created_at) from ms),
    'effect', (select case when bool_and(plain is not null) then (count(*) filter (where plain <> pick))::int end from ms),
    'spare', (select count(*) - count(distinct ranking[1]) from ms),
    'votes', (select count(*) from ms where (select pick from me) = any(ranking)),
    'mine', (select json_object_agg(k, (select count(*) from ms where k = any(ms.ranking))) from me, unnest(me.ranking) k),
    'lost', (select case when (select count(*) from ms) > 2 then exists (select 1 from ms o where o.id <> me.id and o.pick = any(me.ranking[1:coalesce(array_position(me.ranking, me.pick) - 1, 5)])) end from me))
  from r where p_token = r.owner_token or exists (select 1 from me)
$$;
revoke all on function public.pb_mates(text, uuid) from public, anon, authenticated;
grant execute on function public.pb_mates(text, uuid) to anon;

-- 0021_kin_pool.sql
-- 1) 닮은 선물(인형 둘, 옷 둘, 차 둘…)은 한 방에서 함께 나가지 않게 뒤로 미룬다. 2) 혼자인 방은 나누지 않는다.
-- 3) 여럿이 눌렀는데 비싸서 아무도 못 맡은 단서는, 그 단서를 누른 사람에게만 알려 모아서 살 수 있게 한다(pool).
-- 4) 셋 이하인 방에서는 "먼저 누른 것이 다른 사람에게 갔다"는 까닭을 돌려주지 않는다.
alter table public.gifts add column if not exists kin text;
update public.gifts g set kin = v.kin from (values
  ('c-neck','massage'),('c-calf','massage'),('c-tea','tea'),('c-herb','tea'),('c-ginseng','health'),('c-vitamin','health'),
  ('f-pot','cookware'),('f-pan','cookware'),('k-cuddle','doll'),('k-doll','doll'),('k-clothes','clothes'),('k-wear','clothes'),('k-style','clothes'),
  ('k-first','boardgame'),('k-board','boardgame')) v(key, kin) where g.key = v.key;
-- 원두 답에서 산지 이름(제품이 아님)을 빼고 다시 센 값
update public.gifts set ai = 6 where key = 'f-coffee';

create or replace function public.pb_assign(p_room text, p_owner uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  ids bigint[]; keys text[]; kin text[]; used text[]; c real[]; c0 real[]; w real[]; n int; m int;
  perm int[]; taken boolean[]; asg int[]; best int[]; alt int[]; cost real; best_cost real; alt_cost real;
  i int; j int; t int; bj int; bc real; v real;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  select array_agg(id order by id) into ids from public.members where room_id = p_room;
  n := coalesce(array_length(ids, 1), 0);
  if n < 2 then raise exception 'need two'; end if; -- 혼자서는 나눌 것이 없다
  select array_agg(g.key order by g.ai desc, g.ord) into keys from public.pb_room_gifts(p_room) g
   where g.active or exists (select 1 from public.members x where x.room_id = p_room and g.key = any(x.ranking));
  m := array_length(keys, 1);
  select array_agg(g.kin order by k.o) into kin from unnest(keys) with ordinality k(key, o) join public.gifts g on g.key = k.key;
  with gg as materialized (select * from public.pb_room_gifts(p_room))
  select array_agg(
      case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6) when vt.poor and not own.fits then 2 when vt.n > 0 then 7 else 20 end
      - greatest(vt.n - 1, 0) - g.ai / 8.0 + g.fit
      + case when g.min >= x.budget_hi then 40 when g.max < x.budget_lo then 2 else 0 end
      order by x.id, g.ai desc, g.ord)::real[] into c
    from public.members x cross join gg g
    -- poor: 이 단서를 누른 가족 모두에게 예산보다 비쌈 → 예산이 되는 다른 가족에게 먼저 넘긴다
    cross join lateral (select count(*) as n, bool_and(g.min >= coalesce(y.budget_hi, 2000000000)) as poor from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
    -- own.fits: 내가 누른 단서 중 내 예산에 맞는 게 하나라도 있는가(있으면 남의 비싼 단서를 떠맡지 않는다)
    cross join lateral (select exists (select 1 from gg h where h.key = any(x.ranking) and h.max >= x.budget_lo and (x.budget_hi is null or h.min < x.budget_hi)) as fits) own
   where x.room_id = p_room and g.key = any(keys);
  -- c0: 같은 식에서 AI 점수만 뺀 것. "AI 답 없이 나눴다면"을 실제로 다시 나눠 본다.
  select array_agg(c[(a.i - 1) * m + b.j] + g.ai / 8.0 order by a.i, b.j)::real[] into c0
    from generate_series(1, n) a(i) cross join generate_series(1, m) b(j) join public.pb_room_gifts(p_room) g on g.key = keys[b.j];
  for t in 1..600 loop
    if t = 301 then -- AI를 빼도 지금 결과만큼 좋으면 "같다"고 본다(동점은 달라진 것으로 치지 않음)
      alt := best; alt_cost := 0;
      for i in 1..n loop alt_cost := alt_cost + c0[(i - 1) * m + best[i]]; end loop;
    end if;
    w := case when t <= 300 then c else c0 end;
    select array_agg(s order by random()) into perm from generate_series(1, n) s;
    taken := array_fill(false, array[m]); asg := array_fill(0, array[n]); cost := 0; used := '{}';
    foreach i in array perm loop
      bj := 0; bc := 1e9;
      for j in 1..m loop
        if not taken[j] then
          -- 인형 둘, 옷 둘처럼 닮은 선물이 한 방에서 함께 나가면 겹친 것과 같아서 뒤로 미룬다
          v := w[(i - 1) * m + j] + case when kin[j] = any(used) then 4 else 0 end;
          if v < bc then bc := v; bj := j; end if;
        end if;
      end loop;
      taken[bj] := true; asg[i] := bj; cost := cost + bc;
      if kin[bj] is not null then used := used || kin[bj]; end if;
    end loop;
    if t <= 300 then
      if best is null or cost < best_cost then best := asg; best_cost := cost; end if;
    elsif cost < alt_cost - 0.001 then alt := asg; alt_cost := cost; end if;
  end loop;
  for i in 1..n loop update public.members set pick = keys[best[i]], plain = keys[alt[i]] where id = ids[i]; end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $$;

create or replace function public.pb_mates(p_room text, p_token uuid) returns json
language sql stable security definer set search_path = '' as $$
  with r as (select * from public.rooms where id = p_room and status = 'done' and expires_at > now()),
       ms as (select m.* from public.members m join r on r.id = m.room_id),
       me as (select * from ms where token = p_token)
  select json_build_object(
    'mates', (select json_agg(json_build_object('nickname', nickname, 'bought', bought) order by created_at) from ms),
    'effect', (select case when bool_and(plain is not null) then (count(*) filter (where plain <> pick))::int end from ms),
    'spare', (select count(*) - count(distinct ranking[1]) from ms),
    'votes', (select count(*) from ms where (select pick from me) = any(ranking)),
    'mine', (select json_object_agg(k, (select count(*) from ms where k = any(ms.ranking))) from me, unnest(me.ranking) k),
    'lost', (select case when (select count(*) from ms) > 3 then exists (select 1 from ms o where o.id <> me.id and o.pick = any(me.ranking[1:coalesce(array_position(me.ranking, me.pick) - 1, 5)])) end from me),
    'pool', (select json_build_object('key', t.k, 'n', t.n) from (
        select k, (select count(*) from ms where k = any(ms.ranking)) as n from me, unnest(me.ranking) k
         where not exists (select 1 from ms o where o.pick = k) and exists (select 1 from public.pb_room_gifts(p_room) g where g.key = k and g.min >= 50000)) t
      where t.n > 1 order by t.n desc, t.k limit 1))
  from r where p_token = r.owner_token or exists (select 1 from me)
$$;
revoke all on function public.pb_assign(text, uuid), public.pb_mates(text, uuid) from public, anon, authenticated;
grant execute on function public.pb_assign(text, uuid), public.pb_mates(text, uuid) to anon;

-- 0022_coffee_names.sql
-- 원두 답에서 산지 이름(브라질 세하도, 만델링 등 제품이 아닌 것)을 모두 빼고 다시 센 값
update public.gifts set ai = 5 where key = 'f-coffee';

-- 0023_ai_weight.sql
-- AI 답의 또렷함을 두 배로 친다: 1위 횟수 4번 차이가 누른 순서 한 칸과 같다(전에는 8번)
-- 단서는 화면과 같이 서버에서도 3개부터 받는다
create or replace function public.pb_assign(p_room text, p_owner uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  ids bigint[]; keys text[]; kin text[]; used text[]; c real[]; c0 real[]; w real[]; n int; m int;
  perm int[]; taken boolean[]; asg int[]; best int[]; alt int[]; cost real; best_cost real; alt_cost real;
  i int; j int; t int; bj int; bc real; v real;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  select array_agg(id order by id) into ids from public.members where room_id = p_room;
  n := coalesce(array_length(ids, 1), 0);
  if n < 2 then raise exception 'need two'; end if; -- 혼자서는 나눌 것이 없다
  select array_agg(g.key order by g.ai desc, g.ord) into keys from public.pb_room_gifts(p_room) g
   where g.active or exists (select 1 from public.members x where x.room_id = p_room and g.key = any(x.ranking));
  m := array_length(keys, 1);
  select array_agg(g.kin order by k.o) into kin from unnest(keys) with ordinality k(key, o) join public.gifts g on g.key = k.key;
  with gg as materialized (select * from public.pb_room_gifts(p_room))
  select array_agg(
      case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6) when vt.poor and not own.fits then 2 when vt.n > 0 then 7 else 20 end
      - greatest(vt.n - 1, 0) - g.ai / 4.0 + g.fit
      + case when g.min >= x.budget_hi then 40 when g.max < x.budget_lo then 2 else 0 end
      order by x.id, g.ai desc, g.ord)::real[] into c
    from public.members x cross join gg g
    -- poor: 이 단서를 누른 가족 모두에게 예산보다 비쌈 → 예산이 되는 다른 가족에게 먼저 넘긴다
    cross join lateral (select count(*) as n, bool_and(g.min >= coalesce(y.budget_hi, 2000000000)) as poor from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
    -- own.fits: 내가 누른 단서 중 내 예산에 맞는 게 하나라도 있는가(있으면 남의 비싼 단서를 떠맡지 않는다)
    cross join lateral (select exists (select 1 from gg h where h.key = any(x.ranking) and h.max >= x.budget_lo and (x.budget_hi is null or h.min < x.budget_hi)) as fits) own
   where x.room_id = p_room and g.key = any(keys);
  -- c0: 같은 식에서 AI 점수만 뺀 것. "AI 답 없이 나눴다면"을 실제로 다시 나눠 본다.
  select array_agg(c[(a.i - 1) * m + b.j] + g.ai / 4.0 order by a.i, b.j)::real[] into c0
    from generate_series(1, n) a(i) cross join generate_series(1, m) b(j) join public.pb_room_gifts(p_room) g on g.key = keys[b.j];
  for t in 1..600 loop
    if t = 301 then -- AI를 빼도 지금 결과만큼 좋으면 "같다"고 본다(동점은 달라진 것으로 치지 않음)
      alt := best; alt_cost := 0;
      for i in 1..n loop alt_cost := alt_cost + c0[(i - 1) * m + best[i]]; end loop;
    end if;
    w := case when t <= 300 then c else c0 end;
    select array_agg(s order by random()) into perm from generate_series(1, n) s;
    taken := array_fill(false, array[m]); asg := array_fill(0, array[n]); cost := 0; used := '{}';
    foreach i in array perm loop
      bj := 0; bc := 1e9;
      for j in 1..m loop
        if not taken[j] then
          -- 인형 둘, 옷 둘처럼 닮은 선물이 한 방에서 함께 나가면 겹친 것과 같아서 뒤로 미룬다
          v := w[(i - 1) * m + j] + case when kin[j] = any(used) then 4 else 0 end;
          if v < bc then bc := v; bj := j; end if;
        end if;
      end loop;
      taken[bj] := true; asg[i] := bj; cost := cost + bc;
      if kin[bj] is not null then used := used || kin[bj]; end if;
    end loop;
    if t <= 300 then
      if best is null or cost < best_cost then best := asg; best_cost := cost; end if;
    elsif cost < alt_cost - 0.001 then alt := asg; alt_cost := cost; end if;
  end loop;
  for i in 1..n loop update public.members set pick = keys[best[i]], plain = keys[alt[i]] where id = ids[i]; end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $$;

create or replace function public.pb_check(p_ranking text[], p_lo int, p_hi int) returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_ranking is null or cardinality(p_ranking) not between 3 and 16
     or (select count(distinct x) from unnest(p_ranking) x) <> cardinality(p_ranking)
     or exists (select 1 from unnest(p_ranking) x where x not in (select key from public.gifts)) then
    raise exception 'bad ranking';
  end if;
  if p_lo is null or p_lo < 0 or (p_hi is not null and p_hi < p_lo) then raise exception 'bad budget'; end if;
end $$;

-- 0024_pool_budget.sql
-- 0021·0023의 함수에서 조건 세 곳만 바꾼다. 바꿀 자리를 못 찾으면 멈춘다.
-- 1) 모아 사기 안내는 그 단서를 누른 사람 모두에게 비쌀 때만
-- 2) 가장 비싸야 내 예산 하한인 선물도 가벼운 선물로 친다(5~10만 원에게 1~5만 원)
-- 3) 캐릭터 피규어도 인형과 닮은 선물로 본다
update public.gifts set kin = 'doll' where key = 'k-figure';
do $do$
declare d text; e text;
begin
  d := pg_get_functiondef('public.pb_mates(text,uuid)'::regprocedure);
  e := replace(d, 'g.key = k and g.min >= 50000)', 'g.key = k and g.min >= 50000 and not exists (select 1 from ms b where k = any(b.ranking) and (b.budget_hi is null or b.budget_hi > g.min)))');
  if e = d then raise exception 'pb_mates: 바꿀 곳이 없음'; end if;
  execute e;
  d := pg_get_functiondef('public.pb_assign(text,uuid)'::regprocedure);
  e := replace(replace(d, 'when g.max < x.budget_lo then 2', 'when g.max <= x.budget_lo then 2'), 'h.max >= x.budget_lo', 'h.max > x.budget_lo');
  if e not like '%g.max <= x.budget_lo%' or e not like '%h.max > x.budget_lo%' then raise exception 'pb_assign: 바꿀 곳이 없음'; end if;
  execute e;
end $do$;

-- 0025_names_kin.sql
-- 1) 아직 안 쓴 다른 초대장의 이름으로는 들어오거나 이름을 바꿀 수 없다(초대받은 사람이 끝까지 고른 뒤에야 막히던 일)
-- 2) 옷 둘, 인형 둘처럼 닮은 선물은 남이 누른 다른 단서를 맡는 것보다 뒤로 미룬다(4 → 9)
create or replace function public.pb_name_reserved(p_room text, p_name text, p_key uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.invites i where i.room_id = p_room and i.member_id is null and i.token is distinct from p_key
    and lower(regexp_replace(i.name, '\s', '', 'g')) = lower(regexp_replace(p_name, '\s', '', 'g')));
$$;
revoke all on function public.pb_name_reserved(text, text, uuid) from public, anon, authenticated;
do $do$
declare d text; e text;
begin
  d := pg_get_functiondef('public.pb_join(text,text,text[],int,int,uuid)'::regprocedure);
  e := replace(d, 'if public.pb_name_taken(p_room, p_nickname, null) then', 'if public.pb_name_taken(p_room, p_nickname, null) or public.pb_name_reserved(p_room, p_nickname, p_key) then');
  if e = d then raise exception 'pb_join: 바꿀 곳이 없음'; end if;
  execute e;
  d := pg_get_functiondef('public.pb_update(text,uuid,text,text[],int,int)'::regprocedure);
  e := replace(d, 'if public.pb_name_taken(p_room, p_nickname, p_token) then', 'if public.pb_name_taken(p_room, p_nickname, p_token) or public.pb_name_reserved(p_room, p_nickname, null) then');
  if e = d then raise exception 'pb_update: 바꿀 곳이 없음'; end if;
  execute e;
  d := pg_get_functiondef('public.pb_assign(text,uuid)'::regprocedure);
  e := replace(d, 'case when kin[j] = any(used) then 4 else 0 end', 'case when kin[j] = any(used) then 9 else 0 end');
  if e = d then raise exception 'pb_assign: 바꿀 곳이 없음'; end if;
  execute e;
end $do$;
-- 3) 산지 이름을 빼고 다시 센 값
update public.gifts set ai = 4 where key = 'f-coffee';

-- 0026_small_rooms.sql
-- 1) 셋 이하인 방에서는 사람 수가 곧 남이 누른 단서를 알려 준다. 서버가 세지 않고 뭉개서 준다.
--    spare: 둘이면 null, 셋이면 있음(1)/없음(0). votes·mine: 누른 사람이 있으면 1. pool: 둘이면 null, 셋이면 사람 수 없이
-- 2) AI 답에 같은 제품이 함께 나오는 단서 짝은 닮은 선물로 묶어, 한 방에서 함께 나가지 않게 한다
do $do$
declare d text; e text;
begin
  d := pg_get_functiondef('public.pb_mates(text,uuid)'::regprocedure);
  e := replace(d, '(select count(*) - count(distinct ranking[1]) from ms)', '(select case count(*) when 2 then null when 3 then least(count(*) - count(distinct ranking[1]), 1) else count(*) - count(distinct ranking[1]) end from ms)');
  e := replace(e, '(select count(*) from ms where (select pick from me) = any(ranking))', '(select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where (select pick from me) = any(ranking))');
  e := replace(e, 'json_object_agg(k, (select count(*) from ms where k = any(ms.ranking)))', 'json_object_agg(k, (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where k = any(ms.ranking)))');
  e := replace(e, 'json_build_object(''key'', t.k, ''n'', t.n)', 'json_build_object(''key'', t.k, ''n'', case when (select count(*) from ms) > 3 then t.n end)');
  e := replace(e, 'where t.n > 1 order by', 'where t.n > 1 and (select count(*) from ms) > 2 order by');
  if e not like '%when 2 then null when 3%' or (length(e) - length(replace(e, '<= 3 then least(count(*), 1)', ''))) <> 2 * length('<= 3 then least(count(*), 1)')
     or e not like '%> 3 then t.n end%' or e not like '%t.n > 1 and (select%' then raise exception 'pb_mates: 바꿀 곳이 없음'; end if;
  execute e;
end $do$;
update public.gifts g set kin = v.kin from (values ('c-sleep','pillow'),('c-pillow','pillow'),('c-hot','cover'),('c-quilt','cover'),('k-sound','sound'),('k-all','sound')) v(key, kin) where g.key = v.key;

-- 0027_owner_once.sql
-- 방장도 한 번만 참여한다. 방장 링크를 다른 브라우저에서 열고 또 고르면 한 사람이 두 몫으로 나뉘던 일을 막는다.
-- 참여를 취소하면(그 기록이 지워지면) 다시 참여할 수 있다.
alter table public.rooms add column if not exists owner_member bigint;
create or replace function public.pb_owner_joined(p_room text, p_owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rooms r join public.members m on m.id = r.owner_member and m.room_id = r.id where r.id = p_room and r.owner_token = p_owner);
$$;
revoke all on function public.pb_owner_joined(text, uuid) from public, anon, authenticated;
grant execute on function public.pb_owner_joined(text, uuid) to anon;
do $do$
declare d text; e text;
begin
  d := pg_get_functiondef('public.pb_join(text,text,text[],int,int,uuid)'::regprocedure);
  e := replace(d, '  insert into public.members(', '  if public.pb_owner_joined(p_room, p_key) then raise exception ''owner joined''; end if;
  insert into public.members(');
  e := replace(e, '  update public.invites set member_id = m.id', '  if p_key = r.owner_token then update public.rooms set owner_member = m.id where id = p_room; end if;
  update public.invites set member_id = m.id');
  if e not like '%owner joined%' or e not like '%set owner_member = m.id%' then raise exception 'pb_join: 바꿀 곳이 없음'; end if;
  execute e;
end $do$;

-- 0028_near_miss.sql
-- "겹칠 뻔했다"는 예산에 맞는 단서로만 센다. 예산이 안 돼 아무도 못 살 선물까지 세면 부풀린 말이 된다.
do $do$
declare d text; e text;
begin
  d := pg_get_functiondef('public.pb_mates(text,uuid)'::regprocedure);
  e := replace(d, '(select case count(*) when 2 then null when 3 then least(count(*) - count(distinct ranking[1]), 1) else count(*) - count(distinct ranking[1]) end from ms)',
    '(select case count(*) when 2 then null when 3 then least(count(f.k) - count(distinct f.k), 1) else count(f.k) - count(distinct f.k) end from ms left join lateral (
        select u.k from unnest(ms.ranking) with ordinality u(k, o) join public.pb_room_gifts(p_room) g on g.key = u.k where ms.budget_hi is null or g.min < ms.budget_hi order by u.o limit 1) f on true)');
  if e not like '%count(distinct f.k)%' then raise exception 'pb_mates: 바꿀 곳이 없음'; end if;
  execute e;
end $do$;

-- 0029_pool_four.sql
-- 셋인 방에서 '여럿이 눈치챘지만 아무도 못 맡은 단서'를 알리면 남이 그 단서를 눌렀다는 것이 드러난다. 넷 이상일 때만 준다
CREATE OR REPLACE FUNCTION public.pb_mates(p_room text, p_token uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with r as (select * from public.rooms where id = p_room and status = 'done' and expires_at > now()),
       ms as (select m.* from public.members m join r on r.id = m.room_id),
       me as (select * from ms where token = p_token)
  select json_build_object(
    'mates', (select json_agg(json_build_object('nickname', nickname, 'bought', bought) order by created_at) from ms),
    'effect', (select case when bool_and(plain is not null) then (count(*) filter (where plain <> pick))::int end from ms),
    'spare', (select case count(*) when 2 then null when 3 then least(count(f.k) - count(distinct f.k), 1) else count(f.k) - count(distinct f.k) end from ms left join lateral (
        select u.k from unnest(ms.ranking) with ordinality u(k, o) join public.pb_room_gifts(p_room) g on g.key = u.k where ms.budget_hi is null or g.min < ms.budget_hi order by u.o limit 1) f on true),
    'votes', (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where (select pick from me) = any(ranking)),
    'mine', (select json_object_agg(k, (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where k = any(ms.ranking))) from me, unnest(me.ranking) k),
    'lost', (select case when (select count(*) from ms) > 3 then exists (select 1 from ms o where o.id <> me.id and o.pick = any(me.ranking[1:coalesce(array_position(me.ranking, me.pick) - 1, 5)])) end from me),
    'pool', (select json_build_object('key', t.k, 'n', case when (select count(*) from ms) > 3 then t.n end) from (
        select k, (select count(*) from ms where k = any(ms.ranking)) as n from me, unnest(me.ranking) k
         where not exists (select 1 from ms o where o.pick = k) and exists (select 1 from public.pb_room_gifts(p_room) g where g.key = k and g.min >= 50000 and not exists (select 1 from ms b where k = any(b.ranking) and (b.budget_hi is null or b.budget_hi > g.min)))) t
      where t.n > 1 and (select count(*) from ms) > 3 order by t.n desc, t.k limit 1))
  from r where p_token = r.owner_token or exists (select 1 from me)
$function$;

-- 0030_plain_small.sql
-- 셋 이하인 방에서 'AI 답이 없었다면 맡았을 선물'을 늘 알리면 그 선물이 남에게 갔다고 짐작된다.
-- 내가 누른 두 단서의 순서와 AI 답만으로 바뀐 까닭이 설명될 때만 주고, 아니면 바뀌었든 그대로든 똑같이 비운다.
-- 달라진 사람 수도 셋 이하면 있었는지만 준다
CREATE OR REPLACE FUNCTION public.pb_me(p_room text, p_token uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select json_build_object('nickname', m.nickname, 'ranking', m.ranking, 'lo', m.budget_lo, 'hi', m.budget_hi,
    'status', r.status, 'pick', case when r.status = 'done' then m.pick end, 'plain', case when r.status = 'done' and ((select count(*) from public.members o where o.room_id = r.id) > 3
        or (array_position(m.ranking, m.plain) < array_position(m.ranking, m.pick)
          and (select g.ai from public.pb_room_gifts(p_room) g where g.key = m.pick) > (select g.ai from public.pb_room_gifts(p_room) g where g.key = m.plain))) then m.plain end, 'bought', m.bought)
  from public.members m join public.rooms r on r.id = m.room_id
  where m.room_id = p_room and m.token = p_token and r.expires_at > now()
$function$;

CREATE OR REPLACE FUNCTION public.pb_mates(p_room text, p_token uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with r as (select * from public.rooms where id = p_room and status = 'done' and expires_at > now()),
       ms as (select m.* from public.members m join r on r.id = m.room_id),
       me as (select * from ms where token = p_token)
  select json_build_object(
    'mates', (select json_agg(json_build_object('nickname', nickname, 'bought', bought) order by created_at) from ms),
    'effect', (select case when bool_and(plain is not null) then least(count(*) filter (where plain <> pick), case when count(*) > 3 then count(*) else 1 end)::int end from ms),
    'spare', (select case count(*) when 2 then null when 3 then least(count(f.k) - count(distinct f.k), 1) else count(f.k) - count(distinct f.k) end from ms left join lateral (
        select u.k from unnest(ms.ranking) with ordinality u(k, o) join public.pb_room_gifts(p_room) g on g.key = u.k where ms.budget_hi is null or g.min < ms.budget_hi order by u.o limit 1) f on true),
    'votes', (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where (select pick from me) = any(ranking)),
    'mine', (select json_object_agg(k, (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where k = any(ms.ranking))) from me, unnest(me.ranking) k),
    'lost', (select case when (select count(*) from ms) > 3 then exists (select 1 from ms o where o.id <> me.id and o.pick = any(me.ranking[1:coalesce(array_position(me.ranking, me.pick) - 1, 5)])) end from me),
    'pool', (select json_build_object('key', t.k, 'n', case when (select count(*) from ms) > 3 then t.n end) from (
        select k, (select count(*) from ms where k = any(ms.ranking)) as n from me, unnest(me.ranking) k
         where not exists (select 1 from ms o where o.pick = k) and exists (select 1 from public.pb_room_gifts(p_room) g where g.key = k and g.min >= 50000 and not exists (select 1 from ms b where k = any(b.ranking) and (b.budget_hi is null or b.budget_hi > g.min)))) t
      where t.n > 1 and (select count(*) from ms) > 3 order by t.n desc, t.k limit 1))
  from r where p_token = r.owner_token or exists (select 1 from me)
$function$;

-- 0031_month_default.sql
-- 때도 날도 안 정한 방은 방을 만든 달로 철을 본다(혼자 고르기와 같은 규칙). 생신처럼 때만 정하고 날을 비운 방은 달을 모르니 그대로 둔다
CREATE OR REPLACE FUNCTION public.pb_room_gifts(p_room text)
 RETURNS TABLE(key text, min integer, max integer, ord integer, ai integer, active boolean, fit real)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select g.key, coalesce(v.min, g.min), coalesce(v.max, g.max), g.ord, coalesce(v.ai, g.ai), g.active,
    ((case when v.key is not null or extract(month from coalesce(r.day, case when r.occ is null then (r.created_at at time zone 'Asia/Seoul')::date end))::int = any(g.on_months) or exists (select 1 from public.gift_occ o where o.occ = r.occ and o.key = g.key) then -0.75
          when extract(month from coalesce(r.day, case when r.occ is null then (r.created_at at time zone 'Asia/Seoul')::date end))::int = any(g.off_months) then 3 else 0 end)
     + (case when r.aud = 'kid' and not exists (select 1 from public.members x join public.gifts h on h.key = any(x.ranking) where x.room_id = p_room and h.grp = g.grp) then 8 else 0 end))::real
  from public.rooms r join public.gifts g on g.aud = r.aud
  left join public.gift_variants v on v.key = g.key and v.tag = case when r.occ in ('seollal','chuseok') then 'holiday' when r.occ in ('xmas','jubilee','anniv') then 'party' end
  where r.id = p_room
$function$;

-- 0032_chores.sql
-- 아이가 풀어 보는 날의 로션과 내의, 연인의 날의 살림은 뒤로 보낸다(혼자 고르기와 같은 규칙)
CREATE OR REPLACE FUNCTION public.pb_room_gifts(p_room text)
 RETURNS TABLE(key text, min integer, max integer, ord integer, ai integer, active boolean, fit real)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select g.key, coalesce(v.min, g.min), coalesce(v.max, g.max), g.ord, coalesce(v.ai, g.ai), g.active,
    ((case when v.key is not null or extract(month from coalesce(r.day, case when r.occ is null then (r.created_at at time zone 'Asia/Seoul')::date end))::int = any(g.on_months) or exists (select 1 from public.gift_occ o where o.occ = r.occ and o.key = g.key) then -0.75
          when extract(month from coalesce(r.day, case when r.occ is null then (r.created_at at time zone 'Asia/Seoul')::date end))::int = any(g.off_months) then 3 else 0 end)
     + (case when (r.occ in ('xmas','child','bday') and g.key in ('k-lotion','k-wear')) or (r.occ in ('valentine','white','pepero','love','couple','anniv')
          and g.key in ('f-paper','f-towel','f-robot','f-pan','f-spoon','f-pot','f-bowl')) then 3 else 0 end)
     + (case when r.aud = 'kid' and not exists (select 1 from public.members x join public.gifts h on h.key = any(x.ranking) where x.room_id = p_room and h.grp = g.grp) then 8 else 0 end))::real
  from public.rooms r join public.gifts g on g.aud = r.aud
  left join public.gift_variants v on v.key = g.key and v.tag = case when r.occ in ('seollal','chuseok') then 'holiday' when r.occ in ('xmas','jubilee','anniv') then 'party' end
  where r.id = p_room
$function$;

-- 0033_season.sql
-- 철 지난 선물은 AI 답이 많이 모였어도 앞에 오지 않게 다섯 칸 뒤로 미룬다(AI 답이 주는 점수는 넉 점 남짓)
CREATE OR REPLACE FUNCTION public.pb_room_gifts(p_room text)
 RETURNS TABLE(key text, min integer, max integer, ord integer, ai integer, active boolean, fit real)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select g.key, coalesce(v.min, g.min), coalesce(v.max, g.max), g.ord, coalesce(v.ai, g.ai), g.active,
    ((case when v.key is not null or extract(month from coalesce(r.day, case when r.occ is null then (r.created_at at time zone 'Asia/Seoul')::date end))::int = any(g.on_months) or exists (select 1 from public.gift_occ o where o.occ = r.occ and o.key = g.key) then -0.75
          when extract(month from coalesce(r.day, case when r.occ is null then (r.created_at at time zone 'Asia/Seoul')::date end))::int = any(g.off_months) then 5 else 0 end)
     + (case when (r.occ in ('xmas','child','bday') and g.key in ('k-lotion','k-wear')) or (r.occ in ('valentine','white','pepero','love','couple','anniv')
          and g.key in ('f-paper','f-towel','f-robot','f-pan','f-spoon','f-pot','f-bowl')) then 3 else 0 end)
     + (case when r.aud = 'kid' and not exists (select 1 from public.members x join public.gifts h on h.key = any(x.ranking) where x.room_id = p_room and h.grp = g.grp) then 8 else 0 end))::real
  from public.rooms r join public.gifts g on g.aud = r.aud
  left join public.gift_variants v on v.key = g.key and v.tag = case when r.occ in ('seollal','chuseok') then 'holiday' when r.occ in ('xmas','jubilee','anniv') then 'party' end
  where r.id = p_room
$function$;

-- 0034_low_ai.sql
-- 1) 예산 때문에 비싼 이름을 뺀 사람에게는, 나눌 때도 남은 이름의 AI 답 횟수로 센다(src/lib/gift/clues.ts의 lowPick과 같은 값)
-- 2) 기다리는 화면에서 방장이 골랐는지 바르게 알린다
create table if not exists public.gift_low (key text not null references public.gifts(key), under int not null, ai int not null, primary key (key, under));
alter table public.gift_low enable row level security;
revoke all on public.gift_low from anon, authenticated;
insert into public.gift_low(key, under, ai) values
  ('c-sleep', 100000, 7),
  ('c-pillow', 100000, 5),
  ('c-wine', 100000, 4),
  ('c-chair', 100000, 3),
  ('c-scent', 100000, 6),
  ('c-scent', 200000, 7),
  ('f-plant', 100000, 5),
  ('f-pot', 100000, 3),
  ('f-glass', 100000, 12),
  ('f-whisky', 100000, 6),
  ('f-whisky', 200000, 8),
  ('f-candle', 50000, 8),
  ('f-music', 200000, 4),
  ('f-ring', 200000, 7),
  ('f-scarf', 200000, 8),
  ('k-cuddle', 50000, 2),
  ('k-block', 100000, 4)
on conflict (key, under) do update set ai = excluded.ai;
-- 때에 맞춰 질문이 바뀐 선물에는 쓰지 않는다(그 질문에는 뺄 이름이 없다)
create or replace function public.pb_ai(p_room text, p_key text, p_ai int, p_hi int) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select l.ai from public.gift_low l where l.key = p_key and p_hi <= l.under
    and not exists (select 1 from public.rooms r join public.gift_variants v on v.key = p_key
      and v.tag = case when r.occ in ('seollal','chuseok') then 'holiday' when r.occ in ('xmas','jubilee','anniv') then 'party' end where r.id = p_room)
    order by l.under limit 1), p_ai);
$$;
revoke all on function public.pb_ai(text, text, int, int) from public, anon, authenticated;
do $do$
declare d text; e text;
begin
  d := pg_get_functiondef('public.pb_assign(text,uuid)'::regprocedure);
  e := replace(d, '- g.ai / 4.0 + g.fit', '- public.pb_ai(p_room, g.key, g.ai, x.budget_hi) / 4.0 + g.fit');
  if e = d then raise exception 'pb_assign: 바꿀 곳이 없음 1'; end if;
  d := e;
  e := replace(d, '+ b.j] + g.ai / 4.0', '+ b.j] + public.pb_ai(p_room, g.key, g.ai, (select x.budget_hi from public.members x where x.id = ids[a.i])) / 4.0');
  if e = d then raise exception 'pb_assign: 바꿀 곳이 없음 2'; end if;
  execute e;
  d := pg_get_functiondef('public.pb_me(text,uuid)'::regprocedure);
  e := replace(d, '(select g.ai from public.pb_room_gifts(p_room) g', '(select public.pb_ai(p_room, g.key, g.ai, m.budget_hi) from public.pb_room_gifts(p_room) g');
  if e = d then raise exception 'pb_me: 바꿀 곳이 없음'; end if;
  execute e;
  d := pg_get_functiondef('public.pb_room_info(text)'::regprocedure);
  e := replace(d, '''waiting'', (', '''host'', exists (select 1 from public.members m where m.id = r.owner_member and m.room_id = r.id), ''waiting'', (');
  if e = d then raise exception 'pb_room_info: 바꿀 곳이 없음'; end if;
  execute e;
end $do$;

-- 0035_split.sql
-- AI 답이 갈리는 선물(1위가 24번 중 8번 미만, 화면의 "갈려요")은 무엇을 살지 또렷하지 않다.
-- 나눌 때 누른 순서 두 칸(8점, 4점이 한 칸)만큼 뒤로 미룬다. 값은 src/lib/gift/clues.ts의 clueScore, lowPick과 같다
update public.gifts set ai = -4 where key = 'c-hot';
update public.gifts set ai = -4 where key = 'c-hike';
update public.gifts set ai = -4 where key = 'c-bag';
update public.gifts set ai = -5 where key = 'f-towel';
update public.gifts set ai = -5 where key = 'f-light';
update public.gifts set ai = -4 where key = 'f-pan';
update public.gifts set ai = -4 where key = 'f-coffee';
update public.gifts set ai = -5 where key = 'k-cuddle';
update public.gifts set ai = -4 where key = 'k-doll';
update public.gifts set ai = -4 where key = 'k-lamp';
update public.gift_variants set ai = -4 where key = 'c-makgeolli' and tag = 'holiday';
update public.gift_low set ai = -5 where key = 'c-chair' and under = 100000;
update public.gift_low set ai = -5 where key = 'f-pot' and under = 100000;
update public.gift_low set ai = -6 where key = 'k-cuddle' and under = 50000;
update public.gift_low set ai = -4 where key = 'k-block' and under = 100000;

-- 0036_room_key.sql
-- 1) 초대로만 들어오는 방은 방장, 고른 사람, 초대받은 사람의 열쇠가 있어야 방 이름과 날, 사람 수를 준다.
--    받을 사람이 방 주소를 보게 되어도 누구 선물인지 알 수 없게 한다
drop function if exists public.pb_room_info(text);
create or replace function public.pb_room_info(p_room text, p_keys text[]) returns json
language sql stable security definer set search_path = '' as $$
  select case when not r.invite_only or r.owner_token::text = any(p_keys)
      or exists (select 1 from public.members m where m.room_id = r.id and m.token::text = any(p_keys))
      or exists (select 1 from public.invites i where i.room_id = r.id and i.token::text = any(p_keys))
    then json_build_object('title', r.title, 'status', r.status, 'expected', r.expected, 'occ', r.occ, 'day', r.day, 'aud', r.aud, 'invite', r.invite_only,
      'host', exists (select 1 from public.members m where m.id = r.owner_member and m.room_id = r.id),
      'waiting', (select count(*) from public.invites i where i.room_id = r.id and i.member_id is null),
      'count', (select count(*) from public.members m where m.room_id = r.id))
    else json_build_object('status', r.status, 'invite', true) end
  from public.rooms r where r.id = p_room and r.expires_at > now()
$$;
revoke all on function public.pb_room_info(text, text[]) from public;
grant execute on function public.pb_room_info(text, text[]) to anon, authenticated;
-- 2) 답이 갈리던 두 단서를 더 또렷한 질문으로 바꿨다(무드등 → 장스탠드, 신혼부부용 식기 → 한식 그릇)
update public.gifts set min = 30000, max = 500000, ai = 13 where key = 'f-light';
update public.gifts set ai = 10 where key = 'f-bowl';
insert into public.gift_low(key, under, ai) values ('f-light', 200000, 8) on conflict (key, under) do update set ai = excluded.ai;

-- 0037_own_first_swap.sql
-- 1) 내가 누른 단서 가운데 예산에 맞는 것이 남아 있으면, 닮은 선물이 함께 나가더라도 그것부터 맡는다(남의 단서와 아무도 안 누른 단서는 +20)
-- 2) 받을 사람이 이미 가진 선물이면 겹치지 않는 다른 선물로 바꾼다. 셋 이하인 방은 한 번, 넷부터는 두 번까지
--    (여러 번 바꿔 보면 안 나오는 단서로 남의 선물이 짐작되므로 횟수를 묶는다)
alter table public.rooms add column if not exists owned text[] not null default '{}'; -- 받을 사람이 이미 가졌다고 한 선물. 이 방에서 다시 나오지 않는다
alter table public.members add column if not exists given text; -- 바꾸기 전에 처음 맡은 선물
alter table public.members add column if not exists swaps int not null default 0;

-- 한 사람에게 한 선물이 얼마나 덜 맞는가(작을수록 먼저). 나눌 때와 바꿀 때 같은 식을 쓴다. boost: 이 점수에 들어간 AI 몫
create or replace function public.pb_costs(p_room text) returns table(id bigint, key text, kin text, min int, ai int, ord int, v real, boost real)
language sql stable security definer set search_path = '' as $$
  with gg as materialized (select * from public.pb_room_gifts(p_room))
  select x.id, g.key, h.kin, g.min, g.ai, g.ord,
    (case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6)
          else case when vt.poor and not own.fits then 2 when vt.n > 0 then 7 else 20 end + case when own.fits then 20 else 0 end end
      - greatest(vt.n - 1, 0) - b.ai / 4.0 + g.fit
      + case when g.min >= x.budget_hi then 40 when g.max <= x.budget_lo then 2 else 0 end)::real, (b.ai / 4.0)::real
    from public.members x cross join gg g join public.gifts h on h.key = g.key
    -- poor: 이 단서를 누른 사람 모두에게 예산보다 비쌈 → 내 단서가 하나도 안 맞는 다른 사람에게 먼저 넘긴다
    cross join lateral (select count(*) as n, bool_and(g.min >= coalesce(y.budget_hi, 2000000000)) as poor from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
    -- own.fits: 내가 누른 단서 중 내 예산에 맞는 게 하나라도 있는가
    cross join lateral (select exists (select 1 from gg o where o.key = any(x.ranking) and o.max > x.budget_lo and (x.budget_hi is null or o.min < x.budget_hi)) as fits) own
    cross join lateral (select public.pb_ai(p_room, g.key, g.ai, x.budget_hi) as ai) b
   where x.room_id = p_room and (g.active or exists (select 1 from public.members z where z.room_id = p_room and g.key = any(z.ranking)))
$$;
revoke all on function public.pb_costs(text) from public, anon, authenticated;

create or replace function public.pb_swaps_left(p_member bigint) returns int
language sql stable security definer set search_path = '' as $$
  select greatest(case when (select count(*) from public.members o where o.room_id = m.room_id) > 3 then 2 else 1 end - m.swaps, 0) from public.members m where m.id = p_member
$$;
revoke all on function public.pb_swaps_left(bigint) from public, anon, authenticated;

create or replace function public.pb_swap(p_room text, p_token uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare m public.members; k text; gone text[]; near text[];
begin
  perform pg_advisory_xact_lock(hashtext(p_room));
  select x.* into m from public.members x join public.rooms r on r.id = x.room_id where r.id = p_room and x.token = p_token and r.status = 'done' and r.expires_at > now();
  if m.id is null then raise exception 'not allowed'; end if;
  if m.bought then raise exception 'already bought'; end if;
  if public.pb_swaps_left(m.id) < 1 then raise exception 'no more swaps'; end if;
  select r.owned || m.pick into gone from public.rooms r where r.id = p_room;
  -- 남이 맡은 것과 닮은 선물, 이미 가진 것과 닮은 선물은 뒤로 미룬다
  select array_agg(g.kin) into near from public.gifts g where g.kin is not null and (g.key = any(gone) or g.key in (select o.pick from public.members o where o.room_id = p_room));
  select c.key into k from public.pb_costs(p_room) c
   where c.id = m.id and c.key <> all(gone) and (m.budget_hi is null or c.min < m.budget_hi)
     and not exists (select 1 from public.members o where o.room_id = p_room and o.pick = c.key)
   order by c.v + case when c.kin = any(near) then 9 else 0 end, c.ai desc, c.ord limit 1;
  if k is null then raise exception 'nothing left'; end if;
  update public.rooms set owned = gone where id = p_room;
  update public.members set pick = k, given = coalesce(given, m.pick), swaps = swaps + 1 where id = m.id;
  return true;
end $$;
revoke all on function public.pb_swap(text, uuid) from public, anon, authenticated;
grant execute on function public.pb_swap(text, uuid) to anon;

CREATE OR REPLACE FUNCTION public.pb_assign(p_room text, p_owner uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  ids bigint[]; keys text[]; kin text[]; used text[]; c real[]; c0 real[]; w real[]; n int; m int;
  perm int[]; taken boolean[]; asg int[]; best int[]; alt int[]; cost real; best_cost real; alt_cost real;
  i int; j int; t int; bj int; bc real; v real;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  select array_agg(id order by id) into ids from public.members where room_id = p_room;
  n := coalesce(array_length(ids, 1), 0);
  if n < 2 then raise exception 'need two'; end if; -- 혼자서는 나눌 것이 없다
  -- c0: 같은 식에서 AI 점수만 뺀 것. "AI 답 없이 나눴다면"을 실제로 다시 나눠 본다.
  with t as materialized (select * from public.pb_costs(p_room))
  select (select array_agg(x.key order by x.ai desc, x.ord) from t x where x.id = ids[1]), (select array_agg(x.kin order by x.ai desc, x.ord) from t x where x.id = ids[1]),
      (select array_agg(x.v order by x.id, x.ai desc, x.ord) from t x), (select array_agg((x.v + x.boost)::real order by x.id, x.ai desc, x.ord) from t x)
    into keys, kin, c, c0;
  m := array_length(keys, 1);
  for t in 1..600 loop
    if t = 301 then -- AI를 빼도 지금 결과만큼 좋으면 "같다"고 본다(동점은 달라진 것으로 치지 않음)
      alt := best; alt_cost := 0;
      for i in 1..n loop alt_cost := alt_cost + c0[(i - 1) * m + best[i]]; end loop;
    end if;
    w := case when t <= 300 then c else c0 end;
    select array_agg(s order by random()) into perm from generate_series(1, n) s;
    taken := array_fill(false, array[m]); asg := array_fill(0, array[n]); cost := 0; used := '{}';
    foreach i in array perm loop
      bj := 0; bc := 1e9;
      for j in 1..m loop
        if not taken[j] then
          -- 인형 둘, 옷 둘처럼 닮은 선물이 한 방에서 함께 나가면 겹친 것과 같아서 뒤로 미룬다
          v := w[(i - 1) * m + j] + case when kin[j] = any(used) then 9 else 0 end;
          if v < bc then bc := v; bj := j; end if;
        end if;
      end loop;
      taken[bj] := true; asg[i] := bj; cost := cost + bc;
      if kin[bj] is not null then used := used || kin[bj]; end if;
    end loop;
    if t <= 300 then
      if best is null or cost < best_cost then best := asg; best_cost := cost; end if;
    elsif cost < alt_cost - 0.001 then alt := asg; alt_cost := cost; end if;
  end loop;
  for i in 1..n loop update public.members set pick = keys[best[i]], plain = keys[alt[i]] where id = ids[i]; end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $$;

CREATE OR REPLACE FUNCTION public.pb_mates(p_room text, p_token uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  with r as (select * from public.rooms where id = p_room and status = 'done' and expires_at > now()),
       ms as (select m.* from public.members m join r on r.id = m.room_id),
       me as (select * from ms where token = p_token)
  select json_build_object(
    'mates', (select json_agg(json_build_object('nickname', nickname, 'bought', bought) order by created_at) from ms),
    'effect', (select case when bool_and(plain is not null) then least(count(*) filter (where plain <> coalesce(given, pick)), case when count(*) > 3 then count(*) else 1 end)::int end from ms),
    'spare', (select case count(*) when 2 then null when 3 then least(count(f.k) - count(distinct f.k), 1) else count(f.k) - count(distinct f.k) end from ms left join lateral (
        select u.k from unnest(ms.ranking) with ordinality u(k, o) join public.pb_room_gifts(p_room) g on g.key = u.k where ms.budget_hi is null or g.min < ms.budget_hi order by u.o limit 1) f on true),
    'votes', (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where (select pick from me) = any(ranking)),
    'mine', (select json_object_agg(k, (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where k = any(ms.ranking))) from me, unnest(me.ranking) k),
    'lost', (select case when (select count(*) from ms) > 3 then exists (select 1 from ms o where o.id <> me.id and o.pick = any(me.ranking[1:coalesce(array_position(me.ranking, me.pick) - 1, 5)])) end from me),
    'pool', (select json_build_object('key', t.k, 'n', case when (select count(*) from ms) > 3 then t.n end) from (
        select k, (select count(*) from ms where k = any(ms.ranking)) as n from me, unnest(me.ranking) k
         where not exists (select 1 from ms o where o.pick = k) and k <> all((select owned from r)::text[]) and exists (select 1 from public.pb_room_gifts(p_room) g where g.key = k and g.min >= 50000 and not exists (select 1 from ms b where k = any(b.ranking) and (b.budget_hi is null or b.budget_hi > g.min)))) t
      where t.n > 1 and (select count(*) from ms) > 3 order by t.n desc, t.k limit 1))
  from r where p_token = r.owner_token or exists (select 1 from me)
$$;

CREATE OR REPLACE FUNCTION public.pb_me(p_room text, p_token uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  select json_build_object('nickname', m.nickname, 'ranking', m.ranking, 'lo', m.budget_lo, 'hi', m.budget_hi,
    'status', r.status, 'given', m.given, 'left', case when r.status = 'done' then public.pb_swaps_left(m.id) end, 'pick', case when r.status = 'done' then m.pick end, 'plain', case when r.status = 'done' and m.given is null and ((select count(*) from public.members o where o.room_id = r.id) > 3
        or (array_position(m.ranking, m.plain) < array_position(m.ranking, m.pick)
          and (select public.pb_ai(p_room, g.key, g.ai, m.budget_hi) from public.pb_room_gifts(p_room) g where g.key = m.pick) > (select public.pb_ai(p_room, g.key, g.ai, m.budget_hi) from public.pb_room_gifts(p_room) g where g.key = m.plain))) then m.plain end, 'bought', m.bought)
  from public.members m join public.rooms r on r.id = m.room_id
  where m.room_id = p_room and m.token = p_token and r.expires_at > now()
$$;

-- 0038_room_summary.sql
-- 나눈 뒤에 누가 골랐는지 없이 예산 평균과 중간값, 고른 선물과 고른 사람 수를 보여 준다
-- 이미 있던 방에는 보이지 않는다(그때 참여한 사람은 이런 요약이 나온다는 안내를 받지 못했다)
alter table public.rooms add column if not exists summed boolean not null default false;
alter table public.rooms alter column summed set default true;
alter table public.members add column if not exists shared boolean not null default false; -- 둘인 방에서 요약을 함께 보기로 동의했는지

create or replace function public.pb_set_shared(p_room text, p_token uuid, p_b boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.members m set shared = p_b from public.rooms r where r.id = m.room_id and r.id = p_room and m.token = p_token and r.status = 'done' and r.expires_at > now();
  if not found then raise exception 'not allowed'; end if;
  return true;
end $$;
revoke all on function public.pb_set_shared(text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.pb_set_shared(text, uuid, boolean) to anon;

CREATE OR REPLACE FUNCTION public.pb_mates(p_room text, p_token uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  with r as (select * from public.rooms where id = p_room and status = 'done' and expires_at > now()),
       ms as (select m.* from public.members m join r on r.id = m.room_id),
       me as (select * from ms where token = p_token)
  select json_build_object(
    'mates', (select json_agg(json_build_object('nickname', nickname, 'bought', bought) order by created_at) from ms),
    'effect', (select case when bool_and(plain is not null) then least(count(*) filter (where plain <> coalesce(given, pick)), case when count(*) > 3 then count(*) else 1 end)::int end from ms),
    'spare', (select case count(*) when 2 then null when 3 then least(count(f.k) - count(distinct f.k), 1) else count(f.k) - count(distinct f.k) end from ms left join lateral (
        select u.k from unnest(ms.ranking) with ordinality u(k, o) join public.pb_room_gifts(p_room) g on g.key = u.k where ms.budget_hi is null or g.min < ms.budget_hi order by u.o limit 1) f on true),
    'votes', (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where (select pick from me) = any(ranking)),
    'mine', (select json_object_agg(k, (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where k = any(ms.ranking))) from me, unnest(me.ranking) k),
    'lost', (select case when (select count(*) from ms) > 3 then exists (select 1 from ms o where o.id <> me.id and o.pick = any(me.ranking[1:coalesce(array_position(me.ranking, me.pick) - 1, 5)])) end from me),
    'pool', (select json_build_object('key', t.k, 'n', case when (select count(*) from ms) > 3 then t.n end) from (
        select k, (select count(*) from ms where k = any(ms.ranking)) as n from me, unnest(me.ranking) k
         where not exists (select 1 from ms o where o.pick = k) and k <> all((select owned from r)::text[]) and exists (select 1 from public.pb_room_gifts(p_room) g where g.key = k and g.min >= 50000 and not exists (select 1 from ms b where k = any(b.ranking) and (b.budget_hi is null or b.budget_hi > g.min)))) t
      where t.n > 1 and (select count(*) from ms) > 3 order by t.n desc, t.k limit 1),
    -- 이름 없는 요약. 셋부터는 모두에게, 둘이면 두 사람이 모두 동의했을 때 두 사람에게만 준다
    'sum', (select case when r.summed and (count(*) > 2 or (bool_and(ms.shared) and exists (select 1 from me))) then json_build_object(
        'avg', (round(avg(b.v) / 5000) * 5000)::int, 'mid', (round(percentile_cont(0.5) within group (order by b.v)::numeric / 5000) * 5000)::int,
        'picks', (select json_agg(json_build_object('key', p.k, 'n', p.n) order by p.n desc, p.k) from (select u.k, count(*)::int as n from ms x, unnest(x.ranking) u(k) group by u.k) p)) end
      from ms cross join lateral (select (case when ms.budget_hi is null then ms.budget_lo else (ms.budget_lo + ms.budget_hi) / 2.0 end)::numeric as v) b),
    -- 둘인 방에서 내가 동의했는지. 상대가 동의했는지는 알리지 않는다
    'shared', (select me.shared from me where r.summed and (select count(*) from ms) = 2))
  from r where p_token = r.owner_token or exists (select 1 from me)
$$;

-- 0039_optional_answers.sql
-- 예산과 단서를 안 정해도 참여할 수 있다. 예산을 안 정하면 budget_lo = 0, budget_hi = null로 둔다
create or replace function public.pb_check(p_ranking text[], p_lo int, p_hi int) returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_ranking is null or cardinality(p_ranking) > 16
     or (select count(distinct x) from unnest(p_ranking) x) <> cardinality(p_ranking)
     or exists (select 1 from unnest(p_ranking) x where x not in (select key from public.gifts)) then
    raise exception 'bad ranking';
  end if;
  if p_lo is null or p_lo < 0 or (p_hi is not null and p_hi < p_lo) then raise exception 'bad budget'; end if;
end $$;

CREATE OR REPLACE FUNCTION public.pb_costs(p_room text)
 RETURNS TABLE(id bigint, key text, kin text, min integer, ai integer, ord integer, v real, boost real)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with gg as materialized (select * from public.pb_room_gifts(p_room))
  select x.id, g.key, h.kin, g.min, g.ai, g.ord,
    (case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6)
          else case when vt.poor and not own.fits then 2 when vt.n > 0 then 7 else 20 end + case when own.fits then 20 else 0 end end
      - greatest(vt.n - 1, 0) - b.ai / 4.0 + g.fit
      + case when g.min >= x.budget_hi then 40 when g.max <= x.budget_lo then 2 else 0 end
      -- 예산을 안 정한 사람에게 남의 단서나 남은 선물로 비싼 것을 맡기지 않는다
      + case when x.budget_lo = 0 and x.budget_hi is null and g.min >= 200000 and g.key <> all(x.ranking) then 12 else 0 end)::real, (b.ai / 4.0)::real
    from public.members x cross join gg g join public.gifts h on h.key = g.key
    -- poor: 이 단서를 누른 사람 모두에게 예산보다 비쌈 → 내 단서가 하나도 안 맞는 다른 사람에게 먼저 넘긴다
    cross join lateral (select count(*) as n, bool_and(g.min >= coalesce(y.budget_hi, 2000000000)) as poor from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
    -- own.fits: 내가 누른 단서 중 내 예산에 맞는 게 하나라도 있는가
    cross join lateral (select exists (select 1 from gg o where o.key = any(x.ranking) and o.max > x.budget_lo and (x.budget_hi is null or o.min < x.budget_hi)) as fits) own
    cross join lateral (select public.pb_ai(p_room, g.key, g.ai, x.budget_hi) as ai) b
   where x.room_id = p_room and (g.active or exists (select 1 from public.members z where z.room_id = p_room and g.key = any(z.ranking)))
$function$;

CREATE OR REPLACE FUNCTION public.pb_mates(p_room text, p_token uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with r as (select * from public.rooms where id = p_room and status = 'done' and expires_at > now()),
       ms as (select m.* from public.members m join r on r.id = m.room_id),
       me as (select * from ms where token = p_token)
  select json_build_object(
    'mates', (select json_agg(json_build_object('nickname', nickname, 'bought', bought) order by created_at) from ms),
    'effect', (select case when bool_and(plain is not null) then least(count(*) filter (where plain <> coalesce(given, pick)), case when count(*) > 3 then count(*) else 1 end)::int end from ms),
    'spare', (select case count(*) when 2 then null when 3 then least(count(f.k) - count(distinct f.k), 1) else count(f.k) - count(distinct f.k) end from ms left join lateral (
        select u.k from unnest(ms.ranking) with ordinality u(k, o) join public.pb_room_gifts(p_room) g on g.key = u.k where ms.budget_hi is null or g.min < ms.budget_hi order by u.o limit 1) f on true),
    'votes', (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where (select pick from me) = any(ranking)),
    'mine', (select json_object_agg(k, (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where k = any(ms.ranking))) from me, unnest(me.ranking) k),
    'lost', (select case when (select count(*) from ms) > 3 then exists (select 1 from ms o where o.id <> me.id and o.pick = any(me.ranking[1:coalesce(array_position(me.ranking, me.pick) - 1, 5)])) end from me),
    'pool', (select json_build_object('key', t.k, 'n', case when (select count(*) from ms) > 3 then t.n end) from (
        select k, (select count(*) from ms where k = any(ms.ranking)) as n from me, unnest(me.ranking) k
         where not exists (select 1 from ms o where o.pick = k) and k <> all((select owned from r)::text[]) and exists (select 1 from public.pb_room_gifts(p_room) g where g.key = k and g.min >= 50000 and not exists (select 1 from ms b where k = any(b.ranking) and (b.budget_hi is null or b.budget_hi > g.min)))) t
      where t.n > 1 and (select count(*) from ms) > 3 order by t.n desc, t.k limit 1),
    -- 이름 없는 요약. 셋부터는 모두에게, 둘이면 두 사람이 모두 동의했을 때 두 사람에게만 준다
    'sum', (select case when r.summed and (count(*) > 2 or (bool_and(ms.shared) and exists (select 1 from me))) then json_build_object(
        -- 예산을 안 정한 사람은 빼고 센다. 셋 이상인 방에서 한 명만 정했으면 그 사람 예산이 그대로 드러나므로 주지 않는다
        'avg', case when count(b.v) > 1 or count(*) = 2 then (round(avg(b.v) / 5000) * 5000)::int end, 'mid', case when count(b.v) > 1 or count(*) = 2 then (round(percentile_cont(0.5) within group (order by b.v)::numeric / 5000) * 5000)::int end, 'unset', count(*) - count(b.v),
        'picks', (select json_agg(json_build_object('key', p.k, 'n', p.n) order by p.n desc, p.k) from (select u.k, count(*)::int as n from ms x, unnest(x.ranking) u(k) group by u.k) p)) end
      from ms cross join lateral (select (case when ms.budget_hi is null then nullif(ms.budget_lo, 0) else (ms.budget_lo + ms.budget_hi) / 2.0 end)::numeric as v) b),
    -- 둘인 방에서 내가 동의했는지. 상대가 동의했는지는 알리지 않는다
    'shared', (select me.shared from me where r.summed and (select count(*) from ms) = 2))
  from r where p_token = r.owner_token or exists (select 1 from me)
$function$;

-- 0040_judge89.sql
-- 1. 셋 이상인 방에서 예산을 정한 사람이 둘 이하면 평균과 중간값을 주지 않는다
-- 2. 아이 선물: 방에서 고른 나이대에서 멀수록 크게 뒤로 보내, 바꿔도 나이에 맞거나 가장 가까운 나이대의 선물이 나온다
-- 3. 친구 생일에는 휴지와 수건을 뒤로 보낸다
CREATE OR REPLACE FUNCTION public.pb_mates(p_room text, p_token uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with r as (select * from public.rooms where id = p_room and status = 'done' and expires_at > now()),
       ms as (select m.* from public.members m join r on r.id = m.room_id),
       me as (select * from ms where token = p_token)
  select json_build_object(
    'mates', (select json_agg(json_build_object('nickname', nickname, 'bought', bought) order by created_at) from ms),
    'effect', (select case when bool_and(plain is not null) then least(count(*) filter (where plain <> coalesce(given, pick)), case when count(*) > 3 then count(*) else 1 end)::int end from ms),
    'spare', (select case count(*) when 2 then null when 3 then least(count(f.k) - count(distinct f.k), 1) else count(f.k) - count(distinct f.k) end from ms left join lateral (
        select u.k from unnest(ms.ranking) with ordinality u(k, o) join public.pb_room_gifts(p_room) g on g.key = u.k where ms.budget_hi is null or g.min < ms.budget_hi order by u.o limit 1) f on true),
    'votes', (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where (select pick from me) = any(ranking)),
    'mine', (select json_object_agg(k, (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where k = any(ms.ranking))) from me, unnest(me.ranking) k),
    'lost', (select case when (select count(*) from ms) > 3 then exists (select 1 from ms o where o.id <> me.id and o.pick = any(me.ranking[1:coalesce(array_position(me.ranking, me.pick) - 1, 5)])) end from me),
    'pool', (select json_build_object('key', t.k, 'n', case when (select count(*) from ms) > 3 then t.n end) from (
        select k, (select count(*) from ms where k = any(ms.ranking)) as n from me, unnest(me.ranking) k
         where not exists (select 1 from ms o where o.pick = k) and k <> all((select owned from r)::text[]) and exists (select 1 from public.pb_room_gifts(p_room) g where g.key = k and g.min >= 50000 and not exists (select 1 from ms b where k = any(b.ranking) and (b.budget_hi is null or b.budget_hi > g.min)))) t
      where t.n > 1 and (select count(*) from ms) > 3 order by t.n desc, t.k limit 1),
    -- 이름 없는 요약. 셋부터는 모두에게, 둘이면 두 사람이 모두 동의했을 때 두 사람에게만 준다
    'sum', (select case when r.summed and (count(*) > 2 or (bool_and(ms.shared) and exists (select 1 from me))) then json_build_object(
        -- 예산을 안 정한 사람은 빼고 센다. 셋 이상인 방에서 둘 이하만 정했으면 내 것을 빼서 남의 예산을 알 수 있으므로 주지 않는다
        'avg', case when count(b.v) > 2 or count(*) = 2 then (round(avg(b.v) / 5000) * 5000)::int end, 'mid', case when count(b.v) > 2 or count(*) = 2 then (round(percentile_cont(0.5) within group (order by b.v)::numeric / 5000) * 5000)::int end, 'unset', count(*) - count(b.v),
        'picks', (select json_agg(json_build_object('key', p.k, 'n', p.n) order by p.n desc, p.k) from (select u.k, count(*)::int as n from ms x, unnest(x.ranking) u(k) group by u.k) p)) end
      from ms cross join lateral (select (case when ms.budget_hi is null then nullif(ms.budget_lo, 0) else (ms.budget_lo + ms.budget_hi) / 2.0 end)::numeric as v) b),
    -- 둘인 방에서 내가 동의했는지. 상대가 동의했는지는 알리지 않는다
    'shared', (select me.shared from me where r.summed and (select count(*) from ms) = 2))
  from r where p_token = r.owner_token or exists (select 1 from me)
$function$;

CREATE OR REPLACE FUNCTION public.pb_room_gifts(p_room text)
 RETURNS TABLE(key text, min integer, max integer, ord integer, ai integer, active boolean, fit real)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select g.key, coalesce(v.min, g.min), coalesce(v.max, g.max), g.ord, coalesce(v.ai, g.ai), g.active,
    ((case when v.key is not null or extract(month from coalesce(r.day, case when r.occ is null then (r.created_at at time zone 'Asia/Seoul')::date end))::int = any(g.on_months) or exists (select 1 from public.gift_occ o where o.occ = r.occ and o.key = g.key) then -0.75
          when extract(month from coalesce(r.day, case when r.occ is null then (r.created_at at time zone 'Asia/Seoul')::date end))::int = any(g.off_months) then 5 else 0 end)
     + (case when (r.occ in ('xmas','child','bday') and g.key in ('k-lotion','k-wear')) or (r.occ in ('valentine','white','pepero','love','couple','anniv')
          and g.key in ('f-paper','f-towel','f-robot','f-pan','f-spoon','f-pot','f-bowl')) or (r.occ = 'bday' and g.key in ('f-paper','f-towel')) then 3 else 0 end)
     -- 방에서 고른 나이대에서 한 단계 멀면 18, 그다음부터 한 단계마다 6씩 더
     + (case when r.aud = 'kid' then coalesce((select case when min(d) = 0 then 0 else 12 + 6 * min(d) end from (
          select abs(h.grp - g.grp) as d from public.members x join public.gifts h on h.key = any(x.ranking) where x.room_id = p_room) t), 0) else 0 end))::real
  from public.rooms r join public.gifts g on g.aud = r.aud
  left join public.gift_variants v on v.key = g.key and v.tag = case when r.occ in ('seollal','chuseok') then 'holiday' when r.occ in ('xmas','jubilee','anniv') then 'party' end
  where r.id = p_room
$function$;

-- scores.sql
-- 데이터에서 계산한 AI 점수. 손으로 고치지 않는다. 다시 만들기: npm run sql
update public.gifts set ai = 5 where key = 'c-neck';
update public.gifts set ai = 8 where key = 'c-calf';
update public.gifts set ai = 9 where key = 'c-sleep';
update public.gifts set ai = 7 where key = 'c-light';
update public.gifts set ai = 9 where key = 'c-pillow';
update public.gifts set ai = 17 where key = 'c-warm';
update public.gifts set ai = -4 where key = 'c-hot';
update public.gifts set ai = 6 where key = 'c-tea';
update public.gifts set ai = 8 where key = 'c-herb';
update public.gifts set ai = 12 where key = 'c-coffee';
update public.gifts set ai = 4 where key = 'c-wine';
update public.gifts set ai = 16 where key = 'c-makgeolli';
update public.gifts set ai = 10 where key = 'c-ginseng';
update public.gifts set ai = 9 where key = 'c-vitamin';
update public.gifts set ai = 13 where key = 'c-quilt';
update public.gifts set ai = 11 where key = 'c-fruit';
update public.gifts set ai = 6 where key = 'c-fry';
update public.gifts set ai = 14 where key = 'c-damp';
update public.gifts set ai = 7 where key = 'c-dust';
update public.gifts set ai = 5 where key = 'c-hike';
update public.gifts set ai = 6 where key = 'c-chair';
update public.gifts set ai = 4 where key = 'c-bag';
update public.gifts set ai = 9 where key = 'c-skin';
update public.gifts set ai = 9 where key = 'c-scent';
update public.gifts set ai = 6 where key = 'f-paper';
update public.gifts set ai = -5 where key = 'f-towel';
update public.gifts set ai = 13 where key = 'f-light';
update public.gifts set ai = 6 where key = 'f-decor';
update public.gifts set ai = 10 where key = 'f-plant';
update public.gifts set ai = 9 where key = 'f-robot';
update public.gifts set ai = 9 where key = 'f-bowl';
update public.gifts set ai = 8 where key = 'f-spoon';
update public.gifts set ai = 7 where key = 'f-pot';
update public.gifts set ai = -5 where key = 'f-pan';
update public.gifts set ai = 9 where key = 'f-capsule';
update public.gifts set ai = 13 where key = 'f-glass';
update public.gifts set ai = -5 where key = 'f-coffee';
update public.gifts set ai = -3 where key = 'f-wine';
update public.gifts set ai = 11 where key = 'f-whisky';
update public.gifts set ai = 9 where key = 'f-choco';
update public.gifts set ai = 9 where key = 'f-hand';
update public.gifts set ai = 12 where key = 'f-candle';
update public.gifts set ai = 15 where key = 'f-music';
update public.gifts set ai = 5 where key = 'f-pen';
update public.gifts set ai = 10 where key = 'f-read';
update public.gifts set ai = 11 where key = 'f-ring';
update public.gifts set ai = 11 where key = 'f-scarf';
update public.gifts set ai = 13 where key = 'f-tumbler';
update public.gifts set ai = -5 where key = 'k-cuddle';
update public.gifts set ai = 12 where key = 'k-clothes';
update public.gifts set ai = 11 where key = 'k-wear';
update public.gifts set ai = 6 where key = 'k-lotion';
update public.gifts set ai = 5 where key = 'k-block';
update public.gifts set ai = 9 where key = 'k-sound';
update public.gifts set ai = 4 where key = 'k-ride';
update public.gifts set ai = 10 where key = 'k-all';
update public.gifts set ai = -4 where key = 'k-doll';
update public.gifts set ai = 11 where key = 'k-magnet';
update public.gifts set ai = 7 where key = 'k-first';
update public.gifts set ai = 10 where key = 'k-figure';
update public.gifts set ai = 12 where key = 'k-board';
update public.gifts set ai = 10 where key = 'k-game';
update public.gifts set ai = 13 where key = 'k-style';
update public.gifts set ai = -4 where key = 'k-lamp';
update public.gift_variants set ai = -4 where key = 'c-makgeolli' and tag = 'holiday';
update public.gift_variants set ai = -3 where key = 'c-wine' and tag = 'party';
delete from public.gift_low;
insert into public.gift_low(key, under, ai) values
  ('c-sleep', 100000, 8),
  ('c-pillow', 100000, 6),
  ('c-chair', 100000, -5),
  ('c-scent', 100000, 6),
  ('c-scent', 200000, 7),
  ('f-light', 200000, 6),
  ('f-plant', 100000, 5),
  ('f-pot', 100000, -5),
  ('f-glass', 100000, 11),
  ('f-whisky', 100000, 6),
  ('f-whisky', 200000, 8),
  ('f-candle', 50000, 8),
  ('f-music', 200000, -7),
  ('f-ring', 200000, 8),
  ('f-scarf', 200000, 8),
  ('k-cuddle', 50000, -6),
  ('k-block', 100000, -4);
