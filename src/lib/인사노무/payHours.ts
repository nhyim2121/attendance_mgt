/** 근무 확인부의 시간 계산 (2026-12): 근무형태에 적힌 시각(조출(06:30)·연장(20:00)·휴일(08:30))으로 센다.
 *  - 휴일은 점심 12~13시와 퇴근 기준~18시를 뺀다
 *  - 조출 = 근무형태 시각 ~ 출근 기준, 연장 = 18:00(퇴근 기준 + 30분) ~ 근무형태 시각 (2026-12-02 회사 규정: 연장은 18시부터 인정, 지난 달 포함), 휴일 = 출근 형태 ~ 퇴근 형태에서 휴게(8시간 이상 1시간, 4시간 이상 30분)를 뺀 시간
 *  - 근무형태에 시각이 없으면 출퇴근 기록으로 계산 (dashboard.ts와 같은 식) */
import type { DayRow } from "./analytics";
import type { WorkRule } from "../config";
import { hhmm, ts } from "../time";
const MIN = 60_000;
import { holidayHours, netHours, nightHours } from "./dashboard";
import type { Pay, PayItem } from "./payView";
import { classify } from "./overtimePay";

const at = (label: string, pre: RegExp) => { const m = pre.test(label) ? /(\d{1,2}):(\d{2})/.exec(label) : null; return m ? +m[1] * 60 + +m[2] : null; };
/** 연장근무 인정 시작: 퇴근 기준 + 30분 (17:30 → 18:00) */
export const OT_FROM_MIN = 30;

export function hoursFor(kind: string, inType: string, outType: string, d: DayRow | undefined, er: WorkRule): { hours: number; calc: string } {
  const none = { hours: 0, calc: "시각을 알 수 없음" };
  if (kind === "조기출근") {
    const t = at(inType, /^조출/);
    return t === null ? none : { hours: Math.max(0, er.start - t) / 60, calc: `${hhmm(t)}~${hhmm(er.start)}` };
  }
  if (kind === "연장근무") {
    const from = er.end + OT_FROM_MIN, t = at(outType, /^연장/);
    if (t !== null) { const e = t <= er.end ? t + 1440 : t; return { hours: Math.max(0, e - from) / 60, calc: e > from ? `${hhmm(from)}~${hhmm(t)}` : `${hhmm(from)}부터 인정 (${hhmm(t)}까지)` }; }
    // 근무형태에 시각이 없으면 퇴근 기록으로: 18:00 뒤를 30분 단위로 버림
    const out = d?.out != null && !d.holiday ? Math.round((d.out - ts(d.day)) / MIN) : null;
    const m = out === null ? 0 : Math.floor(Math.max(0, out - from) / er.roundMin) * er.roundMin;
    return m ? { hours: m / 60, calc: `${hhmm(from)}~${hhmm(from + m)}` } : none;
  }
  const a = at(inType, /^(휴일|특근)/), b = at(outType, /^(휴일|특근)/) ?? (/^연장/.test(outType) ? er.end : null);
  if (a !== null && b !== null) {
    // 점심(12~13시)과 퇴근 기준~18시는 빼고 센다 (수당계산서와 같은 계산, 2026-12-02)
    const h = classify([[a, b <= a ? b + 1440 : b]], "휴일", er), hours = Math.round((h.hBase + h.hOt + h.hNight) * 10000) / 10000;
    return { hours, calc: `${hhmm(a)}~${hhmm(b)}${a < 780 && b > 720 ? ", 점심 뺌" : ""}${b > er.end && er.end < 1080 ? `, ${hhmm(er.end)}~18:00 뺌` : ""}` };
  }
  const h = d ? holidayHours(d, er) : 0;
  return h ? { hours: h, calc: "출퇴근 기록으로 계산 (휴게 뺌)" } : { hours: 0, calc: d?.out == null ? "퇴근 기록 없음" : "시각을 알 수 없음" };
}

export function payOf(items: PayItem[], d: DayRow | undefined, er: WorkRule): Pay {
  const std = Math.max(0, (er.end - er.start) / 60 - 1);
  const reg = !d || d.holiday ? 0 : Math.min(std, Math.max(0, netHours(d, er) ?? 0));
  const night = d && items.length ? Math.floor((nightHours(d) * 60) / er.roundMin) * er.roundMin / 60 : 0;
  return { reg, night, items };
}
