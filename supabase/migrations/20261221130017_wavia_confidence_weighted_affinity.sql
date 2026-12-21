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