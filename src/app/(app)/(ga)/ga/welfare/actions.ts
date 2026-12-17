"use server";
/** 복리후생: 경조사 저장·할 일 체크·지우기, 경조금 기준표·연간 할 일 저장 (관리자만) */
import { revalidatePath } from "next/cache";
import { requireAdmin, requirePerm } from "@/lib/auth";
import { setSetting } from "@/lib/store";
import * as ledger from "@/lib/대장/store";
import { CAL_KEY, cleanCal, cleanStd, FAMILY_KINDS, needSteps, STD_KEY, type CalItem, type StdRow } from "@/lib/총무/welfareStd";

type Res = { ok?: string; error?: string; id?: number };
const done = () => { revalidatePath("/ga/welfare"); revalidatePath("/ga/welfare/family"); revalidatePath("/ga/b/family"); };

export interface FamIn {
  id: number; emp: string; dept: string; kind: string; target: string; day: string; place: string; when: string;
  money: number; flower: string; leave: number; supply: string; steps: string[]; note: string;
}

function statusOf(f: FamIn) {
  const need = needSteps(f);
  return need.every((k) => f.steps.includes(k)) ? "끝" : "진행 중";
}

export async function saveFamily(f: FamIn): Promise<Res> {
  await requirePerm(f.id ? "update" : "create");
  await requireAdmin();
  if (!f.emp.trim()) return { error: "직원을 넣어 주세요" };
  if (!FAMILY_KINDS.includes(f.kind)) return { error: "무슨 일인지 골라 주세요" };
  if (!/^\d{4}-\d\d-\d\d$/.test(f.day)) return { error: "날짜를 넣어 주세요" };
  if (f.id) {
    const row = await ledger.loadRow(f.id);
    if (!row || row.book !== "family") return { error: "경조사 기록을 찾지 못했습니다" };
  }
  const data: Record<string, string> = {
    emp: f.emp.trim(), dept: f.dept.trim(), kind: f.kind, target: f.target.trim(), day: f.day, place: f.place.trim(), when: f.when.trim(),
    money: f.money ? String(Math.round(f.money)) : "", flower: f.flower, leave: f.leave ? String(f.leave) : "", supply: f.supply,
    steps: [...new Set(f.steps)].join(","), status: statusOf(f), note: f.note.trim(),
  };
  const id = await ledger.saveRow("family", f.id, data, f.day);
  done();
  return { ok: "저장했습니다", id };
}

export async function toggleStep(id: number, key: string, on: boolean): Promise<Res> {
  await requirePerm("update");
  await requireAdmin();
  const row = await ledger.loadRow(id);
  if (!row || row.book !== "family") return { error: "경조사 기록을 찾지 못했습니다" };
  const steps = new Set((row.data.steps ?? "").split(",").filter(Boolean));
  if (on) steps.add(key); else steps.delete(key);
  const d = row.data;
  const f = { kind: d.kind ?? "", flower: d.flower ?? "", money: Number(d.money) || 0, leave: Number(d.leave) || 0, supply: d.supply ?? "" };
  const need = needSteps(f);
  await ledger.saveRow("family", id, { ...d, steps: [...steps].join(","), status: need.every((k) => steps.has(k)) ? "끝" : "진행 중" }, row.day);
  done();
  return { ok: "고쳤습니다" };
}

export async function deleteFamily(id: number): Promise<Res> {
  await requirePerm("delete");
  await requireAdmin();
  const row = await ledger.loadRow(id);
  if (!row || row.book !== "family") return { error: "경조사 기록을 찾지 못했습니다" };
  await ledger.deleteRow(id);
  done();
  return { ok: "지웠습니다" };
}

export async function saveStd(rows: StdRow[]): Promise<Res> {
  await requirePerm("update");
  await requireAdmin();
  await setSetting(STD_KEY, cleanStd(rows));
  done();
  return { ok: "기준표를 저장했습니다" };
}

export async function saveCal(items: CalItem[]): Promise<Res> {
  await requirePerm("update");
  await requireAdmin();
  await setSetting(CAL_KEY, cleanCal(items));
  revalidatePath("/ga/welfare");
  return { ok: "연간 할 일을 저장했습니다" };
}
