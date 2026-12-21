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

/** 참석/불참·가족 수 직접 고치기. a가 null이면 고친 것을 지우고 시트 답으로 되돌린다. f: 가족 수 (null이면 시트 그대로) */
export async function setEventAnswer(name: string, a: "참석" | "불참" | null, g: string, d: string, f: number | null = null): Promise<{ ok?: string; error?: string }> {
  await requirePerm("update");
  await requireAdmin();
  const n = name.trim(), k = n.replace(/\s+/g, "");
  if (!k) return { error: "이름이 없습니다" };
  if (a !== null && a !== "참석" && a !== "불참") return { error: "참석 또는 불참만 고를 수 있습니다" };
  if (f !== null && !(Number.isInteger(f) && f >= 0 && f <= 20)) return { error: "가족 수는 0~20명으로 적어 주세요" };
  const fx = await loadEventFixes();
  if (a === null) delete fx[k];
  else fx[k] = { a, n, g: String(g || "본사"), d: String(d || ""), at: new Date().toISOString(), ...(a === "참석" && f !== null ? { f } : {}) };
  await saveEventFixes(fx);
  revalidatePath("/ga/event");
  return { ok: a === null ? `${n}: 시트 답으로 되돌렸습니다` : `${n}: ${a}${a === "참석" && f !== null ? ` · 가족 ${f}명` : ""}(으)로 고쳤습니다` };
}
