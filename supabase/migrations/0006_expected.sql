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
