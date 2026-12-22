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
