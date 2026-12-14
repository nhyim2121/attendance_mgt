/** 인사관리 홈 대시보드 (2026-12-14): 한눈에(숫자·기한 네 칸·부서·근속·최근 변동) + 인사 통계(인사현황)를 한 화면에. 관리자 전용. */
import { redirect } from "next/navigation";
import PageHead from "@/components/대시/PageHead";
import PrintButton from "@/components/PrintButton";
import { HubHome, HubTabs } from "@/components/인사노무/people/Hub";
import PeopleDash from "@/components/인사노무/people/PeopleDash";
import { requireAdminPage } from "@/lib/auth";
import { loadHub } from "@/lib/인사노무/hrHub";
import { todayKst } from "@/lib/time";

export const metadata = { title: "인사관리 홈 대시보드 · 통합관리시스템" };

export default async function HrPeoplePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdminPage();
  const sp = await searchParams;
  // 예전 탭 주소 (?t=staff·flow)
  if (sp.t === "staff") redirect(`/employees${typeof sp.p === "string" ? `?p=${encodeURIComponent(sp.p)}` : ""}`);
  if (sp.t === "flow") redirect("/hr/people/flow");
  const today = todayKst();
  const h = await loadHub(today);
  return (
    <div className="hp-page">
      <PageHead href="/hr/people" mark={today} />
      <HubTabs at="/hr/people"><PrintButton orient="land" label="인쇄 · 저장" className="hp-btn sm noprint" /></HubTabs>
      <HubHome h={h} />
      <h2 className="hb-h2">인사 통계 <small>고용형태 · 직급 · 직군 · 입퇴사 · 퇴직 사유 · 성별 · 부서×직급 · 명부 채움 — 칸을 누르면 그 사람들</small></h2>
      <PeopleDash people={h.people} today={today} embed />
    </div>
  );
}
