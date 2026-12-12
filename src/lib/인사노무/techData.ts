import "server-only";
/** 기술자·자격증 관리 (2026-12-12, 인사관리 안): 직원 명부 + 자격증·선임 대장 + 인사 정보(학력·전공) + 정비적격심사 경력(4대보험 이력)
 *  + 업종별 설정(settings 'tech_people')을 한 사람 한 줄로 모아 업종별 기술자 등급을 계산한다. */
import * as ledger from "@/lib/대장/store";
import { getSetting, loadEmployees } from "@/lib/store";
import { asOf, employedOn, type Employee } from "./employees";
import { loadPrivBasics } from "./profile";
import { loadQualSettings } from "./qualData";
import { careerMonths, companyMonths } from "./qualGrade";
import { certFields, elecGrade, GRADE4, type Grade4, elecLevel, elecReq, fireAssist, fireGrade, fireReq, type Field, type FieldGrade, mechInfo, mechReq, type PersonIn, type Req, type TechPerson } from "./techRules";
import type { DateStr } from "../time";

export interface TechCert { id: number; name: string; got: string; role: string; renew: string; no: string; grade: string; fields: Field[] }
export interface TechRow {
  name: string; dept: string; rank: string; active: boolean; join: string;
  edu: string; major: string; grad: string; certs: TechCert[]; roles: { id: number; role: string; cert: string; renew: string }[];
  t: TechPerson; workDefault: Record<Field | "gas", boolean>;
  /** 협회 경력수첩·자격수첩 (대장의 '전기공사기술자 경력수첩'·'소방기술인정자격수첩' 줄이나 해당 선임): 등급 또는 "등록" */
  book: { elec: string; fire: string };
  elec: FieldGrade; fire: FieldGrade; fireAssist: { ok: boolean; why: string }; mech: ReturnType<typeof mechInfo>;
  months: Record<Field | "gas", number>;
}
export interface TechData { day: DateStr; rows: TechRow[]; left: TechRow[]; req: Record<Field, Req[]>; roleRows: RoleRow[] }
export interface RoleRow { id: number; role: string; emp: string; cert: string; got: string; renew: string; active: boolean; dept: string; rank: string }

export const loadTechPeople = async () => getSetting<Record<string, TechPerson>>("tech_people", {});

