/** 01 총무관리 › 복리후생 › 복리후생 홈 (2026-12-17 시안 A 적용): 챙길 일(자동) · 앞으로 12달 달력(표준 할 일 + 실제 일) · 경조사·기숙사·근속 요약. 관리자만. */
import { requireAdminPage } from "@/lib/auth";
import { loadWelfareHome } from "@/lib/총무/welfare";
import WelfareHome from "./WelfareHome";
import "../../../../ga-welfare.css";

export const metadata = { title: "복리후생 홈 · 총무관리 · 통합관리시스템" };

export default async function Page() {
  await requireAdminPage();
  return <WelfareHome d={await loadWelfareHome()} />;
}
