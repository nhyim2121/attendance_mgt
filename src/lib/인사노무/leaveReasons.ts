/** 휴가 사유 (2026-12-03 사용자 결정): 공가·경조휴가·병가를 뺀 휴가는 사유 '개인사정'.
 *  공가·경조휴가·병가는 관련 법령(국가법령정보센터)과 흔한 회사 규정을 참고한 목록에서 고른다. 목록에 없으면 직접 입력.
 *  - 공가: 근로기준법 제10조(공민권 행사), 예비군법 제10조, 민방위기본법 제27조, 병역법, 공직선거법, 국민의 형사재판 참여에 관한 법률(배심원), 산업안전보건법(건강진단)
 *  - 경조휴가: 배우자 출산휴가는 남녀고용평등법 제18조의2(20일, 2025-02-23~). 그 밖의 경조사는 법정 휴가가 아니라 회사 규정
 *  - 병가: 법정 병가는 없음(회사 규정). 업무상 질병·부상은 근로기준법 제78조·산재보험법, 감염병 입원·격리는 감염병예방법 제41조의2 */
import { splitReportTypes } from "./daily";

export const PERSONAL = "개인사정";
export const SPECIAL_KINDS = ["공가", "경조휴가", "병가"] as const;
export type SpecialKind = (typeof SPECIAL_KINDS)[number];

export const LEAVE_REASONS: Record<SpecialKind, { label: string; law?: string }[]> = {
  공가: [
    { label: "예비군 훈련", law: "예비군법 제10조" },
    { label: "민방위 훈련", law: "민방위기본법 제27조" },
    { label: "선거 투표", law: "근로기준법 제10조 · 공직선거법" },
    { label: "병역 판정검사·소집", law: "병역법" },
    { label: "법원·수사기관 출석 (증인 등)", law: "근로기준법 제10조" },
    { label: "배심원 출석", law: "국민의 형사재판 참여에 관한 법률" },
    { label: "건강검진", law: "산업안전보건법 (일반건강진단)" },
    { label: "기타 공적 직무", law: "근로기준법 제10조" },
  ],
  경조휴가: [
    { label: "배우자 출산", law: "남녀고용평등법 제18조의2 (20일)" },
    { label: "본인 결혼" }, { label: "자녀 결혼" }, { label: "형제자매 결혼" },
    { label: "부모상" }, { label: "배우자상" }, { label: "배우자 부모상" }, { label: "자녀상" },
    { label: "조부모상" }, { label: "외조부모상" }, { label: "배우자 조부모상" }, { label: "형제자매상" },
  ],
  병가: [
    { label: "개인 질병·부상" }, { label: "병원 진료·검사" }, { label: "수술·입원" },
    { label: "업무상 질병·부상 (산재)", law: "근로기준법 제78조 · 산재보험법" },
    { label: "감염병 입원·격리", law: "감염병예방법 제41조의2" },
  ],
};

/** 고른 휴가 종류 중 공가·경조휴가·병가 (없으면 null) */
export function specialKindOf(types: string): SpecialKind | null {
  const t = splitReportTypes(types);
  return SPECIAL_KINDS.find((k) => t.includes(k)) ?? null;
}

/** 휴가 종류에 맞는 기본 사유: 공가·경조휴가·병가는 비움(목록에서 고름), 그 밖은 '개인사정' */
export const defaultLeaveReason = (types: string) => (specialKindOf(types) ? "" : PERSONAL);

/** 종류를 바꿀 때 사유를 맞춘다: 손으로 적은 사유는 그대로, 비었거나 기본값·다른 목록 값이면 새 종류의 기본값 */
export function reasonForKind(oldTypes: string, newTypes: string, title: string): string {
  const t = title.trim();
  const known = t === "" || t === PERSONAL || Object.values(LEAVE_REASONS).some((xs) => xs.some((x) => x.label === t));
  if (!known) return title;
  const k = specialKindOf(newTypes);
  if (k && LEAVE_REASONS[k].some((x) => x.label === t)) return title;
  return k && specialKindOf(oldTypes) === k ? title : defaultLeaveReason(newTypes);
}

/** 불러온 사유 다듬기: 비었거나 휴가 종류 이름만 적혔거나 '개인사유'면 기본값(공가·경조휴가·병가는 비움, 그 밖은 개인사정). 손으로 적은 사유는 그대로 */
const TYPE_NAMES = new Set(["연차", "월차", "반차", "반반차", "외출", "공가", "경조휴가", "병가", "휴가"]);
export function normalReason(types: string, title: string): string {
  const t = title.trim();
  return !t || TYPE_NAMES.has(t) || t === "개인사유" ? defaultLeaveReason(types) : title;
}
