/** 직원별 시트 분할과 엑셀/ZIP 파일 만들기 (관리팀 수작업 양식과 같은 모양). 서버 전용. */
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { type DayRow, splitTypes, workTypeIn, workTypeOut } from "./analytics";
import { ruleFor, type WorkRule } from "../config";
import type { CapsRecord } from "./loader";
import { hhmm, type Ts, tsHM, tsTime } from "../time";

const INVALID_SHEET_CHARS = /[[\]:*?/\\]/g;
const INVALID_FILE_CHARS = /[<>:"/\\|?*]/g;
const HEADER_FILL = "FFDDEBF7";
const WARN_FILL = "FFFCE4D6";
const LEAVE_FILL = "FFE2EFDA";
const BLANK_FILL = "FFEDEDED";
const MISSING_FILL = "FFFFF2CC";
const LINK_COLOR = "FF0563C1";
const TAB_COLORS = ["FF5B9BD5", "FF70AD47", "FFFFC000", "FFED7D31", "FFA5A5A5", "FF7030A0", "FF00B0A0", "FFC00000"];

export const SHEET_COLUMNS = ["요일", "발생일자", "발생시각", "이름", "근무형태", "모드", "인증", "근무지", "비고", "확인"];
export const RAW_COLUMNS = ["요일", "발생일자", "발생시각", "이름", "근무형태", "모드", "인증", "근무지", "비고"];
export const SUMMARY_COLUMNS = ["직원", "부서", "출근일수", "평균출근", "평균퇴근", "평균체류(h)", "지각", "조퇴",
  "기록 없음", "태그 누락", "휴일근무", "휴가사용(일)", "출장·교육"];
export const EXCEPTION_COLUMNS = ["부서", "직원", "일자", "요일", "구분", "출근", "퇴근", "근태"];
const PLACE_TYPES = new Set(["출장", "외근", "교육"]);
/** 휴가 종류: 시간은 근무형태에, 사유는 비고에 (근무지에는 넣지 않음) */
const LEAVE_TYPES = new Set(["연차", "월차", "반차", "반반차", "외출", "공가", "경조휴가", "병가", "포상"]);
const LEAVE_TEXT = /^(연차|월차|반차|반반차|외출|공가|경조|병가|포상)/;
const TIME_RANGE = /^\d{1,2}:\d{2}\s*~\s*\d{1,2}:\d{2}$/;
// 관리팀이 확인해야 하는 상태
const EXCEPTION_STATUSES = new Set(["지각", "조퇴", "지각·조퇴", "기록 없음", "출근 기록 없음", "퇴근 기록 없음"]);

export type SheetRow = string[]; // SHEET_COLUMNS 순서
export type RowKind = "blank" | "leave" | "missing" | "warn" | "";

/** 행 색 구분 (화면·엑셀 공통): 기록 없음 회색, 연차·공가 등 초록, 태그 누락 노랑, 지각·조퇴 주황 */
export function rowKind(r: SheetRow): RowKind {
  const time = r[SHEET_COLUMNS.indexOf("발생시각")];
  const check = r[SHEET_COLUMNS.indexOf("확인")];
  if (!time) return "blank";
  if (!/^\d/.test(time)) return "leave";
  if (check.includes("기록 없음")) return "missing";
  if (check.includes("지각") || check.includes("조퇴")) return "warn";
  return "";
}

/** 엑셀 시트 이름 규칙(31자, 특수문자 금지, 중복 불가)에 맞게 바꾼다. */
export function safeSheetName(name: string, used: Set<string>): string {
  const base = (String(name).replace(INVALID_SHEET_CHARS, "_").replace(/^['\s]+|['\s]+$/g, "") || "Sheet").slice(0, 31);
  let candidate = base;
  for (let i = 2; used.has(candidate.toLowerCase()); i++) {
    const suffix = `_${i}`;
    candidate = base.slice(0, 31 - suffix.length) + suffix;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

const oneLine = (text: string) => String(text).split(/\s+/).filter(Boolean).join(" ");

/** 근무형태 자동 표기. 수작업 시트처럼 특이한 날만 적는다 (rule.labelAll이면 모든 행). */
export function workTypeLabel(kind: "출근" | "퇴근", t: Ts, holiday: boolean, filled: boolean, rule: WorkRule): string {
  if (filled) return `정상${kind}(${hhmm(kind === "출근" ? rule.start : rule.end)})`; // 하이웍스로 채운 출장·교육 시각
  if (holiday) return kind === "출근" ? workTypeIn(t, true, rule) : workTypeOut(t, true, rule);
  const label = kind === "출근" ? workTypeIn(t, false, rule) : workTypeOut(t, false, rule);
  return label.startsWith("연장") || rule.labelAll ? label : "";
}

/** '구분': 그날의 판정 (태그 누락이면 찍힌 쪽의 지각·조퇴와 마지막 태그도 적는다). */
function verdict(d: DayRow): string[] {
  if (d.status === "정상" || d.status === "휴일근무") return [];
  if (d.status === "퇴근 기록 없음") {
    const last = d.lastTag !== null && d.in !== null && d.lastTag > d.in;
    return [...(d.late ? ["지각"] : []), last ? `퇴근 기록 없음(마지막 태그 ${tsHM(d.lastTag!)})` : d.status];
  }
  if (d.status === "출근 기록 없음" && d.early) return ["조퇴", d.status];
  return [d.status];
}

/** 확인이 필요한 날을 직원 순서·날짜순으로 모은 목록 (EXCEPTION_COLUMNS 순서). */
export function exceptionRows(days: DayRow[], employees: string[]): string[][] {
  return employees.flatMap((emp) => days.filter((d) => d.emp === emp && EXCEPTION_STATUSES.has(d.status))
    .sort((a, b) => (a.day < b.day ? -1 : 1))
    .map((d) => [d.dept, emp, d.day, d.wd, verdict(d).join(", "), d.in === null ? "" : tsHM(d.in),
      d.out === null ? "" : tsHM(d.out), [d.leave, oneLine(d.leaveContent)].filter(Boolean).join(": ")]));
}

/** 한 직원의 일별 근태표 -> 날짜별 출근 1줄 + 퇴근 1줄 (기록 없는 날은 1줄). */
export function employeeRows(days: DayRow[], rule: WorkRule): SheetRow[] {
  const out: SheetRow[] = [];
  for (const d of [...days].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))) {
    const types = splitTypes(d.leave);
    const content = d.leaveContent;
    // 쉬는 날(토요일)의 연장근무는 휴일근무처럼 근무지를 적는다 (2026-12-07 토요일 = 연장)
    const dayWork = (t: string) => t === "휴일근무" || (d.holiday && t === "연장근무");
    const place = types.some((t) => PLACE_TYPES.has(t) || dayWork(t)) ? oneLine(content.split("\n")[0]) : "";
    const mates = d.mates.replaceAll(", ", "\n");
    const leaveTypes = types.filter((t) => LEAVE_TYPES.has(t));
    const otherTypes = types.filter((t) => !PLACE_TYPES.has(t) && !dayWork(t) && !LEAVE_TYPES.has(t)); // 평일 연장근무 등
    const otherNote = otherTypes.length
      ? content ? `${otherTypes.join(", ")}: ${oneLine(content)}` : otherTypes.join(", ")
      : "";
    // 휴가: 확인 칸에는 종류만, 시간은 근무형태('반차(13:30)'), 사유는 비고에
    const note = mates || [otherNote, d.leaveReason].filter(Boolean).join(" / ");
    const check = verdict(d);
    check.push(...types.filter((t) => !check.includes(t) && t !== "휴일근무"));
    const checkText = check.join(", ");
    // 휴가 날 근무지에 적힌 휴가 글(외출, 개인사유, 16:30~17:30 등)은 뺀다 (사유는 비고로)
    const noLeave = (v: string | null) => {
      if (v === null || !leaveTypes.length) return v;
      const t = v.trim();
      return t && (LEAVE_TEXT.test(t) || TIME_RANGE.test(t) || content.includes(t)) ? "" : v;
    };
    const ovPlace = noLeave(d.ovPlace), ovNote = d.ovNote;

    if (d.status === "기록 없음") { // 기록이 전혀 없는 날: 날짜·요일과 사유만 적는다
      out.push([d.wd, d.day, "", "", "", "", "", ovPlace ?? "", ovNote ?? "", checkText]);
      continue;
    }
    if (d.in === null && d.out === null) {
      out.push([d.wd, d.day, d.status, "", "", "", "", ovPlace ?? place, ovNote ?? note, checkText]);
      continue;
    }
    for (const kind of ["출근", "퇴근"] as const) {
      const t = kind === "출근" ? d.in : d.out;
      if (t === null) continue;
      const rec = kind === "출근" ? d.inRec : d.outRec;
      const src = kind === "출근" ? d.inSrc : d.outSrc;
      let name: string, auth: string, rawWt: string, rawPlace: string, rawNote: string;
      if (rec) [name, auth, rawWt, rawPlace, rawNote] = [rec.name, rec.auth, rec.workType, rec.place, rec.note];
      else [name, auth, rawWt, rawPlace, rawNote] = [d.emp, src || "하이웍스", "", "", ""]; // 하이웍스로 채웠거나 웹에서 기입한 시각
      const filled = src === "하이웍스";
      let wt = kind === "출근" ? d.ovInType : d.ovOutType;
      if (wt === null && kind === "퇴근" && types.includes("연장근무")) {
        const m = /~\s*(\d{1,2}):(\d{2})/.exec(content);
        if (m) wt = `연장(${m[1].padStart(2, "0")}:${m[2]})`;
      }
      // 직접 고친 값 > 휴가 시각(반차(13:30)) > 캡스 원본 > 자동 (직원별 근무 기준 반영)
      if (wt === null) wt = (kind === "출근" ? d.leaveIn : d.leaveOut) || rawWt || workTypeLabel(kind, t, d.holiday, filled, ruleFor(rule, d.emp));
      out.push([d.wd, d.day, tsTime(t), name, wt, kind, auth, ovPlace ?? (rawPlace || place),
        ovNote ?? (rawNote || note), checkText]);
    }
  }
  return out;
}

/** 캡스 원본과 같은 열 구성의 전체 기록. */
export function rawRows(records: CapsRecord[]): string[][] {
  return records.map((r) => [r.wd, r.day, tsTime(r.ts), r.name || r.emp, r.workType, r.mode, r.auth, r.place, r.note]);
}

type Value = string | number | null;

function autofit(ws: ExcelJS.Worksheet, minRow = 1): void {
  const widths = new Map<number, number>();
  ws.eachRow((row, r) => {
    if (r < minRow) return;
    row.eachCell((cell, c) => {
      if (cell.value === null || cell.value === undefined) return;
      const len = Math.max(...cell.text.split("\n").map((l) => l.length));
      widths.set(c, Math.max(widths.get(c) ?? 2, len));
    });
  });
  for (let c = 1; c <= ws.columnCount; c++) ws.getColumn(c).width = Math.min(Math.max((widths.get(c) ?? 2) * 1.7, 6), 45);
}

function styleHeader(ws: ExcelJS.Worksheet, row: number): void {
  ws.getRow(row).eachCell((cell) => {
    cell.font = { bold: true };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_FILL } };
    cell.alignment = { horizontal: "center" };
  });
}

