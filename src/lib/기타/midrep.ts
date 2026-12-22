/** 업무 중간 보고 (2026-12-22, 시안 3-I 적용) · 업무 일정표(시안 M) · 신호등 계산. 서버·화면 같이 쓴다 (순수 계산).
 *  원본은 주간업무일지 카드(WCard). 중간 보고는 mid:<사용자>:<보고일> 에 한 번 보고한 내용 그대로 저장한다 (midStore.ts).
 *  같은 업무는 주가 바뀌면 카드 id가 새로 생기므로 '제목'으로 이어 본다. */
import { addDays, daysBetween } from "../time";
import type { WCard, WStatus } from "./weekly";

// ---------------------------------------------------------------- 신호등
export type Light = "g" | "o" | "r" | "done" | "hold";
export const LIGHTS: Light[] = ["r", "o", "g", "done", "hold"];
export const LIGHT_TEXT: Record<Light, string> = { g: "🟢 순조", o: "🟠 주의", r: "🔴 지연", done: "✅ 끝남", hold: "⏸ 보류" };
export const LIGHT_SHORT: Record<Light, string> = { g: "순조", o: "주의", r: "지연", done: "끝남", hold: "보류" };
export const LIGHT_COLOR: Record<Light, string> = { g: "#15803d", o: "#c2410c", r: "#c8211f", done: "#64748b", hold: "#94a3b8" };
export const LIGHT_ORDER: Record<Light, number> = { r: 0, o: 1, g: 2, done: 3, hold: 4 };
export const cardKey = (title: string) => title.replace(/\s+/g, " ").trim();

/** 자동 신호등: 끝남·보류는 상태 그대로, 기한 지남 = 지연, 기한 7일 안인데 70% 못 미침 또는 시간 대비 25%p 넘게 뒤처짐 = 주의 */
export function autoLight(c: { status: WStatus; pct: number; due: string }, start: string, today: string): Light {
  if (c.status === "완료" || c.pct >= 100) return "done";
  if (c.status === "보류/취소") return "hold";
  if (c.due && c.due < today) return "r";
  if (c.due && daysBetween(today, c.due) <= 7 && c.pct < 70) return "o";
  if (c.due && start && c.due > start) {
    const expect = Math.min(100, Math.max(0, (daysBetween(start, today) / daysBetween(start, c.due)) * 100));
    if (expect - c.pct >= 25) return "o";
  }
  return "g";
}

// ---------------------------------------------------------------- 일정표 한 줄 (시안 M)
export interface Track { key: string; cardId: string; title: string; sec: string; start: string; due: string; pct: number; light: Light; ask?: string }

/** 이번 주 카드 → 일정표 줄. 시작일 = 같은 제목 카드가 처음 나온 주 월요일 (없으면 이번 주 월요일) */
export function tracksOf(cards: WCard[], logs: { monday: string; log: { cards?: WCard[]; rows: { task: string }[] } }[], monday: string, today: string): Track[] {
  const first = new Map<string, string>();
  for (const { monday: m, log } of logs) {
    const titles = log.cards?.length ? log.cards.map((c) => c.title) : log.rows.map((r) => r.task);
    for (const t of titles) { const k = cardKey(t); if (k && (!first.has(k) || m < first.get(k)!)) first.set(k, m); }
  }
  return cards.filter((c) => c.title.trim()).map((c) => {
    const key = cardKey(c.title), start = first.get(key) ?? monday;
    const pct = c.status === "완료" ? 100 : c.pct;
    return { key, cardId: c.id, title: c.title, sec: c.sec, start, due: c.due, pct, light: autoLight({ ...c, pct }, start, today) };
  });
}
export const sortTracks = <T extends { light: Light; ask?: string }>(xs: T[]) =>
  xs.slice().sort((a, b) => (Number(!!b.ask) - Number(!!a.ask)) || LIGHT_ORDER[a.light] - LIGHT_ORDER[b.light]);

