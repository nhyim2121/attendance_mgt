/** 06 경영기획·지원 › 사업계획 › 2027년 사업계획서: 내용은 한 번 쓰고, 출력할 때 시안을 골라 인쇄·PDF·PPT 저장. 관리자만. */
import { requireAdminPage } from "@/lib/auth";
import "../../../plan-biz.css";

export const metadata = { title: "2027년 사업계획서 · 경영기획·지원 · 통합관리시스템" };

export default async function Page() {
  await requireAdminPage();
  return <iframe className="pb-frame" src="/api/plan/app" title="2027년 관리팀 사업계획서" />;
}
