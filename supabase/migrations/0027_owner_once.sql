-- 방장도 한 번만 참여한다. 방장 링크를 다른 브라우저에서 열고 또 고르면 한 사람이 두 몫으로 나뉘던 일을 막는다.
-- 참여를 취소하면(그 기록이 지워지면) 다시 참여할 수 있다.
alter table public.rooms add column if not exists owner_member bigint;
create or replace function public.pb_owner_joined(p_room text, p_owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rooms r join public.members m on m.id = r.owner_member and m.room_id = r.id where r.id = p_room and r.owner_token = p_owner);
$$;
revoke all on function public.pb_owner_joined(text, uuid) from public, anon, authenticated;
grant execute on function public.pb_owner_joined(text, uuid) to anon;
do $do$
declare d text; e text;
begin
  d := pg_get_functiondef('public.pb_join(text,text,text[],int,int,uuid)'::regprocedure);
  e := replace(d, '  insert into public.members(', '  if public.pb_owner_joined(p_room, p_key) then raise exception ''owner joined''; end if;
  insert into public.members(');
  e := replace(e, '  update public.invites set member_id = m.id', '  if p_key = r.owner_token then update public.rooms set owner_member = m.id where id = p_room; end if;
  update public.invites set member_id = m.id');
  if e not like '%owner joined%' or e not like '%set owner_member = m.id%' then raise exception 'pb_join: 바꿀 곳이 없음'; end if;
  execute e;
end $do$;
