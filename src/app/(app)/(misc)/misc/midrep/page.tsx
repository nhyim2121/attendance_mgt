/** 업무 중간 보고 (2026-12-22): 진행 중인 업무 여러 건을 한 번에 직속 차장·대표님께 보고.
 *  주간업무일지 카드에서 채우고, 대시보드(가로 A4 한 장) · 종합표(A4 한 장) · 업무 일정표 · 업무별 한 장씩으로 인쇄. ?d=YYYY-MM-DD 로 지난 보고 보기. */
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { draftReport } from "@/lib/기타/midrep";
import { loadMidReps, myWork } from "@/lib/기타/midStore";
import { dayLabel, todayKst } from "@/lib/time";
import MidRepView from "./MidRep";

export const metadata = { title: "업무 중간 보고 · 통합관리시스템" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireUser();
  const sp = await searchParams;
  const today = todayKst();
  const [reps, work] = await Promise.all([loadMidReps(me.id), myWork(me.id, me.name, today)]);
  const day = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) && reps.some((r) => r.day === sp.d) ? sp.d : today;
  const saved = reps.find((r) => r.day === day) ?? null;
  const last = reps.find((r) => r.day < day) ?? null;
  // 지난 보고를 볼 때는 그때 저장한 그대로 (새 카드를 덧붙이지 않음)
  const rep = day === today ? draftReport(work.tracks, work.cards, saved, last, today, me.name) : saved!;

  return (
    <div className="ud">
      <header className="u-hello ar noprint" style={{ ["--c" as string]: "#6d28d9" }}>
        <span className="u-date"><Link href="/misc">기타</Link> › 업무 중간 보고</span>
        <h1>업무 중간 보고 <mark>{day === today ? "오늘" : dayLabel(day)}</mark></h1>
        <p>진행 중인 업무를 한 번에 정리해 직속 차장·대표님께 보고합니다. 주간업무일지 카드에서 자동으로 채우고, 업무마다 상태·한 줄 요약·결정 요청만 더 적으면 됩니다.</p>
        <span className="u-cover" aria-hidden>📑</span>
        <div className="u-note"><b>보고 순서</b>대시보드 한 장으로 전체를 보여 드리고 → 결정 부탁 → 필요한 업무만 한 장씩 펼쳐 설명{last ? <small>지난 보고 {dayLabel(last.day)}</small> : null}</div>
      </header>
      <MidRepView key={day} today={today} rep0={rep} last={last} past={reps.map((r) => ({ day: r.day, n: r.items.filter((i) => i.on).length }))} daily={work.daily} />
    </div>
  );
}
