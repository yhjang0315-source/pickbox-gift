-- 1) 예산 때문에 비싼 이름을 뺀 사람에게는, 나눌 때도 남은 이름의 AI 답 횟수로 센다(src/lib/gift/clues.ts의 lowPick과 같은 값)
-- 2) 기다리는 화면에서 방장이 골랐는지 바르게 알린다
create table if not exists public.gift_low (key text not null references public.gifts(key), under int not null, ai int not null, primary key (key, under));
alter table public.gift_low enable row level security;
revoke all on public.gift_low from anon, authenticated;
insert into public.gift_low(key, under, ai) values
  ('c-sleep', 100000, 7),
  ('c-pillow', 100000, 5),
  ('c-wine', 100000, 4),
  ('c-chair', 100000, 3),
  ('c-scent', 100000, 6),
  ('c-scent', 200000, 7),
  ('f-plant', 100000, 5),
  ('f-pot', 100000, 3),
  ('f-glass', 100000, 12),
  ('f-whisky', 100000, 6),
  ('f-whisky', 200000, 8),
  ('f-candle', 50000, 8),
  ('f-music', 200000, 4),
  ('f-ring', 200000, 7),
  ('f-scarf', 200000, 8),
  ('k-cuddle', 50000, 2),
  ('k-block', 100000, 4)
on conflict (key, under) do update set ai = excluded.ai;
-- 때에 맞춰 질문이 바뀐 선물에는 쓰지 않는다(그 질문에는 뺄 이름이 없다)
create or replace function public.pb_ai(p_room text, p_key text, p_ai int, p_hi int) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select l.ai from public.gift_low l where l.key = p_key and p_hi <= l.under
    and not exists (select 1 from public.rooms r join public.gift_variants v on v.key = p_key
      and v.tag = case when r.occ in ('seollal','chuseok') then 'holiday' when r.occ in ('xmas','jubilee','anniv') then 'party' end where r.id = p_room)
    order by l.under limit 1), p_ai);
$$;
revoke all on function public.pb_ai(text, text, int, int) from public, anon, authenticated;
do $do$
declare d text; e text;
begin
  d := pg_get_functiondef('public.pb_assign(text,uuid)'::regprocedure);
  e := replace(d, '- g.ai / 4.0 + g.fit', '- public.pb_ai(p_room, g.key, g.ai, x.budget_hi) / 4.0 + g.fit');
  if e = d then raise exception 'pb_assign: 바꿀 곳이 없음 1'; end if;
  d := e;
  e := replace(d, '+ b.j] + g.ai / 4.0', '+ b.j] + public.pb_ai(p_room, g.key, g.ai, (select x.budget_hi from public.members x where x.id = ids[a.i])) / 4.0');
  if e = d then raise exception 'pb_assign: 바꿀 곳이 없음 2'; end if;
  execute e;
  d := pg_get_functiondef('public.pb_me(text,uuid)'::regprocedure);
  e := replace(d, '(select g.ai from public.pb_room_gifts(p_room) g', '(select public.pb_ai(p_room, g.key, g.ai, m.budget_hi) from public.pb_room_gifts(p_room) g');
  if e = d then raise exception 'pb_me: 바꿀 곳이 없음'; end if;
  execute e;
  d := pg_get_functiondef('public.pb_room_info(text)'::regprocedure);
  e := replace(d, '''waiting'', (', '''host'', exists (select 1 from public.members m where m.id = r.owner_member and m.room_id = r.id), ''waiting'', (');
  if e = d then raise exception 'pb_room_info: 바꿀 곳이 없음'; end if;
  execute e;
end $do$;
