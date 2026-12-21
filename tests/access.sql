-- Run ONLY against a disposable local PostgreSQL database. Fixtures roll back.
begin;
create role anon;
create role authenticated;
create schema auth;
create schema wavia_private;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth,wavia_private to authenticated,anon;
create table wavia_private.registration(id uuid primary key,birthday date not null,radar boolean default false);
create table wavia_private.members(id uuid primary key,birthday date);
create table wavia_private.tastes(member uuid,kind text,mbid uuid,label text);
create table wavia_private.modes(member uuid,mode text,enabled boolean,low int,high int,min_score int);
create table wavia_private.blocks(actor uuid,target uuid);
create table wavia_private.pairs(id uuid primary key,a uuid,b uuid,mode text);
create table public.albums(mbid uuid,release_date text);
create function wavia_private.social(op text,d jsonb) returns jsonb language sql security definer as $$select jsonb_build_object('op',op)$$;
grant execute on function wavia_private.social(text,jsonb) to authenticated;
create function public.wavia(op text,d jsonb default '{}') returns jsonb language sql as $$select wavia_private.social(op,d)$$;
create function wavia_private.in_pair(pid uuid) returns boolean language sql stable as $$select false$$;
create table public.wavia_messages(pair_id uuid,body text);
alter table public.wavia_messages enable row level security;
grant select on public.wavia_messages to authenticated;
create policy read_own_conversations on public.wavia_messages for select to authenticated using(wavia_private.in_pair(pair_id));
\ir ../supabase/migrations/20261221133000_weighted_music_preferences.sql
\ir ../supabase/migrations/20261221212811_wavia_access_and_entitlements.sql
\ir ../supabase/migrations/20261221220807_wavia_private_region_matching.sql
insert into wavia_private.registration values
 ('00000000-0000-0000-0000-000000000001',current_date-interval '30 years',true),
 ('00000000-0000-0000-0000-000000000002',current_date-interval '31 years',true),
 ('00000000-0000-0000-0000-000000000003',current_date-interval '17 years',false);
insert into wavia_private.members select id,birthday from wavia_private.registration;
insert into wavia_private.modes select id,'dating',true,18,70,90 from wavia_private.registration;
insert into wavia_private.tastes select id,'genre',null,'house' from wavia_private.registration;
insert into wavia_private.pairs values('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','dating');
insert into public.wavia_messages values('00000000-0000-0000-0000-000000000004','private');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$ begin
 assert public.wavia_access_status()->>'age_status'='unrequested';
 assert public.wavia_request_age_verification()->>'age_status'='pending';
 assert public.wavia_request_age_verification()->>'age_status'='pending';
 assert (select count(*) from public.wavia_messages)=0;
 begin perform public.wavia('me');raise exception 'unexpected access';exception when insufficient_privilege then null;end;
 begin perform wavia_private.social_core('me','{}');raise exception 'unexpected core access';exception when insufficient_privilege then null;end;
 begin update wavia_private.age_verifications set status='verified';raise exception 'unexpected age mutation';exception when insufficient_privilege then null;end;
 begin insert into wavia_private.premium_entitlements values('00000000-0000-0000-0000-000000000001','app_store','fake',now()+interval '1 year',null);raise exception 'unexpected purchase mutation';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
do $$ begin
 begin perform public.wavia_request_age_verification();raise exception 'underage request accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
insert into wavia_private.age_verifications(member,status,verified_at,valid_until,provider,provider_reference)
 values ('00000000-0000-0000-0000-000000000001','verified',now(),now()+interval '1 year','fixture','a'),
 ('00000000-0000-0000-0000-000000000002','verified',now(),now()+interval '1 year','fixture','b'),
 ('00000000-0000-0000-0000-000000000003','verified',now(),now()+interval '1 year','fixture','c')
 on conflict(member) do update set status='verified',verified_at=excluded.verified_at,valid_until=excluded.valid_until,provider=excluded.provider,provider_reference=excluded.provider_reference;
-- Even an erroneous provider grant cannot override an underage registration.
do $$ begin
 assert not wavia_private.is_adult_verified('00000000-0000-0000-0000-000000000003');
 assert (select count(*) from wavia_private.suggestions('00000000-0000-0000-0000-000000000001','dating'))=1;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$ begin
 assert public.wavia_access_status()->>'age_status'='verified';
 assert public.wavia_request_age_verification()->>'age_status'='verified';
 assert public.wavia_access_status()->>'plan'='free';
 assert (select count(*) from public.wavia_messages)=1;
 assert public.wavia('me')->>'op'='me';
 begin perform public.wavia('mode','{"mode":"dating","enabled":true,"min_score":90}');raise exception 'free paid filter';exception when insufficient_privilege then null;end;
 assert public.wavia('mode','{"mode":"dating","enabled":false,"min_score":90}')->>'op'='mode';
