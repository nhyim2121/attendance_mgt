"use server";
import { requireAdmin, requirePerm } from "@/lib/auth";
import { setSetting } from "@/lib/store";
import { todayKst } from "@/lib/time";
import { cleanGuest, GUEST_KEY, type GuestForm } from "@/lib/총무/guest";

/** 손님맞이 입력 저장 (입력할 때마다 잠깐 뒤 자동 저장) */
export async function saveGuestAction(v: GuestForm): Promise<{ ok: boolean; error?: string }> {
  await requirePerm("update");
  await requireAdmin();
  try {
    await setSetting(GUEST_KEY, cleanGuest(v, todayKst()));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "저장하지 못했습니다" };
  }
}
