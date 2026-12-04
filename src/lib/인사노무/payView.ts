/** 근무 확인부(직원별 근태) 공용 — 화면·인쇄·엑셀이 같이 쓰는 모양과 합계. 서버·브라우저 어디서나. */
import type { Proof } from "./proof";
import { dailyRowCats, rowCats, rowWait } from "./overtimePay";

/** Y = 인정, W = 확인 대기, N = 인정 안 함(검토하고 뺀 것) */
export type PayState = "Y" | "W" | "N";
/** how: proof = 신청서가 필요한 근무, free = 신청서 없이 인정되는 근무, fixed = 여기서 바꾸지 않는 근무(2026-10 이전 등) */
export interface PayItem { kind: string; state: PayState; hours: number; calc: string; how: "proof" | "free" | "fixed"; why?: string }
export interface Pay { reg: number; night: number; items: PayItem[] }

export interface EditRow {
  day: string;
  wd: string;
  status: string;
  clock_in: string;
  in_type: string;
  clock_out: string;
  out_type: string;
  place: string;
  note: string; // 인원
  work: string; // 업무내용 (조출·휴일·출장 등)
  work_ot: string; // 연장 업무내용
  workHint: string; // 하이웍스·보고서의 사유 (업무내용이 비었을 때 회색으로)
  placeHint: string; // 보고서·하이웍스에서 자동으로 채워지는 근무지 (회색 안내)
  noteHint: string;
  inAuto: string; // 자동 계산된 출근 근무형태
  fromRep?: string[]; // 일일 근태 보고서에서 가져온 칸 (파란 글씨)
  outAuto: string; // 자동 계산된 퇴근 근무형태
  leaveInfo?: string; // 휴가 사유·시간
  kinds: string[]; // 근태 구분: 휴가·출장 종류 + 인정된 휴일근무·연장근무·조기출근
  holiday: boolean;
  pubHoliday?: boolean; // 관공서 공휴일 (토요일 연장·휴일 가름)
  daily?: boolean; // 일당제 직원 (settings pay_daily): 칸은 근무시간 + 연장
  edited: string; // 최근 수정 (수정자 MM-DD HH:MM)
  proof?: Proof; // 휴일·연장근무 신청서 확인 (2026-11부터)
  files?: { id: number; fileName: string; type: string }[]; // 그날 첨부 (신청서·증빙)
  pay: Pay; // 근무 시간과 확인할 근무
  repText?: string; // 일일 근태 보고서에 적힌 내용
  mateOut?: Record<string, string>; // 같이 근무한 사람의 그날 퇴근 시각
  std: [string, string]; // 출근·퇴근 기준 시각 (08:30, 17:30)
  tripPlace?: string; // 일일 근태현황에 적힌 출장 근무지
}

export const WORK_KINDS: [kind: string, label: string][] = [["조기출근", "조출"], ["연장근무", "연장"], ["휴일근무", "휴일"]];
export const shortKind = (k: string) => WORK_KINDS.find(([x]) => x === k)?.[1] ?? k;
const isWork = (k: string) => WORK_KINDS.some(([x]) => x === k);

/** 장부 한 줄 */
export interface LedgerRow {
  day: string; wd: string; holiday: boolean; trip: boolean; in: string; out: string; inS: string; outS: string; noOut: boolean;
  leave: string[]; place: string; work: string; mates: string[]; pay: Pay; form: string;
  // inS·outS = 초까지 (한 달 전체·엑셀)
  inStd: string; outStd: string; // 근무형태 시각 (작은 글씨)
  daily?: boolean; // 일당제 직원
  cats: Record<string, number>; // 수당 기준 칸 시간 (연장·휴일·연장야간·휴일야간·휴일심야, 인정한 근무만)
  wait: Record<string, number>; // 확인 대기 시간 (연장·휴일)
}
export const hm = (t: string) => { const m = /^(\d{1,2}):(\d{2})/.exec(t.trim()); return m ? `${m[1].padStart(2, "0")}:${m[2]}` : t.trim(); };
/** 초까지: 08:21:17 (초가 없는 직접 입력 시각은 그대로) */
export const hms = (t: string) => { const m = /^(\d{1,2}):(\d{2})(:\d{2})?/.exec(t.trim()); return m ? `${m[1].padStart(2, "0")}:${m[2]}${m[3] ?? ""}` : t.trim(); };
export const num = (h: number) => (h ? (Math.round(h * 10) / 10).toFixed(1) : "");
const FULL = ["연차", "월차", "공가", "경조휴가", "병가"];
export const noOutOf = (r: EditRow, today: string) => !!r.clock_in && !r.clock_out && (!today || r.day < today) && !r.kinds.some((k) => FULL.includes(k));

