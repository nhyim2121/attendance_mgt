/** 잔업시간 및 수당 계산 (2026-12-02, '잔업시간계산(명로완)' 엑셀과 그 안의 법정 기준표를 따름). 서버·브라우저 어디서나.
 *
 * 근무 확인부에서 인정한 조출·연장·휴일근무 시각을 시간대별로 나누고, 직원마다 다른 시급에 배율을 곱한다.
 *   (2026-12-02 사용자 확정)
 *   평일·토요일  연장(18:00~22:00) 150%, 연장 야간(22:00~익일 06:00) 200%, 평일 조출 150%, 토요일 기본(08:30~17:30, 점심 뺌) 150%
 *   일요일·공휴일 휴일 기본 150%, 휴일 야간(18:00~22:00) 200%, 휴일 심야(22:00~익일 06:00) 250%
 * 연장은 18:00부터 인정 (17:30~18:00은 세지 않음). 금액 = 시간 × 시급 × 배율.
 */
import type { WorkRule } from "../config";
import type { EditRow } from "./payView";

export type DayKind = "평일" | "토요일" | "휴일";
export const BUCKETS = [
  ["wEarly", "조출 (평일)", 1.5], ["wOt", "연장 (평일 18~22시)", 1.5], ["wNight", "연장 야간 (평일 22~06시)", 2],
  ["sBase", "토요일 기본 (08:30~17:30)", 1.5], ["sOt", "연장 (토요일 18~22시)", 1.5], ["sNight", "연장 야간 (토요일 22~06시)", 2],
  ["hBase", "휴일 기본 (08:30~17:30)", 1.5], ["hOt", "휴일 야간 (18~22시)", 2], ["hNight", "휴일 심야 (22~06시)", 2.5],
] as const;
export type Bucket = (typeof BUCKETS)[number][0];
export type Hours = Record<Bucket, number>;
const zero = (): Hours => Object.fromEntries(BUCKETS.map(([k]) => [k, 0])) as Hours;

const OT_FROM = 18 * 60, NIGHT_FROM = 22 * 60, NIGHT_TO = 6 * 60, LUNCH: [number, number] = [12 * 60, 13 * 60];
const isNight = (m: number) => { const x = ((m % 1440) + 1440) % 1440; return x < NIGHT_TO || x >= NIGHT_FROM; };

/** 시각 구간(분, 자정 넘으면 1440 이상)을 칸별 시간으로 나눈다. 겹치는 구간은 한 번만 센다 */
export function classify(spans: [number, number][], kind: DayKind, er: Pick<WorkRule, "start" | "end">): Hours {
  const out = zero(), seen = new Set<number>();
  for (const [a, b] of spans) for (let m = Math.max(0, a); m < b; m++) {
    if (seen.has(m)) continue;
    seen.add(m);
    let k: Bucket | null;
    if (kind === "평일") k = isNight(m) ? "wNight" : m < er.start ? "wEarly" : m >= OT_FROM ? "wOt" : null;
    else {
      const p = kind === "토요일" ? "s" : "h";
      if (isNight(m)) k = `${p}Night` as Bucket;
      else if (m >= OT_FROM || m >= 1440) k = `${p}Ot` as Bucket;
      else if ((m >= LUNCH[0] && m < LUNCH[1]) || (m >= er.end && m < OT_FROM)) k = null; // 점심, 퇴근 기준~18시
      else k = `${p}Base` as Bucket;
    }
    if (k) out[k] += 1 / 60;
  }
  for (const [k] of BUCKETS) out[k] = Math.round(out[k] * 10000) / 10000;
  return out;
}

const at = (label: string, pre: RegExp) => { const m = pre.test(label) ? /(\d{1,2}):(\d{2})/.exec(label) : null; return m ? +m[1] * 60 + +m[2] : null; };
const clock = (t: string) => { const m = /^(\d{1,2}):(\d{2})/.exec(t.trim()); return m ? +m[1] * 60 + +m[2] : null; };

