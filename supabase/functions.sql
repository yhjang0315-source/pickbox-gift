-- 읽기용: 마이그레이션을 모두 적용한 뒤의 pb_* 함수 완성본. 설치에는 setup.sql을 쓴다. 다시 만들기: npm run sql

CREATE OR REPLACE FUNCTION public.pb_ai(p_room text, p_key text, p_ai integer, p_hi integer)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((select l.ai from public.gift_low l where l.key = p_key and p_hi <= l.under
    and not exists (select 1 from public.rooms r join public.gift_variants v on v.key = p_key
      and v.tag = case when r.occ in ('seollal','chuseok') then 'holiday' when r.occ in ('xmas','jubilee','anniv') then 'party' end where r.id = p_room)
    order by l.under limit 1), p_ai);
$function$;

CREATE OR REPLACE FUNCTION public.pb_assign(p_room text, p_owner uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  ids bigint[]; keys text[]; kin text[]; used text[]; c real[]; c0 real[]; w real[]; n int; m int;
  perm int[]; taken boolean[]; asg int[]; best int[]; alt int[]; cost real; best_cost real; alt_cost real;
  i int; j int; t int; bj int; bc real; v real;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  select array_agg(id order by id) into ids from public.members where room_id = p_room;
  n := coalesce(array_length(ids, 1), 0);
  if n < 2 then raise exception 'need two'; end if; -- 혼자서는 나눌 것이 없다
  -- c0: 같은 식에서 AI 점수만 뺀 것. "AI 답 없이 나눴다면"을 실제로 다시 나눠 본다.
  with t as materialized (select * from public.pb_costs(p_room))
  select (select array_agg(x.key order by x.ai desc, x.ord) from t x where x.id = ids[1]), (select array_agg(x.kin order by x.ai desc, x.ord) from t x where x.id = ids[1]),
      (select array_agg(x.v order by x.id, x.ai desc, x.ord) from t x), (select array_agg((x.v + x.boost)::real order by x.id, x.ai desc, x.ord) from t x)
    into keys, kin, c, c0;
  m := array_length(keys, 1);
  for t in 1..600 loop
    if t = 301 then -- AI를 빼도 지금 결과만큼 좋으면 "같다"고 본다(동점은 달라진 것으로 치지 않음)
      alt := best; alt_cost := 0;
      for i in 1..n loop alt_cost := alt_cost + c0[(i - 1) * m + best[i]]; end loop;
    end if;
    w := case when t <= 300 then c else c0 end;
    select array_agg(s order by random()) into perm from generate_series(1, n) s;
    taken := array_fill(false, array[m]); asg := array_fill(0, array[n]); cost := 0; used := '{}';
    foreach i in array perm loop
      bj := 0; bc := 1e9;
      for j in 1..m loop
        if not taken[j] then
          -- 인형 둘, 옷 둘처럼 닮은 선물이 한 방에서 함께 나가면 겹친 것과 같아서 뒤로 미룬다
          v := w[(i - 1) * m + j] + case when kin[j] = any(used) then 9 else 0 end;
          if v < bc then bc := v; bj := j; end if;
        end if;
      end loop;
      taken[bj] := true; asg[i] := bj; cost := cost + bc;
      if kin[bj] is not null then used := used || kin[bj]; end if;
    end loop;
    if t <= 300 then
      if best is null or cost < best_cost then best := asg; best_cost := cost; end if;
    elsif cost < alt_cost - 0.001 then alt := asg; alt_cost := cost; end if;
  end loop;
  for i in 1..n loop update public.members set pick = keys[best[i]], plain = keys[alt[i]] where id = ids[i]; end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.pb_check(p_ranking text[], p_lo integer, p_hi integer)
 RETURNS void
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
  if p_ranking is null or cardinality(p_ranking) > 16
     or (select count(distinct x) from unnest(p_ranking) x) <> cardinality(p_ranking)
     or exists (select 1 from unnest(p_ranking) x where x not in (select key from public.gifts)) then
    raise exception 'bad ranking';
  end if;
  if p_lo is null or p_lo < 0 or (p_hi is not null and p_hi < p_lo) then raise exception 'bad budget'; end if;
end $function$;

CREATE OR REPLACE FUNCTION public.pb_cleanup()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  delete from public.rooms where expires_at < now();
  delete from public.hits where at < now() - interval '1 day';
$function$;

CREATE OR REPLACE FUNCTION public.pb_costs(p_room text)
 RETURNS TABLE(id bigint, key text, kin text, min integer, ai integer, ord integer, v real, boost real)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with gg as materialized (select * from public.pb_room_gifts(p_room))
  select x.id, g.key, h.kin, g.min, g.ai, g.ord,
    (case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6)
          else case when vt.poor and not own.fits then 2 when vt.n > 0 then 7 else 20 end + case when own.fits then 20 else 0 end end
      - greatest(vt.n - 1, 0) - b.ai / 4.0 + g.fit
      + case when g.min >= x.budget_hi then 40 when g.max <= x.budget_lo then 2 else 0 end
      -- 예산을 안 정한 사람에게 남의 단서나 남은 선물로 비싼 것을 맡기지 않는다
      + case when x.budget_lo = 0 and x.budget_hi is null and g.min >= 200000 and g.key <> all(x.ranking) then 12 else 0 end)::real, (b.ai / 4.0)::real
    from public.members x cross join gg g join public.gifts h on h.key = g.key
    -- poor: 이 단서를 누른 사람 모두에게 예산보다 비쌈 → 내 단서가 하나도 안 맞는 다른 사람에게 먼저 넘긴다
    cross join lateral (select count(*) as n, bool_and(g.min >= coalesce(y.budget_hi, 2000000000)) as poor from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
    -- own.fits: 내가 누른 단서 중 내 예산에 맞는 게 하나라도 있는가
    cross join lateral (select exists (select 1 from gg o where o.key = any(x.ranking) and o.max > x.budget_lo and (x.budget_hi is null or o.min < x.budget_hi)) as fits) own
    cross join lateral (select public.pb_ai(p_room, g.key, g.ai, x.budget_hi) as ai) b
   where x.room_id = p_room and (g.active or exists (select 1 from public.members z where z.room_id = p_room and g.key = any(z.ranking)))
$function$;

CREATE OR REPLACE FUNCTION public.pb_create_room(p_title text, p_occ text DEFAULT NULL::text, p_day date DEFAULT NULL::date, p_aud text DEFAULT 'parents'::text, p_invite boolean DEFAULT false)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.pb_delete_room(p_room text, p_owner uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  delete from public.rooms where id = p_room and owner_token = p_owner;
  return found;
end $function$;

CREATE OR REPLACE FUNCTION public.pb_invite(p_room text, p_owner uuid, p_name text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.pb_invite_open(p_room text, p_invite uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select json_build_object('name', i.name, 'used', i.member_id is not null)
  from public.invites i join public.rooms r on r.id = i.room_id where i.token = p_invite and r.id = p_room and r.expires_at > now()
$function$;

CREATE OR REPLACE FUNCTION public.pb_invites(p_room text, p_owner uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(json_agg(json_build_object('token', i.token, 'name', coalesce(m.nickname, i.name), 'done', m.id is not null, 'bought', coalesce(m.bought, false)) order by i.created_at), '[]'::json)
  from public.invites i join public.rooms r on r.id = i.room_id left join public.members m on m.id = i.member_id
  where r.id = p_room and r.owner_token = p_owner and r.expires_at > now()
$function$;

CREATE OR REPLACE FUNCTION public.pb_join(p_room text, p_nickname text, p_ranking text[], p_lo integer, p_hi integer, p_key uuid DEFAULT NULL::uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if public.pb_name_taken(p_room, p_nickname, null) or public.pb_name_reserved(p_room, p_nickname, p_key) then raise exception 'name taken'; end if;
  if public.pb_owner_joined(p_room, p_key) then raise exception 'owner joined'; end if;
  insert into public.members(room_id, nickname, ranking, budget_lo, budget_hi) values (p_room, p_nickname, p_ranking, p_lo, p_hi) returning * into m;
  if p_key = r.owner_token then update public.rooms set owner_member = m.id where id = p_room; end if;
  update public.invites set member_id = m.id where token = p_key and room_id = p_room;
  return json_build_object('token', m.token);
end $function$;

CREATE OR REPLACE FUNCTION public.pb_leave(p_room text, p_token uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  delete from public.members m using public.rooms r
  where m.room_id = p_room and m.token = p_token and r.id = m.room_id and r.status = 'open';
  return found;
end $function$;

CREATE OR REPLACE FUNCTION public.pb_mates(p_room text, p_token uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with r as (select * from public.rooms where id = p_room and status = 'done' and expires_at > now()),
       ms as (select m.* from public.members m join r on r.id = m.room_id),
       me as (select * from ms where token = p_token)
  select json_build_object(
    'mates', (select json_agg(json_build_object('nickname', nickname, 'bought', bought) order by created_at) from ms),
    'effect', (select case when bool_and(plain is not null) then least(count(*) filter (where plain <> coalesce(given, pick)), case when count(*) > 3 then count(*) else 1 end)::int end from ms),
    'spare', (select case count(*) when 2 then null when 3 then least(count(f.k) - count(distinct f.k), 1) else count(f.k) - count(distinct f.k) end from ms left join lateral (
        select u.k from unnest(ms.ranking) with ordinality u(k, o) join public.pb_room_gifts(p_room) g on g.key = u.k where ms.budget_hi is null or g.min < ms.budget_hi order by u.o limit 1) f on true),
    'votes', (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where (select pick from me) = any(ranking)),
    'mine', (select json_object_agg(k, (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where k = any(ms.ranking))) from me, unnest(me.ranking) k),
    'lost', (select case when (select count(*) from ms) > 3 then exists (select 1 from ms o where o.id <> me.id and o.pick = any(me.ranking[1:coalesce(array_position(me.ranking, me.pick) - 1, 5)])) end from me),
    'pool', (select json_build_object('key', t.k, 'n', case when (select count(*) from ms) > 3 then t.n end) from (
        select k, (select count(*) from ms where k = any(ms.ranking)) as n from me, unnest(me.ranking) k
         where not exists (select 1 from ms o where o.pick = k) and k <> all((select owned from r)::text[]) and exists (select 1 from public.pb_room_gifts(p_room) g where g.key = k and g.min >= 50000 and not exists (select 1 from ms b where k = any(b.ranking) and (b.budget_hi is null or b.budget_hi > g.min)))) t
      where t.n > 1 and (select count(*) from ms) > 3 order by t.n desc, t.k limit 1),
    -- 이름 없는 요약. 셋부터는 모두에게, 둘이면 두 사람이 모두 동의했을 때 두 사람에게만 준다
    'sum', (select case when r.summed and (count(*) > 2 or (bool_and(ms.shared) and exists (select 1 from me))) then json_build_object(
        -- 예산을 안 정한 사람은 빼고 센다. 셋 이상인 방에서 둘 이하만 정했으면 내 것을 빼서 남의 예산을 알 수 있으므로 주지 않는다
        'avg', case when count(b.v) > 2 or count(*) = 2 then (round(avg(b.v) / 5000) * 5000)::int end, 'mid', case when count(b.v) > 2 or count(*) = 2 then (round(percentile_cont(0.5) within group (order by b.v)::numeric / 5000) * 5000)::int end, 'unset', count(*) - count(b.v),
        'picks', (select json_agg(json_build_object('key', p.k, 'n', p.n) order by p.n desc, p.k) from (select u.k, count(*)::int as n from ms x, unnest(x.ranking) u(k) group by u.k) p)) end
      from ms cross join lateral (select (case when ms.budget_hi is null then nullif(ms.budget_lo, 0) else (ms.budget_lo + ms.budget_hi) / 2.0 end)::numeric as v) b),
    -- 둘인 방에서 내가 동의했는지. 상대가 동의했는지는 알리지 않는다
    'shared', (select me.shared from me where r.summed and (select count(*) from ms) = 2))
  from r where p_token = r.owner_token or exists (select 1 from me)
$function$;

CREATE OR REPLACE FUNCTION public.pb_me(p_room text, p_token uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select json_build_object('nickname', m.nickname, 'ranking', m.ranking, 'lo', m.budget_lo, 'hi', m.budget_hi,
    'status', r.status, 'given', m.given, 'left', case when r.status = 'done' then public.pb_swaps_left(m.id) end, 'pick', case when r.status = 'done' then m.pick end, 'plain', case when r.status = 'done' and m.given is null and ((select count(*) from public.members o where o.room_id = r.id) > 3
        or (array_position(m.ranking, m.plain) < array_position(m.ranking, m.pick)
          and (select public.pb_ai(p_room, g.key, g.ai, m.budget_hi) from public.pb_room_gifts(p_room) g where g.key = m.pick) > (select public.pb_ai(p_room, g.key, g.ai, m.budget_hi) from public.pb_room_gifts(p_room) g where g.key = m.plain))) then m.plain end, 'bought', m.bought)
  from public.members m join public.rooms r on r.id = m.room_id
  where m.room_id = p_room and m.token = p_token and r.expires_at > now()
$function$;

CREATE OR REPLACE FUNCTION public.pb_member_aud()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if exists (select 1 from unnest(new.ranking) k join public.gifts g on g.key = k join public.rooms r on r.id = new.room_id where g.aud <> r.aud) then raise exception 'bad ranking'; end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.pb_name_reserved(p_room text, p_name text, p_key uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from public.invites i where i.room_id = p_room and i.member_id is null and i.token is distinct from p_key
    and lower(regexp_replace(i.name, '\s', '', 'g')) = lower(regexp_replace(p_name, '\s', '', 'g')));
$function$;

CREATE OR REPLACE FUNCTION public.pb_name_taken(p_room text, p_name text, p_except uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from public.members m where m.room_id = p_room
    and lower(regexp_replace(m.nickname, '\s', '', 'g')) = lower(regexp_replace(p_name, '\s', '', 'g'))
    and (p_except is null or m.token <> p_except));
$function$;

CREATE OR REPLACE FUNCTION public.pb_owner_info(p_room text, p_owner uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(json_agg(m.nickname order by m.created_at), '[]'::json)
  from public.members m join public.rooms r on r.id = m.room_id
  where r.id = p_room and r.owner_token = p_owner
$function$;

CREATE OR REPLACE FUNCTION public.pb_owner_joined(p_room text, p_owner uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from public.rooms r join public.members m on m.id = r.owner_member and m.room_id = r.id where r.id = p_room and r.owner_token = p_owner);
$function$;

CREATE OR REPLACE FUNCTION public.pb_room_gifts(p_room text)
 RETURNS TABLE(key text, min integer, max integer, ord integer, ai integer, active boolean, fit real)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select g.key, coalesce(v.min, g.min), coalesce(v.max, g.max), g.ord, coalesce(v.ai, g.ai), g.active,
    ((case when v.key is not null or extract(month from coalesce(r.day, case when r.occ is null then (r.created_at at time zone 'Asia/Seoul')::date end))::int = any(g.on_months) or exists (select 1 from public.gift_occ o where o.occ = r.occ and o.key = g.key) then -0.75
          when extract(month from coalesce(r.day, case when r.occ is null then (r.created_at at time zone 'Asia/Seoul')::date end))::int = any(g.off_months) then 5 else 0 end)
     + (case when (r.occ in ('xmas','child','bday') and g.key in ('k-lotion','k-wear')) or (r.occ in ('valentine','white','pepero','love','couple','anniv')
          and g.key in ('f-paper','f-towel','f-robot','f-pan','f-spoon','f-pot','f-bowl')) or (r.occ = 'bday' and g.key in ('f-paper','f-towel')) then 3 else 0 end)
     -- 방에서 고른 나이대에서 한 단계 멀면 18, 그다음부터 한 단계마다 6씩 더
     + (case when r.aud = 'kid' then coalesce((select case when min(d) = 0 then 0 else 12 + 6 * min(d) end from (
          select abs(h.grp - g.grp) as d from public.members x join public.gifts h on h.key = any(x.ranking) where x.room_id = p_room) t), 0) else 0 end))::real
  from public.rooms r join public.gifts g on g.aud = r.aud
  left join public.gift_variants v on v.key = g.key and v.tag = case when r.occ in ('seollal','chuseok') then 'holiday' when r.occ in ('xmas','jubilee','anniv') then 'party' end
  where r.id = p_room
$function$;

CREATE OR REPLACE FUNCTION public.pb_room_info(p_room text, p_keys text[])
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case when not r.invite_only or r.owner_token::text = any(p_keys)
      or exists (select 1 from public.members m where m.room_id = r.id and m.token::text = any(p_keys))
      or exists (select 1 from public.invites i where i.room_id = r.id and i.token::text = any(p_keys))
    then json_build_object('title', r.title, 'status', r.status, 'expected', r.expected, 'occ', r.occ, 'day', r.day, 'aud', r.aud, 'invite', r.invite_only,
      'host', exists (select 1 from public.members m where m.id = r.owner_member and m.room_id = r.id),
      'waiting', (select count(*) from public.invites i where i.room_id = r.id and i.member_id is null),
      'count', (select count(*) from public.members m where m.room_id = r.id))
    else json_build_object('status', r.status, 'invite', true) end
  from public.rooms r where r.id = p_room and r.expires_at > now()
$function$;

CREATE OR REPLACE FUNCTION public.pb_set_bought(p_room text, p_token uuid, p_b boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.members m set bought = p_b from public.rooms r
   where m.room_id = r.id and r.id = p_room and m.token = p_token and r.status = 'done';
  return found;
end $function$;

CREATE OR REPLACE FUNCTION public.pb_set_expected(p_room text, p_owner uuid, p_n integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_n is not null and p_n not between 2 and 12 then raise exception 'bad number'; end if;
  update public.rooms set expected = p_n where id = p_room and owner_token = p_owner and status = 'open';
  return found;
end $function$;

CREATE OR REPLACE FUNCTION public.pb_set_shared(p_room text, p_token uuid, p_b boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.members m set shared = p_b from public.rooms r where r.id = m.room_id and r.id = p_room and m.token = p_token and r.status = 'done' and r.expires_at > now();
  if not found then raise exception 'not allowed'; end if;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.pb_swap(p_room text, p_token uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.members; k text; gone text[]; near text[];
begin
  perform pg_advisory_xact_lock(hashtext(p_room));
  select x.* into m from public.members x join public.rooms r on r.id = x.room_id where r.id = p_room and x.token = p_token and r.status = 'done' and r.expires_at > now();
  if m.id is null then raise exception 'not allowed'; end if;
  if m.bought then raise exception 'already bought'; end if;
  if public.pb_swaps_left(m.id) < 1 then raise exception 'no more swaps'; end if;
  select r.owned || m.pick into gone from public.rooms r where r.id = p_room;
  -- 남이 맡은 것과 닮은 선물, 이미 가진 것과 닮은 선물은 뒤로 미룬다
  select array_agg(g.kin) into near from public.gifts g where g.kin is not null and (g.key = any(gone) or g.key in (select o.pick from public.members o where o.room_id = p_room));
  select c.key into k from public.pb_costs(p_room) c
   where c.id = m.id and c.key <> all(gone) and (m.budget_hi is null or c.min < m.budget_hi)
     and not exists (select 1 from public.members o where o.room_id = p_room and o.pick = c.key)
   order by c.v + case when c.kin = any(near) then 9 else 0 end, c.ai desc, c.ord limit 1;
  if k is null then raise exception 'nothing left'; end if;
  update public.rooms set owned = gone where id = p_room;
  update public.members set pick = k, given = coalesce(given, m.pick), swaps = swaps + 1 where id = m.id;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.pb_swaps_left(p_member bigint)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select greatest(case when (select count(*) from public.members o where o.room_id = m.room_id) > 3 then 2 else 1 end - m.swaps, 0) from public.members m where m.id = p_member
$function$;

CREATE OR REPLACE FUNCTION public.pb_throttle(p_kind text, p_max integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_ip text := coalesce(nullif(split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1), ''), 'unknown');
begin
  if (select count(*) from public.hits where ip = v_ip and kind = p_kind and at > now() - interval '1 hour') >= p_max then
    raise exception 'too many requests';
  end if;
  insert into public.hits(ip, kind) values (v_ip, p_kind);
end $function$;

CREATE OR REPLACE FUNCTION public.pb_uninvite(p_room text, p_owner uuid, p_invite uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare i public.invites;
begin
  perform pg_advisory_xact_lock(hashtext(p_room));
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  delete from public.invites where token = p_invite and room_id = p_room returning * into i;
  if i.member_id is not null then delete from public.members where id = i.member_id; end if;
  return i.token is not null;
end $function$;

CREATE OR REPLACE FUNCTION public.pb_update(p_room text, p_token uuid, p_nickname text, p_ranking text[], p_lo integer, p_hi integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists (select 1 from public.rooms where id = p_room and status = 'open' and expires_at > now()) then raise exception 'room closed'; end if;
  p_nickname := btrim(coalesce(p_nickname, ''));
  if char_length(p_nickname) not between 1 and 12 then raise exception 'bad nickname'; end if;
  perform public.pb_check(p_ranking, p_lo, p_hi);
  perform pg_advisory_xact_lock(hashtext(p_room));
  if public.pb_name_taken(p_room, p_nickname, p_token) or public.pb_name_reserved(p_room, p_nickname, null) then raise exception 'name taken'; end if;
  update public.members set nickname = p_nickname, ranking = p_ranking, budget_lo = p_lo, budget_hi = p_hi where room_id = p_room and token = p_token;
  return found;
end $function$;
