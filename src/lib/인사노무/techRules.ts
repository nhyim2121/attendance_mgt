/** 업종별 기술자 인정 기준 (2026-12-12, (주)에쓰엔 등록 업종: 전기공사업 · 기계설비·가스공사업 · 소방시설공사업(전문)).
 *  서버·브라우저 공용 순수 계산. 근거 원문:
 *  - 전기공사업법 시행령 별표 4의2 (전기공사기술자의 등급 및 인정기준) — 한국전기공사협회 등급판단기준
 *  - 전기공사업법 시행령 별표 3 (등록기준): 전기공사기술자 3명 이상, 그중 1명 이상 기술사·기능장·기사·산업기사
 *  - 소방시설공사업법 시행규칙 별표 4의2 <개정 2024.1.4> (소방기술 자격·학력·경력 인정 범위) 3.가 소방기술자 기술등급, 2. 자격수첩(보조인력)
 *  - 소방시설공사업법 시행령 별표 1: 전문 소방시설공사업 = 주된 기술인력(소방기술사 또는 기계·전기 소방설비기사 각 1명) + 보조기술인력 2명 이상
 *  - 건설산업기본법 시행령 별표 2 <개정 2025.10.1> 파. 기계설비·가스공사업 (기계설비공사 2명 이상 / 가스시설공사 제1종)
 *  - 기계설비법 시행령 별표 2 <개정 2021.2.2> 기계설비 관련 국가기술자격
 *  경력은 '그 업종 관련 업무'만 센다: 당사 근무는 사람마다 업종별로 인정 여부를 고르고, 다른 회사는 4대보험 이력의 관련 경력.
 *  같은 등급 안 여러 기준의 경력 비율 합산(소방 비고 1)과 양성교육 이수 여부는 자동으로 따지지 않고 안내만 한다. */
import type { DateStr } from "../time";

export type Field = "elec" | "fire" | "mech";
export const FIELDS: { key: Field; name: string; law: string }[] = [
  { key: "elec", name: "전기공사업", law: "전기공사업법 시행령 별표 3·4의2" },
  { key: "mech", name: "기계설비·가스공사업", law: "건설산업기본법 시행령 별표 2 · 기계설비법 시행령 별표 2" },
  { key: "fire", name: "소방시설공사업 (전문)", law: "소방시설공사업법 시행령 별표 1 · 시행규칙 별표 4의2" },
];
export const GRADE4 = ["특급", "고급", "중급", "초급"] as const;
export type Grade4 = (typeof GRADE4)[number] | "";
export const EDU_LEVELS = ["박사", "석사", "학사", "전문학사", "고졸", "중졸 이하"] as const;

/** 사람별 업종 정보 (settings 'tech_people') — 비우면 짐작 */
export interface TechPerson {
  grad?: string;         // 최종학력 졸업일 (비우면 정비적격심사의 졸업일)
  three?: boolean;       // 3년제 전문학사
  elecMajor?: "y" | "n"; // 전기 관련 학과 (비우면 전공으로 짐작)
  fireMajor?: "both" | "mech" | "elec" | "none"; // 소방 관련 학과 분야
  fireHigh?: boolean;    // 고등학교 소방학과
  work?: Partial<Record<Field | "gas", boolean>>; // 당사 근무를 그 업종 관련 경력으로 인정
  elecEdu?: boolean;     // 전기공사기술자 양성교육 이수 (기능사·학력경력자 초급)
  gasEdu?: boolean;      // 가스시설시공관리자 양성교육 이수
  cm?: string;           // 건설기술인 등급 (특급·고급·중급·초급)
  cmField?: string;      // 건설기술인 직무분야 (기계·건축·토목…)
}

const norm = (s: string) => s.replace(/\s/g, "").replace(/[（(]/g, "(").replace(/[）)]/g, ")");
const lvl = (n: string) => (/기술사$/.test(n) ? "기술사" : /기능장$/.test(n) ? "기능장" : /산업기사$/.test(n) ? "산업기사" : /기사$/.test(n) ? "기사" : /기능사$/.test(n) ? "기능사" : "");
const any = (n: string, xs: string[]) => xs.some((x) => n === x || n.endsWith(x));

