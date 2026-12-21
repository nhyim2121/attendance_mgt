/** 사내 행사 준비 보드 (2026-12-21 시안 C 적용): 체크리스트(D-30 → 사후) · 일정표(식순) · 경품·상품.
 *  저장: settings 'ga_event_prep' 한 묶음 (관리자만, event/actions.ts). 여기는 자료 모양·기본 틀·계산 (서버·화면 같이). */

export const PREP_KEY = "ga_event_prep";
export const PHASES = ["D-30", "D-14", "D-7", "D-1", "당일", "사후"] as const;
export type Phase = (typeof PHASES)[number];
export const PH_C: Record<string, string> = { "D-30": "#6d28d9", "D-14": "#0e7490", "D-7": "#0c3994", "D-1": "#b45309", 당일: "#7a1730", 사후: "#475569" };
export const KINDS = ["식전", "본행사", "시상", "식사", "공연", "마무리"] as const;
export const KD_C: Record<string, string> = { 식전: "#98a2b3", 본행사: "#0c3994", 시상: "#b45309", 식사: "#12a150", 공연: "#be185d", 마무리: "#475569" };
export const RANKS = ["1등", "2등", "3등", "특별상", "행운상", "참가상", "근속 포상", "기타"] as const;
export const RK_C: Record<string, string> = { "1등": "#b8860b", "2등": "#7c8594", "3등": "#a0522d", 특별상: "#7a1730", 행운상: "#0e7490", 참가상: "#12a150", "근속 포상": "#6d28d9", 기타: "#475569" };
export const PST = ["구매 전", "주문", "입고", "지급 완료"] as const;
export const PS_C: Record<string, string> = { "구매 전": "#98a2b3", 주문: "#f59e0b", 입고: "#3182f6", "지급 완료": "#12a150" };

export interface PrepEvent { name: string; date: string; time: string; place: string }
export interface PrepCheck { id: string; phase: string; task: string; owner: string; due: string; done: boolean; note: string }
export interface PrepProg { id: string; start: string; min: number; title: string; desc: string; who: string; kind: string }
export interface PrepPrize { id: string; rank: string; item: string; qty: number; price: number; shop: string; status: string; winners: string }
export interface Prep { event: PrepEvent; check: PrepCheck[]; prog: PrepProg[]; prize: PrepPrize[] }
export type PrepType = "check" | "prog" | "prize";

/** 지금 화면의 송년회 (참석 집계 화면과 같은 날·곳) */
export const DEFAULT_EVENT: PrepEvent = { name: "2026 송년회", date: "2026-12-29", time: "17:00", place: "2공장 사무동 3층 대강당" };
export const emptyPrep = (): Prep => ({ event: DEFAULT_EVENT, check: [], prog: [], prize: [] });

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const toM = (t: string) => (/^\d\d:\d\d$/.test(t) ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : 0);
export const toT = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const winnersOf = (p: PrepPrize) => p.winners.split(/[,，\n]+/).map((x) => x.trim()).filter(Boolean);

/** 단계별 기한 기준 (행사일에서 며칠 전·후) */
const PH_DAY: Record<string, number> = { "D-30": -30, "D-14": -14, "D-7": -7, "D-1": -1, 당일: 0, 사후: 3 };
/** 처음 쓸 때 채우는 기본 틀: 체크리스트와 식순 (담당은 비워 둠) */
export function templateCheck(date: string, id: () => string): PrepCheck[] {
  const T: [string, string, number][] = [
    ["D-30", "행사 일정·장소 확정", 0], ["D-30", "예산 품의·결재", 2], ["D-30", "초대장 보내기 (참석 답 받기)", 7],
    ["D-14", "식당·출장 뷔페 예약, 메뉴 확정", 0], ["D-14", "경품·상품 목록 확정", 0], ["D-14", "사회자 정하기", 0], ["D-14", "장기근속·우수사원 포상자 확인", 2],
    ["D-7", "참석 인원 마감", 0], ["D-7", "현수막·포토월 주문", 0], ["D-7", "경품 구매", 2], ["D-7", "상패·꽃다발 주문", 2],
    ["D-1", "좌석 배치표 출력", 0], ["D-1", "음향·마이크·영상 점검", 0], ["D-1", "경품 포장·번호표 준비", 0], ["D-1", "귀가 차량·대리운전 안내", 0],
    ["당일", "접수대 명단·이름표", 0], ["당일", "사진·영상 촬영", 0], ["당일", "경품 추첨 진행", 0],
    ["사후", "감사 인사 공지", -2], ["사후", "비용 정산·영수증 정리", 0], ["사후", "사진 공유", 0],
  ];
  return T.map(([phase, task, plus]) => ({ id: id(), phase, task, owner: "", due: addDays(date, PH_DAY[phase] + plus), done: false, note: "" }));
}
export function templateProg(time: string, id: () => string): PrepProg[] {
  const T: [number, string, string, string, string][] = [
    [30, "접수·입장", "이름표 배부, 경품 번호표", "", "식전"], [10, "개회", "", "사회자", "본행사"], [15, "대표이사 인사말", "", "대표이사", "본행사"],
    [15, "장기근속·우수사원 시상", "상패·꽃다발", "대표이사", "시상"], [60, "만찬·건배", "", "전 직원", "식사"], [20, "부서별 장기자랑", "", "각 부서", "공연"],
    [25, "경품 추첨", "참가상 → 1등 순", "사회자", "시상"], [5, "폐회·단체사진", "", "사회자", "마무리"],
  ];
  let m = toM(time) || 17 * 60;
  return T.map(([min, title, desc, who, kind]) => { const p = { id: id(), start: toT(m), min, title, desc, who, kind }; m += min; return p; });
}

/** 오늘이 속한 단계 */
export function nowPhase(today: string, date: string): Phase {
  const l = Math.round((Date.parse(date) - Date.parse(today)) / 864e5);
  return l > 14 ? "D-30" : l > 7 ? "D-14" : l > 1 ? "D-7" : l === 1 ? "D-1" : l === 0 ? "당일" : "사후";
}
export const isLate = (c: PrepCheck, today: string) => !c.done && !!c.due && c.due < today;
