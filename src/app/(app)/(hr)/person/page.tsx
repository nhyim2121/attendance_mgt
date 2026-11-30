/** 직원별 근태 = 근무 확인부 (2026-12): 급여에 반영할 조출·연장·휴일근무를 확인하는 장부. 휴일·연장 달력은 근태 캘린더로 옮겼다. */
import { SnackHost, UxHead } from "@/components/ux/Kit";
import { ATT_MENU } from "@/lib/인사노무/attMenu";
import type { SearchParams } from "@/lib/인사노무/data";
import EditView from "../edit/EditView";

export const metadata = { title: "직원별 근태 · 근태관리통합시스템" };

export default async function PersonPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  return (
    <SnackHost>
      <div className="ux-page">
        <UxHead crumb="인사노무 › 근태관리" title="직원별 근태" menu={ATT_MENU} />
        <div><EditView sp={sp} /></div>
      </div>
    </SnackHost>
  );
}
