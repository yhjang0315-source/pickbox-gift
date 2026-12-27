-- 데이터에서 계산한 AI 점수. 손으로 고치지 않는다. 다시 만들기: npm run sql
update public.gifts set ai = 5 where key = 'c-neck';
update public.gifts set ai = 8 where key = 'c-calf';
update public.gifts set ai = 9 where key = 'c-sleep';
update public.gifts set ai = 7 where key = 'c-light';
update public.gifts set ai = 9 where key = 'c-pillow';
update public.gifts set ai = 17 where key = 'c-warm';
update public.gifts set ai = -4 where key = 'c-hot';
update public.gifts set ai = 6 where key = 'c-tea';
update public.gifts set ai = 8 where key = 'c-herb';
update public.gifts set ai = 12 where key = 'c-coffee';
update public.gifts set ai = 4 where key = 'c-wine';
update public.gifts set ai = 16 where key = 'c-makgeolli';
update public.gifts set ai = 10 where key = 'c-ginseng';
update public.gifts set ai = 9 where key = 'c-vitamin';
update public.gifts set ai = 13 where key = 'c-quilt';
update public.gifts set ai = 11 where key = 'c-fruit';
update public.gifts set ai = 6 where key = 'c-fry';
update public.gifts set ai = 14 where key = 'c-damp';
update public.gifts set ai = 7 where key = 'c-dust';
update public.gifts set ai = 5 where key = 'c-hike';
update public.gifts set ai = 6 where key = 'c-chair';
update public.gifts set ai = 4 where key = 'c-bag';
update public.gifts set ai = 9 where key = 'c-skin';
update public.gifts set ai = 9 where key = 'c-scent';
update public.gifts set ai = 6 where key = 'f-paper';
update public.gifts set ai = -5 where key = 'f-towel';
update public.gifts set ai = 13 where key = 'f-light';
update public.gifts set ai = 6 where key = 'f-decor';
update public.gifts set ai = 10 where key = 'f-plant';
update public.gifts set ai = 9 where key = 'f-robot';
update public.gifts set ai = 9 where key = 'f-bowl';
update public.gifts set ai = 8 where key = 'f-spoon';
update public.gifts set ai = 7 where key = 'f-pot';
update public.gifts set ai = -5 where key = 'f-pan';
update public.gifts set ai = 9 where key = 'f-capsule';
update public.gifts set ai = 13 where key = 'f-glass';
update public.gifts set ai = -5 where key = 'f-coffee';
update public.gifts set ai = -3 where key = 'f-wine';
update public.gifts set ai = 11 where key = 'f-whisky';
update public.gifts set ai = 9 where key = 'f-choco';
update public.gifts set ai = 9 where key = 'f-hand';
update public.gifts set ai = 12 where key = 'f-candle';
update public.gifts set ai = 15 where key = 'f-music';
update public.gifts set ai = 5 where key = 'f-pen';
update public.gifts set ai = 10 where key = 'f-read';
update public.gifts set ai = 11 where key = 'f-ring';
update public.gifts set ai = 11 where key = 'f-scarf';
update public.gifts set ai = 13 where key = 'f-tumbler';
update public.gifts set ai = -5 where key = 'k-cuddle';
update public.gifts set ai = 12 where key = 'k-clothes';
update public.gifts set ai = 11 where key = 'k-wear';
update public.gifts set ai = 6 where key = 'k-lotion';
update public.gifts set ai = 5 where key = 'k-block';
update public.gifts set ai = 9 where key = 'k-sound';
update public.gifts set ai = 4 where key = 'k-ride';
update public.gifts set ai = 10 where key = 'k-all';
update public.gifts set ai = -4 where key = 'k-doll';
update public.gifts set ai = 11 where key = 'k-magnet';
update public.gifts set ai = 7 where key = 'k-first';
update public.gifts set ai = 10 where key = 'k-figure';
update public.gifts set ai = 12 where key = 'k-board';
update public.gifts set ai = 10 where key = 'k-game';
update public.gifts set ai = 13 where key = 'k-style';
update public.gifts set ai = -4 where key = 'k-lamp';
update public.gift_variants set ai = -4 where key = 'c-makgeolli' and tag = 'holiday';
update public.gift_variants set ai = -3 where key = 'c-wine' and tag = 'party';
delete from public.gift_low;
insert into public.gift_low(key, under, ai) values
  ('c-sleep', 100000, 8),
  ('c-pillow', 100000, 6),
  ('c-chair', 100000, -5),
  ('c-scent', 100000, 6),
  ('c-scent', 200000, 7),
  ('f-light', 200000, 6),
  ('f-plant', 100000, 5),
  ('f-pot', 100000, -5),
  ('f-glass', 100000, 11),
  ('f-whisky', 100000, 6),
  ('f-whisky', 200000, 8),
  ('f-candle', 50000, 8),
  ('f-music', 200000, -7),
  ('f-ring', 200000, 8),
  ('f-scarf', 200000, 8),
  ('k-cuddle', 50000, -6),
  ('k-block', 100000, -4);
