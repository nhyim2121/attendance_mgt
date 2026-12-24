/** 04 산업안전보건 (2026-12-24 대시보드·업무 구분 적용): 업무 구분 10개, 법정 할 일 목록, 기간·기한 계산, 연간 일정판 칸 계산.
 *  브라우저와 서버가 같이 쓴다 (DB 읽기는 store.ts). 법 조항·주기는 2026-12 기준이며, 법령 개정은 store.ts의 법령 확인이 알려 준다. */
import { addDays, daysBetween, weekday } from "../time";

// ---------------------------------------------------------------- 업무 구분
export interface Group { no: string; name: string; href: string }
/** 4-1~4-10 (duties.ts EHS와 같은 이름·순서). href = 그 묶음 화면 (화면 없으면 /soon/ehs-N) */
export const GROUPS: Group[] = [
  ["4-1", "관리체계", "/ehs/system"], ["4-2", "안전보건교육", "/soon/ehs-2"], ["4-3", "위험성평가", "/soon/ehs-3"], ["4-4", "근골격계", "/soon/ehs-4"],
  ["4-5", "건강관리", "/soon/ehs-5"], ["4-6", "작업환경·MSDS", "/soon/ehs-6"], ["4-7", "점검·검사", "/soon/ehs-7"], ["4-8", "사고·재해", "/soon/ehs-8"],
  ["4-9", "보건관리 위탁", "/soon/ehs-9"], ["4-10", "보호구", "/soon/ehs-10"],
].map(([no, name, href]) => ({ no, name, href }));
export const groupName = (no: string) => GROUPS.find((g) => g.no === no)?.name ?? no;

// ---------------------------------------------------------------- 법령
export interface Law { key: string; name: string; target: "law" | "admrul" }
/** 할 일의 근거 법령 (법령 개정 확인 대상). target = 국가법령정보센터 검색 종류 (법령 / 행정규칙) */
export const LAWS: Law[] = [
  { key: "osh", name: "산업안전보건법", target: "law" },
  { key: "oshRule", name: "산업안전보건법 시행규칙", target: "law" },
  { key: "oshStd", name: "산업안전보건기준에 관한 규칙", target: "law" },
  { key: "sapa", name: "중대재해 처벌 등에 관한 법률 시행령", target: "law" },
  { key: "fire", name: "소방시설 설치 및 관리에 관한 법률", target: "law" },
  { key: "risk", name: "사업장 위험성평가에 관한 지침", target: "admrul" },
];
export const lawOf = (k?: string) => LAWS.find((l) => l.key === k);
/** 국가법령정보센터 본문 주소 (법령명으로 바로 열림) */
export const lawUrl = (l: Law) => `https://www.law.go.kr/${l.target === "law" ? "법령" : "행정규칙"}/${encodeURIComponent(l.name.replace(/\s+/g, ""))}`;

