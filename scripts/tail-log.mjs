// 시험 실행이 실패했을 때 기록의 끝부분을 실행 화면 요약에 남긴다 (db-test.yml)
import { readFileSync } from "node:fs";
const tail = readFileSync("log.txt", "utf8").slice(-1800).replace(/%/g, "%25").replace(/\r?\n/g, "%0A");
console.log(`::error title=끝부분::${tail}`);
