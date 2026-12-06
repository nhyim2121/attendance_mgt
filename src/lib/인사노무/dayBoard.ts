/** 하루 출퇴근 현황판 자료 (일일 현황·근태 대시보드 공용). 서버 전용. (2026-12-01 일일 현황에서 떼어 냄) */
import "server-only";
import { type BoardRow, dailyBoard, isHoliday } from "./analytics";
import { computeDays, getHolidays, getRecords, getRule, loadBase, staffOn } from "./data";
import { addDays, nowKst, parseTs, todayKst, type DateStr } from "../time";

/** 현황판 색: 지각 > 출장·교육 > 휴가 > 기록 없음 > 출근 */
export type Tone = "in" | "late" | "trip" | "leave" | "none";
export function toneOf(b: BoardRow): Tone {
  if (b.late && b.in !== null) return "late";
  if (b.group === "출장·교육") return "trip";
  if (b.group === "휴가") return "leave";
  if (b.in === null && b.out === null) return "none";
  return "in";
}
export const toneRank = (b: BoardRow) => ({ in: 0, late: 1, trip: 2, leave: 3, none: 4 })[toneOf(b)];
export const TONE_LABEL: Record<Tone, string> = { in: "출근", late: "지각", trip: "출장·교육", leave: "휴가", none: "기록 없음" };
/** 이름 아래 한마디: 지각·휴가 종류·행선지 */
export const toneText = (b: BoardRow) => ({ in: b.overtime ? "연장" : b.group === "휴일근무" ? "휴일근무" : "", late: "지각", trip: (b.leaveContent || b.leave).split("\n")[0], leave: b.leave || "휴가", none: "기록 없음" })[toneOf(b)];

export async function dayBoard(day: DateStr) {
  const [rule, holidays, base] = await Promise.all([getRule(), getHolidays(), loadBase()]);
  const records = await getRecords(addDays(day, -60), day);
  const staff = await staffOn(day, records);
  const names = new Set(staff.map(([n]) => n));
  const holiday = isHoliday(day, rule, holidays);
  const days = await computeDays(records.filter((r) => names.has(r.emp)), rule);
  const now = day === todayKst() ? parseTs(nowKst()) : null;
  const board = dailyBoard(days, base.leaves, staff, day, rule, now, holiday, holidays);
  const shown = board.filter((b) => b.group !== "휴무"); // 휴일, 또는 그 직원의 근무 요일이 아닌 날(도제의 월·화 등)은 빼고 보인다
  const depts = [...new Set([...base.employees.map((e) => e.dept).filter(Boolean), ...shown.map((b) => b.dept || "(부서 없음)")])]
    .filter((d) => shown.some((b) => (b.dept || "(부서 없음)") === d));
  return {
    rule, staff, holiday, holidayName: holidays[day] ?? "주말", board, shown, depts, hasDay: records.some((r) => r.day === day),
    lastDay: base.months.length ? base.months[base.months.length - 1].last_day : "",
    noRec: shown.filter((b) => toneOf(b) === "none"),
    ofDept: (d: string) => shown.filter((b) => (b.dept || "(부서 없음)") === d).sort((a, b) => toneRank(a) - toneRank(b) || (a.in ?? 1e15) - (b.in ?? 1e15)),
  };
}
