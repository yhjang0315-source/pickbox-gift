-- 나눈 뒤에 누가 골랐는지 없이 예산 평균과 중간값, 고른 선물과 고른 사람 수를 보여 준다
-- 이미 있던 방에는 보이지 않는다(그때 참여한 사람은 이런 요약이 나온다는 안내를 받지 못했다)
alter table public.rooms add column if not exists summed boolean not null default false;
alter table public.rooms alter column summed set default true;
alter table public.members add column if not exists shared boolean not null default false; -- 둘인 방에서 요약을 함께 보기로 동의했는지

create or replace function public.pb_set_shared(p_room text, p_token uuid, p_b boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.members m set shared = p_b from public.rooms r where r.id = m.room_id and r.id = p_room and m.token = p_token and r.status = 'done' and r.expires_at > now();
  if not found then raise exception 'not allowed'; end if;
  return true;
end $$;
revoke all on function public.pb_set_shared(text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.pb_set_shared(text, uuid, boolean) to anon;

CREATE OR REPLACE FUNCTION public.pb_mates(p_room text, p_token uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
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
        'avg', (round(avg(b.v) / 5000) * 5000)::int, 'mid', (round(percentile_cont(0.5) within group (order by b.v)::numeric / 5000) * 5000)::int,
        'picks', (select json_agg(json_build_object('key', p.k, 'n', p.n) order by p.n desc, p.k) from (select u.k, count(*)::int as n from ms x, unnest(x.ranking) u(k) group by u.k) p)) end
      from ms cross join lateral (select (case when ms.budget_hi is null then ms.budget_lo else (ms.budget_lo + ms.budget_hi) / 2.0 end)::numeric as v) b),
    -- 둘인 방에서 내가 동의했는지. 상대가 동의했는지는 알리지 않는다
    'shared', (select me.shared from me where r.summed and (select count(*) from ms) = 2))
  from r where p_token = r.owner_token or exists (select 1 from me)
$$;
