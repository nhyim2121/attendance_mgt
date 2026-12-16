"use server";
/** 접견실 전시품 명판 등록·고치기 (2026-12-15 시안 A+B 적용). 저장은 대장 ledger_rows(book = showcase), 사진은 그 줄의 첨부(ga_files ref lg:<id>).
 *  사진을 새로 넣으면 그 줄의 예전 사진(이미지)만 지우고 바꾼다. 관리자만. */
import { revalidatePath } from "next/cache";
import { requireAdmin, requirePerm } from "@/lib/auth";
import { bookOf } from "@/lib/대장/books";
import { cleanData, type Data } from "@/lib/대장/logic";
import * as store from "@/lib/대장/store";
import { addFile, deleteFile, loadFiles, moveFile } from "@/lib/총무/mail";

export type ShowRes = { ok?: string; error?: string; id?: number };

export async function saveShowcase(f: FormData): Promise<ShowRes> {
  await requirePerm("update");
  await requireAdmin();
  try {
    const book = bookOf("showcase")!;
    const id0 = Number(f.get("id") || 0);
    let old: Data = {};
    if (id0) {
      const row = await store.loadRow(id0);
      if (!row || row.book !== "showcase") return { error: "없는 전시품입니다." };
      old = row.data;
    }
    const raw: Data = { ...old, ...Object.fromEntries(book.fields.filter((x) => f.has(`f_${x.k}`)).map((x) => [x.k, String(f.get(`f_${x.k}`) ?? "").trim()])) };
    if (!raw.added) raw.added = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    if (!raw.status) raw.status = "확인 필요";
    const c = cleanData(book, raw);
    if (c.error) return { error: c.error };
    const photo = f.get("photo");
    if (photo instanceof File && photo.size) {
      if (!photo.type.startsWith("image/")) return { error: "사진은 그림 파일만 넣을 수 있어요." };
      if (photo.size > 15 * 1024 * 1024) return { error: "사진이 너무 커요 (15MB 이하)." };
    }
    const id = await store.saveRow("showcase", id0, c.data, c.day);
    if (photo instanceof File && photo.size) {
      const ref = store.rowRef(id);
      // 예전 사진은 지우지 않고 lgold:<id>에 보관 → 되돌리기로 다시 꺼냄 (2026-12-16)
      for (const x of (await loadFiles(ref)).get(ref) ?? []) if (x.mime.startsWith("image/")) await moveFile(x.id, `lgold:${id}`);
      await addFile(ref, photo.name || "photo.jpg", photo.type, new Uint8Array(await photo.arrayBuffer()));
    }
    revalidatePath("/ga/showcase");
    return { ok: id0 ? "고쳤어요" : "등록했어요", id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "저장하지 못했어요" };
  }
}

/** 상태만 바꾸기 (확인 필요 ↔ 확정, 치움) */
export async function setShowcaseStatus(id: number, status: string): Promise<ShowRes> {
  await requirePerm("update");
  await requireAdmin();
  if (!["확인 필요", "확정", "치움"].includes(status)) return { error: "없는 상태입니다." };
  const row = await store.loadRow(id);
  if (!row || row.book !== "showcase") return { error: "없는 전시품입니다." };
  await store.saveRow("showcase", id, { ...row.data, status }, row.day);
  revalidatePath("/ga/showcase");
  return { ok: "바꿨어요", id };
}

/** 사진 되돌리기: 지금 사진을 지우고, 보관해 둔 바로 전 사진(lgold:<id>의 마지막)을 다시 명판 사진으로 */
export async function undoShowcasePhoto(id: number): Promise<ShowRes> {
  await requirePerm("update");
  await requireAdmin();
  try {
    const ref = store.rowRef(id), old = `lgold:${id}`;
    const prev = ((await loadFiles(old)).get(old) ?? []).filter((x) => x.mime.startsWith("image/")).pop();
    if (!prev) return { error: "되돌릴 예전 사진이 없어요." };
    for (const x of (await loadFiles(ref)).get(ref) ?? []) if (x.mime.startsWith("image/")) await deleteFile(x.id);
    await moveFile(prev.id, ref);
    revalidatePath("/ga/showcase");
    return { ok: "사진을 되돌렸어요", id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "사진을 되돌리지 못했어요" };
  }
}
