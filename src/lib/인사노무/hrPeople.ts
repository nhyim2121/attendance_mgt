/** 인사관리 공용 (2026-12-04 재구성): 직원 명부 + 민감 정보 + 인사 정보 + 자격증 대장 + 4대보험 경력을 한 사람 한 줄로 합친다.
 *  화면(인사현황·직원 명부·재직현황표·월중 인원현황표·피벗)과 인쇄가 함께 쓴다. 서버·브라우저 공용 (순수 계산). */
import type { Employee, Move, Stint } from "./employees";
import type { DateStr } from "../time";

/** 인사 정보 (emp_private.profile) — 비우면 부서 등으로 짐작한 기본값을 쓴다 */
export interface EmpProfile {
  job?: string; site?: string; empType?: string; grp?: string; jobcat?: string; contractEnd?: string; probationEnd?: string;
  sex?: string; address?: string; emgRel?: string; emgName?: string; emgPhone?: string;
  edu?: string; major?: string; military?: string; milUntil?: string; ins?: string; gy?: string;
  leaveReason?: string; disability?: string; memo?: string;
}

export const EMP_TYPES = ["정규직", "계약직", "일학습병행", "일당제", "촉탁직"];
export const GRPS = ["관리직", "연구직", "생산직", "기타"];
export const JOBCATS = ["임원직", "연구직", "사무직", "기술직", "기능직"];
export const SITES = ["1공장", "2공장", "대전지사"];
export const EDUS = ["박사", "석사", "학사", "전문학사", "고졸", "중졸 이하"];
export const MILITARY = ["군필", "미필", "면제", "해당 없음", "산업기능요원(현역)", "산업기능요원(보충역)", "전문연구요원"];
export const INS = ["4대보험", "건강·고용·산재 (국민연금 제외)", "고용·산재만", "국민·건강 (임원)"];
export const REASONS = ["개인사유", "이직", "계약만료", "정년퇴직", "권고사직", "기타"];
/** 직무 체크박스 (여러 개 고르면 "권선·조립"처럼 가운뎃점으로 이어 저장) */
export const JOBS = ["경영", "연구개발", "설계", "영업", "구매", "생산관리", "권선", "조립", "가공", "용접", "도장", "시험·검사", "품질관리", "출하·물류", "A/S", "총무·인사", "회계·재무", "전산"];
export const JOB_SEP = "·";
/** 저장된 직무 문자열 → 고른 항목들 ("시험·검사"처럼 가운뎃점이 든 항목은 통째로 먼저 찾는다) */
export function splitJobs(s: string): string[] {
  let rest = s ?? "";
  const out: string[] = [];
  for (const j of [...JOBS].sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`(^|[·,/\\s])${j.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}(?=$|[·,/\\s])`);
    if (re.test(rest)) { out.push(j); rest = rest.replace(re, "$1"); }
  }
  const extra = rest.split(/[·,/]/).map((x) => x.trim()).filter(Boolean);
  return [...JOBS.filter((j) => out.includes(j)), ...extra];
}

type F = { k: keyof EmpProfile; label: string; group: string; type: "text" | "select" | "date" | "tel" | "checks"; options?: string[]; ph?: string };
export const PROFILE_FIELDS: F[] = [
  { k: "job", label: "직무 (여러 개 고를 수 있음)", group: "근무", type: "checks", options: JOBS },
  { k: "site", label: "근무지", group: "근무", type: "select", options: SITES },
  { k: "empType", label: "고용형태", group: "근무", type: "select", options: EMP_TYPES },
  { k: "grp", label: "직군 (월보)", group: "근무", type: "select", options: GRPS },
  { k: "jobcat", label: "직무 구분", group: "근무", type: "select", options: JOBCATS },
  { k: "contractEnd", label: "계약 만료일", group: "근무", type: "date" },
  { k: "probationEnd", label: "수습 종료일", group: "근무", type: "date" },
  { k: "sex", label: "성별", group: "인적사항", type: "select", options: ["남", "여"] },
  { k: "address", label: "현주소", group: "인적사항", type: "text" },
  { k: "emgRel", label: "비상연락 관계", group: "인적사항", type: "text", ph: "배우자·부·모…" },
  { k: "emgName", label: "비상연락 이름", group: "인적사항", type: "text" },
  { k: "emgPhone", label: "비상연락 번호", group: "인적사항", type: "tel", ph: "010-0000-0000" },
  { k: "edu", label: "최종학력", group: "학력·병역", type: "select", options: EDUS },
  { k: "major", label: "전공", group: "학력·병역", type: "text" },
  { k: "military", label: "병역사항", group: "학력·병역", type: "select", options: MILITARY },
  { k: "milUntil", label: "복무 만료일", group: "학력·병역", type: "date" },
  { k: "ins", label: "4대보험 구분", group: "보험·기타", type: "select", options: INS },
  { k: "gy", label: "고용보험", group: "보험·기타", type: "select", options: ["Y", "N"] },
  { k: "disability", label: "장애·보훈", group: "보험·기타", type: "text", ph: "해당 시 등급 등" },
  { k: "leaveReason", label: "퇴직 사유", group: "보험·기타", type: "select", options: REASONS },
  { k: "memo", label: "인사 메모", group: "보험·기타", type: "text" },
];

