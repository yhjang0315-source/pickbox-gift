-- 품목 대신 "부모님에게서 눈치챈 단서"를 고른다. 단서 하나가 GenRank 질문 하나와 이어진다(src/lib/gift/clues.ts).
-- 예전 품목 행은 지우지 않고 active=false로만 둔다(이미 만든 방이 그대로 열리도록).
alter table public.gifts add column if not exists active boolean not null default false;
insert into public.gifts(key, min, max, ord, ai, active) values
  ('c-neck',50000,200000,1,6,true),
  ('c-calf',50000,300000,2,6,true),
  ('c-sleep',30000,200000,3,10,true),
  ('c-light',10000,40000,4,6,true),
  ('c-pillow',30000,150000,5,4,true),
  ('c-warm',100000,400000,6,17,true),
  ('c-hot',50000,200000,7,5,true),
  ('c-tea',20000,80000,8,6,true),
  ('c-herb',10000,40000,9,8,true),
  ('c-coffee',20000,50000,10,12,true),
  ('c-wine',30000,100000,11,4,true),
  ('c-makgeolli',20000,50000,12,18,true),
  ('c-ginseng',50000,200000,13,11,true),
  ('c-vitamin',30000,150000,14,9,true),
  ('c-quilt',100000,500000,15,13,true),
  ('c-fruit',100000,500000,16,11,true),
  ('c-fry',80000,300000,17,6,true),
  ('c-garbage',200000,800000,18,11,true),
  ('c-damp',200000,600000,19,15,true),
  ('c-dust',200000,800000,20,10,true),
  ('c-hike',100000,300000,21,4,true),
  ('c-bag',30000,150000,22,4,true),
  ('c-skin',30000,200000,23,9,true),
  ('c-scent',50000,300000,24,10,true)
on conflict (key) do update set min = excluded.min, max = excluded.max, ord = excluded.ord, ai = excluded.ai, active = true;

-- 나누기: 가족이 모은 단서에서 한 사람에 하나씩. 무작위 순서 300가지를 해 보고 점수 합이 가장 작은 것을 고른다.
--   내가 고른 단서 = 내 순위(1~6), 다른 가족만 고른 단서 = 7, 아무도 안 고른 것 = 20에서 AI 답이 모이는 정도를 뺀 값
--   여러 명이 고른 단서는 한 명당 1점씩 먼저, 예산 밖이면 40점 뒤로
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
      case when g.key = any(x.ranking) then least(array_position(x.ranking, g.key), 6) when vt.n > 0 then 7 else 20 - g.ai / 6.0 end
      - greatest(vt.n - 1, 0)
      + case when g.max >= x.budget_lo and (x.budget_hi is null or g.min <= x.budget_hi) then 0 else 40 end
      order by x.id, g.ai desc, g.ord)::real[] into c
    from public.members x cross join public.gifts g
    cross join lateral (select count(*) as n from public.members y where y.room_id = p_room and g.key = any(y.ranking)) vt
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

-- 가족 결과: 담당 단서와 그 단서를 고른 사람 수(누가 골랐는지는 내려보내지 않는다)
create or replace function public.pb_result(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('nickname', m.nickname, 'pick', m.pick, 'bought', m.bought,
    'votes', (select count(*) from public.members y where y.room_id = p_room and m.pick = any(y.ranking))) order by m.created_at), '[]'::json)
  from public.members m join public.rooms r on r.id = m.room_id
  where r.id = p_room and r.status = 'done' and r.expires_at > now()
$$;
-- 가족이 모은 단서 전체: 이름 없이 몇 명이 골랐는지만
create or replace function public.pb_clues(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('key', t.k, 'n', t.n) order by t.n desc, t.k), '[]'::json)
  from (select k, count(*) as n from public.members m join public.rooms r on r.id = m.room_id, unnest(m.ranking) k
        where r.id = p_room and r.status = 'done' and r.expires_at > now() group by k) t
$$;
revoke all on function public.pb_clues(text) from public, anon, authenticated;
grant execute on function public.pb_clues(text) to anon;
