import { sql } from "../collector/dbfile";
const show = (title: string, t: string) => (t.replace(/%/g, "%25").match(/[\s\S]{1,3300}/g) ?? ["없음"]).slice(0, 2).forEach((x, i) => console.log(`::notice title=${title} ${i + 1}::${x.replace(/\n/g, "%0A")}`));
const q = (title: string, s: string) => { try { show(title, sql(s)); } catch (e: any) { show(title, "오류 " + String(e?.message ?? e).slice(0, 700)); } };
// 한 시간에 한 번만 센다
const base = `with r as (select distinct on (date_trunc('hour',computed_at)) computed_at from global_rankings where computed_at>='2026-12-21T00:00Z' and computed_at<'2026-12-28T00:00Z' order by date_trunc('hour',computed_at), computed_at),
 g as (select g.*, coalesce('t'||topic_id,'k'||keyword_id) key from global_rankings g join r using (computed_at)),
 x as (select key, max(topic_id) topic_id, round(sum(score),1) s, count(*) h, min(rank) best, max(country_count) c, count(distinct (computed_at at time zone 'UTC')::date) d from g group by key),
 y as (select x.*, t.slug, t.category, k.title, nullif(k.tagline,'') tag, nullif(k.summary,'') sum, (t.category='sports') sp from x join topics t on t.id=x.topic_id join topic_localizations k on k.topic_id=x.topic_id and k.locale='ko')`;
q("시간 수", `with r as (select distinct date_trunc('hour',computed_at) h from global_rankings where computed_at>='2026-12-21T00:00Z' and computed_at<'2026-12-28T00:00Z') select count(*) from r`);
const line = `row_number() over (order by s desc)||'. '||title||' ['||category||'] 합'||s||' 시간'||h||' 최고'||best||' 나라'||c||' 날'||d||' | '||coalesce(tag,'-')||' | '||coalesce(left(sum,70),'설명없음')`;
q("이슈", `${base} select ${line} from y where sp is not true and (tag is not null or sum is not null) order by s desc limit 20`);
q("스포츠", `${base} select ${line} from y where sp and (tag is not null or sum is not null) order by s desc limit 12`);
q("설명 없어 빠진 것", `${base} select title||' ['||category||'] 합'||s||' 시간'||h||' 나라'||c from y where tag is null and sum is null order by s desc limit 15`);
q("번역", `${base}, top as (select * from y where tag is not null or sum is not null order by s desc limit 25) select l.locale||' '||count(*)||' 문구'||count(nullif(tagline,'')) from top join topic_localizations l on l.topic_id=top.topic_id group by 1, l.locale`.replace("group by 1, l.locale", "group by l.locale"));
