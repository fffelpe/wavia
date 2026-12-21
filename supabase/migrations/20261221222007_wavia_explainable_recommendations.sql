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
