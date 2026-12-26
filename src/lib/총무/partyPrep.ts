/** 사내 행사 준비 보드 (2026-12-21 시안 C 적용): 체크리스트(항목 구분별 칸) · 일정표(식순) · 경품·상품.
 *  2026-12-21 수정: 체크리스트를 기간(D-30…) 대신 항목 구분(장소·식사, 제작물·소품, 경품·레크리에이션 …)으로 나눈다. 구분은 행사마다 추가·이름 바꾸기·순서·지우기.
 *  2026-12-21 수정: 경품도 구분(1등·2등…·근속 포상·게임 상품 …)별로 묶어 정리. 구분은 체크리스트처럼 추가·이름·순서·지우기.
 *  저장: settings 'ga_event_prep' 한 묶음 (관리자만, event/actions.ts). 여기는 자료 모양·기본 틀·계산 (서버·화면 같이). */

export const PREP_KEY = "ga_event_prep";
/** 체크리스트 기본 구분 (처음 쓸 때). 화면에서 바꿀 수 있다 */
export const DEFAULT_CATS = ["장소·식사", "초대·안내", "제작물·소품", "경품·레크리에이션", "진행·식순", "예산·정산", "기타"];
/** 구분 색: 구분 목록 순서대로 돌려 쓴다 */
const CAT_PALETTE = ["#0e7490", "#0c3994", "#b45309", "#be185d", "#6d28d9", "#15803d", "#475569", "#a16207", "#7a1730", "#0369a1"];
export const catColor = (cats: string[], c: string) => CAT_PALETTE[Math.max(0, cats.indexOf(c)) % CAT_PALETTE.length];
export const KINDS = ["식전", "본행사", "시상", "식사", "공연", "마무리"] as const;
export const KD_C: Record<string, string> = { 식전: "#98a2b3", 본행사: "#0c3994", 시상: "#b45309", 식사: "#12a150", 공연: "#be185d", 마무리: "#475569" };
/** 경품 기본 구분 (처음 쓸 때). 화면에서 바꿀 수 있다 */
export const DEFAULT_PCATS = ["1등", "2등", "3등", "특별상", "행운상", "참가상", "근속 포상", "게임 상품", "기타"];
export const RK_C: Record<string, string> = { "1등": "#b8860b", "2등": "#7c8594", "3등": "#a0522d", 특별상: "#7a1730", 행운상: "#0e7490", 참가상: "#12a150", "근속 포상": "#6d28d9", "게임 상품": "#be185d", 기타: "#475569" };
/** 경품 구분 색: 이름이 정해진 색이 있으면 그 색, 없으면 순서대로 */
export const rankColor = (pcats: string[], r: string) => RK_C[r] ?? catColor(pcats, r);
export const PST = ["구매 전", "주문", "입고", "지급 완료"] as const;
export const PS_C: Record<string, string> = { "구매 전": "#98a2b3", 주문: "#f59e0b", 입고: "#3182f6", "지급 완료": "#12a150" };

export interface PrepEvent { name: string; date: string; time: string; place: string }
export interface PrepCheck { id: string; cat: string; task: string; owner: string; due: string; done: boolean; note: string }
export interface PrepProg { id: string; start: string; min: number; title: string; desc: string; who: string; kind: string }
export interface PrepPrize { id: string; rank: string; item: string; qty: number; price: number; shop: string; status: string; winners: string }
export interface Prep { event: PrepEvent; cats: string[]; pcats: string[]; check: PrepCheck[]; prog: PrepProg[]; prize: PrepPrize[] }
export type PrepType = "check" | "prog" | "prize";

