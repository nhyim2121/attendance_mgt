/** 인사관리 통합 화면 (/hr/people, 2026-12-14 시안 A·B·C·D 통합) 데이터.
 *  직원 명부(인사 정보·자격증) + 대장(입퇴사·근로계약·인사발령·인사평가·외국인·제증명) + 선임 현황을 모아
 *  한눈에(숫자·기한 칸·부서·근속·최근 변동) · 입사→재직→퇴사 흐름(진행 중인 사람과 단계별 확인)을 만든다. 서버 전용. */
import "server-only";
import * as ledger from "@/lib/대장/store";
import type { Data, Row } from "@/lib/대장/logic";
import { addDays, type DateStr } from "@/lib/time";
import { daysBetween, type HrPerson, type PersonRec, sortDepts, TENURE_BANDS } from "./hrPeople";
import { loadHrPeople } from "./profile";
import { loadTech } from "./techData";

export type DueCat = "신고" | "계약" | "자격" | "챙길";
export interface Due { cat: DueCat; d: number | null; date: string; who: string; what: string; sub: string; href: string }
export interface Step { label: string; done: boolean; note?: string }
export interface Flow { kind: "입사" | "퇴사"; who: string; dept: string; day: string; steps: Step[]; href: string }
export interface Ongoing { label: string; n: number; sub: string; href: string; hot?: boolean }
export interface Change { day: string; kind: string; who: string; sub: string }
export interface Hub {
  today: DateStr; people: HrPerson[];
  kpi: { staff: number; prevStaff: number; joinM: number; leaveM: number; joinY: number; leaveY: number; due7: number; late: number; avgT: number; avgAge: number | null; techN: number; vacant: number };
  dues: Due[]; depts: [string, number][]; types: [string, number][]; tenure: [string, number][];
  changes: Change[]; flows: Flow[]; ongoing: Ongoing[];
}

const B = (k: string) => `/hr/b/${k}`;
const edit = (k: string, id: number) => `${B(k)}?edit=${id}#form`;
const staffOf = (name: string) => `/employees?p=${encodeURIComponent(name)}`;
const open = (r: Row, k: string, done: string[]) => !done.includes(r.data[k] ?? "");

