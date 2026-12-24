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
