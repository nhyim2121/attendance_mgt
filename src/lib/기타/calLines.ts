/** Calendar Task(데스크톱 달력) 날짜 칸의 줄 → 주간업무일지 카드 (순수 계산, 서버·화면 같이 쓴다. 2027-01-02)
 *  - 취소선 줄 = 완료, 안 지운 줄 = 진행중(다음 주로)
 *  - [1공장]·[보건]처럼 대괄호만 있는 줄 = 제목: 업무로 세지 않고 구분 짐작에만 쓴다. [완료] 아래 줄은 완료로 본다
 *  - [개인] 줄과 [개인] 제목 아래 줄은 일지에 넣지 않는다 */
import { addDays } from "../time";
import { blankCard, guessSec, type WCard } from "./weekly";

export interface RawLine { text: string; done: boolean }
export interface CalLine { day: string; text: string; done: boolean; head: string }

/** 꾸밈 빼기: <font> 태그, [+] 표시, ~~취소선~~, 앞 글머리 */
export const cleanLine = (s: string) => s.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/~~/g, "").replace(/^\s*\[\+\]\s*/, "")
  .replace(/^\s*[-–·•▷▸*]+\s*/, "").replace(/\s+/g, " ").trim();

export function parseDay(day: string, raw: RawLine[]): CalLine[] {
  const out: CalLine[] = [];
  let head = "";
  for (const r of raw) {
    const text = cleanLine(r.text);
    if (!text) continue;
    const h = text.match(/^\[([^\]]+)\]$/);
    if (h) { head = h[1].trim(); continue; }
    if (head === "개인" || /^\[개인\]/.test(text)) continue;
    out.push({ day, text: text.slice(0, 200), done: r.done || head === "완료", head });
  }
  return out;
}

const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();
export const calKey = (day: string, text: string) => `${day}|${norm(text)}`;
export const sundayOf = (monday: string) => addDays(monday, 6);

/** 캘린더 줄을 카드에 합친다. 사람이 일지에서 고친 것(구분·글·완료 체크)은 건드리지 않고, 새 줄 추가와 '완료로 바뀜'만 반영한다.
 *  lines에는 이 주보다 앞 날짜(이어받은 카드가 적힌 날)도 들어올 수 있다: 그 줄은 완료 확인에만 쓴다 */
export function mergeCal(cards: WCard[], lines: CalLine[], skip: string[], monday: string, secs: string[], newId: () => string): { cards: WCard[]; added: number; closed: number } {
  const out = cards.map((c) => ({ ...c }));
  const sun = sundayOf(monday);
  let added = 0, closed = 0;
  const seen = new Set<string>();
  const close = (c: WCard) => { if (c.status === "진행중") { c.status = "완료"; c.pct = 100; closed++; } };
  for (const l of lines) {
    const key = calKey(l.day, l.text);
    if (seen.has(key) || skip.includes(key)) continue;
    seen.add(key);
    const mine = out.find((c) => c.cal === key);
    if (l.day < monday) { if (mine && l.done) close(mine); continue; }
    if (mine) {
      if (!mine.day) mine.day = l.day;
      if (l.done && l.day <= sun) close(mine);
      continue;
    }
    if (l.day > sun && l.done) continue; // 다음 주 칸은 할 일만
    // 지난주에서 이어진 업무를 이번 주 칸에 다시 적은 경우: 새로 만들지 않고 날짜를 붙인다
    const same = out.find((c) => !c.day && norm(c.title) === norm(l.text));
    if (same) { same.day = l.day; same.cal = key; if (l.done) close(same); continue; }
    out.push({ ...blankCard(newId(), guessSec(`${l.text} ${l.head}`, secs)), title: l.text, status: l.done ? "완료" : "진행중", pct: l.done ? 100 : 0, day: l.day, cal: key });
    added++;
  }
  return { cards: out, added, closed };
}

/** 캘린더에서 읽어야 할 날: 이번 주 + 다음 주 + 이어받은 카드가 적혀 있던 날 */
export function daysToRead(monday: string, cards: WCard[]): string[] {
  const days = Array.from({ length: 14 }, (_, i) => addDays(monday, i));
  const old = cards.filter((c) => c.status === "진행중" && c.cal && c.cal.slice(0, 10) < monday).map((c) => c.cal!.slice(0, 10));
  return [...new Set([...old, ...days])].sort();
}

// ---------------------------------------------------------------- 일지 한 장
export interface SheetItem { id: string; text: string; lines: string[]; days: string[] }
export interface SheetSec { sec: string; items: SheetItem[] }
/** 이번 주 한 일(완료했거나 한 일을 적은 업무) · 다음 주로 이어지는 일(진행중). 보류/취소는 뺀다 */
export function sheetOf(cards: WCard[], secs: string[], monday: string): { done: SheetSec[]; next: SheetSec[] } {
  const ok = cards.filter((c) => c.title.trim() && c.status !== "보류/취소");
  const order = [...new Set([...secs, ...ok.map((c) => c.sec)])];
  const group = (list: WCard[], lines: (c: WCard) => string[]) => order.map((sec) => ({ sec, items: list.filter((c) => c.sec === sec)
    .map((c) => ({ id: c.id, text: c.title, lines: lines(c), days: c.day ? [c.day] : [] })) })).filter((s) => s.items.length);
  const ahead = (c: WCard) => !!c.day && c.day > sundayOf(monday);
  return {
    done: group(ok.filter((c) => !ahead(c) && (c.status === "완료" || c.done.length)), (c) => c.done),
    next: group(ok.filter((c) => c.status === "진행중"), (c) => (c.next.length ? c.next : c.plan)),
  };
}