end $$;
reset role;
insert into wavia_private.premium_entitlements values('00000000-0000-0000-0000-000000000001','app_store','fixture-purchase',now()+interval '1 year',null);
do $$ begin
 -- Paid filter of 90 excludes a 73-point candidate; expired filter will be ignored.
 assert not exists(select from wavia_private.suggestions('00000000-0000-0000-0000-000000000001','dating'));
end $$;
set local role authenticated;
do $$ begin
 assert public.wavia_access_status()->>'plan'='premium';
 assert public.wavia('mode','{"mode":"dating","enabled":true,"min_score":90}')->>'op'='mode';
end $$;
reset role;
update wavia_private.premium_entitlements set revoked_at=now();
do $$ begin
 assert not wavia_private.has_premium('00000000-0000-0000-0000-000000000001');
 assert (select count(*) from wavia_private.suggestions('00000000-0000-0000-0000-000000000001','dating'))=1;
end $$;
update wavia_private.age_verifications set status='revoked' where member='00000000-0000-0000-0000-000000000002';
set local role authenticated;
do $$ begin assert (select count(*) from public.wavia_messages)=0;end $$;
reset role;
do $$ begin assert not exists(select from wavia_private.suggestions('00000000-0000-0000-0000-000000000001','dating'));end $$;
update wavia_private.age_verifications set valid_until=now()-interval '1 day',verified_at=now()-interval '2 days' where member='00000000-0000-0000-0000-000000000001';
set local role authenticated;
do $$ begin
 assert public.wavia_access_status()->>'age_status'='expired';
 assert public.wavia_request_age_verification()->>'age_status'='pending';
end $$;
reset role;
-- Region privacy: opt-in is independent per mode; a single opted-in user does not expose others.
update wavia_private.age_verifications set status='verified',verified_at=now(),valid_until=now()+interval '1 year',provider='fixture',provider_reference=member::text where member in ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$ declare status jsonb; begin
 assert public.wavia_region_status('dating')->>'enabled'='false';
 status:=public.wavia_update_region('dating',true,-95,-187);
 assert status->>'active'='true';assert not (status ? 'lat_cell');assert not (status ? 'lon_cell');
 begin perform public.wavia_update_region('dating',true,-96,-188);raise exception 'cooldown bypass';exception when raise_exception then if sqlerrm<>'region cooldown' then raise;end if;end;
 begin perform public.wavia_update_region('friends',true,-95,-187);raise exception 'mode gate bypass';exception when insufficient_privilege then null;end;
 begin perform * from wavia_private.match_regions;raise exception 'region leak';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin
 assert not exists(select from wavia_private.suggestions('00000000-0000-0000-0000-000000000001','dating'));
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$ begin
 assert public.wavia_update_region('dating',true,-95,-187)->>'active'='true';
end $$;
reset role;
do $$ begin
 assert (select count(*) from wavia_private.suggestions('00000000-0000-0000-0000-000000000001','dating'))=1;
 assert wavia_private.region_allows('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','friends');
end $$;
update wavia_private.match_regions set lon_cell=-188 where member='00000000-0000-0000-0000-000000000002';
do $$ begin
 assert not exists(select from wavia_private.suggestions('00000000-0000-0000-0000-000000000001','dating'));
end $$;
update wavia_private.match_regions set lon_cell=-187,valid_until=now()-interval '1 day' where member='00000000-0000-0000-0000-000000000002';
select wavia_private.clear_expired_regions();
do $$ begin
 assert not exists(select from wavia_private.suggestions('00000000-0000-0000-0000-000000000001','dating'));
 assert (select lat_cell is null from wavia_private.match_regions where member='00000000-0000-0000-0000-000000000002');
end $$;
update wavia_private.modes set enabled=false where member='00000000-0000-0000-0000-000000000001' and mode='dating';
do $$ begin assert (select not enabled and lat_cell is null and lon_cell is null from wavia_private.match_regions where member='00000000-0000-0000-0000-000000000001');end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$ begin assert public.wavia_update_region('dating',false)->>'enabled'='false';end $$;
reset role;
rollback;
