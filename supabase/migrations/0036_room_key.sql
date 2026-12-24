-- 1) 초대로만 들어오는 방은 방장, 고른 사람, 초대받은 사람의 열쇠가 있어야 방 이름과 날, 사람 수를 준다.
--    받을 사람이 방 주소를 보게 되어도 누구 선물인지 알 수 없게 한다
drop function if exists public.pb_room_info(text);
create or replace function public.pb_room_info(p_room text, p_keys text[]) returns json
language sql stable security definer set search_path = '' as $$
  select case when not r.invite_only or r.owner_token::text = any(p_keys)
      or exists (select 1 from public.members m where m.room_id = r.id and m.token::text = any(p_keys))
      or exists (select 1 from public.invites i where i.room_id = r.id and i.token::text = any(p_keys))
    then json_build_object('title', r.title, 'status', r.status, 'expected', r.expected, 'occ', r.occ, 'day', r.day, 'aud', r.aud, 'invite', r.invite_only,
      'host', exists (select 1 from public.members m where m.id = r.owner_member and m.room_id = r.id),
      'waiting', (select count(*) from public.invites i where i.room_id = r.id and i.member_id is null),
      'count', (select count(*) from public.members m where m.room_id = r.id))
    else json_build_object('status', r.status, 'invite', true) end
  from public.rooms r where r.id = p_room and r.expires_at > now()
$$;
revoke all on function public.pb_room_info(text, text[]) from public;
grant execute on function public.pb_room_info(text, text[]) to anon, authenticated;
-- 2) 답이 갈리던 두 단서를 더 또렷한 질문으로 바꿨다(무드등 → 장스탠드, 신혼부부용 식기 → 한식 그릇)
update public.gifts set min = 30000, max = 500000, ai = 13 where key = 'f-light';
update public.gifts set ai = 10 where key = 'f-bowl';
insert into public.gift_low(key, under, ai) values ('f-light', 200000, 8) on conflict (key, under) do update set ai = excluded.ai;