// ---------------------------------------------------------------- 전기공사업
/** 전기 관련 국가기술자격 종목 (한국전기공사협회 등급판단기준) */
export const ELEC_CERTS: Record<string, string[]> = {
  기술사: ["발송배전기술사", "전기응용기술사", "건축전기설비기술사", "철도신호기술사", "전기철도기술사", "산업계측제어기술사", "원자력발전기술사", "전기안전기술사"],
  기능장: ["전기기능장"],
  기사: ["전기공사기사", "전기기사", "철도신호기사", "전기철도기사", "원자력기사", "신재생에너지발전설비기사(태양광)"],
  산업기사: ["전기공사산업기사", "전기산업기사", "철도신호산업기사", "전기철도산업기사", "신재생에너지발전설비산업기사(태양광)"],
  기능사: ["전기기능사", "철도전기신호기능사", "신재생에너지발전설비기능사(태양광)"],
};
const ELEC_ALL = Object.values(ELEC_CERTS).flat().map(norm);
export const elecLevel = (name: string) => { const n = norm(name); const hit = ELEC_ALL.find((x) => n === x || n.endsWith(x) || n === x.replace("(태양광)", "")); return hit ? lvl(hit.replace("(태양광)", "")) : ""; };
/** 전기관련학과 짐작 (전기공사협회 학과 목록: 전기·전력·신재생·에너지·조명·전기전자 등. '전자'만은 아님) */
export const guessElecMajor = (major: string) => /전기|전력|신재생|신에너지|에너지공학|에너지그리드|조명|송배전|발전과|자동화설비|자동화시스템|산업설비/.test(major ?? "");

// ---------------------------------------------------------------- 소방시설공사업
/** 소방기술과 관련된 자격 (별표 4의2 1.가) — 기계 분야 묶음 / 전기 분야 묶음 */
const F_M_PRO = ["건축사", "건축기계설비기술사", "건설기계기술사", "공조냉동기계기술사", "화공기술사", "가스기술사"];
const F_M_ENG = ["건축기사", "건축설비기사", "건설기계설비기사", "일반기계기사", "공조냉동기계기사", "화공기사", "가스기능장", "가스기사", "산업안전기사", "위험물기능장"];
const F_M_IND = ["건축산업기사", "건축설비산업기사", "건설기계설비산업기사", "공조냉동기계산업기사", "화공산업기사", "가스산업기사", "산업안전산업기사", "위험물산업기사"];
const F_E_PRO = ["건축전기설비기술사"];
const F_E_ENG = ["전기기능장", "전기기사", "전기공사기사"];
const F_E_IND = ["전기산업기사", "전기공사산업기사"];
export const FIRE_RELATED = ["소방기술사", "소방시설관리사", "소방설비기사", "소방설비산업기사", ...F_M_PRO, ...F_M_ENG, ...F_M_IND, ...F_E_PRO, ...F_E_ENG, ...F_E_IND, "위험물기능사"];
/** 소방설비(산업)기사 분야 */
const fireSub = (n: string): { kind: "기사" | "산업기사"; f: "mech" | "elec" | "" } | null => {
  const m = /소방설비(산업)?기사(?:\((기계|전기)\)|(기계|전기))?/.exec(n) ?? /소방설비(산업)?기사.*?(기계|전기)/.exec(n);
  if (!m) return null;
  const f = (m[2] ?? m[3] ?? "") as string;
  return { kind: m[1] ? "산업기사" : "기사", f: f === "기계" ? "mech" : f === "전기" ? "elec" : "" };
};
export const isFireCert = (name: string) => { const n = norm(name); return !!fireSub(n) || any(n, FIRE_RELATED.map(norm)); };
/** 소방 관련 학과 짐작 → 분야 (별표 4의2 1.나·라): 소방=기계·전기, 전기·전자=전기, 산업안전·기계·건축·화공=기계 */
export function guessFireMajor(major: string): "both" | "mech" | "elec" | "none" {
  const m = major ?? "";
  if (/소방/.test(m)) return "both";
  if (/전기|전자/.test(m)) return "elec";
  if (/기계|건축|화학|화공|공업화학|화학공업|산업안전|안전공학|안전시스템|산업공학/.test(m)) return "mech";
  return "none";
}

