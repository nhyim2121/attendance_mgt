/** 일일 현황 (2026-12-01 출퇴근 현황 + 근태 보고서를 하나로): 맨 위에서 캡스 파일을 올리면 바로 집계되고,
 *  [출퇴근 현황] 탭에서 부서별 출근 현황을 보면서 보고서를 쓰고 이미지·메일로 보낸다. */
import { SnackHost } from "@/components/ux/Kit";
import type { SearchParams } from "@/lib/인사노무/data";
import ReportView from "../report/ReportView";

export const metadata = { title: "일일 현황 · 근태관리통합시스템" };

export default async function DailyPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <SnackHost><div className="ux-page"><ReportView sp={await searchParams} /></div></SnackHost>;
}
