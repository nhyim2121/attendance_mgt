/** 인사관리 › 월중 인원현황표 (2026-12-04 재구성). 관리자만. */
import PageHead from "@/components/대시/PageHead";
import MonthlyView from "@/components/인사노무/people/MonthlyView";
import { requireAdminPage } from "@/lib/auth";
import { loadHrPeople } from "@/lib/인사노무/profile";
import { todayKst } from "@/lib/time";

export const metadata = { title: "월중 인원현황표 · 통합관리시스템" };

export default async function Page() {
  await requireAdminPage();
  const today = todayKst();
  const people = await loadHrPeople(today);
  return (
    <div className="hp-page">
      <PageHead href="/hr/people/monthly" />
      <MonthlyView people={people} today={today} />
    </div>
  );
}
