-- pickbox: 선물 방과 참여자. 표는 직접 읽을 수 없고(RLS, 정책 없음) 아래 함수로만 다룬다.
-- 다른 사람이 어떤 품목을 받았는지는 어떤 함수도 돌려주지 않는다.
create table public.rooms (
  id text primary key,
  owner_token uuid not null default gen_random_uuid(),
  recipient text not null check (char_length(recipient) between 1 and 20),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '45 days'
);
create table public.members (
  id bigint generated always as identity primary key,
  room_id text not null references public.rooms(id) on delete cascade,
  token uuid not null default gen_random_uuid() unique,
  nickname text not null check (char_length(nickname) between 1 and 12),
  ranking text[] not null,
  pick text,
  created_at timestamptz not null default now()
);
create unique index members_room_pick on public.members(room_id, pick) where pick is not null;
create index members_room on public.members(room_id);
alter table public.rooms enable row level security;
alter table public.members enable row level security;
revoke all on public.rooms, public.members from anon, authenticated;

create or replace function public.pb_gift_keys() returns text[] language sql immutable set search_path = '' as $$
  select array['products-health-vitamins','products-food-tea','products-food-coffee','products-health-massage',
    'products-health-monitors','products-health-sleep','products-home-bedding','products-food-wine',
    'products-food-makgeolli','products-beauty-skincare','products-beauty-fragrance','products-fashion-bags',
    'products-fashion-watches','products-sports-camping','products-home-appliances-small','products-home-air']
$$;

create or replace function public.pb_create_room(p_recipient text) returns json
language plpgsql security definer set search_path = '' as $$
declare r public.rooms;
begin
  delete from public.rooms where expires_at < now();
  p_recipient := btrim(coalesce(p_recipient, ''));
  if char_length(p_recipient) not between 1 and 20 then raise exception 'bad recipient'; end if;
  insert into public.rooms(id, recipient) values (encode(extensions.gen_random_bytes(6), 'hex'), p_recipient) returning * into r;
  return json_build_object('room', r.id, 'owner', r.owner_token);
end $$;

create or replace function public.pb_room_info(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('recipient', r.recipient, 'expires_at', r.expires_at,
    'nicknames', coalesce((select json_agg(m.nickname order by m.created_at) from public.members m where m.room_id = r.id), '[]'::json))
  from public.rooms r where r.id = p_room and r.expires_at > now()
$$;

create or replace function public.pb_join(p_room text, p_nickname text, p_ranking text[]) returns json
language plpgsql security definer set search_path = '' as $$
declare k text; chosen text; m public.members;
begin
  if not exists (select 1 from public.rooms where id = p_room and expires_at > now()) then raise exception 'no room'; end if;
  p_nickname := btrim(coalesce(p_nickname, ''));
  if char_length(p_nickname) not between 1 and 12 then raise exception 'bad nickname'; end if;
  if p_ranking is null or cardinality(p_ranking) not between 1 and 16 or not (p_ranking <@ public.pb_gift_keys()) then raise exception 'bad ranking'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  if (select count(*) from public.members where room_id = p_room) >= 12 then raise exception 'room full'; end if;
  foreach k in array p_ranking loop
    if not exists (select 1 from public.members where room_id = p_room and pick = k) then chosen := k; exit; end if;
  end loop;
  insert into public.members(room_id, nickname, ranking, pick) values (p_room, p_nickname, p_ranking, chosen) returning * into m;
  return json_build_object('token', m.token, 'pick', m.pick);
end $$;

create or replace function public.pb_me(p_room text, p_token uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('nickname', m.nickname, 'pick', m.pick, 'ranking', m.ranking)
  from public.members m join public.rooms r on r.id = m.room_id
  where m.room_id = p_room and m.token = p_token and r.expires_at > now()
$$;

create or replace function public.pb_leave(p_room text, p_token uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.members where room_id = p_room and token = p_token;
  return found;
end $$;

create or replace function public.pb_delete_room(p_room text, p_owner uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.rooms where id = p_room and owner_token = p_owner;
  return found;
end $$;

revoke all on function public.pb_gift_keys(), public.pb_create_room(text), public.pb_room_info(text), public.pb_join(text, text, text[]),
  public.pb_me(text, uuid), public.pb_leave(text, uuid), public.pb_delete_room(text, uuid) from public;
grant execute on function public.pb_create_room(text), public.pb_room_info(text), public.pb_join(text, text, text[]),
  public.pb_me(text, uuid), public.pb_leave(text, uuid), public.pb_delete_room(text, uuid) to anon;