/** 휴일근무 시각 구간: 근무형태 시각(휴일(08:30)~휴일(17:30)), 없으면 출퇴근 기록을 30분 단위로 */
export function holidaySpan(inType: string, outType: string, clockIn: string, clockOut: string, er: Pick<WorkRule, "end" | "roundMin">): [number, number] | null {
  const r = er.roundMin || 30;
  let a = at(inType, /^(휴일|특근)/), b = at(outType, /^(휴일|특근)/) ?? (/^연장/.test(outType) ? er.end : null);
  if (a === null) { const c = clock(clockIn); a = c === null ? null : Math.ceil(c / r) * r; }
  if (b === null) { const c = clock(clockOut); b = c === null ? null : Math.floor(c / r) * r; }
  if (a === null || b === null) return null;
  if (b <= a) b += 1440;
  return [a, b];
}

/** 토요일 연장 구간: 출근 근무형태(휴일·특근·조출) 시각 ~ 퇴근 근무형태(휴일·특근·연장) 시각, 없으면 출퇴근 기록을 30분 단위로 */
export function satSpan(inType: string, outType: string, clockIn: string, clockOut: string, er: Pick<WorkRule, "roundMin">): [number, number] | null {
  const r = er.roundMin || 30;
  let a = at(inType, /^(휴일|특근|조출)/), b = at(outType, /^(휴일|특근|연장)/);
  if (a === null) { const c = clock(clockIn); a = c === null ? null : Math.ceil(c / r) * r; }
  if (b === null) { const c = clock(clockOut); b = c === null ? null : Math.floor(c / r) * r; }
  if (a === null || b === null) return null;
  if (b <= a) b += 1440;
  return [a, b];
}

/** 하루의 인정 구간 (확인부에서 '인정'한 근무만) */
export function daySpans(r: Pick<EditRow, "in_type" | "out_type" | "inAuto" | "outAuto" | "clock_in" | "clock_out" | "pay">, er: Pick<WorkRule, "start" | "end" | "roundMin">, kind: DayKind = "평일"): [number, number][] {
  const inT = r.in_type || r.inAuto, outT = r.out_type || r.outAuto, on = (k: string) => r.pay.items.some((x) => x.kind === k && x.state === "Y");
  const spans: [number, number][] = [];
  // 토요일 연장 (2026-12-02): 하루 근무 전체가 연장
  if (kind === "토요일" && on("연장근무")) { const s = satSpan(inT, outT, r.clock_in, r.clock_out, er); if (s) spans.push(s); }
  if (on("조기출근")) { const t = at(inT, /^조출/); if (t !== null && t < er.start) spans.push([t, er.start]); }
  if (on("연장근무") && kind !== "토요일") {
    const t = at(outT, /^연장/), c = clock(r.clock_out), rr = er.roundMin || 30;
    const e = t !== null ? (t <= er.end ? t + 1440 : t) : c === null ? null : OT_FROM + Math.floor(Math.max(0, (c <= er.end ? c + 1440 : c) - OT_FROM) / rr) * rr;
    if (e !== null && e > OT_FROM) spans.push([OT_FROM, e]);
  }
  if (on("휴일근무")) { const s = holidaySpan(inT, outT, r.clock_in, r.clock_out, er); if (s) spans.push(s); }
  return spans;
}

export interface PayDay { day: string; wd: string; kind: DayKind; inT: string; outT: string; spans: [number, number][]; hours: Hours; money: Record<Bucket, number>; amount: number }
export interface PayCalc { wage: number; days: PayDay[]; hours: Hours; amounts: Record<Bucket, number>; total: number;
  /** 근무 확인부와 같은 네 갈래 시간 */ sum: { 조출: number; 연장: number; 휴일: number; 심야: number } }

