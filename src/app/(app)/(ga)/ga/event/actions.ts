"use server";
/** 사내 행사: 초대장 웹 앱 주소·마감 저장 (관리자만) */
import { revalidatePath } from "next/cache";
import { requireAdmin, requirePerm } from "@/lib/auth";
import { loadEventCfg, loadEventFixes, saveEventCfg, saveEventFixes } from "@/lib/총무/party";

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

/** 참석/불참 직접 고치기. a가 null이면 고친 것을 지우고 시트 답으로 되돌린다 */
export async function setEventAnswer(name: string, a: "참석" | "불참" | null, g: string, d: string): Promise<{ ok?: string; error?: string }> {
  await requirePerm("update");
  await requireAdmin();
  const n = name.trim(), k = n.replace(/\s+/g, "");
  if (!k) return { error: "이름이 없습니다" };
  if (a !== null && a !== "참석" && a !== "불참") return { error: "참석 또는 불참만 고를 수 있습니다" };
  const fx = await loadEventFixes();
  if (a === null) delete fx[k];
  else fx[k] = { a, n, g: String(g || "본사"), d: String(d || ""), at: new Date().toISOString() };
  await saveEventFixes(fx);
  revalidatePath("/ga/event");
  return { ok: a === null ? `${n}: 시트 답으로 되돌렸습니다` : `${n}: ${a}(으)로 고쳤습니다` };
}
