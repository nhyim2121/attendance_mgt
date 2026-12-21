/** 일일 근태현황 보고서: 사이트에서 등록·수정·삭제하는 하루치 보고서와 그 변환·표 그리기.
 *
 * 섹션
 * - 근태     : 부서 | 직급 | 성명 | 유형(연차·반차·반반차·외출·공가·출장·교육, 여러 개) | 제목(목적지/사유) | 상세(시간 등) | 비고
 * - 도제     : 일학습병행(도제) 관련 — 성명 | 값(출근일들 '11/11(수), 11/12(목)' 또는 '-' = 해당 없음) | 비고(비고란)
 * - 휴가일정 : 성명 | 값(출근예정) | 비고(휴가 일정)
 * - 휴일근무 : 성명 | 유형(근무한 휴일 날짜들, 'YYYY-MM-DD,YYYY-MM-DD') | 제목(작업내용/근무지) | 비고
 */
import { dedupeLeaves, type Leave, sortLeaves } from "./leave";
import { addDays, type DateStr, dayLabel, isDateStr, makeDate, weekday } from "../time";
import { HOLIDAYS_2026 } from "../config";

export const SECTIONS = ["근태", "도제", "휴가일정", "휴일근무"] as const;
export type Section = (typeof SECTIONS)[number];
export const LEAVE_TYPES = [
  "연차", "월차", "반차", "반반차", "외출", "공가", "경조휴가", "병가", "출장", "교육", "휴일근무", "연장근무",
];

export interface ReportRow {
  section: string;
  ord: number;
  dept: string;
  rank: string;
  name: string;
  types: string;
  title: string;
  detail: string;
  value: string;
  note: string;
  day?: DateStr;
}

export function escapeHtml(s: string): string {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
}

export function splitReportTypes(v: string | string[] | null | undefined): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  return String(v ?? "").split(",").map((t) => t.trim()).filter(Boolean);
}

// ---------------------------------------------------------------- 근태 판정용 변환
/** 휴일·연장 근무 탭의 연장근무 줄: section '휴일근무' + value '연장' 또는 '연장|~20:00' */
/** 'YYYY-MM-DD,YYYY-MM-DD' → 날짜만 순서대로 */
export const isDateStrList = (v: string): DateStr[] => splitReportTypes(v).filter(isDateStr).sort();
export const isOtRow = (r: Pick<ReportRow, "section" | "value">) => r.section === "휴일근무" && String(r.value ?? "").startsWith("연장");
export const otUntil = (r: Pick<ReportRow, "value">) => /~(\d{2}:\d{2})/.exec(String(r.value ?? ""))?.[1] ?? "";
/** 휴일·연장 근무의 구분 (2026-12-07, 작업수당 계산과 같은 기준): 근무일이 일요일·공휴일이면 휴일, 월~토는 연장.
 *  공휴일인 토요일은 휴일. 근무일이 없으면 적은 대로(isOtRow). holidays = 공휴일 날짜들 (없으면 기본 공휴일표) */
export function workKindOn(r: Pick<ReportRow, "section" | "value">, d: string, holidays?: Iterable<string>): "휴일" | "연장" {
  if (!isDateStr(d)) return isOtRow(r) ? "연장" : "휴일";
  const hs = holidays ? new Set(holidays) : new Set(Object.keys(HOLIDAYS_2026));
  return weekday(d) === 6 || hs.has(d) ? "휴일" : "연장";
}

/** 휴일·연장 근무 줄의 제목 '근무지 / 작업내용' 나누기 (근무지를 안 적은 제목은 작업내용으로 본다) */
export function splitPlaceWork(title: string): [place: string, work: string] {
  const t = title.trim();
  if (/^[12]공장$/.test(t)) return [t, ""];
  const m = /^([12]공장)\s*\/\s*([\s\S]*)$/.exec(t) ?? /^(.+?)\s+\/\s+([\s\S]+)$/.exec(t);
  return m ? [m[1].trim(), m[2].trim()] : ["", t];
}
export const joinPlaceWork = (place: string, work: string) => [place.trim(), work.trim()].filter(Boolean).join(" / ");