export async function loadHub(today: DateStr): Promise<Hub> {
  const [people, tech, onoff, contracts, appts, evals, foreign, certs] = await Promise.all([
    loadHrPeople(today), loadTech(today),
    ...["onoff", "contracts", "appointments", "evaluations", "foreign", "certificates"].map((k) => ledger.loadRows(k)),
  ]);
  const A = people.filter((p) => p.active);
  const by = new Map(people.map((p) => [p.name, p]));
  const left = (d: string) => (d ? daysBetween(today, d) : null);
  const within = (d: string, lo: number, hi: number) => { const n = left(d); return n !== null && n >= lo && n <= hi; };
  const dues: Due[] = [];
  const push = (x: Due) => { if (!dues.some((y) => y.who === x.who && y.what === x.what && y.date === x.date)) dues.push(x); };

  // 1. 신고·법정 기한: 입퇴사 대장 (진행 중)
  const onoffOpen = onoff.filter((r) => open(r, "status", ["처리 완료"]));
  for (const r of onoffOpen) {
    const d = r.data, who = d.emp ?? "", k = d.kind === "퇴사" ? "상실" : "취득";
    if (d.insDue && !d.insDone) push({ cat: "신고", d: left(d.insDue), date: d.insDue, who, what: `4대보험 ${k}신고`, sub: `${d.kind} ${d.day ?? ""}`, href: edit("onoff", r.id) });
    if (d.kind === "퇴사" && d.payDue) push({ cat: "신고", d: left(d.payDue), date: d.payDue, who, what: "퇴직금·임금 정산", sub: "퇴사일부터 14일 안", href: edit("onoff", r.id) });
  }
  // 2. 계약·수습·평가
  for (const p of A) {
    if (p.contractEnd && within(p.contractEnd, -30, 90)) push({ cat: "계약", d: left(p.contractEnd), date: p.contractEnd, who: p.name, what: "계약 만료", sub: `${p.empType || "계약"} · 재계약 여부`, href: staffOf(p.name) });
    const pe = p.probationEnd || (p.join && within(p.join, -100, 0) ? addDays(p.join as DateStr, 90) : "");
    if (pe && within(pe, -14, 60)) push({ cat: "계약", d: left(pe), date: pe, who: p.name, what: "수습 종료", sub: "수습 평가 · 정규 전환", href: staffOf(p.name) });
  }
  for (const r of contracts.filter((r) => open(r, "status", ["만료·종료", "재계약함"]))) {
    const d = r.data;
    if (d.to && within(d.to, -30, 60) && by.get(d.emp ?? "")?.active) push({ cat: "계약", d: left(d.to), date: d.to, who: d.emp ?? "", what: `${d.kind || "계약"} 종료`, sub: "근로계약서 대장", href: edit("contracts", r.id) });
  }
  for (const r of evals.filter((r) => open(r, "status", ["반영 완료"]))) {
    const d = r.data;
    if (d.due && within(d.due, -30, 30)) push({ cat: "계약", d: left(d.due), date: d.due, who: d.emp ?? "", what: `${d.kind || "인사평가"} 마감`, sub: d.rater ? `평가자 ${d.rater}` : "인사평가", href: edit("evaluations", r.id) });
  }
  // 3. 자격·선임·체류·병역특례
  for (const p of A) {
    for (const c of p.certs) if (c.renew && within(c.renew, -30, 90)) push({ cat: "자격", d: left(c.renew), date: c.renew, who: p.name, what: `${c.name} 갱신·보수교육`, sub: c.role || "자격증", href: "/hr/tech/certs" });
    if (p.special && p.milUntil && within(p.milUntil, -30, 90)) push({ cat: "자격", d: left(p.milUntil), date: p.milUntil, who: p.name, what: `${p.military} 복무 만료`, sub: "병역특례", href: staffOf(p.name) });
  }
  const vacant = tech.roleRows.filter((r) => !r.active);
  for (const r of vacant) push({ cat: "자격", d: null, date: "", who: r.role, what: "선임 빈 자리", sub: `${r.emp} 퇴사 → 새로 선임`, href: "/hr/tech/roles" });
  for (const r of foreign.filter((r) => open(r, "status", ["출국·퇴사"]))) {
    const d = r.data;
    if (d.stay && within(d.stay, -30, 60)) push({ cat: "자격", d: left(d.stay), date: d.stay, who: d.emp ?? "", what: "체류기간 만료", sub: d.visa ? `외국인 · ${d.visa}` : "외국인", href: edit("foreign", r.id) });
    if (d.permit && within(d.permit, -30, 90)) push({ cat: "자격", d: left(d.permit), date: d.permit, who: d.emp ?? "", what: "고용허가 만료", sub: "재고용·연장 신청", href: edit("foreign", r.id) });
  }
  // 4. 서류·챙길 일
  for (const r of onoffOpen) {
    const d = r.data;
    if (d.docs === "받을 것 남음") push({ cat: "챙길", d: null, date: "", who: d.emp ?? "", what: `${d.kind} 서류 남음`, sub: d.kind === "퇴사" ? "사직서·인수인계서·반납확인서" : "근로계약서·개인정보 동의·통장·보안서약서", href: edit("onoff", r.id) });
    if (d.card === "준비·회수 남음") push({ cat: "챙길", d: null, date: "", who: d.emp ?? "", what: d.kind === "퇴사" ? "사원증·계정·비품 회수" : "사원증·계정·비품 준비", sub: `${d.kind} ${d.day ?? ""}`, href: edit("onoff", r.id) });
  }
  for (const r of appts) if (r.data.posted === "아직" && within(r.data.day ?? "", -60, 30)) push({ cat: "챙길", d: left(r.data.day!), date: r.data.day!, who: r.data.emp ?? "", what: `인사발령 (${r.data.kind ?? ""}) 공지·명부 반영`, sub: r.data.no ? `발령 ${r.data.no}` : "인사발령 대장", href: edit("appointments", r.id) });
  for (const p of A) if (p.join) for (const n of [1, 3, 5, 10, 15, 20, 25, 30]) {
    const an = `${+p.join.slice(0, 4) + n}${p.join.slice(4)}`;
    if (within(an, 0, 30)) push({ cat: "챙길", d: left(an), date: an, who: p.name, what: `근속 ${n}주년`, sub: `${p.dept} ${p.rank}`, href: staffOf(p.name) });
  }
  dues.sort((a, b) => (a.d ?? -9999) - (b.d ?? -9999));

  // 숫자
  const month = today.slice(0, 7), year = today.slice(0, 4);
  const prevEnd = addDays(`${month}-01` as DateStr, -1);
  const aged = A.filter((p) => p.age !== null);
  const kpi = {
    staff: A.length, prevStaff: people.filter((p) => p.join && p.join <= prevEnd && (!p.leave || p.leave > prevEnd)).length,
    joinM: people.filter((p) => p.join.startsWith(month)).length, leaveM: people.filter((p) => p.leave.startsWith(month) && p.leave <= today).length,
    joinY: people.filter((p) => p.join.startsWith(year)).length, leaveY: people.filter((p) => p.leave.startsWith(year) && p.leave <= today).length,
    due7: dues.filter((x) => x.d !== null && x.d >= 0 && x.d <= 7).length, late: dues.filter((x) => x.d !== null && x.d < 0).length,
    avgT: A.length ? A.reduce((t, p) => t + p.tenureY, 0) / A.length : 0,
    avgAge: aged.length ? aged.reduce((t, p) => t + (p.age ?? 0), 0) / aged.length : null,
    techN: A.filter((p) => p.certs.length).length, vacant: vacant.length,
  };
  const count = (xs: string[]) => [...xs.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())];
  const depts = sortDepts(A.map((p) => p.dept)).map((d) => [d, A.filter((p) => p.dept === d).length] as [string, number]);
  const types = count(A.map((p) => p.empType || "미입력")).sort((a, b) => b[1] - a[1]);
  const tenure = TENURE_BANDS.map((b) => [b, A.filter((p) => p.tenureBand === b).length] as [string, number]);

  // 최근 변동 (180일): 입사·퇴사 + 인사발령
  const since = addDays(today, -180);
  const changes: Change[] = [
    ...people.filter((p) => p.join >= since && p.join <= today).map((p) => ({ day: p.join, kind: "입사", who: p.name, sub: p.dept })),
    ...people.filter((p) => p.leave && p.leave >= since && p.leave <= today).map((p) => ({ day: p.leave, kind: "퇴사", who: p.name, sub: `${p.dept}${p.leaveReason ? ` · ${p.leaveReason}` : ""}` })),
    ...appts.filter((r) => (r.data.day ?? "") >= since && (r.data.day ?? "") <= addDays(today, 30) && !["입사", "퇴직"].includes(r.data.kind ?? ""))
      .map((r) => ({ day: r.data.day!, kind: r.data.kind || "발령", who: r.data.emp ?? "", sub: r.data.after ?? "" })),
  ].sort((a, b) => b.day.localeCompare(a.day));

  // 입사→퇴사 흐름: 입퇴사 대장의 진행 중인 줄
  const has = (rows: Row[], f: (d: Data) => boolean) => rows.some((r) => f(r.data));
  const flows: Flow[] = onoffOpen.map((r) => {
    const d = r.data, who = d.emp ?? "", kind: Flow["kind"] = d.kind === "퇴사" ? "퇴사" : "입사";
    const appt = has(appts, (x) => x.emp === who && x.kind === (kind === "입사" ? "입사" : "퇴직"));
    const steps: Step[] = kind === "입사" ? [
      { label: "근로계약서 작성·교부", done: has(contracts, (x) => x.emp === who && (x.hand ?? "").startsWith("교부")) },
      { label: "입사 서류 (개인정보 동의·통장·보안서약)", done: d.docs === "모두 받음" },
      { label: "4대보험 취득신고", done: !!d.insDone, note: d.insDone ? d.insDone : d.insDue ? `${d.insDue}까지` : "" },
      { label: "사원증·계정·비품", done: d.card === "완료" || d.card === "해당 없음" },
      { label: "인사발령 (입사)", done: appt },
      { label: "인사 정보 (고용형태·직무·비상연락)", done: !!(by.get(who)?.profile.empType && by.get(who)?.profile.emgPhone) },
    ] : [
      { label: "사직서·인수인계서", done: d.docs === "모두 받음" },
      { label: "4대보험 상실신고", done: !!d.insDone, note: d.insDone ? d.insDone : d.insDue ? `${d.insDue}까지` : "" },
      { label: "퇴직금·임금 정산", done: false, note: d.payDue ? `${d.payDue}까지` : "퇴사 후 14일 안" },
      { label: "사원증·계정·비품 회수", done: d.card === "완료" || d.card === "해당 없음" },
      { label: "경력증명서", done: d.certDone === "발급 완료" || d.certDone === "해당 없음" || !d.certDone },
      { label: "인사발령 (퇴직)", done: appt },
      { label: "선임 자리 정리", done: !tech.roleRows.some((x) => x.emp === who) },
    ];
    return { kind, who, dept: by.get(who)?.dept ?? "", day: d.day ?? "", steps, href: edit("onoff", r.id) };
  }).sort((a, b) => a.day.localeCompare(b.day));

  // 재직 중 할 일 (묶음별 건수)
  const n = (c: DueCat, re: RegExp) => dues.filter((x) => x.cat === c && re.test(x.what));
  const certM = certs.filter((r) => (r.data.day ?? "").startsWith(month)).length;
  const ongoing: Ongoing[] = [
    { label: "수습 종료 · 평가", n: n("계약", /수습/).length, sub: "60일 안", href: "/hr/b/evaluations" },
    { label: "계약 만료 · 재계약", n: n("계약", /계약|종료/).filter((x) => !/수습/.test(x.what)).length, sub: "90일 안", href: "/hr/b/contracts" },
    { label: "인사평가 진행 중", n: evals.filter((r) => open(r, "status", ["반영 완료"])).length, sub: "마감 전", href: "/hr/b/evaluations" },
    { label: "인사발령 반영 전", n: n("챙길", /인사발령/).length, sub: "공지·명부", href: "/hr/b/appointments" },
    { label: "자격 갱신·보수교육", n: n("자격", /갱신/).length, sub: "90일 안", href: "/hr/tech/certs" },
    { label: "선임 빈 자리", n: vacant.length, sub: "퇴사로 빈 자리", href: "/hr/tech/roles", hot: vacant.length > 0 },
    { label: "외국인 체류·고용허가", n: n("자격", /체류|고용허가/).length, sub: "만료 전", href: "/hr/b/foreign" },
    { label: "증명서 발급", n: certM, sub: "이번 달", href: "/hr/b/certificates" },
  ];
  return { today, people, kpi, dues, depts, types, tenure, changes: changes.slice(0, 8), flows, ongoing };
}

