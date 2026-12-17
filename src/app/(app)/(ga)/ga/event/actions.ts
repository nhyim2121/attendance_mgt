"use server";
/** 사내 행사: 초대장 웹 앱 주소·마감 저장 (관리자만) */
import { revalidatePath } from "next/cache";
import { requireAdmin, requirePerm } from "@/lib/auth";
import { loadEventCfg, saveEventCfg } from "@/lib/총무/party";

export async function saveEventSetup(url: string, deadline: string): Promise<{ ok?: string; error?: string }> {
  await requirePerm("update");
  await requireAdmin();
  const u = url.trim();
  if (u && !/^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(u)) return { error: "웹 앱 주소는 https://script.google.com/macros/s/…/exec 모양이어야 합니다" };
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(deadline)) return { error: "마감 시각이 올바르지 않습니다" };
  const cfg = await loadEventCfg();
  await saveEventCfg({ ...cfg, url: u, deadline });
  revalidatePath("/ga/event");
  return { ok: "저장했습니다" };
}
