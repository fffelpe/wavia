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