// ---------------------------------------------------------------- 할 일 (받은편지함)
export type Cycle = "매일" | "매주" | "매월" | "분기" | "반기" | "매년";
export const CYCLES: Cycle[] = ["매일", "매주", "매월", "분기", "반기", "매년"];
export interface Rule {
  id: string;
  group: string; // 4-1 ~ 4-10
  cycle: Cycle;
  task: string;
  how?: string; // 기준·방법 한 줄
  law?: string; // LAWS key (없으면 사내 기준)
  article?: string; // 조항
  due?: string; // 매년: 'MM-DD' 마감 (없으면 12-31)
  penalty?: string; // 위반 시
  custom?: boolean; // 직접 추가한 할 일
}
/** 예시 업무 목록 (2026-12-24): 상시근로자 30명 제조업 기준. 법정 주기는 반기·매년, 매일·매주·매월은 그 의무를 지키기 위한 사내 점검 */
export const RULES: Rule[] = [
  // 매일
  { id: "d-check1", group: "4-7", cycle: "매일", task: "작업 전 안전 점검 · 1공장", how: "관리감독자가 작업 시작 전 점검사항 확인", law: "oshStd", article: "제35조 · 별표3" },
  { id: "d-check2", group: "4-7", cycle: "매일", task: "작업 전 안전 점검 · 2공장", how: "관리감독자가 작업 시작 전 점검사항 확인", law: "oshStd", article: "제35조 · 별표3" },
  { id: "d-ppe", group: "4-10", cycle: "매일", task: "보호구 착용 확인", how: "안전화·보안경·장갑 등 작업별 보호구", law: "oshStd", article: "제32조" },
  { id: "d-near", group: "4-8", cycle: "매일", task: "아차사고·이상 상황 확인", how: "있으면 사고·재해에 기록하고 위험성평가에 반영" },
  // 매주
  { id: "w-equip", group: "4-7", cycle: "매주", task: "지게차·크레인·압력용기 상태 점검", how: "누유·경보장치·과부하방지장치 등" },
  { id: "w-risk", group: "4-3", cycle: "매주", task: "위험성평가 개선 조치 진행 확인", how: "기한 지난 개선 조치 챙기기", law: "risk" },
  { id: "w-msds", group: "4-6", cycle: "매주", task: "MSDS 게시·경고표시 상태 확인", how: "취급 장소에 게시, 용기에 경고표시", law: "osh", article: "제114조 · 제115조" },
  // 매월
  { id: "m-health", group: "4-9", cycle: "매월", task: "보건관리 위탁 방문·보고서 받기", how: "지적사항은 다음 방문 전까지 조치", law: "osh", article: "제18조" },
  { id: "m-edu", group: "4-2", cycle: "매월", task: "근로자 정기교육 나눠 실시·기록", how: "반기 시간(사무직 6·그 밖 12시간)을 달마다 나눠 채우기", law: "oshRule", article: "제26조 · 별표4" },
  { id: "m-fire", group: "4-7", cycle: "매월", task: "소화기·비상구·대피로 점검", how: "압력 게이지, 비상구 앞 적치물" },
  { id: "m-stat", group: "4-8", cycle: "매월", task: "무재해·아차사고 집계", how: "대시보드 무재해 일수 확인" },
  // 분기
  { id: "q-meet", group: "4-1", cycle: "분기", task: "안전보건 회의 (경영책임자 보고)", how: "남은 일·개선 조치·예산 집행 보고" },
  // 반기
  { id: "h-sapa", group: "4-1", cycle: "반기", task: "중대재해처벌법 안전보건관리체계 이행 점검", how: "유해·위험요인 개선, 종사자 의견 청취, 비상 대응 매뉴얼, 도급 기준 점검 → 경영책임자 보고 (업무 구분 › 보고)", law: "sapa", article: "제4조", penalty: "중대재해가 나면 경영책임자 처벌 근거가 됩니다" },
  { id: "h-edu", group: "4-2", cycle: "반기", task: "근로자 정기교육 시간 채우기", how: "사무직 반기 6시간, 그 밖 반기 12시간", law: "oshRule", article: "제26조 · 별표4", penalty: "과태료 대상 (산안법 제175조)" },
  { id: "h-env", group: "4-6", cycle: "반기", task: "작업환경측정 (대상 유해인자가 있을 때)", how: "6개월에 1회 이상, 결과 30일 안 보고", law: "oshRule", article: "제190조", penalty: "과태료 대상 (산안법 제175조)" },
  // 매년
  { id: "y-policy", group: "4-1", cycle: "매년", due: "01-31", task: "안전보건 경영방침·목표·예산 정하기", how: "경영책임자 이름으로 게시", law: "sapa", article: "제4조 제1호·제4호" },
  { id: "y-sup", group: "4-2", cycle: "매년", task: "관리감독자 정기교육 16시간", how: "연간 16시간 이상", law: "oshRule", article: "제26조 · 별표4", penalty: "과태료 대상 (산안법 제175조)" },
  { id: "y-risk", group: "4-3", cycle: "매년", task: "정기 위험성평가", how: "근로자 참여, 결과 공유·기록 3년 보존", law: "risk" },
  { id: "y-gen", group: "4-5", cycle: "매년", task: "일반건강진단 수검 확인", how: "사무직 2년에 1회, 그 밖 1년에 1회", law: "oshRule", article: "제197조", penalty: "과태료 대상 (산안법 제175조)" },
  { id: "y-spe", group: "4-5", cycle: "매년", task: "특수건강진단 (대상 유해인자 노출자)", how: "유해인자별 주기", law: "osh", article: "제130조", penalty: "과태료 대상 (산안법 제175조)" },
  { id: "y-fire", group: "4-7", cycle: "매년", task: "소방시설 자체점검 (작동·종합)", how: "점검 결과 보고서 보관", law: "fire", article: "제22조" },
  { id: "y-contract", group: "4-9", cycle: "매년", due: "09-30", task: "보건관리 위탁 계약 기간·갱신 확인" },
];
/** 기간마다 임박으로 보는 남은 날 */
const SOON_DAYS: Record<Cycle, number> = { 매일: 0, 매주: 1, 매월: 5, 분기: 14, 반기: 14, 매년: 30 };