export interface Cert { name: string; role: string; got: string; renew: string }
export interface HrPerson {
  name: string; empId: string; dept: string; rank: string; pos: string; join: string; leave: string; active: boolean;
  phone: string; email: string; birth: string; age: number | null; sex: string; rrnMask: string;
  tenureText: string; tdays: number; tenureY: number; tenureBand: string; ageBand: string;
  job: string; site: string; empType: string; grp: string; jobcat: string; field: string; contractEnd: string; probationEnd: string;
  address: string; emg: string; edu: string; major: string; prevMonths: number; careerY: number;
  military: string; milUntil: string; special: boolean; ins: string; gy: string; leaveReason: string; disability: string; memo: string;
  certs: Cert[]; moves: Move[]; prior: Stint[]; profile: EmpProfile;
}

export const RANK_ORDER = ["회장", "대표이사", "부사장", "전무이사", "전무", "상무이사", "상무", "이사", "전문위원", "부장", "차장", "과장", "대리", "주임", "사원", "기사", "도제"];
export const DEPT_ORDER = ["임원", "연구소", "품질팀", "생산팀", "영업팀", "관리팀", "대전지사", "일학습"];
const ordOf = (order: string[], v: string) => { const i = order.indexOf(v); return i < 0 ? 999 : i; };
export const sortRanks = (xs: string[]) => [...new Set(xs)].sort((a, b) => ordOf(RANK_ORDER, a) - ordOf(RANK_ORDER, b) || a.localeCompare(b));
export const sortDepts = (xs: string[]) => [...new Set(xs)].sort((a, b) => ordOf(DEPT_ORDER, a) - ordOf(DEPT_ORDER, b) || a.localeCompare(b));

/** a부터 b까지 몇 년 몇 개월 며칠 */
export function ymd(a: string, b: string): [number, number, number] {
  const [y1, m1, d1] = a.split("-").map(Number), [y2, m2, d2] = b.split("-").map(Number);
  let y = y2 - y1, m = m2 - m1, d = d2 - d1;
  if (d < 0) { m -= 1; d += new Date(y2, m2 - 1, 0).getDate(); }
  if (m < 0) { y -= 1; m += 12; }
  return y < 0 ? [0, 0, 0] : [y, m, d];
}
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
export const TENURE_BANDS = ["1년 미만", "3년 미만", "5년 미만", "10년 미만", "10년 이상"];
export const AGE_BANDS = ["10대", "20대", "30대", "40대", "50대", "60대 이상"];
export const ageBandOf = (age: number | null) => age === null ? "모름" : age < 20 ? "10대" : age < 30 ? "20대" : age < 40 ? "30대" : age < 50 ? "40대" : age < 60 ? "50대" : "60대 이상";
const isExec = (rank: string) => /대표|사장|전무|상무|이사|회장/.test(rank) && rank !== "전문위원";

/** 비워 둔 칸의 기본값 (부서·직급으로 짐작) */
export function guessJobcat(dept: string, rank: string): string {
  if (dept === "임원" || isExec(rank)) return "임원직";
  if (dept === "연구소") return "연구직";
  if (dept === "생산팀" || dept === "일학습") return "기능직";
  if (dept === "품질팀" || dept === "대전지사") return "기술직";
  return "사무직";
}
export function guessGrp(dept: string, jobcat: string): string {
  if (dept === "일학습") return "기타";
  if (jobcat === "연구직") return "연구직";
  if (jobcat === "기능직" || dept === "대전지사") return "생산직";
  return "관리직";
}
const sexOfRrn = (mask: string) => { const g = mask[7]; return !g ? "" : "13579".includes(g) ? "남" : "여"; };
const isSpecial = (mil: string) => mil.startsWith("산업기능요원") || mil === "전문연구요원";

export interface Sources {
  emps: Employee[];
  priv: Record<string, { birth: string | null; rrnMask: string; profile: EmpProfile }>;
  certRows: { emp: string; name: string; role: string; got: string; renew: string }[];
  qual: Record<string, { prev?: number; edu?: string; careers?: { from: string; to: string; related: boolean }[] }>;
}

function monthsBetween(a: string, b: string) {
  const [y1, m1, d1] = a.split("-").map(Number), [y2, m2, d2] = b.split("-").map(Number);
  return Math.max(0, (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0));
}

