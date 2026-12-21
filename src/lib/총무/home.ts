/** 01 총무관리 › 총무 홈 대시보드 숫자 (2026-12-15, 시안 A 벤토 카드 + B 일정·흐름).
 *  모두 실제 자료: 기한(할 일)·문서 수발 대장·대장(차량·비품·전산·방문자·회의록·안전·시설 점검). 자료가 없는 칸은 빈 상태로 보인다. 서버 전용. */
import "server-only";
import { addDays, daysBetween, todayKst, weekday } from "../time";
import { todos, type Todo } from "../대시/data";
import { BOOKS, bookHref } from "../대장/books";
import { isClosed, rowName, type Row } from "../대장/logic";
import { loadBooks } from "../대장/store";
import { loadMails, loadOpenMails, MAIL_BOOKS, mailHref, mailNo } from "./mail";

/** 홈의 색 묶음 다섯 (시안 B 범례) */
export const LANES = { admin: "일반행정", deal: "계약·대외", fac: "시설·차량", wel: "복리후생", buy: "구매·전산" } as const;
export type Lane = keyof typeof LANES;
/** 대장 → 업무 구분(11개 중) · 색 묶음 */
const BOOK_KIND: Record<string, [string, Lane]> = {
  meetings: ["일반행정", "admin"], visitors: ["일반행정", "admin"], garoutine: ["일반행정", "admin"],
  fixtures: ["자산관리", "buy"], inspections: ["시설관리", "fac"], vehicles: ["차량관리", "fac"], drivelog: ["차량관리", "fac"],
  itcontracts: ["계약관리", "deal"], dorm: ["복리후생", "wel"], ppe: ["복리후생", "wel"], ppepeople: ["복리후생", "wel"], ppestock: ["구매지원", "buy"],
  cctv: ["보안관리", "admin"], idcards: ["보안관리", "admin"], grants: ["대외행정", "deal"],
};
const kindOfBook = (key: string): [string, Lane] => BOOK_KIND[key] ?? (BOOKS.find((b) => b.key === key)?.area === "it" ? ["전산지원", "buy"] : ["일반행정", "admin"]);
function kindOfTodo(t: Todo): [string, Lane] {
  if (t.icon === "mail") return ["문서관리", "admin"];
  if (t.icon === "key") return ["대외행정", "deal"];
  if (t.icon === "/bid") return ["계약관리", "deal"];
  const b = BOOKS.find((x) => bookHref(x) === t.icon);
  return b ? kindOfBook(b.key) : ["일반행정", "admin"];
}

export interface Due { kind: string; lane: Lane; title: string; sub: string; href: string; left: number | null }
export interface Ev { day: string; time: string; text: string; lane: Lane; href: string }
export interface Car { plate: string; model: string; href: string; ins: number | null; insp: number | null; km: number }
export interface Asset { name: string; sub: string; cat: string; status: string; href: string }
export interface Change { text: string; sub: string; lane: Lane; href: string; day: string }
export interface GaHome {
  today: string; weekStart: string; offset: number;
  dues: Due[]; soon7: number; late: number;
  mailsOpen: number; mailNext: Due | null; mailMonths: { m: string; in: number; out: number }[];
  itOpen: number; itMonths: number[]; assets: number; assetMonths: number[];
  byKind: { kind: string; n: number }[];
  week: Ev[]; cars: Car[]; recentAssets: Asset[]; visitorsToday: { name: string; org: string; time: string; purpose: string }[];
  insp: { done: number; total: number; open: { target: string; sub: string; left: number | null; href: string }[] };
  changes: Change[];
}

const ym = (d: string) => d.slice(0, 7);
const lastMonths = (today: string, n: number) => {
  const out: string[] = [];
  let y = +today.slice(0, 4), m = +today.slice(5, 7);
  for (let i = 0; i < n; i++) { out.unshift(`${y}-${String(m).padStart(2, "0")}`); if (--m === 0) { m = 12; y--; } }
  return out;
};

