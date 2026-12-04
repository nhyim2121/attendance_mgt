/** 인사관리 › 피벗 분석 (2026-12-04 재구성). 관리자만. */
import PageHead from "@/components/대시/PageHead";
import PivotView from "@/components/인사노무/people/PivotView";
import { requireAdminPage } from "@/lib/auth";
import { loadHrPeople } from "@/lib/인사노무/profile";
import { todayKst } from "@/lib/time";

export const metadata = { title: "피벗 분석 · 통합관리시스템" };

export default async function Page() {
  await requireAdminPage();
  const today = todayKst();
  const people = await loadHrPeople(today);
  return (
    <div className="hp-page">
      <PageHead href="/hr/people/pivot" />
      <PivotView people={people} today={today} />
    </div>
  );
}
