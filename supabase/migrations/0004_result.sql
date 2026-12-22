-- 나누기가 끝난 방에서만, 방 링크를 가진 가족에게 누가 무엇을 맡았는지 보여 준다(산 물건이 겹치지 않게 서로 확인).
create or replace function public.pb_result(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('nickname', m.nickname, 'pick', m.pick) order by m.created_at), '[]'::json)
  from public.members m join public.rooms r on r.id = m.room_id
  where r.id = p_room and r.status = 'done' and r.expires_at > now()
$$;
revoke all on function public.pb_result(text) from public, anon, authenticated;
grant execute on function public.pb_result(text) to anon;
