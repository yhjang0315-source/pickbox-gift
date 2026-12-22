-- 방장에게만 누가 골랐는지(별명) 보여 준다. 품목은 보이지 않는다.
create or replace function public.pb_owner_info(p_room text, p_owner uuid) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(m.nickname order by m.created_at), '[]'::json)
  from public.members m join public.rooms r on r.id = m.room_id
  where r.id = p_room and r.owner_token = p_owner
$$;
revoke all on function public.pb_owner_info(text, uuid) from public, anon, authenticated;
grant execute on function public.pb_owner_info(text, uuid) to anon;
