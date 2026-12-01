/** 직원별 근태 인쇄용 장 → PDF (달력 가로, 한 달 전체 세로). 관리자만. */
import { currentUser } from "@/lib/auth";
import { CSS_OK, HTML_BAD, makePdf } from "@/lib/인사노무/printPdf";

export async function POST(req: Request) {
  const u = await currentUser();
  if (u?.role !== "관리자") return new Response("관리자만 쓸 수 있습니다.", { status: u ? 403 : 401 });
  const b = (await req.json().catch(() => null)) as { html?: unknown; css?: unknown } | null;
  const html = typeof b?.html === "string" ? b.html : "";
  const css = (Array.isArray(b?.css) ? b.css : []).filter((x): x is string => typeof x === "string" && CSS_OK.test(x));
  if (!html || html.length > 20_000_000 || HTML_BAD.test(html) || !css.length) return new Response("인쇄할 내용을 확인해 주세요.", { status: 400 });
  try {
    const pdf = await makePdf(html, css);
    return new Response(new Uint8Array(pdf), { headers: { "content-type": "application/pdf", "cache-control": "no-store" } });
  } catch (e) {
    console.error("[print]", e);
    return new Response("PDF를 만들지 못했습니다.", { status: 500 });
  }
}
