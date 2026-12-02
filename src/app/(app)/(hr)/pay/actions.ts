"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { PAY_CLOSE_KEY, PAY_STEPS, type PayClose } from "@/lib/인사노무/overtimePay";
import { saveHourly } from "@/lib/인사노무/private";
import * as store from "@/lib/store";
import { todayKst } from "@/lib/time";

const OWNER = "김도아"; // 담당 칸에 남는 이름 (근무 확인부와 같음)

/** 통상시급 저장 (관리자만). null = 지우기 */
export async function saveHourlyAction(name: string, hourly: number | null): Promise<{ ok?: string; error?: string }> {
  const u = await requireUser();
  if (u.role !== "관리자") return { error: "관리자만 시급을 고칠 수 있습니다." };
  if (!name.trim() || (hourly !== null && (!Number.isInteger(hourly) || hourly < 0 || hourly > 1_000_000))) return { error: "시급을 확인해 주세요." };
  try { await saveHourly(name.trim(), hourly); } catch (e) { return { error: e instanceof Error ? e.message : "저장하지 못했습니다." }; }
  revalidatePath("/pay");
  return { ok: hourly === null ? "시급을 지웠습니다." : `${name} 시급 ${hourly.toLocaleString("ko-KR")}원으로 저장했습니다.` };
}

/** 수당계산서 결재 표시: 담당 → 팀장 → 대표이사. 앞 단계를 풀면 뒤 단계도 풀린다 (관리자만) */
export async function setPayClose(emp: string, month: string, step: keyof PayClose, on: boolean): Promise<{ ok?: string; error?: string }> {
  const u = await requireUser();
  if (u.role !== "관리자") return { error: "관리자만 할 수 있습니다." };
  const i = PAY_STEPS.findIndex(([k]) => k === step);
  if (i < 0 || !emp || !/^\d{4}-\d{2}$/.test(month)) return { error: "잘못된 요청입니다." };
  const all = await store.getSetting<Record<string, PayClose>>(PAY_CLOSE_KEY, {});
  const key = `${emp}|${month}`, cur: PayClose = { ...all[key] };
  if (on) {
    if (i > 0 && !cur[PAY_STEPS[i - 1][0]]) return { error: `${PAY_STEPS[i - 1][1]} 결재를 먼저 해 주세요.` };
    cur[step] = { by: step === "own" ? OWNER : "", at: todayKst() };
  } else for (const [k] of PAY_STEPS.slice(i)) delete cur[k];
  const next = { ...all };
  if (Object.keys(cur).length) next[key] = cur; else delete next[key];
  await store.setSetting(PAY_CLOSE_KEY, next);
  revalidatePath("/pay");
  return { ok: on ? `${PAY_STEPS[i][1]} 결재를 표시했습니다.` : "결재 표시를 풀었습니다." };
}
