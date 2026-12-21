/** 01 총무관리 › 일반행정 › 사내 행사 (2026-12-17 송년회 시안 C 적용): 초대장(구글 앱스 스크립트 웹 앱)으로 받은 참석 답을 표로 집계. 관리자만. */
import { requireAdminPage } from "@/lib/auth";
import { loadEmployees } from "@/lib/store";
import { todayKst } from "@/lib/time";
import { eventScripts, fetchEvent, loadEventCfg, loadEventFixes } from "@/lib/총무/party";
import EventDesk from "./EventDesk";
import "../../../../ga-event.css";
import "../../../../ga-event-prep.css";

export const metadata = { title: "사내 행사 · 일반행정 · 총무관리 · 통합관리시스템" };

export default async function Page() {
  await requireAdminPage();
  const today = todayKst();
  const cfg = await loadEventCfg();
  const [data, scripts, emps, fixes] = await Promise.all([fetchEvent(cfg), eventScripts(cfg), loadEmployees().catch(() => []), loadEventFixes()]);
  // 답 안 한 사람을 찾으려고 재직자 이름·부서만 넘긴다
  const staff = emps.filter((e) => !e.leaveDate || e.leaveDate >= today).map((e) => ({ name: e.name, dept: e.dept || "" }));
  return <EventDesk cfg={{ url: cfg.url, deadline: cfg.deadline }} data={data} scripts={scripts} staff={staff} fixes={fixes} />;
}