/** 신청서 칸: 확인할 근무가 있는 날만 */
export const formOf = (r: EditRow) => {
  if (!r.pay.items.length) return "";
  const on = r.pay.items.filter((x) => x.state !== "N");
  if (!on.length) return "미인정";
  const f = on.filter((x) => x.how === "proof");
  if (!f.length) return "불필요";
  const got = f.every((x) => x.state === "Y") || (r.files ?? []).some((a) => f.some((x) => x.kind === a.type));
  return got ? "있음" : "없음";
};
/** 근무지 고르기: 1공장·2공장·출장 (출장은 일일 근태현황의 근무지) */
export const FACTORIES = ["1공장", "2공장"];
export const isTripRow = (r: { kinds: string[]; place: string }) => r.kinds.includes("출장") || r.place.trim().startsWith("출장");
/** 근무형태에 적힌 시각, 없으면 평일은 기준 시각 */
const stdTime = (label: string, std: string, holiday: boolean) => { const m = /(\d{1,2}):(\d{2})/.exec(label); return m ? `${m[1].padStart(2, "0")}:${m[2]}` : holiday ? "" : std; };
/** 작은 시각을 직접 적는 칸 (2026-12-01): 평일은 (07:30), 휴일은 휴일(07:30) 꼴로 근무형태에 저장한다. 휴일근무는 이 시각으로 시간을 센다 */
export const STD_RE = /^(?:휴일)?\((\d{1,2}:\d{2})\)$/;
const typedStd = (label: string) => STD_RE.exec(label.trim())?.[1] ?? "";
export const stdLabel = (t: string, holiday: boolean) => (holiday ? (t ? `휴일(${t})` : "휴일") : t ? `(${t})` : "");
/** 730·0730·7:30 → 07:30 (빈칸은 "", 틀리면 null) */
export const parseStd = (v: string) => { const t = v.trim(); if (!t) return ""; const m = /^(\d{1,2}):?(\d{2})$/.exec(t); return m && +m[1] < 24 && +m[2] < 60 ? `${m[1].padStart(2, "0")}:${m[2]}` : null; };
/** 작은 시각을 적을 수 있는 칸: 휴가가 없고 시각이 찍힌 날 중 정규 근무가 8시간이 안 되는 평일과 휴일. 조출·연장이 적힌 쪽은 그 시각을 쓴다 */
export function canStd(r: EditRow, side: "in" | "out"): boolean {
  const label = side === "in" ? r.in_type || r.inAuto : r.out_type || r.outAuto;
  if (!(side === "in" ? r.clock_in : r.clock_out).trim() || /^(조출|연장)/.test(label)) return false;
  if (r.pay.items.some((x) => x.kind === (side === "in" ? "조기출근" : "연장근무"))) return false;
  if (r.kinds.some((k) => !isWork(k) && k !== "출장")) return false;
  return r.holiday || r.pay.reg < 8;
}
/** 휴가 날 업무내용에 시간만 적힌 것((1시간), 15:30~17:30)은 보이지 않는다 */
export const ONLY_TIME = /^\(?\s*(\d{1,2}:\d{2}\s*~\s*\d{1,2}:\d{2}|\d+(\.\d+)?\s*시간)\s*\)?$/;
export function toLedger(r: EditRow, mates: string[], today: string): LedgerRow {
  const work = r.pay.items.some((x) => x.state === "Y");
  return { day: r.day, wd: r.wd, holiday: r.holiday, trip: isTripRow(r), in: hm(r.clock_in), out: hm(r.clock_out), inS: hms(r.clock_in), outS: hms(r.clock_out), noOut: noOutOf(r, today),
    leave: r.kinds.filter((k) => !isWork(k) && k !== "출장"), place: r.place.trim(), work: ONLY_TIME.test(r.work.trim()) ? "" : r.work.trim(), mates, pay: r.pay, form: formOf(r),
    // 작은 시각: 인정된 조출·연장·휴일근무가 있는 날의 근무형태 시각, 또는 직접 적은 시각
    daily: r.daily, cats: r.daily ? dailyRowCats(r) : rowCats(r), wait: rowWait(r) as Record<string, number>,
    inStd: !r.clock_in ? "" : work ? stdTime(r.in_type || r.inAuto, r.std[0], r.holiday) : typedStd(r.in_type), outStd: !r.clock_out ? "" : work ? stdTime(r.out_type || r.outAuto, r.std[1], r.holiday) : typedStd(r.out_type) };
}
/** 일당제 직원은 토·일·휴일의 하루 근무(휴일근무·토요일 연장근무) 인정 표시를 숨긴다 — 근무시간 칸으로 보이므로 (2026-12-04) */
export const hideDailyItem = (r: { daily?: boolean; wd: string; holiday: boolean }, kind: string) =>
  !!r.daily && (kind === "휴일근무" || (kind === "연장근무" && (r.wd === "토" || r.wd === "일" || r.holiday)));
