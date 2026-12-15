/** 통합 대시보드 (2026-12-13 재배치): 업무를 쓰고 확인하는 칸이 맨 앞, 영역별 대시보드는 오른쪽에 한눈에.
 *  왼쪽 = ① 내 업무: 오늘 할 일(데일리 체크 보드) · 업무 체크리스트 · 이번 주 업무일지 · 업무협조·오늘 일정 · 할 일 4칸 · 메모
 *          ② 이번 주 기한 · 휴가·출장 주간 달력 · 다가오는 일정 · PC 보안점검 · 전체 메뉴
 *  오른쪽 = 인사노무 · 총무 · 환경안전보건 · 인증 · 기타 요약 (볼 수 있는 영역만) + 바로가기 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Link from "next/link";
import { LinksCard, MemoCard, Todo4Card, TodoCard } from "@/components/대시/client";
import { noteOf, schedOf, splitTodos } from "@/components/대시/common";
import Glance, { type GlanceArea } from "@/components/대시/Glance";
import { Card, Hello, MenuLists, type SecItem, Security, Schedule, WeekLeaves, Win } from "@/components/대시/parts";
import { toViews } from "@/components/대시/views";
import { readableAreas, requireUser } from "@/lib/auth";
import { bookStats, ddayText, hrSnap, todos, WEEK_WARN } from "@/lib/대시/data";
import { loadLinks } from "@/lib/대시/links";
import { menuFor } from "@/lib/대시/menu";
import { loadMemos, loadTodo4 } from "@/lib/대시/notes";
import { loadBooks } from "@/lib/대장/store";
import { alertsOf, loadItems } from "@/lib/인증/cert";
import { addDays, daysBetween, todayKst } from "@/lib/time";
import { startOf } from "@/lib/기타/checks";
import { loadChecks } from "@/lib/기타/checksStore";
import { dayView, loadDaily } from "@/lib/기타/daily";
import { coopLeft, isOpen, logAvg, mondayOf, occurrences, timeText, weekTitle } from "@/lib/기타/work";
import { allLogs, loadCoops, loadPlans } from "@/lib/기타/workStore";
import { TodayMini } from "./(misc)/misc/board/BoardClient";

export const metadata = { title: "통합 대시보드 · 통합관리시스템" };
const ST = ["○", "◐", "●"];

export default async function HubPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const admin = user.role === "관리자";
  const areas = await readableAreas(user);
  const denied = (await searchParams).denied; // 권한 없는 영역에서 돌아온 경우 (proxy.ts)
  const today = todayKst();
  const mon = mondayOf(today);
  const menu = menuFor(admin, areas);
  const can = (k: string) => menu.some((a) => a.key === k);
  const [hr, list, links, t4, memos, daily, checks, logs, coops, plans] = await Promise.all([
    hrSnap(), todos(admin), loadLinks("all"), loadTodo4(user.id), loadMemos(user.id), loadDaily(user.id),
    loadChecks(user.id), allLogs(), loadCoops(), loadPlans(user.id),
  ]);
  const todayBoard = dayView(daily, today, list.filter((t) => t.left !== null && t.left <= 7).slice(0, 8).map((t) => ({ id: `sys:${t.href}`, text: t.title, sub: t.sub, href: t.href, left: t.left! })));
  const { week, later } = splitTodos(list);

  // ---- 내 업무 요약
  const st = startOf(checks, today);
  const top3 = st.top3.filter((t) => t.text.trim());
  const carried = st.carried.filter((c) => !c.done && c.text.trim());
  const reqOpen = checks.reqs.filter((r) => !r.done);
  const waiting = reqOpen.filter((r) => r.sent);
  const ordersToday = checks.orders.filter((o) => o.day === today);
  const mine = logs.find((l) => l.uid === user.id && l.monday === mon)?.log;
  const openCoops = coops.filter(isOpen).map((c) => ({ c, left: coopLeft(c, today) })).sort((a, b) => (a.left ?? 9999) - (b.left ?? 9999));
  const todayPlans = plans.flatMap((p) => occurrences(p, today, today)).sort((a, b) => (a.p.from || "00").localeCompare(b.p.from || "00"));

  // ---- 영역별 한눈에
  const near = (area: string, days = 30) => list.filter((t) => t.area === area && t.left !== null && t.left <= days);
  const nearNote = (area: string): GlanceArea["note"] => {
    const t = list.find((x) => x.area === area && x.left !== null);
    return t ? { text: `${ddayText(t.left)} · ${t.title}`, href: t.href, tone: t.left! <= 7 ? "r" : t.left! <= 30 ? "o" : "" } : undefined;
  };
  const sumBooks = async (a: "ga" | "ehs") => (await bookStats(a)).reduce((s, b) => ({ open: s.open + b.open, alerts: s.alerts + b.alerts }), { open: 0, alerts: 0 });
  const glance: GlanceArea[] = [];
  const meta = (k: string) => { const a = menu.find((x) => x.key === k)!; return { key: k, label: a.no ? `${a.no} ${a.label}` : a.label, en: a.en, color: a.color, href: a.dash }; };
  if (can("ga")) {
    const b = await sumBooks("ga");
    const docs = list.filter((t) => t.area === "ga" && t.cat === "문서");
    glance.push({ ...meta("ga"), stats: [
      { label: "처리 중 문서", n: docs.length, unit: "건", warn: docs.length > 0, href: "/ga/mail?open=1" },
      { label: "30일 안 기한", n: near("ga").length, unit: "건", warn: near("ga", 7).length > 0 },
      { label: "진행 중 대장", n: b.open, unit: "건" },
      { label: "대장 알림", n: b.alerts, unit: "건", warn: b.alerts > 0 },
    ], note: nearNote("ga") });
  }
  if (can("hr")) glance.push({ ...meta("hr"), stats: [
    { label: "오늘 출근", n: hr.present, unit: `/${hr.staff}`, href: `/daily?day=${today}` },
    { label: "지각·미출근", n: `${hr.late}·${hr.absent}`, warn: hr.late + hr.absent > 0, href: `/daily?day=${today}` },
    { label: "오늘 휴가", n: hr.leave, unit: "명", href: "/leave/status" },
    { label: `주 ${WEEK_WARN}h↑`, n: hr.near.length, unit: "명", warn: hr.near.length > 0, href: "/attendance?p=week" },
  ], note: { text: `연차 사용률 ${hr.usedRate}% · 잔여 ${hr.remain}일`, href: "/leave/status" } });
  if (can("ehs")) {
    const [b, inj] = await Promise.all([sumBooks("ehs"), loadBooks(["injuries"])]);
    const last = inj.map((r) => r.day).filter((d): d is string => !!d && d <= today).sort().at(-1);
    glance.push({ ...meta("ehs"), stats: [
      { label: "무재해", n: last ? daysBetween(last, today) : "—", unit: last ? "일째" : "", href: "/hr/b/injuries" },
      { label: "30일 안 기한", n: near("ehs").length, unit: "건", warn: near("ehs", 7).length > 0 },
      { label: "진행 중 대장", n: b.open, unit: "건" },
      { label: "대장 알림", n: b.alerts, unit: "건", warn: b.alerts > 0 },
    ], note: nearNote("ehs") });
  }
  if (can("plan")) { // 06 경영기획·지원 › 인증
    const items = await loadItems();
    const al = items.flatMap((c) => alertsOf(c, today).map((a) => ({ c, a }))).sort((x, y) => x.a.left - y.a.left);
    const exp = al.filter(({ a }) => a.kind === "만료" && a.left <= 30);
    glance.push({ ...meta("plan"), stats: [
      { label: "유효한 인증", n: items.filter((c) => c.status === "유효").length, unit: "개", href: "/cert" },
      { label: "90일 안 일정", n: al.length, unit: "건", warn: al.length > 0, href: "/cert" },
      { label: "만료 임박", n: exp.length, unit: "개", warn: exp.length > 0, href: "/cert" },
      { label: "진행 중", n: items.filter((c) => c.status === "진행 중").length, unit: "건", href: "/cert" },
    ], note: al[0] ? { text: `${ddayText(al[0].a.left)} · ${al[0].c.name} ${al[0].a.label}`, href: "/cert", tone: al[0].a.left <= 7 ? "r" : al[0].a.left <= 30 ? "o" : "" } : undefined });
  }
  if (can("misc")) {
    const late = openCoops.filter((x) => x.left !== null && x.left < 0);
    glance.push({ ...meta("misc"), stats: [
      { label: "업무협조 진행", n: openCoops.length, unit: "건", href: "/misc/coop" },
      { label: "기한 지난 협조", n: late.length, unit: "건", warn: late.length > 0, href: "/misc/coop" },
      { label: "오늘 일정", n: todayPlans.length, unit: "건", href: `/misc/plan?d=${today}` },
      { label: "내 일지", n: mine ? `${logAvg(mine)}` : "-", unit: mine ? "%" : "", warn: !mine && today >= addDays(mon, 3), href: "/misc/weekly" },
    ] });
  }

  // PC 보안점검 결과 (PC를 켤 때 자동실행/security-check.mjs가 남김, 관리자만 보임)
  let sec: { at: string; items: SecItem[] } | null = null;
  if (admin) {
    try { sec = JSON.parse(readFileSync(join(process.cwd(), "데이터", "logs", "security-latest.json"), "utf8")); } catch { sec = null; }
  }

  return (
    <div className="ud">
      {denied && <div className="msg warn">이 계정은 그 업무 영역을 볼 권한이 없습니다. 필요하면 관리자에게 권한을 요청하세요.</div>}
      <Hello today={today} name={user.name} todo={week.length} note={noteOf(week)} />
      <div className="hm-split">
        <div className="hm-main">
          <h2 className="gl-h">내 업무 <small>쓰고 확인하기</small></h2>
          <div className="u-grid">
            <div className="s6 u-col"><TodayMini today={today} info={todayBoard} /></div>
            <Win en="CHECK" ko="업무 체크리스트" more={["열기", "/misc/checks"]} className="s6">
              <div className="hm-ck">
                <Link href="/misc/checks?tab=start" className="hm-pill">넘어온 일 <b>{carried.length}</b></Link>
                <Link href="/misc/checks?tab=order" className="hm-pill">오늘 지시 <b>{ordersToday.length}</b></Link>
                <Link href="/misc/checks?tab=req" className="hm-pill">요청 남음 <b>{reqOpen.length}</b></Link>
                <Link href="/misc/checks?tab=end" className={`hm-pill${waiting.length ? " w" : ""}`}>답 기다림 <b>{waiting.length}</b></Link>
              </div>
              <p className="hm-lab">오늘 딱 3개만</p>
              {top3.length ? <ol className="hm-top">{top3.map((t, i) => <li key={i} className={t.st === 2 ? "done" : ""}><span>{ST[t.st]}</span>{t.text}</li>)}</ol>
                : <p className="fd-empty">아직 안 정했어요. <Link href="/misc/checks?tab=start">출근 체크에서 3개 고르기 ›</Link></p>}
              {carried.length > 0 && <p className="hm-sub">→ {carried.slice(0, 3).map((c) => c.text).join(" · ")}{carried.length > 3 ? ` 외 ${carried.length - 3}` : ""}</p>}
            </Win>
            <Win en="WEEKLY" ko={`${weekTitle(mon)} 주간업무일지`} more={[mine ? "일지 보기" : "일지 쓰기", "/misc/weekly"]} className="s6">
              {mine ? <>
                <div className="db-prog"><div><span style={{ width: `${logAvg(mine)}%` }} className={logAvg(mine) >= 100 ? "ok" : ""} /></div><b>{logAvg(mine)}%</b></div>
                <ul className="hm-list">{mine.rows.slice(0, 5).map((r) => <li key={r.id}><em>{r.cat}</em><span>{r.task || r.done}</span><b>{r.pct}%</b></li>)}</ul>
                {mine.rows.length > 5 && <p className="hm-sub">… 업무 {mine.rows.length - 5}건 더</p>}
              </> : <p className="fd-empty">이번 주 일지를 아직 안 썼어요. 지난주 계획이 기다리고 있어요. <Link href="/misc/weekly">쓰러 가기 ›</Link></p>}
            </Win>
            <Win en="TODAY" ko="오늘 일정 · 업무협조" more={["협조", "/misc/coop"]} className="s6">
              <p className="hm-lab">오늘 일정</p>
              {todayPlans.length ? <ul className="hm-list">{todayPlans.slice(0, 4).map((h) => <li key={h.p.id}><em>{timeText(h.p)}</em><span>{h.p.title}</span></li>)}</ul> : <p className="fd-empty">오늘 일정이 없습니다. <Link href={`/misc/plan?d=${today}`}>일정 넣기 ›</Link></p>}
              <p className="hm-lab">업무협조 진행 중</p>
              {openCoops.length ? <ul className="hm-list">{openCoops.slice(0, 4).map(({ c, left }) => <li key={c.id}><em>{c.dept}</em><span>{c.title}</span><b className={left !== null && left < 0 ? "r" : ""}>{left === null ? c.status : ddayText(left)}</b></li>)}</ul> : <p className="fd-empty">진행 중인 협조가 없습니다.</p>}
            </Win>
            <div className="s6 u-col"><Todo4Card items={t4} /></div>
            <div className="s6 u-col"><MemoCard items={memos} /></div>
            <div className="s6 u-col"><TodoCard items={toViews(week)} className="s12" /></div>
            <Card en="LEAVE" title="이번 주 휴가·출장" more={["캘린더", "/leave/calendar"]} className="s6"><WeekLeaves items={hr.weekLeaves} today={today} /></Card>
            <Card en="SCHEDULE" title="다가오는 일정 · 8~90일" className="s12"><Schedule items={schedOf(later, today)} /></Card>
            {sec && <Card en="SECURITY" title="PC 보안점검 (PC를 켤 때 자동)" more={["점검 기록", "/it/b/seccheck"]} className="s12"><Security at={sec.at} items={sec.items} /></Card>}
            <Win en="MENU" ko="업무 영역 전체 메뉴" className="s12"><MenuLists areas={menu} /></Win>
          </div>
        </div>
        <aside className="hm-side">
          <Glance areas={glance} />
          <LinksCard scope="all" links={links} className="s12" />
        </aside>
      </div>
      {!hr.ok && <p className="fd-empty">캡스 기록이 아직 없습니다. <Link href="/upload">데이터 관리</Link>에서 올리면 근태 숫자가 채워집니다.</p>}
    </div>
  );
}
