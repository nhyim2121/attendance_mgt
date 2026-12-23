/** 일일 현황: 캡스 올리기·출퇴근 현황 + 등록·수정·삭제 → 미리보기 → 이미지 저장·복사. (2026-12-23 하이웍스 메일 보내기·발송 이력 뺌) */
import { Suspense } from "react";
import { ParamDate } from "@/components/ParamControls";
import { currentUser } from "@/lib/auth";
import { placeBook, rankMap, weekendBefore } from "@/lib/인사노무/daily";
import { computeDays, getHolidays, getRecords, getRule, loadBase, type SearchParams } from "@/lib/인사노무/data";
import { activeNames, employedOn } from "@/lib/인사노무/employees";
import { employeeRows, SHEET_COLUMNS } from "@/lib/인사노무/splitter";
import * as store from "@/lib/store";
import { addDays, isDateStr, todayKst } from "@/lib/time";
import { reportHome } from "@/lib/인사노무/reportHome";
import { boardView } from "../daily/boardView";
import { dojeView } from "../daily/dojeView";
import ReportEditor from "./ReportEditor";

export default async function ReportView({ sp }: { sp: SearchParams }) {
  const day = isDateStr(sp.day) ? sp.day : todayKst();
  const [user, base, holidays, info, saved, written, fileLeaves, allRows] = await Promise.all([
    currentUser(), loadBase(), getHolidays(), store.reportInfo(day), store.loadReportRows(day), store.reportDays(),
    store.loadLeaves(), store.loadReportRows(),
  ]);

  // 성명 목록: 명단 + 최근 120일 출입자
  const names = base.roster.map((r) => r.name);
  const last = base.months.length ? base.months[base.months.length - 1].last_day : day;
  if (base.months.length) {
    for (const r of await getRecords(addDays(last, -120), last)) if (r.name && !names.includes(r.name)) names.push(r.name);
  }
  const holidayDates = [...new Set([...weekendBefore(day),
    ...Object.keys(holidays).filter((d) => d >= addDays(day, -7) && d < day)])].sort();
  const [board, doje] = await Promise.all([boardView(day), dojeView(day)]);
  let homeErr = false;
  const home = await reportHome(day).catch((e) => { console.error("[report] 집계", e); homeErr = true; return null; });
  // 일학습병행(도제) 학생: 직원 관리에 직급 '도제'(또는 부서 이름에 일학습·도제)로 등록된, 보고일에 재직 중인 사람
  const apprentices = base.employees
    .filter((e) => (e.rank === "도제" || /일학습|도제/.test(e.dept)) && employedOn(e, day))
    .map((e) => e.name);

  // 그날 퇴근 기록 (캡스·수기입력): 연장근무 카드에서 같이 근무한 사람들의 퇴근 시각·근무형태를 보여 준다
  const C = (n: string) => SHEET_COLUMNS.indexOf(n);
  const outs: Record<string, { out: string; type: string }> = {};
  const recs = await getRecords(day, day);
  if (recs.length || base.overrides.some((o) => o.day === day)) {
    const rule = await getRule();
    const dd = (await computeDays(recs, rule)).filter((d) => d.day === day);
    for (const emp of new Set(dd.map((d) => d.emp))) {
      const o = employeeRows(dd.filter((d) => d.emp === emp), rule).find((x) => x[C("모드")] === "퇴근" && x[C("발생시각")]);
      if (o) outs[emp] = { out: String(o[C("발생시각")]).slice(0, 5), type: String(o[C("근무형태")] ?? "") };
    }
  }

  return (
    <>
      <ReportEditor key={day} day={day} strip={board.strip} board={board.board} doje={doje} boardCount={board.label} startTab={sp.tab === "report" ? "근태" : sp.tab === "doje" ? "도제" : "출퇴근"} dateBox={<Suspense><ParamDate name="day" label="" value={day} /></Suspense>} saved={saved.map(({ day: _d, ...r }) => r)}
        isSaved={!!info} canDelete={user?.role === "관리자" || info?.author === user?.loginId}
        hasPrev={written.some((d) => d < day)} names={names}
        staff={base.employees.length ? activeNames(base.employees, day, day) : names} apprentices={apprentices}        deptOf={Object.fromEntries(base.roster.map((r) => [r.name, r.dept]))} ranks={rankMap(fileLeaves, allRows)}
        holidayDates={holidayDates} holidays={Object.keys(holidays)} outs={outs} home={home} homeErr={homeErr} noRec={board.noRec} book={placeBook(allRows)} />

    </>
  );
}
