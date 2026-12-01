/** 월 근태 집계 (급여 자료): 직원별 근무일·실근로·연장·야간·휴일 시간, 지각·조퇴, 휴가·출장 일수. 서버 전용.
 *  2026-12-01 예전 /monthly 화면에서 근태 대시보드로 옮김. */
import "server-only";
import { holidayHours, netHours, nightHours, overtimeHours } from "./dashboard";
import { getLeavePolicy, getRule, loadBase, rosterDays } from "./data";
import { deductDays, VACATION_TYPES } from "./vacation";
import { daysInMonth } from "../time";

const VAC = new Set(VACATION_TYPES), TRIP = new Set(["출장", "교육", "외근"]);
export const r1 = (x: number) => Math.round(x * 10) / 10;
export const TOTAL_HEAD = ["부서", "이름", "근무일", "실근로(h)", "연장(h)", "야간(h)", "휴일(h)", "지각(회)", "조퇴(회)", "휴가(일)", "출장·교육·외근(일)"];
export interface TotalRow { emp: string; dept: string; work: number; hours: number; overtime: number; night: number; holiday: number; late: number; early: number; vac: number; trip: number }

export async function monthTotals(month: string, keep: (name: string, dept: string) => boolean): Promise<TotalRow[]> {
  const [rule, base, policy] = await Promise.all([getRule(), loadBase(), getLeavePolicy()]);
  const from = `${month}-01`, to = `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
  const { days } = await rosterDays(from, to);
  const leaves = base.leaves.filter((l) => l.day >= from && l.day <= to);
  const deptOf = new Map(base.employees.map((e) => [e.name, e.dept]));
  const names = [...new Set([...days.map((d) => d.emp), ...leaves.filter((l) => VAC.has(l.type) || TRIP.has(l.type)).map((l) => l.name)])];
  const order = base.employees.map((e) => e.name);
  const pos = (n: string) => (order.includes(n) ? order.indexOf(n) : order.length);
  return names.sort((a, b) => pos(a) - pos(b)).map((emp) => {
    const ds = days.filter((d) => d.emp === emp), ls = leaves.filter((l) => l.name === emp);
    const sum = (fn: (d: (typeof ds)[number]) => number) => ds.reduce((t, d) => t + fn(d), 0);
    return {
      emp, dept: deptOf.get(emp) ?? ds[0]?.dept ?? "",
      work: ds.filter((d) => d.in !== null || d.out !== null).length,
      hours: sum((d) => netHours(d, rule) ?? 0), overtime: sum((d) => overtimeHours(d, rule)),
      night: sum((d) => nightHours(d)), holiday: sum((d) => holidayHours(d, rule)),
      late: ds.filter((d) => d.late).length, early: ds.filter((d) => d.early).length,
      vac: ls.filter((l) => VAC.has(l.type)).reduce((t, l) => t + deductDays(l, policy), 0),
      trip: new Set(ls.filter((l) => TRIP.has(l.type)).map((l) => l.day)).size,
    };
  }).filter((r) => keep(r.emp, r.dept));
}
