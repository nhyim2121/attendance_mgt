"use server";
/** 법인차량 서류함: 올리기 · 칸 옮기기 · 지우기 (2026-12-17). 파일은 차량 줄 첨부 ga_files ref 'lg:<id>/<칸>'. 관리자만. */
import { revalidatePath } from "next/cache";
import { requireAdmin, requirePerm } from "@/lib/auth";
import * as store from "@/lib/대장/store";
import { addFile, deleteFile, loadFiles, moveFile } from "@/lib/총무/mail";
import { classifyDoc, docRef, isKind } from "@/lib/총무/fleetDocs";

export type DocRes = { ok?: string; error?: string };
const MAX = 30 * 1024 * 1024;

async function carRow(id: number) {
  const row = id ? await store.loadRow(id) : null;
  return row && row.book === "vehicles" ? row : null;
}
/** 이 차의 첨부인지 확인 */
async function carFile(carId: number, fileId: number) {
  for (const [ref, list] of await loadFiles(`lg:${carId}`)) {
    if (ref !== `lg:${carId}` && !ref.startsWith(`lg:${carId}/`)) continue;
    const f = list.find((x) => x.id === fileId);
    if (f) return f;
  }
  return null;
}
const done = () => { revalidatePath("/ga/car/fleet"); revalidatePath("/ga/car"); };

/** kind = 칸 이름 또는 'auto'(파일 이름 보고 찾기 — 보험증권인데 날짜가 없으면 올해) */
export async function uploadCarDocs(f: FormData): Promise<DocRes> {
  await requirePerm("update");
  await requireAdmin();
  try {
    const id = Number(f.get("id") || 0);
    if (!(await carRow(id))) return { error: "없는 차량입니다." };
    const kind = String(f.get("kind") || "auto");
    if (kind !== "auto" && !isKind(kind)) return { error: "없는 서류 칸입니다." };
    const list = f.getAll("files").filter((x): x is File => x instanceof File && x.size > 0);
    if (!list.length) return { error: "올릴 파일을 골라 주세요." };
    const big = list.find((x) => x.size > MAX);
    if (big) return { error: `${big.name} 파일이 너무 커요 (30MB 이하).` };
    const y = new Date(Date.now() + 9 * 3600e3).getUTCFullYear();
    for (const x of list) {
      let k = kind === "auto" ? classifyDoc(x.name) : kind;
      if (k === "pol-") k = `pol-${y}`;
      await addFile(docRef(id, k), x.name, x.type || "application/octet-stream", new Uint8Array(await x.arrayBuffer()));
    }
    done();
    return { ok: `${list.length}개 올렸어요` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "올리지 못했어요" };
  }
}

export async function moveCarDoc(carId: number, fileId: number, kind: string): Promise<DocRes> {
  await requirePerm("update");
  await requireAdmin();
  if (!isKind(kind)) return { error: "없는 서류 칸입니다." };
  if (!(await carFile(carId, fileId))) return { error: "이 차의 서류가 아닙니다." };
  await moveFile(fileId, docRef(carId, kind));
  done();
  return { ok: "칸을 옮겼어요" };
}

export async function deleteCarDoc(carId: number, fileId: number): Promise<DocRes> {
  await requirePerm("delete");
  await requireAdmin();
  if (!(await carFile(carId, fileId))) return { error: "이 차의 서류가 아닙니다." };
  await deleteFile(fileId);
  done();
  return { ok: "지웠어요" };
}