/** 일정표 축: 가장 이른 시작 ~ 가장 늦은 기한 (오늘 앞뒤 여유, 최대 6개월) */
export function ganttAxis(tracks: { start: string; due: string }[], today: string): { from: string; to: string; ticks: { day: string; label: string }[] } {
  let from = addDays(today, -21), to = addDays(today, 35);
  for (const t of tracks) { if (t.start && t.start < from) from = t.start; if (t.due && t.due > to) to = t.due; }
  if (daysBetween(from, today) > 90) from = addDays(today, -90);
  if (daysBetween(today, to) > 90) to = addDays(today, 90);
  to = addDays(to, 3);
  const ticks: { day: string; label: string }[] = [];
  let d = `${from.slice(0, 8)}01`;
  while (d <= to) {
    if (d >= from) ticks.push({ day: d, label: `${+d.slice(5, 7)}/${+d.slice(8, 10)}` });
    d = d.endsWith("-01") ? `${d.slice(0, 8)}15` : nextMonth1(d);
  }
  return { from, to, ticks };
}
const nextMonth1 = (d: string) => { const y = +d.slice(0, 4), m = +d.slice(5, 7); return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`; };

// ---------------------------------------------------------------- 중간 보고
export type MidTo = "cha" | "ceo";
export const MID_TO: Record<MidTo, string> = { cha: "직속 차장", ceo: "대표이사" };
export interface MidItem {
  key: string; cardId: string; on: boolean;
  title: string; sec: string; start: string; due: string;
  pct: number; prev: number | null;   // 지난 보고 때 진행률 (처음이면 null)
  light: Light;
  sum: string;                        // 한 줄 요약
  done: string; next: string;         // 지난 보고 이후 한 일 · 다음 할 일 (줄바꿈으로 여러 줄)
  risk: string; ask: string; askDue: string; opts: string; // 결정 요청 · 기한 · 선택지('/'로 나눔)
}
export interface MidRep { day: string; name: string; to: MidTo; items: MidItem[]; note: string; savedAt: string }

/** 오늘 보고 초안: 저장한 보고가 있으면 그것 + 새로 생긴 카드, 없으면 카드에서 새로. 지난 보고 진행률은 제목으로 찾는다 */
export function draftReport(tracks: Track[], cards: WCard[], saved: MidRep | null, last: MidRep | null, day: string, name: string): MidRep {
  const lastPct = new Map((last?.items ?? []).filter((i) => i.on).map((i) => [i.key, i.pct]));
  const fresh = (t: Track): MidItem => {
    const c = cards.find((x) => x.id === t.cardId)!;
    return {
      key: t.key, cardId: t.cardId, on: t.light !== "hold", title: t.title, sec: t.sec, start: t.start, due: t.due, pct: t.pct, prev: lastPct.get(t.key) ?? null, light: t.light,
      sum: c.memo.split("\n")[0]?.slice(0, 120) ?? "", done: c.done.join("\n"), next: (c.next.length ? c.next : c.plan).join("\n"), risk: "", ask: "", askDue: "", opts: "",
    };
  };
  if (saved) {
    const have = new Set(saved.items.map((i) => i.key));
    return { ...saved, items: [...saved.items, ...tracks.filter((t) => !have.has(t.key)).map((t) => ({ ...fresh(t), on: false }))] };
  }
  return { day, name, to: "cha", items: tracks.map(fresh), note: "", savedAt: "" };
}
export const lines = (s: string) => s.split("\n").map((x) => x.replace(/^[-–·•\s]+/, "").trim()).filter(Boolean);
export const optList = (s: string) => s.split("/").map((x) => x.trim()).filter(Boolean);
export const md = (d: string) => (d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : "");
export const ddayText = (today: string, d: string) => { if (!d) return "기한 없음"; const n = daysBetween(today, d); return n < 0 ? `${-n}일 지남` : n === 0 ? "오늘" : `D-${n}`; };
