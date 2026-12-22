-- SOMENTE homologação isolada vazia; fixtures sintéticas em transação com rollback.
begin;
insert into auth.users(id,raw_user_meta_data) values
('00000000-0000-0000-0000-000000000101',jsonb_build_object('birthday',(current_date-interval '30 years')::date)),
('00000000-0000-0000-0000-000000000102',jsonb_build_object('birthday',(current_date-interval '31 years')::date));
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000101',true);
do $$ begin
 assert public.wavia_access_status()->>'age_status'='unrequested';
 assert public.wavia_request_age_verification()->>'age_status'='pending';
 begin perform public.wavia('me'); raise exception 'unverified access'; exception when insufficient_privilege then null; end;
 begin perform wavia_private.social_core('me','{}'); raise exception 'direct social bypass'; exception when insufficient_privilege then null; end;
 begin perform * from wavia_private.registration; raise exception 'private rows exposed'; exception when insufficient_privilege then null; end;
 begin update wavia_private.age_verifications set status='verified'; raise exception 'client changed age'; exception when insufficient_privilege then null; end;
 assert (select count(*) from public.wavia_messages)=0;
end $$;
reset role;
insert into wavia_private.age_verifications(member,status,verified_at,valid_until,provider,provider_reference) values
('00000000-0000-0000-0000-000000000101','verified',now(),now()+interval '1 day','synthetic-fixture','synthetic-a'),
('00000000-0000-0000-0000-000000000102','verified',now(),now()+interval '1 day','synthetic-fixture','synthetic-b')
on conflict(member) do update set status=excluded.status,verified_at=excluded.verified_at,valid_until=excluded.valid_until,provider=excluded.provider,provider_reference=excluded.provider_reference;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000101',true);
do $$ begin
 assert public.wavia_access_status()->>'age_status'='verified';
 assert public.wavia_access_status()->>'radar_enabled'='false';
 perform public.wavia('save','{"display_name":"Fixture A","genres":["house"]}');
 assert (public.wavia('me')->'settings'->>'community')::boolean;
 perform public.wavia('mode','{"mode":"friends","enabled":true,"low":18,"high":70,"min_score":0}');
 begin perform public.wavia('mode','{"mode":"dating","enabled":true,"low":18,"high":70,"min_score":80}'); raise exception 'premium bypass'; exception when insufficient_privilege then null;end;
 assert jsonb_array_length(public.wavia('discover','{"mode":"friends"}'))=0;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000102',true);
do $$ begin
 perform public.wavia('save','{"display_name":"Fixture B","genres":["house"]}');
 perform public.wavia('mode','{"mode":"friends","enabled":true,"low":18,"high":70,"min_score":0}');
 assert jsonb_array_length(public.wavia('discover','{"mode":"friends"}'))=1;
 assert jsonb_array_length(public.wavia('discover','{"mode":"dating"}'))=0;
 assert public.wavia('vote','{"mode":"friends","target":"00000000-0000-0000-0000-000000000101","like":true}')->>'match' is null;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000101',true);
do $$ declare p text; begin
 assert jsonb_array_length(public.wavia('discover','{"mode":"friends"}'))=1;
 p:=public.wavia('vote','{"mode":"friends","target":"00000000-0000-0000-0000-000000000102","like":true}')->>'match';
 assert p is not null;
 perform public.wavia('send',jsonb_build_object('pair',p,'body','Mensagem fictícia'));
 assert (select count(*) from public.wavia_messages)=1;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000102',true);
do $$ begin
 assert (select count(*) from public.wavia_messages)=1;
end $$;
reset role;
update wavia_private.age_verifications set status='revoked' where member='00000000-0000-0000-0000-000000000102';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000101',true);
do $$ begin
 assert (select count(*) from public.wavia_messages)=0;
 assert jsonb_array_length(public.wavia('pairs'))=0;
end $$;
reset role;
rollback;
select 'PASS: isolated auth, defaults, premium, mutual match, messages, revoked access' as result;