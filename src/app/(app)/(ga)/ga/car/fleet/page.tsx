/** 01 총무관리 › 차량관리 › 법인차량 대장 (2026-12-17 시안 'F 서류 점검표 + C 차 한 대' 적용).
 *  위 = 차 × 서류 점검표(보험·검사 상태 함께), 아래 = 고른 차 한 대(서류함 · 기본 · 보험 · 검사·정비). 관리자만.
 *  칸 하나하나 고치기는 대장 표(/ga/b/vehicles) 그대로. */
import { requireAdminPage } from "@/lib/auth";
import { loadFleet } from "@/lib/총무/fleet";
import FleetDesk from "./FleetDesk";
import "../../../../../ga-car.css";

export const metadata = { title: "법인차량 대장 · 차량관리 · 통합관리시스템" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdminPage();
  const sp = await searchParams;
  return <FleetDesk d={await loadFleet()} pick={Number(sp.car) || 0} />;
}
