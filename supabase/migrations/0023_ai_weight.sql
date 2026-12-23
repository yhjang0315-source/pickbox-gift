-- AI 답의 또렷함을 두 배로 친다: 1위 횟수 4번 차이가 누른 순서 한 칸과 같다(전에는 8번)
-- 단서는 화면과 같이 서버에서도 3개부터 받는다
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
      - greatest(vt.n - 1, 0) - g.ai / 4.0 + g.fit
      + case when g.min >= x.budget_hi then 40 when g.max < x.budget_lo then 2 else 0 end
      order by x.id, g.ai desc, g.ord)::real[] into c
    from public.members x cross join gg g
    -- poor: 이 단서를 누른 가족 모두에게 예산보다 비쌈 → 예산이 되는 다른 가족에게 먼저 넘긴다
    cross join lateral (select count(*) as n, bool_and(g.min >= coalesce(y.budget_hi, 2000000000)) as poor from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
    -- own.fits: 내가 누른 단서 중 내 예산에 맞는 게 하나라도 있는가(있으면 남의 비싼 단서를 떠맡지 않는다)
    cross join lateral (select exists (select 1 from gg h where h.key = any(x.ranking) and h.max >= x.budget_lo and (x.budget_hi is null or h.min < x.budget_hi)) as fits) own
   where x.room_id = p_room and g.key = any(keys);
  -- c0: 같은 식에서 AI 점수만 뺀 것. "AI 답 없이 나눴다면"을 실제로 다시 나눠 본다.
  select array_agg(c[(a.i - 1) * m + b.j] + g.ai / 4.0 order by a.i, b.j)::real[] into c0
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

create or replace function public.pb_check(p_ranking text[], p_lo int, p_hi int) returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_ranking is null or cardinality(p_ranking) not between 3 and 16
     or (select count(distinct x) from unnest(p_ranking) x) <> cardinality(p_ranking)
     or exists (select 1 from unnest(p_ranking) x where x not in (select key from public.gifts)) then
    raise exception 'bad ranking';
  end if;
  if p_lo is null or p_lo < 0 or (p_hi is not null and p_hi < p_lo) then raise exception 'bad budget'; end if;
end $$;
