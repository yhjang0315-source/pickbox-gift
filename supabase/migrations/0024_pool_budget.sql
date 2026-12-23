-- 0021·0023의 함수에서 조건 세 곳만 바꾼다. 바꿀 자리를 못 찾으면 멈춘다.
-- 1) 모아 사기 안내는 그 단서를 누른 사람 모두에게 비쌀 때만
-- 2) 가장 비싸야 내 예산 하한인 선물도 가벼운 선물로 친다(5~10만 원에게 1~5만 원)
-- 3) 캐릭터 피규어도 인형과 닮은 선물로 본다
update public.gifts set kin = 'doll' where key = 'k-figure';
do $do$
declare d text; e text;
begin
  d := pg_get_functiondef('public.pb_mates(text,uuid)'::regprocedure);
  e := replace(d, 'g.key = k and g.min >= 50000)', 'g.key = k and g.min >= 50000 and not exists (select 1 from ms b where k = any(b.ranking) and (b.budget_hi is null or b.budget_hi > g.min)))');
  if e = d then raise exception 'pb_mates: 바꿀 곳이 없음'; end if;
  execute e;
  d := pg_get_functiondef('public.pb_assign(text,uuid)'::regprocedure);
  e := replace(replace(d, 'when g.max < x.budget_lo then 2', 'when g.max <= x.budget_lo then 2'), 'h.max >= x.budget_lo', 'h.max > x.budget_lo');
  if e not like '%g.max <= x.budget_lo%' or e not like '%h.max > x.budget_lo%' then raise exception 'pb_assign: 바꿀 곳이 없음'; end if;
  execute e;
end $do$;
