/** 주간업무일지 카드 보드 (2026-12-07 B+C 시안 적용): 카드(업무 한 건) · 요일별 한 줄 기록 · 막 쓴 글 정리 · 행정절차 단계(진행률) · '주간업무보고' 양식 칸 채우기.
 *  서버·화면 같이 쓴다 (순수 계산). 저장은 WeekLog 안 cards·daily 등 (workStore wk:<사용자>:<월요일>). */
import { addDays } from "../time";
import type { WeekLog, WRow } from "./work";

export const WSTATUS = ["진행중", "완료", "보류/취소"] as const;
export type WStatus = (typeof WSTATUS)[number];
/** 구분 (업무분장별) 기본값 (2026-12-07 재구분): 제조업 중소기업 관리 업무 기준. 사이트 업무 영역(인사노무·총무·환경안전보건·보안전산·인증)과 맞춤 */
export const DEFAULT_SECS = ["인사·노무", "총무·시설", "회계·자금", "구매·자재", "영업·입찰", "품질·인증", "안전·환경", "정부지원사업", "전산·보안", "기타"];
/** 처음 만든 구분(양식 그대로) — 이 목록 그대로 저장돼 있으면 새 기본값으로 바꾼다 */
export const OLD_SECS = ["입찰 및 영업지원", "자금 및 회계", "인사 및 총무", "공공 및 대외협력", "지원사업", "기타"];
export const SEC_COLORS = ["#0c3994", "#0e7490", "#15803d", "#a16207", "#c2410c", "#be185d", "#b91c1c", "#6d28d9", "#0369a1", "#475569"];

/** 업무 카드 한 장 = 보고서의 번호 한 줄. done = 이번 주 한 일(전주 주요 업무), next = 다음 주 할 일(금주 주요 업무) */
export interface WCard {
  id: string; sec: string; title: string; status: WStatus;
  done: string[]; next: string[];
  plan: string[];                 // 지난주에 적은 '다음 주 할 일' (이번 주에 할 일, ✔ 누르면 done으로)
  due: string; pct: number;       // 기한 · 진행률
  proc: string;                   // 연결한 절차·일정 (예: '입찰관리 · 투찰 마감')
  step: string;                   // 절차 단계 이름
  memo: string;
  day?: string;                   // 적은 날 (캘린더 줄·체크형 일지에서 넣은 줄)
  cal?: string;                   // 캘린더에서 온 줄의 표시 (calLines.calKey)
  calDone?: boolean;              // 마지막으로 읽었을 때 캘린더에서 취소선이 그어져 있었는지
}
export interface DayNote { id: string; day: string; text: string; card: string }
export interface WkCfg { secs: string[]; who: string; title: string }

export const blankCard = (id: string, sec: string): WCard => ({ id, sec, title: "", status: "진행중", done: [], next: [], plan: [], due: "", pct: 0, proc: "", step: "", memo: "" });

// ---------------------------------------------------------------- 막 쓴 글 → 짧게 정리
const FILLER = /^(일단|그리고|또|또한|그래서|근데|그런데|오늘은?|이번\s?주(에|는)?|금일|어제|아까|좀|우선|저는|제가|내가)\s+/;
/** 끝말 (긴 것부터 맞춘다): 할 일 → ' 예정', 한 일 → '_완료', 그냥 빼는 말 */
const FUT_END = ["할 예정입니다", "할 예정이에요", "할 예정임", "할 예정", "예정입니다", "예정이에요", "예정임", "예정", "해야 합니다", "해야 해요", "해야 함", "해야함", "해야 됨",
  "할 계획입니다", "할 계획", "하려고 합니다", "하려고 함", "할게요", "할 것", "할 거예요", "하겠습니다"];
const DONE_END = ["완료했습니다", "완료하였습니다", "완료했어요", "완료했음", "완료했다", "완료함", "완료됨", "완료", "하였습니다", "했습니다", "했어요", "했음", "했다", "했고", "함",
  "되었습니다", "됐습니다", "됐음", "됨", "마쳤습니다", "마쳤음", "끝냈습니다", "끝냈음", "마무리했습니다", "마무리했음", "마무리함", "마무리"];
