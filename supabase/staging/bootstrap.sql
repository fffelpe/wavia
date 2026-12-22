-- ATENÇÃO: somente para um projeto vazio de homologação. Não executar em produção.
-- 20261220202711 create_wavia_music_catalog
create table public.artists (
 id uuid primary key default gen_random_uuid(), mbid uuid not null unique,
 name text not null check(btrim(name)<>''), sort_name text, disambiguation text, country text,
 synced_at timestamptz not null default now());
create index artists_name_idx on public.artists(lower(name));
create table public.albums (
 id uuid primary key default gen_random_uuid(), mbid uuid not null unique,
 title text not null check(btrim(title)<>''), primary_artist_id uuid references public.artists(id),
 artist_credit jsonb not null default '[]' check(jsonb_typeof(artist_credit)='array'),
 release_group_mbid uuid, release_date text, country text,
 synced_at timestamptz not null default now());
comment on column public.albums.mbid is 'MusicBrainz release MBID';
create index albums_artist_idx on public.albums(primary_artist_id);
create index albums_title_idx on public.albums(lower(title));
create table public.tracks (
 id uuid primary key default gen_random_uuid(), mbid uuid not null unique,
 title text not null check(btrim(title)<>''), primary_artist_id uuid references public.artists(id),
 artist_credit jsonb not null default '[]' check(jsonb_typeof(artist_credit)='array'),
 duration_ms integer check(duration_ms>=0),
 synced_at timestamptz not null default now());
comment on column public.tracks.mbid is 'MusicBrainz recording MBID';
create index tracks_artist_idx on public.tracks(primary_artist_id);
create index tracks_title_idx on public.tracks(lower(title));
create index albums_group_idx on public.albums(release_group_mbid);
create table public.genres (
 id uuid primary key default gen_random_uuid(), mbid uuid unique,
 name text not null check(btrim(name)<>'')); 
create unique index genres_name_idx on public.genres(lower(btrim(name)));
create table public.artist_genres (
 artist_id uuid references public.artists(id) on delete cascade,
 genre_id uuid references public.genres(id) on delete cascade,
 primary key(artist_id,genre_id));
create index artist_genres_genre_idx on public.artist_genres(genre_id);
create table public.album_tracks (
 album_id uuid references public.albums(id) on delete cascade,
 track_id uuid not null references public.tracks(id),
 disc_number integer not null default 1 check(disc_number>0),
 position integer not null check(position>=0), track_mbid uuid unique, display_number text, title text,
 primary key(album_id,disc_number,position));
create index album_tracks_track_idx on public.album_tracks(track_id);
create table public.musicbrainz_cache (
 cache_key text primary key check(btrim(cache_key)<>''), response jsonb not null,
 fetched_at timestamptz not null default now(), expires_at timestamptz not null default (now()+interval '168 hours'),
 check(expires_at>fetched_at));
create index musicbrainz_cache_expiry_idx on public.musicbrainz_cache(expires_at);
alter table public.artists enable row level security;
revoke all on public.artists from public,anon,authenticated;
grant select,insert,update,delete on public.artists to service_role;
grant select on public.artists to authenticated;
create policy catalog_read on public.artists for select to authenticated using (true);
alter table public.albums enable row level security;
revoke all on public.albums from public,anon,authenticated;
grant select,insert,update,delete on public.albums to service_role;
grant select on public.albums to authenticated;
create policy catalog_read on public.albums for select to authenticated using (true);
alter table public.tracks enable row level security;
revoke all on public.tracks from public,anon,authenticated;
grant select,insert,update,delete on public.tracks to service_role;
grant select on public.tracks to authenticated;
create policy catalog_read on public.tracks for select to authenticated using (true);
alter table public.genres enable row level security;
revoke all on public.genres from public,anon,authenticated;
grant select,insert,update,delete on public.genres to service_role;
grant select on public.genres to authenticated;
create policy catalog_read on public.genres for select to authenticated using (true);
alter table public.artist_genres enable row level security;
revoke all on public.artist_genres from public,anon,authenticated;
grant select,insert,update,delete on public.artist_genres to service_role;
grant select on public.artist_genres to authenticated;
create policy catalog_read on public.artist_genres for select to authenticated using (true);
alter table public.album_tracks enable row level security;
revoke all on public.album_tracks from public,anon,authenticated;
grant select,insert,update,delete on public.album_tracks to service_role;
grant select on public.album_tracks to authenticated;
create policy catalog_read on public.album_tracks for select to authenticated using (true);
alter table public.musicbrainz_cache enable row level security;
revoke all on public.musicbrainz_cache from public,anon,authenticated;
grant select,insert,update,delete on public.musicbrainz_cache to service_role;

-- 20261220203233 musicbrainz_search_cache
create schema if not exists wavia_private;
revoke all on schema wavia_private from public,anon,authenticated;
create table wavia_private.mb_gate(singleton boolean primary key check(singleton), available_at timestamptz not null);
insert into wavia_private.mb_gate values(true,now());
grant usage on schema wavia_private to service_role;
grant select,update on wavia_private.mb_gate to service_role;
create function public.mb_claim() returns boolean language sql set search_path='' as $$
with slot as (update wavia_private.mb_gate set available_at=clock_timestamp()+ interval '1200 milliseconds' where singleton and available_at<=clock_timestamp() returning 1)
select exists(select from slot)
$$;
create function public.mb_store(k text,kind text,items jsonb) returns void language plpgsql set search_path='' as $$
declare x jsonb; a jsonb; aid uuid; credits jsonb;
begin
if kind not in ('artist','release','recording') then raise exception 'invalid kind';end if;
for x in select value from jsonb_array_elements(items) loop
 if kind='artist' then
 insert into public.artists(mbid,name,sort_name,disambiguation,country)
 values((x->>'id')::uuid,x->>'name',x->>'sort-name',x->>'disambiguation',x->>'country')
 on conflict(mbid) do update set name=excluded.name,sort_name=excluded.sort_name,disambiguation=excluded.disambiguation,country=excluded.country,synced_at=now();
 else
 credits:=coalesce(x->'artist-credit','[]');
 aid:=null;
 for a in select value->'artist' from jsonb_array_elements(credits) where value->'artist'->>'id' is not null loop
 insert into public.artists(mbid,name,sort_name) values((a->>'id')::uuid,a->>'name',a->>'sort-name') on conflict(mbid) do nothing;
 if aid is null then select id into aid from public.artists where mbid=(a->>'id')::uuid;end if;
 end loop;
 if kind='release' then
 insert into public.albums(mbid,title,primary_artist_id,artist_credit,release_group_mbid,release_date,country)
 values((x->>'id')::uuid,x->>'title',aid,credits,(x->'release-group'->>'id')::uuid,x->>'date',x->>'country')
 on conflict(mbid) do update set title=excluded.title,primary_artist_id=excluded.primary_artist_id,artist_credit=excluded.artist_credit,release_group_mbid=excluded.release_group_mbid,release_date=excluded.release_date,country=excluded.country,synced_at=now();
 else
 insert into public.tracks(mbid,title,primary_artist_id,artist_credit,duration_ms)
 values((x->>'id')::uuid,x->>'title',aid,credits,(x->>'length')::int)
 on conflict(mbid) do update set title=excluded.title,primary_artist_id=excluded.primary_artist_id,artist_credit=excluded.artist_credit,duration_ms=excluded.duration_ms,synced_at=now();
 end if;
 end if;
