/** 업무공유 현황 (2026-12-21 시안 F 적용): 타부서 업무협조 · 주간업무일지 카드 · 데일리 보드 업무(프로젝트)·리마인더를
 *  한 모양(ShareItem)으로 모아 칸반(시작 전 / 진행 중 / 대기 / 완료) · 상태 · 부서별로 정리한다. 서버 전용. */
import "server-only";
import { addDays, daysBetween, todayKst } from "../time";
import { loadDaily, loadReminders } from "./daily";
import { cardsFromRows, DEFAULT_SECS, guessSec, type WCard } from "./weekly";
import { weekRange, weekTitle } from "./work";
import { allLogs, loadCoops, people } from "./workStore";

import { SHARE_ST, type ShareData, type ShareItem, type ShareRem, type ShareSrc, type ShareSt } from "./shareKinds";
export { SHARE_ST, type ShareData, type ShareItem, type ShareRem, type ShareSrc, type ShareSt };

/** 주간업무 구분 → 부서 (관리팀 일은 '관리', 품질·구매·영업·생산에 걸친 일은 그 부서) */
const SEC_DEPT: Record<string, string> = { "구매·자재": "구매", "영업·입찰": "영업", "품질·인증": "품질", "안전·환경": "생산" };
const deptOfSec = (sec: string) => SEC_DEPT[sec] ?? "관리";
const COOP_PCT: Record<string, number> = { 접수: 0, "진행 중": 50, "회신 대기": 70, 완료: 100, 보류: 0 };
const COOP_ST: Record<string, ShareSt> = { 접수: "시작 전", "진행 중": "진행 중", "회신 대기": "대기", 보류: "대기", 완료: "완료" };
const WEEK_ST: Record<string, ShareSt> = { 진행중: "진행 중", 완료: "완료", "보류/취소": "대기" };

export async function loadShare(monday: string): Promise<ShareData> {
  const today = todayKst();
  const sunday = addDays(monday, 6);
  const [coops, logs, team, rems] = await Promise.all([loadCoops(), allLogs(), people(), loadReminders()]);
  const dailies = await Promise.all(team.map(async (p) => ({ p, d: await loadDaily(p.id) })));
  const nameOf = (uid: string) => team.find((p) => p.id === uid)?.name ?? "";
  const items: ShareItem[] = [];
  const left = (due: string) => (due ? daysBetween(today, due) : null);
  const push = (x: Omit<ShareItem, "left" | "late">) => {
    const l = left(x.due);
    items.push({ ...x, left: l, late: x.st !== "완료" && l !== null && l < 0 });
  };

  // 1) 타부서 업무협조: 열린 것 + 보류 + 이번 주(고른 주)에 끝낸 것
  for (const c of coops) {
    if (c.status === "완료" && !(c.doneAt >= monday && c.doneAt <= sunday)) continue;
    if (c.asked > sunday) continue;
    push({
      id: `coop:${c.id}`, src: "coop", title: c.title, who: c.owner, dept: c.dept || "기타", raw: c.status, st: COOP_ST[c.status] ?? "진행 중",
      pct: COOP_PCT[c.status] ?? 0, from: c.asked, due: c.due, urgent: c.prio === "긴급", dir: c.dir,
      sub: `${c.dir === "받은 요청" ? "받은 요청" : "보낸 요청"}${c.partner ? ` · ${c.dept} ${c.partner}` : ""}`, href: `/misc/coop?id=${c.id}`,
    });
  }

  // 2) 주간업무일지 카드: 사람마다 그 주 일지, 없으면 가장 최근 일지에서 진행 중인 카드를 이어서
  for (const p of team) {
    const mine = logs.filter((l) => l.uid === p.id && l.monday <= monday).sort((a, b) => b.monday.localeCompare(a.monday));
    const cur = mine[0];
    if (!cur) continue;
    const same = cur.monday === monday;
    const cards: WCard[] = (cur.log.cards?.length ? cur.log.cards : cardsFromRows(cur.log.rows, DEFAULT_SECS))
      .filter((c) => c.title.trim() && (same || c.status === "진행중"));
    const who = cur.log.name || p.name;
    for (const c of cards) {
      const st = WEEK_ST[c.status] ?? "진행 중";
      const sub = c.next[0] ? `다음: ${c.next[0]}` : c.plan[0] ? `할 일: ${c.plan[0]}` : c.step ? `단계: ${c.step}` : "";
      push({
        id: `week:${p.id}:${c.id}`, src: "week", title: c.title, who, dept: deptOfSec(c.sec), raw: c.status, st,
        pct: st === "완료" ? 100 : c.pct, from: cur.monday, due: c.due, urgent: false,
        sub: same ? sub : `지난 일지(${weekTitle(cur.monday)})에서 이어짐${sub ? ` · ${sub}` : ""}`, href: `/misc/weekly?w=${monday}`,
      });
    }
  }

  // 3) 데일리 보드 업무(프로젝트): 끝나지 않은 것 + 기한이 이번 주 이후인 완료
  for (const { p, d } of dailies) {
    for (const pr of d.projects) {
      if (!pr.name.trim()) continue;
      if (pr.status === "완료" && pr.to && pr.to < monday) continue;
      if (pr.from && pr.from > addDays(sunday, 28)) continue; // 한참 뒤에 시작할 일은 빼기
      push({
        id: `proj:${p.id}:${pr.id}`, src: "proj", title: pr.name, who: nameOf(p.id), dept: deptOfSec(guessSec(`${pr.area} ${pr.name}`, DEFAULT_SECS)),
        raw: pr.status, st: pr.status, pct: pr.status === "완료" ? 100 : pr.pct, from: pr.from, due: pr.to, urgent: pr.star >= 3 && pr.status !== "완료",
        sub: pr.next ? `다음: ${pr.next}` : pr.area, href: "/misc/board?tab=work",
      });
    }
  }

  // 리마인더: 그 주에 걸쳐 있는 것 (고정 먼저)
  const reminders: ShareRem[] = rems
    .filter((r) => (!r.from || r.from <= sunday) && (!r.to || r.to >= monday))
    .sort((a, b) => Number(b.pin) - Number(a.pin) || (b.from || "").localeCompare(a.from || ""))
    .map((r) => ({ id: r.id, title: r.title, kind: r.kind || "공지", from: r.from, to: r.to, read: r.read.length, all: team.length, pin: r.pin }));

  return { monday, title: weekTitle(monday), range: weekRange(monday), today, items, reminders };
}