// ---------------------------------------------------------------- 기계설비·가스공사업
/** 기계설비법 시행령 별표 2 제1호가목 1)~4) (기술사·기능장·기사·산업기사) — 등록기준 '1명 이상 포함' 대상 */
export const MECH_CERTS: Record<string, string[]> = {
  기술사: ["건축기계설비기술사", "기계기술사", "건설기계기술사", "공조냉동기계기술사", "산업기계설비기술사", "용접기술사", "소음진동기술사"],
  기능장: ["배관기능장", "에너지관리기능장", "판금제관기능장", "용접기능장"],
  기사: ["일반기계기사", "건축설비기사", "건설기계설비기사", "공조냉동기계기사", "설비보전기사", "메카트로닉스기사", "용접기사", "소음진동기사", "에너지관리기사", "신재생에너지발전설비기사(태양광)"],
  산업기사: ["건축설비산업기사", "배관산업기사", "정밀측정산업기사", "건설기계설비산업기사", "공조냉동기계산업기사", "생산자동화산업기사", "판금제관산업기사", "용접산업기사", "소음진동산업기사", "에너지관리산업기사", "신재생에너지발전설비산업기사(태양광)"],
  기능사: ["온수온돌기능사", "배관기능사", "전산응용기계제도기능사", "정밀측정기능사", "공조냉동기계기능사", "설비보전기능사", "생산자동화기능사", "판금제관기능사", "용접기능사", "특수용접기능사", "에너지관리기능사", "신재생에너지발전설비기능사(태양광)"],
};
const MECH_ALL = Object.values(MECH_CERTS).flat().map(norm);
export const mechLevel = (name: string) => { const n = norm(name); const hit = MECH_ALL.find((x) => n === x || n === x.replace("(태양광)", "") || (n.endsWith(x) && !/특수/.test(n.slice(0, n.length - x.length)))); return hit ? lvl(hit.replace("(태양광)", "")) : ""; };
const GAS_HI = ["가스산업기사", "가스기사", "가스기능장", "가스기술사"];
const GAS_ALL = ["가스기능사", ...GAS_HI];
const WELD_IND = ["용접산업기사", "용접기사", "용접기능장", "용접기술사"];
const PIPE_WELD = ["용접기능사", "특수용접기능사", "배관기능사", "배관산업기사", "배관기능장", ...WELD_IND];

// ---------------------------------------------------------------- 공통 계산
export interface CertIn { name: string; got: string }
export interface PersonIn {
  name: string; dept: string; rank: string;
  edu: string; major: string; grad: string; three: boolean;
  certs: CertIn[];
  /** 업종 관련 경력 개월: 기준일까지 / 어느 날 이후만 */
  work: (f: Field | "gas", after?: string) => number;
  t: TechPerson;
}
export interface FieldGrade { grade: Grade4; why: string; months: number; need?: string; sub?: { mech: Grade4; elec: Grade4; mechWhy: string; elecWhy: string } }

const Y = (m: number) => m / 12;
const after = (p: PersonIn, f: Field | "gas", d: string) => (d ? p.work(f, d) : 0);
const pick = (rules: [number, boolean, string][]): { grade: Grade4; why: string } => {
  const hit = rules.filter(([, ok]) => ok).sort((a, b) => a[0] - b[0])[0];
  return hit ? { grade: GRADE4[hit[0]], why: hit[2] } : { grade: "", why: "" };
};
const uni = (e: string) => e === "학사" || e === "석사" || e === "박사";
const hs = (e: string) => e === "고졸" || e === "중졸 이하";

