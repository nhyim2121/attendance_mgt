/** 01 총무관리 › 일반행정 › 손님맞이 (2026-12-15 시안 2차 적용): 자리표(200×80mm, 1인당 한글·영문 2장)·환영 화면(A3 가로, 영상처럼 반복).
 *  입력은 한 건만 settings 'ga_guest'에 저장 → 회의실 PC에서 열어도 같은 내용.
 *  2026-12-15 자리표 입력 시안 A 적용: 기업 로고(붙여넣기) → 색 자동, 우리 참석자는 직원 명부에서 체크(emp = 직원 이름) → 영문 자동. */
export interface GuestPerson { ko: string; en: string; tko: string; ten: string; emp?: string }
export interface GuestCo { ko: string; en: string; ppl: GuestPerson[]; logo?: string; c?: string; sw?: string[] }
export interface GuestForm {
  d: string; t: string; place: string; placeEn: string; msg: string; msgEn: string;
  th: "t1" | "t2" | "t3"; ps: "s1" | "s2"; cos: GuestCo[]; ours: GuestPerson[];
}
/** 직원 명부 한 사람 (우리 참석자 고르기용) */
export interface GuestEmp { name: string; dept: string; rank: string; pos: string }
/** 직원마다 한 번 고친 영문·직함 (settings 'ga_guest_en', 이름 → 값) */
export type GuestEnMap = Record<string, { tko: string; en: string; ten: string }>;
export const GUEST_KEY = "ga_guest";
export const GUEST_EN_KEY = "ga_guest_en";
export const blankPerson = (): GuestPerson => ({ ko: "", en: "", tko: "", ten: "" });
export const blankCo = (): GuestCo => ({ ko: "", en: "", ppl: [blankPerson()], logo: "", c: "", sw: [] });
export const defaultGuest = (today: string): GuestForm => ({
  d: today, t: "14:00", place: "본사 대회의실", placeEn: "Main Conference Room",
  msg: "방문을 진심으로 환영합니다", msgEn: "We warmly welcome you", th: "t1", ps: "s1",
  cos: [blankCo()], ours: [],
});
const s = (v: unknown, n = 200) => String(v ?? "").slice(0, n);
const hex = (v: unknown) => (/^#[0-9a-f]{6}$/i.test(String(v ?? "")) ? String(v) : "");
const person = (p: Partial<GuestPerson>): GuestPerson => ({ ko: s(p?.ko, 60), en: s(p?.en, 80), tko: s(p?.tko, 60), ten: s(p?.ten, 80), ...(p?.emp ? { emp: s(p.emp, 60) } : {}) });
/** 저장 전에 모양을 맞춘다 (기업 20곳·한 기업 40명까지, 로고는 작은 그림 data URL만) */
export function cleanGuest(v: Partial<GuestForm>, today: string): GuestForm {
  const d = defaultGuest(today);
  return {
    d: /^\d{4}-\d{2}-\d{2}$/.test(v.d ?? "") ? v.d! : d.d, t: /^\d{2}:\d{2}$/.test(v.t ?? "") ? v.t! : "",
    place: s(v.place, 80), placeEn: s(v.placeEn, 80), msg: s(v.msg, 80), msgEn: s(v.msgEn, 80),
    th: v.th === "t2" || v.th === "t3" ? v.th : "t1", ps: v.ps === "s2" ? "s2" : "s1",
    cos: (Array.isArray(v.cos) ? v.cos : d.cos).slice(0, 20).map((c) => ({
      ko: s(c?.ko, 80), en: s(c?.en, 100), ppl: (Array.isArray(c?.ppl) ? c.ppl : []).slice(0, 40).map(person),
      logo: typeof c?.logo === "string" && /^data:image\/(png|jpeg|webp);base64,/.test(c.logo) && c.logo.length < 400_000 ? c.logo : "",
      c: hex(c?.c), sw: (Array.isArray(c?.sw) ? c.sw : []).map(hex).filter(Boolean).slice(0, 5),
    })),
    ours: (Array.isArray(v.ours) ? v.ours : d.ours).slice(0, 60).map(person),
  };
}
export function cleanEnMap(v: unknown): GuestEnMap {
  const out: GuestEnMap = {};
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v as Record<string, Partial<GuestEnMap[string]>>).slice(0, 500)) out[s(k, 60)] = { tko: s(x?.tko, 60), en: s(x?.en, 80), ten: s(x?.ten, 80) };
  return out;
}
