-- 부모님 말고도 친구·부부·동료, 아이 선물을 고를 수 있게 한다. 방마다 단서표 하나(aud)만 쓴다. src/lib/gift/clues.ts, clues-more.ts와 같아야 한다.
alter table public.gifts add column if not exists aud text not null default 'parents' check (aud in ('parents','friend','kid'));
-- grp: 단서 묶음 번호. 아이는 묶음이 자란 정도라, 여분을 채울 때 같은 묶음을 앞세운다
alter table public.gifts add column if not exists grp int not null default 0;
alter table public.rooms add column if not exists aud text not null default 'parents' check (aud in ('parents','friend','kid'));
alter table public.rooms drop constraint if exists rooms_occ_check;
alter table public.rooms add constraint rooms_occ_check check (occ is null or occ in ('seollal','valentine','white','child','parents','teacher','adult','couple','chuseok','pepero','xmas','newyear','birthday','jubilee','retire','house','wedding','bday','anniv','love','job','open','leave','exam','birth','d100','dol','school','grad'));

insert into public.gifts(key, min, max, ord, ai, aud, grp, on_months, off_months, active)
select v.key, v.min, v.max, v.ord, v.ai, v.aud, v.grp, v.a::int[], v.b::int[], true from (values
  ('f-paper',10000,50000,25,5,'friend',0,'{}','{}'),
  ('f-towel',20000,100000,26,3,'friend',0,'{}','{}'),
  ('f-light',20000,150000,27,3,'friend',0,'{}','{}'),
  ('f-decor',20000,200000,28,6,'friend',0,'{}','{}'),
  ('f-plant',50000,300000,29,10,'friend',0,'{}','{}'),
  ('f-robot',300000,1500000,30,9,'friend',0,'{}','{}'),
  ('f-bowl',50000,300000,31,6,'friend',1,'{}','{}'),
  ('f-spoon',20000,150000,32,8,'friend',1,'{}','{}'),
  ('f-pot',80000,500000,33,7,'friend',1,'{}','{}'),
  ('f-pan',30000,120000,34,4,'friend',1,'{}','{}'),
  ('f-capsule',80000,300000,35,9,'friend',1,'{}','{}'),
  ('f-glass',30000,200000,36,14,'friend',1,'{}','{}'),
  ('f-coffee',15000,60000,37,4,'friend',2,'{}','{}'),
  ('f-wine',20000,100000,38,5,'friend',2,'{}','{}'),
  ('f-whisky',60000,400000,39,10,'friend',2,'{}','{}'),
  ('f-choco',10000,80000,40,8,'friend',2,'{}','{}'),
  ('f-hand',10000,60000,41,8,'friend',3,'{10,11,12,1,2}','{6,7,8}'),
  ('f-candle',20000,120000,42,12,'friend',3,'{}','{}'),
  ('f-music',50000,400000,43,14,'friend',3,'{}','{}'),
  ('f-pen',20000,200000,44,6,'friend',3,'{}','{}'),
  ('f-read',100000,300000,45,9,'friend',3,'{}','{}'),
  ('f-ring',50000,1000000,46,10,'friend',3,'{}','{}'),
  ('f-scarf',30000,300000,47,11,'friend',3,'{10,11,12,1,2}','{4,5,6,7,8}'),
  ('f-tumbler',20000,70000,48,13,'friend',3,'{}','{}'),
  ('k-cuddle',20000,90000,49,3,'kid',0,'{}','{}'),
  ('k-clothes',30000,150000,50,12,'kid',0,'{}','{}'),
  ('k-wear',15000,70000,51,11,'kid',0,'{}','{}'),
  ('k-lotion',10000,60000,52,6,'kid',0,'{}','{}'),
  ('k-block',20000,150000,53,5,'kid',1,'{}','{}'),
  ('k-sound',10000,60000,54,9,'kid',1,'{}','{}'),
  ('k-ride',40000,250000,55,4,'kid',1,'{}','{}'),
  ('k-all',20000,150000,56,10,'kid',1,'{}','{}'),
  ('k-doll',15000,80000,57,4,'kid',2,'{}','{}'),
  ('k-magnet',30000,200000,58,11,'kid',2,'{}','{}'),
  ('k-first',10000,60000,59,7,'kid',2,'{}','{}'),
  ('k-figure',15000,80000,60,10,'kid',2,'{}','{}'),
  ('k-board',15000,60000,61,12,'kid',3,'{}','{}'),
  ('k-game',200000,800000,62,10,'kid',3,'{}','{}'),
  ('k-style',30000,150000,63,13,'kid',3,'{}','{}'),
  ('k-lamp',30000,200000,64,4,'kid',3,'{}','{}')
) v(key, min, max, ord, ai, aud, grp, a, b)
on conflict (key) do update set min = excluded.min, max = excluded.max, ord = excluded.ord, ai = excluded.ai, aud = excluded.aud, grp = excluded.grp, on_months = excluded.on_months, off_months = excluded.off_months, active = true;

