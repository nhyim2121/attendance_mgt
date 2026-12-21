/** 업무 안내 (2026-12-18 시안 A 적용): 메뉴 화면마다 왼쪽에 붙는 '표준 업무 순서' 패널.
 *  기본은 아래 예시, 관리자가 화면에서 ✎로 고치면 settings 'work_guides'에 화면 주소별로 저장된다.
 *  단계의 find = 화면에서 찾아 반짝일 글자 (버튼·탭·제목에 그 글자가 있으면 노랗게 짚어 준다). */
import { GUIDE_DATA } from "./guideData";
export interface GuideStep { t: string; d: string; find?: string }
/** exact = 그 주소에서만 (아래 주소에는 안 나옴) */
export interface Guide { title: string; when: string; steps: GuideStep[]; tip?: string; exact?: boolean }
export type Guides = Record<string, Guide>;
export const GUIDE_KEY = "work_guides";

/** 근태관리(처음 적용) + 나머지 모든 메뉴(guideData.ts) */
export const DEFAULT_GUIDES: Guides = {
  ...GUIDE_DATA,
  "/attendance": { title: "근태 대시보드", when: "매일 아침 훑어보기 · 매주 월요일 한 번 더", exact: true, steps: [
    { t: "금일 현황 보기", d: "출근·지각·외출·외근·출장 수를 확인합니다", find: "금일" },
    { t: "명일 일정 미리 보기", d: "내일 휴가·출장자를 미리 확인합니다", find: "명일" },
    { t: "주간 지각·연장 점검", d: "지각이 반복되는 사람, 연장근무가 많은 사람을 봅니다", find: "주간" },
    { t: "월 집계 확인", d: "월말에는 월 집계 표로 빈 곳이 없는지 봅니다", find: "월 집계 표" },
  ], tip: "한 주 연장근로는 12시간을 넘을 수 없습니다. 주간에서 넘는 사람이 보이면 부서장과 먼저 이야기합니다." },
  "/daily": { title: "일일 현황", when: "매일 · 오전 9시 30분까지", steps: [
    { t: "캡스 파일 올리기", d: "캡스 프로그램에서 내려받은 출입 기록을 맨 위에 끌어다 놓습니다", find: "캡스" },
    { t: "출퇴근 현황 확인", d: "부서별로 지각·기록 없음인 사람을 확인합니다", find: "출퇴근 현황" },
    { t: "기록 없는 사람 채우기", d: "사원증을 안 찍은 경우 수기입력으로 시각을 넣습니다", find: "수기입력" },
    { t: "휴가·출장·외근 입력", d: "상황판에서 사람을 휴가·출장 칸에 끌어다 놓고, 출장지는 주소까지 적습니다", find: "상황판" },
    { t: "휴일·연장 근무 적기", d: "상황판의 연장·휴일 칸에 넣고 1공장·2공장·출장지를 고릅니다 (18시부터 연장)", find: "상황판" },
    { t: "미리보기 → 메일 보내기", d: "미리보기로 한 번 보고 하이웍스 메일로 발송합니다", find: "메일 보내기" },
  ], tip: "월요일에는 토·일 기록도 함께 확인합니다. 토요일 근무는 연장, 일요일·공휴일은 휴일근무입니다." },
  "/person": { title: "직원별 근태", when: "수시 · 월말 마감 전 한 번 더", steps: [
    { t: "직원 고르기", d: "부서 → 이름 순으로 고릅니다" },
    { t: "빈 칸·이상한 시각 바로잡기", d: "출퇴근이 비었거나 맞지 않는 날을 고칩니다" },
    { t: "근무지·업무내용 적기", d: "외근·출장은 근무지를 꼭 적습니다", find: "근무지" },
    { t: "잔업·수당 확인", d: "연장·휴일·야간 시간이 맞는지 봅니다 (관리자)", find: "잔업" },
    { t: "인쇄·엑셀", d: "본인 확인용 근무 확인부를 A4 한 장으로 인쇄합니다", find: "인쇄" },
  ], tip: "연장은 18시부터, 토요일은 연장, 일요일·공휴일은 휴일. 22시~06시는 야간이 따로 붙습니다." },
  "/leave/status": { title: "연차 현황", when: "매월 초 · 반기마다 촉진 확인", steps: [
    { t: "이번 달 사용 반영 확인", d: "하이웍스 승인 휴가가 모두 들어왔는지 봅니다" },
    { t: "잔여가 많은 직원 보기", d: "잔여 연차가 많이 남은 직원을 골라 둡니다", find: "잔여" },
    { t: "휴가 캘린더로 겹침 확인", d: "같은 부서에 휴가가 몰린 날이 없는지 봅니다", find: "휴가 캘린더" },
    { t: "연차 사용 촉진 준비", d: "촉진 시기에 맞춰 대상자와 안내문을 준비합니다" },
  ], tip: "연차 사용 촉진은 정해진 시기에 서면으로 해야 효력이 있습니다." },
  "/hr/apprentice": { title: "일학습병행(도제)", when: "매일 · 월말 보고 전", steps: [
    { t: "학습근로자 출근 확인", d: "지각·결근이 있으면 사유를 적습니다" },
    { t: "근무·학습 시간 확인", d: "근무시간이 기준에 맞는지 봅니다" },
    { t: "보고서 도제 칸 메모", d: "일일 현황 보고서의 도제 칸에 남길 말을 적습니다", find: "도제" },
    { t: "다음 할 일 확인", d: "사업 기간과 제출 기한을 확인합니다" },
  ] },
};

const s = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
export function cleanGuide(v: unknown): Guide | null {
  if (!v || typeof v !== "object") return null;
  const g = v as Partial<Guide>;
  const steps = (Array.isArray(g.steps) ? g.steps : []).map((x) => ({ t: s(x?.t, 60), d: s(x?.d, 200), find: s(x?.find, 30) || undefined }))
    .filter((x) => x.t).slice(0, 15);
  if (!steps.length) return null;
  return { title: s(g.title, 40) || "업무 안내", when: s(g.when, 60), steps, tip: s(g.tip, 300) || undefined, exact: g.exact === true || undefined };
}
/** 저장된 것(화면별)을 기본 예시 위에 덮는다. null = 그 화면 안내를 지움 */
export function mergeGuides(saved: unknown): Guides {
  const out: Guides = { ...DEFAULT_GUIDES };
  if (saved && typeof saved === "object") for (const [k, v] of Object.entries(saved as Record<string, unknown>)) {
    if (!k.startsWith("/")) continue;
    const g = v === null ? null : cleanGuide(v);
    if (g) out[k] = g; else delete out[k];
  }
  return out;
}
/** 지금 주소에 맞는 안내 (가장 긴 주소가 이김: /leave/status/… → /leave/status) */
export function guideKey(path: string, guides: Guides): string | null {
  let best: string | null = null;
  for (const [k, g] of Object.entries(guides))
    if ((path === k || (!g.exact && path.startsWith(k + "/"))) && (!best || k.length > best.length)) best = k;
  return best;
}
