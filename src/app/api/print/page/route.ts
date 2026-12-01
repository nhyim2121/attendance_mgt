/** 서버의 크롬이 PDF를 만들 때 한 번 여는 장. 주소의 t(무작위 48자)를 아는 요청에 한 번만 준다 (lib/인사노무/printPdf). */
import { printPage, takeJob } from "@/lib/인사노무/printPdf";

export async function GET(req: Request) {
  const job = takeJob(new URL(req.url).searchParams.get("t") ?? "");
  if (!job) return new Response("", { status: 404 });
  const { html, css } = JSON.parse(job) as { html: string; css: string[] };
  const { body, csp } = printPage(html, css);
  return new Response(body, { headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": csp, "cache-control": "no-store" } });
}
