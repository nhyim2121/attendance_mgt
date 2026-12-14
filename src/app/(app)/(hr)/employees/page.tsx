/** 직원 명부 (2026-12-04 재구성): 보기 7가지 · 항목 고르기 · 인사기록카드(기본 정보·타임라인·인사 정보 수정). 등록·수정은 /employees/edit */
import PageHead from "@/components/대시/PageHead";
import { HubTabs } from "@/components/인사노무/people/Hub";
import Roster from "@/components/인사노무/people/Roster";
import { SnackHost } from "@/components/ux/Kit";
import { requireAdminPage } from "@/lib/auth";
import { loadAvatars } from "@/lib/인사노무/avatar";
import { loadPersonRecords } from "@/lib/인사노무/hrHub";
import { loadHrPeople } from "@/lib/인사노무/profile";
import { todayKst } from "@/lib/time";

export const metadata = { title: "직원 명부 · 통합관리시스템" };

export default async function EmployeesPage() {
  await requireAdminPage();
  const today = todayKst();
  const [people, avatars, recs] = await Promise.all([loadHrPeople(today), loadAvatars(), loadPersonRecords()]);
  return (
    <div className="hp-page">
      <PageHead href="/employees" />
      <HubTabs at="/employees" />
      <SnackHost><Roster people={people} today={today} avatars={avatars} recs={recs} /></SnackHost>
    </div>
  );
}