const DROP_END = ["나왔습니다", "나왔음", "나옴", "입니다", "이에요", "예요", "습니다", "합니다", "해요", "임"];
const cutEnd = (s: string, ends: string[]) => { for (const e of ends) if (s.endsWith(e) && s.length > e.length) return s.slice(0, -e.length); return null; };
const unParticle = (s: string) => s.replace(/\s+$/, "").replace(/(?<=[가-힣A-Za-z0-9)\]])\s?(을|를|은|는)$/, "").trim();
/** 날짜 말투 맞추기: '12월 8일' → '12/8', '12월8일(월)' → '12/8' */
function dates(s: string): string {
  return s.replace(/(\d{1,2})\s*월\s*(\d{1,2})\s*일(\s*\([월화수목금토일]\))?/g, "$1/$2")
    .replace(/(\d{1,2})\/(\d{1,2})\s*\([월화수목금토일]\)/g, "$1/$2");
}
/** 한 줄 정리: 군말 빼고, '~했습니다' → '_완료', '~할 예정' → ' 예정', '누구랑 같이' → '_with 누구' */
export function tidyLine(raw: string): string {
  let s = dates(raw.replace(/\s+/g, " ").trim()).replace(/^\s*(?:[-–·•ㄴ▷▸*]+|\d{1,2}[.)](?!\d))\s*/, "");
  for (let i = 0; i < 3; i++) s = s.replace(FILLER, "");
  let withWho = "";
  s = s.replace(/\s*([가-힣]{2,4}(?:\s?(?:사원|주임|대리|과장|차장|부장|위원|이사))?)\s*(?:님)?(?:이랑|랑|하고|와|과)\s*(?:같이|함께)\s*/, (_, who: string) => { withWho = who.replace(/\s?(사원|주임|대리|과장|차장|부장|위원|이사)$/, ""); return " "; });
  s = s.replace(/\s*(?:같이|함께)\s+([가-힣]{2,4})(?:님)?(?:이랑|랑|하고|와|과)?\s*/, (_, who: string) => { withWho = who; return " "; });
  // 문장 가운데 '~완료했고' → '_완료,'
  s = s.replace(/\s*완료(?:했고|하였고|하고|했으며|됐고)\s+/g, "_완료, ").replace(/(했고|하였고|했으며)\s+/g, "하고 ");
  s = s.replace(/[.!。\s]+$/, "");
  let tail = "";
  const f = cutEnd(s, FUT_END);
  if (f !== null) { s = unParticle(f).replace(/\s?(하|해|할)$/, ""); tail = " 예정"; }
  else {
    const d = cutEnd(s, DONE_END);
    if (d !== null) { s = unParticle(d); tail = "_완료"; }
    else { const x = cutEnd(s, DROP_END); if (x !== null) s = unParticle(x); }
  }
  if (tail === "_완료" && /_완료$/.test(s)) tail = "";
  if (tail === "_완료" && /\s진행$/.test(s)) { s = s.replace(/\s진행$/, ""); tail = "_진행"; }
  return `${s}${tail}${withWho ? `_with ${withWho}` : ""}`.replace(/\s{2,}/g, " ").trim();
}
/** 여러 줄·여러 문장 → 정리된 줄들 (빈 줄·같은 줄 빼고) */
export function tidyLines(raw: string): string[] {
  const parts = raw.split(/\n|(?<=[다요음함])\.\s+|(?<=\.)\s+(?=[가-힣A-Z0-9])|;\s*/).map(tidyLine).filter((x) => x.length > 1);
  return parts.filter((x, i) => parts.indexOf(x) === i);
}
/** 막 쓴 글 → 카드 초안: 첫 줄은 제목(짧게), 나머지는 한 일/할 일 줄. 구분·상태·기한도 짐작 */
export function draftFromText(raw: string, secs: string[], year: number): { title: string; lines: string[]; sec: string; status: WStatus; due: string; future: boolean } {
  const lines = tidyLines(raw);
  let title = lines[0] ?? "";
  let rest = lines.slice(1);
  // 첫 줄이 길면 앞부분만 제목, 나머지를 줄로
  if (title.length > 34 && !rest.length) {
    const cut = title.search(/[,:]\s|\s[-–]\s/);
    if (cut > 6) { rest = [title.slice(cut + 1).replace(/^[\s:–-]+/, "")]; title = title.slice(0, cut); }
  }
  title = title.replace(/_(완료|진행)$/, "").replace(/ 예정$/, "");
  const all = raw + " " + lines.join(" ");
  const future = / 예정$/.test(lines.join("\n")) && !/_완료/.test(lines.join("\n"));
  const status: WStatus = /보류|취소|중단|연기/.test(all) ? "보류/취소" : lines.length && lines.every((l) => /_완료$|완료$/.test(l)) ? "완료" : "진행중";
  // 한 줄만 쓰면 제목만 (완료면 보고서에서 '_완료'가 붙는다)
  return { title, lines: rest, sec: guessSec(all, secs), status, due: findDue(all, year), future };
}
/** 글에 든 첫 날짜 → YYYY-MM-DD ('12/10', '12월 10일', '~28.11.30') */
export function findDue(s: string, year: number): string {
  const full = s.match(/(20\d{2})[.\-/]\s?(\d{1,2})[.\-/]\s?(\d{1,2})/);
  if (full) return `${full[1]}-${full[2].padStart(2, "0")}-${full[3].padStart(2, "0")}`;
  const m = dates(s).match(/(?<![\d.])(\d{1,2})\/(\d{1,2})(?!\d)/);
  if (!m || +m[1] > 12 || +m[2] > 31) return "";
  return `${year}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}
/** 글 → 구분 짐작 (위에서부터 먼저 걸리는 것: 지원사업 'CCTV 지원사업'은 전산보다, 입찰 '적격심사'는 인증보다 먼저) */
const SEC_WORDS: [RegExp, string][] = [
  [/지원사업|지원금|장려금|바우처|정부\s?과제|국책|발전\s?(?:사|㈜)|스마트공장|수혜|공모|ChangE|R&D|컨설팅|혁신\s?파트너십|상생/, "정부지원사업"],
  [/입찰|투찰|개찰|적격|낙찰|공고|영업(?!소)|견적서|수주|계약보증|선금|하자보증|준공(?!식)|납품|출하(?!\s?(?:성적서|검사))|거래처|고객사/, "영업·입찰"],
  [/자금|계산서|입금|출금|지급|매입|매출|미수|미지급|세금|부가세|원천|외화|은행|대출|결산|회계|예산|정산|RCMS|자금사용|법인카드|경비/, "회계·자금"],
  [/인사|급여|채용|면접|모집|입사|퇴사|퇴직|연차|훈련|일학습|4대|고용보험|국민연금|건강보험|노무|근태|근로계약|계약학과|산업기능요원|외국인|법정의무교육|건설기술인|기술자|기술인력|인력|평가|임금/, "인사·노무"],
  [/구매|발주|자재|외주|단가|입고|재고|원자재|부품|협력업체|공급/, "구매·자재"],
  [/품질|인증|ISO|KC|AEO|상표|심사|성적서|수입검사|출하검사|불량|시험|교정|특허|벤처|이노비즈|메인비즈/, "품질·인증"],
  [/안전|보건|환경|소방|위험성\s?평가|MSDS|폐기물|산재|보호구|작업환경|중대재해|특수검진|대기|배출/, "안전·환경"],
  [/전산|네트워크|서버|PC|컴퓨터|프린터|ERP|그룹웨어|보안|개인정보|CCTV|백업|홈페이지|메일|인터넷|와이파이|백신/, "전산·보안"],
  [/총무|비품|차량|사무실|공장|이전|시설|화재보험|보험|경조|명함|명판|현판|표찰|사무용품|행사|송년회|워크숍|회식|준공식|뷔페|부페|케이크|감사패|경품|현수막|노래방|강당|정문|청소|수리|임대|건물|기숙사|식당|우편|등기|공문|직인|책상|파티션/, "총무·시설"],
];
export function guessSec(s: string, secs: string[]): string {
  for (const [re, sec] of SEC_WORDS) if (re.test(s) && secs.includes(sec)) return sec;
  return secs.includes("기타") ? "기타" : secs[secs.length - 1] ?? "기타";
}

// ---------------------------------------------------------------- 행정절차 단계 → 진행률
export interface ProcStep { label: string; pct: number; words: RegExp }
const st = (label: string, pct: number, words: RegExp): ProcStep => ({ label, pct, words });
export const PROCS: Record<string, ProcStep[]> = {
  "인사·노무": [st("공지·안내", 15, /공지|안내|모집|공고/), st("접수·수합", 40, /접수|수합|면접|서류/), st("처리·신고", 70, /처리|신고|가입|등록|정리|신청/), st("지급·보고", 90, /지급|보고/), st("완료", 100, /완료/)],
  "총무·시설": [st("요청·검토", 15, /요청|검토|문의/), st("견적·발주", 40, /견적|발주|계약/), st("진행·설치", 70, /진행|설치|이전|수리|가입/), st("완료·정리", 100, /완료|정리/)],
  "회계·자금": [st("자료 확인", 20, /확인|수집/), st("작성·입력", 50, /작성|입력|발행/), st("검토·결재", 75, /검토|결재|보고/), st("마감·지급", 100, /마감|지급|입금|완료/)],
  "구매·자재": [st("요청 접수", 10, /요청|접수/), st("견적·비교", 30, /견적|비교|단가/), st("발주", 55, /발주|계약/), st("입고·검수", 80, /입고|검수|납품/), st("대금 지급", 100, /지급|정산|완료/)],
  "영업·입찰": [st("공고 확인·검토", 10, /공고|검토/), st("서류 준비", 30, /서류|준비|자격/), st("투찰", 50, /투찰/), st("개찰", 65, /개찰|순위/),
    st("적격심사·서류 제출", 80, /적격|심사|제출/), st("계약·보증", 95, /계약|보증|선금/), st("완료", 100, /준공|완료/)],
  "품질·인증": [st("준비·문서", 15, /준비|문서|매뉴얼/), st("내부 점검", 35, /내부|점검|교육/), st("신청·심사", 60, /신청|심사|등록/), st("시정조치", 80, /시정|보완|조치/), st("인증·완료", 100, /인증서|취득|갱신|완료/)],
  "안전·환경": [st("계획", 15, /계획/), st("점검·교육", 45, /점검|교육|평가|측정|검진/), st("개선 조치", 75, /개선|조치|보완/), st("기록·보고", 100, /기록|보고|완료/)],
  정부지원사업: [st("공고 확인", 0, /공고/), st("신청 준비", 17, /신청서|계획서|준비/), st("신청·평가", 33, /신청|평가|발표/), st("선정·협약", 50, /선정|협약/),
    st("사업 수행", 67, /수행|교육|구축|대응|자료/), st("결과보고·정산", 83, /결과보고|최종보고|정산|성과/), st("완료", 100, /완료|입금/)],
  "전산·보안": [st("요청 접수", 15, /요청|접수|문의/), st("검토·구매", 40, /검토|구매|견적/), st("설치·설정", 75, /설치|설정|구축|연결|이전/), st("점검·완료", 100, /점검|완료/)],
  기타: [st("시작", 10, /시작|요청/), st("진행", 50, /진행/), st("마무리", 90, /마무리|정리/), st("완료", 100, /완료/)],
};
export const procOf = (sec: string) => PROCS[sec] ?? PROCS.기타;
/** 카드 글에서 지금 단계 짐작 (가장 뒤에 걸린 단계) */
export function guessStep(sec: string, text: string): ProcStep | null {
  let hit: ProcStep | null = null;
  const t = text.replace(/_(완료|진행)/g, " "); // 줄 끝 '_완료'는 그 일 하나가 끝난 것이지 절차 전체가 끝난 게 아님
  for (const s of procOf(sec)) if (s.words.test(t)) hit = s;
  return hit;
}

/** 기한·진행률 후보 (사이트 여기저기서 모은 행정절차·일정): 화면에서 검색해 고른다 */
export interface ProcHit { title: string; from: string; due: string; pct: number | null; step: string; href: string }

// ---------------------------------------------------------------- 예전 표(rows) ↔ 카드
const splitLines = (s: string) => s.split(/\n+/).map((x) => x.replace(/^[-–·•ㄴ\s]+/, "").trim()).filter(Boolean);
export function cardsFromRows(rows: WRow[], secs: string[]): WCard[] {
  return rows.map((r) => ({
    ...blankCard(r.id, secs.includes(r.cat) ? r.cat : guessSec(`${r.cat} ${r.task}`, secs)), title: r.task,
    status: r.pct >= 100 ? "완료" : "진행중", done: splitLines(r.done), next: splitLines(r.next), plan: splitLines(r.prev), pct: r.pct, memo: r.note,
  }));
}
/** 다른 화면(월별 캘린더·팀 모아보기·엑셀)이 쓰는 표 모양으로도 같이 저장 */
export const rowsFromCards = (cards: WCard[]): WRow[] => cards.filter((c) => c.title.trim()).map((c) => ({
  id: c.id, cat: c.sec, task: c.title, prev: c.plan.join("\n"), done: c.done.join("\n") || (c.day && c.status === "완료" ? `${+c.day.slice(5, 7)}/${+c.day.slice(8, 10)} 완료` : ""), pct: c.status === "완료" ? 100 : c.pct,
  next: c.next.join("\n"), note: [c.status !== "진행중" ? c.status : "", c.due ? `기한 ${+c.due.slice(5, 7)}/${+c.due.slice(8, 10)}` : "", c.memo].filter(Boolean).join(" · "),
}));
/** 그 주 카드: 저장한 카드 → 예전 표 → 지난주에서 이어받기 (진행중만, 지난주 '다음 주 할 일'을 이번 주 할 일로) */
/** 구분 목록에 없는 구분(예: 예전 구분)으로 저장된 카드는 글을 보고 다시 짐작 */
export const fitSecs = (cards: WCard[], secs: string[]): WCard[] =>
  cards.map((c) => (secs.includes(c.sec) ? c : { ...c, sec: guessSec(`${c.title} ${[...c.done, ...c.next, ...c.plan].join(" ")}`, secs) }));
export function cardsOfWeek(log: WeekLog | null, last: WeekLog | null, secs: string[], newId: () => string): { cards: WCard[]; carried: number } {
  const r = cardsOfWeek0(log, last, secs, newId);
  return { ...r, cards: fitSecs(r.cards, secs) };
}
function cardsOfWeek0(log: WeekLog | null, last: WeekLog | null, secs: string[], newId: () => string): { cards: WCard[]; carried: number } {
  if (log) return { cards: log.cards?.length ? log.cards : cardsFromRows(log.rows, secs), carried: 0 };
  if (!last) return { cards: [], carried: 0 };
  const prev = last.cards?.length ? last.cards : cardsFromRows(last.rows, secs);
  const cards = prev.filter((c) => c.status === "진행중").map((c) => ({ ...c, id: newId(), day: "", done: [], plan: c.next.length ? c.next : c.plan.filter((p) => !c.done.includes(p)), next: [] }));
  return { cards, carried: cards.length };
}

// ---------------------------------------------------------------- '주간업무보고' 양식 칸
export interface RepItem { title: string; lines: string[] }
export interface RepSec { sec: string; items: RepItem[] }
/** 전주 주요 업무(이번 주 한 일)·금주 주요 업무(다음 주 할 일)를 구분별로 */
export function reportCols(cards: WCard[], secs: string[]): { last: RepSec[]; next: RepSec[] } {
  const order = [...secs, ...cards.map((c) => c.sec).filter((s) => !secs.includes(s))];
  const uniq = order.filter((s, i) => order.indexOf(s) === i);
  const ok = cards.filter((c) => c.title.trim());
  const last = uniq.map((sec) => ({ sec, items: ok.filter((c) => c.sec === sec && (c.done.length || c.status === "완료")).map((c) => ({
    title: c.status === "완료" && !c.done.length && !/완료/.test(c.title) ? `${c.title}_완료` : c.title, lines: c.done,
  })) }));
  const next = uniq.map((sec) => ({ sec, items: ok.filter((c) => c.sec === sec && c.status === "진행중" && (c.next.length || !c.done.length)).map((c) => ({
    title: c.title, lines: c.next.length ? c.next : c.plan,
  })) }));
  return { last, next };
}
export const ymdDot = (d: string) => d.replaceAll("-", ".");
export const weekSpan = (monday: string) => `${ymdDot(monday)}~${ymdDot(addDays(monday, 4))}`;
