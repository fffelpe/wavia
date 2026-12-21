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
