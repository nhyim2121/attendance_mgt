/** 01 총무관리 › 문서관리 홈 (/ga/docs) 자료: 공문서·우편물·팩스 대장(ga_mail)을 한데 모아 요약. 서버 전용. */
import "server-only";
import { addDays, daysBetween, todayKst } from "../time";
import { loadMails, loadOpenMails, type Mail, mailHref, mailNo } from "./mail";
import { BOOK_KEYS, type BookKey, MAIL_BOOKS } from "./mailBooks";

export interface DocLine { id: number; book: BookKey; no: string; dir: string; day: string; kind: string; party: string; title: string; due: string | null; left: number | null; href: string; status: string }
export interface BookSum { key: BookKey; title: string; href: string; yIn: number; yOut: number; mIn: number; mOut: number; open: number; late: number; last: DocLine | null; cost: number; pages: number }
export interface DocsHomeData {
  today: string; year: number;
  books: BookSum[];
  due: DocLine[];        // 기한 있는 처리 중 (기한 순)
  open: DocLine[];       // 기한 없는 처리 중
  recent: DocLine[];     // 최근 적은 것
  months: { k: string; label: string; by: Record<BookKey, { in: number; out: number }> }[];
  parties: { name: string; n: number; books: BookKey[] }[];
}

const line = (m: Mail, today: string): DocLine => ({
  id: m.id, book: m.book, no: mailNo(m), dir: m.dir, day: m.day, kind: m.kind, party: m.party, title: m.title, due: m.due,
  left: m.due ? daysBetween(today, m.due) : null, href: mailHref(m), status: m.status,
});

export async function loadDocsHome(): Promise<DocsHomeData> {
  const today = todayKst(), year = +today.slice(0, 4), ym = today.slice(0, 7);
  const [thisY, lastY, openAll] = await Promise.all([loadMails(year), loadMails(year - 1), loadOpenMails()]);
  const all = [...thisY, ...lastY];

  const books: BookSum[] = BOOK_KEYS.map((key) => {
    const y = thisY.filter((m) => m.book === key), mo = y.filter((m) => m.day.startsWith(ym));
    const op = openAll.filter((m) => m.book === key);
    const last = all.filter((m) => m.book === key).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.id - a.id))[0];
    return {
      key, title: MAIL_BOOKS[key].title, href: MAIL_BOOKS[key].href,
      yIn: y.filter((m) => m.dir === "수신").length, yOut: y.filter((m) => m.dir === "발신").length,
      mIn: mo.filter((m) => m.dir === "수신").length, mOut: mo.filter((m) => m.dir === "발신").length,
      open: op.length, late: op.filter((m) => m.due && m.due < today).length, last: last ? line(last, today) : null,
      cost: y.reduce((t, m) => t + (m.dir === "발신" ? m.cost ?? 0 : 0), 0), pages: y.reduce((t, m) => t + (m.pages ?? 0), 0),
    };
  });

  // 최근 12달
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(year, +today.slice(5, 7) - 1 - (11 - i), 1));
    const k = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const by = Object.fromEntries(BOOK_KEYS.map((b) => [b, { in: 0, out: 0 }])) as Record<BookKey, { in: number; out: number }>;
    return { k, label: `${d.getUTCMonth() + 1}월`, by };
  });
  const mi = new Map(months.map((m, i) => [m.k, i]));
  for (const m of all) {
    const i = mi.get(m.day.slice(0, 7));
    if (i !== undefined) months[i].by[m.book][m.dir === "수신" ? "in" : "out"]++;
  }

  // 자주 오가는 곳 (최근 1년)
  const from = addDays(today, -365), pc = new Map<string, { n: number; books: Set<BookKey> }>();
  for (const m of all) if (m.party && m.day >= from) {
    const p = pc.get(m.party) ?? { n: 0, books: new Set<BookKey>() };
    p.n++; p.books.add(m.book); pc.set(m.party, p);
  }

  const opened = openAll.map((m) => line(m, today));
  return {
    today, year, books,
    due: opened.filter((x) => x.due).sort((a, b) => (a.due! < b.due! ? -1 : 1)),
    open: opened.filter((x) => !x.due).sort((a, b) => (a.day < b.day ? -1 : 1)),
    recent: [...all].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.id - a.id)).slice(0, 10).map((m) => line(m, today)),
    months,
    parties: [...pc].sort((a, b) => b[1].n - a[1].n).slice(0, 8).map(([name, p]) => ({ name, n: p.n, books: [...p.books] })),
  };
}