/** 지금 화면의 송년회 (참석 집계 화면과 같은 날·곳) */
export const DEFAULT_EVENT: PrepEvent = { name: "2026 송년회", date: "2026-12-29", time: "17:00", place: "2공장 사무동 3층 대강당" };
export const emptyPrep = (): Prep => ({ event: DEFAULT_EVENT, cats: [...DEFAULT_CATS], pcats: [...DEFAULT_PCATS], check: [], prog: [], prize: [] });
/** 저장된 값 → 화면 모양: 구분 목록이 없으면 기본, 목록에 없는 구분의 할 일·경품은 그 구분을 뒤에 붙인다 */
export function normPrep(v: Partial<Prep> | null): Prep {
  const p = { ...emptyPrep(), ...(v ?? {}) };
  const cats = p.cats?.length ? [...p.cats] : [...DEFAULT_CATS];
  const check = (p.check ?? []).map((c) => ({ ...c, cat: c.cat || "기타" }));
  for (const c of check) if (!cats.includes(c.cat)) cats.push(c.cat);
  const pcats = p.pcats?.length ? [...p.pcats] : [...DEFAULT_PCATS];
  const prize = (p.prize ?? []).map((x) => ({ ...x, rank: x.rank || "기타" }));
  for (const x of prize) if (!pcats.includes(x.rank)) pcats.push(x.rank);
  return { ...p, cats, check, pcats, prize };
}

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const toM = (t: string) => (/^\d\d:\d\d$/.test(t) ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : 0);
export const toT = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const winnersOf = (p: PrepPrize) => p.winners.split(/[,，\n]+/).map((x) => x.trim()).filter(Boolean);

/** 처음 쓸 때 채우는 기본 틀: 체크리스트(구분 · 할 일 · 행사일 기준 며칠 전) 와 식순 (담당은 비워 둠) */
export function templateCheck(date: string, id: () => string): PrepCheck[] {
  const T: [string, string, number][] = [
    ["장소·식사", "행사 일정·장소 확정", -30], ["장소·식사", "식당·출장 뷔페 예약, 메뉴 확정", -14], ["장소·식사", "좌석 배치표 만들기·출력", -1], ["장소·식사", "주차·동선 안내", -1],
    ["초대·안내", "초대장 보내기 (참석 답 받기)", -21], ["초대·안내", "참석 인원 마감", -7], ["초대·안내", "귀가 차량·대리운전 안내", -1], ["초대·안내", "감사 인사 공지", 1],
    ["제작물·소품", "현수막·포토월 주문", -7], ["제작물·소품", "상패·꽃다발 주문", -5], ["제작물·소품", "이름표·좌석 번호 출력", -1], ["제작물·소품", "포토존 소품·풍선 준비", -1],
    ["경품·레크리에이션", "경품·상품 목록 확정", -14], ["경품·레크리에이션", "경품 구매", -5], ["경품·레크리에이션", "경품 포장·번호표 준비", -1], ["경품·레크리에이션", "장기자랑·게임 신청 받기", -10], ["경품·레크리에이션", "경품 추첨 진행", 0],
    ["진행·식순", "사회자 정하기", -14], ["진행·식순", "장기근속·우수사원 포상자 확인", -12], ["진행·식순", "음향·마이크·영상 점검", -1], ["진행·식순", "사진·영상 촬영", 0], ["진행·식순", "사진·영상 공유", 3],
    ["예산·정산", "예산 품의·결재", -28], ["예산·정산", "비용 정산·영수증 정리", 3],
  ];
  return T.map(([cat, task, plus]) => ({ id: id(), cat, task, owner: "", due: addDays(date, plus), done: false, note: "" }));
}
export function templateProg(time: string, id: () => string): PrepProg[] {
  const T: [number, string, string, string, string][] = [
    [30, "접수·입장", "이름표 배부, 경품 번호표", "", "식전"], [10, "개회", "", "사회자", "본행사"], [15, "대표이사 인사말", "", "대표이사", "본행사"],
    [15, "우수사원 시상", "상패·꽃다발", "대표이사", "시상"], [60, "만찬·건배", "", "전 직원", "식사"], [20, "레크리에이션(개인전/단체전)", "", "각 부서", "공연"],
    [25, "경품 추첨", "참가상 → 1등 순", "사회자", "시상"], [5, "폐회·단체사진", "", "사회자", "마무리"],
  ];
  let m = toM(time) || 17 * 60;
  return T.map(([min, title, desc, who, kind]) => { const p = { id: id(), start: toT(m), min, title, desc, who, kind }; m += min; return p; });
}

/** 기한까지 남은 날 (행사일 기준이 아니라 오늘 기준) */
export const leftDays = (today: string, due: string) => Math.round((Date.parse(due) - Date.parse(today)) / 864e5);
export const isLate = (c: PrepCheck, today: string) => !c.done && !!c.due && c.due < today;
