"use server";
/** 업무 안내 패널 저장·지우기 (관리자만). 화면 주소별로 settings 'work_guides'에 둔다 */
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { cleanGuide, GUIDE_KEY, type Guide } from "@/lib/guide";
import { getSetting, setSetting } from "@/lib/store";

type Res = { ok?: string; error?: string };

export async function saveGuide(path: string, guide: Guide | null): Promise<Res> {
  await requireAdmin();
  if (!/^\/[\w/-]{0,80}$/.test(path)) return { error: "주소가 올바르지 않습니다" };
  const g = guide === null ? null : cleanGuide(guide);
  if (guide !== null && !g) return { error: "단계를 하나 이상 적어 주세요" };
  const all = { ...(await getSetting<Record<string, unknown>>(GUIDE_KEY, {})), [path]: g };
  await setSetting(GUIDE_KEY, all);
  revalidatePath("/", "layout");
  return { ok: g ? "업무 안내를 저장했습니다" : "이 화면의 업무 안내를 지웠습니다" };
}

/** 고친 것을 버리고 처음 예시로 */
export async function resetGuide(path: string): Promise<Res> {
  await requireAdmin();
  const all = { ...(await getSetting<Record<string, unknown>>(GUIDE_KEY, {})) };
  delete all[path];
  await setSetting(GUIDE_KEY, all);
  revalidatePath("/", "layout");
  return { ok: "처음 예시로 되돌렸습니다" };
}
