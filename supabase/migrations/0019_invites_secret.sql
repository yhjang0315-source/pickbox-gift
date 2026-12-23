-- 1) 초대받은 사람만 들어오는 방: 방장이 이름마다 초대장(무작위 열쇠)을 만들고, 초대장 하나로 한 사람만 들어온다.
-- 2) 나눈 뒤에는 각자 자기 선물만: 남의 선물과 모인 단서를 돌려주던 함수를 없애고, 방장에게도 주지 않는다.
alter table public.rooms add column if not exists invite_only boolean not null default false;
create table if not exists public.invites (
  token uuid primary key default gen_random_uuid(),
  room_id text not null references public.rooms(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 12),
  member_id bigint unique references public.members(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists invites_room on public.invites(room_id);
alter table public.invites enable row level security;
revoke all on public.invites from public, anon, authenticated;

-- 방 만들기: p_invite가 참이면 초대받은 사람만(예전 화면은 이 값 없이 부른다)
drop function if exists public.pb_create_room(text, text, date, text);
create or replace function public.pb_create_room(p_title text, p_occ text default null, p_day date default null, p_aud text default 'parents', p_invite boolean default false) returns json
language plpgsql security definer set search_path = '' as $$
declare r public.rooms;
begin
  perform public.pb_throttle('create', 10);
  p_title := btrim(coalesce(p_title, ''));
  if char_length(p_title) not between 1 and 20 then raise exception 'bad title'; end if;
  if p_occ is null then p_day := null; end if;
  if p_day is not null and p_day not between current_date - 1 and current_date + 370 then raise exception 'bad day'; end if;
  insert into public.rooms(id, title, occ, day, aud, invite_only, expires_at)
    values (encode(extensions.gen_random_bytes(10), 'hex'), p_title, p_occ, p_day, coalesce(p_aud, 'parents'), coalesce(p_invite, false), greatest(now() + interval '45 days', p_day + interval '7 days')) returning * into r;
  return json_build_object('room', r.id, 'owner', r.owner_token);
end $$;
revoke all on function public.pb_create_room(text, text, date, text, boolean) from public, anon, authenticated;
grant execute on function public.pb_create_room(text, text, date, text, boolean) to anon;

create or replace function public.pb_room_info(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('title', r.title, 'status', r.status, 'expected', r.expected, 'occ', r.occ, 'day', r.day, 'aud', r.aud, 'invite', r.invite_only,
    'waiting', (select count(*) from public.invites i where i.room_id = r.id and i.member_id is null),
    'count', (select count(*) from public.members m where m.room_id = r.id))
  from public.rooms r where r.id = p_room and r.expires_at > now()
$$;

create or replace function public.pb_invite(p_room text, p_owner uuid, p_name text) returns json
language plpgsql security definer set search_path = '' as $$
declare i public.invites;
begin
  perform public.pb_throttle('invite', 60);
  p_name := btrim(coalesce(p_name, ''));
  if char_length(p_name) not between 1 and 12 then raise exception 'bad nickname'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and invite_only and status = 'open' and expires_at > now()) then raise exception 'not allowed'; end if;
  if (select count(*) from public.invites where room_id = p_room) >= 11 then raise exception 'room full'; end if;
  if exists (select 1 from public.invites where room_id = p_room and lower(name) = lower(p_name)) or public.pb_name_taken(p_room, p_name, null) then raise exception 'name taken'; end if;
  insert into public.invites(room_id, name) values (p_room, p_name) returning * into i;
  return json_build_object('token', i.token);
end $$;

-- 초대 거두기: 이미 골랐으면 그 사람이 고른 것도 함께 지운다(나누기 전까지만)
create or replace function public.pb_uninvite(p_room text, p_owner uuid, p_invite uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare i public.invites;
begin
  perform pg_advisory_xact_lock(hashtext(p_room));
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  delete from public.invites where token = p_invite and room_id = p_room returning * into i;
  if i.member_id is not null then delete from public.members where id = i.member_id; end if;
  return i.token is not null;
end $$;

-- 방장이 보는 초대 목록: 누가 골랐는지와 샀는지만. 무엇을 골랐고 맡았는지는 없다
create or replace function public.pb_invites(p_room text, p_owner uuid) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('token', i.token, 'name', coalesce(m.nickname, i.name), 'done', m.id is not null, 'bought', coalesce(m.bought, false)) order by i.created_at), '[]'::json)
  from public.invites i join public.rooms r on r.id = i.room_id left join public.members m on m.id = i.member_id
  where r.id = p_room and r.owner_token = p_owner and r.expires_at > now()
$$;

-- 초대장을 연 사람에게: 적힌 이름과, 이미 쓴 초대장인지
create or replace function public.pb_invite_open(p_room text, p_invite uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('name', i.name, 'used', i.member_id is not null)
  from public.invites i join public.rooms r on r.id = i.room_id where i.token = p_invite and r.id = p_room and r.expires_at > now()
$$;

drop function if exists public.pb_join(text, text, text[], int, int);
create or replace function public.pb_join(p_room text, p_nickname text, p_ranking text[], p_lo int, p_hi int, p_key uuid default null) returns json
language plpgsql security definer set search_path = '' as $$
declare m public.members; r public.rooms;
begin
  perform public.pb_throttle('join', 30);
  perform pg_advisory_xact_lock(hashtext(p_room));
  select * into r from public.rooms where id = p_room and status = 'open' and expires_at > now();
  if r.id is null then raise exception 'room closed'; end if;
  -- 초대받은 사람만 들어오는 방이면 방장 열쇠나 아직 안 쓴 초대장이 있어야 한다
  if r.invite_only and p_key is distinct from r.owner_token and not exists (select 1 from public.invites where token = p_key and room_id = p_room and member_id is null) then raise exception 'not invited'; end if;
  p_nickname := btrim(coalesce(p_nickname, ''));
  if char_length(p_nickname) not between 1 and 12 then raise exception 'bad nickname'; end if;
  perform public.pb_check(p_ranking, p_lo, p_hi);
  if (select count(*) from public.members where room_id = p_room) >= 12 then raise exception 'room full'; end if;
  if public.pb_name_taken(p_room, p_nickname, null) then raise exception 'name taken'; end if;
  insert into public.members(room_id, nickname, ranking, budget_lo, budget_hi) values (p_room, p_nickname, p_ranking, p_lo, p_hi) returning * into m;
  update public.invites set member_id = m.id where token = p_key and room_id = p_room;
  return json_build_object('token', m.token);
end $$;

-- 나눈 뒤 함께 보는 것: 방에 있는 사람(참여자 열쇠나 방장 열쇠)에게만, 이름과 "샀어요"까지만. 남의 선물 이름은 어디에도 없다.
--  spare: 각자 첫 번째 단서대로 샀다면 겹쳤을 개수, votes: 내가 맡은 단서를 누른 사람 수,
--  lost: 내가 더 먼저 누른 것이 겹치지 않게 나누느라 빠졌는지(무엇인지는 말하지 않는다), mine: 내가 누른 단서를 각각 몇 명이 눌렀는지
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
    'lost', (select exists (select 1 from ms o where o.id <> me.id and o.pick = any(me.ranking[1:coalesce(array_position(me.ranking, me.pick) - 1, 5)])) from me))
  from r where p_token = r.owner_token or exists (select 1 from me)
$$;

drop function if exists public.pb_result(text);
drop function if exists public.pb_clues(text);
drop function if exists public.pb_overlap(text);
drop function if exists public.pb_effect(text);

revoke all on function public.pb_invite(text, uuid, text), public.pb_uninvite(text, uuid, uuid), public.pb_invites(text, uuid), public.pb_invite_open(text, uuid), public.pb_join(text, text, text[], int, int, uuid), public.pb_mates(text, uuid) from public, anon, authenticated;
grant execute on function public.pb_invite(text, uuid, text), public.pb_uninvite(text, uuid, uuid), public.pb_invites(text, uuid), public.pb_invite_open(text, uuid), public.pb_join(text, text, text[], int, int, uuid), public.pb_mates(text, uuid) to anon;
