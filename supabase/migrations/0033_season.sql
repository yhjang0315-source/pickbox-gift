-- 철 지난 선물은 AI 답이 많이 모였어도 앞에 오지 않게 다섯 칸 뒤로 미룬다(AI 답이 주는 점수는 넉 점 남짓)
CREATE OR REPLACE FUNCTION public.pb_room_gifts(p_room text)
 RETURNS TABLE(key text, min integer, max integer, ord integer, ai integer, active boolean, fit real)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select g.key, coalesce(v.min, g.min), coalesce(v.max, g.max), g.ord, coalesce(v.ai, g.ai), g.active,
    ((case when v.key is not null or extract(month from coalesce(r.day, case when r.occ is null then (r.created_at at time zone 'Asia/Seoul')::date end))::int = any(g.on_months) or exists (select 1 from public.gift_occ o where o.occ = r.occ and o.key = g.key) then -0.75
          when extract(month from coalesce(r.day, case when r.occ is null then (r.created_at at time zone 'Asia/Seoul')::date end))::int = any(g.off_months) then 5 else 0 end)
     + (case when (r.occ in ('xmas','child','bday') and g.key in ('k-lotion','k-wear')) or (r.occ in ('valentine','white','pepero','love','couple','anniv')
          and g.key in ('f-paper','f-towel','f-robot','f-pan','f-spoon','f-pot','f-bowl')) then 3 else 0 end)
     + (case when r.aud = 'kid' and not exists (select 1 from public.members x join public.gifts h on h.key = any(x.ranking) where x.room_id = p_room and h.grp = g.grp) then 8 else 0 end))::real
  from public.rooms r join public.gifts g on g.aud = r.aud
  left join public.gift_variants v on v.key = g.key and v.tag = case when r.occ in ('seollal','chuseok') then 'holiday' when r.occ in ('xmas','jubilee','anniv') then 'party' end
  where r.id = p_room
$function$;
