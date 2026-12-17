/** 01 총무관리 › 복리후생 (2026-12-17 시안 A 홈 + B 경조사 + E 기숙사 적용) — 브라우저·서버 같이 쓰는 기준.
 *  경조금 기준표·연간 할 일 기본값은 '예시'라 화면에서 고쳐 쓰고 settings에 저장한다. */

export const FAMILY_KINDS = ["본인 결혼", "자녀 결혼", "출산", "배우자 사망", "부모 사망", "배우자 부모 사망", "조부모 사망", "그 밖에"];
export const FLOWERS = ["근조 화환", "축하 화환", "조화(바구니)", "없음"];
export const SUPPLY = ["신청 안 함", "신청함", "받음", "해당 없음"];
export const isSad = (kind: string) => /사망/.test(kind);

export interface StdRow { kind: string; money: number; flower: string; leave: number; supply: boolean }
export const STD_KEY = "ga_family_std";
/** 예시 기준 (회사 규정에 맞게 화면에서 고침). supply = 해동진 조사용품 신청 대상 */
export const DEFAULT_STD: StdRow[] = [
  { kind: "본인 결혼", money: 500000, flower: "축하 화환", leave: 5, supply: false },
  { kind: "자녀 결혼", money: 300000, flower: "축하 화환", leave: 1, supply: false },
  { kind: "출산", money: 200000, flower: "없음", leave: 20, supply: false },
  { kind: "배우자 사망", money: 1000000, flower: "근조 화환", leave: 5, supply: true },
  { kind: "부모 사망", money: 500000, flower: "근조 화환", leave: 5, supply: true },
  { kind: "배우자 부모 사망", money: 500000, flower: "근조 화환", leave: 5, supply: true },
  { kind: "조부모 사망", money: 100000, flower: "없음", leave: 3, supply: false },
  { kind: "그 밖에", money: 0, flower: "없음", leave: 0, supply: false },
];
export const cleanStd = (v: unknown): StdRow[] => {
  const arr = Array.isArray(v) ? v : [];
  return FAMILY_KINDS.map((kind) => {
    const r = arr.find((x) => x && x.kind === kind) ?? DEFAULT_STD.find((x) => x.kind === kind)!;
    return { kind, money: Math.max(0, Number(r.money) || 0), flower: FLOWERS.includes(r.flower) ? r.flower : "없음", leave: Math.max(0, Number(r.leave) || 0), supply: !!r.supply };
  });
};

/** 할 일 (한 일 칸 steps에 키를 쉼표로) */
export const STEPS: [string, string][] = [["flower", "화환"], ["supply", "해동진 조사용품"], ["notice", "사내 공지"], ["money", "경조금 지급"], ["leave", "경조휴가 등록"], ["proof", "증빙 정리"]];
export interface FamLike { kind: string; flower: string; money: number; leave: number; supply: string }
export function needSteps(r: FamLike): string[] {
  return STEPS.map(([k]) => k).filter((k) =>
    k === "flower" ? !!r.flower && r.flower !== "없음"
      : k === "supply" ? r.supply === "신청함" || r.supply === "받음" || (isSad(r.kind) && r.supply !== "해당 없음" && r.supply !== "신청 안 함")
        : k === "money" ? r.money > 0
          : k === "leave" ? r.leave > 0
            : true);
}

/** 해동진(한국중부발전 해외동반진출협의회) 임직원 조사용품 지원사업 — 2025-06 신청 때 낸 서류 (자료 폴더 기준) */
export const SUPPLY_DOCS = ["가족관계증명서 (직원)", "가족관계증명서 (고인)", "4대보험 가입자 명부", "자격득실확인서", "관리대장 (붙임 양식)"];
export const SUPPLY_FOLDER = "X:\\관리팀\\1. 총무\\12. 지원사업 관리\\3.완료\\93.2025년 해외동반진출 협의회 회원사 모집_한국중부발전";

