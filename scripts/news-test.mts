import { gzipSync } from "node:zlib";
import { adminClient } from "../collector/store"; import { updateWeekly, readWeeks } from "../collector/weekly"; import { aiReport } from "../collector/ai/providers";
const log = console.log; const out: string[] = []; console.log = (...a) => { out.push(a.join(" ")); log(...a); };
const db = adminClient(); let weeks: any = [];
try { for (let i = 0; i < 2; i++) console.log("결과 " + (await updateWeekly(db))); weeks = await readWeeks(db); console.log(aiReport()); } catch (e: any) { console.log("오류 " + String(e?.stack ?? e).slice(0, 900)); }
const esc = (x: string) => x.replace(/%/g, "%25").replace(/\n/g, "%0A");
log(`::notice title=기록::${esc(out.join("\n").slice(0, 3000))}`);
const z = gzipSync(JSON.stringify(weeks)).toString("base64");
(z.match(/.{1,3800}/g) ?? []).slice(0, 8).forEach((x, i) => log(`::notice title=Z${i}::${x}`));
