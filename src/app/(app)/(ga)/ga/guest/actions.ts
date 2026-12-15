"use server";
import { requireAdmin, requirePerm } from "@/lib/auth";
import { getSetting, setSetting } from "@/lib/store";
import { todayKst } from "@/lib/time";
import { cleanEnMap, cleanGuest, GUEST_EN_KEY, GUEST_KEY, type GuestForm } from "@/lib/총무/guest";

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

/** 직원 한 사람의 자리표 직함·영문 이름·영문 직함을 기억 (다음 방문에도 그대로). 모두 비우면 자동으로 되돌림 */
export async function saveGuestEnAction(name: string, v: { tko: string; en: string; ten: string }): Promise<{ ok: boolean; error?: string }> {
  await requirePerm("update");
  await requireAdmin();
  try {
    const map = cleanEnMap(await getSetting<unknown>(GUEST_EN_KEY, {}));
    if (!v.tko.trim() && !v.en.trim() && !v.ten.trim()) delete map[name];
    else map[name] = { tko: v.tko.trim(), en: v.en.trim(), ten: v.ten.trim() };
    await setSetting(GUEST_EN_KEY, cleanEnMap(map));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "저장하지 못했습니다" };
  }
}