-- 기념일에 특히 어울리는 단서(OCC_FIT)
create table if not exists public.gift_occ (occ text not null, key text not null references public.gifts(key), primary key (occ, key));
alter table public.gift_occ enable row level security;
revoke all on public.gift_occ from anon, authenticated;
insert into public.gift_occ(occ, key) values
  ('house','f-paper'),('house','f-towel'),('house','f-light'),('house','f-decor'),('house','f-plant'),('house','f-spoon'),('wedding','f-bowl'),('wedding','f-spoon'),('wedding','f-pot'),('wedding','f-glass'),('wedding','f-capsule'),('wedding','f-robot'),('love','f-ring'),('love','f-candle'),('love','f-wine'),('anniv','f-wine'),('anniv','f-glass'),('anniv','f-ring'),('couple','f-wine'),('couple','f-glass'),('couple','f-ring'),('valentine','f-choco'),('valentine','f-wine'),('white','f-choco'),('white','f-ring'),('pepero','f-choco'),('adult','f-ring'),('adult','f-wine'),('grad','f-pen'),('grad','f-read'),('grad','f-music'),('grad','k-lamp'),('grad','k-style'),('job','f-pen'),('job','f-tumbler'),('job','f-capsule'),('leave','f-tumbler'),('leave','f-read'),('leave','f-hand'),('open','f-plant'),('open','f-paper'),('open','f-coffee'),('exam','f-choco'),('exam','f-tumbler'),('xmas','f-candle'),('xmas','f-wine'),('xmas','k-figure'),('xmas','k-doll'),('birth','k-clothes'),('birth','k-wear'),('birth','k-lotion'),('d100','k-cuddle'),('d100','k-clothes'),('dol','k-block'),('dol','k-sound'),('dol','k-ride'),('dol','k-all'),('child','k-ride'),('child','k-magnet'),('child','k-figure'),('child','k-board'),('school','k-lamp'),('school','k-style')
on conflict do nothing;

-- 그 방에서 쓰는 선물표. fit: 때에 맞으면 -0.75, 철이 지났으면 +3, 아이 방에서 아무도 안 누른 묶음(나이가 다른 선물)은 +8
create or replace function public.pb_room_gifts(p_room text) returns table(key text, min int, max int, ord int, ai int, active boolean, fit real)
language sql stable security definer set search_path = '' as $$
  select g.key, coalesce(v.min, g.min), coalesce(v.max, g.max), g.ord, coalesce(v.ai, g.ai), g.active,
    ((case when v.key is not null or extract(month from r.day)::int = any(g.on_months) or exists (select 1 from public.gift_occ o where o.occ = r.occ and o.key = g.key) then -0.75
          when extract(month from r.day)::int = any(g.off_months) then 3 else 0 end)
     + (case when r.aud = 'kid' and not exists (select 1 from public.members x join public.gifts h on h.key = any(x.ranking) where x.room_id = p_room and h.grp = g.grp) then 8 else 0 end))::real
  from public.rooms r join public.gifts g on g.aud = r.aud
  left join public.gift_variants v on v.key = g.key and v.tag = case when r.occ in ('seollal','chuseok') then 'holiday' when r.occ in ('xmas','jubilee','anniv') then 'party' end
  where r.id = p_room
$$;
revoke all on function public.pb_room_gifts(text) from public, anon, authenticated;

drop function if exists public.pb_create_room(text, text, date);
create or replace function public.pb_create_room(p_title text, p_occ text default null, p_day date default null, p_aud text default 'parents') returns json
language plpgsql security definer set search_path = '' as $$
declare r public.rooms;
begin
  perform public.pb_throttle('create', 10);
  p_title := btrim(coalesce(p_title, ''));
  if char_length(p_title) not between 1 and 20 then raise exception 'bad title'; end if;
  if p_occ is null then p_day := null; end if;
  if p_day is not null and p_day not between current_date - 1 and current_date + 370 then raise exception 'bad day'; end if;
  insert into public.rooms(id, title, occ, day, aud, expires_at)
    values (encode(extensions.gen_random_bytes(10), 'hex'), p_title, p_occ, p_day, coalesce(p_aud, 'parents'), greatest(now() + interval '45 days', p_day + interval '7 days')) returning * into r;
  return json_build_object('room', r.id, 'owner', r.owner_token);
end $$;
revoke all on function public.pb_create_room(text, text, date, text) from public, anon, authenticated;
grant execute on function public.pb_create_room(text, text, date, text) to anon;

create or replace function public.pb_room_info(p_room text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('title', r.title, 'status', r.status, 'expected', r.expected, 'occ', r.occ, 'day', r.day, 'aud', r.aud, 'count', (select count(*) from public.members m where m.room_id = r.id))
  from public.rooms r where r.id = p_room and r.expires_at > now()
$$;

-- 다른 단서표의 단서는 그 방에 넣을 수 없다
create or replace function public.pb_member_aud() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from unnest(new.ranking) k join public.gifts g on g.key = k join public.rooms r on r.id = new.room_id where g.aud <> r.aud) then raise exception 'bad ranking'; end if;
  return new;
end $$;
revoke all on function public.pb_member_aud() from public, anon, authenticated;
drop trigger if exists members_aud on public.members;
create trigger members_aud before insert or update of ranking on public.members for each row execute function public.pb_member_aud();
