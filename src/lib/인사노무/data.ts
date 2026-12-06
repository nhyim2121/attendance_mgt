/** 여러 화면이 함께 쓰는 데이터(공용 저장소)와 기간·부서 필터. 서버 전용. */
import "server-only";
import { approvalsToLeaves } from "./approvals";
import { cache } from "react";
import { buildDays, type DayRow, isHoliday } from "./analytics";
import { DEFAULT_RULE, HOLIDAYS_2026, type Holidays, type WorkRule } from "../config";
import { mergeLeaves, rankMap } from "./daily";
import { activeNames, asOf, applyEmployees, applyRoster, type Employee, employment, isEmployed, seedFrom } from "./employees";
import { dedupeLeaves, type Leave, type RosterRow, sortLeaves } from "./hiworks";
import { leaveKey } from "./leave";
import { carryAdjusts } from "./leaveBook";
import type { CapsRecord } from "./loader";
import * as store from "../store";
import { addDays, type DateStr, daysInMonth } from "../time";
import { type Adjust, DEFAULT_POLICY, expandVacations, type LeavePolicy, type Vacation } from "./vacation";

// ---------------------------------------------------------------- 공용 설정
interface RuleSetting {
  start: string; end: string; grace_min: number; workdays: number[]; overtime_min: number; round_min: number;
  label_all: boolean;
}
/** 설정 'emp_rules': 직원 이름 -> 근무 요일(월=0)·시각("08:30") 예외 */
interface EmpRuleSetting { workdays?: number[]; start?: string; end?: string; note?: string; noProof?: string[] }

const toMin = (s: string) => +s.slice(0, 2) * 60 + +s.slice(3, 5);
const toHM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export function ruleToSetting(r: WorkRule): RuleSetting {
  return {
    start: toHM(r.start), end: toHM(r.end), grace_min: r.graceMin, workdays: r.workdays, overtime_min: r.overtimeMin,
    round_min: r.roundMin, label_all: r.labelAll,
  };
}

export const getRule = cache(async (): Promise<WorkRule> => {
  const [d, emp] = await Promise.all([
    store.getSetting<RuleSetting | null>("rule", null),
    store.getSetting<Record<string, EmpRuleSetting>>("emp_rules", {}),
  ]);
  // 직원별 예외 (예: 일학습병행 도제 수·목·금 08:30~16:30)
  const byEmp = Object.fromEntries(Object.entries(emp ?? {}).map(([n, e]) => [n, {
    workdays: e.workdays, start: e.start ? toMin(e.start) : undefined, end: e.end ? toMin(e.end) : undefined, note: e.note, noProof: e.noProof,
  }]));
  if (!d) return { ...DEFAULT_RULE, byEmp };
  return {
    start: toMin(d.start), end: toMin(d.end), graceMin: d.grace_min, workdays: d.workdays,
    overtimeMin: d.overtime_min, roundMin: d.round_min, labelAll: d.label_all, byEmp,
  };
});

export const getHolidays = cache(async (): Promise<Holidays> =>
  store.getSetting<Holidays>("holidays", HOLIDAYS_2026));

export const getLeavePolicy = cache(async (): Promise<LeavePolicy> =>
  ({ ...DEFAULT_POLICY, ...(await store.getSetting<Partial<LeavePolicy>>("leave_policy", {})) }));

// ---------------------------------------------------------------- 기본 데이터
export interface Base {
  fileRoster: RosterRow[];
  employees: Employee[];
  roster: RosterRow[]; // 직원 명부가 있으면 그것, 없으면 근태현황 파일의 '명단'
  leaves: Leave[]; // 근태현황 파일 + 사이트 일일 보고서 (보고서가 있는 날은 보고서 우선) + 휴가 관리에서 등록한 휴가
  vacations: Vacation[];
  overrides: Awaited<ReturnType<typeof store.loadOverrides>>;
  months: store.MonthInfo[];
}

