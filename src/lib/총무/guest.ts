/** 01 총무관리 › 일반행정 › 손님맞이 (2026-12-15 시안 2차 적용): 자리표(200×80mm, 1인당 한글·영문 2장)·환영 화면(A3 가로, 영상처럼 반복).
 *  입력은 한 건만 settings 'ga_guest'에 저장 → 회의실 PC에서 열어도 같은 내용. */
export interface GuestPerson { ko: string; en: string; tko: string; ten: string }
export interface GuestCo { ko: string; en: string; ppl: GuestPerson[] }
export interface GuestForm {
  d: string; t: string; place: string; placeEn: string; msg: string; msgEn: string;
  th: "t1" | "t2" | "t3"; ps: "s1" | "s2"; cos: GuestCo[]; ours: GuestPerson[];
  /** 환영 화면 크기: A3 가로 · 16:9(TV) · 이 모니터에 맞춤 (2026-12-15) */
  ratio: "a3" | "wide" | "screen";
}
export const GUEST_KEY = "ga_guest";
export const blankPerson = (): GuestPerson => ({ ko: "", en: "", tko: "", ten: "" });
export const defaultGuest = (today: string): GuestForm => ({
  d: today, t: "14:00", place: "본사 대회의실", placeEn: "Main Conference Room",
  msg: "방문을 진심으로 환영합니다", msgEn: "We warmly welcome you", th: "t1", ps: "s1", ratio: "a3",
  cos: [{ ko: "", en: "", ppl: [blankPerson()] }], ours: [blankPerson()],
});
const s = (v: unknown, n = 200) => String(v ?? "").slice(0, n);
const person = (p: Partial<GuestPerson>): GuestPerson => ({ ko: s(p?.ko, 60), en: s(p?.en, 80), tko: s(p?.tko, 60), ten: s(p?.ten, 80) });
/** 저장 전에 모양을 맞춘다 (기업 20곳·한 기업 40명까지) */
export function cleanGuest(v: Partial<GuestForm>, today: string): GuestForm {
  const d = defaultGuest(today);
  return {
    d: /^\d{4}-\d{2}-\d{2}$/.test(v.d ?? "") ? v.d! : d.d, t: /^\d{2}:\d{2}$/.test(v.t ?? "") ? v.t! : "",
    place: s(v.place, 80), placeEn: s(v.placeEn, 80), msg: s(v.msg, 80), msgEn: s(v.msgEn, 80),
    th: v.th === "t2" || v.th === "t3" ? v.th : "t1", ps: v.ps === "s2" ? "s2" : "s1", ratio: v.ratio === "wide" || v.ratio === "screen" ? v.ratio : "a3",
    cos: (Array.isArray(v.cos) ? v.cos : d.cos).slice(0, 20).map((c) => ({ ko: s(c?.ko, 80), en: s(c?.en, 100), ppl: (Array.isArray(c?.ppl) ? c.ppl : []).slice(0, 40).map(person) })),
    ours: (Array.isArray(v.ours) ? v.ours : d.ours).slice(0, 40).map(person),
  };
}
