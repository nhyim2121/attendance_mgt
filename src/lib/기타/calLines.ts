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

/** 두 글이 얼마나 닮았는지 0~1 (두 글자씩 묶어 비교, 한쪽이 다른 쪽을 품으면 0.9) */
export function alike(a: string, b: string): number {
  const x = norm(a), y = norm(b);
  if (x === y) return 1;
  if (Math.min(x.length, y.length) >= 3 && (x.includes(y) || y.includes(x))) return 0.9;
  const two = (s: string) => Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2));
  const p = two(x), q = two(y), rest = [...q];
  const hit = p.filter((t) => { const i = rest.indexOf(t); if (i < 0) return false; rest.splice(i, 1); return true; }).length;
  return p.length + q.length ? (2 * hit) / (p.length + q.length) : 0;
}

export interface Merged { cards: WCard[]; skip: string[]; added: number; closed: number; reopened: number; edited: number; removed: number; kept: number; empty: boolean }
/** 캘린더 줄을 카드에 합친다 (2027-01-02부터 고친 줄·옮긴 줄·지운 줄도 따라간다).
 *  - 새 줄 = 카드 추가 · 취소선을 그으면 완료, 지우면 다시 진행중 (캘린더가 '바뀐' 때만: 일지에서 바꾼 체크는 그대로)
 *  - 글을 고친 줄 = 같은 날 사라진 줄과 닮은 새 줄. 일지에서 글을 직접 고친 카드는 그 글을 그대로 둔다
 *  - 다른 날로 옮긴 줄 = 날짜만 바꿈 · 지운 줄 = 카드도 뺌. 단, 보드에서 한 일·메모 등을 더 적은 카드(keep)는 캘린더 표시만 떼고 남긴다
 *  days = 실제로 읽은 날 (읽지 않은 날의 카드는 지우지 않는다). 읽은 줄이 하나도 없으면 읽기가 잘못됐을 수 있어 아무것도 지우지 않는다(empty)
 *  lines에는 이 주보다 앞 날짜(이어받은 카드가 적힌 날)도 들어올 수 있다: 그 줄로는 새 카드를 만들지 않는다 */
export function mergeCal(cards: WCard[], lines: CalLine[], skip: string[], monday: string, secs: string[], newId: () => string, days: string[], keep: string[] = []): Merged {
  const sun = sundayOf(monday), read = new Set(days);
  const r: Merged = { cards: cards.map((c) => ({ ...c })), skip: [...skip], added: 0, closed: 0, reopened: 0, edited: 0, removed: 0, kept: 0, empty: false };
  const byKey = new Map<string, CalLine>();
  for (const l of lines) { const k = calKey(l.day, l.text), o = byKey.get(k); if (!o || (l.done && !o.done)) byKey.set(k, l); }

  const follow = (c: WCard, l: CalLine) => { // 취소선이 바뀐 것만 따라간다
    if (l.day > sun) return; // 다음 주 칸은 할 일만
    if (l.done && !c.calDone && c.status === "진행중") { c.status = "완료"; c.pct = 100; r.closed++; }
    else if (!l.done && c.calDone && c.status === "완료") { c.status = "진행중"; c.pct = 0; c.step = ""; r.reopened++; }
    if (l.done || c.calDone) c.calDone = l.done;
  };
  // 1) 그대로 있는 줄
  const free = new Map(byKey);
  for (const c of r.cards) {
    const l = c.cal ? byKey.get(c.cal) : undefined;
    if (!l) continue;
    free.delete(c.cal!);
    if (!c.day && l.day >= monday) c.day = l.day;
    follow(c, l);
  }
  for (const k of r.skip) free.delete(k);
  const gone = (key: string) => read.has(key.slice(0, 10)) && !byKey.has(key);
  const lost = () => r.cards.filter((c) => c.cal && gone(c.cal));
  const attach = (c: WCard, k: string, l: CalLine) => { c.cal = k; if (l.day >= monday) c.day = l.day; free.delete(k); follow(c, l); };
  // 2) 지난주에서 이어진 업무를 이번 주 칸에 다시 적은 경우: 새로 만들지 않고 날짜를 붙인다
  for (const [k, l] of [...free]) {
    const c = l.day >= monday ? r.cards.find((x) => !x.day && norm(x.title) === norm(l.text)) : undefined;
    if (c) attach(c, k, l);
  }
  // 3) 같은 글을 다른 날로 옮긴 줄
  for (const c of lost()) {
    const hit = [...free].find(([k, l]) => l.day >= monday && k.slice(11) === c.cal!.slice(11));
    if (hit) { attach(c, hit[0], hit[1]); r.edited++; }
  }
  // 4) 같은 날 글을 고친 줄: 가장 닮은 것부터 짝짓는다. 지난 날은 상관없는 줄도 섞여 있어 더 엄격하게
  const nearest = (day: string, text: string) => [...free].filter(([, l]) => l.day === day)
    .map(([k, l]) => ({ k, l, s: alike(text, l.text) })).filter((x) => x.s >= (day < monday ? 0.6 : 0.4)).sort((a, b) => b.s - a.s)[0];
  for (const pairs = lost(); pairs.length;) {
    const best = pairs.map((c) => ({ c, hit: nearest(c.cal!.slice(0, 10), c.cal!.slice(11)) })).sort((a, b) => (b.hit?.s ?? 0) - (a.hit?.s ?? 0))[0];
    if (!best.hit) break;
    const { c, hit: { k, l } } = best;
    if (norm(c.title) === c.cal!.slice(11)) { // 일지에서 글을 고치지 않은 카드만
      if (c.sec === guessSec(`${c.title} ${l.head}`, secs)) c.sec = guessSec(`${l.text} ${l.head}`, secs);
      c.title = l.text;
    }
    attach(c, k, l); r.edited++;
    pairs.splice(pairs.indexOf(c), 1);
  }
  // 일지에서 뺀 줄을 캘린더에서 고쳐도 다시 들어오지 않게
  r.skip = r.skip.map((k) => {
    const hit = gone(k) ? nearest(k.slice(0, 10), k.slice(11)) : undefined;
    if (!hit) return k;
    free.delete(hit.k);
    return hit.k;
  });
  // 5) 지운 줄
  const del = lost();
  if (del.length && !lines.length) r.empty = true;
  else for (const c of del) {
    if (c.done.length || c.next.length || c.memo || c.due || c.proc || keep.includes(c.id)) { delete c.cal; delete c.calDone; r.kept++; }
    else { r.cards = r.cards.filter((x) => x !== c); r.removed++; }
  }
  // 6) 새 줄
  for (const [k, l] of free) {
    if (l.day < monday || (l.day > sun && l.done)) continue;
    r.cards.push({ ...blankCard(newId(), guessSec(`${l.text} ${l.head}`, secs)), title: l.text, status: l.done ? "완료" : "진행중", pct: l.done ? 100 : 0, day: l.day, cal: k, ...(l.done ? { calDone: true } : {}) });
    r.added++;
  }
  return r;
}
/** 바뀐 것을 한 줄로 ('' = 바뀐 것 없음) */
export const mergeText = (m: Merged) => [m.added && `새 줄 ${m.added}건`, m.edited && `고치거나 옮긴 줄 ${m.edited}건`, m.closed && `완료 ${m.closed}건`, m.reopened && `다시 진행중 ${m.reopened}건`,
  m.removed && `지운 줄 ${m.removed}건`, m.kept && `캘린더에서 지웠지만 적어 둔 내용이 있어 남긴 업무 ${m.kept}건`].filter(Boolean).join(", ");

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
