/** 01 총무관리 › 복리후생 (2026-12-17 시안 A 홈 + B 경조사 + E 기숙사 적용) — 서버에서 모으기.
 *  경조사 = 대장 'family', 기숙사 = 대장 'dorm', 근속 = 직원 명부 입사일, 경조휴가 = 근태 휴가 기록(loadBase),
 *  기준표·연간 할 일 = settings 'ga_family_std'·'ga_welfare_cal'. */
import "server-only";
import { loadBase } from "@/lib/인사노무/data";
import { getSetting, loadEmployees } from "@/lib/store";
import * as ledger from "@/lib/대장/store";
import type { Row } from "@/lib/대장/logic";
import { addDays, todayKst } from "@/lib/time";
import { EVENT_KEY } from "@/lib/총무/party";
import { CAL_KEY, cleanCal, cleanStd, HOLIDAYS, MILESTONES, needSteps, STD_KEY, type CalItem, type StdRow } from "./welfareStd";

export interface Fam {
  id: number; emp: string; dept: string; kind: string; target: string; day: string; place: string; when: string;
  money: number; flower: string; leave: number; supply: string; steps: string[]; need: string[]; done: boolean; note: string;
}
export interface FamLeave { name: string; from: string; to: string; days: number; famId: number }
export interface Room { id: number; room: string; kind: string; addr: string; deposit: number; rent: number; mgmt: number; start: string; end: string; who: string[]; beds: number; open: boolean; note: string }
export interface Anniv { name: string; dept: string; join: string; years: number; day: string }
export interface Todo { day: string; label: string; title: string; sub: string; href: string; tone: "r" | "w" | "" }
export interface CalMark { ym: string; label: string; tone: string; href: string }

const s = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const n = (v: unknown) => Number(String(v ?? "").replace(/[^\d.-]/g, "")) || 0;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export function toFam(r: Row): Fam {
  const d = r.data;
  const base = { kind: s(d.kind), flower: s(d.flower), money: n(d.money), leave: n(d.leave), supply: s(d.supply) };
  const steps = s(d.steps).split(",").map((x) => x.trim()).filter(Boolean);
  const need = needSteps(base);
  return {
    id: r.id, emp: s(d.emp), dept: s(d.dept), target: s(d.target), day: s(d.day) || s(r.day), place: s(d.place), when: s(d.when), note: s(d.note),
    ...base, steps, need, done: s(d.status) === "끝" || need.every((k) => steps.includes(k)),
  };
}

export function toRoom(r: Row): Room {
  const d = r.data;
  const who = s(d.who).split(/[\n,·]/).map((x) => x.trim()).filter(Boolean);
  return {
    id: r.id, room: s(d.room), kind: s(d.kind), addr: s(d.addr), deposit: n(d.deposit), rent: n(d.rent), mgmt: n(d.mgmt),
    start: s(d.start), end: s(d.end), who, beds: Math.max(n(d.beds), who.length), open: s(d.status) !== "계약 종료", note: s(d.note),
  };
}

/** 근태 휴가 기록에서 경조휴가를 사람별 연속 구간으로 묶고, 가까운 날짜(±14일)의 경조사 기록과 맞춘다 */
function famLeaves(leaves: { day: string; name: string; type: string }[], fams: Fam[], from: string): FamLeave[] {
  const xs = leaves.filter((l) => l.type === "경조휴가" && l.day >= from).sort((a, b) => (a.name + a.day).localeCompare(b.name + b.day));
  const out: FamLeave[] = [];
  for (const l of xs) {
    const last = out[out.length - 1];
    if (last && last.name === l.name && daysBetween(last.to, l.day) <= 4) { last.to = l.day; last.days++; continue; }
    out.push({ name: l.name, from: l.day, to: l.day, days: 1, famId: 0 });
  }
  for (const g of out) g.famId = fams.find((f) => f.emp === g.name && Math.abs(daysBetween(f.day, g.from)) <= 14)?.id ?? 0;
  return out.sort((a, b) => b.from.localeCompare(a.from));
}

