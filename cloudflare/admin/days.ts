import type { DayStats, Store } from "./stats";

// 끝난 날의 방문 합계를 보관하는 곳 (Durable Object, 밖에서는 열 수 없다)
type Sql = { exec(q: string, ...v: unknown[]): { toArray(): Record<string, unknown>[] } };
export class Days {
  private sql: Sql;
  constructor(state: { storage: { sql: Sql } }) {
    this.sql = state.storage.sql;
    this.sql.exec("create table if not exists days (day text primary key, data text not null)");
  }
  async fetch(req: Request): Promise<Response> {
    if (req.method === "POST") {
      // 한 번 저장한 날은 바꾸지 않는다
      for (const [day, data] of Object.entries((await req.json()) as Record<string, DayStats>)) this.sql.exec("insert or ignore into days (day, data) values (?, ?)", day, JSON.stringify(data));
      return new Response("ok");
    }
    return Response.json(Object.fromEntries(this.sql.exec("select day, data from days order by day").toArray().map((r) => [r.day, JSON.parse(String(r.data))])));
  }
}

export type DaysBinding = { idFromName(n: string): unknown; get(id: unknown): { fetch(url: string, init?: RequestInit): Promise<Response> } };
export function storeOf(ns: DaysBinding): Store {
  const box = ns.get(ns.idFromName("nowtop"));
  const ok = async (r: Response) => {
    if (!r.ok) throw new Error(`저장소 HTTP ${r.status}`);
    return r;
  };
  return {
    all: async () => (await ok(await box.fetch("https://days/"))).json() as Promise<Record<string, DayStats>>,
    put: async (days) => void (await ok(await box.fetch("https://days/", { method: "POST", body: JSON.stringify(days) }))),
  };
}
