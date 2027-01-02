/** 주간업무일지: 내 일지(캘린더 체크형, WeekSheet) · 대시보드(통계·집계, WeekDash) · 카드 보드(Board) · 신호등 · 업무 카드 · 팀 모아보기 · 지난 일지.
 *  인쇄(결재용 한 장)·엑셀 내려받기. 관리팀 계정 모두. */
import Link from "next/link";
import { type KpiProps, Kpis, Win } from "@/components/대시/parts";
import { canBid, requireUser } from "@/lib/auth";
import { allRows, todos } from "@/lib/대시/data";
import { DATE_KEYS, DONE_STAGES, STAGES } from "@/lib/총무/bid";
import { currentStage, GRANT_DONE, stageOf, stagePercent } from "@/lib/총무/grants";
import { cardsOfWeek, type ProcHit } from "@/lib/기타/weekly";
import { sheetOf } from "@/lib/기타/calLines";
import { ownsCalendar } from "@/lib/기타/calendarTask";
import { weekRows, weekStat } from "@/lib/기타/weekStats";
import Board from "./Board";
import WeekDash from "./WeekDash";
import WeekSheet from "./WeekSheet";
import { loadBids } from "@/lib/총무/bidStore";
import { addDays, todayKst } from "@/lib/time";
import { logAvg, mondayOf, occurrences, weekRange, weekTitle, type WRow } from "@/lib/기타/work";
import { allLogs, loadCoops, loadLog, loadPlans, loadWkCfg, logsOf, people } from "@/lib/기타/workStore";
import { PrintButton, WeekPrint } from "../forms";
import { WorkGantt } from "@/components/기타/WorkGantt";
import { LightBoard, MiniCards } from "@/components/기타/WorkViews";
import { myWork } from "@/lib/기타/midStore";

