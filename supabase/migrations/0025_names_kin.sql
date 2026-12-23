-- 1) 아직 안 쓴 다른 초대장의 이름으로는 들어오거나 이름을 바꿀 수 없다(초대받은 사람이 끝까지 고른 뒤에야 막히던 일)
-- 2) 옷 둘, 인형 둘처럼 닮은 선물은 남이 누른 다른 단서를 맡는 것보다 뒤로 미룬다(4 → 9)
create or replace function public.pb_name_reserved(p_room text, p_name text, p_key uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.invites i where i.room_id = p_room and i.member_id is null and i.token is distinct from p_key
    and lower(regexp_replace(i.name, '\s', '', 'g')) = lower(regexp_replace(p_name, '\s', '', 'g')));
$$;
revoke all on function public.pb_name_reserved(text, text, uuid) from public, anon, authenticated;
do $do$
declare d text; e text;
begin
  d := pg_get_functiondef('public.pb_join(text,text,text[],int,int,uuid)'::regprocedure);
  e := replace(d, 'if public.pb_name_taken(p_room, p_nickname, null) then', 'if public.pb_name_taken(p_room, p_nickname, null) or public.pb_name_reserved(p_room, p_nickname, p_key) then');
  if e = d then raise exception 'pb_join: 바꿀 곳이 없음'; end if;
  execute e;
  d := pg_get_functiondef('public.pb_update(text,uuid,text,text[],int,int)'::regprocedure);
  e := replace(d, 'if public.pb_name_taken(p_room, p_nickname, p_token) then', 'if public.pb_name_taken(p_room, p_nickname, p_token) or public.pb_name_reserved(p_room, p_nickname, null) then');
  if e = d then raise exception 'pb_update: 바꿀 곳이 없음'; end if;
  execute e;
  d := pg_get_functiondef('public.pb_assign(text,uuid)'::regprocedure);
  e := replace(d, 'case when kin[j] = any(used) then 4 else 0 end', 'case when kin[j] = any(used) then 9 else 0 end');
  if e = d then raise exception 'pb_assign: 바꿀 곳이 없음'; end if;
  execute e;
end $do$;
-- 3) 산지 이름을 빼고 다시 센 값
update public.gifts set ai = 4 where key = 'f-coffee';
