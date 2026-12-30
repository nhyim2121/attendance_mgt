/** 사업계획서 화면(iframe)의 HTML·스크립트. 회사 내용이 들어 있어 public에 두지 않고 관리자에게만 준다 */
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { currentUser } from "@/lib/auth";
import { getSetting } from "@/lib/store";
import { cleanPlan, PLAN_FILES, PLAN_KEY, planHtml } from "@/lib/경영기획/plan";

const DIR = path.join(process.cwd(), "src", "lib", "경영기획", "plan-app");

export async function GET(_req: Request, { params }: { params: Promise<{ file?: string[] }> }) {
  const u = await currentUser();
  if (!u) return new Response("로그인이 필요합니다.", { status: 401 });
  if (u.role !== "관리자") return new Response("관리자만 볼 수 있습니다.", { status: 403 });
  const { file } = await params;
  if (!file?.length) {
    const [html, saved, times] = await Promise.all([
      readFile(path.join(DIR, "index.html"), "utf8"),
      getSetting<unknown>(PLAN_KEY, {}),
      Promise.all(PLAN_FILES.map(async (f) => (await stat(path.join(DIR, f))).mtimeMs)),
    ]);
    return new Response(planHtml(html, cleanPlan(saved), Math.round(Math.max(...times)).toString(36)), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Frame-Options": "SAMEORIGIN" },
    });
  }
  const name = PLAN_FILES.find((f) => file.length === 1 && f === file[0]);
  if (!name) return new Response("없는 파일입니다.", { status: 404 });
  return new Response(await readFile(path.join(DIR, name), "utf8"), {
    headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