/** 연속 출장·교육·외근에서 날짜마다 근무지가 다를 때의 일정표. 근태현황 줄의 note에 넣어 둔다.
 *  형식: '#일정' + JSON [[날짜, 근무장소, 목적/작업내용], ...]
 *  출장·교육 비고(2026-12-14)는 note의 일정표 다음 줄에 (일정표가 없으면 note 전체가 비고) */
const PLAN_MARK = "#일정";
export type DayPlan = Record<string, [place: string, work: string, addr?: string]>;
/** 출장지 주소 (2026-12-21, 과태료 확인용): note의 '#주소 …' 한 줄. 일정표가 있으면 날짜마다 일정표의 네 번째 값.
 *  입력 화면에만 보이고 보고서·메일·근태 판정에는 나오지 않는다 (noteMemo가 뺀다) */
const ADDR_MARK = "#주소 ";
const isAddr = (line: string) => line.startsWith(ADDR_MARK);
export function parsePlan(note: string | null | undefined): DayPlan | null {
  const s = String(note ?? "").split("\n")[0];
  if (!s.startsWith(PLAN_MARK)) return null;
  try {
    const out: DayPlan = {};
    for (const x of JSON.parse(s.slice(PLAN_MARK.length)) as unknown[]) {
      if (Array.isArray(x) && isDateStr(x[0])) out[x[0]] = x[3] ? [String(x[1] ?? ""), String(x[2] ?? ""), String(x[3])] : [String(x[1] ?? ""), String(x[2] ?? "")];
    }
    return out;
  } catch { return null; }
}
export const planNote = (plan: DayPlan): string =>
  PLAN_MARK + JSON.stringify(Object.keys(plan).sort().map((d) => [d, plan[d][0], plan[d][1], ...(plan[d][2]?.trim() ? [plan[d][2].trim()] : [])]));
/** note에서 비고만 (일정표·주소 줄은 뺌) */
export function noteMemo(note: string | null | undefined): string {
  const s = String(note ?? "").split("\n").filter((x) => !isAddr(x)).join("\n");
  return s.startsWith(PLAN_MARK) ? s.split("\n").slice(1).join(" ").trim() : s.trim();
}
/** note에 적힌 출장지 주소 (날짜별 주소는 parsePlan에서) */
export const noteAddr = (note: string | null | undefined): string => String(note ?? "").split("\n").find(isAddr)?.slice(ADDR_MARK.length).trim() ?? "";
const joinNote = (plan: string, memo: string, addr: string) => [plan, memo.replace(/\s*\n\s*/g, " "), addr.trim() ? ADDR_MARK + addr.trim().replace(/\s+/g, " ") : ""].filter(Boolean).join("\n");
const planLine = (note: string) => (String(note ?? "").startsWith(PLAN_MARK) ? note.split("\n")[0] : "");
/** 비고·일정표는 그대로 두고 주소만 바꾼다 */
export const withAddr = (note: string, addr: string): string => joinNote(planLine(note), noteMemo(note), addr);
/** 비고는 그대로 두고 일정표만 바꾼다 (null = 일정표 없앰) */
export const withPlan = (note: string, plan: DayPlan | null): string => joinNote(plan ? planNote(plan) : "", noteMemo(note), noteAddr(note));
/** 일정표는 그대로 두고 비고만 바꾼다 */
export const withMemo = (note: string, memo: string): string => joinNote(planLine(note), memo, noteAddr(note));

