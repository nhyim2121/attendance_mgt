/** 01 총무관리 › 일반행정 › 사내 행사 (2026-12-17): 송년회 초대장 + 참석 집계.
 *  초대장·답하기는 사이트 밖(내 구글 계정의 앱스 스크립트 웹 앱 + 구글 시트)에 두고 — 직원은 로그인 없이 회사 밖에서도 연다 —
 *  사이트는 그 웹 앱을 ?mode=data&key=… 로 불러 표로 집계만 한다. 설정은 settings 'ga_event'. */
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { getSetting, setSetting } from "@/lib/store";
import { fillMobile, INVITE_KEY, normInvite, type InviteData } from "./invite";
import { normPrep, PREP_KEY, type Prep } from "./partyPrep";

export const EVENT_KEY = "ga_event";
export interface EventCfg { url: string; key: string; deadline: string } // deadline 'YYYY-MM-DDTHH:mm' (한국 시각)
export interface EventRow { t: string; g: string; d: string; n: string; a: string; c: [string, string][]; m: string; x?: string } // x: 직접 고친 줄의 원래 답 (시트 답 또는 '답 없음')
export interface EventData { ok: boolean; error?: string; rows: EventRow[]; at: string }

const DEFAULT_DEADLINE = "2026-12-18T17:30";
const DEPTS = ["관리팀", "영업팀", "생산팀", "품질팀", "연구소"];

export async function loadEventCfg(): Promise<EventCfg> {
  const s = await getSetting<Partial<EventCfg> | null>(EVENT_KEY, null);
  if (s?.key) return { url: s.url ?? "", key: s.key, deadline: s.deadline || DEFAULT_DEADLINE };
  const cfg = { url: "", key: randomBytes(18).toString("base64url"), deadline: DEFAULT_DEADLINE };
  await setSetting(EVENT_KEY, cfg); // 열쇠는 처음 열 때 한 번 만들고 계속 같은 값
  return cfg;
}
export const saveEventCfg = (c: EventCfg) => setSetting(EVENT_KEY, c);

/** 관리자가 사이트에서 직접 고친 참석/불참 (2026-12-21). 시트 답 위에 덮어쓴다 — 시트는 그대로, 지우면 시트 답으로 돌아감.
 *  열쇠는 띄어쓰기 뺀 이름. 답 안 한 직원도 고치면 줄이 생긴다(g·d는 그때 쓰려고 함께 저장). */
export const EVENT_FIX_KEY = "ga_event_fix";
export interface EventFix { a: "참석" | "불참"; n: string; g: string; d: string; at: string; f?: number } // f: 고친 가족 수 (없으면 시트 그대로)
export type EventFixes = Record<string, EventFix>;
export const loadEventFixes = () => getSetting<EventFixes>(EVENT_FIX_KEY, {});
export const saveEventFixes = (f: EventFixes) => setSetting(EVENT_FIX_KEY, f);

/** '김영희(배우자), 홍하늘(자녀)' → [[김영희, 배우자], ...] */
function parseComps(s: string): [string, string][] {
  return s.split(/,\s*/).map((x) => x.trim()).filter(Boolean).map((x) => {
    const m = x.match(/^(.*)\(([^()]*)\)$/);
    return m ? [m[1].trim(), m[2].trim()] : [x, ""];
  });
}

export async function fetchEvent(cfg: EventCfg): Promise<EventData> {
  const at = new Date().toISOString();
  if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(cfg.url)) return { ok: false, rows: [], at, error: cfg.url ? "웹 앱 주소가 script.google.com 이 아닙니다" : "" };
  try {
    const u = new URL(cfg.url);
    u.searchParams.set("mode", "data");
    u.searchParams.set("key", cfg.key);
    const res = await fetch(u, { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(20_000) });
    const text = await res.text();
    let j: { ok?: boolean; error?: string; rows?: { t: string; g: string; d: string; n: string; a: string; c: string; m: string }[] };
    try { j = JSON.parse(text); } catch { return { ok: false, rows: [], at, error: `구글에서 표가 아닌 답이 왔습니다 (배포 '액세스: 모든 사용자'인지 확인) · HTTP ${res.status}` }; }
    if (!j.ok) return { ok: false, rows: [], at, error: j.error || "불러오지 못했습니다" };
    const rows = (j.rows ?? []).map((r) => ({ t: String(r.t), g: String(r.g), d: String(r.d), n: String(r.n), a: r.a === "불참" ? "불참" : "참석", c: r.a === "불참" ? [] : parseComps(String(r.c ?? "")), m: String(r.m ?? "") }));
    return { ok: true, rows, at };
  } catch (e) {
    return { ok: false, rows: [], at, error: `구글에 닿지 못했습니다: ${(e as Error).message}` };
  }
}

/** 초대장 내용: 문구(ga_event_invite) + 준비 보드의 일시·장소·식순 */
export async function loadInvite(): Promise<InviteData> {
  const [t, p] = await Promise.all([getSetting<unknown>(INVITE_KEY, null), getSetting<Partial<Prep> | null>(PREP_KEY, null)]);
  const { event: e, prog } = normPrep(p);
  return { text: normInvite(t), date: e.date, time: e.time, place: e.place, prog: prog.map((x) => ({ start: x.start, title: x.title })) };
}
export const inviteTemplate = () => readFile(path.join(process.cwd(), "src", "lib", "총무", "party-script", "Index.html"), "utf8");

/** 앱스 스크립트 파일 2개 — 열쇠·마감·부서·로고를 채운 그대로 복사해 붙여 넣게 */
export async function eventScripts(cfg: EventCfg): Promise<{ code: string; html: string }> {
  const dir = path.join(process.cwd(), "src", "lib", "총무", "party-script");
  const woff = async (f: string) => `url("data:font/woff2;base64,${(await readFile(path.join(dir, f))).toString("base64")}") format("woff2")`;
  const png = async (f: string) => `data:image/png;base64,${(await readFile(path.join(process.cwd(), "public", f))).toString("base64")}`;
  const [code, html, invite, head, r400, r700, light, deep] = await Promise.all([
    readFile(path.join(dir, "Code.gs"), "utf8"), inviteTemplate(), loadInvite(),
    woff("Jalnan.woff2"), woff("Paperlogy-400.woff2"), woff("Paperlogy-700.woff2"), // 한글 2,350자만 담은 작은 글꼴
    png("logo-gold.png"), png("logo-gold-deep.png"),
  ]);
  const fonts = `@font-face{font-family:"InvHead";src:${head}}@font-face{font-family:"InvBody";src:${r400};font-weight:400}@font-face{font-family:"InvBody";src:${r700};font-weight:700}`;
  const fill = (s: string) => s.replaceAll("__KEY__", cfg.key).replaceAll("__DEADLINE__", cfg.deadline);
  return {
    code: fill(code),
    html: fillMobile(fill(html), invite, fonts, { light, deep })
      .replace("__DEPTS__", DEPTS.map((d) => `<option>${d}</option>`).join("")),
  };
}
