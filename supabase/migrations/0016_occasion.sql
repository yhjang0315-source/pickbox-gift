-- 언제 드리는 선물인지(설날, 생신 등)를 방에 두고, 나눌 때 철과 때를 함께 본다. src/lib/gift/clues.ts의 SEASON, VARIANTS와 같아야 한다.
alter table public.rooms add column if not exists occ text check (occ is null or occ in ('seollal','parents','chuseok','xmas','newyear','birthday','jubilee'));
alter table public.rooms add column if not exists day date;
alter table public.gifts add column if not exists on_months int[] not null default '{}';
alter table public.gifts add column if not exists off_months int[] not null default '{}';
update public.gifts g set on_months = v.a, off_months = v.b from (values
  ('c-warm','{10,11,12,1,2}'::int[],'{4,5,6,7,8}'::int[]),
  ('c-quilt','{10,11,12,1,2}'::int[],'{5,6,7,8}'::int[]),
  ('c-herb','{10,11,12,1,2}'::int[],'{}'::int[]),
  ('c-hot','{5,6,7,8}'::int[],'{10,11,12,1,2,3}'::int[]),
  ('c-damp','{5,6,7,8}'::int[],'{10,11,12,1,2}'::int[]),
  ('c-dust','{2,3,4,5}'::int[],'{}'::int[]),
  ('c-hike','{3,4,9,10}'::int[],'{}'::int[]),
  ('c-chair','{3,4,5,9,10}'::int[],'{12,1,2}'::int[])
) v(k, a, b) where g.key = v.k;

-- 때가 맞으면 같은 단서라도 다른 질문의 답으로 바꿔 끼운다(명절이면 막걸리 대신 전통주 선물세트)
create table if not exists public.gift_variants (key text not null references public.gifts(key), tag text not null, min int not null, max int not null, ai int not null, primary key (key, tag));
alter table public.gift_variants enable row level security;
revoke all on public.gift_variants from anon, authenticated;
insert into public.gift_variants(key, tag, min, max, ai) values
  ('c-makgeolli','holiday',30000,100000,3),
  ('c-wine','party',30000,100000,5)
on conflict (key, tag) do update set min = excluded.min, max = excluded.max, ai = excluded.ai;

-- 그 방에서 쓰는 선물표. fit: 때에 맞으면 -0.75(조금 먼저), 철이 지났으면 +3(세 칸 뒤로), 날을 안 정했으면 0
create or replace function public.pb_room_gifts(p_room text) returns table(key text, min int, max int, ord int, ai int, active boolean, fit real)
language sql stable security definer set search_path = '' as $$
  select g.key, coalesce(v.min, g.min), coalesce(v.max, g.max), g.ord, coalesce(v.ai, g.ai), g.active,
    (case when v.key is not null or extract(month from r.day)::int = any(g.on_months) then -0.75 when extract(month from r.day)::int = any(g.off_months) then 3 else 0 end)::real
  from public.rooms r cross join public.gifts g
  left join public.gift_variants v on v.key = g.key and v.tag = case when r.occ in ('seollal','chuseok') then 'holiday' when r.occ in ('xmas','jubilee') then 'party' end
  where r.id = p_room
$$;
revoke all on function public.pb_room_gifts(text) from public, anon, authenticated;

-- 방은 45일 뒤, 더 먼 날의 선물이면 그날에서 일주일 뒤 지운다
drop function if exists public.pb_create_room(text);
create or replace function public.pb_create_room(p_title text, p_occ text default null, p_day date default null) returns json
language plpgsql security definer set search_path = '' as $$
declare r public.rooms;
begin
  perform public.pb_throttle('create', 10);
  p_title := btrim(coalesce(p_title, ''));
  if char_length(p_title) not between 1 and 20 then raise exception 'bad title'; end if;
  if p_occ is null then p_day := null; end if;
  if p_day is not null and p_day not between current_date - 1 and current_date + 370 then raise exception 'bad day'; end if;
  insert into public.rooms(id, title, occ, day, expires_at)
    values (encode(extensions.gen_random_bytes(10), 'hex'), p_title, p_occ, p_day, greatest(now() + interval '45 days', p_day + interval '7 days')) returning * into r;
  return json_build_object('room', r.id, 'owner', r.owner_token);