/** 사람별 대장 기록 (인사기록카드 탭: 계약 · 발령 · 평가·포상 · 서류) */
export async function loadPersonRecords(): Promise<Record<string, PersonRec[]>> {
  const keys = ["contracts", "onoff", "appointments", "evaluations", "awards", "certificates"] as const;
  const rows = await Promise.all(keys.map((k) => ledger.loadRows(k)));
  const out: Record<string, PersonRec[]> = {};
  const add = (name: string | undefined, r: Omit<PersonRec, "href">) => { const n = (name ?? "").trim(); if (n) (out[n] ??= []).push({ ...r, href: edit(r.book, r.id) }); };
  const j = (...xs: (string | undefined)[]) => xs.map((x) => (x ?? "").trim()).filter(Boolean).join(" · ");
  keys.forEach((k, i) => {
    for (const r of rows[i]) {
      const d = r.data;
      if (k === "contracts") add(d.emp, { tab: "계약", book: k, id: r.id, day: d.signed ?? "", title: d.kind || "근로계약", sub: j(d.from || d.to ? `${d.from ?? ""} ~ ${d.to ?? ""}` : "", d.hand, d.status), open: !["만료·종료", "재계약함"].includes(d.status ?? "") });
      if (k === "onoff") add(d.emp, { tab: "서류", book: k, id: r.id, day: d.day ?? "", title: `${d.kind ?? ""} 처리`, sub: j(d.docs ? `서류 ${d.docs}` : "", d.insDone ? `4대보험 신고 ${d.insDone}` : d.insDue ? `4대보험 ${d.insDue}까지` : "", d.card ? `사원증·계정 ${d.card}` : "", d.status), open: d.status !== "처리 완료" });
      if (k === "appointments") add(d.emp, { tab: "발령", book: k, id: r.id, day: d.day ?? "", title: d.kind || "발령", sub: j(d.no ? `발령 ${d.no}` : "", d.before && d.after ? `${d.before} → ${d.after}` : d.after, d.posted === "아직" ? "공지·명부 반영 전" : ""), open: d.posted === "아직" });
      if (k === "evaluations") add(d.emp, { tab: "평가", book: k, id: r.id, day: d.due ?? "", title: j(d.year, d.kind) || "인사평가", sub: j(d.grade ? `등급 ${d.grade}` : "", d.apply, d.status), open: d.status !== "반영 완료" });
      if (k === "awards") add(d.emp, { tab: "평가", book: k, id: r.id, day: d.day ?? "", title: d.kind || "포상", sub: j(d.name, d.result), open: false });
      if (k === "certificates") add(d.emp, { tab: "서류", book: k, id: r.id, day: d.day ?? "", title: d.kind || "증명서", sub: j(d.no ? `No. ${d.no}` : "", d.use), open: false });
    }
  });
  for (const xs of Object.values(out)) xs.sort((a, b) => b.day.localeCompare(a.day));
  return out;
}
