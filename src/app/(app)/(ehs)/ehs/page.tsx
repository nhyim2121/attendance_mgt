/** 04 산업안전보건 첫 화면 (2026-12-24 사용자 지정): D 안전 현황판 → E 업무 구분 10칸 → A 연간 일정판(등록·수정·삭제, 달을 누르면 F 타임라인 창).
 *  자료 = 설정 ehs_plan(일정) · ehs_done(할 일 체크) · ehs_board(현황판) + 산재 처리 대장의 마지막 재해일. 관리자만. */
import { requireAdminPage } from "@/lib/auth";
import { loadBooks } from "@/lib/대장/store";
import { buildTodos, RULES } from "@/lib/안전보건/core";
import { loadBoard, loadDone, loadLaw, loadPlan, loadTasks } from "@/lib/안전보건/store";
import { todayKst } from "@/lib/time";
import EhsHome from "./EhsHome";
import "../../../ehs.css";

export const metadata = { title: "대시보드 · 산업안전보건 · 통합관리시스템" };

export default async function Page() {
  await requireAdminPage();
  const today = todayKst();
  const [plan, done, tasks, board, law, inj] = await Promise.all([loadPlan(), loadDone(), loadTasks(), loadBoard(), loadLaw(), loadBooks(["injuries"])]);
  const rules = [...RULES.filter((r) => !tasks.hidden.includes(r.id)), ...tasks.custom];
  const todos = buildTodos(rules, done, today, tasks.since, law.items);
  const lastInjury = inj.map((r) => r.day).filter((d): d is string => !!d && d <= today).sort().at(-1) ?? "";
  return <EhsHome today={today} plan={plan} todos={todos} board={board} lastInjury={lastInjury} />;
}
