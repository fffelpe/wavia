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