function writeTable(ws: ExcelJS.Worksheet, header: string[], rows: Value[][], startRow = 1, startCol = 1): void {
  [header, ...rows].forEach((vals, i) => {
    const row = ws.getRow(startRow + i);
    vals.forEach((v, j) => {
      if (v !== null && v !== "") row.getCell(startCol + j).value = v;
    });
  });
}

/** 시트로 이동하는 링크 (값은 그대로 보이고 누르면 이동). */
function setLink(cell: ExcelJS.Cell, text: string, sheet: string): void {
  const q = (s: string) => s.replaceAll('"', '""');
  cell.value = { formula: `HYPERLINK("#'${q(sheet.replaceAll("'", "''"))}'!A1","${q(text)}")`, result: text };
  cell.font = { color: { argb: LINK_COLOR }, underline: true };
}

function writeEmployeeSheet(ws: ExcelJS.Worksheet, title: string, rows: SheetRow[]): void {
  // 수작업 양식: B2 제목, B4 헤더, B5부터 데이터
  writeTable(ws, SHEET_COLUMNS, rows, 4, 2);
  const t = ws.getCell(2, 2);
  t.value = title;
  t.font = { bold: true, size: 13 };
  styleHeader(ws, 4);
  const fills = { blank: BLANK_FILL, leave: LEAVE_FILL, missing: MISSING_FILL, warn: WARN_FILL };
  rows.forEach((r, i) => {
    const kind = rowKind(r);
    if (!kind) return;
    const fill = fills[kind];
    for (let c = 2; c < 2 + SHEET_COLUMNS.length; c++) {
      ws.getCell(5 + i, c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: fill } };
    }
  });
  ws.views = [{ state: "frozen", xSplit: 2, ySplit: 4 }];
  autofit(ws, 4);
}