export const metadata = { title: "주간업무일지 · 통합관리시스템" };
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
let seq = 0;
const sid = () => `c${Date.now().toString(36)}${(seq++).toString(36)}`;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireUser();
  const sp = await searchParams;
  const today = todayKst();
  const thisMon = mondayOf(today);
  const monday = sp.w && /^\d{4}-\d{2}-\d{2}$/.test(sp.w) ? mondayOf(sp.w) : thisMon;
  const view = sp.view === "stats" || sp.view === "board" || sp.view === "team" || sp.view === "list" || sp.view === "lights" || sp.view === "cards" ? sp.view : "me";
  const title = weekTitle(monday), range = weekRange(monday);
  const q = (w: string, v = view) => `/misc/weekly?w=${w}${v !== "me" ? `&view=${v}` : ""}`;

  const [mine, team, logs] = await Promise.all([logsOf(me.id), people(), allLogs()]);
  const log = mine.find((l) => l.monday === monday)?.log ?? null;
  const last = mine.find((l) => l.monday < monday)?.log ?? null;
  const thisWeekLogs = logs.filter((l) => l.monday === monday);

  const kpis: KpiProps[] = [
    { label: `${title} 내 일지`, n: log ? log.rows.length : 0, unit: "건", sub: log ? `평균 진행률 ${logAvg(log)}% · ${log.updatedAt.slice(5, 16)} 저장` : "아직 안 씀", icon: "list", color: "#6d28d9", warn: !log && monday <= thisMon, href: q(monday, "me") },
    { label: "팀 작성", n: thisWeekLogs.length, unit: `/${team.length}명`, sub: team.filter((p) => !thisWeekLogs.some((l) => l.uid === p.id)).map((p) => p.name).join(", ") || "모두 작성", icon: "users", color: "#0c3994", href: q(monday, "team") },
    { label: "내 일지 쌓인 주", n: mine.length, unit: "주", sub: mine[0] ? `최근 ${weekTitle(mine[0].monday)}` : "처음 쓰는 중", icon: "calendarCheck", color: "#15803d", href: q(monday, "list") },
    { label: "끝나지 않은 일", n: log ? log.rows.filter((r) => r.pct < 100).length : last ? last.rows.filter((r) => r.pct < 100).length : 0, unit: "건", sub: "진행률 100% 아닌 업무", icon: "gauge", color: "#e84340", href: q(monday, "me") },
  ];

  return (
    <div className="ud">
      <header className="u-hello ar noprint" style={{ ["--c" as string]: "#6d28d9" }}>
        <span className="u-date"><Link href="/misc">기타</Link> › 주간업무일지</span>
        <h1>주간업무일지 <mark>{title}</mark></h1>
        <p>{range} · 왼쪽 줄을 체크하면 오른쪽 일지에 바로 들어갑니다. 저장한 일지는 대시보드에서 통계로 모아 봅니다.</p>
        <span className="u-cover" aria-hidden>📓</span>
        <div className="u-note"><b>작성 요령</b>끝낸 일은 체크 · 안 끝난 일은 다음 주로 이어짐 · 확인한 뒤 저장</div>
      </header>
      <div className="noprint"><Kpis items={kpis} /></div>

      <div className="wk-nav noprint">
        <Link className="fd-btn" href={q(addDays(monday, -7))}>‹ 지난주</Link>
        <b>{title}</b><span className="muted">{range}</span>
        <Link className="fd-btn" href={q(addDays(monday, 7))}>다음 주 ›</Link>
        {monday !== thisMon && <Link className="fd-btn sm" href={q(thisMon)}>이번 주</Link>}
        <input type="date" form="wk-go" name="w" defaultValue={monday} aria-label="주 고르기" />
        <form id="wk-go" action="/misc/weekly">{view !== "me" && <input type="hidden" name="view" value={view} />}<button className="fd-btn sm">이동</button></form>
        <span className="sp" />
        <div className="u-tabs">
          {([["me", "✏️ 내 일지"], ["stats", "📊 대시보드"], ["board", "🗃️ 카드 보드"], ["lights", "🚦 신호등 보드"], ["cards", "🗂 업무 카드"], ["team", "👥 팀 모아보기"], ["list", "🗂️ 지난 일지"]] as const).map(([v, t]) => <Link key={v} href={q(monday, v)} className={`tab${view === v ? " on" : ""}`}>{t}</Link>)}
        </div>
      </div>

      {(view === "me" || view === "board") && <MyWeek me={me} monday={monday} title={title} range={range} log={log} last={last} board={view === "board"} />}
      {view === "stats" && <Dash me={me} monday={monday} title={title} range={range} log={log} last={last} mine={mine} />}
      {(view === "board" || view === "lights" || view === "cards") && <WorkViews me={me} view={view} monday={monday} title={title} range={range} />}

      {view === "team" && (
        <div className="u-grid">
          <Win en="TEAM" ko={`${title} 팀 주간업무일지 · ${thisWeekLogs.length}/${team.length}명 작성`} className="s12">
            <div className="fd-btns noprint" style={{ justifyContent: "flex-start", marginBottom: 10 }}>
              <PrintButton label="🖨️ 팀 일지 인쇄" />
              <a className="fd-btn" href={`/api/misc/weekly?w=${monday}&who=team`}>📊 엑셀로 내려받기</a>
            </div>
            {team.map((p) => {
              const l = thisWeekLogs.find((x) => x.uid === p.id)?.log;
              return l ? <WeekPrint key={p.id} screen title={title} range={range} name={p.name} rows={l.rows} issue={l.issue} request={l.request} />
                : <p key={p.id} className="wk-none">📭 <b>{p.name}</b> — {title} 일지를 아직 쓰지 않았습니다.</p>;
            })}
          </Win>
        </div>
      )}

      {view === "list" && (
        <div className="u-grid">
          <Win en="ARCHIVE" ko="내 지난 일지" className="s7">
            {mine.length ? (
              <ul className="u-ev">{mine.map(({ monday: m, log: l }) => (
                <li key={m}><Link href={q(m, "me")}>
                  <span className="dt">{md(m)}</span>
                  <span className="tt"><b>{weekTitle(m)} · {l.rows.map((r) => r.task).filter(Boolean).slice(0, 3).join(", ") || "내용 없음"}</b><small>{weekRange(m)} · {l.rows.length}건 · 저장 {l.updatedAt.slice(5, 16)}</small></span>
                  <span className="fd-tag b">{logAvg(l)}%</span><span />
                </Link></li>
              ))}</ul>
            ) : <p className="muted">아직 쓴 일지가 없습니다.</p>}
          </Win>
          <Win en="TEAM GRID" ko="최근 8주 팀 작성 현황" className="s5">
            <TeamGrid team={team} logs={logs} weeks={Array.from({ length: 8 }, (_, i) => addDays(thisMon, -7 * i))} />
          </Win>
        </div>
      )}
    </div>
  );
}

type Me = Awaited<ReturnType<typeof requireUser>>;

