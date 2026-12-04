/** 근무 확인부 엑셀 시트: 화면의 [한 달 전체]·인쇄와 같은 칸·색·주 합계 (A4 세로 한 장). 서버 전용. */
import type ExcelJS from "exceljs";
import { type Close, CLOSE_STEPS, type LedgerRow, nightOf, sumKind, weekHours, weeksOf, WORK_KINDS } from "./payView";
import { CAT_KEYS } from "./overtimePay";

const COLOR: Record<string, string> = { 조출: "FF2A78C8", 연장: "FF0C3994", 휴일: "FFD8322F" };
const HEAD = "FFEEF3FC", TRIP = "FFDFE9FB", RED = "FFD8322F", BLUE = "FF2F62C4", GRAY = "FF5C677D";
const thin = { style: "thin" as const, color: { argb: "FFD5DEEE" } }, thick = { style: "medium" as const, color: { argb: "FF0C3994" } };
const fill = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb } });
const CAT_COLOR: Record<string, string> = { 근무시간: "FF17213A", 연장: "FF0C3994", 휴일: "FFD8322F", 연장야간: "FF6D28D9", 휴일야간: "FFB45309", 휴일심야: "FF7F1D1D" };
const r1 = (h: number) => (h ? Math.round(h * 10) / 10 : null);

export interface LedgerInfo { emp: string; dept: string; month: string; rows: LedgerRow[]; close: Close; cats?: [string, number][] }