/** 보고서 행 -> 하이웍스 근태와 같은 형식 (근태 판정·직원별 시트에 쓰임). */
export function reportToLeaves(rows: ReportRow[], holidays?: Iterable<string>): Leave[] {
  const hs = holidays ? [...holidays] : undefined;
  const out: Leave[] = [];
  for (const r of rows) {
    // 연장근무 신청 시각(value '~HH:MM')은 내용 끝에 '~20:00'으로 붙여 직원별 근태 퇴근 근무형태 '연장(20:00)'이 되게 한다
    const until = r.section === "근태" && splitReportTypes(r.types).includes("연장근무") ? parseAttValue(r.value).until : "";
    const content = [r.title, r.detail, until ? `~${until}` : ""].filter(Boolean).join("\n");
    const base = { name: r.name, dept: r.dept, rank: r.rank, content, note: noteMemo(r.note), sheet: "사이트" };
    if (r.section === "근태") {
      for (const t of splitReportTypes(r.types)) out.push({ ...base, day: r.day!, type: t });
    } else if (r.section === "휴일근무") {
      // 휴일·연장 근무 탭 (2026-12-07): 근무일 요일로 가른다 — 월~토 연장근무, 일요일·공휴일 휴일근무 (작업수당 계산과 같은 기준).
      // 연장근무는 신청 시각 '~HH:MM'을 내용 끝에 붙여 퇴근 근무형태 연장(HH:MM)이 되게
      for (const t of splitReportTypes(r.types)) {
        if (!isDateStr(t)) continue;
        const ot = workKindOn(r, t, hs) === "연장", until = ot ? otUntil(r) : "";
        out.push({ ...base, content: until ? [content, `~${until}`].filter(Boolean).join("\n") : content, day: t, type: ot ? "연장근무" : "휴일근무" });
      }
    }
  }
  return out;
}

/** 근태현황 파일 + 사이트 보고서. 사이트에 보고서가 있는 날은 사이트 내용이 우선한다. */
export function mergeLeaves(fileLeaves: Leave[], rows: ReportRow[], reportDays: DateStr[], holidays?: Iterable<string>): Leave[] {
  const site = rows.length ? reportToLeaves(rows, holidays) : [];
  if (!fileLeaves.length) return site;
  const days = new Set(reportDays);
  // 보고서 휴일·연장 근무 탭에 적힌 날(토요일은 연장근무로 바뀜)은 파일의 휴일근무를 쓰지 않는다
  const holKeys = new Set(rows.filter((r) => r.section === "휴일근무").flatMap((r) => splitReportTypes(r.types).filter(isDateStr).map((d) => `${d}|${r.name}`)));
  const keep = fileLeaves.filter((l) => !(days.has(l.day) && l.type !== "휴일근무"))
    .filter((l) => !(l.type === "휴일근무" && holKeys.has(`${l.day}|${l.name}`)));
  return sortLeaves(dedupeLeaves([...keep, ...site], "last"));
}

// ---------------------------------------------------------------- 보고서 미리 채우기
/** 근태현황 파일에 이미 적힌 그날 근태를 보고서 '근태' 섹션 행으로. */
export function prefillFromLeaves(leaves: Leave[], day: DateStr): ReportRow[] {
  const groups = new Map<string, Leave[]>();
  for (const l of leaves) {
    if (l.day !== day) continue;
    if (!groups.has(l.name)) groups.set(l.name, []);
    groups.get(l.name)!.push(l);
  }
  const rows: ReportRow[] = [];
  for (const [name, g] of groups) {
    const types = [...new Set(g.map((l) => l.type))].filter((t) => LEAVE_TYPES.includes(t) || t === "외근");
    if (!types.length) continue;
    const lines = String(g[0].content).split("\n");
    rows.push({
      section: "근태", ord: 0, dept: g[0].dept, rank: g[0].rank, name, types: types.join(","), title: lines[0],
      detail: lines.slice(1).join(" "), value: "", note: g[0].note,
    });
  }
  return rows;
}

/** 이름 -> 최근 직급 (근태현황 파일·보고서에서). */
export function rankMap(leaves: Leave[], rows: ReportRow[]): Record<string, string> {
  const out: Record<string, string> = {};
  const byDay = <T extends { day?: DateStr }>(xs: T[]) =>
    [...xs].sort((a, b) => ((a.day ?? "") < (b.day ?? "") ? -1 : (a.day ?? "") > (b.day ?? "") ? 1 : 0));
  for (const l of byDay(leaves)) if (l.rank.trim()) out[l.name] = l.rank;
  for (const r of byDay(rows)) if (r.rank.trim()) out[r.name] = r.rank;
  return out;
}