/** 앞으로 days일 안의 근속 기념일 (5·10·15…년) */
function annivs(emps: { name: string; dept: string; joinDate: string | null; leaveDate: string | null }[], today: string, days: number): Anniv[] {
  const end = addDays(today, days);
  const out: Anniv[] = [];
  for (const e of emps) {
    if (!e.joinDate || (e.leaveDate && e.leaveDate < today)) continue;
    for (const y of [+today.slice(0, 4), +today.slice(0, 4) + 1, +today.slice(0, 4) + 2]) {
      const years = y - +e.joinDate.slice(0, 4);
      const day = `${y}${e.joinDate.slice(4)}`;
      if (MILESTONES.includes(years) && day >= today && day <= end) out.push({ name: e.name, dept: e.dept || "", join: e.joinDate, years, day });
    }
  }
  return out.sort((a, b) => a.day.localeCompare(b.day));
}

export async function loadStd(): Promise<StdRow[]> { return cleanStd(await getSetting<unknown>(STD_KEY, null)); }
export async function loadCal(): Promise<CalItem[]> { return cleanCal(await getSetting<unknown>(CAL_KEY, null)); }

export interface FamilyData { today: string; fams: Fam[]; std: StdRow[]; leaves: FamLeave[]; emps: { name: string; dept: string }[] }
export async function loadFamily(): Promise<FamilyData> {
  const today = todayKst();
  const [rows, std, base, emps] = await Promise.all([ledger.loadRows("family"), loadStd(), loadBase().catch(() => null), loadEmployees().catch(() => [])]);
  const fams = rows.map(toFam).sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id);
  const from = `${+today.slice(0, 4) - 1}-01-01`;
  return {
    today, fams, std,
    leaves: famLeaves(base?.leaves ?? [], fams, from),
    emps: emps.filter((e) => !e.leaveDate || e.leaveDate >= today).map((e) => ({ name: e.name, dept: e.dept || "" })),
  };
}

export async function loadRooms(): Promise<Room[]> {
  return (await ledger.loadRows("dorm")).map(toRoom).sort((a, b) => Number(b.open) - Number(a.open) || a.room.localeCompare(b.room, "ko"));
}