export async function loadTech(day: DateStr): Promise<TechData> {
  const [emps, lic, priv, qual, tp] = await Promise.all([loadEmployees(), ledger.loadRows("licenses"), loadPrivBasics(), loadQualSettings(), loadTechPeople()]);
  const byEmp = new Map<string, TechCert[]>();
  for (const r of lic) {
    const d = r.data, emp = (d.emp ?? "").trim();
    if (!emp || !d.name) continue;
    const c: TechCert = { id: r.id, name: d.name, got: d.got ?? "", role: d.role && d.role !== "선임 아님" ? d.role : "", renew: d.renew ?? "", no: d.no ?? "", grade: (d.grade ?? "").trim(), fields: certFields(d.name) };
    byEmp.set(emp, [...(byEmp.get(emp) ?? []), c]);
  }
  const empMap = new Map(emps.map((e) => [e.name, e]));
  const build = (e: Employee): TechRow => {
    const cur = asOf(e, day);
    const certs = (byEmp.get(e.name) ?? []).sort((a, b) => (a.got || "9").localeCompare(b.got || "9"));
    const prof = priv[e.name]?.profile ?? {};
    const q = qual.people[e.name] ?? {};
    const t = tp[e.name] ?? {};
    const edu = prof.edu || (q.edu === "석사 이상" ? "석사" : q.edu) || "";
    const grad = t.grad || q.eduDate || "";
    const workDefault = {
      elec: certs.some((c) => c.fields.includes("elec")),
      fire: certs.some((c) => c.fields.includes("fire")),
      mech: certs.some((c) => c.fields.includes("mech")),
      gas: certs.some((c) => /가스/.test(c.name)),
    };
    const on = (f: Field | "gas") => t.work?.[f] ?? workDefault[f];
    const work = (f: Field | "gas", after = "") => (on(f) ? companyMonths(e, day, after) + careerMonths(q.careers, day, after) + (after || q.careers?.length ? 0 : Math.max(0, q.prev ?? 0)) : 0);
    const p: PersonIn = { name: e.name, dept: cur.dept, rank: cur.rank, edu, major: prof.major ?? "", grad, three: !!t.three, certs: certs.map((c) => ({ name: c.name, got: c.got })), work, t };
    const bk = (re: RegExp, role: RegExp) => { const c = certs.filter((x) => re.test(x.name) || role.test(x.role)); if (!c.length) return ""; const g = c.map((x) => x.grade).find((x) => (GRADE4 as readonly string[]).includes(x)); return g || c.map((x) => x.role.match(/주된|보조/)?.[0]).find(Boolean) || c.map((x) => x.grade).find(Boolean) || "등록"; };
    const book = { elec: bk(/전기공사기술자/, /^전기공사기술자/), fire: bk(/소방기술(인정|자)/, /^소방기술자/) };
    return {
      name: e.name, book, dept: cur.dept, rank: cur.rank, active: employedOn(e, day), join: e.joinDate ?? "", edu, major: prof.major ?? "", grad,
      certs, roles: certs.filter((c) => c.role).map((c) => ({ id: c.id, role: c.role, cert: c.name, renew: c.renew })), t, workDefault,
      elec: elecGrade(p), fire: fireGrade(p), fireAssist: fireAssist(p), mech: mechInfo(p),
      months: { elec: work("elec"), fire: work("fire"), mech: work("mech"), gas: work("gas") },
    };
  };
  const all = emps.map(build);
  const rows = all.filter((r) => r.active);
  const left = all.filter((r) => !r.active && r.certs.length);
  const req: Record<Field, Req[]> = {
    elec: elecReq(rows.map((r) => ({ name: r.name, g: r.elec.grade ? r.elec : (GRADE4 as readonly string[]).includes(r.book.elec) ? { ...r.elec, grade: r.book.elec as Grade4 } : r.elec, book: r.book.elec, hiCert: r.certs.some((c) => c.got && ["기술사", "기능장", "기사", "산업기사"].includes(elecLevel(c.name))) }))),
    fire: fireReq(rows.map((r) => ({ name: r.name, certs: r.certs.filter((c) => c.got).map((c) => c.name), assist: r.fireAssist, book: r.book.fire }))),
    mech: mechReq(rows.map((r) => ({ name: r.name, info: r.mech }))),
  };
  const roleRows: RoleRow[] = lic.filter((r) => r.data.role && r.data.role !== "선임 아님" && r.data.emp).map((r) => {
    const e = empMap.get(r.data.emp!.trim());
    const cur = e ? asOf(e, day) : null;
    return { id: r.id, role: r.data.role!, emp: r.data.emp!.trim(), cert: r.data.name ?? "", got: r.data.got ?? "", renew: r.data.renew ?? "", active: !!e && employedOn(e, day), dept: cur?.dept ?? "", rank: cur?.rank ?? "" };
  });
  return { day, rows, left, req, roleRows };
}

/** 법정 선임 자리: 근거와 필요 인원 (대장의 '선임' 목록 순서) */
export const ROLE_INFO: Record<string, { law: string; need?: number; cycle?: string }> = {
  "안전관리자": { law: "산업안전보건법 §17", cycle: "신규 3개월 내 · 보수 2년" },
  "보건관리자": { law: "산업안전보건법 §18", cycle: "신규 3개월 내 · 보수 2년" },
  "관리감독자": { law: "산업안전보건법 §16", cycle: "매년 16시간" },
  "안전보건관리책임자": { law: "산업안전보건법 §15", cycle: "신규 6개월 내 · 보수 2년" },
  "안전보건관리담당자": { law: "산업안전보건법 §19", cycle: "보수 2년" },
  "전기안전관리자": { law: "전기안전관리법 §22", cycle: "실무교육 3년" },
  "전기공사기술자 (등록)": { law: "전기공사업법 시행령 별표 3", need: 3, cycle: "등록기준 신고 3년" },
  "시공관리책임자": { law: "전기공사업법 §17의2" },
  "소방기술자 (주된 인력)": { law: "소방시설공사업법 시행령 별표 1", need: 1, cycle: "실무교육 2년" },
  "소방기술자 (보조 인력)": { law: "소방시설공사업법 시행령 별표 1", need: 2, cycle: "실무교육 2년" },
  "소방안전관리자": { law: "화재예방법 §24", cycle: "실무교육 2년" },
  "소방안전관리보조자": { law: "화재예방법 §24", cycle: "실무교육 2년" },
  "환경기술인": { law: "대기·물환경보전법", cycle: "교육 3년" },
  "기업부설연구소 연구원": { law: "기초연구법 §14의2" },
};