export const loadBase = cache(async (): Promise<Base> => {
  const [fileRoster, fileLeaves, reportRows, reportDays, overrides, months, vacations, rule, holidays, approvals, hidden] = await Promise.all([
    store.loadRoster(), store.loadLeaves(), store.loadReportRows(), store.reportDays(), store.loadOverrides(),
    store.recordMonths(), store.loadVacations(), getRule(), getHolidays(), store.loadApprovals(), store.loadHiddenLeaves(),
  ]);
  let employees = await store.loadEmployees();
  if (!employees.length && fileRoster.length) {
    // 직원 명부가 비어 있으면 근태현황 '명단'으로 한 번 채운다
    await store.saveEmployees(seedFrom(fileRoster, rankMap(fileLeaves, reportRows)), "자동(명단)");
    employees = await store.loadEmployees();
  }
  const roster = employees.length ? employees.map((e) => ({ ord: e.ord, dept: e.dept, name: e.name })) : fileRoster;
  const registered = expandVacations(vacations, (d) => !isHoliday(d, rule, holidays));
  // 하이웍스 결재(결재완료만)는 먼저 두어, 같은 날·사람·종류가 근태현황 파일·보고서에도 있으면 그쪽 내용을 쓴다.
  // 결재완료된 '휴가 취소'는 어느 자료에서 왔든 같은 날·사람·종류의 휴가를 뺀다.
  const appr = approvalsToLeaves(approvals, (d) => !isHoliday(d, rule, holidays));
  // 연차 현황 '내역'에서 지운 기록은 뺀다 (휴가 등록으로 넣은 것은 등록 자체를 고치므로 해당 없음)
  const hide = new Set(hidden.map(leaveKey));
  const outside = [...appr.leaves, ...mergeLeaves(fileLeaves, reportRows, reportDays, Object.keys(holidays))].filter((l) => !hide.has(leaveKey(l)));
  const leaves = sortLeaves(dedupeLeaves([...outside, ...registered], "last"))
    .filter((l) => !appr.cancels.has(`${l.day}|${l.name}|${l.type}`));
  return { fileRoster, employees, roster, leaves, vacations, overrides, months };
});

/** 연차 조정 + 자동 이월(입사 다음 해로 넘어가는 월차). 연차 숫자를 계산하는 화면은 모두 이것을 쓴다 */
export async function bookAdjusts(fy: number): Promise<Adjust[]> {
  const adjusts = await store.loadAdjusts();
  if (fy < 2027) return adjusts;
  const [base, policy, prev] = await Promise.all([loadBase(), getLeavePolicy(), store.loadLeaveStatus(fy - 1)]);
  return [...adjusts, ...carryAdjusts(base.employees, base.leaves, adjusts, fy, policy, prev)];
}

/** 기간의 캡스 기록에 명단 부서·명부 이름을 반영한다. */
export async function getRecords(from?: DateStr, to?: DateStr): Promise<CapsRecord[]> {
  const base = await loadBase();
  return applyEmployees(applyRoster(await store.loadRecords(from, to), base.fileRoster), base.employees);
}

/** 입사일 전·퇴사일 뒤의 기록을 뺀다 (명부에 날짜가 없으면 그대로). */
export function onlyEmployed(records: CapsRecord[], emps: Employee[]): CapsRecord[] {
  const spans = employment(emps);
  if (!spans.size) return records;
  return records.filter((r) => isEmployed(spans.get(r.name), r.day));
}

/** 직원 명부에 있는 사람의 재직 기간 기록과 일별 근태 (명부가 없으면 전체). */
export async function rosterDays(from: DateStr, to: DateStr): Promise<{ records: CapsRecord[]; days: DayRow[] }> {
  const base = await loadBase();
  let records = await getRecords(from, to);
  if (base.roster.length) {
    const names = new Set(base.roster.map((r) => r.name));
    records = onlyEmployed(records.filter((r) => names.has(r.name)), base.employees);
  }
  return { records, days: records.length ? await computeDays(records, await getRule()) : [] };
}

/** 필터된 기간 안의 하이웍스 근태만. */
export function leavesIn(leaves: Leave[], records: CapsRecord[]): Leave[] {
  if (!records.length) return leaves;
  const lo = records[0].day, hi = records.reduce((a, r) => (r.day > a ? r.day : a), lo);
  return leaves.filter((l) => l.day >= lo && l.day <= hi);
}