/** 한 달 계산. holidays = 관공서 공휴일(회사 휴일) 날짜. 토요일은 공휴일이 아니면 '토요일'(무급휴일) */
/** 원 단위 나누기: 각 값을 내림한 뒤, 모두 더해 반올림한 금액이 되도록 소수점이 큰 것부터 1원씩 더한다 → 합이 정확한 반올림 금액과 같다 */
export function allocWon(xs: number[]): number[] {
  const total = Math.round(xs.reduce((t, x) => t + x, 0) + 1e-9);
  const out = xs.map((x) => Math.floor(x + 1e-9));
  let rem = total - out.reduce((t, x) => t + x, 0);
  const order = xs.map((x, i) => [x - Math.floor(x + 1e-9), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) { if (rem <= 0) break; out[i]++; rem--; }
  return out;
}
export function monthPay(rows: EditRow[], wage: number, er: Pick<WorkRule, "start" | "end" | "roundMin">, holidays: Record<string, unknown>): PayCalc {
  const kindOf = (r: EditRow): DayKind => rowKind({ ...r, pubHoliday: r.pubHoliday ?? !!holidays[r.day] });
  const base = rows.map((r) => {
    const kind = kindOf(r), spans = daySpans(r, er, kind), hours = classify(spans, kind, er);
    return { day: r.day, wd: r.wd, kind, inT: r.clock_in, outT: r.clock_out, spans, hours };
  });
  // 금액 (2026-12-04): 칸마다 한 달 금액 = 시간 × 시급 × 배율을 원 단위로 반올림하고, 그 금액을 날짜별로 나눠(allocWon) 날짜별 합 = 칸별 합 = 총 금액이 1원도 어긋나지 않게
  const per = Object.fromEntries(BUCKETS.map(([k, , rate]) => [k, allocWon(base.map((d) => d.hours[k] * wage * rate))])) as Record<Bucket, number[]>;
  const days: PayDay[] = base.map((d, i) => {
    const money = Object.fromEntries(BUCKETS.map(([k]) => [k, per[k][i]])) as Record<Bucket, number>;
    return { ...d, money, amount: BUCKETS.reduce((t, [k]) => t + money[k], 0) };
  });
  const hours = zero();
  for (const d of days) for (const [k] of BUCKETS) hours[k] = Math.round((hours[k] + d.hours[k]) * 10000) / 10000;
  const amounts = Object.fromEntries(BUCKETS.map(([k]) => [k, per[k].reduce((t, x) => t + x, 0)])) as Record<Bucket, number>;
  const s = (...k: Bucket[]) => Math.round(k.reduce((t, x) => t + hours[x], 0) * 10000) / 10000;
  return { wage, days, hours, amounts, total: Object.values(amounts).reduce((t, x) => t + x, 0),
    sum: { 조출: s("wEarly"), 연장: s("wOt"), 휴일: s("sBase", "sOt", "hBase", "hOt"), 심야: s("wNight", "sNight", "hNight") } };
}

// ------------------------------------------------------------ 확인할 것 (화면에 알림, 2026-12-02)
export interface PayIssue { day: string; text: string }
/** 근무 확인부와 수당 계산이 어긋나거나 빠진 것: 확인 대기, 시각을 알 수 없는 인정 근무, 확인부 시간과 수당 시간이 다른 날 */
export function payIssues(rows: EditRow[], c: PayCalc): PayIssue[] {
  const out: PayIssue[] = [];
  const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8)}`;
  const short = (k: string) => (k === "조기출근" ? "조출" : k === "연장근무" ? "연장" : k === "휴일근무" ? "휴일" : k);
  if (!c.wage) out.push({ day: "", text: "시급이 없어 금액이 0원입니다. 위 시급 칸에 통상시급을 넣어 주세요." });
  rows.forEach((r, i) => {
    const d = c.days[i], ys = r.pay.items.filter((x) => x.state === "Y");
    for (const x of r.pay.items.filter((x) => x.state === "W")) out.push({ day: r.day, text: `${md(r.day)} ${short(x.kind)} 확인 대기 — 직원별 근태에서 인정해야 수당에 들어갑니다.` });
    for (const x of ys.filter((x) => !x.hours)) out.push({ day: r.day, text: `${md(r.day)} ${short(x.kind)} 인정했지만 시각을 알 수 없습니다 (${x.calc || "근무형태 시각 없음"}) — 근무형태에 시각을 적어 주세요.` });
    const book = Math.round(ys.reduce((t, x) => t + x.hours, 0) * 100) / 100;
    const pay = Math.round(BUCKETS.reduce((t, [k]) => t + d.hours[k], 0) * 100) / 100;
    if (ys.length && Math.abs(book - pay) > 0.01) out.push({ day: r.day, text: `${md(r.day)} 직원별 근태 ${book}시간 ↔ 수당 ${pay}시간이 다릅니다 (${d.spans.map(([a, b]) => `${String(Math.floor((a % 1440) / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}~${String(Math.floor((b % 1440) / 60)).padStart(2, "0")}:${String(b % 60).padStart(2, "0")}`).join(", ") || "인정 시각 없음"}).` });
    if (ys.length && r.clock_in && !r.clock_out) out.push({ day: r.day, text: `${md(r.day)} 퇴근 기록이 없습니다 — 근무형태 시각으로만 셉니다.` });
  });
  return out;
}

// ------------------------------------------------------------ 결재 (담당 → 팀장 → 대표이사)
export const PAY_CLOSE_KEY = "pay_close";
export interface PayCloseStep { by: string; at: string }
export interface PayClose { own?: PayCloseStep; team?: PayCloseStep; ceo?: PayCloseStep }
export const PAY_STEPS: [keyof PayClose, string][] = [["own", "담당"], ["team", "팀장"], ["ceo", "대표이사"]];

// ------------------------------------------------------------ 수당 기준 다섯 칸 (2026-12-02 사용자 확정: 보고서·직원별 근태·엑셀 공용)
export const CATS = {
  연장: ["wEarly", "wOt", "sBase", "sOt"], 휴일: ["hBase"], 연장야간: ["wNight", "sNight"], 휴일야간: ["hOt"], 휴일심야: ["hNight"],
} as const satisfies Record<string, readonly Bucket[]>;
export type Cat = keyof typeof CATS;
export const CAT_KEYS = Object.keys(CATS) as Cat[];
export const catHours = (h: Hours, g: Cat) => Math.round(CATS[g].reduce((t, k) => t + h[k], 0) * 10000) / 10000;
/** 한 달 칸별 인정 시간 (있는 칸만) */
export function monthCats(rows: EditRow[], er: Pick<WorkRule, "start" | "end" | "roundMin">, holidays: Record<string, unknown>): [Cat, number][] {
  const c = monthPay(rows, 0, er, holidays);
  return CAT_KEYS.map((g) => [g, catHours(c.hours, g)] as [Cat, number]).filter(([, x]) => x > 0);
}

/** 그날 종류: 토요일(공휴일 아님) · 휴일(일요일·공휴일) · 평일. pubHoliday = 관공서 공휴일 */
export const rowKind = (r: Pick<EditRow, "wd" | "holiday" | "pubHoliday">): DayKind => (r.wd === "토" && !r.pubHoliday ? "토요일" : r.wd === "일" || r.holiday ? "휴일" : "평일");
const toMin = (t: string, d: number) => { const m = /^(\d{1,2}):(\d{2})/.exec(t ?? ""); return m ? +m[1] * 60 + +m[2] : d; };
/** 하루의 수당 기준 칸 시간 (인정한 근무만) — 직원별 근태 한 달 전체·달력 공용 */
export function rowCats(r: EditRow): Record<Cat, number> {
  const er = { start: toMin(r.std?.[0], 510), end: toMin(r.std?.[1], 1050), roundMin: 30 };
  const h = classify(daySpans(r, er, rowKind(r)), rowKind(r), er);
  return Object.fromEntries(CAT_KEYS.map((g) => [g, catHours(h, g)])) as Record<Cat, number>;
}
/** 확인 대기 시간 (괄호로 보이는 것): 조출·연장 → 연장, 휴일 → 휴일 */
export function rowWait(r: Pick<EditRow, "pay">): Partial<Record<Cat, number>> {
  const out: Partial<Record<Cat, number>> = {};
  for (const x of r.pay.items.filter((x) => x.state === "W")) { const g: Cat = x.kind === "휴일근무" ? "휴일" : "연장"; out[g] = (out[g] ?? 0) + x.hours; }
  return out;
}

// ------------------------------------------------------------ 일당제 (2026-12-04 사용자 결정, 대상 직원은 settings pay_daily)
/** 일당 밖의 시간: 평일 조출·연장·야간, 토·휴일의 18시 뒤 (08:30~17:30 기본은 일당에 들어 있음) */
const DAILY_EXTRA: Bucket[] = ["wEarly", "wOt", "wNight", "sOt", "sNight", "hOt", "hNight"];
/** 일당제 하루 근무시간: 정규 시간 안에서 출근 30분 올림·퇴근 30분 내림, 점심 뺌, 최대 8시간. 출퇴근 한쪽이 없으면 8시간 */
export function dailyBaseH(clockIn: string, clockOut: string, er: Pick<WorkRule, "start" | "end" | "roundMin">): number {
  const tm = (t: string) => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; };
  const ci = tm(clockIn), co = tm(clockOut);
  if (ci === null || co === null) return 8;
  const R = er.roundMin || 30, a = Math.max(er.start ?? 510, Math.ceil(ci / R) * R), b = Math.min(er.end ?? 1050, Math.floor(co / R) * R);
  const lunch = Math.max(0, Math.min(b, LUNCH[1]) - Math.max(a, LUNCH[0]));
  return Math.min(8, Math.max(0, (b - a - lunch) / 60));
}
/** 일당제 직원의 직원별 근태 하루 칸 (2026-12-04): 근무시간(8시간 이하) + 연장(인정한 조출·연장, 휴일 칸 없음) */
export function dailyRowCats(r: EditRow): Record<string, number> {
  const toM = (t: string, d: number) => { const m = /^(\d{1,2}):(\d{2})/.exec(t ?? ""); return m ? +m[1] * 60 + +m[2] : d; };
  const er = { start: toM(r.std?.[0], 510), end: toM(r.std?.[1], 1050), roundMin: 30 };
  const kind = rowKind(r), spans = daySpans(r, er, kind);
  const worked = !!(r.clock_in || r.clock_out) || spans.length > 0;
  if (!worked) return {};
  const h = classify(spans, kind, er);
  return { 근무시간: dailyBaseH(r.clock_in, r.clock_out, er), 연장: Math.round(DAILY_EXTRA.reduce((t, k) => t + h[k], 0) * 10000) / 10000 };
}
/** 일당제 직원 설정 (settings pay_daily): 일당, 부가세율(계산서 발행이면 0.1) */
export interface DailyCfg { daily: number; vat: number }
export const PAY_DAILY_KEY = "pay_daily";
/** 일당제 금액 단위: 10원 (일의 자리에서 반올림, 2026-12-04 사용자 결정) */
export const DAILY_UNIT = 10;
const r4 = (x: number) => Math.round(x * 10000) / 10000;
export interface DailyDay { day: string; wd: string; kind: DayKind; inT: string; outT: string; spans: [number, number][]; worked: boolean; baseH: number; extra: number; early: number; amount: number; baseWon: number; earlyWon: number; otWon: number }
export interface DailyCalc { days: DailyDay[]; workDays: number; fullDays: number; shortDays: number; shortHours: number; shortAmt: number; early: number; extra: number; base: number; extraAmt: number; supply: number; vat: number; total: number; issues: PayIssue[] }
/** 일당제 한 달: 출퇴근 기록이 있는 날 = 8시간(일당). 8시간보다 짧게 일한 날은 일한 시간 × 시급 (2026-12-04 사용자 결정).
 *  일한 시간 = 정규 시간(출근~퇴근 기준 시각) 안에서 출근은 30분 올림·퇴근은 30분 내림, 점심 12~13시 뺌, 최대 8시간.
 *  인정한 조출·연장 시간은 시급 그대로(배율 없음) 더하고, 합계에 부가세를 더한다 */
export function dailyPay(rows: EditRow[], c: PayCalc, hourly: number, cfg: DailyCfg, today = "9999-12-31", er: Pick<WorkRule, "start" | "end" | "roundMin"> = { start: 510, end: 1050, roundMin: 30 }): DailyCalc {
  const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8)}`;
  const issues: PayIssue[] = [];
  if (!cfg.daily) issues.push({ day: "", text: "일당이 없어 금액이 0원입니다." });
  if (!hourly) issues.push({ day: "", text: "시급이 없어 짧게 일한 날·조출·연장 금액이 0원입니다. 위 시급 칸에 시급을 넣어 주세요." });
  if (hourly && cfg.daily && Math.round(hourly * 8) !== Math.round(cfg.daily)) issues.push({ day: "", text: `시급 ${hourly.toLocaleString("ko-KR")}원 × 8시간 = ${(hourly * 8).toLocaleString("ko-KR")}원이 일당 ${cfg.daily.toLocaleString("ko-KR")}원과 다릅니다.` });
  const days: DailyDay[] = rows.map((r, i) => {
    const d = c.days[i];
    const worked = !!(r.clock_in || r.clock_out) || d.spans.length > 0;
    const extra = worked ? r4(DAILY_EXTRA.reduce((t, k) => t + d.hours[k], 0)) : 0;
    const baseH = worked ? dailyBaseH(r.clock_in, r.clock_out, er) : 0;
    // 8시간보다 짧은 날은 알리지 않는다 (2026-12-04 사용자: 일한 시간만큼 셈이 맞음)
    if (worked && (!r.clock_in || !r.clock_out) && r.day < today) issues.push({ day: r.day, text: `${md(r.day)} ${r.clock_in ? "퇴근" : "출근"} 기록이 없어 8시간(일당)으로 셉니다. 맞는지 확인해 주세요.` });
    if (worked && r.leaveInfo) issues.push({ day: r.day, text: `${md(r.day)} 휴가(${r.leaveInfo.split(String.fromCharCode(10))[0]})가 있는 날입니다 — 일한 시간만큼 셉니다.` });
    const baseAmt = !worked ? 0 : baseH >= 8 ? cfg.daily : baseH * hourly; // 원 단위는 아래에서 나눔
    return { day: r.day, wd: r.wd, kind: d.kind, inT: r.clock_in, outT: r.clock_out, spans: d.spans, worked, baseH, extra, amount: worked ? baseAmt + extra * hourly : 0, early: worked ? d.hours.wEarly : 0, baseWon: 0, earlyWon: 0, otWon: 0 };
  });
  // 금액 단위 (2026-12-04 사용자 결정): 일의 자리에서 반올림해 10원 단위로. 날짜마다 일당(짧은 날)·조출·연장 금액을 각각 맞추고, 한 달은 그 합 → 날짜별 합 = 총액
  const rU = (x: number) => Math.round(x / DAILY_UNIT + 1e-9) * DAILY_UNIT;
  const shortWon = days.map((d) => (d.worked && d.baseH < 8 ? rU(d.baseH * hourly) : 0));
  const earlyWon = days.map((d) => (d.worked ? rU(d.early * hourly) : 0));
  const otWon = days.map((d) => (d.worked ? rU((d.extra - d.early) * hourly) : 0));
  const extraWon = days.map((_, i) => earlyWon[i] + otWon[i]);
  // 보고서 수당 내역: 날짜별 일당 · 조출 · 연장 금액
  days.forEach((d, i) => { if (d.worked) { d.baseWon = d.baseH >= 8 ? cfg.daily : shortWon[i]; d.earlyWon = earlyWon[i]; d.otWon = otWon[i]; d.amount = d.baseWon + extraWon[i]; } });
  const w = days.filter((d) => d.worked), full = w.filter((d) => d.baseH >= 8), short = w.filter((d) => d.baseH < 8);
  const early = r4(w.reduce((t, d) => t + d.early, 0));
  const extra = r4(w.reduce((t, d) => t + d.extra, 0));
  const shortHours = r4(short.reduce((t, d) => t + d.baseH, 0)), shortAmt = shortWon.reduce((t, x) => t + x, 0);
  const base = full.length * cfg.daily + shortAmt, extraAmt = extraWon.reduce((t, x) => t + x, 0), supply = base + extraAmt;
  const vat = Math.round(supply * cfg.vat / DAILY_UNIT + 1e-9) * DAILY_UNIT;
  return { days, workDays: w.length, fullDays: full.length, shortDays: short.length, shortHours, shortAmt, early, extra, base, extraAmt, supply, vat, total: supply + vat, issues };
}
