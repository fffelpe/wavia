-- Persist explicit MusicBrainz detail data, never infer genres from arbitrary tags.
-- Service-only; callers must already have validated a canonical lookup response.
create function public.mb_store_details(k text,kind text,item jsonb)
returns void language plpgsql set search_path='' as $$
declare entity_id uuid; g jsonb; genre_id uuid; medium jsonb; tr jsonb; rec jsonb;
credit jsonb; primary_artist uuid; track_id uuid; disc int; pos int; duration int;
uid_pattern constant text:='^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
 if kind not in ('artist','release') or jsonb_typeof(item) is distinct from 'object'
  or coalesce(item->>'id','') !~ uid_pattern then raise exception 'invalid detail'; end if;
 perform public.mb_store(k,kind,jsonb_build_array(item));
 if kind='artist' then
  select id into entity_id from public.artists where mbid=(item->>'id')::uuid;
  if jsonb_typeof(item->'genres')='array' then
   for g in select value from jsonb_array_elements(item->'genres') limit 100 loop
    if coalesce(g->>'id','') !~ uid_pattern or length(btrim(coalesce(g->>'name',''))) not between 1 and 100
       or coalesce(g->>'count','0') !~ '^[1-9][0-9]*$' then continue;end if;
    insert into public.genres(mbid,name) values((g->>'id')::uuid,btrim(g->>'name')) on conflict do nothing;
    select id into genre_id from public.genres
     where mbid=(g->>'id')::uuid or (mbid is null and lower(btrim(name))=lower(btrim(g->>'name')))
     order by (mbid is not null) desc limit 1;
    if genre_id is not null then insert into public.artist_genres(artist_id,genre_id) values(entity_id,genre_id) on conflict do nothing;end if;
   end loop;
  end if;
 else
  select id into entity_id from public.albums where mbid=(item->>'id')::uuid;
  if jsonb_typeof(item->'media') is distinct from 'array' then return;end if;
  for medium in select value from jsonb_array_elements(item->'media') limit 50 loop
   if coalesce(medium->>'position','') !~ '^[0-9]{1,5}$' or jsonb_typeof(medium->'tracks') is distinct from 'array' then continue;end if;
   disc:=(medium->>'position')::int; if disc<1 then continue;end if;
   for tr in select value from jsonb_array_elements(medium->'tracks') limit 500 loop
    rec:=tr->'recording';
    if coalesce(tr->>'id','') !~ uid_pattern or coalesce(rec->>'id','') !~ uid_pattern
       or coalesce(tr->>'position','') !~ '^[0-9]{1,5}$' or length(btrim(coalesce(rec->>'title',''))) not between 1 and 500 then continue;end if;
    pos:=(tr->>'position')::int;
    duration:=case when coalesce(rec->>'length','') ~ '^[0-9]{1,9}$' then (rec->>'length')::int else null end;
    primary_artist:=null;
    if jsonb_typeof(rec->'artist-credit')='array' then
     for credit in select value->'artist' from jsonb_array_elements(rec->'artist-credit') limit 30 loop
      if coalesce(credit->>'id','') !~ uid_pattern or length(btrim(coalesce(credit->>'name',''))) not between 1 and 500 then continue;end if;
      insert into public.artists(mbid,name,sort_name) values((credit->>'id')::uuid,credit->>'name',credit->>'sort-name') on conflict(mbid) do nothing;
      if primary_artist is null then select id into primary_artist from public.artists where mbid=(credit->>'id')::uuid;end if;
     end loop;
    end if;
    insert into public.tracks(mbid,title,primary_artist_id,artist_credit,duration_ms)
      values((rec->>'id')::uuid,rec->>'title',primary_artist,case when jsonb_typeof(rec->'artist-credit')='array' then rec->'artist-credit' else '[]'::jsonb end,duration)
      on conflict(mbid) do nothing;
    select id into track_id from public.tracks where mbid=(rec->>'id')::uuid;
    -- A recording can occur on multiple releases. Track MBID identifies the release-specific position.
    -- Preserve conflicting positions rather than guessing or deleting data on a partial response.
    insert into public.album_tracks(album_id,track_id,disc_number,position,track_mbid,display_number,title)
     values(entity_id,track_id,disc,pos,(tr->>'id')::uuid,tr->>'number',coalesce(tr->>'title',rec->>'title')) on conflict do nothing;
   end loop;
  end loop;
 end if;
end $$;
revoke all on function public.mb_store_details(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.mb_store_details(text,text,jsonb) to service_role;
