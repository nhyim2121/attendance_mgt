/** 주간업무일지 대시보드(시안 F+C) 집계 — 순수 계산 (2027-01-02)
 *  세는 단위는 업무 한 건(카드 한 장). 보류/취소와 다음 주 칸에 적은 일은 그 주 건수에서 뺀다.
 *  기간 집계: 끝낸 업무는 주마다 모두 더하고, 진행중은 마지막 주 것만 센다 (이어받은 업무를 주마다 겹쳐 세지 않도록) */
import { addDays } from "../time";
import { sundayOf } from "./calLines";
import { cardsFromRows, type DayNote, fitSecs, type WCard } from "./weekly";
import { type WeekLog, weekTitle } from "./work";

export interface Count { total: number; done: number }
export const rate = (c: Count) => (c.total ? Math.round((c.done / c.total) * 100) : 0);
export const countable = (cards: WCard[], monday: string) => cards.filter((c) => c.title.trim() && c.status !== "보류/취소" && !(c.day && c.day > sundayOf(monday)));
const count = (cards: WCard[]): Count => ({ total: cards.length, done: cards.filter((c) => c.status === "완료").length });
/** 구분 목록 그대로(0건도) — 카드 보드의 구분 칩과 같은 이름·순서 */
const bySec = (cards: WCard[], secs: string[]) => [...new Set([...secs, ...cards.map((c) => c.sec)])]
  .map((sec) => ({ sec, ...count(cards.filter((c) => c.sec === sec)) }));

export interface DayItem { id: string; text: string; sec: string; done: boolean }
export interface DayStat { day: string; items: DayItem[] }
export interface WeekStat extends Count { bySec: ({ sec: string } & Count)[]; days: DayStat[] }
export function weekStat(cards: WCard[], daily: DayNote[], monday: string, secs: string[]): WeekStat {
  const list = countable(cards, monday);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((day) => ({ day, items: [
    ...list.filter((c) => c.day === day).map((c) => ({ id: c.id, text: c.title, sec: c.sec, done: c.status === "완료" })),
    ...daily.filter((n) => n.day === day).map((n) => ({ id: n.id, text: n.text, sec: cards.find((c) => c.id === n.card)?.sec ?? "기타", done: true })),
  ] })).filter((d, i) => i < 5 || d.items.length);
  return { ...count(list), bySec: bySec(list, secs), days };
}

export interface WeekRow { monday: string; title: string; items: { sec: string; done: boolean }[] }
export const weekRows = (logs: { monday: string; log: WeekLog }[], secs: string[]): WeekRow[] => logs.map(({ monday, log }) => ({
  monday, title: weekTitle(monday),
  items: countable(fitSecs(log.cards?.length ? log.cards : cardsFromRows(log.rows, secs), secs), monday).map((c) => ({ sec: c.sec, done: c.status === "완료" })),
})).sort((a, b) => a.monday.localeCompare(b.monday));

export function periodStat(rows: WeekRow[], secs: string[]): Count & { weeks: ({ monday: string; title: string } & Count)[]; bySec: ({ sec: string } & Count)[] } {
  const last = rows[rows.length - 1]?.monday;
  const all = rows.flatMap((r) => r.items.filter((i) => i.done || r.monday === last));
  const c = (l: { done: boolean }[]): Count => ({ total: l.length, done: l.filter((i) => i.done).length });
  return {
    ...c(all), weeks: rows.map((r) => ({ monday: r.monday, title: r.title, ...c(r.items) })),
    bySec: [...new Set([...secs, ...all.map((i) => i.sec)])].map((sec) => ({ sec, ...c(all.filter((i) => i.sec === sec)) })),
  };
}
/** 기간 고르기: 보고 있는 주까지 4주·12주, 그 해(목요일 기준) */
export const PERIODS = ["최근 4주", "최근 12주", "올해"] as const;
export type Period = (typeof PERIODS)[number];
export function inPeriod(rows: WeekRow[], p: Period, monday: string): WeekRow[] {
  const thu = (m: string) => addDays(m, 3);
  return rows.filter((r) => r.monday <= monday && (p === "올해" ? thu(r.monday).slice(0, 4) === thu(monday).slice(0, 4) : r.monday > addDays(monday, p === "최근 4주" ? -28 : -84)));
}
