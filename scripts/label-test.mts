// 시험용: 데이터베이스 사본에서만 (저장하지 않음)
import { checkLabels } from "../collector/ai/label";
import { fillTaglines } from "../collector/ai/tagline";
import { sql } from "../collector/dbfile";
import { adminClient } from "../collector/store";
const say = (t: string, m: unknown) => console.log(`::notice title=${t}::${String(m).replace(/\n/g, " / ").slice(0, 3000)}`);
const state = () => sql("select l.locale||':'||coalesce(left(l.summary,30),'-')||':'||coalesce('['||l.tagline||']','NULL') from topic_localizations l join topics t on t.id=l.topic_id where t.slug='christmas' order by 1");
try {
  const db = adminClient();
  say("1 migration", state());
  say("2 focus", sql("select k.text, t.name, k.label_checked, k.topic_id from keywords k left join topics t on t.id=k.topic_id where k.text='фокус'"));
  sql("update topic_localizations set summary='old story', tagline='old' where topic_id=(select id from topics where slug='christmas'); insert into topic_localizations(topic_id,locale,title,summary) select id,'ja','x','old' from topics where slug='christmas'; update keywords set topic_id=(select id from topics where slug='diego-maradona') where text='natale';");
  const r = await checkLabels(db);
  say("3 check", JSON.stringify({ ...r, plain: r.plain.length }));
  say("4 natale", sql("select k.text||' > '||t.name from keywords k join topics t on t.id=k.topic_id where k.text in ('natale','фокус')"));
  await fillTaglines(db);
  say("5 christmas after", state());
} catch (e) {
  say("error", e instanceof Error ? e.stack : e);
  process.exitCode = 1;
}
