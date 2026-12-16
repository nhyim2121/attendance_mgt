/** 01 총무관리 › 차량관리 홈 (2026-12-16 시안 'A+C 합침' 적용): 차량 × 월 일정판(줄마다 왼쪽에 차량 카드) + 보험 만기·올해 보험료·챙길 일. 관리자만.
 *  자료 = 대장 vehicles · vehpay · vehfix · drivelog (lib/총무/car.ts). */
import { requireAdminPage } from "@/lib/auth";
import { loadCarHome } from "@/lib/총무/car";
import CarHome from "./CarHome";
import "../../../../ga-car.css";

export const metadata = { title: "차량관리 · 총무관리 · 통합관리시스템" };

export default async function Page() {
  await requireAdminPage();
  return <CarHome d={await loadCarHome()} />;
}
