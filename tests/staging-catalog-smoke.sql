-- SOMENTE homologação isolada vazia; fixtures sintéticas em transação com rollback.
begin;
set local role authenticated;
do $$ begin
 begin perform public.mb_store_details('bad','artist','{}'); raise exception 'authenticated can write provider metadata'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
select public.mb_store_details('fixture:artist','artist','{"id":"00000000-0000-0000-0000-000000001001","name":"Synthetic artist","genres":[{"id":"00000000-0000-0000-0000-000000001002","name":"deep house","count":3},{"id":"00000000-0000-0000-0000-000000001003","name":"invalid zero vote","count":0}],"tags":[{"name":"not a genre","count":9}]}');
select public.mb_store_details('fixture:artist','artist','{"id":"00000000-0000-0000-0000-000000001001","name":"Synthetic artist","genres":[{"id":"00000000-0000-0000-0000-000000001002","name":"deep house","count":3}]}');
select public.mb_store_details('fixture:release','release','{"id":"00000000-0000-0000-0000-000000001004","title":"Synthetic release","artist-credit":[{"artist":{"id":"00000000-0000-0000-0000-000000001001","name":"Synthetic artist"}}],"media":[{"position":1,"tracks":[{"id":"00000000-0000-0000-0000-000000001005","position":1,"number":"A1","recording":{"id":"00000000-0000-0000-0000-000000001006","title":"Synthetic song","length":123000}},{"id":"00000000-0000-0000-0000-000000001007","position":2,"number":"A2","recording":{"id":"00000000-0000-0000-0000-000000001006","title":"Synthetic song","length":123000}},{"id":"invalid","position":3,"recording":{"id":"invalid"}}]}]}');
do $$ begin
 assert (select count(*) from public.genres)=1;
 assert (select count(*) from public.artist_genres)=1;
 assert (select count(*) from public.album_tracks)=2;
 assert (select count(*) from public.tracks)=1;
 assert (select count(*) from public.musicbrainz_cache)=2;
end $$;
reset role;
rollback;
select 'PASS: genres and release tracks, idempotence, no client writes' as result;