end $$;
revoke all on function public.pb_create_room(text, text, date) from public, anon, authenticated;
grant execute on function public.pb_create_room(text, text, date) to anon;

create or replace function public.pb_room_info(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('title', r.title, 'status', r.status, 'expected', r.expected, 'occ', r.occ, 'day', r.day, 'count', (select count(*) from public.members m where m.room_id = r.id))
  from public.rooms r where r.id = p_room and r.expires_at > now()
$$;

create or replace function public.pb_assign(p_room text, p_owner uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  ids bigint[]; keys text[]; c real[]; c0 real[]; w real[]; n int; m int;
  perm int[]; taken boolean[]; asg int[]; best int[]; alt int[]; cost real; best_cost real; alt_cost real;
  i int; j int; t int; bj int; bc real; v real;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  select array_agg(id order by id) into ids from public.members where room_id = p_room;
  n := coalesce(array_length(ids, 1), 0);
  if n = 0 then raise exception 'empty room'; end if;
  select array_agg(g.key order by g.ai desc, g.ord) into keys from public.pb_room_gifts(p_room) g
   where g.active or exists (select 1 from public.members x where x.room_id = p_room and g.key = any(x.ranking));
  m := array_length(keys, 1);
  with gg as materialized (select * from public.pb_room_gifts(p_room))
  select array_agg(
      case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6) when vt.poor and not own.fits then 2 when vt.n > 0 then 7 else 20 end
      - greatest(vt.n - 1, 0) - g.ai / 8.0 + g.fit
      + case when g.min >= x.budget_hi then 40 when g.max < x.budget_lo then 2 else 0 end
      order by x.id, g.ai desc, g.ord)::real[] into c
    from public.members x cross join gg g
    -- poor: 이 단서를 누른 가족 모두에게 예산보다 비쌈 → 예산이 되는 다른 가족에게 먼저 넘긴다
    cross join lateral (select count(*) as n, bool_and(g.min >= coalesce(y.budget_hi, 2000000000)) as poor from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
    -- own.fits: 내가 누른 단서 중 내 예산에 맞는 게 하나라도 있는가(있으면 남의 비싼 단서를 떠맡지 않는다)
    cross join lateral (select exists (select 1 from gg h where h.key = any(x.ranking) and h.max >= x.budget_lo and (x.budget_hi is null or h.min < x.budget_hi)) as fits) own
   where x.room_id = p_room and g.key = any(keys);
  -- c0: 같은 식에서 AI 점수만 뺀 것. "AI 답 없이 나눴다면"을 실제로 다시 나눠 본다.
  select array_agg(c[(a.i - 1) * m + b.j] + g.ai / 8.0 order by a.i, b.j)::real[] into c0
    from generate_series(1, n) a(i) cross join generate_series(1, m) b(j) join public.pb_room_gifts(p_room) g on g.key = keys[b.j];
  for t in 1..600 loop
    if t = 301 then -- AI를 빼도 지금 결과만큼 좋으면 "같다"고 본다(동점은 달라진 것으로 치지 않음)
      alt := best; alt_cost := 0;
      for i in 1..n loop alt_cost := alt_cost + c0[(i - 1) * m + best[i]]; end loop;
    end if;
    w := case when t <= 300 then c else c0 end;
    select array_agg(s order by random()) into perm from generate_series(1, n) s;
    taken := array_fill(false, array[m]); asg := array_fill(0, array[n]); cost := 0;
    foreach i in array perm loop
      bj := 0; bc := 1e9;
      for j in 1..m loop
        if not taken[j] then
          v := w[(i - 1) * m + j];
          if v < bc then bc := v; bj := j; end if;
        end if;
      end loop;
      taken[bj] := true; asg[i] := bj; cost := cost + bc;
    end loop;
    if t <= 300 then
      if best is null or cost < best_cost then best := asg; best_cost := cost; end if;
    elsif cost < alt_cost - 0.001 then alt := asg; alt_cost := cost; end if;
  end loop;
  for i in 1..n loop update public.members set pick = keys[best[i]], plain = keys[alt[i]] where id = ids[i]; end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $$;