export interface Period { key: string; label: string; start: string; due: string }
const pad = (n: number) => String(n).padStart(2, "0");
const md = (d: string) => `${+d.slice(5, 7)}.${+d.slice(8, 10)}`;
const lastOf = (y: number, m: number) => { const d = new Date(Date.UTC(y, m, 0)); return `${y}-${pad(m)}-${pad(d.getUTCDate())}`; };
/** 매일 할 일은 평일만 (주말이면 그 주 금요일 기준으로 보지 않고 그날 그대로 둔다) */
const prevWorkday = (d: string) => { let x = addDays(d, -1); while (weekday(x) >= 5) x = addDays(x, -1); /* weekday: 월 0 ~ 일 6 */ return x; };

/** day가 속한 기간 */
export function periodOf(cycle: Cycle, day: string, due?: string): Period {
  const y = +day.slice(0, 4), m = +day.slice(5, 7);
  switch (cycle) {
    case "매일": return { key: `D:${day}`, label: `${md(day)} 오늘`, start: day, due: day };
    case "매주": {
      const mon = addDays(day, -weekday(day));
      return { key: `W:${mon}`, label: `이번 주 (~${md(addDays(mon, 4))})`, start: mon, due: addDays(mon, 4) };
    }
    case "매월": return { key: `M:${y}-${pad(m)}`, label: `${m}월`, start: `${y}-${pad(m)}-01`, due: lastOf(y, m) };
    case "분기": { const q = Math.ceil(m / 3); return { key: `Q:${y}-${q}`, label: `${q}분기 (~${md(lastOf(y, q * 3))})`, start: `${y}-${pad(q * 3 - 2)}-01`, due: lastOf(y, q * 3) }; }
    case "반기": { const h = m <= 6 ? 1 : 2; return { key: `H:${y}-${h}`, label: `${h === 1 ? "상" : "하"}반기 (~${h === 1 ? "6.30" : "12.31"})`, start: `${y}-${h === 1 ? "01" : "07"}-01`, due: `${y}-${h === 1 ? "06-30" : "12-31"}` }; }
    case "매년": { const d = `${y}-${due ?? "12-31"}`; return { key: `Y:${y}`, label: `${y}년 (~${md(d)})`, start: `${y}-01-01`, due: d }; }
  }
}
/** 바로 앞 기간 */
export function prevPeriod(cycle: Cycle, cur: Period, due?: string): Period {
  return periodOf(cycle, cycle === "매일" ? prevWorkday(cur.start) : addDays(cur.start, -1), due);
}

export interface Done { by: string; at: string; note?: string }
export type DoneMap = Record<string, Done>; // `${ruleId}|${periodKey}`
export const doneKey = (id: string, p: Period) => `${id}|${p.key}`;

export interface LawState { date: string; seen: string } // 시행일 (지금 / 확인한 것)
export interface Todo {
  rule: Rule; period: Period; done: Done | null; left: number;
  missed: Period | null; // 지난 기간에 안 한 것 (쓰기 시작한 날 뒤 기간만)
  soon: boolean; lawChanged: boolean;
}
/** 오늘 받은편지함. since = 쓰기 시작한 날 (그 전 기간은 '지난 기간 안 함'으로 세지 않음) */
export function buildTodos(rules: Rule[], done: DoneMap, today: string, since: string, laws: Record<string, LawState> = {}): Todo[] {
  return rules.map((rule) => {
    const period = periodOf(rule.cycle, today, rule.due);
    const prev = prevPeriod(rule.cycle, period, rule.due);
    const d = done[doneKey(rule.id, period)] ?? null;
    const left = daysBetween(today, period.due);
    const missed = prev.due >= since && !done[doneKey(rule.id, prev)] ? prev : null;
    const ls = rule.law ? laws[rule.law] : undefined;
    return { rule, period, done: d, left, missed, soon: !d && left <= SOON_DAYS[rule.cycle], lawChanged: !!ls && !!ls.seen && ls.date !== ls.seen };
  });
}