/** 신호등 보드(시안 K) · 업무 카드(시안 L) · 업무 일정표(시안 M) — 2026-12-22. 이번 주(또는 고른 주) 내 업무 카드로 만든다 */
async function WorkViews({ me, view, monday, title, range }: { me: Me; view: "board" | "lights" | "cards"; monday: string; title: string; range: string }) {
  const today = todayKst();
  // 고른 주 기준: 지난주를 보면 그 주 금요일을 '오늘'로 보고 계산
  const base = monday === mondayOf(today) ? today : addDays(monday, 4);
  const w = await myWork(me.id, me.name, base);
  const head = (
    <div className="wv-head"><div><b>{view === "lights" ? "업무 신호등 보드" : "업무 카드"}</b><small>{me.name} · {title} ({range})</small></div>
      <span className="noprint"><PrintButton label="🖨️ 인쇄·PDF" /></span></div>
  );
  return (
    <div className={`u-grid wv${view === "board" ? " noprint" : ""}`}>
      {view === "lights" && <div className="s12 wv-wrap"><LightBoard tracks={w.tracks} cards={w.cards} today={base} head={head} /></div>}
      {view === "cards" && <div className="s12 wv-wrap"><MiniCards tracks={w.tracks} cards={w.cards} today={base} head={head} /></div>}
      <Win en="TIMELINE" ko={`업무 일정표 · 시작 ~ 기한, 색칠 = 진행률`} more={["중간 보고 쓰기", "/misc/midrep"]} className={`s12${view === "board" ? "" : " noprint"}`}>
        <WorkGantt tracks={w.tracks} today={base} />
      </Win>
    </div>
  );
}
type Log = Awaited<ReturnType<typeof loadLog>>;

/** 내 일지 (체크형) · 카드 보드 (2026-12-07). 이번 주 일지가 없으면 지난주 진행중 카드를 이어 받는다. 둘 다 같은 카드를 고친다. */
async function MyWeek({ me, monday, title, range, log, last, board }: { me: Me; monday: string; title: string; range: string; log: Log; last: Log; board: boolean }) {
  const today = todayKst();
  if (!board) {
    const cfg = await loadWkCfg(me.id, me.name);
    const { cards, carried } = cardsOfWeek(log, last, cfg.secs, sid);
    const thisMon = mondayOf(today);
    return (
      <WeekSheet key={monday} monday={monday} title={title} name={me.name} today={today} secs={cfg.secs} cards0={cards} carried={carried}
        daily={log?.daily ?? []} issue={log?.issue ?? ""} request={log?.request ?? ""} remark0={log?.remark ?? ""} skip0={log?.calSkip ?? []} saved={log?.updatedAt ?? ""} savedAuto={!!log?.auto}
        calendar={ownsCalendar(me.loginId)} auto={monday === thisMon || (!log && monday === addDays(thisMon, -7))} />
    );
  }
  const [cfg, plans, hits] = await Promise.all([loadWkCfg(me.id, me.name), loadPlans(me.id), procHits(me, today)]);
  const { cards, carried } = cardsOfWeek(log, last, cfg.secs, sid);
  return (
    <Board monday={monday} title={title} range={range} name={me.name} today={today} cards0={cards} carried={carried}
      daily0={log?.daily ?? []} issue0={log?.issue ?? ""} request0={log?.request ?? ""} remark0={log?.remark ?? ""} saved={log?.updatedAt ?? ""}
      cfg0={cfg} hits={hits} plans={plans} key={monday} />
  );
}

/** 대시보드 (시안 F+C): 이번 주 통계 + 기간 집계. 저장한 일지로 만든다 */
async function Dash({ me, monday, title, range, log, last, mine }: { me: Me; monday: string; title: string; range: string; log: Log; last: Log; mine: Awaited<ReturnType<typeof logsOf>> }) {
  const { secs } = await loadWkCfg(me.id, me.name);
  const { cards } = cardsOfWeek(log, last, secs, sid);
  const sheet = sheetOf(cards, secs, monday);
  return <WeekDash key={monday} monday={monday} title={title} range={range} name={me.name} today={todayKst()} saved={!!log}
    stat={weekStat(cards, log?.daily ?? [], monday, secs)} done={sheet.done} next={sheet.next} rows={weekRows(mine, secs)} secs={secs} />;
}

