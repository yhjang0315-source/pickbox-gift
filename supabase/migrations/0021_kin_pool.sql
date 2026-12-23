-- 1) 닮은 선물(인형 둘, 옷 둘, 차 둘…)은 한 방에서 함께 나가지 않게 뒤로 미룬다. 2) 혼자인 방은 나누지 않는다.
-- 3) 여럿이 눌렀는데 비싸서 아무도 못 맡은 단서는, 그 단서를 누른 사람에게만 알려 모아서 살 수 있게 한다(pool).
-- 4) 셋 이하인 방에서는 "먼저 누른 것이 다른 사람에게 갔다"는 까닭을 돌려주지 않는다.
alter table public.gifts add column if not exists kin text;
update public.gifts g set kin = v.kin from (values
  ('c-neck','massage'),('c-calf','massage'),('c-tea','tea'),('c-herb','tea'),('c-ginseng','health'),('c-vitamin','health'),
  ('f-pot','cookware'),('f-pan','cookware'),('k-cuddle','doll'),('k-doll','doll'),('k-clothes','clothes'),('k-wear','clothes'),('k-style','clothes'),
  ('k-first','boardgame'),('k-board','boardgame')) v(key, kin) where g.key = v.key;
-- 원두 답에서 산지 이름(제품이 아님)을 빼고 다시 센 값
update public.gifts set ai = 6 where key = 'f-coffee';

create or replace function public.pb_assign(p_room text, p_owner uuid) returns int
language plpgsql security definer set search_path = '' as $$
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
  select array_agg(g.key order by g.ai desc, g.ord) into keys from public.pb_room_gifts(p_room) g
   where g.active or exists (select 1 from public.members x where x.room_id = p_room and g.key = any(x.ranking));
  m := array_length(keys, 1);
  select array_agg(g.kin order by k.o) into kin from unnest(keys) with ordinality k(key, o) join public.gifts g on g.key = k.key;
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
    taken := array_fill(false, array[m]); asg := array_fill(0, array[n]); cost := 0; used := '{}';
    foreach i in array perm loop
      bj := 0; bc := 1e9;
      for j in 1..m loop
        if not taken[j] then
          -- 인형 둘, 옷 둘처럼 닮은 선물이 한 방에서 함께 나가면 겹친 것과 같아서 뒤로 미룬다
          v := w[(i - 1) * m + j] + case when kin[j] = any(used) then 4 else 0 end;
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
end $$;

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
    'lost', (select case when (select count(*) from ms) > 3 then exists (select 1 from ms o where o.id <> me.id and o.pick = any(me.ranking[1:coalesce(array_position(me.ranking, me.pick) - 1, 5)])) end from me),
    'pool', (select json_build_object('key', t.k, 'n', t.n) from (
        select k, (select count(*) from ms where k = any(ms.ranking)) as n from me, unnest(me.ranking) k
         where not exists (select 1 from ms o where o.pick = k) and exists (select 1 from public.pb_room_gifts(p_room) g where g.key = k and g.min >= 50000)) t
      where t.n > 1 order by t.n desc, t.k limit 1))
  from r where p_token = r.owner_token or exists (select 1 from me)
$$;
revoke all on function public.pb_assign(text, uuid), public.pb_mates(text, uuid) from public, anon, authenticated;
grant execute on function public.pb_assign(text, uuid), public.pb_mates(text, uuid) to anon;
