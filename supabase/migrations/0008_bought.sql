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