/** 기준일(day) 기준으로 모든 직원(퇴사자 포함)을 한 줄씩 */
export function buildPeople(src: Sources, day: DateStr): HrPerson[] {
  return src.emps.map((e) => {
    const pv = src.priv[e.name], pr: EmpProfile = pv?.profile ?? {};
    const join = e.joinDate ?? "", leave = e.leaveDate ?? "";
    const end = leave && leave < day ? leave : day;
    const [ty, tm, td] = join ? ymd(join, end) : [0, 0, 0];
    const tenureY = ty + tm / 12 + td / 365;
    const birth = pv?.birth ?? "";
    const age = birth ? ymd(birth, day)[0] : null;
    const jobcat = pr.jobcat || guessJobcat(e.dept, e.rank);
    const grp = pr.grp || guessGrp(e.dept, jobcat);
    const q = src.qual[e.name] ?? {};
    const prevMonths = q.careers?.length ? q.careers.filter((c) => c.related && c.from).reduce((t, c) => t + monthsBetween(c.from, c.to && c.to < day ? c.to : day), 0) : (q.prev ?? 0);
    const edu = pr.edu || (q.edu === "석사 이상" ? "석사" : q.edu ?? "");
    const military = pr.military ?? "";
    const empType = pr.empType || (e.dept === "일학습" || e.rank === "도제" ? "일학습병행" : "정규직");
    const emg = [pr.emgRel, pr.emgName, pr.emgPhone].filter(Boolean).join(" ");
    return {
      name: e.name, empId: e.empId, dept: e.dept, rank: e.rank, pos: e.position, join, leave,
      active: !!join && join <= day && (!leave || leave >= day),
      phone: e.phone, email: e.email, birth, age, sex: sexOfRrn(pv?.rrnMask ?? "") || pr.sex || "", rrnMask: pv?.rrnMask ?? "",
      tenureText: join ? `${ty}년 ${tm}개월 ${td}일` : "", tdays: join ? Math.max(0, daysBetween(join, end)) : 0, tenureY,
      tenureBand: TENURE_BANDS[tenureY < 1 ? 0 : tenureY < 3 ? 1 : tenureY < 5 ? 2 : tenureY < 10 ? 3 : 4], ageBand: ageBandOf(age),
      job: pr.job ?? "", site: pr.site ?? "", empType, grp, jobcat, field: jobcat === "기능직" || jobcat === "기술직" ? "현장" : "사무",
      contractEnd: pr.contractEnd ?? "", probationEnd: pr.probationEnd ?? "",
      address: pr.address ?? "", emg, edu, major: pr.major ?? "", prevMonths, careerY: Math.round((tenureY + prevMonths / 12) * 10) / 10,
      military, milUntil: pr.milUntil ?? "", special: isSpecial(military), ins: pr.ins || (jobcat === "임원직" ? "국민·건강 (임원)" : age !== null && age >= 60 ? "건강·고용·산재 (국민연금 제외)" : "4대보험"),
      gy: pr.gy || (jobcat === "임원직" ? "N" : "Y"), leaveReason: pr.leaveReason ?? "", disability: pr.disability ?? "", memo: pr.memo ?? "",
      certs: src.certRows.filter((c) => c.emp === e.name).sort((a, b) => a.got.localeCompare(b.got)).map(({ name, role, got, renew }) => ({ name, role, got, renew })),
      moves: e.moves ?? [], prior: e.prior ?? [], profile: pr,
    };
  });
}

/** 기준일 기준 그 사람의 부서·직급 (보직 이력) */
export function deptRankOn(p: Pick<HrPerson, "dept" | "rank" | "moves">, day: string): [string, string] {
  const m = [...p.moves].sort((a, b) => a.until.localeCompare(b.until)).find((x) => day <= x.until);
  return m ? [m.dept || p.dept, m.rank || p.rank] : [p.dept, p.rank];
}
export const onDay = (p: Pick<HrPerson, "join" | "leave">, day: string) => !!p.join && p.join <= day && (!p.leave || p.leave >= day);
export const pct = (n: number, t: number) => `${t ? Math.round((n / t) * 100) : 0}%`;
export const milText = (p: Pick<HrPerson, "military" | "milUntil" | "special">) => p.special && p.milUntil ? `${p.military} · ${p.milUntil}까지` : p.military;
/** 만료(계약·복무) 날짜: 계약직은 계약 만료일, 병역특례는 복무 만료일 */
export const untilOf = (p: Pick<HrPerson, "contractEnd" | "milUntil" | "special">) => p.contractEnd || (p.special ? p.milUntil : "");

/** 인사기록카드 탭에 넣는 사람별 대장 기록 (2026-12-14 직원 명부 시안 A) */
export type RecTab = "계약" | "발령" | "평가" | "서류";
export interface PersonRec { tab: RecTab; book: string; id: number; day: string; title: string; sub: string; href: string; open: boolean }
