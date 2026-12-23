-- "겹칠 뻔했다"는 예산에 맞는 단서로만 센다. 예산이 안 돼 아무도 못 살 선물까지 세면 부풀린 말이 된다.
do $do$
declare d text; e text;
begin
  d := pg_get_functiondef('public.pb_mates(text,uuid)'::regprocedure);
  e := replace(d, '(select case count(*) when 2 then null when 3 then least(count(*) - count(distinct ranking[1]), 1) else count(*) - count(distinct ranking[1]) end from ms)',
    '(select case count(*) when 2 then null when 3 then least(count(f.k) - count(distinct f.k), 1) else count(f.k) - count(distinct f.k) end from ms left join lateral (
        select u.k from unnest(ms.ranking) with ordinality u(k, o) join public.pb_room_gifts(p_room) g on g.key = u.k where ms.budget_hi is null or g.min < ms.budget_hi order by u.o limit 1) f on true)');
  if e not like '%count(distinct f.k)%' then raise exception 'pb_mates: 바꿀 곳이 없음'; end if;
  execute e;
end $do$;