/** 인쇄·엑셀: 인정한 근무만 남긴다 */
export const onlyApproved = (l: LedgerRow): LedgerRow => {
  const items = l.pay.items.filter((x) => x.state === "Y");
  const hide = l.holiday && !items.length; // 인정하지 않은 휴일근무의 작은 시각은 빼고
  return { ...l, wait: {}, ...(hide ? { inStd: "", outStd: "" } : {}), pay: { ...l.pay, items, night: items.length ? l.pay.night : 0 }, form: items.length ? l.form : "" };
};

type WithPay = { pay: Pay };
/** 종류별 시간 합 */
export const sumKind = (rows: WithPay[], kind: string, state: PayState = "Y") => rows.reduce((t, r) => t + r.pay.items.filter((x) => x.kind === kind && x.state === state).reduce((s, x) => s + x.hours, 0), 0);
export const cntKind = (rows: WithPay[], kind: string, state: PayState = "Y") => rows.reduce((t, r) => t + r.pay.items.filter((x) => x.kind === kind && x.state === state).length, 0);
/** 야간은 인정한 근무가 있는 날만 */
export const nightOf = (rows: WithPay[]) => rows.reduce((t, r) => t + (r.pay.items.some((x) => x.state === "Y") ? r.pay.night : 0), 0);
export const nightCnt = (rows: WithPay[]) => rows.filter((r) => r.pay.night > 0 && r.pay.items.some((x) => x.state === "Y")).length;
/** 일요일에 시작하는 주로 나눈다 (그 달 안의 날만) */
export function weeksOf<T extends { wd: string }>(rows: T[]): T[][] {
  const out: T[][] = [];
  rows.forEach((r, i) => { if (!i || r.wd === "일") out.push([]); out[out.length - 1].push(r); });
  return out;
}
/** 한 주의 근로시간 = 정규 시간 + 인정한 조출·연장·휴일 */
export const weekHours = (rows: WithPay[]) => rows.reduce((t, r) => t + r.pay.reg, 0) + WORK_KINDS.reduce((t, [k]) => t + sumKind(rows, k), 0);

// ------------------------------------------------------------ 확인 완료(마감)
export const CLOSE_KEY = "person_close";
export interface CloseStep { by: string; at: string }
/** staff = 직원 확인 (2026-12-01, 전에는 급여 반영 pay). 관리자가 대신 누르고 그 직원 이름이 남는다 */
export interface Close { own?: CloseStep; team?: CloseStep; staff?: CloseStep }
export const CLOSE_STEPS: [keyof Close, string][] = [["own", "담당 확인"], ["team", "팀장 확인"], ["staff", "직원 확인"]];
export const closeKey = (emp: string, month: string) => `${emp}|${month}`;
