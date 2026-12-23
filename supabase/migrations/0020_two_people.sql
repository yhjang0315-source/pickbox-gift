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
