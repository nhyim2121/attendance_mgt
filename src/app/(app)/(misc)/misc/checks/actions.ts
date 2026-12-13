"use server";
/** 업무 체크리스트 · 연락처 카드 저장 (사람마다 따로). 화면이 가진 전체 내용을 그대로 받아 글자 수만 줄여 저장한다. */
import { revalidatePath } from "next/cache";
import { requirePerm, requireUser } from "@/lib/auth";
import type { ChecksData } from "@/lib/기타/checks";
import { saveChecks, saveContacts } from "@/lib/기타/checksStore";
import type { ContactsData } from "@/lib/기타/contacts";
import { todayKst } from "@/lib/time";

/** 글자는 500자까지, 배열은 400개까지 (깊이 6) */
function tidy<T>(v: T, depth = 0): T {
  if (typeof v === "string") return v.slice(0, 500) as T;
  if (depth > 6 || v === null || typeof v !== "object") return (typeof v === "number" || typeof v === "boolean" ? v : null) as T;
  if (Array.isArray(v)) return v.slice(0, 400).map((x) => tidy(x, depth + 1)) as T;
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).slice(0, 400).map(([k, x]) => [k.slice(0, 40), tidy(x, depth + 1)])) as T;
}
const tooBig = (v: unknown) => JSON.stringify(v).length > 400_000;

export async function saveChecksAction(d: ChecksData): Promise<{ ok?: string; error?: string }> {
  await requirePerm("update");
  const me = await requireUser();
  if (!d || typeof d !== "object" || tooBig(d)) return { error: "저장할 수 없는 내용입니다." };
  const x = tidy(d);
  await saveChecks(me.id, { start: x.start ?? {}, end: x.end ?? {}, orders: Array.isArray(x.orders) ? x.orders : [], reqs: Array.isArray(x.reqs) ? x.reqs : [] }, todayKst());
  revalidatePath("/misc/checks");
  return { ok: "저장했습니다." };
}

export async function saveContactsAction(d: ContactsData): Promise<{ ok?: string; error?: string }> {
  await requirePerm("update");
  const me = await requireUser();
  if (!d || typeof d !== "object" || tooBig(d)) return { error: "저장할 수 없는 내용입니다." };
  const x = tidy(d);
  await saveContacts(me.id, { mine: x.mine ?? null, freq: x.freq, vendors: Array.isArray(x.vendors) ? x.vendors : [] });
  revalidatePath("/misc/contacts");
  return { ok: "저장했습니다." };
}
