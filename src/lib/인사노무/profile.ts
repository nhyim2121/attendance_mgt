import "server-only";
/** 인사 정보(emp_private.profile) 읽기·저장과, 인사관리 화면용 직원 줄 만들기. 관리자만 (emp_private RLS). */
import * as ledger from "@/lib/대장/store";
import { getSetting, loadEmployees } from "@/lib/store";
import { createClient } from "../supabase/server";
import { buildPeople, type EmpProfile, type HrPerson, PROFILE_FIELDS } from "./hrPeople";
import type { DateStr } from "../time";

export async function loadPrivBasics(): Promise<Record<string, { birth: string | null; rrnMask: string; profile: EmpProfile }>> {
  const sb = await createClient();
  const { data, error } = await sb.from("emp_private").select("name, birth, rrn_mask, profile");
  if (error) throw new Error(`인사 정보 읽기 실패: ${error.message}`);
  return Object.fromEntries((data as { name: string; birth: string | null; rrn_mask: string; profile: EmpProfile | null }[])
    .map((r) => [r.name, { birth: r.birth, rrnMask: r.rrn_mask ?? "", profile: r.profile ?? {} }]));
}

/** 정해진 칸만, 앞뒤 공백 빼고, 빈칸은 버린다 */
export function cleanProfile(p: Record<string, unknown>): EmpProfile {
  const out: Record<string, string> = {};
  for (const f of PROFILE_FIELDS) {
    const v = String(p?.[f.k] ?? "").trim().slice(0, 200);
    if (!v) continue;
    if (f.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(v)) continue;
    out[f.k] = v;
  }
  return out as EmpProfile;
}

export async function saveProfile(name: string, p: EmpProfile): Promise<void> {
  const sb = await createClient();
  const { error } = await sb.from("emp_private").upsert({ name, profile: p, updated_at: new Date().toISOString() }, { onConflict: "name" });
  if (error) throw new Error(`인사 정보 저장 실패: ${error.message}`);
}

/** 기준일 기준 모든 직원(퇴사자 포함)의 인사 줄 */
export async function loadHrPeople(day: DateStr): Promise<HrPerson[]> {
  const [emps, priv, lic, qual] = await Promise.all([
    loadEmployees(), loadPrivBasics(), ledger.loadRows("licenses"),
    getSetting<{ people?: Record<string, { prev?: number; edu?: string; careers?: { from: string; to: string; related: boolean }[] }> }>("qual_people", {}),
  ]);
  const certRows = lic.map((r) => ({ emp: r.data.emp ?? "", name: r.data.name ?? "", role: r.data.role && r.data.role !== "선임 아님" ? r.data.role : "", got: r.data.got ?? "", renew: r.data.renew ?? "" }))
    .filter((c) => c.emp && c.name);
  return buildPeople({ emps, priv, certRows, qual: qual.people ?? {} }, day);
}
