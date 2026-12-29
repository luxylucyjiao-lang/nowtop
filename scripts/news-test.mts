import { sql } from "../collector/dbfile";
const show = (title: string, t: string) => (t.replace(/%/g, "%25").match(/[\s\S]{1,3300}/g) ?? ["없음"]).slice(0, 2).forEach((x, i) => console.log(`::notice title=${title} ${i + 1}::${x.replace(/\n/g, "%0A")}`));
const q = (title: string, s: string) => { try { show(title, sql(s)); } catch (e: any) { show(title, "오류 " + String(e?.message ?? e).slice(0, 700)); } };
const T = `left join topics t on t.id=x.topic_id left join topic_localizations k on k.topic_id=x.topic_id and k.locale='ko'`;
const name = `coalesce(k.title,t.name,(select text from keywords where id=x.kw))`;
q("날짜별 종합 순위", `select (computed_at at time zone 'UTC')::date||' '||count(distinct computed_at)||'번 '||count(*)||'줄 최대순위'||max(rank) from global_rankings group by (computed_at at time zone 'UTC')::date order by (computed_at at time zone 'UTC')::date`);
q("날짜별 목록", `select d||' '||src||' '||count(*)||' 나라'||count(distinct scope) from (select (collected_at at time zone 'UTC')::date d, source_id src, scope from snapshots) s group by d,src order by d,src`);
const base = `with g as (select *, coalesce('t'||topic_id,'k'||keyword_id) key from global_rankings where computed_at > now()-interval '7 days'),
 x as (select key, max(topic_id) topic_id, max(keyword_id) kw, round(sum(score),1) s, count(*) h, count(*) filter (where rank<=10) h10, min(rank) best, max(country_count) c, count(distinct (computed_at at time zone 'UTC')::date) d from g group by key)`;
q("주간 점수합", `${base} select row_number() over (order by s desc)||'. '||${name}||' ['||coalesce(t.category,'-')||'] 합'||s||' 시간'||h||' 10위안'||h10||' 최고'||best||' 나라'||c||' 날'||d||' | '||coalesce(k.tagline,'') from x ${T} order by s desc limit 30`);
q("주간 10위안 시간", `${base} select row_number() over (order by h10 desc, s desc)||'. '||${name}||' '||h10 from x ${T} order by h10 desc, s desc limit 15`);
q("규모", `${base} select '이슈 '||count(*)||', 10위 안에 든 이슈 '||count(*) filter (where h10>0)||', 3시간 이상 '||count(*) filter (where h>=3)||', 검색어만 '||count(*) filter (where topic_id is null) from x`);
q("설명 준비", `${base}, top as (select * from x order by s desc limit 30) select l.locale||' 제목'||count(*)||' 설명'||count(summary)||' 문구'||count(nullif(tagline,'')) from top join topic_localizations l on l.topic_id=top.topic_id group by l.locale order by 1`);
for (const c of ["KR", "US", "JP"]) q(`${c} 구글 주간`, `with i as (select it.keyword_id kw, ks.topic_id, it.rank, s.collected_at from snapshots s join snapshot_items it on it.snapshot_id=s.id join keywords ks on ks.id=it.keyword_id where s.source_id='google-trends' and s.scope='${c}' and s.collected_at>now()-interval '7 days' and it.rank<=10),
 x as (select coalesce('t'||topic_id,'k'||kw) key, max(topic_id) topic_id, max(kw) kw, count(distinct collected_at) h, sum(11-rank) p, min(rank) best from i group by 1) select row_number() over (order by p desc)||'. '||${name}||' 점'||p||' 시간'||h||' 최고'||best||' | '||coalesce(k.tagline,'') from x ${T} order by p desc limit 15`);