export async function computeDays(records: CapsRecord[], rule: WorkRule): Promise<DayRow[]> {
  const [base, holidays] = await Promise.all([loadBase(), getHolidays()]);
  return buildDays(records, leavesIn(base.leaves, records), rule, holidays, base.overrides,
    new Map(base.employees.map((e) => [e.name, e.dept])));
}

/** 파일 이름·시트 이름에 쓸 기간 표시 (한 달이면 '9월'). */
export function periodLabel(records: CapsRecord[]): string {
  if (!records.length) return "";
  const days = records.map((r) => r.day);
  const lo = days.reduce((a, b) => (b < a ? b : a)), hi = days.reduce((a, b) => (b > a ? b : a));
  if (lo.slice(0, 7) === hi.slice(0, 7)) return `${+lo.slice(5, 7)}월`;
  return `${lo.slice(5).replace("-", ".")}~${hi.slice(5).replace("-", ".")}`;
}

/** 기준일에 재직 중인 직원 [(직원, 부서)] (명부 순서). 명부가 없으면 최근 60일 출입자. */
export async function staffOn(day: DateStr, records: CapsRecord[]): Promise<[string, string][]> {
  const { employees } = await loadBase();
  if (employees.length) {
    // 부서도 그날 기준 (보직 이동 반영)
    const dept = new Map(employees.map((e) => [e.name, asOf(e, day).dept]));
    return activeNames(employees, day, day).map((n) => [n, dept.get(n) ?? ""]);
  }
  const lo = addDays(day, -60);
  const seen = new Map<string, string>();
  for (const r of records) if (r.day >= lo && r.day <= day && !seen.has(r.emp)) seen.set(r.emp, r.dept);
  return [...seen];
}

// ---------------------------------------------------------------- 필터 (주소의 ?month=&from=&to=&dept=&all=)
export type SearchParams = Record<string, string | string[] | undefined>;

export interface Filter {
  month: string | null; // 'YYYY-MM', 직접 선택이면 null
  from: DateStr;
  to: DateStr;
  depts: string[];
  onlyRoster: boolean;
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseFilter(sp: SearchParams, months: store.MonthInfo[]): Filter | null {
  if (!months.length) return null;
  const first = months[0].first_day, last = months[months.length - 1].last_day;
  const want = one(sp.month);
  const depts = one(sp.dept).split(",").filter(Boolean);
  const onlyRoster = one(sp.all) !== "1";
  if (want === "custom") {
    let from = one(sp.from) || first, to = one(sp.to) || last;
    if (from > to) [from, to] = [to, from];
    return { month: null, from, to, depts, onlyRoster };
  }
  const month = months.some((m) => m.month === want) ? want : months[months.length - 1].month;
  return { month, from: `${month}-01`, to: `${month}-${String(daysInMonth(month)).padStart(2, "0")}`, depts, onlyRoster };
}

export interface Filtered {
  filter: Filter;
  all: CapsRecord[]; // 기간 안 전체 기록 (명단 밖 출입자 확인용)
  records: CapsRecord[]; // 필터 적용
  depts: string[]; // 고를 수 있는 부서
}

/** 기간·부서·명단 필터를 적용한 기록. 기록이 하나도 없으면 null. */
export async function filteredRecords(sp: SearchParams): Promise<Filtered | null> {
  const base = await loadBase();
  const filter = parseFilter(sp, base.months);
  if (!filter) return null;
  const all = await getRecords(filter.from, filter.to);
  let out = all;
  if (filter.onlyRoster && base.roster.length) {
    const names = new Set(base.roster.map((r) => r.name));
    out = onlyEmployed(out.filter((r) => names.has(r.name)), base.employees);
  }
  const depts = [...new Set(out.map((r) => r.dept).filter(Boolean))].sort();
  if (filter.depts.length) out = out.filter((r) => filter.depts.includes(r.dept));
  return { filter, all, records: out, depts };
}
