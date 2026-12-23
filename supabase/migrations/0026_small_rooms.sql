-- 1) 셋 이하인 방에서는 사람 수가 곧 남이 누른 단서를 알려 준다. 서버가 세지 않고 뭉개서 준다.
--    spare: 둘이면 null, 셋이면 있음(1)/없음(0). votes·mine: 누른 사람이 있으면 1. pool: 둘이면 null, 셋이면 사람 수 없이
-- 2) AI 답에 같은 제품이 함께 나오는 단서 짝은 닮은 선물로 묶어, 한 방에서 함께 나가지 않게 한다
do $do$
declare d text; e text;
begin
  d := pg_get_functiondef('public.pb_mates(text,uuid)'::regprocedure);
  e := replace(d, '(select count(*) - count(distinct ranking[1]) from ms)', '(select case count(*) when 2 then null when 3 then least(count(*) - count(distinct ranking[1]), 1) else count(*) - count(distinct ranking[1]) end from ms)');
  e := replace(e, '(select count(*) from ms where (select pick from me) = any(ranking))', '(select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where (select pick from me) = any(ranking))');
  e := replace(e, 'json_object_agg(k, (select count(*) from ms where k = any(ms.ranking)))', 'json_object_agg(k, (select case when (select count(*) from ms) <= 3 then least(count(*), 1) else count(*) end from ms where k = any(ms.ranking)))');
  e := replace(e, 'json_build_object(''key'', t.k, ''n'', t.n)', 'json_build_object(''key'', t.k, ''n'', case when (select count(*) from ms) > 3 then t.n end)');
  e := replace(e, 'where t.n > 1 order by', 'where t.n > 1 and (select count(*) from ms) > 2 order by');
  if e not like '%when 2 then null when 3%' or (length(e) - length(replace(e, '<= 3 then least(count(*), 1)', ''))) <> 2 * length('<= 3 then least(count(*), 1)')
     or e not like '%> 3 then t.n end%' or e not like '%t.n > 1 and (select%' then raise exception 'pb_mates: 바꿀 곳이 없음'; end if;
  execute e;
end $do$;
update public.gifts g set kin = v.kin from (values ('c-sleep','pillow'),('c-pillow','pillow'),('c-hot','cover'),('c-quilt','cover'),('k-sound','sound'),('k-all','sound')) v(key, kin) where g.key = v.key;
