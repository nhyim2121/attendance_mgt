/** 하루 출퇴근 현황판 자료 (일일 현황·근태 대시보드 공용). 서버 전용. (2026-12-01 일일 현황에서 떼어 냄) */
import "server-only";
import { type BoardRow, dailyBoard, isHoliday } from "./analytics";
import { computeDays, getHolidays, getRecords, getRule, loadBase, staffOn } from "./data";
import { addDays, nowKst, parseTs, todayKst, tsHM, weekday, type DateStr } from "../time";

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

// ---------------------------------------------------------------- 이번 주 보드 (2026-12-23 보고서 전체 시안 G 주간 보드)
export type WeekRow = "휴가" | "출장·외근" | "교육" | "연장·휴일";
export const WEEK_ROWS: WeekRow[] = ["휴가", "출장·외근", "교육", "연장·휴일"];
export interface WeekCell { emp: string; dept: string; label: string }
export interface WeekDay { day: DateStr; holiday: string; cells: Record<WeekRow, WeekCell[]> }
const W_LEAVE = new Set(["연차", "월차", "반차", "반반차", "공가", "경조휴가", "병가", "외출"]);
const short = (t: string) => (t === "경조휴가" ? "경조" : t);

/** 기준일이 든 주의 월~토: 날마다 휴가·출장·외근·교육·연장/휴일 근무한(할) 사람.
 *  근태현황 파일·휴가 등록(앞으로 잡힌 것 포함)과 캡스 기록을 하루 현황판과 같은 규칙으로 본다.
 *  연장은 지난 날이면 퇴근 시각(~HH:MM), 앞날이면 '예정'. */
export async function weekBoard(day: DateStr): Promise<WeekDay[]> {
  const mon = addDays(day, -weekday(day));
  const ds = Array.from({ length: 6 }, (_, i) => addDays(mon, i));
  const [rule, holidays, base] = await Promise.all([getRule(), getHolidays(), loadBase()]);
  const records = await getRecords(addDays(mon, -60), ds[5]);
  const days = await computeDays(records, rule);
  const today = todayKst();
  const out: WeekDay[] = [];
  for (const d of ds) {
    const staff = await staffOn(d, records);
    const board = dailyBoard(days, base.leaves, staff, d, rule, null, isHoliday(d, rule, holidays), holidays);
    const cells: Record<WeekRow, WeekCell[]> = { 휴가: [], "출장·외근": [], 교육: [], "연장·휴일": [] };
    for (const b of board) {
      const ts = b.leave.split(",").map((t) => t.trim()).filter(Boolean);
      const lv = ts.filter((t) => W_LEAVE.has(t));
      if (lv.length && b.group !== "휴일근무") cells.휴가.push({ emp: b.emp, dept: b.dept, label: lv.map(short).join("+") });
      const tr = ts.filter((t) => t === "출장" || t === "외근");
      if (tr.length) cells["출장·외근"].push({ emp: b.emp, dept: b.dept, label: tr.join("·") });
      if (ts.includes("교육")) cells.교육.push({ emp: b.emp, dept: b.dept, label: "교육" });
      if (b.overtime || b.group === "휴일근무") {
        const kind = b.overtime ? "연장" : "휴일";
        const label = d > today ? `${kind} 예정` : b.out !== null ? `${kind === "연장" ? "" : "휴일 "}~${tsHM(b.out)}` : kind;
        cells["연장·휴일"].push({ emp: b.emp, dept: b.dept, label });
      }
    }
    out.push({ day: d, holiday: holidays[d] ?? "", cells });
  }
  return out;
}
