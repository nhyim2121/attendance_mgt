/** 01 총무관리 › 차량관리 홈 (/ga/car, 2026-12-16 시안 'A+C 합침' 적용).
 *  자료 = 대장 4개: vehicles(법인차량) · vehpay(보험료 납부) · vehfix(정비·검사·사고·과태료) · drivelog(운행일지).
 *  화면은 차량 × 월 일정판(줄마다 왼쪽에 차량 카드) + 보험 만기·올해 보험료·챙길 일. 서버 전용. */
import "server-only";
import { BOOKS, bookHref } from "@/lib/대장/books";
import { isClosed, type Row } from "@/lib/대장/logic";
import { loadBooks } from "@/lib/대장/store";
import { todayKst } from "@/lib/time";

export type CarKind = "truck" | "van" | "suv" | "sedan";
export interface CarCard {
  id: number; plate: string; model: string; year: string; fuel: string; color: string; hex: string; kind: CarKind;
  dept: string; driver: string; insurer: string; insEnd: string; inspEnd: string; insCond: string; logReq: boolean; status: string;
  val: number; own: string; bought: string; note: string;
  edit: string; lastLog: string; acc: number;
}
/** 일정판 칸 하나에 들어가는 표시 (month = YYYY-MM) */
export interface CarMark { plate: string; month: string; kind: "pay" | "ins" | "insp" | "fix" | "acc" | "fine" | "log"; label: string; day: string; amount?: number }
export interface CarPay { plate: string; day: string; from: string; to: string; amount: number }
export interface CarFix { plate: string; day: string; kind: string; what: string; shop: string; amount: number }
export interface CarTodo { level: "r" | "o" | "b" | "n"; tag: string; text: string; href?: string }
export interface CarHomeData {
  today: string; cars: CarCard[]; marks: CarMark[]; pays: CarPay[]; fixes: CarFix[]; logMonths: Record<string, Record<string, number>>;
  todo: CarTodo[]; hrefs: Record<"vehicles" | "drivelog" | "vehpay" | "vehfix", string>;
}

const num = (s?: string) => Number(String(s ?? "").replace(/[^\d.-]/g, "")) || 0;
const KIND = (m: string): CarKind => (/봉고|포터|트럭|화물|1톤/.test(m) ? "truck" : /스타리아|카니발|승합|스타렉스|밴/.test(m) ? "van" : /쏘렌토|싼타페|투싼|SUV|팰리세이드|스포티지|렉스턴/i.test(m) ? "suv" : "sedan");
const HEX: [RegExp, string][] = [[/진감청|감청|네이비/, "#1f3a6e"], [/블랙|검정|흑/, "#1b1d22"], [/그레이|회색|쥐색|실버|은색/, "#6b7280"], [/블루|파랑|청/, "#4a6d8c"], [/레드|빨강|적/, "#b42318"], [/흰|화이트|백색|순백/, "#f1f3f6"]];
const hexOf = (c: string) => HEX.find(([r]) => r.test(c))?.[1] ?? "#e3e7ee";
const DEPT_ORDER = ["현장팀", "영업팀", "관리팀", "임원"];
export const deptRank = (d: string) => { const i = DEPT_ORDER.indexOf(d); return i < 0 ? 99 : i; };
const monthsBetween = (a: string, b: string) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
export const daysTo = (today: string, d: string) => Math.round((Date.parse(d) - Date.parse(today)) / 864e5);
const plateKey = (p: string) => p.replace(/\s+/g, "");

export async function loadCarHome(): Promise<CarHomeData> {
  return buildCarHome(await loadBooks(["vehicles", "vehpay", "vehfix", "drivelog"]), todayKst());
}