/** 전기공사기술자 등급 */
export function elecGrade(p: PersonIn): FieldGrade {
  const rules: [number, boolean, string][] = [];
  for (const c of p.certs) {
    const l = elecLevel(c.name);
    if (!l || !c.got) continue;
    const a = Y(after(p, "elec", c.got));
    if (l === "기술사" || l === "기능장") rules.push([0, true, `${c.name}`]);
    if (l === "기사") rules.push([1, a >= 5, `${c.name} 후 5년`], [2, a >= 2, `${c.name} 후 2년`], [3, true, `${c.name}`]);
    if (l === "산업기사") rules.push([1, a >= 8, `${c.name} 후 8년`], [2, a >= 5, `${c.name} 후 5년`], [3, true, `${c.name}`]);
    if (l === "기능사") rules.push([1, a >= 11, `${c.name} 후 11년`], [2, a >= 8, `${c.name} 후 8년`], [3, true, `${c.name} + 양성교육`]);
  }
  const rel = p.t.elecMajor ? p.t.elecMajor === "y" : guessElecMajor(p.major);
  const g = p.grad ? Y(after(p, "elec", p.grad)) : 0;
  const e = p.edu, ms = e === "석사" || e === "박사", jr = e === "전문학사";
  if (p.grad) {
    if (rel) rules.push(
      [2, ms && g >= 5, "전기관련 석사 후 5년"], [2, uni(e) && g >= 7, "전기관련 학사 후 7년"],
      [2, jr && g >= (p.three ? 8 : 9), `전기관련 전문학사 후 ${p.three ? 8 : 9}년`], [2, e === "고졸" && g >= 11, "전기관련 고졸 후 11년"],
      [3, uni(e), "전기관련 학사 이상 + 양성교육"], [3, jr && g >= (p.three ? 1 : 2), `전기관련 전문학사 후 ${p.three ? 1 : 2}년 + 양성교육`],
      [3, e === "고졸" && g >= 4, "전기관련 고졸 후 4년 + 양성교육"]);
    else rules.push(
      [2, uni(e) && g >= 9, "학사 후 9년 (순수경력)"], [2, jr && g >= (p.three ? 11 : 12), `전문학사 후 ${p.three ? 11 : 12}년 (순수경력)`], [2, hs(e) && g >= 15, "고졸 이하 후 15년 (순수경력)"],
      [3, uni(e) && g >= 4, "학사 후 4년 + 양성교육"], [3, jr && g >= (p.three ? 5 : 6), `전문학사 후 ${p.three ? 5 : 6}년 + 양성교육`], [3, hs(e) && g >= 8, "고졸 이하 후 8년 + 양성교육"]);
  }
  const r = pick(rules);
  const needEdu = r.grade && /양성교육/.test(r.why) && !p.t.elecEdu;
  return { ...r, months: p.work("elec"), need: needEdu ? "양성교육 이수 확인" : !p.grad && p.edu ? "졸업일 없음" : undefined };
}