end loop;
insert into public.musicbrainz_cache(cache_key,response) values(k,items)
on conflict(cache_key) do update set response=excluded.response,fetched_at=excluded.fetched_at,expires_at=excluded.expires_at;
delete from public.musicbrainz_cache where cache_key in (select cache_key from public.musicbrainz_cache where expires_at<=now() limit 100);
end $$;
revoke all on function public.mb_claim(), public.mb_store(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.mb_claim(), public.mb_store(text,text,jsonb) to service_role;

-- 20261220213954 wavia_profiles_matching_and_chat
create table wavia_private.members (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(length(btrim(display_name)) between 1 and 50),
 birthday date not null, bio text not null default '' check(length(bio)<=400),
 photo text not null default '' check(length(photo)<=180000 and (photo='' or photo ~ '^data:image/jpeg;base64,/9j/[a-zA-Z0-9+/=]+$')),
 genres text[] not null default '{}' check(cardinality(genres)<=30),
 updated_at timestamptz not null default now());
create table wavia_private.modes (
 member uuid references wavia_private.members on delete cascade,
 mode text check(mode in ('dating','friends')), enabled boolean not null default false,
 bio text not null default '' check(length(bio)<=400),
 photo text not null default '' check(length(photo)<=180000 and (photo='' or photo ~ '^data:image/jpeg;base64,/9j/[a-zA-Z0-9+/=]+$')),
 low int not null default 18 check(low>=18), high int not null default 110 check(high between low and 120),
 min_score int not null default 0 check(min_score between 0 and 100),
 primary key(member,mode));
create table wavia_private.favorites(
 member uuid references wavia_private.members on delete cascade, kind text check(kind in ('artist','release','recording')),
 mbid uuid, primary key(member,kind,mbid));
create table wavia_private.votes (
 actor uuid references wavia_private.members on delete cascade,
 target uuid references wavia_private.members on delete cascade, mode text check(mode in ('dating','friends')),
 liked boolean not null, primary key(actor,target,mode), check(actor<>target));
create index votes_target on wavia_private.votes(target);
create table wavia_private.blocks (
 actor uuid references wavia_private.members on delete cascade, target uuid references wavia_private.members on delete cascade,
 primary key(actor,target),check(actor<>target));
create index blocks_target on wavia_private.blocks(target);
create table wavia_private.pairs (
 id uuid primary key default gen_random_uuid(), a uuid not null references wavia_private.members on delete cascade,
 b uuid not null references wavia_private.members on delete cascade, mode text not null check(mode in ('dating','friends')),
 created_at timestamptz not null default now(), unique(a,b,mode),check(a<b));
create index pairs_b on wavia_private.pairs(b);
create table wavia_private.reports(
 id uuid primary key default gen_random_uuid(), reporter uuid references auth.users on delete set null,
 target uuid references auth.users on delete set null, reason text not null check(length(btrim(reason)) between 1 and 500),
 created_at timestamptz not null default now());
create index reports_target on wavia_private.reports(target);
create index reports_reporter on wavia_private.reports(reporter);
create table public.wavia_messages(
 id bigint generated always as identity primary key, pair_id uuid not null references wavia_private.pairs on delete cascade,
 sender uuid not null references auth.users on delete cascade, body text not null check(length(btrim(body)) between 1 and 2000),
 sent_at timestamptz not null default clock_timestamp());
create index wavia_thread on public.wavia_messages(pair_id,id desc);
create index wavia_sender on public.wavia_messages(sender);
alter table public.wavia_messages enable row level security;
revoke all on public.wavia_messages from public, anon, authenticated;
grant select on public.wavia_messages to authenticated;
alter publication supabase_realtime add table public.wavia_messages;
revoke all on all tables in schema wavia_private from public,anon,authenticated;
grant usage on schema wavia_private to authenticated;
create function wavia_private.in_pair(pid uuid) returns boolean language sql stable security definer set search_path='' as $$
select exists(select from wavia_private.pairs p where id=pid and auth.uid() in (a,b)
 and not exists(select from wavia_private.blocks where (actor,target) in ((p.a,p.b),(p.b,p.a)))
 and (select count(*) from wavia_private.modes m where m.member in (p.a,p.b) and m.mode=p.mode and enabled)=2)
$$;
revoke all on function wavia_private.in_pair(uuid) from public,anon;
grant execute on function wavia_private.in_pair(uuid) to authenticated;
create policy read_own_conversations on public.wavia_messages for select to authenticated using(wavia_private.in_pair(pair_id));
create view wavia_private.tastes as
select member,kind,f.mbid,case kind when 'artist' then ar.name when 'release' then al.title else tr.title end as label
from wavia_private.favorites f
left join public.artists ar on ar.mbid=f.mbid and f.kind='artist'
left join public.albums al on al.mbid=f.mbid and f.kind='release'
left join public.tracks tr on tr.mbid=f.mbid and f.kind='recording'
union all select id,'genre',null::uuid,unnest(genres) from wavia_private.members;
create function wavia_private.suggestions(u uuid,channel text) returns table(peer uuid,score int,common jsonb)
language sql stable set search_path='' as $$
with weights as (
 select member,kind,coalesce(mbid::text,lower(label)) token,label,
 case kind when 'artist' then 4 when 'recording' then 3 when 'release' then 2 else 1 end w from wavia_private.tastes
), total as (select member,sum(w) n from weights group by member),
overlap_scores as (
 select t.member,sum(t.w) n,jsonb_agg(t.label order by t.w desc,t.label) shared
 from weights t join weights mine using(kind,token) where mine.member=u and t.member<>u group by t.member)
select o.member,round(200.0*o.n/(x.n+y.n))::int,o.shared
from overlap_scores o join total x on x.member=u join total y on y.member=o.member
join wavia_private.modes me on me.member=u and me.mode=channel and me.enabled
join wavia_private.modes them on them.member=o.member and them.mode=channel and them.enabled
join wavia_private.members a on a.id=u join wavia_private.members b on b.id=o.member
where extract(year from age(a.birthday)) between them.low and them.high
and extract(year from age(b.birthday)) between me.low and me.high
and round(200.0*o.n/(x.n+y.n))>=greatest(me.min_score,them.min_score)
and not exists(select from wavia_private.blocks where (actor,target) in ((u,o.member),(o.member,u)))
$$;
revoke all on function wavia_private.suggestions(uuid,text) from public,anon,authenticated;
create function wavia_private.social(op text,d jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,wavia_private as $$
declare u uuid:=auth.uid(); t uuid:=(d->>'target')::uuid; ch text:=d->>'mode'; pid uuid:=(d->>'pair')::uuid;
 k text:=d->>'kind'; mid uuid:=(d->>'mbid')::uuid; dob date; result jsonb;
begin
 if u is null then raise exception 'login required';end if;
 if op='save' then
 dob:=(d->>'birthday')::date;
 if dob is null or dob>current_date-interval '18 years' or dob<current_date-interval '120 years' then raise exception 'age';end if;
 if exists(select from members where id=u and birthday<>dob) then raise exception 'birthday fixed';end if;
 insert into members(id,display_name,birthday,bio,photo,genres) values(u,btrim(d->>'display_name'),dob,coalesce(d->>'bio',''),coalesce(d->>'photo',''),
 array(select distinct lower(btrim(g)) from jsonb_array_elements_text(d->'genres') g where length(btrim(g)) between 1 and 45 order by 1))
 on conflict(id) do update set display_name=excluded.display_name,bio=excluded.bio,photo=excluded.photo,genres=excluded.genres,updated_at=now();
 elsif op='mode' then
 insert into modes(member,mode,enabled,bio,photo,low,high,min_score)
 values(u,ch,(d->>'enabled')::boolean,coalesce(d->>'bio',''),coalesce(d->>'photo',''),(d->>'low')::int,(d->>'high')::int,(d->>'min_score')::int)
 on conflict(member,mode) do update set enabled=excluded.enabled,bio=excluded.bio,photo=excluded.photo,low=excluded.low,high=excluded.high,min_score=excluded.min_score;
 elsif op='favorite' then
 if not (d->>'on')::boolean then delete from favorites where member=u and kind=k and mbid=mid;
 else
 if not exists(select from public.artists where k='artist' and mbid=mid union all select from public.albums where k='release' and mbid=mid union all select from public.tracks where k='recording' and mbid=mid) then raise exception 'unknown item';end if;
 insert into favorites values(u,k,mid) on conflict do nothing;end if;
 elsif op='discover' then
 select jsonb_agg(z) into result from (select s.*,m.display_name,extract(year from age(m.birthday)) as age,mo.bio,mo.photo
 from suggestions(u,ch) s join members m on m.id=peer join modes mo on mo.member=peer and mo.mode=ch
 where not exists(select from votes where actor=u and target=peer and mode=ch)
 order by score desc,peer limit 5) z;return coalesce(result,'[]');
 elsif op in ('vote','block','report','undo','unblock') then
 if t is null or t=u then raise exception 'invalid peer';end if;
 perform pg_advisory_xact_lock(hashtextextended(least(u,t)::text||greatest(u,t)::text,0));
 if op='vote' then
 if not exists(select from suggestions(u,ch) where peer=t) or exists(select from votes where actor=u and target=t and mode=ch) then raise exception 'not available';end if;
 insert into votes values(u,t,ch,(d->>'like')::boolean);
 pid:=null;
 if (d->>'like')::boolean and exists(select from votes where actor=t and target=u and mode=ch and liked) then
 insert into pairs(a,b,mode) values(least(u,t),greatest(u,t),ch) returning id into pid;end if;
 return jsonb_build_object('match',pid);
 elsif op='undo' then
 delete from pairs where a=least(u,t) and b=greatest(u,t) and mode=ch;
 if found then delete from votes where (actor,target) in ((u,t),(t,u)) and mode=ch;end if;
 elsif op='unblock' then delete from blocks where actor=u and target=t;
 else
 if not exists(select from pairs where a=least(u,t) and b=greatest(u,t)) and not exists(select from suggestions(u,ch) where peer=t) then raise exception 'not available';end if;
 if op='report' then insert into reports(reporter,target,reason) values(u,t,d->>'reason');end if;
 insert into blocks values(u,t) on conflict do nothing;
 delete from pairs where a=least(u,t) and b=greatest(u,t);
 delete from votes where (actor,target) in ((u,t),(t,u));
 end if;
 elsif op='pairs' then
 select jsonb_agg(z) into result from (select p.id,p.mode,m.id peer,m.display_name,mo.photo,mo.bio,p.created_at
 from pairs p join members m on m.id=case when p.a=u then p.b else p.a end
 join modes mo on mo.member=m.id and mo.mode=p.mode
 where u in (p.a,p.b) and in_pair(p.id) order by created_at desc) z;return coalesce(result,'[]');
 elsif op in ('send','history') then
 if not in_pair(pid) then raise exception 'unavailable';end if;
 if op='send' then
 insert into public.wavia_messages(pair_id,sender,body) values(pid,u,btrim(d->>'body')) returning to_jsonb(wavia_messages.*) into result;return result;
 end if;
 select jsonb_agg(z order by z.id) into result from (select * from public.wavia_messages where pair_id=pid and id<coalesce((d->>'before')::bigint,9223372036854775807) order by id desc limit 60)z;
 return coalesce(result,'[]');
 elsif op='reset' then delete from votes where actor=u and mode=ch and not liked;
 elsif op<>'me' then raise exception 'invalid action';end if;
 return jsonb_build_object('profile',(select to_jsonb(m) from members m where id=u),
 'modes',coalesce((select jsonb_object_agg(mode,to_jsonb(m)) from modes m where member=u),'{}'),
 'favorites',coalesce((select jsonb_agg(x) from (select kind,mbid,label from tastes where member=u and kind<>'genre' order by label)x),'[]'),
 'blocked',coalesce((select jsonb_agg(jsonb_build_object('peer',target,'display_name',m.display_name)) from blocks join members m on m.id=target where actor=u),'[]'));
end $$;
revoke all on function wavia_private.social(text,jsonb) from public,anon;
grant execute on function wavia_private.social(text,jsonb) to authenticated;
create function public.wavia(op text,d jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select wavia_private.social(op,d)$$;
revoke all on function public.wavia(text,jsonb) from public,anon;
grant execute on function public.wavia(text,jsonb) to authenticated;

-- 20261220214158 wavia_adults_opt_in_and_events
create table wavia_private.registration(
 id uuid primary key references auth.users(id) on delete cascade deferrable initially deferred,
 birthday date not null, gender text not null default '' check(length(gender)<=60),
 radar boolean not null default false, community boolean not null default true);
revoke all on wavia_private.registration from public,anon,authenticated;
create function wavia_private.adults_only() returns trigger language plpgsql security definer set search_path='' as $$
declare dob date; today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 dob:=(new.raw_user_meta_data->>'birthday')::date;
 if dob is null or dob>today-interval '18 years' or dob<today-interval '120 years' then raise exception 'WAVIA 18+';end if;
 insert into wavia_private.registration(id,birthday) values(new.id,dob);
 new.raw_user_meta_data:=new.raw_user_meta_data-'birthday';
 return new;
end $$;
revoke all on function wavia_private.adults_only() from public,anon,authenticated;
create trigger wavia_adults before insert on auth.users for each row execute function wavia_private.adults_only();
create table wavia_private.events(
 id uuid primary key default gen_random_uuid(), title text not null, category text not null check(category in ('show','evento')),
 city text not null,starts_at timestamptz not null,genres text[] not null default '{}', artist_mbids uuid[] not null default '{}',
 source_url text not null check(source_url like 'https://%'),published boolean not null default false);
create index wavia_events_time on wavia_private.events(starts_at) where published;
revoke all on wavia_private.events from public,anon,authenticated;
grant select,insert,update,delete on wavia_private.events to service_role;
create or replace function wavia_private.social(op text,d jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,wavia_private as $$
declare u uuid:=auth.uid(); t uuid:=(d->>'target')::uuid; ch text:=d->>'mode'; pid uuid:=(d->>'pair')::uuid;
 k text:=d->>'kind'; mid uuid:=(d->>'mbid')::uuid; dob date; result jsonb;
begin
 if u is null then raise exception 'login required';end if;
 select birthday into dob from registration where id=u;
 if dob is null then raise exception 'registration required';end if;
 if op='settings' then
 update registration set radar=coalesce((d->>'radar')::boolean,radar),community=coalesce((d->>'community')::boolean,community) where id=u;
 elsif op='events' then
 if not exists(select from registration where id=u and (community or radar)) then return '[]';end if;
 select jsonb_agg(z) into result from (
 select e.id,e.title,e.category,e.city,e.starts_at,e.source_url,e.genres,
 array_agg(distinct t.label) reasons, sum(case when t.kind='artist' then 4 else 1 end) relevance
 from events e join tastes t on t.member=u and ((t.kind='genre' and lower(t.label)=any(select lower(btrim(g)) from unnest(e.genres) g))
 or (t.kind='artist' and t.mbid=any(e.artist_mbids)))
 where e.published and e.starts_at>now()
 group by e.id order by relevance desc,e.starts_at limit 40) z;
 return coalesce(result,'[]');
 elsif op='save' then
 update registration set gender=coalesce(d->>'gender',gender) where id=u;
 if dob is null or dob>current_date-interval '18 years' or dob<current_date-interval '120 years' then raise exception 'age';end if;
 if exists(select from members where id=u and birthday<>dob) then raise exception 'birthday fixed';end if;
 insert into members(id,display_name,birthday,bio,photo,genres) values(u,btrim(d->>'display_name'),dob,coalesce(d->>'bio',''),coalesce(d->>'photo',''),
 array(select distinct lower(btrim(g)) from jsonb_array_elements_text(d->'genres') g where length(btrim(g)) between 1 and 45 order by 1))
 on conflict(id) do update set display_name=excluded.display_name,bio=excluded.bio,photo=excluded.photo,genres=excluded.genres,updated_at=now();
 elsif op='mode' then
 insert into modes(member,mode,enabled,bio,photo,low,high,min_score)
 values(u,ch,(d->>'enabled')::boolean,coalesce(d->>'bio',''),coalesce(d->>'photo',''),(d->>'low')::int,(d->>'high')::int,(d->>'min_score')::int)
 on conflict(member,mode) do update set enabled=excluded.enabled,bio=excluded.bio,photo=excluded.photo,low=excluded.low,high=excluded.high,min_score=excluded.min_score;
 elsif op='favorite' then
 if not (d->>'on')::boolean then delete from favorites where member=u and kind=k and mbid=mid;
 else
 if not exists(select from public.artists where k='artist' and mbid=mid union all select from public.albums where k='release' and mbid=mid union all select from public.tracks where k='recording' and mbid=mid) then raise exception 'unknown item';end if;
 insert into favorites values(u,k,mid) on conflict do nothing;end if;
 elsif op='discover' then
 select jsonb_agg(z) into result from (select s.*,m.display_name,extract(year from age(m.birthday)) as age,mo.bio,mo.photo
 from suggestions(u,ch) s join members m on m.id=peer join modes mo on mo.member=peer and mo.mode=ch
 where not exists(select from votes where actor=u and target=peer and mode=ch)
 order by score desc,peer limit 5) z;return coalesce(result,'[]');
 elsif op in ('vote','block','report','undo','unblock') then
 if t is null or t=u then raise exception 'invalid peer';end if;
 perform pg_advisory_xact_lock(hashtextextended(least(u,t)::text||greatest(u,t)::text,0));
 if op='vote' then
 if not exists(select from suggestions(u,ch) where peer=t) or exists(select from votes where actor=u and target=t and mode=ch) then raise exception 'not available';end if;
 insert into votes values(u,t,ch,(d->>'like')::boolean);
 pid:=null;
 if (d->>'like')::boolean and exists(select from votes where actor=t and target=u and mode=ch and liked) then
 insert into pairs(a,b,mode) values(least(u,t),greatest(u,t),ch) returning id into pid;end if;
 return jsonb_build_object('match',pid);
 elsif op='undo' then
 delete from pairs where a=least(u,t) and b=greatest(u,t) and mode=ch;
 if found then delete from votes where (actor,target) in ((u,t),(t,u)) and mode=ch;end if;
 elsif op='unblock' then delete from blocks where actor=u and target=t;
 else
 if not exists(select from pairs where a=least(u,t) and b=greatest(u,t)) and not exists(select from suggestions(u,ch) where peer=t) then raise exception 'not available';end if;
 if op='report' then insert into reports(reporter,target,reason) values(u,t,d->>'reason');end if;
 insert into blocks values(u,t) on conflict do nothing;
 delete from pairs where a=least(u,t) and b=greatest(u,t);
 delete from votes where (actor,target) in ((u,t),(t,u));
 end if;
 elsif op='pairs' then
 select jsonb_agg(z) into result from (select p.id,p.mode,m.id peer,m.display_name,mo.photo,mo.bio,p.created_at
 from pairs p join members m on m.id=case when p.a=u then p.b else p.a end
 join modes mo on mo.member=m.id and mo.mode=p.mode
 where u in (p.a,p.b) and in_pair(p.id) order by created_at desc) z;return coalesce(result,'[]');
 elsif op in ('send','history') then
 if not in_pair(pid) then raise exception 'unavailable';end if;
 if op='send' then
 insert into public.wavia_messages(pair_id,sender,body) values(pid,u,btrim(d->>'body')) returning to_jsonb(wavia_messages.*) into result;return result;
 end if;
 select jsonb_agg(z order by z.id) into result from (select * from public.wavia_messages where pair_id=pid and id<coalesce((d->>'before')::bigint,9223372036854775807) order by id desc limit 60)z;
 return coalesce(result,'[]');
 elsif op='reset' then delete from votes where actor=u and mode=ch and not liked;
 elsif op<>'me' then raise exception 'invalid action';end if;
 return jsonb_build_object( 'settings',(select jsonb_build_object('community',community,'radar',radar,'gender',gender) from registration where id=u),'profile',(select to_jsonb(m) from members m where id=u),
 'modes',coalesce((select jsonb_object_agg(mode,to_jsonb(m)) from modes m where member=u),'{}'),
 'favorites',coalesce((select jsonb_agg(x) from (select kind,mbid,label from tastes where member=u and kind<>'genre' order by label)x),'[]'),
 'blocked',coalesce((select jsonb_agg(jsonb_build_object('peer',target,'display_name',m.display_name)) from blocks join members m on m.id=target where actor=u),'[]'));
end $$;

-- 20261221130017 wavia_confidence_weighted_affinity
-- Weighted Dice with a confidence adjustment below three shared artists.
create or replace function wavia_private.affinity(shared numeric,a numeric,b numeric)
returns integer language sql immutable strict set search_path='' as $$
 select case when least(shared,a,b)<=0 then 0 else
 round(200*least(shared,a,b)/(a+b)*(0.6+0.4*least(1,least(shared,a,b)/12)))::int end
$$;
revoke all on function wavia_private.affinity(numeric,numeric,numeric) from public, anon;
grant execute on function wavia_private.affinity(numeric,numeric,numeric) to authenticated;
CREATE OR REPLACE FUNCTION wavia_private.suggestions(u uuid, channel text)
 RETURNS TABLE(peer uuid, score integer, common jsonb)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
with raw_weights as (
 select member,kind,coalesce(mbid::text,lower(label)) token,label,
 case kind when 'artist' then 4 when 'recording' then 3 when 'release' then 2 else 1 end w from wavia_private.tastes
), weights as (
 select member,kind,token,min(label) label,max(w) w from raw_weights
 group by member,kind,token
), total as (select member,sum(w) n from weights group by member),
overlap_scores as (
 select t.member,sum(t.w) n,jsonb_agg(t.label order by t.w desc,t.label) shared
 from weights t join weights mine using(kind,token) where mine.member=u and t.member<>u group by t.member)
select o.member,wavia_private.affinity(o.n,x.n,y.n)::int,o.shared
from overlap_scores o join total x on x.member=u join total y on y.member=o.member
join wavia_private.modes me on me.member=u and me.mode=channel and me.enabled
join wavia_private.modes them on them.member=o.member and them.mode=channel and them.enabled
join wavia_private.members a on a.id=u join wavia_private.members b on b.id=o.member
where extract(year from age(a.birthday)) between them.low and them.high
and extract(year from age(b.birthday)) between me.low and me.high
and wavia_private.affinity(o.n,x.n,y.n)>=greatest(me.min_score,them.min_score)
and not exists(select from wavia_private.blocks where (actor,target) in ((u,o.member),(o.member,u)))
$function$
;
do $$ begin
 assert wavia_private.affinity(0,0,0)=0;
 assert wavia_private.affinity(4,4,4)=73;
 assert wavia_private.affinity(12,12,12)=100;
 assert wavia_private.affinity(4,8,12)=wavia_private.affinity(4,12,8);
 assert wavia_private.affinity(3,4,7)<wavia_private.affinity(4,4,7);
 perform * from wavia_private.suggestions(null,'friend') limit 0;
end $$;

-- supabase/migrations/20261221133000_weighted_music_preferences.sql
-- Keep the social RPC's mutual age, opt-in, block and minimum score checks.
-- Normalize per category before weighting to avoid one large library dominating.
create or replace function wavia_private.taste_score(shared numeric, available numeric, evidence bigint)
returns integer immutable strict language sql set search_path='' as $$
 select case when available<=0 or evidence<=0 then 0 else
 round(100*greatest(0,least(1,shared/available))*(0.6+0.4*least(1,evidence/3.0)))::int end
$$;
revoke all on function wavia_private.taste_score(numeric,numeric,bigint) from public,anon;
grant execute on function wavia_private.taste_score(numeric,numeric,bigint) to authenticated;

CREATE OR REPLACE FUNCTION wavia_private.suggestions(u uuid, channel text)
 RETURNS TABLE(peer uuid, score integer, common jsonb)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
with base as (
 select member,kind,coalesce(mbid::text,lower(btrim(label))) token,label from wavia_private.tastes
), features as (
 select member,kind,token,label from base
 union all
 select member,'style',family,family from base join (values
 ('deep house','House'),('soulful house','House'),('tech house','House'),('house','House'),
 ('hard rock','Rock'),('indie rock','Rock'),('rock','Rock'),
 ('bebop','Jazz'),('jazz','Jazz'),('smooth jazz','Jazz')
 ) as styles(genre,family) on kind='genre' and token=genre
 union all
 select member,'decade',left(release_date::text,3)||'0','Anos '||left(release_date::text,3)||'0'
 from base b join public.albums a on a.mbid::text=b.token
 where b.kind='release' and release_date::text ~ '^[12][0-9]{3}'
), items as (
 select member,kind,token,min(label) label from features where token<>'' group by 1,2,3
), totals as (
 select member,kind,count(*) n from items group by 1,2
), matches as (
 select t.member,t.kind,count(*) n,jsonb_agg(t.label order by t.label) labels
 from items t join items mine using(kind,token) where mine.member=u and t.member<>u group by 1,2
), candidates as (
 select distinct member from matches where kind not in ('style','decade')
), scores as (
 select c.member,wavia_private.taste_score(
 sum(w*2.0*coalesce(m.n,0)/(coalesce(x.n,0)+coalesce(y.n,0))),sum(w),
 sum(m.n) filter(where k not in ('style','decade'))::bigint) score
 from candidates c cross join (values ('artist',30),('genre',25),('recording',20),('release',10),('style',10),('decade',5)) weights(k,w)
 left join totals x on x.member=u and x.kind=k
 left join totals y on y.member=c.member and y.kind=k
 left join matches m on m.member=c.member and m.kind=k
 where x.n is not null or y.n is not null group by c.member
)
select o.member,o.score,(select jsonb_agg(distinct v order by v) from matches m cross join lateral jsonb_array_elements_text(m.labels) l(v) where m.member=o.member)
from scores o
join wavia_private.modes me on me.member=u and me.mode=channel and me.enabled
join wavia_private.modes them on them.member=o.member and them.mode=channel and them.enabled
join wavia_private.members a on a.id=u join wavia_private.members b on b.id=o.member
where extract(year from age(a.birthday)) between them.low and them.high
and extract(year from age(b.birthday)) between me.low and me.high
and o.score>=greatest(me.min_score,them.min_score)
and not exists(select from wavia_private.blocks where (actor,target) in ((u,o.member),(o.member,u)))
$function$
;
do $$ begin
 assert wavia_private.taste_score(30,30,1)=73;
 assert wavia_private.taste_score(30,30,3)=100;
 assert wavia_private.taste_score(0,0,0)=0;
 assert wavia_private.taste_score(30,55,3)=55;
 perform * from wavia_private.suggestions(null,'friends');
end $$;

-- supabase/migrations/20261221212811_wavia_access_and_entitlements.sql
-- Deploy to staging first. Existing accounts are NOT grandfathered as verified.
-- Provider decisions and purchase receipts must be validated by a trusted backend.
create table wavia_private.age_verifications (
 member uuid primary key references wavia_private.registration(id) on delete cascade,
 status text not null check (status in ('pending','verified','rejected','revoked')),
 requested_at timestamptz not null default now(),
 verified_at timestamptz,
 valid_until timestamptz,
 provider text,
 provider_reference text,
 check (status <> 'verified' or (verified_at is not null and valid_until is not null
   and valid_until > verified_at and provider is not null and provider_reference is not null))
);
create unique index age_verification_provider_ref
 on wavia_private.age_verifications(provider,provider_reference)
 where provider_reference is not null;
create table wavia_private.premium_entitlements (
 member uuid not null references wavia_private.registration(id) on delete cascade,
 provider text not null check (provider in ('app_store','google_play')),
 purchase_reference text not null,
 valid_until timestamptz not null,
 revoked_at timestamptz,
 primary key(provider,purchase_reference)
);
create index premium_entitlements_member on wavia_private.premium_entitlements(member);
alter table wavia_private.age_verifications enable row level security;
alter table wavia_private.premium_entitlements enable row level security;
revoke all on wavia_private.age_verifications, wavia_private.premium_entitlements from public, anon, authenticated;

create function wavia_private.is_adult_verified(member_id uuid)
returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from wavia_private.registration r
 join wavia_private.age_verifications v on v.member=r.id
 where r.id=member_id and r.birthday <= ((now() at time zone 'America/Sao_Paulo')::date - interval '18 years')
 and v.status='verified' and v.verified_at<=now() and v.valid_until>now())
$$;
create function wavia_private.has_premium(member_id uuid)
returns boolean language sql stable set search_path='' as $$
 select wavia_private.is_adult_verified(member_id) and exists(
 select 1 from wavia_private.premium_entitlements e where e.member=member_id
 and e.revoked_at is null and e.valid_until>now())
$$;
revoke all on function wavia_private.is_adult_verified(uuid),wavia_private.has_premium(uuid) from public,anon,authenticated;

create function wavia_private.access_status()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); s text; radar boolean;
begin
 if u is null or not exists(select from wavia_private.registration where id=u) then
  raise exception 'registration required' using errcode='42501';
 end if;
 select r.radar,case
 when v.status='verified' and not wavia_private.is_adult_verified(u) then 'expired'
 else coalesce(v.status,'unrequested') end into radar,s
 from wavia_private.registration r left join wavia_private.age_verifications v on v.member=r.id where r.id=u;
 return jsonb_build_object('age_status',s,'plan',case when wavia_private.has_premium(u) then 'premium' else 'free' end,
  'radar_enabled',radar and wavia_private.is_adult_verified(u));
end $$;
create function wavia_private.request_age_verification()
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or not exists(select from wavia_private.registration r where r.id=u
 and r.birthday<=((now() at time zone 'America/Sao_Paulo')::date - interval '18 years'))
 then raise exception 'registration required' using errcode='42501';end if;
 -- An application request is not age evidence. Rejected/revoked accounts need review.
 insert into wavia_private.age_verifications(member,status) values(u,'pending')
 on conflict(member) do update set status='pending',requested_at=now(),verified_at=null,valid_until=null,
 provider=null,provider_reference=null
 where age_verifications.status='verified' and age_verifications.valid_until<=now();
 return wavia_private.access_status();
end $$;
revoke all on function wavia_private.access_status(),wavia_private.request_age_verification() from public,anon;
grant execute on function wavia_private.access_status(),wavia_private.request_age_verification() to authenticated;
create function public.wavia_access_status() returns jsonb language sql stable security invoker set search_path=''
 as $$select wavia_private.access_status()$$;
create function public.wavia_request_age_verification() returns jsonb language sql security invoker set search_path=''
 as $$select wavia_private.request_age_verification()$$;
revoke all on function public.wavia_access_status(),public.wavia_request_age_verification() from public,anon;
grant execute on function public.wavia_access_status(),public.wavia_request_age_verification() to authenticated;

-- Preserve the existing social logic, but no untrusted client may call it directly.
alter function wavia_private.social(text,jsonb) rename to social_core;
revoke all on function wavia_private.social_core(text,jsonb) from public,anon,authenticated;
create function wavia_private.social(op text,d jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or not wavia_private.is_adult_verified(u) then
  raise exception 'age verification required' using errcode='42501';
 end if;
 -- Advanced Dating affinity filter is Premium; disabling the mode is always free.
 if op='mode' and d->>'mode'='dating' and coalesce((d->>'enabled')::boolean,false)
 and coalesce((d->>'min_score')::int,0)>0 and not wavia_private.has_premium(u)
 then raise exception 'premium required' using errcode='42501';end if;
 return wavia_private.social_core(op,d);
end $$;
revoke all on function wavia_private.social(text,jsonb) from public,anon;
grant execute on function wavia_private.social(text,jsonb) to authenticated;
create or replace function public.wavia(op text,d jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$select wavia_private.social(op,d)$$;
revoke all on function public.wavia(text,jsonb) from public,anon;
grant execute on function public.wavia(text,jsonb) to authenticated;

-- Existing direct SELECT / realtime messages policy calls this same function.
create or replace function wavia_private.in_pair(pid uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from wavia_private.pairs p where p.id=pid and auth.uid() in (p.a,p.b)
 and wavia_private.is_adult_verified(p.a) and wavia_private.is_adult_verified(p.b)
 and not exists(select from wavia_private.blocks where (actor,target) in ((p.a,p.b),(p.b,p.a)))
 and (select count(*) from wavia_private.modes m where m.member in (p.a,p.b) and m.mode=p.mode and enabled)=2)
$$;
revoke all on function wavia_private.in_pair(uuid) from public,anon;
grant execute on function wavia_private.in_pair(uuid) to authenticated;

-- Other authenticated catalog data is non-social. Private social suggestions
-- must check verification for BOTH participants and ignore expired paid filters.
CREATE OR REPLACE FUNCTION wavia_private.suggestions(u uuid, channel text)
 RETURNS TABLE(peer uuid, score integer, common jsonb)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
with base as (
 select member,kind,coalesce(mbid::text,lower(btrim(label))) token,label from wavia_private.tastes
), features as (
 select member,kind,token,label from base
 union all
 select member,'style',family,family from base join (values
 ('deep house','House'),('soulful house','House'),('tech house','House'),('house','House'),
 ('hard rock','Rock'),('indie rock','Rock'),('rock','Rock'),
 ('bebop','Jazz'),('jazz','Jazz'),('smooth jazz','Jazz')
 ) as styles(genre,family) on kind='genre' and token=genre
 union all
 select member,'decade',left(release_date::text,3)||'0','Anos '||left(release_date::text,3)||'0'
 from base b join public.albums a on a.mbid::text=b.token
 where b.kind='release' and release_date::text ~ '^[12][0-9]{3}'
), items as (
 select member,kind,token,min(label) label from features where token<>'' group by 1,2,3
), totals as (
 select member,kind,count(*) n from items group by 1,2
), matches as (
 select t.member,t.kind,count(*) n,jsonb_agg(t.label order by t.label) labels
 from items t join items mine using(kind,token) where mine.member=u and t.member<>u group by 1,2
), candidates as (
 select distinct member from matches where kind not in ('style','decade')
), scores as (
 select c.member,wavia_private.taste_score(
 sum(w*2.0*coalesce(m.n,0)/(coalesce(x.n,0)+coalesce(y.n,0))),sum(w),
 sum(m.n) filter(where k not in ('style','decade'))::bigint) score
 from candidates c cross join (values ('artist',30),('genre',25),('recording',20),('release',10),('style',10),('decade',5)) weights(k,w)
 left join totals x on x.member=u and x.kind=k
 left join totals y on y.member=c.member and y.kind=k
 left join matches m on m.member=c.member and m.kind=k
 where x.n is not null or y.n is not null group by c.member
)
select o.member,o.score,(select jsonb_agg(distinct v order by v) from matches m cross join lateral jsonb_array_elements_text(m.labels) l(v) where m.member=o.member)
from scores o
join wavia_private.modes me on me.member=u and me.mode=channel and me.enabled
join wavia_private.modes them on them.member=o.member and them.mode=channel and them.enabled
join wavia_private.members a on a.id=u join wavia_private.members b on b.id=o.member
where wavia_private.is_adult_verified(u) and wavia_private.is_adult_verified(o.member)
and extract(year from age(a.birthday)) between them.low and them.high
and extract(year from age(b.birthday)) between me.low and me.high
and o.score>=greatest(
 case when channel='dating' and not wavia_private.has_premium(u) then 0 else me.min_score end,
 case when channel='dating' and not wavia_private.has_premium(o.member) then 0 else them.min_score end)
and not exists(select from wavia_private.blocks where (actor,target) in ((u,o.member),(o.member,u)))
$function$
;

revoke all on function wavia_private.suggestions(uuid,text) from public,anon,authenticated;

-- supabase/migrations/20261221220807_wavia_private_region_matching.sql
-- Coarse, opt-in region matching. Never store device coordinates or expose cells.
create table wavia_private.match_regions(
 member uuid not null references wavia_private.registration(id) on delete cascade,
 mode text not null check(mode in ('friends','dating')),
 enabled boolean not null default false,
 lat_cell integer check(lat_cell between -136 and 24),
 lon_cell integer check(lon_cell between -296 and -112),
 changed_at timestamptz not null default now(),
 valid_until timestamptz,
 primary key(member,mode),
 check((lat_cell is null)=(lon_cell is null)),
 check(enabled or (lat_cell is null and lon_cell is null and valid_until is null))
);
alter table wavia_private.match_regions enable row level security;
revoke all on wavia_private.match_regions from public,anon,authenticated;

-- Both users must choose this filter if either did. Existing conversations are not changed.
create function wavia_private.region_allows(a uuid,b uuid,ch text)
returns boolean language sql stable set search_path='' as $$
 select not exists(select from wavia_private.match_regions r
 where r.member in (a,b) and r.mode=ch and r.enabled)
 or exists(select from wavia_private.match_regions x
 join wavia_private.match_regions y on y.mode=x.mode and y.lat_cell=x.lat_cell and y.lon_cell=x.lon_cell
 where x.member=a and y.member=b and x.mode=ch and x.enabled and y.enabled
 and x.valid_until>now() and y.valid_until>now())
$$;
revoke all on function wavia_private.region_allows(uuid,uuid,text) from public,anon,authenticated;

-- Clear expired cells, preserving the opt-in and its expired state; schedule in staging/production.
create function wavia_private.clear_expired_regions()
returns void language sql set search_path='' as $$
 update wavia_private.match_regions set lat_cell=null,lon_cell=null
 where valid_until<=now() and lat_cell is not null
$$;
revoke all on function wavia_private.clear_expired_regions() from public,anon,authenticated;

create function wavia_private.region_status(p_mode text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); r wavia_private.match_regions%rowtype;
begin
 if u is null or p_mode is null or p_mode not in ('friends','dating')
 or not exists(select from wavia_private.registration z where z.id=u)
 then raise exception 'invalid region request' using errcode='42501';end if;
 update wavia_private.match_regions set lat_cell=null,lon_cell=null
 where member=u and mode=p_mode and valid_until<=now() and lat_cell is not null;
 select * into r from wavia_private.match_regions where member=u and mode=p_mode;
 return jsonb_build_object('enabled',coalesce(r.enabled,false),
 'active',coalesce(r.enabled and r.lat_cell is not null and r.valid_until>now(),false),
 'valid_until',r.valid_until,'refresh_after',r.changed_at+interval '24 hours',
 'can_refresh',coalesce(r.changed_at+interval '24 hours'<=now(),true));
end $$;
revoke all on function wavia_private.region_status(text) from public,anon;
grant execute on function wavia_private.region_status(text) to authenticated;

create function wavia_private.update_region(p_mode text,p_enable boolean,p_lat_cell integer default null,p_lon_cell integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); last_change timestamptz; mode_enabled boolean;
begin
 if u is null or p_mode is null or p_mode not in ('friends','dating') or p_enable is null
 or not exists(select from wavia_private.registration z where z.id=u)
 then raise exception 'invalid region request' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text||':'||p_mode,0));
 if not p_enable then
  update wavia_private.match_regions set enabled=false,lat_cell=null,lon_cell=null,valid_until=null where member=u and mode=p_mode;
  return wavia_private.region_status(p_mode);
 end if;
 if not wavia_private.is_adult_verified(u) then raise exception 'age verification required' using errcode='42501';end if;
 -- Lock the mode row so a concurrent pause cannot leave a location enabled.
 select m.enabled into mode_enabled from wavia_private.modes m where m.member=u and m.mode=p_mode for update;
 if mode_enabled is distinct from true then raise exception 'mode disabled' using errcode='42501';end if;
 if p_lat_cell is null or p_lon_cell is null or p_lat_cell not between -136 and 24 or p_lon_cell not between -296 and -112
 then raise exception 'invalid region cell' using errcode='22023';end if;
 select changed_at into last_change from wavia_private.match_regions where member=u and mode=p_mode;
 if last_change is not null and last_change+interval '24 hours'>now() then
  raise exception 'region cooldown' using errcode='P0001';
 end if;
 insert into wavia_private.match_regions(member,mode,enabled,lat_cell,lon_cell,changed_at,valid_until)
 values(u,p_mode,true,p_lat_cell,p_lon_cell,now(),now()+interval '7 days')
 on conflict(member,mode) do update set enabled=true,lat_cell=excluded.lat_cell,lon_cell=excluded.lon_cell,
 changed_at=excluded.changed_at,valid_until=excluded.valid_until;
 return wavia_private.region_status(p_mode);
end $$;
revoke all on function wavia_private.update_region(text,boolean,integer,integer) from public,anon;
grant execute on function wavia_private.update_region(text,boolean,integer,integer) to authenticated;
create function public.wavia_region_status(p_mode text)
returns jsonb language sql security invoker set search_path='' as $$select wavia_private.region_status(p_mode)$$;
create function public.wavia_update_region(p_mode text,p_enable boolean,p_lat_cell integer default null,p_lon_cell integer default null)
returns jsonb language sql security invoker set search_path='' as $$select wavia_private.update_region(p_mode,p_enable,p_lat_cell,p_lon_cell)$$;
revoke all on function public.wavia_region_status(text),public.wavia_update_region(text,boolean,integer,integer) from public,anon;
grant execute on function public.wavia_region_status(text),public.wavia_update_region(text,boolean,integer,integer) to authenticated;

create function wavia_private.clear_region_on_mode_pause()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.enabled and not new.enabled then
  update wavia_private.match_regions set enabled=false,lat_cell=null,lon_cell=null,valid_until=null
   where member=new.member and mode=new.mode;
 end if;
 return new;
end $$;
revoke all on function wavia_private.clear_region_on_mode_pause() from public,anon,authenticated;
create trigger wavia_clear_region_on_pause after update of enabled on wavia_private.modes
 for each row execute function wavia_private.clear_region_on_mode_pause();

-- Keep the verified-age, premium, musical affinity and block logic from the previous migration.
alter function wavia_private.suggestions(uuid,text) rename to suggestions_without_region;
revoke all on function wavia_private.suggestions_without_region(uuid,text) from public,anon,authenticated;
create function wavia_private.suggestions(u uuid,channel text)
returns table(peer uuid,score integer,common jsonb)
language sql stable set search_path='' as $$
 select s.peer,s.score,s.common from wavia_private.suggestions_without_region(u,channel) s
 where wavia_private.region_allows(u,s.peer,channel)
$$;
revoke all on function wavia_private.suggestions(uuid,text) from public,anon,authenticated;

-- supabase/migrations/20261221222007_wavia_explainable_recommendations.sql
-- Explainable, conservative affinity. Keep the regional wrapper and its existing permissions.
-- Compute tastes only for eligible candidates: no age/consent/block/filter bypass.
create or replace function wavia_private.suggestions_without_region(u uuid,channel text)
returns table(peer uuid,score integer,common jsonb)
language sql stable set search_path='' as $$
with eligible as (
 select them.member,greatest(
  case when channel='dating' and not wavia_private.has_premium(u) then 0 else me.min_score end,
  case when channel='dating' and not wavia_private.has_premium(them.member) then 0 else them.min_score end
 ) min_score
 from wavia_private.modes me
 join wavia_private.modes them on them.mode=me.mode and them.enabled and them.member<>u
 join wavia_private.members a on a.id=u
 join wavia_private.members b on b.id=them.member
 where me.member=u and me.mode=channel and me.enabled
 and channel in ('friends','dating')
 and wavia_private.is_adult_verified(u) and wavia_private.is_adult_verified(them.member)
 and extract(year from age(a.birthday)) between them.low and them.high
 and extract(year from age(b.birthday)) between me.low and me.high
 and not exists(select from wavia_private.blocks where (actor,target) in ((u,them.member),(them.member,u)))
 and wavia_private.region_allows(u,them.member,channel)
), taxonomy(genre,family) as (values
 ('house','House'),
 ('deep house','House'),
 ('soulful house','House'),
 ('tech house','House'),
 ('progressive house','House'),
 ('afro house','House'),
 ('acid house','House'),
 ('classic house','House'),
 ('funky house','House'),
 ('melodic house','House'),
 ('techno','Techno'),
 ('deep techno','Techno'),
 ('minimal techno','Techno'),
 ('melodic techno','Techno'),
 ('acid techno','Techno'),
 ('dub techno','Techno'),
 ('detroit techno','Techno'),
 ('hard techno','Techno'),
 ('jazz','Jazz'),
 ('bebop','Jazz'),
 ('smooth jazz','Jazz'),
 ('cool jazz','Jazz'),
 ('jazz fusion','Jazz'),
 ('nu jazz','Jazz'),
 ('rock','Rock'),
 ('hard rock','Rock'),
 ('indie rock','Rock'),
 ('classic rock','Rock'),
 ('alternative rock','Rock'),
 ('progressive rock','Rock'),
 ('punk rock','Rock'),
 ('soul','Soul'),
 ('neo soul','Soul'),
 ('soul music','Soul'),
 ('rhythm and blues','Soul'),
 ('r&b','Soul'),
 ('hip-hop','Hip-hop'),
 ('hip hop','Hip-hop'),
 ('rap','Hip-hop'),
 ('trap','Hip-hop'),
 ('boom bap','Hip-hop'),
 ('samba','Samba'),
 ('samba rock','Samba'),
 ('samba de roda','Samba'),
 ('pagode','Samba'),
 ('mpb','Música brasileira'),
 ('musica popular brasileira','Música brasileira'),
 ('bossa nova','Música brasileira'),
 ('tropicalia','Música brasileira')
), base as (
 select member,kind,
  case when kind='genre' then regexp_replace(translate(lower(btrim(label)),
   'áàãâäéèêëíìîïóòõôöúùûüç','aaaaaeeeeiiiiooooouuuuc'),'[[:space:]]+',' ','g')
  else coalesce(mbid::text,lower(btrim(label))) end token,label
 from wavia_private.tastes
 where member=u or member in (select member from eligible)
), features as (
 select member,kind,token,label from base
 union all
 select member,'style',family,'Estilo relacionado: '||family
 from base join taxonomy on kind='genre' and token=genre
 union all
 select member,'decade',left(release_date::text,3)||'0','Anos '||left(release_date::text,3)||'0'
 from base b join public.albums a on a.mbid::text=b.token
 where b.kind='release' and release_date::text ~ '^[12][0-9]{3}'
), items as (
 select member,kind,token,min(label) label from features where token<>'' group by 1,2,3
), totals as (
 select member,kind,count(*) n from items group by 1,2
), matches as (
 select t.member,t.kind,count(*) n,jsonb_agg(t.label order by t.label) labels
 from items t join items mine using(kind,token) where mine.member=u and t.member<>u group by 1,2
), candidates as (
 -- Era alone is too weak. A related style can start a low-confidence suggestion.
 select distinct member from matches where kind<>'decade'
), components as (
 select c.member,
 sum(w*2.0*coalesce(m.n,0)/(coalesce(x.n,0)+coalesce(y.n,0))) shared,
 sum(w) available,
 coalesce(sum(m.n) filter(where k not in ('style','decade')),0)::bigint evidence
 from candidates c cross join (values ('artist',30),('genre',25),('recording',20),('release',10),('style',10),('decade',5)) weights(k,w)
 left join totals x on x.member=u and x.kind=k
 left join totals y on y.member=c.member and y.kind=k
 left join matches m on m.member=c.member and m.kind=k
 where x.n is not null or y.n is not null group by c.member
), scores as (
 select member,case when evidence>0 then wavia_private.taste_score(shared,available,evidence)
 else least(18,round(45*shared/nullif(available,0))::int) end score from components
)
select o.member,o.score,(select jsonb_agg(distinct v order by v) from matches m cross join lateral jsonb_array_elements_text(m.labels) l(v) where m.member=o.member)
from scores o join eligible e on e.member=o.member
where o.score>0 and o.score>=e.min_score
order by o.score desc,o.member
$$;
revoke all on function wavia_private.suggestions_without_region(uuid,text) from public,anon,authenticated;
-- Defense in depth on the isolated project: private tables have no client policies.
alter table wavia_private.mb_gate enable row level security;
alter table wavia_private.members enable row level security;
alter table wavia_private.modes enable row level security;
alter table wavia_private.favorites enable row level security;
alter table wavia_private.votes enable row level security;
alter table wavia_private.blocks enable row level security;
alter table wavia_private.pairs enable row level security;
alter table wavia_private.reports enable row level security;
alter table wavia_private.registration enable row level security;
alter table wavia_private.events enable row level security;
revoke all on all tables in schema wavia_private from public,anon,authenticated;
