/** 업무 체크리스트 (2026-12-13, '직장인 상황별 체크리스트' 종이 양식을 참고해 사이트에서 쓰게 만듦)
 *  출근 체크 → 지시 체크 → 요청 체크 → 퇴근 체크 → 다음 날 출근 체크. 사람마다 따로 (settings 'checks:<사용자 id>').
 *  - 출근: 어제에서 넘어온 일(미룬 횟수) · 오늘 딱 3개(시작 전·하는 중·끝) · 5분컷 할 일 · 오늘 일정·회의(준비물)
 *  - 지시: 지시한 분·받은 시각·받은 경로·무엇을 + 자리 뜨기 전 확인 6가지 + 되물어볼 것 → '요청 체크로 옮기기'
 *  - 요청: 이름·부서·무엇을·언제까지·보냄·끝 (날짜와 상관없이 끝날 때까지 남는다)
 *  - 퇴근: 끄기 전 4가지 · 답 기다리는 중(요청 체크에서 '보냄'만 하고 안 끝난 것 자동) · 내일 제일 먼저 · 부재 메모
 *  자동 연결: 오늘 출근 체크를 처음 열면 전날(앞 근무일) 퇴근 체크 '내일 제일 먼저' + 못 끝낸 '오늘 딱 3개' + 아직 남은 '넘어온 일'(미룸 +1)을 채운다. */
import { addDays, type DateStr, weekday } from "../time";

export type Stage = 0 | 1 | 2; // 시작 전 · 하는 중 · 끝
export interface Carried { text: string; delay: number; done?: boolean }
export interface StartDay { carried: Carried[]; top3: { text: string; st: Stage }[]; quick: { text: string; done: boolean }[]; sched: { time: string; text: string; prep: string }[]; seeded?: boolean }
export const ORDER_Q = [
  ["when", "언제까지?", "월 / 일 / 시간"], ["format", "어떤 형식으로?", "한글·PPT·엑셀·메일"],
  ["amount", "분량은?", "장 / 쪽 / 대략"], ["with", "누구랑 같이?", "협업·참조할 사람"],
  ["refs", "참고할 자료는?", "작년 자료·폴더 위치"], ["mid", "중간보고 필요?", "예·아니요·언제"],
] as const;
export type QKey = (typeof ORDER_Q)[number][0];
export const VIA = ["대면", "전화", "메신저", "메일"] as const;
export interface Order { id: string; day: DateStr; from: string; at: string; via: string; what: string; q: Record<QKey, { on: boolean; v: string }>; doubts: string[]; moved: boolean }
export interface Req { id: string; day: DateStr; name: string; dept: string; what: string; due: string; sent: boolean; done: boolean; doneAt?: DateStr }
export const END_CHECKS = ["답장 안 한 메일", "부재중 전화 · 메모", "결재 올림 / 반려 확인", "책상 위 서류 정리 · 파일 저장"];
export interface Away { from: string; to: string; urgent: string; files: string; phone: string; contact: string }
export interface EndDay { checks: boolean[]; wait: { from: string; what: string }[]; first: string[]; away: Away }
export interface ChecksData { start: Record<DateStr, StartDay>; orders: Order[]; reqs: Req[]; end: Record<DateStr, EndDay> }

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const emptyStart = (): StartDay => ({ carried: [], top3: [0, 1, 2].map(() => ({ text: "", st: 0 as Stage })), quick: [0, 1, 2, 3].map(() => ({ text: "", done: false })), sched: [0, 1].map(() => ({ time: "", text: "", prep: "" })) });
export const emptyEnd = (): EndDay => ({ checks: END_CHECKS.map(() => false), wait: [], first: ["", ""], away: { from: "", to: "", urgent: "", files: "", phone: "", contact: "" } });
export const emptyOrder = (day: DateStr): Order => ({ id: newId(), day, from: "", at: "", via: "", what: "", q: Object.fromEntries(ORDER_Q.map(([k]) => [k, { on: false, v: "" }])) as Order["q"], doubts: ["", "", ""], moved: false });

/** 앞 근무일 (월요일이면 금요일) */
export function prevWorkday(d: DateStr): DateStr {
  let x = addDays(d, -1);
  while (weekday(x) > 4) x = addDays(x, -1);
  return x;
}

/** 오늘 출근 체크: 저장된 것이 있으면 그것, 없으면 앞 근무일 기록으로 '넘어온 일'을 채운 새 장 */
export function startOf(d: ChecksData, day: DateStr): StartDay {
  if (d.start[day]) return d.start[day];
  const s = emptyStart();
  const prev = Object.keys(d.start).filter((k) => k < day).sort().pop();
  const pe = Object.keys(d.end).filter((k) => k < day).sort().pop();
  const out: Carried[] = [];
  const add = (text: string, delay: number) => { const t = text.trim(); if (t && !out.some((c) => c.text === t)) out.push({ text: t, delay: Math.min(3, delay) }); };
  if (pe) for (const t of d.end[pe].first) add(t, 0); // 어제 퇴근 체크 '내일 제일 먼저'
  if (prev) {
    for (const c of d.start[prev].carried) if (!c.done) add(c.text, c.delay + 1); // 또 미룸
    for (const t of d.start[prev].top3) if (t.st !== 2) add(t.text, 1); // 못 끝낸 오늘 딱 3개
  }
  s.carried = out.slice(0, 6);
  s.seeded = true;
  return s;
}
