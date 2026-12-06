/** 휴일근무·연장근무 신청서(증빙) 확인 (2026-11-10 사용자 결정)
 *  - 2026-11-01부터 휴일근무·연장근무가 있는 날은 신청서(근태 증빙 첨부, 종류 = 휴일근무/연장근무)가 있어야 '인정'.
 *  - 신청서가 없으면 '미인정(신청서 대기)'으로 표시만 한다 — 시간 합계에서 빼지는 않는다.
 *  - 첨부하면 바로 인정 (승인 단계 없음). 그 이전 날짜는 모두 인정.
 *  - 누가 어떤 근무에 신청서를 내야 하는지는 직원별 기준(proofNeedFor, 2026-11-11)을 따른다. */
export const PROOF_FROM = "2026-11-01";
export const PROOF_KINDS = ["휴일근무", "연장근무", "조기출근"] as const;
/** 파일 없이 클릭으로 '신청서 있음'을 표시한 증빙 줄의 파일 이름 (2026-11-19) */
export const PROOF_CHECK_NAME = "신청서 있음(체크)";

/** 직원별 신청서 기준 (2026-11-11 사용자 결정). 여기 없는 직원은 휴일근무·연장근무에 신청서가 있어야 인정.
 *  - 신청서 없이 인정: 연구소 전체, 대전지사, 이병욱, 김도아, 윤정아
 *  - 휴일근무만 신청서: 영업팀 김운경·임택권 (연장근무는 신청서 없이 인정), 품질팀 신용재
 *  - 휴일근무·연장근무·조출 모두 신청서: 품질팀 장경천·최일호 (조출은 근태 기입에 직접 적은 날만 조출로 봄) */
const DEFAULT_NEED = ["휴일근무", "연장근무"];
const NO_PROOF_NAMES = ["이병욱", "김도아", "윤정아"];
const NO_PROOF_DEPT = /연구소|대전/;
const NEED_BY_NAME: Record<string, string[]> = {
  김운경: ["휴일근무"], 임택권: ["휴일근무"], 신용재: ["휴일근무"],
  장경천: ["휴일근무", "연장근무", "조기출근"], 최일호: ["휴일근무", "연장근무", "조기출근"],
};
/** 그 직원이 신청서를 내야 인정되는 근무 종류 */
export function proofNeedFor(name: string, dept = ""): string[] {
  if (NO_PROOF_NAMES.includes(name) || NO_PROOF_DEPT.test(dept)) return [];
  return NEED_BY_NAME[name] ?? DEFAULT_NEED;
}

export interface ProofFile { id: number; fileName: string; type: string }
/** auto = 신청서 없이 인정되는 사람의 그날 휴일·연장근무, off = 그중 인정을 끈 것 (2026-11-30, 근태 기입 스위치) */
export interface Proof { need: string[]; ok: string[]; missing: string[]; files: ProofFile[]; auto?: string[]; off?: string[]; no?: string[] }
/** 신청서 없이 인정되는 근무 중 인정을 끈 목록 (설정 proof_off): '이름|날짜|종류' */
export const PROOF_OFF_KEY = "proof_off";
/** 신청서가 필요한 근무 중 검토하고 인정하지 않기로 한 목록 (설정 proof_no, 2026-12): '이름|날짜|종류' */
export const PROOF_NO_KEY = "proof_no";
export const offKey = (name: string, day: string, kind: string) => `${name}|${day}|${kind}`;

interface Att { id: number; name: string; dayFrom: string; dayTo: string; type: string; fileName: string }

/** 그날 신청서가 필요한 근무 종류 */
export const needProof = (kinds: string[], day: string, need: string[] = DEFAULT_NEED) =>
  (day >= PROOF_FROM ? need.filter((k) => kinds.includes(k)) : []);

/** 그날·그 직원의 신청서 확인 결과. exempt = 그 직원이 신청서 없이 인정되는 근태 (직원별 기준 noProof), dept = 명부 부서 */
export function proofOf(name: string, day: string, kinds: string[], atts: Att[], exempt: string[] = [], dept = "", sat = false): Proof {
  // 토요일 연장근무의 신청서는 휴일근무 신청서로 낸다 (2026-12-02): 신청서가 필요한지·면제인지도 휴일근무 기준
  const asHol = (xs: string[]) => (sat ? [...xs.filter((k) => k !== "연장근무"), ...(xs.includes("휴일근무") ? ["연장근무"] : [])] : xs);
  const need = needProof(kinds, day, asHol(proofNeedFor(name, dept))).filter((k) => !asHol(exempt).includes(k));
  // 토요일(연장): 전에 '휴일근무'로 낸 신청서·확인도 연장근무 신청서로 본다 (2026-12-02)
  const files = atts.filter((a) => a.name === name && a.dayFrom <= day && a.dayTo >= day && (PROOF_KINDS as readonly string[]).includes(a.type))
    .map((a) => ({ id: a.id, fileName: a.fileName, type: sat && a.type === "휴일근무" ? "연장근무" : a.type }));
  const ok = need.filter((k) => files.some((f) => f.type === k));
  return { need: [...need], ok, missing: need.filter((k) => !ok.includes(k)), files };
}

/** 그날 근태 구분: 휴가·출장 등 근태 종류 + 휴일근무(공휴일·주말에 출퇴근 기록이 있는 날만) + 조기출근(조출을 직접 적은 날) + 연장근무 */
/** 토요일(공휴일이 아닌 날)의 근무는 휴일근무가 아니라 연장근무 (2026-12-02 사용자 결정) */
export const isSatOt = (day: string, holidays: Record<string, unknown>) => new Date(`${day}T00:00:00Z`).getUTCDay() === 6 && !holidays[day];
/** 토요일 연장근무는 전에 '휴일근무'로 저장한 설정(인정 끔·인정 안 함)도 함께 본다 */
export const keyOn = (set: Set<string>, name: string, day: string, kind: string, sat: boolean) =>
  set.has(offKey(name, day, kind)) || (sat && kind === "연장근무" && set.has(offKey(name, day, "휴일근무")));
export function kindsOf(d: { leave: string; in: number | null; out: number | null } | undefined, outType: string, redDay: boolean, inType = "", sat = false): string[] {
  const out = (d?.leave ?? "").split(",").map((x) => x.trim()).filter(Boolean).filter((x) => x !== "휴일근무" && x !== "연장근무");
  // 휴일근무는 빨간날(공휴일·주말)에 출퇴근 기록이 있는 경우만. 휴일근무로 적혀만 있고 기록이 없으면 붙이지 않는다.
  const leave = d?.leave ?? "";
  if (redDay && !sat && d && (d.in !== null || d.out !== null)) out.push("휴일근무");
  if (sat && d && (d.in !== null || d.out !== null)) out.push("연장근무"); // 토요일 = 연장
  if (inType.startsWith("조출")) out.push("조기출근");
  // 토요일은 출퇴근 기록이 있을 때만 연장근무 (보고서의 토요일 휴일·연장 근무는 2026-12-07부터 연장근무로 들어오므로, 기록 없는 날은 휴일근무와 같게 붙이지 않는다)
  if (outType.startsWith("연장") || (leave.includes("연장근무") && !(sat && !(d && (d.in !== null || d.out !== null))))) out.push("연장근무");
  return [...new Set(out)];
}
