/** 근태 캘린더 (2026-12-01 휴일·연장 달력과 합침): 출장·외근·교육 + 휴일근무·연장근무를 한 달력에. 날짜를 누르면 옆에 그날 명단.
 *  휴일·연장은 영업팀(임택권)·생산팀·품질팀(+직원 추가)은 근태 기록으로, 그 밖의 직원은 보고서·하이웍스에 적힌 것만 보인다. */
import { Suspense } from "react";
import { ParamSelect } from "@/components/ParamControls";
import PrintButton from "@/components/PrintButton";
import { UxHead } from "@/components/ux/Kit";
import { isHoliday } from "@/lib/인사노무/analytics";
import { ATT_MENU } from "@/lib/인사노무/attMenu";
import { joinPlaceWork, splitPlaceWork } from "@/lib/인사노무/daily";
import { getHolidays, getRule, loadBase, type SearchParams } from "@/lib/인사노무/data";
import { activeNames } from "@/lib/인사노무/employees";
import { groupTrips } from "@/lib/인사노무/evidence";
import { personMonth } from "@/lib/인사노무/personMonth";
import * as store from "@/lib/store";
import { addDays, dayLabel, daysInMonth, makeDate, todayKst } from "@/lib/time";
import ScopeSearch from "../edit/ScopeSearch";
import { CAL_TYPES } from "./types";
import WorkCal, { type CalItem } from "./WorkCal";

export const metadata = { title: "근태 캘린더 · 근태관리통합시스템" };
const WORK = ["휴일근무", "연장근무"];

export default async function AttendanceCalendar({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const [base, rule, holidays] = await Promise.all([loadBase(), getRule(), getHolidays()]);
  const today = todayKst();
  const lv = base.leaves.filter((l) => CAL_TYPES.includes(l.type));
  const months = [...new Set([today.slice(0, 7), addDays(`${today.slice(0, 7)}-28`, 10).slice(0, 7), ...base.months.map((m) => m.month), ...lv.map((l) => l.day.slice(0, 7))])].sort().reverse();
  const month = months.includes(String(sp.month)) ? String(sp.month) : today.slice(0, 7);
  const last = `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
  const deptOf = new Map(base.employees.map((e) => [e.name, e.dept]));
  // 근태 기입에서 직접 적은 근무지·업무내용이 있으면 그것으로 (보고서가 없는 날도 반영)
  const ov = new Map(base.overrides.map((o) => [`${o.employee}|${o.day}`, o]));
  const mine = lv.filter((l) => l.day.startsWith(month)).map((l) => {
    const o = ov.get(`${l.name}|${l.day}`);
    if (!o) return l;
    const [title, ...rest] = String(l.content).split("\n");
    if (WORK.includes(l.type)) {
      const [p0, w0] = splitPlaceWork(title);
      return { ...l, content: joinPlaceWork(o.place || p0, (l.type === "연장근무" ? o.workOt ?? o.work : o.work) || w0) };
    }
    return { ...l, content: [o.place ?? title, o.work ?? rest.join(" ")].filter(Boolean).join("\n") };
  });

  // 휴일·연장: 기본 범위(영업팀 임택권·생산팀·품질팀 + 직원 추가)는 출퇴근 기록과 신청서까지
  const employed = base.employees.filter((e) => activeNames([e], `${month}-01`, last).length > 0).map((e) => e.name);
  const extraAll = await store.getSetting<{ cal: string[]; edit: string[] }>("edit_scope_extra", { cal: [], edit: [] });
  const extra = (extraAll.cal ?? []).filter((x) => employed.includes(x));
  const inScope = (x: string) => ["생산팀", "품질팀"].includes(deptOf.get(x) ?? "") || x === "임택권" || extra.includes(x);
  const items = new Map<string, CalItem>(); // 같은 날·종류·근무지끼리 한 묶음
  const seen = new Set<string>();
  const put = (day: string, type: string, place: string, work: string, p: CalItem["people"][number]) => {
    if (seen.has(`${day}|${type}|${p.name}`)) return;
    seen.add(`${day}|${type}|${p.name}`);
    const k = `${day}|${type}|${place}`;
    const g = items.get(k) ?? { day, type, place, people: [] };
    g.people.push({ ...p, work });
    items.set(k, g);
  };
  const { build } = await personMonth(month);
  for (const x of employed.filter(inScope)) {
    for (const r of build(x).rows) {
      const miss = (r.proof?.missing ?? []).filter((k) => WORK.includes(k));
      for (const k of new Set([...r.kinds.filter((t) => WORK.includes(t)), ...miss]))
        put(r.day, k, r.place.trim(), r.work.trim(), { name: x, dept: deptOf.get(x) ?? "", in: r.clock_in, out: r.clock_out, miss: miss.includes(k), ok: !miss.includes(k) && !!r.proof?.need.length });
    }
  }
  for (const l of mine) {
    const [head, ...rest] = String(l.content).split("\n").map((t) => t.trim());
    const [place, work] = WORK.includes(l.type) ? splitPlaceWork(head ?? "") : [head ?? "", rest.join(" ").trim()];
    put(l.day, l.type, place, work, { name: l.name, dept: deptOf.get(l.name) ?? "" });
  }
  const order = base.employees.map((e) => e.name);
  const list = [...items.values()].sort((a, b) => a.day.localeCompare(b.day) || CAL_TYPES.indexOf(a.type) - CAL_TYPES.indexOf(b.type) || a.place.localeCompare(b.place, "ko"));
  for (const g of list) g.people.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  const hols: Record<string, string> = {};
  for (let i = 1; i <= daysInMonth(month); i++) {
    const d = makeDate(+month.slice(0, 4), +month.slice(5), i)!;
    if (isHoliday(d, rule, holidays)) hols[d] = holidays[d] ?? "";
  }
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