// ---------------------------------------------------------------- 연간 일정판
export interface PlanRow { id: string; group: string; title: string; sub: string; ex?: boolean }
export interface PlanEvent { id: string; row: string; date: string; title: string; done: boolean; note: string }
export interface Plan { rows: PlanRow[]; events: PlanEvent[] }
export type Mark = { kind: "d" | "p" | "s" | "x"; n: number } | null; // 완료 · 예정 · 이번 달 남음 · 놓침

/** 한 칸(업무 × 달) 표시: 모두 완료 ✓, 날짜 지났는데 안 한 것 ✕, 이번 달 남은 것 ! (여러 개면 개수), 앞으로 ○ */
export function cellMark(evs: PlanEvent[], month: string, today: string): Mark {
  if (!evs.length) return null;
  const open = evs.filter((e) => !e.done);
  if (!open.length) return { kind: "d", n: evs.length };
  if (open.some((e) => e.date < today)) return { kind: "x", n: open.filter((e) => e.date < today).length };
  if (month === today.slice(0, 7)) return { kind: "s", n: open.length };
  return { kind: "p", n: open.length };
}
export const newId = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** 예시 일정 (시안 A 그대로, 2026). 처음 열면 이것으로 시작하고, 고치면 저장된다 */
export function examplePlan(): Plan {
  const rows: [string, string, string, string][] = [
    ["ex1", "4-2", "근로자 정기교육", "반기 6·12시간"], ["ex2", "4-2", "관리감독자 교육", "연 16시간"], ["ex3", "4-2", "채용 시 교육", "입사자마다 8시간"],
    ["ex4", "4-3", "위험성평가", "정기 매년"], ["ex5", "4-4", "근골격계 유해요인조사", "3년마다 · 다음 2029"],
    ["ex6", "4-5", "일반·특수 건강진단", "연 1회 (사무직 2년)"], ["ex7", "4-9", "보건관리 위탁 방문", "매월"],
    ["ex8", "4-7", "소방 작동·종합점검", "연 1회 이상"], ["ex9", "4-7", "안전검사 (크레인 2대)", "2년마다"], ["ex10", "4-1", "중처법 이행 점검", "반기 1회"],
  ];
  const ev: [string, string, string, boolean][] = [
    ["ex1", "2026-03-20", "1차 (2시간)", true], ["ex1", "2026-05-15", "2차 (2시간)", true], ["ex1", "2026-06-19", "3차 (2시간)", true],
    ["ex1", "2026-09-18", "1차 (2시간)", true], ["ex1", "2026-11-20", "3차 (2시간)", true], ["ex1", "2026-12-26", "4차 (2시간) · 미이수 4명", false],
    ["ex2", "2026-05-20", "외부 위탁 8시간", true], ["ex2", "2026-12-19", "남은 8시간 (생산팀 반장 2명)", false],
    ["ex3", "2026-02-02", "신규 입사 1명", true], ["ex3", "2026-06-01", "신규 입사 1명", true], ["ex3", "2026-09-01", "신규 입사 1명", true],
    ["ex4", "2026-09-25", "유해·위험요인 찾기 (근로자 참여)", true], ["ex4", "2026-10-15", "정기평가 완료 · 개선 8건", true],
    ["ex4", "2026-12-29", "개선 조치: 프레스 방호덮개", false], ["ex4", "2026-12-30", "개선 조치: 지게차 통로 표시", false], ["ex4", "2026-12-31", "개선 조치: 연마기 국소배기", false],
    ["ex5", "2026-08-31", "증상조사 시작", true], ["ex5", "2026-09-04", "증상조사 완료 (19명)", true],
    ["ex6", "2026-10-14", "일반·특수 단체 수검", true], ["ex6", "2026-11-12", "추가 수검", true],
    ["ex6", "2026-12-28", "미수검자 1", false], ["ex6", "2026-12-29", "미수검자 2", false], ["ex6", "2026-12-30", "미수검자 3", false],
    ...Array.from({ length: 10 }, (_, i) => ["ex7", `2026-${pad(i + 1)}-10`, `${i + 1}월 방문 보고서`, true] as [string, string, string, boolean]),
    ["ex7", "2026-11-28", "11월 방문 보고서 (아직 못 받음)", false], ["ex7", "2026-12-30", "12월 방문", false],
    ["ex8", "2026-04-10", "작동점검", true], ["ex8", "2026-10-08", "종합점검", true],
    ["ex9", "2026-06-12", "안전검사 합격 (다음 2028.6)", true],
    ["ex10", "2026-06-26", "상반기 점검·대표 보고", true], ["ex10", "2026-12-31", "하반기 점검·대표 보고", false],
  ];
  return {
    rows: rows.map(([id, group, title, sub]) => ({ id, group, title, sub, ex: true })),
    events: ev.map(([row, date, title, done], i) => ({ id: `${row}-${i}`, row, date, title, done, note: "" })),
  };
}

