import { sql } from "../collector/dbfile"; import { adminClient } from "../collector/store"; import { fillTaglines } from "../collector/ai/tagline";
const log = console.log; const out: string[] = []; console.log = (...a) => { out.push(a.join(" ")); log(...a); };
const show = () => { const t = out.join("\n").replace(/%/g, "%25"); (t.match(/[\s\S]{1,3500}/g) ?? []).slice(0, 9).forEach((x, i) => log(`::notice title=시험 ${i + 1}::${x.replace(/\n/g, "%0A")}`)); };
try {
  const ids = sql("select string_agg(distinct topic_id::text, ',') from topic_localizations where locale='ko' and tagline is null and topic_id in (select topic_id from topic_localizations where locale='en' and tagline is null)");
  console.log("문구가 빈 이슈 " + ids.split(",").length);
  console.log("결과 " + JSON.stringify(await fillTaglines(adminClient())));
  console.log(sql(`select t.slug||' | '||l.title||' | '||coalesce(nullif(l.tagline,''),'(비움)') from topic_localizations l join topics t on t.id=l.topic_id where l.locale='ko' and l.tagline is not null and l.topic_id in (${ids}) order by 1`));
} catch (e: any) { console.log("오류 " + String(e?.stack ?? e).slice(0, 900)); }
show();
