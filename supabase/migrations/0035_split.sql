-- AI 답이 갈리는 선물(1위가 24번 중 8번 미만, 화면의 "갈려요")은 무엇을 살지 또렷하지 않다.
-- 나눌 때 누른 순서 두 칸(8점, 4점이 한 칸)만큼 뒤로 미룬다. 값은 src/lib/gift/clues.ts의 clueScore, lowPick과 같다
update public.gifts set ai = -4 where key = 'c-hot';
update public.gifts set ai = -4 where key = 'c-hike';
update public.gifts set ai = -4 where key = 'c-bag';
update public.gifts set ai = -5 where key = 'f-towel';
update public.gifts set ai = -5 where key = 'f-light';
update public.gifts set ai = -4 where key = 'f-pan';
update public.gifts set ai = -4 where key = 'f-coffee';
update public.gifts set ai = -5 where key = 'k-cuddle';
update public.gifts set ai = -4 where key = 'k-doll';
update public.gifts set ai = -4 where key = 'k-lamp';
update public.gift_variants set ai = -4 where key = 'c-makgeolli' and tag = 'holiday';
update public.gift_low set ai = -5 where key = 'c-chair' and under = 100000;
update public.gift_low set ai = -5 where key = 'f-pot' and under = 100000;
update public.gift_low set ai = -6 where key = 'k-cuddle' and under = 50000;
update public.gift_low set ai = -4 where key = 'k-block' and under = 100000;
