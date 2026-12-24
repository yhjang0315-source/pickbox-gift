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