export interface WelfareHome {
  today: string; todos: Todo[]; cal: CalItem[]; marks: CalMark[]; years: string[];
  fams: Fam[]; yearFam: { n: number; money: number }; rooms: Room[]; annivs: Anniv[];
  holiday: { name: string; day: string; left: number } | null; staff: number; event: { title: string; deadline: string; day: string } | null;
}
export async function loadWelfareHome(): Promise<WelfareHome> {
  const today = todayKst();
  const [fam, rooms, cal, emps, ev] = await Promise.all([loadFamily(), loadRooms(), loadCal(), loadEmployees().catch(() => []), getSetting<{ deadline?: string; url?: string } | null>(EVENT_KEY, null)]);
  const y = today.slice(0, 4);
  const yf = fam.fams.filter((f) => f.day.startsWith(y));
  const av = annivs(emps, today, 400);
  const open = rooms.filter((r) => r.open);
  const hol = HOLIDAYS.find(([, d]) => d >= today);
  const holiday = hol ? { name: `${hol[1].slice(0, 4)} ${hol[0]}`, day: hol[1], left: daysBetween(today, hol[1]) } : null;
  const event = ev?.url ? { title: "2026 송년회", deadline: ev.deadline ?? "", day: "2026-12-29" } : null;

  // 챙길 일
  const todos: Todo[] = [];
  if (event && event.deadline && event.deadline.slice(0, 10) >= today)
    todos.push({ day: event.deadline.slice(0, 10), label: "사내 행사", title: "송년회 참석 조사 마감", sub: `${event.deadline.replace("T", " ")} · 답 안 한 사람은 불참`, href: "/ga/event", tone: "r" });
  for (const f of fam.fams.filter((x) => !x.done && x.day >= addDays(today, -60))) {
    const miss = f.need.filter((k) => !f.steps.includes(k));
    const name = { flower: "화환", supply: "해동진 조사용품", notice: "사내 공지", money: "경조금", leave: "경조휴가", proof: "증빙" } as Record<string, string>;
    todos.push({ day: f.day, label: "경조사", title: `${f.emp} ${f.target || f.kind}`, sub: `남은 일: ${miss.map((k) => name[k]).join(" · ")}`, href: `/ga/welfare/family?id=${f.id}`, tone: "r" });
  }
  for (const l of fam.leaves.filter((x) => !x.famId && x.from >= addDays(today, -90)))
    todos.push({ day: l.from, label: "경조사", title: `${l.name} 경조휴가 ${l.days}일 — 경조사 기록 없음`, sub: "근태 휴가 기록에서 찾음 · 접수하기", href: `/ga/welfare/family?new=${encodeURIComponent(l.name)}&day=${l.from}`, tone: "w" });
  for (const a of av.filter((x) => x.day <= addDays(today, 60)))
    todos.push({ day: a.day, label: "근속", title: `${a.name} 입사 ${a.years}주년`, sub: `${a.dept} · ${a.join} 입사 · 기념품·포상 준비`, href: "/ga/welfare", tone: "" });
  for (const r of open.filter((x) => x.end && x.end <= addDays(today, 90)))
    todos.push({ day: r.end, label: "기숙사", title: `${r.room} 계약 만료`, sub: `${r.end} · 연장 여부 미리 알리기`, href: "/ga/welfare/dorm", tone: r.end <= addDays(today, 30) ? "r" : "w" });
  if (holiday && holiday.left <= 60)
    todos.push({ day: addDays(holiday.day, -21), label: "선물", title: `${holiday.name} 선물 고르기·주문`, sub: `${holiday.name} ${holiday.day} · 재직자 ${emps.filter((e) => !e.leaveDate || e.leaveDate >= today).length}명`, href: "/soon/ga-gift", tone: "w" });
  todos.sort((a, b) => a.day.localeCompare(b.day));

  // 연간 달력: 올해·내년 (1~12월). 실제 일 = 명절·경조사·근속·기숙사 만료·행사
  const years = [y, String(+y + 1)];
  const marks: CalMark[] = [];
  for (const [nm, d] of HOLIDAYS) marks.push({ ym: d.slice(0, 7), label: `🎁 ${nm} ${+d.slice(5, 7)}/${+d.slice(8)}`, tone: "e2", href: "/soon/ga-gift" });
  for (const f of fam.fams) marks.push({ ym: f.day.slice(0, 7), label: `💐 ${f.emp} ${f.target || f.kind}`, tone: "e1", href: `/ga/welfare/family?id=${f.id}` });
  for (const yy of years) for (const e of emps) {
    if (!e.joinDate || (e.leaveDate && e.leaveDate < `${yy}-01-01`)) continue;
    const n = +yy - +e.joinDate.slice(0, 4);
    if (MILESTONES.includes(n)) marks.push({ ym: `${yy}-${e.joinDate.slice(5, 7)}`, label: `🏅 ${e.name} ${n}년`, tone: "e5", href: "/ga/welfare" });
  }
  for (const r of open) if (r.end) marks.push({ ym: r.end.slice(0, 7), label: `🏠 ${r.room} 만료`, tone: "e4", href: "/ga/welfare/dorm" });
  if (event) marks.push({ ym: event.day.slice(0, 7), label: "🎉 송년회 12/29", tone: "e1", href: "/ga/event" });

  return {
    today, todos, cal, marks: marks.filter((m) => years.includes(m.ym.slice(0, 4))), years,
    fams: fam.fams.slice(0, 5), yearFam: { n: yf.length, money: yf.reduce((t, f) => t + f.money, 0) },
    rooms, annivs: av.filter((a) => a.day <= addDays(today, 365)), holiday,
    staff: emps.filter((e) => !e.leaveDate || e.leaveDate >= today).length, event,
  };
}
