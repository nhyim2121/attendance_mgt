/** 01 총무관리 › 일반행정 › 사내 행사 › 초대장 (2026-12-26 시안 B 모바일 · C 접이 카드 적용).
 *  문구를 고치고 저장, 카드는 A4 양면 인쇄. 일시·장소·식순은 준비 보드에서. 관리자만. */
import { requireAdminPage } from "@/lib/auth";
import { inviteTemplate, loadEventCfg, loadInvite } from "@/lib/총무/party";
import InviteDesk from "./InviteDesk";
import "../../../../../ga-event.css";
import "../../../../../ga-event-prep.css";
import "../../../../../ga-event-card.css";

export const metadata = { title: "송년회 초대장 · 사내 행사 · 총무관리 · 통합관리시스템" };

export default async function Page() {
  await requireAdminPage();
  const [cfg, data, tpl] = await Promise.all([loadEventCfg(), loadInvite(), inviteTemplate()]);
  return <InviteDesk url={cfg.url} data={data} tpl={tpl} />;
}