/** 기한·진행률 후보: 사이트에서 기한이 있는 행정절차·일정을 모은다 (지난 30일 ~ 앞으로 120일).
 *  입찰(단계 → 진행률) · 지원사업(단계 → 진행률) · 업무협조(상태 → 진행률) · 개인일정 · 그 밖의 대장 기한·만기(할 일 모음) */
async function procHits(me: Me, today: string): Promise<ProcHit[]> {
  const from = addDays(today, -30), to = addDays(today, 120);
  const inRange = (d?: string) => !!d && d.slice(0, 10) >= from && d.slice(0, 10) <= to;
  const admin = me.role === "관리자";
  const [coops, plans, rows, bids, tds] = await Promise.all([loadCoops(), loadPlans(me.id), admin ? allRows() : Promise.resolve([]),
    canBid(me) ? loadBids() : Promise.resolve([]), todos(admin).catch(() => [])]);
  const out: ProcHit[] = [];
  const BID_PCT: Record<string, number> = { "검토 중": 10, "참여 결정": 20, "서류 준비": 30, "투찰 완료": 50, 개찰: 65, 낙찰: 80, 계약: 100 };
  for (const b of bids) {
    if (b.stage === "새 공고" || b.stage === "불참") continue;
    for (const [k, label] of DATE_KEYS) {
      const d = b.dates[k];
      if (inRange(d)) out.push({ title: `${b.name} · ${label.split(" (")[0]}`, from: "입찰관리", due: d!.slice(0, 10), pct: BID_PCT[b.stage] ?? (DONE_STAGES.includes(b.stage) ? 100 : STAGES.indexOf(b.stage) * 8), step: b.stage, href: `/bid/item?id=${b.id}` });
    }
  }
  for (const r of rows) {
    if (r.book !== "grants") continue;
    const d = r.data as Record<string, string>;
    if (GRANT_DONE.includes(d.folder ?? "")) continue;
    const stg = currentStage(d), pct = stagePercent(stg), step = stageOf(stg)?.label ?? "";
    if (inRange(d.nextAt)) out.push({ title: `${d.name} · ${d.next || "다음 할 일"}`, from: "지원사업", due: d.nextAt, pct, step, href: `/ga/grants/item?id=${r.id}` });
    if (inRange(d.to)) out.push({ title: `${d.name} · 사업 종료`, from: "지원사업", due: d.to, pct, step, href: `/ga/grants/item?id=${r.id}` });
  }
  const COOP_PCT: Record<string, number> = { 접수: 10, "진행 중": 50, "회신 대기": 70, 완료: 100, 보류: 0 };
  for (const c of coops) if (inRange(c.due) && c.status !== "보류") out.push({ title: `[${c.dept}] ${c.title}`, from: "업무협조", due: c.due, pct: COOP_PCT[c.status] ?? null, step: c.status, href: `/misc/coop?id=${c.id}` });
  for (const p of plans) for (const h of occurrences(p, today, addDays(today, 60)).filter((x) => x.day === x.start).slice(0, 4)) {
    if (p.kind !== "개인") out.push({ title: p.title, from: `개인일정 · ${p.kind}`, due: h.day, pct: null, step: "", href: `/misc/plan?d=${h.day}` });
  }
  for (const t of tds) {
    if (t.left === null || ["/bid", "/misc/coop", "/misc/plan"].includes(t.icon) || t.href.includes("grants")) continue;
    const due = addDays(today, t.left);
    if (inRange(due)) out.push({ title: t.title, from: t.sub.split(" · ")[0], due, pct: null, step: "", href: t.href });
  }
  const seen = new Set<string>();
  return out.filter((h) => { const k = `${h.title}|${h.due}`; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 400);
}

function TeamGrid({ team, logs, weeks }: { team: { id: string; name: string }[]; logs: { uid: string; monday: string; log: { rows: WRow[] } }[]; weeks: string[] }) {
  return (
    <table className="wk-grid">
      <thead><tr><th>주</th>{team.map((p) => <th key={p.id}>{p.name}</th>)}</tr></thead>
      <tbody>{weeks.map((w) => (
        <tr key={w}><th><Link href={`/misc/weekly?w=${w}&view=team`}>{weekTitle(w)}</Link></th>
          {team.map((p) => {
            const l = logs.find((x) => x.uid === p.id && x.monday === w)?.log;
            return <td key={p.id}>{l ? <span className="fd-tag g">{l.rows.length}건</span> : <span className="fd-tag k">—</span>}</td>;
          })}
        </tr>
      ))}</tbody>
    </table>
  );
}
