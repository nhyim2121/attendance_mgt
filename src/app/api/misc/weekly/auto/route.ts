/** 주간업무일지 자동 저장 (사이트 감시기 자동실행/run-server.mjs가 매일 18시에 부른다).
 *  로그인 대신 머리글 x-cron-key = .env.local BID_CRON_KEY (입찰 자동 불러오기와 같은 열쇠)로 확인한다. ?dry=1이면 저장하지 않는다. */
import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { autoSaveWeek } from "@/lib/기타/autoWeek";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function POST(req: NextRequest) {
  const want = process.env.BID_CRON_KEY ?? "";
  if (!want || !same(req.headers.get("x-cron-key") ?? "", want)) return new Response("권한이 없습니다.", { status: 403 });
  try {
    const message = await autoSaveWeek(req.nextUrl.searchParams.get("dry") === "1");
    revalidatePath("/", "layout");
    return Response.json({ ok: true, message });
  } catch (e) {
    return Response.json({ ok: false, message: e instanceof Error ? e.message : "알 수 없는 오류" }, { status: 500 });
  }
}
