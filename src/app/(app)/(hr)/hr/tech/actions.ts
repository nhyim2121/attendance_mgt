"use server";
/** 기술자·자격증 관리: 사람별 업종 정보(졸업일·관련학과·업종별 경력 인정·양성교육·건설기술인) 저장 → settings 'tech_people' */
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { setSetting } from "@/lib/store";
import { loadTechPeople } from "@/lib/인사노무/techData";
import { isDate, type TechPerson } from "@/lib/인사노무/techRules";

export async function saveTechPerson(f: FormData): Promise<void> {
  await requireAdmin();
  const name = String(f.get("name") ?? "").trim();
  if (!name) return;
  const s = (k: string) => String(f.get(k) ?? "").trim();
  const tri = (k: string) => (s(k) === "1" ? true : s(k) === "0" ? false : undefined);
  const work: TechPerson["work"] = {};
  for (const k of ["elec", "fire", "mech", "gas"] as const) { const v = tri(`w_${k}`); if (v !== undefined) work[k] = v; }
  const fm = s("fireMajor");
  const em = s("elecMajor");
  const p: TechPerson = {
    ...(isDate(s("grad")) ? { grad: s("grad") } : {}),
    ...(f.get("three") ? { three: true } : {}),
    ...(em === "y" || em === "n" ? { elecMajor: em } : {}),
    ...(["both", "mech", "elec", "none"].includes(fm) ? { fireMajor: fm as TechPerson["fireMajor"] } : {}),
    ...(f.get("fireHigh") ? { fireHigh: true } : {}),
    ...(Object.keys(work).length ? { work } : {}),
    ...(f.get("elecEdu") ? { elecEdu: true } : {}),
    ...(f.get("gasEdu") ? { gasEdu: true } : {}),
    ...(["특급", "고급", "중급", "초급"].includes(s("cm")) ? { cm: s("cm"), cmField: s("cmField").slice(0, 20) || "기계" } : {}),
  };
  const all = { ...(await loadTechPeople()) };
  if (Object.keys(p).length) all[name] = p; else delete all[name];
  await setSetting("tech_people", all);
  revalidatePath("/hr/tech", "layout");
}
