/** 사업계획서 자동 저장: 고친 칸만 받아 합친다 (관리자만). 창을 닫을 때도 보낼 수 있게 서버 동작이 아니라 주소로 받는다 */
import { currentUser } from "@/lib/auth";
import { getSetting, setSetting } from "@/lib/store";
import { mergePlan, PLAN_KEY } from "@/lib/경영기획/plan";

// 저장이 겹쳐도 앞의 것을 지우지 않게 차례로 처리한다
let queue: Promise<unknown> = Promise.resolve();

export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  if (u.role !== "관리자") return Response.json({ error: "관리자만 저장할 수 있습니다." }, { status: 403 });
  if (!req.headers.get("content-type")?.startsWith("application/json")) return Response.json({ error: "잘못된 요청입니다." }, { status: 415 });
  let patch: unknown;
  try { patch = await req.json(); } catch { return Response.json({ error: "잘못된 요청입니다." }, { status: 400 }); }
  try { mergePlan({}, patch); } catch (e) { return Response.json({ error: e instanceof Error ? e.message : "잘못된 요청입니다." }, { status: 400 }); }
  const job = queue.then(async () => setSetting(PLAN_KEY, mergePlan(await getSetting<unknown>(PLAN_KEY, {}), patch)));
  queue = job.catch(() => {});
  try { await job; return Response.json({ ok: true }); } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "저장하지 못했습니다." }, { status: 500 });
  }
}