/** 보고일 직전 주말(토·일). */
export function weekendBefore(day: DateStr): [DateStr, DateStr] {
  let d = addDays(day, -1);
  while (weekday(d) < 5) d = addDays(d, -1);
  const sun = weekday(d) === 6 ? d : addDays(d, 1);
  return [addDays(sun, -1), sun];
}

// ---------------------------------------------------------------- 보고서 숫자 (그리기는 reportPaper.ts)
// 요약 카드: (라벨, 색, 포함 유형)
const SUMMARY_CARDS: [string, string, Set<string>][] = [
  ["휴가", "#1f8a3b", new Set(["연차", "월차", "반차", "반반차", "외출", "공가", "경조휴가", "병가"])],
  ["출장", "#6d28d9", new Set(["출장"])],
  ["교육", "#4338ca", new Set(["교육"])],
  // 외근은 빼고 휴일·연장은 나눔 (2026-11-17 사용자 결정)
  ["휴일", "#b45309", new Set(["휴일근무"])],
  ["연장", "#be123c", new Set(["연장근무"])],
];
/** 근태현황 줄의 value: 기간('YYYY-MM-DD~YYYY-MM-DD')과 연장근무 신청 시각('~HH:MM')을 '|'로 이어 저장한다.
 *  예) '2026-11-10~2026-11-12|~20:00', '~20:00', '' */
export function parseAttValue(v: string): { from: string; to: string; until: string } {
  let from = "", to = "", until = "";
  for (const part of String(v ?? "").split("|").map((x) => x.trim())) {
    const rg = /^(\d{4}-\d{2}-\d{2})~(\d{4}-\d{2}-\d{2})$/.exec(part);
    const ot = /^~(\d{2}:\d{2})$/.exec(part);
    if (rg) [from, to] = [rg[1], rg[2]];
    else if (ot) until = ot[1];
  }
  return { from, to, until };
}
export const attValue = (from: string, to: string, until: string) =>
  [from && to && to > from ? `${from}~${to}` : "", until ? `~${until}` : ""].filter(Boolean).join("|");

/** 요약 카드 숫자 (사람 수). 휴일·연장은 근태 목록 + 휴일근무 표. */
export const reportCounts = (rows: ReportRow[], day?: DateStr, holidays?: Iterable<string>): Record<string, number> =>
  Object.fromEntries(Object.entries(reportNames(rows, day, holidays)).map(([k, v]) => [k, v.size]));
/** 칸마다 사람 이름 (여러 칸을 합칠 때 같은 사람을 두 번 세지 않도록) */
export function reportNames(rows: ReportRow[], day?: DateStr, holidays?: Iterable<string>): Record<string, Set<string>> {
  const hs = holidays ? [...holidays] : undefined;
  const att = rows.filter((r) => r.section === "근태");
  const out: Record<string, Set<string>> = {};
  for (const [label, , types] of SUMMARY_CARDS) {
    const names = new Set(att.filter((r) => splitReportTypes(r.types).some((t) => types.has(t))).map((r) => r.name));
    // (2026-11-19) '휴가일정' 칸은 앞으로의 일정이라, 적힌 날짜에 보고일이 들어 있을 때만 그날 휴가로 센다
    if (label === "휴가") rows.filter((r) => r.section === "휴가일정" && splitReportTypes(r.types).includes(day ?? r.day ?? "")).forEach((r) => names.add(r.name));
    // (2026-11-23) 휴일·연장 근무는 근무일(types의 날짜)이 보고일인 사람만 '오늘'로 센다. 날짜가 없으면 보고일로 본다.
    const onDay = (r: ReportRow) => { const ds = splitReportTypes(r.types).filter(isDateStr); return !ds.length || !day || ds.includes(day); };
    // (2026-12-07) 휴일·연장은 근무일 요일로 가른다 (월~토 연장, 일·공휴일 휴일)
    //  보고일이 없으면 적힌 날짜마다 따져 토·일을 다 나온 사람은 양쪽에 센다
    const kinds = (r: ReportRow) => { const ds = splitReportTypes(r.types).filter(isDateStr); return (day ? [day] : ds.length ? ds : [""]).map((d) => workKindOn(r, d, hs)); };
    if (label === "휴일") rows.filter((r) => r.section === "휴일근무" && onDay(r) && kinds(r).includes("휴일")).forEach((r) => names.add(r.name));
    if (label === "연장") rows.filter((r) => r.section === "휴일근무" && onDay(r) && kinds(r).includes("연장")).forEach((r) => names.add(r.name));
    out[label] = names;
  }
  return out;
}

