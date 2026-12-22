-- 한 방에 같은 이름이 둘이면 결과에서 누가 누군지 알 수 없다. 띄어쓰기만 다른 것도 같은 이름으로 본다.
create or replace function public.pb_name_taken(p_room text, p_name text, p_except uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.room_id = p_room
    and lower(regexp_replace(m.nickname, '\s', '', 'g')) = lower(regexp_replace(p_name, '\s', '', 'g'))
    and (p_except is null or m.token <> p_except));
$$;
revoke all on function public.pb_name_taken(text, text, uuid) from public, anon, authenticated;

create or replace function public.pb_join(p_room text, p_nickname text, p_ranking text[], p_lo int, p_hi int) returns json
language plpgsql security definer set search_path = '' as $$
declare m public.members;
begin
  perform public.pb_throttle('join', 30);
  if not exists (select 1 from public.rooms where id = p_room and status = 'open' and expires_at > now()) then raise exception 'room closed'; end if;
  p_nickname := btrim(coalesce(p_nickname, ''));
  if char_length(p_nickname) not between 1 and 12 then raise exception 'bad nickname'; end if;
  perform public.pb_check(p_ranking, p_lo, p_hi);
  perform pg_advisory_xact_lock(hashtext(p_room));
  if (select count(*) from public.members where room_id = p_room) >= 12 then raise exception 'room full'; end if;
  if public.pb_name_taken(p_room, p_nickname, null) then raise exception 'name taken'; end if;
  insert into public.members(room_id, nickname, ranking, budget_lo, budget_hi) values (p_room, p_nickname, p_ranking, p_lo, p_hi) returning * into m;
  return json_build_object('token', m.token);
end $$;

create or replace function public.pb_update(p_room text, p_token uuid, p_nickname text, p_ranking text[], p_lo int, p_hi int) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.rooms where id = p_room and status = 'open' and expires_at > now()) then raise exception 'room closed'; end if;
  p_nickname := btrim(coalesce(p_nickname, ''));
  if char_length(p_nickname) not between 1 and 12 then raise exception 'bad nickname'; end if;
  perform public.pb_check(p_ranking, p_lo, p_hi);
  perform pg_advisory_xact_lock(hashtext(p_room));
  if public.pb_name_taken(p_room, p_nickname, p_token) then raise exception 'name taken'; end if;
  update public.members set nickname = p_nickname, ranking = p_ranking, budget_lo = p_lo, budget_hi = p_hi where room_id = p_room and token = p_token;
  return found;
end $$;
