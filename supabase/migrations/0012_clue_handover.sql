-- 부모님과 안 맞는 질문(1인 가구용 음식물처리기)을 빼고 단서표를 맞춘다. src/lib/gift/clues.ts와 같아야 한다.
update public.gifts set active = false where key = 'c-garbage';
insert into public.gifts(key, min, max, ord, ai, active) values
  ('c-neck',50000,200000,1,7,true),
  ('c-calf',50000,300000,2,8,true),
  ('c-sleep',50000,300000,3,8,true),
  ('c-light',10000,40000,4,6,true),
  ('c-pillow',30000,150000,5,8,true),
  ('c-warm',100000,400000,6,17,true),
  ('c-hot',50000,200000,7,4,true),
  ('c-tea',20000,80000,8,7,true),
  ('c-herb',10000,40000,9,8,true),
  ('c-coffee',20000,50000,10,13,true),
  ('c-wine',30000,100000,11,4,true),
  ('c-makgeolli',20000,50000,12,16,true),
  ('c-ginseng',50000,200000,13,10,true),
  ('c-vitamin',30000,150000,14,8,true),
  ('c-quilt',100000,500000,15,13,true),
  ('c-fruit',100000,500000,16,11,true),
  ('c-fry',80000,300000,17,6,true),
  ('c-damp',200000,600000,18,13,true),
  ('c-dust',200000,800000,19,7,true),
  ('c-hike',100000,300000,20,3,true),
  ('c-chair',50000,200000,21,6,true),
  ('c-bag',30000,150000,22,4,true),
  ('c-skin',30000,200000,23,9,true),
  ('c-scent',50000,300000,24,9,true)
on conflict (key) do update set min = excluded.min, max = excluded.max, ord = excluded.ord, ai = excluded.ai, active = true;

-- 점수(작을수록 먼저): 내가 고른 단서 = 내 순서(1~6), 다른 가족만 고른 단서 = 7(누른 가족 모두에게 비싸면 2), 아무도 안 고른 것 = 20
--   여러 명이 고르면 한 명당 1점, AI 답이 또렷하면 최대 2점쯤 먼저
--   예산보다 비싸면 40점 뒤로, 예산보다 싸면 2점만 뒤로(가족이 눈치챈 단서가 먼저)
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
      case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6) when vt.poor then 2 when vt.n > 0 then 7 else 20 end
      - greatest(vt.n - 1, 0) - g.ai / 8.0
      + case when g.min > x.budget_hi then 40 when g.max < x.budget_lo then 2 else 0 end
      order by x.id, g.ai desc, g.ord)::real[] into c
    from public.members x cross join public.gifts g
    -- poor: 이 단서를 누른 가족 모두에게 예산보다 비쌈 → 예산이 되는 다른 가족에게 먼저 넘긴다
    cross join lateral (select count(*) as n, bool_and(g.min > coalesce(y.budget_hi, 2000000000)) as poor from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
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