export interface WorkbookInput {
  records: CapsRecord[];
  days: DayRow[];
  employees: string[];
  rule: WorkRule;
  summary?: Value[][] | null; // SUMMARY_COLUMNS 순서
  label?: string;
  includeRaw?: boolean;
  first?: (wb: ExcelJS.Workbook, used: Set<string>) => void; // 맨 앞에 넣을 시트 (근무 확인부)
}

/** [N월 전체] + [요약] + [확인 필요] + 직원별 시트 엑셀. 요약·확인 필요의 직원 이름을 누르면 그 시트로 간다. */
export async function buildWorkbook(
  { records, days, employees, rule, summary = null, label = "", includeRaw = true, first }: WorkbookInput,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const used = new Set<string>();
  first?.(wb, used);
  // 링크를 걸 수 있게 시트 이름을 먼저 정한다
  const rawName = includeRaw ? safeSheetName(`${label} 전체`.trim(), used) : "";
  const summaryName = summary?.length ? safeSheetName("요약", used) : "";
  const exceptions = summaryName ? exceptionRows(days, employees) : [];
  const exceptionName = exceptions.length ? safeSheetName("확인 필요", used) : "";
  const staff = employees.filter((emp) => days.some((x) => x.emp === emp));
  const sheetOf = new Map(staff.map((emp) => [emp, safeSheetName(emp, used)]));
  const linkNames = (ws: ExcelJS.Worksheet, col: number, names: string[]) => names.forEach((n, i) => {
    const sheet = sheetOf.get(n);
    if (sheet) setLink(ws.getCell(i + 2, col), n, sheet);
  });
  const listSheet = (ws: ExcelJS.Worksheet, header: string[], rows: Value[][], freezeCols: number, nameCol: number) => {
    writeTable(ws, header, rows);
    ws.views = [{ state: "frozen", xSplit: freezeCols, ySplit: 1 }];
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: header.length } };
    styleHeader(ws, 1);
    linkNames(ws, nameCol, rows.map((r) => String(r[nameCol - 1])));
    autofit(ws);
  };

  if (includeRaw) {
    const ws = wb.addWorksheet(rawName);
    writeTable(ws, RAW_COLUMNS, rawRows(records));
    ws.views = [{ state: "frozen", ySplit: 1 }];
    styleHeader(ws, 1);
    autofit(ws);
  }
  if (summary?.length) listSheet(wb.addWorksheet(summaryName), SUMMARY_COLUMNS, summary, 1, 1);
  if (exceptions.length) listSheet(wb.addWorksheet(exceptionName), EXCEPTION_COLUMNS, exceptions, 2, 2);
  const depts = [...new Set(days.map((x) => x.dept))];
  for (const emp of staff) {
    const d = days.filter((x) => x.emp === emp);
    const title = `${d[0].dept} ${emp}`.trim();
    const ws = wb.addWorksheet(sheetOf.get(emp)!, {
      properties: { tabColor: { argb: TAB_COLORS[depts.indexOf(d[0].dept) % TAB_COLORS.length] } },
    });
    writeEmployeeSheet(ws, title, employeeRows(d, rule));
    if (summaryName) setLink(ws.getCell(1, 2), "← 요약", summaryName);
  }
  if (!used.size) { // 빈 통합문서 방지
    writeTable(wb.addWorksheet("안내"), ["안내"], [["선택한 조건에 맞는 기록이 없습니다."]]);
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** 직원 한 명당 엑셀 파일 하나씩 묶은 ZIP. */
export async function buildZip(records: CapsRecord[], days: DayRow[], employees: string[], rule: WorkRule,
  label = "", first?: (emp: string) => WorkbookInput["first"]): Promise<Buffer> {
  const zip = new JSZip();
  const used = new Set<string>();
  for (const emp of employees) {
    if (!days.some((d) => d.emp === emp)) continue;
    let fname = `${label} ${emp}`.trim().replace(INVALID_FILE_CHARS, "_");
    while (used.has(fname.toLowerCase())) fname += "_";
    used.add(fname.toLowerCase());
    const data = await buildWorkbook({
      records: records.filter((r) => r.emp === emp), days, employees: [emp], rule, label, includeRaw: false, first: first?.(emp),
    });
    zip.file(`${fname}.xlsx`, data);
  }
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
