// Cloudflare Worker: 매시간 GitHub Actions 수집(collect.yml)을 "지금 실행" 요청한다.
// GitHub 예약 실행은 붐비면 자주 빠지고, 공개 저장소는 60일간 커밋이 없으면 예약 실행이 꺼진다.
// 이 Worker는 무료 Cron Trigger로 정확히 매시간 돌고, 수동 실행(workflow_dispatch)은 60일 규칙과 무관하다.
//
// 설정 (Cloudflare 대시보드 → Workers):
//   1) 이 코드를 Worker에 붙여 넣고 배포
//   2) Settings → Variables and Secrets → Secret "GITHUB_TOKEN" (GitHub fine-grained 토큰,
//      저장소 nowtop 하나만, 권한 Actions: Read and write)
//   3) Settings → Triggers → Cron Triggers → "17 * * * *"
// 토큰은 코드에 넣지 않는다.

const REPO = "luxylucyjiao-lang/nowtop";
const WORKFLOW = "collect.yml";

async function dispatch(env) {
  const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "nowtop-collect-trigger",
    },
    body: JSON.stringify({ ref: "main" }),
  });
  // 성공하면 204 (내용 없음)
  if (res.status !== 204) throw new Error(`GitHub 실행 요청 실패: ${res.status} ${await res.text()}`);
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(dispatch(env));
  },
  // 주소로 열어 보면 상태만 알려 준다 (실행은 하지 않음)
  async fetch() {
    return new Response("nowtop collect trigger: runs every hour at :17 via Cron Trigger", { status: 200 });
  },
};
