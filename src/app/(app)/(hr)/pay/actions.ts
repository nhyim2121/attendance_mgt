"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { saveHourly } from "@/lib/인사노무/private";

/** 통상시급 저장 (관리자만). null = 지우기 */
export async function saveHourlyAction(name: string, hourly: number | null): Promise<{ ok?: string; error?: string }> {
  const u = await requireUser();
  if (u.role !== "관리자") return { error: "관리자만 시급을 고칠 수 있습니다." };
  if (!name.trim() || (hourly !== null && (!Number.isInteger(hourly) || hourly < 0 || hourly > 1_000_000))) return { error: "시급을 확인해 주세요." };
  try { await saveHourly(name.trim(), hourly); } catch (e) { return { error: e instanceof Error ? e.message : "저장하지 못했습니다." }; }
  revalidatePath("/pay");
  return { ok: hourly === null ? "시급을 지웠습니다." : `${name} 시급 ${hourly.toLocaleString("ko-KR")}원으로 저장했습니다.` };
}
