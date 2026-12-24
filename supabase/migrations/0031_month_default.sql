-- 때도 날도 안 정한 방은 방을 만든 달로 철을 본다(혼자 고르기와 같은 규칙). 생신처럼 때만 정하고 날을 비운 방은 달을 모르니 그대로 둔다
CREATE OR REPLACE FUNCTION public.pb_room_gifts(p_room text)
 RETURNS TABLE(key text, min integer, max integer, ord integer, ai integer, active boolean, fit real)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select g.key, coalesce(v.min, g.min), coalesce(v.max, g.max), g.ord, coalesce(v.ai, g.ai), g.active,
    ((case when v.key is not null or extract(month from coalesce(r.day, case when r.occ is null then (r.created_at at time zone 'Asia/Seoul')::date end))::int = any(g.on_months) or exists (select 1 from public.gift_occ o where o.occ = r.occ and o.key = g.key) then -0.75
          when extract(month from coalesce(r.day, case when r.occ is null then (r.created_at at time zone 'Asia/Seoul')::date end))::int = any(g.off_months) then 3 else 0 end)
     + (case when r.aud = 'kid' and not exists (select 1 from public.members x join public.gifts h on h.key = any(x.ranking) where x.room_id = p_room and h.grp = g.grp) then 8 else 0 end))::real
  from public.rooms r join public.gifts g on g.aud = r.aud
  left join public.gift_variants v on v.key = g.key and v.tag = case when r.occ in ('seollal','chuseok') then 'holiday' when r.occ in ('xmas','jubilee','anniv') then 'party' end
  where r.id = p_room
$function$;