/** 근태가 같은 사람끼리 묶는다 (같은 근태 종류·근무지·내용 → 한 줄). 처음 나온 순서를 지킨다.
 * 근무지·사유가 비어 있으면 (예: 연차만) 묶지 않는다. */
export function groupAttendance(rows: ReportRow[]): ReportRow[][] {
  const groups = new Map<string, ReportRow[]>();
  rows.forEach((r, i) => {
    const types = [...splitReportTypes(r.types)].sort().join(",");
    const key = r.title.trim() ? `${types}\u0000${r.title.trim()}\u0000${r.detail.trim()}` : `#${i}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  });
  return [...groups.values()];
}

/** 보고서 맨 위 '한눈에' 줄과 '작일 근무' 칸에 쓰는 근태 홈 숫자 (reportHome.ts에서 계산) */
export interface ReportHome {
  staff: number; depts: number; present: number; future: boolean;
  usedRate: number; fyLabel: string; turnover: number; joined: number; left: number;
  /** 이름 → 잔여 연차 (연차 현황과 같은 숫자, 마이너스 그대로) */
  remain?: Record<string, number>;
  /** 이름 → 달(YYYY-MM) → 그 달 말 잔여 연차 (그 달까지 쓴·잡힌 휴가만 뺌) */
  remainMonths?: Record<string, Record<string, number>>;
  /** 잔여 연차가 마이너스인 직원 (전 직원, 잡힌 휴가까지 뺀 잔여) */
  negatives?: { name: string; dept: string; total: number; used: number; planned: number; remain: number }[];
  yday: DateStr; trip: [string, string][]; leave: [string, string][]; ot: [string, string][];
}

// ---------------------------------------------------------------- 근태 종류 분류·휴가 시간 (보고서 입력칸·표시 공용)
/** 한 줄에 여러 근태가 있으면 출장 > 교육 > 휴일·연장 > 경조·공가·병가 > 휴가 순으로 칸 모양을 정한다 */
export type AttCat = "trip" | "edu" | "work" | "special" | "leave" | "none";
export function attCat(types: string): AttCat {
  const t = splitReportTypes(types);
  if (t.some((x) => x === "출장" || x === "외근")) return "trip";
  if (t.includes("교육")) return "edu";
  if (t.some((x) => x === "휴일근무" || x === "연장근무")) return "work";
  if (t.some((x) => x === "경조휴가" || x === "공가" || x === "병가")) return "special";
  if (t.some((x) => ["연차", "월차", "반차", "반반차", "외출"].includes(x))) return "leave";
  return "none";
}
/** 휴가 시간 단위: 연차·월차만 = 종일, 반차만 = 4시간, 반반차만 = 2시간, 외출이나 섞인 경우 = 30분 단위 자유 */
export function leaveUnit(types: string): "day" | 4 | 2 | "free" {
  const t = splitReportTypes(types).filter((x) => ["연차", "월차", "반차", "반반차", "외출"].includes(x));
  if (t.length && t.every((x) => x === "연차" || x === "월차")) return "day";
  if (t.length === 1 && t[0] === "반차") return 4;
  if (t.length === 1 && t[0] === "반반차") return 2;
  return "free";
}
export const LUNCH: [number, number] = [12 * 60, 13 * 60]; // 점심 12:00~13:00 (반차·반반차 끝 시각·시간 계산에서 뺀다)
const toMin = (s: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim()); return m ? +m[1] * 60 + +m[2] : null; };
const toHM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
/** 시작 + 근무 n시간 (점심을 지나면 그만큼 뒤로) */
export function addWorkHours(start: string, hours: number): string {
  const s = toMin(start);
  if (s === null) return "";
  let t = s, left = hours * 60;
  while (left > 0) { if (!(t >= LUNCH[0] && t < LUNCH[1])) left--; t++; } // 점심시간은 세지 않는다
  return toHM(t);
}
/** '16:30~17:30' -> '16:30~17:30 (1시간)'. 시작·끝이 다 있어야 하고, 점심은 뺀다. 아니면 빈 글. */
export function timeLabel(detail: string): string {
  const m = /^\s*(\d{1,2}:\d{2})\s*~\s*(\d{1,2}:\d{2})\s*$/.exec(detail ?? "");
  if (!m) return "";
  const a = toMin(m[1])!, b = toMin(m[2])!;
  if (b <= a) return "";
  const mins = b - a - Math.max(0, Math.min(b, LUNCH[1]) - Math.max(a, LUNCH[0]));
  const h = Math.floor(mins / 60), mm = mins % 60;
  return `${toHM(a)}~${toHM(b)} (${h ? `${h}시간` : ""}${h && mm ? " " : ""}${mm ? `${mm}분` : ""})`;
}

// ---------------------------------------------------------------- 휴가일정 (사람별 한 줄: title = 종류, types = 날짜들, detail = 시간)
export const SCHEDULE_TYPES = ["연차", "월차", "반차", "반반차", "외출", "공가", "경조휴가", "병가"];
const LEGACY_SCHEDULE = /^\s*(\d{1,2})\/(\d{1,2})\([^)]*\)\s*(연차|월차|반차|반반차|외출|공가|경조휴가|병가)\s*(\d{1,2}:\d{2}\s*~\s*\d{1,2}:\d{2})?\s*(.*)$/;

/** 휴가일정 날짜들 -> '11/6(금)·11/9(월) 외출 16:30~17:30 (사유)' */
export function scheduleText(r: Pick<ReportRow, "types" | "title" | "detail" | "note">): string {
  const ds = splitReportTypes(r.types).filter(isDateStr).sort();
  return [ds.map((d) => dayLabel(d)).join("·"), r.title, r.detail.trim(), r.note.trim() ? `(${r.note.trim()})` : ""].filter(Boolean).join(" ");
}

/** 휴가일정 줄을 이어지는 묶음별로 나눈다: [[휴가일들, 출근 예정 글자], ...].
 * 출근 예정(value, 'M/D(요일), M/D(요일)')은 묶음마다 하나씩 순서대로 저장돼 있으므로
 * 각 출근일보다 앞선 휴가일을 그 묶음으로 본다. 개수가 안 맞으면 null. */
export function scheduleRuns(r: Pick<ReportRow, "types" | "value">): [DateStr[], string][] | null {
  const ds = [...new Set(splitReportTypes(r.types).filter(isDateStr))].sort();
  const backs = r.value.split(",").map((s) => s.trim()).filter(Boolean);
  if (!ds.length || !backs.length) return null;
  const out: [DateStr[], string][] = [];
  let i = 0;
  for (const label of backs) {
    const m = /^(\d{1,2})\/(\d{1,2})/.exec(label);
    if (!m || i >= ds.length) return null;
    const y = +ds[i].slice(0, 4);
    let back = makeDate(y, +m[1], +m[2]);
    if (back && back <= ds[i]) back = makeDate(y + 1, +m[1], +m[2]); // 연말 넘김
    if (!back) return null;
    const run: DateStr[] = [];
    while (i < ds.length && ds[i] < back) run.push(ds[i++]);
    if (!run.length) return null;
    out.push([run, label]);
  }
  return i === ds.length ? out : null;
}

/** 그날 일부만 쉬는 휴가 (반차·반반차·외출): 그날도 출근하므로 '출근 예정'을 따로 계산하지 않고 '당일 출근'으로 본다 */
export const PARTIAL_SCHEDULE = ["반차", "반반차", "외출"];
export const isPartialSchedule = (kind: string) => PARTIAL_SCHEDULE.includes(kind.trim());

/** 출근 예정: 이어지는 휴가 묶음마다 그다음 근무일 (하루 종일 쉬는 휴가만. 반차·반반차·외출은 isPartialSchedule) */
export function returnDays(dates: DateStr[], isWorkday: (d: DateStr) => boolean): DateStr[] {
  const ds = [...new Set(dates.filter(isDateStr))].sort();
  const out: DateStr[] = [];
  for (let i = 0; i < ds.length; i++) {
    let next = addDays(ds[i], 1);
    while (!isWorkday(next)) next = addDays(next, 1);
    if (ds[i + 1] === next) continue; // 다음 날도 휴가면 묶음이 이어진다
    out.push(next);
  }
  return out;
}

/** 예전 휴가일정 줄('11/6(금) 외출 16:30~17:30')을 사람·종류·시간별 한 줄(날짜 여러 개)로 정리한다. */
export function tidySchedule(rows: ReportRow[], reportDay: DateStr): ReportRow[] {
  const y = +reportDay.slice(0, 4), rm = +reportDay.slice(5, 7);
  const out: ReportRow[] = [];
  for (const r of rows) {
    if (r.section !== "휴가일정" || r.types || r.title) { out.push(r); continue; }
    const m = LEGACY_SCHEDULE.exec(r.note);
    if (!m) { out.push(r); continue; }
    const mm = +m[1], yy = mm < rm - 6 ? y + 1 : mm > rm + 6 ? y - 1 : y; // 연말·연초 넘김
    const d = makeDate(yy, mm, +m[2]);
    if (!d) { out.push(r); continue; }
    const time = (m[4] ?? "").replace(/\s+/g, "");
    const same = out.find((x) => x.section === "휴가일정" && x.name === r.name && x.title === m[3] && x.detail === time && x.types);
    if (same) same.types = [...splitReportTypes(same.types), d].sort().join(",");
    else out.push({ ...r, title: m[3], types: d, detail: time, note: m[5].trim(), value: "" });
  }
  return dropPastSchedule(out, reportDay);
}

/** 휴가일정에서 지난 날짜(보고일 앞)와 겹쳐 적힌 줄을 뺀다 (2026-11-30). 보고일 당일은 남긴다 (근태현황 '휴가'·휴가 관리에 쓰임).
 *  휴가 관리는 보고일 이후 날짜만 다시 맞추므로, 지난 날짜를 빼도 이미 등록된 휴가는 그대로다. */
function dropPastSchedule(rows: ReportRow[], reportDay: DateStr): ReportRow[] {
  const dated = (r: ReportRow) => r.section === "휴가일정" && splitReportTypes(r.types).some(isDateStr);
  const left = rows.flatMap((r) => {
    if (!dated(r)) return [r];
    const types = [...new Set(splitReportTypes(r.types).filter((d) => isDateStr(d) && d >= reportDay))].sort().join(",");
    return types ? [{ ...r, types }] : [];
  });
  const gone = new Set<number>();
  left.forEach((r, i) => {
    if (!dated(r)) return;
    const ds = splitReportTypes(r.types);
    const j = left.findIndex((x, k) => k !== i && !gone.has(k) && dated(x) && sameSchedule(x, r) && ds.every((d) => splitReportTypes(x.types).includes(d)));
    if (j < 0) return;
    gone.add(i);
    if (!left[j].note.trim()) left[j] = { ...left[j], note: r.note };
  });
  return left.filter((_, i) => !gone.has(i));
}

/** 같은 사람의 같은 휴가 종류(반차·반반차·외출은 시간까지)인 휴가일정 줄인지 */
export function sameSchedule(a: ReportRow, b: ReportRow): boolean {
  return a.name.trim() === b.name.trim() && (a.title.trim() || "휴가") === (b.title.trim() || "휴가")
    && (!isPartialSchedule(a.title) || a.detail.trim() === b.detail.trim());
}

/** 메일 제목·미리보기용 한 줄 요약: '연차 1, 반차 1, 출장 3' */
/** 휴가일정 중 보고일(과 이미 지난 날)은 휴가일정에서 빼고, 보고일 휴가는 근태현황 '휴가'에 올린다 (보고서 그릴 때만, 2026-11-11).
 *  같은 사람·같은 종류가 이미 근태현황에 있으면 다시 올리지 않는다. 남은 날짜가 없으면 휴가일정 줄을 뺀다. */
export function scheduleToday(day: DateStr, rows: ReportRow[]): ReportRow[] {
  const out: ReportRow[] = [];
  const add: ReportRow[] = [];
  for (const r of rows) {
    const ds = r.section === "휴가일정" && r.types ? splitReportTypes(r.types).filter(isDateStr).sort() : [];
    if (!ds.length || !ds.some((d) => d <= day)) { out.push(r); continue; }
    if (ds.includes(day) && r.title) {
      const has = rows.some((x) => x.section === "근태" && x.name === r.name && splitReportTypes(x.types).includes(r.title));
      if (!has) add.push({ ...r, section: "근태", types: r.title, title: r.note.trim(), detail: r.detail, value: "", note: "" });
    }
    const rest = ds.filter((d) => d > day);
    if (!rest.length) continue;
    if (isPartialSchedule(r.title)) { out.push({ ...r, types: rest.join(",") }); continue; }
    // 하루 종일 휴가: 묶음별 출근 예정(value)을 남은 날짜에 맞춰 다시 짝짓는다
    const runs = scheduleRuns(r);
    if (!runs) { out.push({ ...r, types: rest.join(",") }); continue; }
    const keep = runs.map(([run, b]) => [run.filter((d) => d > day), b] as const).filter(([run]) => run.length);
    out.push({ ...r, types: keep.flatMap(([run]) => run).join(","), value: keep.map(([, b]) => b).join(", ") });
  }
  return [...out, ...add];
}

export function summaryText(rows: ReportRow[]): string {
  const counts: Record<string, number> = {};
  for (const r of rows.filter((x) => x.section === "근태")) {
    for (const t of splitReportTypes(r.types)) counts[t] = (counts[t] ?? 0) + 1;
  }
  return [...LEAVE_TYPES, "외근"].filter((t) => t in counts).map((t) => `${t} ${counts[t]}`).join(", ") || "특이사항 없음";
}

/** 전에 간 출장지와 주소 (최근 것부터). 상황판에서 출장지를 고르면 주소가 함께 들어간다. 1·2공장은 뺀다 */
export function placeBook(rows: ReportRow[], max = 300): [place: string, addr: string][] {
  const m = new Map<string, string>();
  const put = (place: string, addr = "") => {
    const p = place.trim();
    if (!p || /^[12]공장$/.test(p)) return;
    const a = addr.trim() || m.get(p) || "";
    m.delete(p);
    m.set(p, a);
  };
  for (const r of [...rows].sort((a, b) => (a.day ?? "").localeCompare(b.day ?? ""))) {
    if (r.section === "휴일근무") put(splitPlaceWork(r.title)[0], noteAddr(r.note));
    else if (r.section === "근태" && ["trip", "edu"].includes(attCat(r.types))) {
      const plan = parsePlan(r.note);
      if (plan) Object.values(plan).forEach((x) => put(x[0], x[2]));
      else put(r.title, noteAddr(r.note));
    }
  }
  return [...m.entries()].reverse().slice(0, max);
}
