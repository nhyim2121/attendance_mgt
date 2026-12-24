/** 04 산업안전보건 › 업무 구분 (2026-12-24): 위 = 할 일(시안 G, 매일~매년 법정 할 일 · 위반 우려 · 법령 개정 확인), 오른쪽 위 [보고] = 경영책임자 이행 보고(시안 H),
 *  아래 = 업무 구분 10개의 하는 일·주기 (설정: src/lib/대시/duties.ts · src/lib/안전보건/core.ts). */
import Link from "next/link";
import DutiesView from "@/components/대시/DutiesView";
import { requireAdminPage } from "@/lib/auth";
import { loadBase } from "@/lib/인사노무/data";
import { employedOn } from "@/lib/인사노무/employees";
import { buildTodos, RULES } from "@/lib/안전보건/core";
import { checkLaws, loadDone, loadTasks } from "@/lib/안전보건/store";
import { addDays, todayKst } from "@/lib/time";
import Inbox, { type Hire } from "./Inbox";
import "../../../../ehs.css";

export const metadata = { title: "업무 구분 · 산업안전보건 · 통합관리시스템" };

export default async function Page() {
  await requireAdminPage();
  const today = todayKst();
  const [done, tasks, law, base] = await Promise.all([loadDone(), loadTasks(), checkLaws(), loadBase()]);
  const rules = [...RULES.filter((r) => !tasks.hidden.includes(r.id)), ...tasks.custom];
  const todos = buildTodos(rules, done, today, tasks.since, law.items);
  const hidden = RULES.filter((r) => tasks.hidden.includes(r.id));
  // 채용 시 교육: 최근 60일 입사자 (직원 명부)
  const hires: Hire[] = base.employees.filter((e) => e.joinDate && e.joinDate >= addDays(today, -60) && e.joinDate <= today && employedOn(e, today))
    .sort((a, b) => b.joinDate!.localeCompare(a.joinDate!))
    .map((e) => { const key = `hire:${e.name.replace(/\s+/g, "")}|D:${e.joinDate}`; const d = done[key]; return { name: e.name, dept: e.dept, join: e.joinDate!, key, done: d ? `${d.by} ${d.at.slice(5, 16)}` : "" }; });
  const envOc = !!process.env.LAW_OC;
  return (
    <DutiesView area="ehs" title="업무 구분 · 할 일"
      buttons={<><Link className="btn primary" href="/ehs/report">📑 보고 (이행 점검)</Link> <Link className="btn" href="/ehs">대시보드</Link></>}
      top={<Inbox todos={todos} hidden={hidden} hires={hires} law={{ items: law.items, checkedAt: law.checkedAt, error: law.error, hasOc: envOc || !!law.oc, envOc }} />} />
  );
}
