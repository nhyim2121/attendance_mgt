/** 근무 확인부의 시간 계산 (2026-12): 근무형태에 적힌 시각(조출(06:30)·연장(20:00)·휴일(08:30))으로 센다.
 *  - 조출 = 근무형태 시각 ~ 출근 기준, 연장 = 퇴근 기준 ~ 근무형태 시각, 휴일 = 출근 형태 ~ 퇴근 형태에서 휴게(8시간 이상 1시간, 4시간 이상 30분)를 뺀 시간
 *  - 근무형태에 시각이 없으면 출퇴근 기록으로 계산 (dashboard.ts와 같은 식) */
import type { DayRow } from "./analytics";
import type { WorkRule } from "../config";
import { hhmm } from "../time";
import { holidayHours, netHours, nightHours, overtimeHours } from "./dashboard";
import type { Pay, PayItem } from "./payView";

const at = (label: string, pre: RegExp) => { const m = pre.test(label) ? /(\d{1,2}):(\d{2})/.exec(label) : null; return m ? +m[1] * 60 + +m[2] : null; };
const rest = (h: number) => (h >= 8 ? 1 : h >= 4 ? 0.5 : 0);
const restText = (h: number) => (h === 1 ? ", 휴게 1시간 뺌" : h ? ", 휴게 30분 뺌" : "");

export function hoursFor(kind: string, inType: string, outType: string, d: DayRow | undefined, er: WorkRule): { hours: number; calc: string } {
  const none = { hours: 0, calc: "시각을 알 수 없음" };
  if (kind === "조기출근") {
    const t = at(inType, /^조출/);
    return t === null ? none : { hours: Math.max(0, er.start - t) / 60, calc: `${hhmm(t)}~${hhmm(er.start)}` };
  }
  if (kind === "연장근무") {
    const t = at(outType, /^연장/);
    if (t !== null) return { hours: ((t <= er.end ? t + 1440 : t) - er.end) / 60, calc: `${hhmm(er.end)}~${hhmm(t)}` };
    const h = d ? overtimeHours(d, er) : 0;
    return h ? { hours: h, calc: `${hhmm(er.end)}~${hhmm(er.end + h * 60)}` } : none;
  }
  const a = at(inType, /^(휴일|특근)/), b = at(outType, /^(휴일|특근)/) ?? (/^연장/.test(outType) ? er.end : null);
  if (a !== null && b !== null) {
    const span = (b <= a ? b + 1440 - a : b - a) / 60, r = rest(span);
    return { hours: Math.max(0, span - r), calc: `${hhmm(a)}~${hhmm(b)}${restText(r)}` };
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
