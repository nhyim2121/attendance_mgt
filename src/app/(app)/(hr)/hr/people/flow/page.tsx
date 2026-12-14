/** 입퇴사 및 인사처리 (2026-12-14): 입사 → 재직 → 퇴사 단계별 확인. 관리자 전용. */
import PageHead from "@/components/대시/PageHead";
import { HubFlow, HubTabs } from "@/components/인사노무/people/Hub";
import { requireAdminPage } from "@/lib/auth";
import { loadHub } from "@/lib/인사노무/hrHub";
import { todayKst } from "@/lib/time";

export const metadata = { title: "입퇴사 및 인사처리 · 통합관리시스템" };

export default async function HrFlowPage() {
  await requireAdminPage();
  const today = todayKst();
  const h = await loadHub(today);
  return (
    <div className="hp-page">
      <PageHead href="/hr/people/flow" mark={today} />
      <HubTabs at="/hr/people/flow" />
      <HubFlow h={h} />
    </div>
  );
}
