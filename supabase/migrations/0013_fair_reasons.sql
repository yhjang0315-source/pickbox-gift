-- 예산 상한과 최저가가 같은 경우(5만 원 상한, 5만 원부터)는 예산 밖으로 본다.
-- 누른 가족 모두에게 비싼 단서는, 내 예산에 맞는 내 단서가 없는 가족에게만 먼저 넘긴다.
-- src/pages/r.astro의 "왜 이걸 맡았는지"가 같은 점수를 쓰므로 함께 고쳐야 한다.
create or replace function public.pb_assign(p_room text, p_owner uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  ids bigint[]; keys text[]; c real[]; n int; m int;
  perm int[]; taken boolean[]; asg int[]; best int[]; cost real; best_cost real;
  i int; j int; t int; bj int; bc real; v real;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  select array_agg(id order by id) into ids from public.members where room_id = p_room;
  n := coalesce(array_length(ids, 1), 0);
  if n = 0 then raise exception 'empty room'; end if;
  select array_agg(g.key order by g.ai desc, g.ord) into keys from public.gifts g
   where g.active or exists (select 1 from public.members x where x.room_id = p_room and g.key = any(x.ranking));
  m := array_length(keys, 1);
  select array_agg(
      case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6) when vt.poor and not own.fits then 2 when vt.n > 0 then 7 else 20 end
      - greatest(vt.n - 1, 0) - g.ai / 8.0
      + case when g.min >= x.budget_hi then 40 when g.max < x.budget_lo then 2 else 0 end
      order by x.id, g.ai desc, g.ord)::real[] into c
    from public.members x cross join public.gifts g
    -- poor: 이 단서를 누른 가족 모두에게 예산보다 비쌈 → 예산이 되는 다른 가족에게 먼저 넘긴다
    cross join lateral (select count(*) as n, bool_and(g.min >= coalesce(y.budget_hi, 2000000000)) as poor from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
    -- own.fits: 내가 누른 단서 중 내 예산에 맞는 게 하나라도 있는가(있으면 남의 비싼 단서를 떠맡지 않는다)
    cross join lateral (select exists (select 1 from public.gifts h where h.key = any(x.ranking) and h.max >= x.budget_lo and (x.budget_hi is null or h.min < x.budget_hi)) as fits) own
   where x.room_id = p_room and g.key = any(keys);
  for t in 1..300 loop
    select array_agg(s order by random()) into perm from generate_series(1, n) s;
    taken := array_fill(false, array[m]); asg := array_fill(0, array[n]); cost := 0;
    foreach i in array perm loop
      bj := 0; bc := 1e9;
      for j in 1..m loop
        if not taken[j] then
          v := c[(i - 1) * m + j];
          if v < bc then bc := v; bj := j; end if;
        end if;
      end loop;
      taken[bj] := true; asg[i] := bj; cost := cost + bc;
    end loop;
    if best is null or cost < best_cost then best := asg; best_cost := cost; end if;
  end loop;
  for i in 1..n loop update public.members set pick = keys[best[i]] where id = ids[i]; end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $$;
