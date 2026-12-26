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
