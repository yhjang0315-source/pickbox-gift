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