/** 사내 공지 문구 */
export function noticeText(r: { emp: string; dept: string; kind: string; target: string; day: string; place: string; when: string }): string {
  const who = `${r.dept ? `${r.dept} ` : ""}${r.emp || "○○○"} 님`;
  const md = (d: string) => (/^\d{4}-\d\d-\d\d$/.test(d) ? `${+d.slice(5, 7)}월 ${+d.slice(8)}일` : d);
  const out: string[] = [];
  if (isSad(r.kind)) {
    const t = r.target || (r.kind === "배우자 사망" ? "배우자" : r.kind === "조부모 사망" ? "조부모" : "부모");
    out.push(`[부고] ${who} ${t}상`, "", `${who}의 ${t}께서 별세하셨기에 삼가 알려 드립니다.`, "");
    if (r.place) out.push(`■ 빈소: ${r.place}`);
    if (r.when) out.push(`■ 발인: ${r.when}`);
    if (r.place || r.when) out.push("");
    out.push("깊은 애도를 표하며 고인의 명복을 빕니다.");
  } else {
    const what = r.kind === "본인 결혼" ? "결혼" : r.kind === "자녀 결혼" ? `${r.target || "자녀"} 결혼` : r.kind === "출산" ? "출산" : r.target || r.kind;
    out.push(`[경사] ${who} ${what}`, "", `${who}의 ${what}을(를) 진심으로 축하드립니다.`, "");
    const at = [r.when || md(r.day), r.place].filter(Boolean).join(" / ");
    if (at) out.push(`■ 일시·장소: ${at}`, "");
    out.push("많은 축하 부탁드립니다.");
  }
  return out.join("\n");
}

/** 복리후생 연간 할 일 (표준 예시, 화면에서 더하고 지움) — m = 월 */
export interface CalItem { m: number; t: string }
export const CAL_KEY = "ga_welfare_cal";
export const DEFAULT_CAL: CalItem[] = [
  { m: 1, t: "시무식" }, { m: 1, t: "연말정산 자료 안내" }, { m: 1, t: "근속 포상 대상 확인" },
  { m: 2, t: "🎁 설 선물 수요조사·주문·수령 확인" }, { m: 2, t: "기숙사 계약·비용 점검" },
  { m: 3, t: "건강검진 대상 안내 (일반·특수)" }, { m: 3, t: "춘계 작업복·보호구 점검" },
  { m: 4, t: "기숙사 봄 점검 (방수·방충)" }, { m: 4, t: "휴게실 비치품 점검" },
  { m: 5, t: "근로자의 날·가정의 달" }, { m: 5, t: "체육대회·야유회" },
  { m: 6, t: "하계 작업복 지급" }, { m: 6, t: "상반기 경조금·복지비 정리" },
  { m: 7, t: "하계휴가 일정 받기" }, { m: 7, t: "복날 보양식" }, { m: 7, t: "기숙사 냉방·위생 점검" },
  { m: 8, t: "하계휴가" }, { m: 8, t: "워크숍" },
  { m: 9, t: "🎁 추석 선물 수요조사·주문·수령 확인" }, { m: 9, t: "건강검진 미수검자 독려" },
  { m: 10, t: "건강검진 마감 확인" }, { m: 10, t: "동계 작업복 수요조사" }, { m: 10, t: "기숙사 난방·동파 대비" },
  { m: 11, t: "동계 작업복 지급" }, { m: 11, t: "송년회 장소 예약·기획" },
  { m: 12, t: "🎉 송년회" }, { m: 12, t: "근속 시상" }, { m: 12, t: "올해 복리후생비 정리·내년 예산" },
];
export const cleanCal = (v: unknown): CalItem[] =>
  Array.isArray(v) ? v.filter((x) => x && x.m >= 1 && x.m <= 12 && typeof x.t === "string" && x.t.trim()).map((x) => ({ m: Math.round(x.m), t: String(x.t).trim().slice(0, 60) })) : DEFAULT_CAL;

/** 명절 (선물 준비 기준일) — 날짜는 음력 기준 공휴일 */
export const HOLIDAYS: [string, string][] = [["설", "2026-02-17"], ["추석", "2026-09-25"], ["설", "2027-02-07"], ["추석", "2027-09-15"], ["설", "2028-01-26"], ["추석", "2028-10-03"]];
export const MILESTONES = [5, 10, 15, 20, 25, 30, 35];
