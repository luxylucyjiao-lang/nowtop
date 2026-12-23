// 시험용: 데이터베이스 사본에서 제목 확인을 돌려 본다. saveDatabase 를 부르지 않으므로 원본은 바뀌지 않는다
import { checkLabels } from "../collector/ai/label";
import { promoteLiteTopics } from "../collector/ai/promote";
import { fillTaglines } from "../collector/ai/tagline";
import { sql } from "../collector/dbfile";
import { computeGlobalRanking } from "../collector/ranking";
import { adminClient } from "../collector/store";
const say = (t: string, m: unknown) => console.log(`::notice title=${t}::${String(m).replace(/\n/g, " / ").slice(0, 3500)}`);
try {
  const db = adminClient();
  const before = sql("select count(*) from topics");
  const t = Date.now();
  const one = await checkLabels(db);
  say("1 first", `${JSON.stringify({ ...one, plain: one.plain.length })} ${Math.round((Date.now() - t) / 1000)}s topics ${before} -> ${sql("select count(*) from topics")}`);
  const two = await checkLabels(db);
  say("2 again", JSON.stringify({ ...two, plain: two.plain.length }));
  say("3 plain", sql(`select text, ai_status, topic_id is null from keywords where id in (${[0, ...one.plain.map((p) => p.id)].join(",")})`));
  const mine = "select distinct topic_id from topic_localizations where model='label-check'";
  say("4 state", sql(`select l.locale, l.summary is null, coalesce(l.tagline,'NULL')='NULL', count(*) from topic_localizations l where model='label-check' group by 1,2,3 order by 1,2,3`));
  // 합치기: 고친 이슈 하나를 다른 이슈와 합쳐도 다시 묻지 않아야 한다
  const [a, b] = sql("select topic_id from keywords where label_checked=topic_id group by topic_id order by topic_id desc limit 2").split("\n");
  sql(`select merge_topics('[{"keep":${a},"merge":[${b}]}]')`);
  const three = await checkLabels(db);
  say("5 after merge", `${JSON.stringify({ ...three, plain: three.plain.length })} unmarked ${sql(`select count(*) from keywords where topic_id=${a} and label_checked is distinct from topic_id`)}`);
  await computeGlobalRanking(db);
  const names = sql(`select id||':'||name from topics where id in (${mine}) order by id`);
  const p = await promoteLiteTopics(db);
  const g = await fillTaglines(db);
  say("6 later steps", `promoted ${p.done}/${p.promoted} taglines ${g.done}, names same ${names === sql(`select id||':'||name from topics where id in (${mine}) order by id`)}`);
  say("7 fixed", sql(`select k.text||' > '||t.name||' ['||coalesce(l.tagline,'NULL')||'] '||coalesce(left(l.summary,60),'-') from keywords k join topics t on t.id=k.topic_id join topic_localizations l on l.topic_id=t.id and l.locale='en' where l.model='label-check' order by t.id`));
  say("8 moved after promote", sql("select text||' > '||(select name from topics where id=label_checked)||' > '||(select name from topics where id=topic_id) from keywords where label_checked<>topic_id") || "none");
} catch (e) {
  say("error", e instanceof Error ? e.stack : e);
  process.exitCode = 1;
}