/** 소방기술자 등급 (기계·전기 분야 따로, 높은 쪽) */
export function fireGrade(p: PersonIn): FieldGrade {
  const side = (f: "mech" | "elec") => {
    const rules: [number, boolean, string][] = [];
    for (const c of p.certs) {
      if (!c.got) continue;
      const n = norm(c.name), a = Y(after(p, "fire", c.got)), s = fireSub(n);
      if (any(n, ["소방기술사"])) rules.push([0, true, "소방기술사"]);
      if (any(n, ["소방시설관리사"])) rules.push([0, a >= 5, "소방시설관리사 후 5년"], [1, true, "소방시설관리사"]);
      if (s && (s.f === f || s.f === "")) {
        const nm = `소방설비${s.kind}(${f === "mech" ? "기계" : "전기"})`;
        if (s.kind === "기사") rules.push([0, a >= 8, `${nm} 후 8년`], [1, a >= 5, `${nm} 후 5년`], [2, true, nm]);
        else rules.push([0, a >= 11, `${nm} 후 11년`], [1, a >= 8, `${nm} 후 8년`], [2, a >= 3, `${nm} 후 3년`], [3, true, nm]);
      }
      const [PRO, ENG, IND] = f === "mech" ? [F_M_PRO, F_M_ENG, F_M_IND] : [F_E_PRO, F_E_ENG, F_E_IND];
      if (any(n, PRO)) rules.push([0, a >= 5, `${c.name} 후 5년`], [1, a >= 3, `${c.name} 후 3년`], [2, true, c.name]);
      if (any(n, ENG) && !any(n, IND)) rules.push([0, a >= 13, `${c.name} 후 13년`], [1, a >= 11, `${c.name} 후 11년`], [2, a >= 5, `${c.name} 후 5년`], [3, a >= 2, `${c.name} 후 2년`]);
      if (any(n, IND)) rules.push([1, a >= 13, `${c.name} 후 13년`], [2, a >= 8, `${c.name} 후 8년`], [3, a >= 4, `${c.name} 후 4년`]);
      if (f === "mech" && any(n, ["위험물기능사"])) rules.push([3, a >= 6, "위험물기능사 후 6년"]);
    }
    const fm = p.t.fireMajor ?? guessFireMajor(p.major);
    const rel = fm === "both" || fm === f;
    const e = p.edu, g = p.grad ? Y(after(p, "fire", p.grad)) : 0, all = Y(p.work("fire"));
    if (p.grad && rel) {
      const hsFire = hs(e) && (p.t.fireHigh || fm === "both");
      rules.push(
        [0, e === "박사" && g >= 3, "박사 후 3년"], [0, e === "석사" && g >= 7, "석사 후 7년"], [0, e === "학사" && g >= 11, "학사 후 11년"], [0, e === "전문학사" && g >= 15, "전문학사 후 15년"],
        [1, e === "박사" && g >= 1, "박사 후 1년"], [1, e === "석사" && g >= 4, "석사 후 4년"], [1, e === "학사" && g >= 7, "학사 후 7년"], [1, e === "전문학사" && g >= 10, "전문학사 후 10년"],
        [1, hsFire && g >= 13, "고교 소방학과 후 13년"], [1, hs(e) && !hsFire && g >= 15, "고교 관련학과 후 15년"],
        [2, e === "박사", "박사"], [2, e === "석사" && g >= 2, "석사 후 2년"], [2, e === "학사" && g >= 5, "학사 후 5년"], [2, e === "전문학사" && g >= 8, "전문학사 후 8년"],
        [2, hsFire && g >= 10, "고교 소방학과 후 10년"], [2, hs(e) && !hsFire && g >= 12, "고교 관련학과 후 12년"],
        [3, e === "석사" || e === "학사", `${e} (관련학과)`], [3, e === "전문학사" && fm === "both", "소방학과 졸업"], [3, e === "전문학사" && g >= 2, "전문학사 후 2년"],
        [3, hsFire && g >= 3, "고교 소방학과 후 3년"], [3, hs(e) && !hsFire && g >= 5, "고교 관련학과 후 5년"]);
    } else if (p.grad || e) {
      rules.push(
        [1, uni(e) && g >= 12, "학사 이상 후 12년"], [1, e === "전문학사" && g >= 15, "전문학사 후 15년"], [1, e === "고졸" && g >= 18, "고졸 후 18년"],
        [2, uni(e) && g >= 9, "학사 이상 후 9년"], [2, e === "전문학사" && g >= 12, "전문학사 후 12년"], [2, e === "고졸" && g >= 15, "고졸 후 15년"],
        [3, uni(e) && g >= 3, "학사 이상 후 3년"], [3, e === "전문학사" && g >= 5, "전문학사 후 5년"], [3, e === "고졸" && g >= 7, "고졸 후 7년"]);
    }
    rules.push([1, all >= 22, "소방 관련 업무 22년"], [2, all >= 18, "소방 관련 업무 18년"], [3, all >= 9, "소방 관련 업무 9년"]);
    return pick(rules);
  };
  const m = side("mech"), el = side("elec");
  const best = [m, el].filter((x) => x.grade).sort((a, b) => GRADE4.indexOf(a.grade as never) - GRADE4.indexOf(b.grade as never))[0] ?? { grade: "" as Grade4, why: "" };
  return { ...best, months: p.work("fire"), sub: { mech: m.grade, elec: el.grade, mechWhy: m.why, elecWhy: el.why } };
}

