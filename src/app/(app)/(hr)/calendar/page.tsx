/** 근태 캘린더 (2026-12-01 휴일·연장 달력과 합침): 출장·외근·교육 + 휴일근무·연장근무를 한 달력에. 날짜를 누르면 옆에 그날 명단.
 *  휴일·연장은 영업팀(임택권)·생산팀·품질팀(+직원 추가)은 근태 기록으로, 그 밖의 직원은 보고서·하이웍스에 적힌 것만 보인다. */
import { Suspense } from "react";
import { ParamSelect } from "@/components/ParamControls";
import PrintButton from "@/components/PrintButton";
import { UxHead } from "@/components/ux/Kit";
import { ATT_MENU } from "@/lib/인사노무/attMenu";
import { calItems } from "@/lib/인사노무/calItems";
import { loadBase, type SearchParams } from "@/lib/인사노무/data";
import { groupTrips } from "@/lib/인사노무/evidence";
import { addDays, dayLabel, todayKst } from "@/lib/time";
import ScopeSearch from "../edit/ScopeSearch";
import { CAL_TYPES } from "./types";
import WorkCal from "./WorkCal";

export const metadata = { title: "근태 캘린더 · 근태관리통합시스템" };

export default async function AttendanceCalendar({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const base = await loadBase();
  const today = todayKst();
  const lv = base.leaves.filter((l) => CAL_TYPES.includes(l.type));
  const months = [...new Set([today.slice(0, 7), addDays(`${today.slice(0, 7)}-28`, 10).slice(0, 7), ...base.months.map((m) => m.month), ...lv.map((l) => l.day.slice(0, 7))])].sort().reverse();
  const month = months.includes(String(sp.month)) ? String(sp.month) : today.slice(0, 7);
  const { list, mine, hols, employed, extra, inScope } = await calItems(month);
  // 기간이 이어지는 출장을 한 건으로, 같이 간 사람끼리 묶은 목록
  const trips = new Map<string, { type: string; title: string; from: string; to: string; names: string[] }>();
  for (const t of groupTrips(mine, new Set(CAL_TYPES))) {
    const k = `${t.type}|${t.title}|${t.from}|${t.to}`;
    const x = trips.get(k) ?? { type: t.type, title: t.title, from: t.from, to: t.to, names: [] };
    x.names.push(t.name);
    trips.set(k, x);
  }
  const table = [...trips.values()].sort((a, b) => a.from.localeCompare(b.from));
  const idx = months.indexOf(month);

  return (
    <div className="ux-page wc-page">
      <div className="noprint"><UxHead crumb="인사노무 › 근태관리" title="근태 캘린더" menu={ATT_MENU} /></div>
      <h2 className="print-only" style={{ margin: "0 0 8px" }}>{+month.slice(0, 4)}년 {+month.slice(5)}월 근태 캘린더</h2>
      <WorkCal key={month} month={month} today={today} items={list} hols={hols} prev={months[idx + 1] ?? ""} next={idx > 0 ? months[idx - 1] : ""}
        picker={<Suspense><ParamSelect name="month" value={month} options={months.map((m) => [m, `${+m.slice(0, 4)}년 ${+m.slice(5)}월`])} /></Suspense>}
        tools={<><Suspense><ScopeSearch view="cal" added={extra} candidates={employed.filter((x) => !inScope(x))} /></Suspense><PrintButton label="인쇄" /></>} />
      {table.length > 0 && (
        <details className="ux-panel wc-list noprint"><summary>{+month.slice(5)}월 목록 {table.length}건</summary>
          <table className="ux-list"><thead><tr><th>기간</th><th>구분</th><th>근무지·업무</th><th>인원</th></tr></thead>
            <tbody>{table.map((t) => (
              <tr key={`${t.type}|${t.title}|${t.from}|${t.to}`}><td style={{ whiteSpace: "nowrap" }}>{t.from === t.to ? dayLabel(t.from) : `${dayLabel(t.from)} ~ ${dayLabel(t.to)}`}</td><td style={{ whiteSpace: "nowrap" }}>{t.type}</td><td><b>{t.title || "–"}</b></td><td>{t.names.join(", ")}</td></tr>
            ))}</tbody></table>
        </details>
      )}
    </div>
  );
}
