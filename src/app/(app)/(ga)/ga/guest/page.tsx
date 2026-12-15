/** 01 총무관리 › 일반행정 › 손님맞이: 자리표(200×80mm, 1인당 한글·영문)·환영 화면(A3 가로, 영상처럼). 관리자만.
 *  우리 참석자는 직원 명부(재직자)에서 체크 → 영문 자동 (2026-12-15 시안 A). */
import { requireAdminPage } from "@/lib/auth";
import { getSetting, loadEmployees } from "@/lib/store";
import { todayKst } from "@/lib/time";
import { cleanEnMap, cleanGuest, defaultGuest, GUEST_EN_KEY, GUEST_KEY, type GuestEmp, type GuestForm } from "@/lib/총무/guest";
import GuestDesk from "./GuestDesk";
import "../../../../ga-guest.css";

export const metadata = { title: "손님맞이 · 일반행정 · 총무관리 · 통합관리시스템" };

const TOP = /대표|회장|사장/;

export default async function Page() {
  await requireAdminPage();
  const today = todayKst();
  const [saved, enMap, emps] = await Promise.all([
    getSetting<Partial<GuestForm> | null>(GUEST_KEY, null),
    getSetting<unknown>(GUEST_EN_KEY, {}),
    loadEmployees().catch(() => []),
  ]);
  // 재직자만, 대표이사(대표·회장·사장)는 맨 위 묶음, 나머지는 명부 순서대로 부서끼리
  const act = emps.filter((e) => !e.leaveDate || e.leaveDate >= today);
  const list: GuestEmp[] = [
    ...act.filter((e) => TOP.test(`${e.rank} ${e.position}`)).map((e) => ({ name: e.name, dept: "대표이사", rank: e.rank, pos: e.position })),
    ...act.filter((e) => !TOP.test(`${e.rank} ${e.position}`)).map((e) => ({ name: e.name, dept: e.dept || "부서 없음", rank: e.rank, pos: e.position })),
  ];
  return <GuestDesk initial={saved ? cleanGuest(saved, today) : defaultGuest(today)} emps={list} enMap0={cleanEnMap(enMap)} />;
}
