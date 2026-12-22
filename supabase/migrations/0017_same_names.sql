-- 표기만 다른 같은 제품을 합쳐 다시 센 AI 점수(src/lib/gift/clues.ts의 SAME). 이미 나눈 방의 결과는 바뀌지 않는다.
update public.gifts set ai = 14 where key = 'c-damp';
update public.gifts set ai = 4 where key = 'c-hike';
update public.gift_variants set ai = 4 where key = 'c-makgeolli' and tag = 'holiday';
