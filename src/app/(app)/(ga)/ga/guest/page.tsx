/** 01 총무관리 › 일반행정 › 손님맞이: 자리표(200×80mm, 1인당 한글·영문)·환영 화면(A3 가로, 영상처럼). 관리자만. */
import { requireAdminPage } from "@/lib/auth";
import { getSetting } from "@/lib/store";
import { todayKst } from "@/lib/time";
import { cleanGuest, defaultGuest, GUEST_KEY, type GuestForm } from "@/lib/총무/guest";
import GuestDesk from "./GuestDesk";
import "../../../../ga-guest.css";

export const metadata = { title: "손님맞이 · 일반행정 · 총무관리 · 통합관리시스템" };

export default async function Page() {
  await requireAdminPage();
  const today = todayKst();
  const saved = await getSetting<Partial<GuestForm> | null>(GUEST_KEY, null);
  return <GuestDesk initial={saved ? cleanGuest(saved, today) : defaultGuest(today)} />;
}