/** 소방 보조기술인력(자격수첩) 가능 여부와 분야 (별표 4의2 2.) */
export function fireAssist(p: PersonIn): { ok: boolean; why: string } {
  const n = p.certs.map((c) => norm(c.name));
  if (n.some((x) => isFireCert(x))) return { ok: true, why: "소방 관련 자격" };
  const fm = p.t.fireMajor ?? guessFireMajor(p.major);
  if ((uni(p.edu) || p.edu === "전문학사") && fm !== "none") return { ok: true, why: "소방 관련 학과 졸업" };
  if (hs(p.edu) && p.t.fireHigh) return { ok: true, why: "고교 소방학과 졸업" };
  const g = p.grad ? Y(after(p, "fire", p.grad)) : 0, all = Y(p.work("fire"));
  if (uni(p.edu) && g >= 1) return { ok: true, why: "4년제 졸업 후 소방경력 1년" };
  if (p.edu === "전문학사" && g >= 3) return { ok: true, why: "전문대 졸업 후 소방경력 3년" };
  if (all >= 5) return { ok: true, why: "소방 관련 경력 5년" };
  return { ok: false, why: "" };
}

/** 기계설비·가스 자격 구분 */
export function mechInfo(p: PersonIn): { core: string[]; rel: string[]; cm: string; gas: { hi: boolean; mid: boolean; low: boolean; years: number } } {
  const core: string[] = [], rel: string[] = [];
  for (const c of p.certs) {
    const l = mechLevel(c.name);
    if (!l) continue;
    (l === "기능사" ? rel : core).push(c.name);
  }
  const n = p.certs.map((c) => norm(c.name));
  const cmOk = !!p.t.cm && /기계|건축/.test(p.t.cmField ?? "");
  const gasY = Y(p.work("gas"));
  return {
    core, rel, cm: cmOk ? `건설기술인 ${p.t.cmField} ${p.t.cm}` : "",
    gas: {
      hi: n.some((x) => any(x, GAS_HI)),
      mid: n.some((x) => any(x, [...GAS_ALL, ...WELD_IND])) || (!!p.t.cm && /토목/.test(p.t.cmField ?? "")),
      low: n.some((x) => any(x, PIPE_WELD)) || (gasY >= 5 && !!p.t.gasEdu),
      years: gasY,
    },
  };
}

