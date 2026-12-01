/** 화면의 인쇄용 장(.edit-print)을 서버의 크롬으로 PDF로 만든다 (2026-12-01). 서버 전용.
 *  브라우저 인쇄 창은 한 번에 세로·가로를 섞으면 찌그러지는 PC가 있어서, 장마다 용지 방향이 다른 PDF를 직접 만든다.
 *  크롬은 한 번만 쓸 수 있는 주소(/api/print/page?t=…, 1분)로 그 장들을 연다. */
import "server-only";
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const g = globalThis as unknown as { __printJobs?: Map<string, string> };
const jobs = (g.__printJobs ??= new Map());
const BROWSERS = [
  process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
].filter((x): x is string => !!x);

export const HTML_BAD = /<\s*(script|iframe|object|embed|meta|base|link|form|style)\b/i;
const ORIGIN = `http://127.0.0.1:${process.env.PORT || 8501}`;
/** 지금 서버의 스타일 파일. 화면이 보낸 이름은 쓰지 않는다: 서버를 다시 켜기 전에 열어 둔 화면이면 없어진 파일이라 모양이 빠진다 (2026-12-01) */
async function liveCss(): Promise<string[]> {
  const page = await (await fetch(`${ORIGIN}/login`, { cache: "no-store" })).text();
  const css = [...new Set([...page.matchAll(/href="(\/_next\/static\/[\w./~-]+\.css)/g)].map((m) => m[1]))];
  const all = await Promise.all(css.map(async (h) => { const r = await fetch(ORIGIN + h); if (!r.ok) throw new Error(`스타일 파일 없음: ${h}`); return r.text(); }));
  if (!all.join("").includes(".cal-page")) throw new Error("근무 확인부 스타일을 찾지 못했습니다.");
  return css;
}
export const takeJob = (t: string) => { const h = jobs.get(t); jobs.delete(t); return h; };

/** 한 달 전체(A4 세로)는 장마다 종이를 꽉 채우는 배율을 찾고, 달력(A4 가로)은 종이 크기로 편다. 숫자는 PrintFit과 같다 */
const FIT = `const MM=96/25.4,W=200*MM,H=287*MM*.98;
function fit(){for(const p of document.querySelectorAll(".edit-print:not(.cal-page)")){let z=1;p.style.setProperty("--lz","1");
for(let i=0;i<6;i++){p.style.setProperty("--lw",W/z+"px");const h=p.offsetHeight;if(!h)break;const n=Math.max(.35,Math.min(1.6,H/h));if(Math.abs(n-z)<.004){z=Math.min(n,z);break}z=n}
p.style.setProperty("--lw",(Math.floor(W/z)-1)+"px");p.style.setProperty("--lz",String(z))}}
const r=document.documentElement.style;r.setProperty("--pg-w",(Math.floor(287*MM)-1)+"px");r.setProperty("--pg-h",Math.floor(200*MM*.97)+"px");
fit();document.fonts.ready.then(fit);addEventListener("beforeprint",fit);`;

export function printPage(html: string, css: string[]) {
  const nonce = randomBytes(12).toString("hex");
  const body = `<!doctype html><html lang="ko" class="measuring" data-pdf><head><meta charset="utf-8"><title>근무 확인부</title>${css.map((h) => `<link rel="stylesheet" href="${h}">`).join("")}</head>`
    + `<body><div class="shell top d2 f u"><main class="main">${html}</main></div><script nonce="${nonce}">${FIT}</script></body></html>`;
  return { body, csp: `default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; script-src 'nonce-${nonce}'; form-action 'none'; base-uri 'none'` };
}

export async function makePdf(html: string): Promise<Buffer> {
  const exe = BROWSERS.find((x) => existsSync(/*turbopackIgnore: true*/ x));
  if (!exe) throw new Error("서버 PC에 크롬이나 엣지가 없어 PDF를 만들지 못했습니다.");
  const css = await liveCss();
  const t = randomBytes(24).toString("hex");
  jobs.set(t, JSON.stringify({ html, css }));
  const dir = await mkdtemp(path.join(/*turbopackIgnore: true*/ tmpdir(), "person-pdf-"));
  const out = path.join(/*turbopackIgnore: true*/ dir, "out.pdf");
  try {
    await new Promise<void>((ok, no) => execFile(/*turbopackIgnore: true*/ exe, [
      "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-extensions", `--user-data-dir=${path.join(/*turbopackIgnore: true*/ dir, "p")}`,
      "--window-size=1600,1200", "--virtual-time-budget=10000", "--no-pdf-header-footer", `--print-to-pdf=${out}`, `${ORIGIN}/api/print/page?t=${t}`,
    ], { timeout: 90_000, windowsHide: true }, (e) => (e ? no(e) : ok())));
    return await readFile(/*turbopackIgnore: true*/ out);
  } finally {
    jobs.delete(t);
    await rm(/*turbopackIgnore: true*/ dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
}