export async function gaHome(offset = 0): Promise<GaHome> {
  const today = todayKst();
  const weekStart = addDays(addDays(today, -((weekday(today) + 1) % 7)), offset * 7); // 일요일부터
  const weekEnd = addDays(weekStart, 6);
  const year = +today.slice(0, 4);
  const [all, open, mThis, mPrev, rows] = await Promise.all([
    todos(true), loadOpenMails(), loadMails(year), loadMails(year - 1),
    loadBooks(["vehicles", "drivelog", "fixtures", "itassets", "helpdesk", "visitors", "meetings", "inspections", ...BOOKS.filter((b) => b.area === "ga" || b.area === "it").map((b) => b.key)]),
  ]);
  const of = (k: string) => rows.filter((r) => r.book === k);
  const book = (k: string) => BOOKS.find((b) => b.key === k)!;
  const openRows = (k: string) => of(k).filter((r) => !isClosed(book(k), r.data));

  // 기한: 총무(입찰·공문·공동인증서·대장) + 보안·전산 대장
  const ga = all.filter((t) => t.area === "ga" || t.area === "it");
  const dues: Due[] = ga.map((t) => { const [kind, lane] = kindOfTodo(t); return { kind, lane, title: t.title, sub: t.sub, href: t.href, left: t.left }; });
  const dated = dues.filter((d) => d.left !== null);

  // 문서 수발 (최근 6개월 수신·발신)
  const mails = [...mPrev, ...mThis];
  const mailMonths = lastMonths(today, 6).map((m) => ({ m, in: mails.filter((x) => ym(x.day) === m && x.dir === "수신").length, out: mails.filter((x) => ym(x.day) === m && x.dir === "발신").length }));
  const mailDues = dues.filter((d) => d.kind === "문서관리" && d.left !== null);

  const months6 = lastMonths(today, 6);
  const perMonth = (rs: Row[]) => months6.map((m) => rs.filter((r) => r.day && ym(r.day) === m).length);

  // 대장 기록 수 (업무 구분별) + 이번 해 문서 수발
  const counts = new Map<string, number>();
  for (const b of BOOKS.filter((x) => x.area === "ga" || x.area === "it")) {
    const n = of(b.key).length;
    if (n) counts.set(kindOfBook(b.key)[0], (counts.get(kindOfBook(b.key)[0]) ?? 0) + n);
  }
  if (mThis.length) counts.set("문서관리", (counts.get("문서관리") ?? 0) + mThis.length);
  const byKind = [...counts].map(([kind, n]) => ({ kind, n })).sort((a, b) => b.n - a.n);

  // 이번 주 일정: 기한 + 방문자 + 회의 + 공문 회신 기한
  const inWeek = (d: string | null | undefined) => !!d && d >= weekStart && d <= weekEnd;
  const week: Ev[] = [];
  for (const d of dated) { const day = addDays(today, d.left!); if (inWeek(day)) week.push({ day, time: "", text: d.title, lane: d.lane, href: d.href }); }
  for (const r of of("visitors")) if (inWeek(r.day)) week.push({ day: r.day!, time: r.data.inAt ?? "", text: `${r.data.org ? `${r.data.org} ` : ""}${r.data.name ?? ""} 방문`, lane: "admin", href: `${bookHref(book("visitors"))}?edit=${r.id}#form` });
  for (const r of of("meetings")) if (inWeek(r.day)) week.push({ day: r.day!, time: "", text: r.data.title ?? "회의", lane: "admin", href: `${bookHref(book("meetings"))}?edit=${r.id}#form` });
  week.sort((a, b) => a.day.localeCompare(b.day) || (a.time || "99").localeCompare(b.time || "99"));

  // 차량: 운행 중 차량별 보험·검사 남은 날, 이번 달 주행거리
  const drive = of("drivelog").filter((r) => r.day && ym(r.day) === ym(today));
  const cars: Car[] = openRows("vehicles").map((r) => ({
    plate: r.data.plate ?? "", model: r.data.model ?? "", href: `${bookHref(book("vehicles"))}?edit=${r.id}#form`,
    ins: r.data.insEnd ? daysBetween(today, r.data.insEnd) : null, insp: r.data.inspEnd ? daysBetween(today, r.data.inspEnd) : null,
    km: drive.filter((d) => d.data.plate === r.data.plate).reduce((s, d) => s + (Number(d.data.km) || 0), 0),
  }));

  // 자산: 비품 + 전산장비 (폐기 제외), 최근 등록 4개
  const assetRows = [...openRows("fixtures"), ...openRows("itassets")];
  const recentAssets: Asset[] = assetRows.sort((a, b) => (b.day ?? "").localeCompare(a.day ?? "") || b.id - a.id).slice(0, 4).map((r) => ({
    name: rowName(book(r.book), r.data), cat: r.book === "itassets" ? "전산" : r.data.cat ?? "",
    sub: [r.data.no, r.data.dept || r.data.place || r.data.user].filter(Boolean).join(" · "), status: r.data.status ?? "", href: `${bookHref(book(r.book))}?edit=${r.id}#form`,
  }));

  const visitorsToday = of("visitors").filter((r) => r.day === today).map((r) => ({ name: r.data.name ?? "", org: r.data.org ?? "", time: r.data.inAt ?? "", purpose: r.data.purpose ?? "" }))
    .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));

  // 시설점검 이행률: 이번 달 점검 기록 중 적합·조치 완료 비율 + 조치 필요 목록
  const ins = of("inspections");
  const insMonth = ins.filter((r) => r.day && ym(r.day) === ym(today));
  const insp = {
    done: insMonth.filter((r) => isClosed(book("inspections"), r.data)).length, total: insMonth.length,
    open: ins.filter((r) => !isClosed(book("inspections"), r.data)).slice(0, 3).map((r) => ({
      target: r.data.target ?? "", sub: [r.data.kind, r.data.action].filter(Boolean).join(" · "), left: r.data.due ? daysBetween(today, r.data.due) : null,
      href: `${bookHref(book("inspections"))}?edit=${r.id}#form`,
    })),
  };

  // 최근 변경: 대장 기록 + 문서 수발 (날짜 최근 순)
  const changes: Change[] = [
    ...rows.filter((r) => r.day && (book(r.book)?.area === "ga" || book(r.book)?.area === "it") && r.day <= today).map((r) => {
      const b = book(r.book); const [kind, lane] = kindOfBook(b.key);
      return { text: rowName(b, r.data), sub: `${kind} · ${b.title}`, lane, href: `${bookHref(b)}?edit=${r.id}#form`, day: r.day! };
    }),
    ...mThis.filter((m) => m.day <= today).map((m) => ({ text: `${mailNo(m)} ${m.dir} · ${m.party} ${m.title}`.trim(), sub: `문서관리 · ${MAIL_BOOKS[m.book].title}`, lane: "admin" as Lane, href: mailHref(m), day: m.day })),
  ].sort((a, b) => b.day.localeCompare(a.day)).filter((c, i, arr) => arr.findIndex((x) => x.href === c.href) === i).slice(0, 6);

  return {
    today, weekStart, offset, dues: dues.slice(0, 8),
    soon7: dated.filter((d) => d.left! >= 0 && d.left! <= 7).length, late: dated.filter((d) => d.left! < 0).length,
    mailsOpen: open.length, mailNext: mailDues[0] ?? null, mailMonths,
    itOpen: openRows("helpdesk").length, itMonths: perMonth(of("helpdesk")), assets: assetRows.length, assetMonths: perMonth([...of("fixtures"), ...of("itassets")]),
    byKind, week, cars, recentAssets, visitorsToday, insp, changes,
  };
}
