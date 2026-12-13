/** 직원별 근태 = 근무 확인부 (2026-12): 급여에 반영할 조출·연장·휴일근무를 확인하는 장부. 휴일·연장 달력은 근태 캘린더로 옮겼다.
 *  2026-12-13: 잔업·수당 계산(/pay)과 합침 — 위 탭 [직원별 근태 | 잔업·수당 계산] (수당 탭은 관리자만) */
import { SnackHost, UxHead } from "@/components/ux/Kit";
import { requireUser } from "@/lib/auth";
import { ATT_MENU } from "@/lib/인사노무/attMenu";
import type { SearchParams } from "@/lib/인사노무/data";
import EditView from "../edit/EditView";
import PersonTabs from "./PersonTabs";

export const metadata = { title: "직원별 근태 · 근태관리통합시스템" };

export default async function PersonPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [sp, u] = await Promise.all([searchParams, requireUser()]);
  const tabs = <PersonTabs on="person" month={sp.month ? String(sp.month) : undefined} emp={sp.emp ? String(sp.emp) : undefined} admin={u.role === "관리자"} />;
  return (
    <SnackHost>
      <div className="ux-page">
        <UxHead crumb="인사노무 › 근태관리" title="직원별 근태" menu={ATT_MENU} right={tabs} />
        <div><EditView sp={sp} /></div>
      </div>
    </SnackHost>
  );
}
