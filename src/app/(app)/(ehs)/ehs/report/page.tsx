/** 업무 구분 › 보고: 경영책임자 이행 보고 (시안 H, 중처법 시행령 제4조 9개 의무, A4 세로 한 장). ?h=YYYY-1|2 로 반기 고르기.
 *  저장 = 설정 ehs_report[반기]. 저장한 것이 없으면 예시 내용으로 시작. */
import { requireAdminPage } from "@/lib/auth";
import { loadBase } from "@/lib/인사노무/data";
import { employedOn } from "@/lib/인사노무/employees";
import { buildTodos, exampleReport, GROUPS, halfOf, RULES } from "@/lib/안전보건/core";
import { loadDone, loadLaw, loadPlan, loadReports, loadTasks } from "@/lib/안전보건/store";
import { todayKst } from "@/lib/time";
import ReportView from "./Report";
import "../../../../ehs.css";

export const metadata = { title: "이행 보고 · 산업안전보건 · 통합관리시스템" };

export default async function Page({ searchParams }: { searchParams: Promise<{ h?: string }> }) {
  await requireAdminPage();
  const today = todayKst();
  const cur = halfOf(today);
  const halves = [0, 1, 2, 3].map((i) => { let [y, h] = cur.split("-").map(Number); for (let k = 0; k < i; k++) { if (h === 2) h = 1; else { h = 2; y--; } } return `${y}-${h}`; }).reverse();
  const q = (await searchParams).h;
  const half = q && /^\d{4}-[12]$/.test(q) ? q : cur;
  const [reports, plan, done, tasks, law, base] = await Promise.all([loadReports(), loadPlan(), loadDone(), loadTasks(), loadLaw(), loadBase()]);
  const saved = reports[half];
  const y = half.slice(0, 4), first = half.endsWith("1");
  const months = (first ? [1, 2, 3, 4, 5, 6] : [7, 8, 9, 10, 11, 12]).map((m) => `${y}-${String(m).padStart(2, "0")}`);
  const inHalf = (d: string) => months.includes(d.slice(0, 7));
  const rowsOf = (g: string) => new Set(plan.rows.filter((r) => r.group === g).map((r) => r.id));
  const riskRows = rowsOf("4-3");
  const fixes = months.map((m) => [m, plan.events.filter((e) => riskRows.has(e.row) && e.done && e.date.startsWith(m)).length] as [string, number]);
  const facts: string[] = [];
  for (const g of GROUPS) {
    const ids = rowsOf(g.no), evs = plan.events.filter((e) => ids.has(e.row) && inHalf(e.date));
    if (evs.length) facts.push(`${g.no} ${g.name}: 일정 ${evs.length}건 중 완료 ${evs.filter((e) => e.done).length}건${evs.some((e) => !e.done && e.date < today) ? ` · 놓침 ${evs.filter((e) => !e.done && e.date < today).length}건` : ""}`);
  }
  const doneN = Object.values(done).filter((d) => inHalf(d.at)).length; // 그 반기에 체크한 할 일
  facts.push(`할 일 체크: 이 반기에 ${doneN}건`);
  if (half === cur) {
    const rules = [...RULES.filter((r) => !tasks.hidden.includes(r.id)), ...tasks.custom];
    const risk = buildTodos(rules, done, today, tasks.since, law.items).filter((t) => t.missed && t.rule.law && !t.done);
    facts.push(risk.length ? `지금 위반 우려: ${risk.map((t) => t.rule.task).join(", ")}` : "지금 위반 우려 없음");
  }
  const people = base.employees.filter((e) => employedOn(e, today)).length;
  return <ReportView half={half} halves={halves} rep={saved ?? exampleReport()} example={!saved} fixes={fixes} facts={facts} people={people} today={today} />;
}