/** 등록기준 충족 여부: 사람 이름 배정까지 */
export interface Req { label: string; need: number; who: string[]; ok: boolean; note?: string }
export function elecReq(rows: { name: string; g: FieldGrade; hiCert: boolean; book?: string }[]): Req[] {
  const techs = rows.filter((r) => r.g.grade);
  const noGrade = rows.filter((r) => !r.g.grade && r.book).map((r) => r.name);
  const hi = techs.filter((r) => r.hiCert);
  return [
    { label: "전기공사기술자 (초급 이상)", need: 3, who: techs.map((r) => `${r.name} ${r.g.grade}`), ok: techs.length >= 3,
      note: noGrade.length ? `수첩은 있으나 등급·취득일 미기재: ${noGrade.join(", ")}` : undefined },
    { label: "그중 기술사·기능장·기사·산업기사", need: 1, who: hi.map((r) => r.name), ok: hi.length >= 1 },
  ];
}
export function fireReq(rows: { name: string; certs: string[]; assist: { ok: boolean; why: string }; book?: string }[]): Req[] {
  const pro = rows.filter((r) => r.certs.some((c) => any(norm(c), ["소방기술사"])));
  const m = rows.filter((r) => r.certs.some((c) => { const s = fireSub(norm(c)); return s?.kind === "기사" && s.f === "mech"; }));
  const e = rows.filter((r) => r.certs.some((c) => { const s = fireSub(norm(c)); return s?.kind === "기사" && s.f === "elec"; }));
  const byBook = rows.filter((r) => r.book === "주된").map((r) => r.name);
  const main = pro.length ? [pro[0].name] : m.length && e.length ? [...new Set([m[0].name, (e.find((x) => x.name !== m[0].name) ?? e[0]).name])] : byBook;
  const assist = rows.filter((r) => (r.assist.ok || !!r.book) && !main.includes(r.name)).map((r) => ({ ...r, assist: r.assist.ok ? r.assist : { ok: true, why: `수첩 ${r.book}` } }));
  return [
    { label: "주된 기술인력: 소방기술사 또는 소방설비기사 기계·전기 각 1명", need: 1, who: main.length ? main : [...m.map((r) => `${r.name}(기계)`), ...e.map((r) => `${r.name}(전기)`)], ok: main.length > 0,
      note: !main.length ? `소방설비기사 기계 ${m.length}명 · 전기 ${e.length}명` : !pro.length && !(m.length && e.length) ? "대장의 선임(주된 인력) 기준 · 자격증 취득일을 적으면 자격으로 확인" : undefined },
    { label: "보조기술인력 (자격수첩)", need: 2, who: assist.map((r) => `${r.name} · ${r.assist.why}`), ok: assist.length >= 2 },
  ];
}
export function mechReq(rows: { name: string; info: ReturnType<typeof mechInfo> }[]): Req[] {
  const any2 = rows.filter((r) => r.info.core.length || r.info.rel.length || r.info.cm);
  const key = rows.filter((r) => r.info.core.length || r.info.cm);
  // 가스시설공사(제1종): 세 칸에 서로 다른 사람
  const used = new Set<string>();
  const take = (ok: (r: (typeof rows)[number]) => boolean) => { const r = rows.find((x) => ok(x) && !used.has(x.name)); if (r) used.add(r.name); return r?.name; };
  const a = take((r) => r.info.gas.hi && r.info.gas.years >= 5), b = take((r) => r.info.gas.mid), c = take((r) => r.info.gas.low);
  const hiNo5 = rows.filter((r) => r.info.gas.hi && r.info.gas.years < 5).map((r) => r.name);
  return [
    { label: "기계설비공사: 관련 자격 또는 기계·건축 초급 이상 건설기술인", need: 2, who: any2.map((r) => `${r.name} · ${[...r.info.core, ...r.info.rel, r.info.cm].filter(Boolean)[0]}`), ok: any2.length >= 2 },
    { label: "그중 기계 분야 건설기술인 또는 기계설비 산업기사 이상", need: 1, who: key.map((r) => r.name), ok: key.length >= 1 },
    { label: "가스(제1종) ① 가스산업기사 이상 + 가스 실무 5년", need: 1, who: a ? [a] : [], ok: !!a, note: !a && hiNo5.length ? `자격은 있으나 가스 실무 5년 미만: ${hiNo5.join(", ")}` : undefined },
    { label: "가스(제1종) ② 용접산업기사·가스기능사 이상 또는 토목 건설기술인", need: 1, who: b ? [b] : [], ok: !!b },
    { label: "가스(제1종) ③ 용접·특수용접·배관기능사 이상 또는 가스 실무 5년 + 시공관리자 양성교육", need: 1, who: c ? [c] : [], ok: !!c },
  ];
}

/** 업종 관련 자격인가 (자격증 현황의 칩 표시용) */
export const certFields = (name: string): Field[] => [
  ...(elecLevel(name) ? ["elec" as const] : []),
  ...(mechLevel(name) || any(norm(name), GAS_ALL) ? ["mech" as const] : []),
  ...(isFireCert(name) ? ["fire" as const] : []),
];
export const certLv = (name: string) => lvl(norm(name).replace(/\(.*?\)$/, ""));
export const ymText = (m: number) => (m <= 0 ? "-" : `${Math.floor(m / 12) ? `${Math.floor(m / 12)}년` : ""}${m % 12 ? ` ${m % 12}개월` : ""}`.trim());
export const isDate = (s: unknown): s is DateStr => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
