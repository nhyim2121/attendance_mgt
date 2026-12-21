/** 업무공유 현황 (2026-12-21, 시안 F = C 통합 칸반 중심 + B 상태 도넛·부서별 업무협조 + E 한 줄 브리핑·부서별 현황).
 *  타부서 업무협조 · 주간업무일지 · 데일리 보드 업무·리마인더를 한 보드에. ?w=YYYY-MM-DD 로 주를 바꾼다.
 *  인쇄·PDF는 A4 가로 한 장 (PrintFit). 관리자만. */
import Link from "next/link";
import PageHead from "@/components/대시/PageHead";
import { requireAdminPage } from "@/lib/auth";
import { addDays, todayKst } from "@/lib/time";
import { loadShare } from "@/lib/기타/share";
import { mondayOf } from "@/lib/기타/work";
import ShareBoard from "./ShareBoard";
import "../../../../u-share.css";

export const metadata = { title: "업무공유 현황 · 통합관리시스템" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const thisMon = mondayOf(todayKst());
  const monday = sp.w && /^\d{4}-\d{2}-\d{2}$/.test(sp.w) ? mondayOf(sp.w) : thisMon;
  const data = await loadShare(monday);
  const wk = (m: string) => (m === thisMon ? "/misc/share" : `/misc/share?w=${m}`);

  return (
    <div className="home sh">
      <PageHead href="/misc/share" title="업무공유 현황" mark={`${data.title} (${data.range})`}
        desc="타부서 업무협조 · 주간업무일지 · 데일리 보드 업무·리마인더를 한 보드에 모아 진행 상황을 봅니다. 인쇄하면 A4 가로 한 장.">
        <nav className="sh-weeks noprint" aria-label="주 고르기">
          <Link href={wk(addDays(monday, -7))}>‹ 지난주</Link>
          {monday !== thisMon && <Link href="/misc/share" className="now">이번 주</Link>}
          <Link href={wk(addDays(monday, 7))}>다음 주 ›</Link>
        </nav>
      </PageHead>
      <ShareBoard data={data} />
    </div>
  );
}