/** 대장 줄들 → 화면 자료 (DB 없이도 돌아감, 시험용) */
export function buildCarHome(rows: Row[], today: string): CarHomeData {
  const bk = (k: string) => BOOKS.find((b) => b.key === k)!;
  const hrefs = { vehicles: bookHref(bk("vehicles")), drivelog: bookHref(bk("drivelog")), vehpay: bookHref(bk("vehpay")), vehfix: bookHref(bk("vehfix")) };

  // 운행일지: 차량별·달별 건수, 마지막 날
  const logMonths: Record<string, Record<string, number>> = {};
  const lastLog: Record<string, string> = {};
  for (const r of rows.filter((r) => r.book === "drivelog")) {
    const p = plateKey(r.data.plate ?? ""), d = r.data.day ?? r.day ?? "";
    if (!p || !d) continue;
    (logMonths[p] ??= {})[d.slice(0, 7)] = (logMonths[p][d.slice(0, 7)] ?? 0) + 1;
    if (d > (lastLog[p] ?? "")) lastLog[p] = d;
  }
  const fixes: CarFix[] = rows.filter((r) => r.book === "vehfix" && r.data.plate && (r.data.day ?? r.day))
    .map((r) => ({ plate: r.data.plate!.trim(), day: (r.data.day ?? r.day)!, kind: r.data.kind ?? "기타", what: r.data.what ?? "", shop: r.data.shop ?? "", amount: num(r.data.amount) }))
    .sort((a, b) => b.day.localeCompare(a.day));
  const pays: CarPay[] = rows.filter((r) => r.book === "vehpay" && r.data.plate && (r.data.day ?? r.day))
    .map((r) => ({ plate: r.data.plate!.trim(), day: (r.data.day ?? r.day)!, from: r.data.from ?? "", to: r.data.to ?? "", amount: num(r.data.amount) }))
    .sort((a, b) => b.day.localeCompare(a.day));

  const vb = bk("vehicles");
  const cars: CarCard[] = rows.filter((r) => r.book === "vehicles" && !isClosed(vb, r.data)).map((r) => {
    const d = r.data, plate = (d.plate ?? "").trim(), model = d.model ?? "";
    return {
      id: r.id, plate, model, year: d.year ?? "", fuel: d.fuel ?? "", color: d.color ?? "", hex: hexOf(d.color ?? ""), kind: KIND(model),
      dept: d.dept ?? "", driver: d.driver ?? "", insurer: d.insurer ?? "", insEnd: d.insEnd ?? "", inspEnd: d.inspEnd ?? "", insCond: d.insCond ?? "",
      logReq: d.logReq === "써야 함", status: d.status ?? "운행 중", val: num(d.val), own: d.own ?? "", bought: d.bought ?? "", note: d.note ?? "",
      edit: `${hrefs.vehicles}?edit=${r.id}#form`, lastLog: lastLog[plateKey(plate)] ?? "",
      acc: fixes.filter((f) => plateKey(f.plate) === plateKey(plate) && (f.kind === "사고" || f.kind === "과태료")).length,
    };
  }).sort((a, b) => deptRank(a.dept) - deptRank(b.dept) || a.plate.localeCompare(b.plate, "ko"));

  // 일정판 표시
  const marks: CarMark[] = [];
  const known = new Set(cars.map((c) => plateKey(c.plate)));
  const plateOf = (p: string) => cars.find((c) => plateKey(c.plate) === plateKey(p))?.plate ?? p;
  const paid = new Set(pays.map((p) => `${plateKey(p.plate)}|${p.day.slice(0, 7)}`)); // 그달에 새로 납부 = 갱신 → 옛 보험 '만기'는 따로 안 보임
  for (const p of pays) if (known.has(plateKey(p.plate))) {
    marks.push({ plate: plateOf(p.plate), month: p.day.slice(0, 7), kind: "pay", label: p.amount ? `납부 ${Math.round(p.amount / 1e4)}만` : "납부", day: p.day, amount: p.amount });
    if (p.to && !paid.has(`${plateKey(p.plate)}|${p.to.slice(0, 7)}`)) marks.push({ plate: plateOf(p.plate), month: p.to.slice(0, 7), kind: "ins", label: `만기 ${+p.to.slice(8)}일`, day: p.to });
  }
  for (const c of cars) {
    if (c.insEnd && !marks.some((m) => m.kind === "ins" && m.plate === c.plate && m.day === c.insEnd)) marks.push({ plate: c.plate, month: c.insEnd.slice(0, 7), kind: "ins", label: `만기 ${+c.insEnd.slice(8)}일`, day: c.insEnd });
    if (c.inspEnd) marks.push({ plate: c.plate, month: c.inspEnd.slice(0, 7), kind: "insp", label: `검사 ${+c.inspEnd.slice(8)}일`, day: c.inspEnd });
    for (const [m, n] of Object.entries(logMonths[plateKey(c.plate)] ?? {})) marks.push({ plate: c.plate, month: m, kind: "log", label: `일지 ${n}건`, day: `${m}-01` });
  }
  for (const f of fixes) if (known.has(plateKey(f.plate)))
    marks.push({ plate: plateOf(f.plate), month: f.day.slice(0, 7), kind: f.kind === "사고" ? "acc" : f.kind === "과태료" ? "fine" : f.kind === "자동차검사" ? "insp" : "fix", label: f.kind === "정비" ? (f.what || "정비").slice(0, 8) : f.kind, day: f.day, amount: f.amount });

  // 챙길 일
  const todo: CarTodo[] = [];
  const noLog = cars.filter((c) => c.logReq && (!c.lastLog || daysTo(c.lastLog, today) > 31));
  if (noLog.length) {
    const last = noLog.map((c) => c.lastLog).filter(Boolean).sort().at(-1);
    todo.push({ level: "r", tag: "운행일지", text: `${noLog.map((c) => c.plate).join(" · ")} 운행일지가 ${last ? `${last} 뒤로` : "사이트에"} 없어요${last ? ` (${monthsBetween(last, today)}개월)` : " — 운행 기록 쓰기"}`, href: `${hrefs.drivelog}#form` });
  }
  for (const c of cars.filter((c) => c.insEnd && daysTo(today, c.insEnd) <= 45).sort((a, b) => a.insEnd.localeCompare(b.insEnd)))
    todo.push({ level: daysTo(today, c.insEnd) < 0 ? "r" : "o", tag: "보험", text: `${c.plate} ${c.model} 보험 만기 ${+c.insEnd.slice(5, 7)}/${+c.insEnd.slice(8)} (${daysTo(today, c.insEnd) < 0 ? `${-daysTo(today, c.insEnd)}일 지남` : `D-${daysTo(today, c.insEnd)}`}) — 갱신 준비`, href: c.edit });
  const byDay: Record<string, CarCard[]> = {};
  for (const c of cars) if (c.insEnd && daysTo(today, c.insEnd) >= 0 && daysTo(today, c.insEnd) <= 120) (byDay[c.insEnd] ??= []).push(c);
  for (const [d, cs] of Object.entries(byDay)) if (cs.length >= 3)
    todo.push({ level: "b", tag: "보험", text: `${+d.slice(5, 7)}/${+d.slice(8)}에 ${cs.length}대 만기가 몰려 있어요 — 한 번에 견적·갱신 (D-${daysTo(today, d)})` });
  for (const c of cars.filter((c) => c.inspEnd && daysTo(today, c.inspEnd) <= 30))
    todo.push({ level: "o", tag: "검사", text: `${c.plate} ${c.model} 자동차검사 ${+c.inspEnd.slice(5, 7)}/${+c.inspEnd.slice(8)} (D-${daysTo(today, c.inspEnd)})`, href: c.edit });
  const noInsp = cars.filter((c) => !c.inspEnd);
  if (noInsp.length) todo.push({ level: "o", tag: "검사", text: `자동차검사 만기가 ${noInsp.length}대 비어 있어요 — 자동차등록증 보고 입력`, href: hrefs.vehicles });
  const yNow = +today.slice(0, 4);
  for (const c of cars.filter((c) => +c.year && yNow - +c.year + 1 >= 10))
    todo.push({ level: "n", tag: "교체", text: `${c.plate} ${c.model} (${c.year}년식) ${yNow - +c.year + 1}년째 — 교체 검토` });

  return { today, cars, marks, pays, fixes, logMonths, todo, hrefs };
}