/** 저장할 일정 검사 (서버) */
export function cleanPlan(p: unknown): Plan {
  const o = (p ?? {}) as Partial<Plan>;
  const str = (v: unknown, n = 200) => String(v ?? "").trim().slice(0, n);
  const rows = (Array.isArray(o.rows) ? o.rows : []).slice(0, 300).map((r) => ({
    id: str(r.id, 40), group: GROUPS.some((g) => g.no === r.group) ? r.group : "4-1", title: str(r.title, 80) || "새 업무", sub: str(r.sub, 80), ...(r.ex ? { ex: true } : {}),
  })).filter((r) => r.id);
  const ids = new Set(rows.map((r) => r.id));
  const events = (Array.isArray(o.events) ? o.events : []).slice(0, 5000).map((e) => ({
    id: str(e.id, 40), row: str(e.row, 40), date: /^\d{4}-\d{2}-\d{2}$/.test(String(e.date)) ? String(e.date) : "", title: str(e.title, 120), done: !!e.done, note: str(e.note, 500),
  })).filter((e) => e.id && e.date && ids.has(e.row));
  return { rows, events };
}

// ---------------------------------------------------------------- 경영책임자 이행 보고 (중처법 시행령 제4조)
export type RepState = "이행" | "진행 중" | "미이행" | "해당 없음";
export interface Report { summary: string; items: { text: string; state: RepState }[]; next: string; writer: string; savedAt?: string; savedBy?: string }
/** 시행령 제4조 9개 의무 (요약) */
export const DUTIES9 = [
  "안전·보건에 관한 목표와 경영방침",
  "안전·보건 업무를 총괄·관리하는 전담 조직",
  "유해·위험요인 확인·개선 절차 마련, 반기 1회 이상 점검",
  "재해 예방에 필요한 예산 편성·집행",
  "안전보건관리책임자 등의 권한·예산, 반기 1회 이상 평가·관리",
  "안전관리자·보건관리자 등 전문인력 배치 (위탁 포함)",
  "종사자 의견 청취 절차, 반기 1회 이상 점검",
  "중대산업재해 대비 매뉴얼, 반기 1회 이상 점검",
  "도급·용역·위탁 시 안전보건 기준·절차, 반기 1회 이상 점검",
];
/** 예시 보고 (시안 H 그대로) */
export function exampleReport(): Report {
  const t: [string, RepState][] = [
    ["2026 경영방침 게시 (1월), 무재해 500일 목표", "이행"],
    ["500명 미만 사업장이라 해당 없음", "해당 없음"],
    ["10월 정기 위험성평가 24건 · 개선 8건 중 5건 완료", "진행 중"],
    ["2026 예산 1,200만 원 중 1,040만 원 집행 (87%)", "이행"],
    ["관리감독자 3명 반기 평가 완료 · 교육 8시간 부족", "이행"],
    ["안전보건관리담당자 선임 · 보건관리 위탁 (월 1회 방문)", "이행"],
    ["정기교육 때 의견 받기 2회 · 건의 6건 중 5건 반영", "이행"],
    ["비상연락망·대피 훈련 (11월) · 매뉴얼 개정", "이행"],
    ["협력업체 2곳 안전 평가표 받음", "이행"],
  ];
  return {
    summary: "9개 의무 중 7개 이행, 1개 진행 중(유해·위험요인 개선 3건 남음), 1개 해당 없음(전담 조직은 500명 이상). 관리감독자 교육 8시간이 모자라 12월 안에 받아야 합니다.",
    items: t.map(([text, state]) => ({ text, state })),
    next: "관리감독자 교육 8시간 (12.31까지)\n위험성평가 개선 조치 3건 (1.15까지)\n2027 안전보건 예산 확정 (1월)",
    writer: "관리팀",
  };
}
export const halfOf = (day: string) => `${day.slice(0, 4)}-${+day.slice(5, 7) <= 6 ? 1 : 2}`;
export const halfLabel = (h: string) => `${h.slice(0, 4)}년 ${h.endsWith("1") ? "상" : "하"}반기`;
