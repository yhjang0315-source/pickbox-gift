-- 공정한 나누기: 무작위 순서 300가지를 시도해 "받은 순위의 합"이 가장 작고, 같으면 가장 나쁜 순위가 가장 좋은 배정을 고른다.
-- 순위 안에서 못 받은 사람은 남은 품목 중 예산 안이고 AI 합의가 강한 품목(gifts.ai: 대표 브랜드 3개가 받은 AI 표 수)으로 채운다.
alter table public.gifts add column if not exists ai int not null default 0;
update public.gifts g set ai = v.ai from (values
  ('products-health-vitamins',16),('products-food-tea',15),('products-food-coffee',16),('products-health-massage',17),
  ('products-health-monitors',18),('products-health-sleep',13),('products-home-bedding',16),('products-food-wine',14),
  ('products-food-makgeolli',17),('products-beauty-skincare',18),('products-beauty-fragrance',13),('products-fashion-bags',17),
  ('products-fashion-watches',18),('products-sports-camping',16),('products-home-appliances-small',14),('products-home-air',18)
) as v(key, ai) where g.key = v.key;

create or replace function public.pb_assign(p_room text, p_owner uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  ids bigint[]; rks jsonb; fits jsonb; keys text[]; n int;
  perm int[]; taken text[]; asg text[]; cost int; worst int; best_cost int; best_worst int; best text[];
  i int; j int; k text; chosen text; r int; t int;
begin
  if not exists (select 1 from public.rooms where id = p_room and owner_token = p_owner and status = 'open') then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room));
  select array_agg(m.id order by m.id), jsonb_agg(to_jsonb(m.ranking) order by m.id),
         jsonb_agg((select coalesce(jsonb_agg(g.key), '[]'::jsonb) from public.gifts g where g.max >= m.budget_lo and (m.budget_hi is null or g.min <= m.budget_hi)) order by m.id)
    into ids, rks, fits from public.members m where m.room_id = p_room;
  n := coalesce(array_length(ids, 1), 0);
  if n = 0 then raise exception 'empty room'; end if;
  select array_agg(key order by ai desc, ord) into keys from public.gifts;
  for t in 1..300 loop
    select array_agg(x order by random()) into perm from generate_series(1, n) x;
    taken := '{}'; asg := array_fill(null::text, array[n]); cost := 0; worst := 0;
    foreach i in array perm loop
      for j in 0 .. jsonb_array_length(rks->(i-1)) - 1 loop
        k := rks->(i-1)->>j;
        if (fits->(i-1)) ? k and not (k = any(taken)) then asg[i] := k; taken := taken || k; cost := cost + j + 1; worst := greatest(worst, j + 1); exit; end if;
      end loop;
    end loop;
    foreach i in array perm loop
      if asg[i] is null then
        chosen := null;
        foreach k in array keys loop
          if not (k = any(taken)) and (fits->(i-1)) ? k then chosen := k; exit; end if;
        end loop;
        r := 20;
        if chosen is null then
          foreach k in array keys loop if not (k = any(taken)) then chosen := k; exit; end if; end loop;
          r := 30;
        end if;
        asg[i] := chosen; taken := taken || chosen; cost := cost + r; worst := greatest(worst, r);
      end if;
    end loop;
    if best is null or cost < best_cost or (cost = best_cost and worst < best_worst) then
      best := asg; best_cost := cost; best_worst := worst;
    end if;
  end loop;
  for i in 1..n loop update public.members set pick = best[i] where id = ids[i]; end loop;
  update public.rooms set status = 'done', assigned_at = now() where id = p_room;
  return n;
end $$;

-- 결과에 각자 몇 순위를 받았는지도(순위에 없으면 null)
create or replace function public.pb_result(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('nickname', m.nickname, 'pick', m.pick, 'rank', array_position(m.ranking, m.pick)) order by m.created_at), '[]'::json)
  from public.members m join public.rooms r on r.id = m.room_id
  where r.id = p_room and r.status = 'done' and r.expires_at > now()
$$;