export function addLedgerSheet(wb: ExcelJS.Workbook, name: string, { emp, dept, month, rows, close, cats }: LedgerInfo): void {
  const ws = wb.addWorksheet(name, {
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 1, horizontalCentered: true, margins: { left: 0.2, right: 0.2, top: 0.2, bottom: 0.2, header: 0, footer: 0 } },
    views: [{ showGridLines: false, state: "frozen", ySplit: 6 }],
  });
  [5, 5, 10, 10, 7, 7, 7, 7, 17, 30, 20, 9, 10].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  const put = (r: number, c: number, v: ExcelJS.CellValue, st: Partial<ExcelJS.Style> = {}) => { const x = ws.getCell(r, c); x.value = v; Object.assign(x, st); return x; };
  const mid = (h: "center" | "left" | "right" = "center", wrap = false): Partial<ExcelJS.Style> => ({ alignment: { horizontal: h, vertical: "middle", wrapText: wrap } });
  // 제목·결재 칸
  const [y, m] = month.split("-").map(Number);
  ws.mergeCells(1, 1, 1, 8); ws.mergeCells(2, 1, 2, 8);
  put(1, 1, `${emp} 근무 확인부`, { font: { bold: true, size: 18 }, ...mid("left") });
  put(2, 1, `${dept}   ${y}년 ${m}월 1일 ~ ${rows.length}일`, { font: { color: { argb: GRAY } }, ...mid("left") });
  ws.getRow(1).height = 30; ws.getRow(2).height = 36;
  const box = { top: thin, left: thin, bottom: thin, right: thin };
  CLOSE_STEPS.forEach(([k, l], i) => {
    const s = close[k];
    put(1, 11 + i, l, { fill: fill(HEAD), border: box, font: { size: 10 }, ...mid() });
    put(2, 11 + i, s ? `${s.by}\n${s.at}` : "", { border: box, font: { size: 10 }, ...mid("center", true) });
  });
  // 합계
  // 합계 칸: 수당 기준(연장·휴일·연장야간·휴일야간·휴일심야 중 있는 것), 없으면 예전처럼 조출·연장·휴일·야간
  const sums: [string, number, string][] = cats ? (cats.length ? cats.map(([l, h]): [string, number, string] => [l, h, CAT_COLOR[l] ?? "FF17213A"]) : [["인정된 근무", 0, "FF17213A"]])
    : [...WORK_KINDS.map(([k, l]): [string, number, string] => [`${l}근무`, sumKind(rows, k), COLOR[l]]), ["야간", nightOf(rows), "FF17213A"]];
  const SPANS: Record<number, [number, number][]> = { 1: [[1, 13]], 2: [[1, 6], [7, 13]], 3: [[1, 4], [5, 9], [10, 13]], 4: [[1, 4], [5, 9], [10, 10], [11, 13]], 5: [[1, 2], [3, 4], [5, 8], [9, 10], [11, 13]] };
  const span = SPANS[sums.length];
  sums.forEach(([l, h, c], i) => {
    const [a, b] = span[i];
    if (b > a) ws.mergeCells(4, a, 4, b);
    put(4, a, { richText: [{ text: `${l}  `, font: { bold: true, color: { argb: c }, size: 11 } }, { text: h.toFixed(1), font: { bold: true, size: 16 } }, { text: " 시간", font: { size: 10, color: { argb: GRAY } } }] }, mid());
    for (let x = a; x <= b; x++) ws.getCell(4, x).border = box;
  });
  ws.getRow(4).height = 28; ws.getRow(3).height = 6; ws.getRow(5).height = 6;
  // 표
  // 숫자 칸 넷 = 수당 기준 칸 (그 달에 있는 것, 다섯이면 휴일야간·휴일심야를 한 칸에)
  const present: string[] = [...(rows.some((d) => d.cats?.근무시간) ? ["근무시간"] : []), ...CAT_KEYS.filter((g) => rows.some((d) => d.cats?.[g]))]; // 일당제는 근무시간 + 연장
  const slots: [string, string[]][] = (present.length > 4 ? [...present.slice(0, 3).map((g): [string, string[]] => [g, [g]]), ["휴일야간·심야", present.slice(3)]] : present.map((g): [string, string[]] => [g, [g]]));
  while (slots.length < 4) slots.push(["", []]);
  const slotH = (d: { cats: Record<string, number> }, gs: string[]) => gs.reduce((t, g) => t + (d.cats?.[g] ?? 0), 0);
  ["일", "요일", "출근", "퇴근", ...slots.map(([l]) => l), "근무지", "업무내용", "인원", "신청서", "확인"].forEach((h, i) =>
    put(6, i + 1, h, { fill: fill(HEAD), font: { size: 10 }, border: { top: thick, bottom: thick, left: i ? thin : thick, right: i === 12 ? thick : thin }, ...mid(i >= 8 && i <= 10 ? "left" : "center") }));
  ws.getRow(6).height = 28;
  let r = 7;
  weeksOf(rows).forEach((w, n) => {
    for (const d of w) {
      const idle = !d.in && !d.out && !d.leave.length && !d.work && !d.place;
      const red = d.wd === "일" || (d.holiday && d.wd !== "토") ? RED : d.wd === "토" ? BLUE : "FF17213A";
      const text = [d.leave.join(", "), d.work].filter(Boolean).join(" · ");
      const time = (t: string, std: string): ExcelJS.CellValue => (std ? { richText: [{ text: t, font: { size: 12 } }, { text: `\n(${std})`, font: { size: 8.5, italic: true, color: { argb: GRAY } } }] } : t);
      const vals: ExcelJS.CellValue[] = [+d.day.slice(8), d.wd, time(d.inS, d.inStd), d.noOut ? "없음" : time(d.outS, d.outStd),
        ...slots.map(([, gs]) => r1(slotH(d, gs))), d.place, text, d.mates.join(", "), d.form, d.pay.items.length ? "인정" : ""];
      vals.forEach((v, i) => put(r, i + 1, v === "" ? null : v, {
        font: { size: i < 8 ? 12 : 11, bold: i === 0 || (i >= 4 && i <= 7) || i === 12, color: { argb: i < 2 ? red : i >= 4 && i <= 7 ? CAT_COLOR[slots[i - 4][0]] ?? "FF7F1D1D" : i === 12 || (i === 3 && d.noOut) || v === "없음" ? RED : "FF17213A" } },
        border: { top: thin, bottom: thin, left: i ? thin : thick, right: i === 12 ? thick : thin },
        numFmt: i >= 4 && i <= 7 ? "0.0" : "General", ...(d.trip ? { fill: fill(TRIP) } : {}), ...mid(i >= 8 && i <= 10 ? "left" : "center", i === 2 || i === 3 || (i >= 8 && i <= 10)),
      }));
      ws.getRow(r).height = idle ? 22 : Math.max(36, ...([[text, 18], [d.place, 10], [d.mates.join(", "), 12]] as [string, number][]).map(([t, w]) => Math.ceil(t.length / w) * 15 + 4));
      r++;
    }
    ws.mergeCells(r, 1, r, 4); ws.mergeCells(r, 9, r, 13);
    put(r, 1, `${n + 1}주  근무 ${w.filter((d) => d.in || d.out).length}일`);
    slots.forEach(([, gs], i) => put(r, 5 + i, r1(w.reduce((t, d) => t + slotH(d, gs), 0))));
    put(r, 9, `주 근로 ${weekHours(w).toFixed(1)}시간 / 52시간`);
    for (let c = 1; c <= 13; c++) Object.assign(ws.getCell(r, c), { fill: fill(HEAD), font: { size: 10, bold: c >= 5 && c <= 8 }, numFmt: c >= 5 && c <= 8 ? "0.0" : "General",
      border: { top: thin, bottom: thick, left: c === 1 ? thick : thin, right: c === 13 ? thick : thin }, ...mid(c <= 4 || c >= 9 ? "left" : "center") });
    ws.getRow(r).height = 25;
    r++;
  });
  put(r + 1, 1, "위 근태 내용에 이상이 없음을 확인합니다.", { font: { size: 10 } });
}
