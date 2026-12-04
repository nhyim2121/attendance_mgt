/** 인사관리 홈 = 인사현황 대시보드 (2026-12-04). /hr/g/people 에서 관리자에게. */
import PageHead from "@/components/대시/PageHead";
import { loadHrPeople } from "@/lib/인사노무/profile";
import { todayKst } from "@/lib/time";
import PeopleDash from "./PeopleDash";

export default async function PeopleHome() {
  const today = todayKst();
  const people = await loadHrPeople(today);
  return (
    <div className="hp-page">
      <PageHead href="/hr/g/people" title="인사현황" mark={today} emoji="🪪" desc="재직 인원·근속·연령·고용형태·직군·입퇴사·챙길 일 한눈에 · 칸을 누르면 그 사람들" />
      <PeopleDash people={people} today={today} />
    </div>
  );
}
