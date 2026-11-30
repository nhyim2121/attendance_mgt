/** 직원별 근태 > 근태 기입 탭: 직원·월을 골라 날짜별 출퇴근 시각, 근무형태(조출·연장 등), 근무지, 인원, 업무내용을 직접 기입·수정. */
import { Suspense } from "react";
import { ParamMulti, ParamSelect } from "@/components/ParamControls";
import ScopeSearch from "./ScopeSearch";
import { NoData } from "@/components/ui";
import { isHoliday } from "@/lib/인사노무/analytics";
import { getHolidays, getRule, loadBase, type SearchParams } from "@/lib/인사노무/data";
import { daysInMonth, makeDate, todayKst, weekdayKr } from "@/lib/time";
import PrintButton from "@/components/PrintButton";
import * as store from "@/lib/store";
import { personMonth } from "@/lib/인사노무/personMonth";
import type { EditRow } from "@/lib/인사노무/payView";
import Editor from "./Editor";
import { MonthTable, Signs, Totals } from "./Ledger";
import { activeNames } from "@/lib/인사노무/employees";
import Link from "next/link";

export default async function EditView({ sp, mode = "table" }: { sp: SearchParams; mode?: "table" | "cal" }) {
  const cal = mode === "cal";
  const [rule, base, holidays] = await Promise.all([getRule(), loadBase(), getHolidays()]);
  const head = (
    <>
      {cal ? <p className="caption noprint">영업팀(임택권)·생산팀·품질팀의 휴일근무·연장근무를 한 달력에 모았습니다. 다른 직원은 [직원 추가] 돋보기로 넣을 수 있습니다. 날짜마다 그날 근무한 사람이 보이고, 날짜를 누르면 오른쪽에 시각·근무지·업무내용·신청서가 나옵니다. 고칠 때는 이름 옆 [고치기]로 근태 기입에 들어갑니다.</p>
      : <p className="caption noprint">캡스·하이웍스로 채워지지 않은 조출·연장·출장 시각이나 근무지, 같이 근무한 인원, 업무내용을 직접 적습니다. 저장하면 대시보드와 엑셀에 바로 반영되고, 누가 언제 고쳤는지 남습니다.</p>}
    </>
  );
  if (!base.months.length) return <>{head}<NoData /></>;

  const months = base.months.map((m) => m.month).reverse();
  const month = months.includes(String(sp.month)) ? String(sp.month) : months[0];
  const [y, m] = month.split("-").map(Number);
  const n = daysInMonth(month);
  const { records, build } = await personMonth(month);
  const present = new Set(records.map((r) => r.emp));
  // 그 달 캡스 기록이 있는 직원 + 기록이 없어도 직접 기입한 날이 있거나 직원별 근무 기준(도제 등)이 있는 재직자
  const typedIn = new Set(base.overrides.filter((o) => o.day.startsWith(month)).map((o) => o.employee));
  const employed = new Set(base.employees.filter((e) => activeNames([e], `${month}-01`, `${month}-31`).length > 0).map((e) => e.name));
  let names = base.roster.map((r) => r.name).filter((x) => present.has(x) || (employed.has(x) && (typedIn.has(x) || !!rule.byEmp?.[x])));
  if (!names.length) names = [...present].sort();
  // 보이는 직원 범위 (2026-11-27): 영업팀은 임택권만, 생산팀·품질팀 전체, 근태 기입은 일학습병행 김진호도.
  // 그 밖의 직원은 돋보기(직원 추가)로 넣으면 설정(edit_scope_extra)에 저장돼 계속 보인다.
  const view = cal ? "cal" : "edit";
  const extraAll = await store.getSetting<{ cal: string[]; edit: string[] }>("edit_scope_extra", { cal: [], edit: [] });
  const extra = (extraAll[view] ?? []).filter((x) => names.includes(x));
  const deptOfName = (x: string) => base.employees.find((e) => e.name === x)?.dept ?? "";
  const inScope = (x: string) => ["생산팀", "품질팀"].includes(deptOfName(x)) || x === "임택권" || (!cal && x === "김진호") || extra.includes(x);
  const allNamesOfMonth = names;
  names = names.filter((x) => inScope(x) || (!cal && x === String(sp.emp)));
  const outside = allNamesOfMonth.filter((x) => !inScope(x));
  const scopeBox = <Suspense><ScopeSearch view={view} added={extra} candidates={outside} /></Suspense>;
  const emp = names.includes(String(sp.emp)) ? String(sp.emp) : names[0];

  // 휴일·연장 달력 탭 (2026-11-23): 직원 한 명이 아니라 전 직원을 한 달력에
  if (cal) return <>{head}{teamCal()}</>;
  const { mine, me, rows, close } = build(emp);
  const nextEmp = names[names.indexOf(emp) + 1] ?? "";
  const empOptions: [string, string][] = names.map((x) => [x, x]);

  /** 전 직원 휴일·연장 달력: 날짜 칸마다 그날 휴일근무·연장근무한 사람, 누르면 오른쪽에 그날 명단과 내용 */
  function teamCal() {
    const WORK = ["휴일근무", "연장근무"];
    type P = { name: string; dept: string; kinds: string[]; miss: string[]; r: EditRow };
    const byDay = new Map<string, P[]>();
    // 부서 고르기 (2026-11-23): 고른 부서 사람만 달력에. 아무것도 안 고르면 전 직원
    const deptOf = (x: string) => base.employees.find((e) => e.name === x)?.dept || "부서 없음";
    const workers = names.filter((x) => build(x).rows.some((r) => r.kinds.some((k) => WORK.includes(k)) || r.proof?.missing.some((k) => WORK.includes(k))));
    const deptList = [...new Set(workers.map(deptOf))].sort((a, b) => a.localeCompare(b, "ko"));
    const part = String(sp.part ?? "").split(",").filter((x) => deptList.includes(x));
    const whoQ = deptList.filter((x) => part.includes(x));
    for (const x of whoQ.length ? names.filter((x) => whoQ.includes(deptOf(x))) : names) {
      const dept = deptOf(x);
      for (const r of build(x).rows) {
        const miss = (r.proof?.missing ?? []).filter((k) => WORK.includes(k));
        const kinds = [...new Set([...r.kinds.filter((k) => WORK.includes(k)), ...miss])];
        if (!kinds.length) continue;
        byDay.set(r.day, [...(byDay.get(r.day) ?? []), { name: x, dept, kinds, miss, r }]);
      }
    }
    const all = [...byDay.values()].flat();
    const cnt = (k: string) => all.filter((p) => p.kinds.includes(k)).length;
    const missN = all.filter((p) => p.miss.length).length;
    const people = new Set(all.map((p) => p.name)).size;
    const dayList = [...byDay.keys()].sort();
    const want = String(sp.day ?? "");
    const sel = byDay.has(want) ? want : dayList.find((d) => byDay.get(d)!.some((p) => p.miss.length)) ?? dayList[0] ?? "";
    const today = new Date().toLocaleDateString("sv-SE");
    const WD = ["월", "화", "수", "목", "금", "토", "일"];
    const lead = Math.max(0, WD.indexOf(weekdayKr(makeDate(y, m, 1)!)));
    const href = (d: string) => `/calendar/work?month=${month}&day=${d}${whoQ.length ? `&part=${encodeURIComponent(whoQ.join(","))}` : ""}`;
    const editHref = (x: string) => `/person?month=${month}&emp=${encodeURIComponent(x)}`;
    const ps = byDay.get(sel) ?? [];
    const iSel = dayList.indexOf(sel);
    return (
      <>
        <div className="filters noprint">
          <Suspense>
            <ParamSelect name="month" label="월" value={month} options={months.map((x) => [x, x])} />
            <span style={{ alignSelf: "flex-end" }}>
              <ParamMulti name="part" values={whoQ} options={deptList} label="부서 고르기" allLabel="전 부서" />
            </span>
            <span style={{ alignSelf: "flex-end" }}>{scopeBox}</span>
          </Suspense>
          {whoQ.length > 0 && <span className="caption" style={{ alignSelf: "flex-end", margin: 0 }}>{whoQ.join(", ")}만 보는 중</span>}
        </div>
        <div className="ed-cal-sum">
          <span className="tag t-휴일근무">휴일근무 {cnt("휴일근무")}건</span>
          <span className="tag t-연장근무">연장근무 {cnt("연장근무")}건</span>
          <span>· {dayList.length}일 · {people}명</span>
          {missN > 0 && <span><mark className="tc-hl">신청서 없음</mark> {missN}건</span>}
        </div>
        <div className="tc-legend noprint">
          <span><i className="tc-k h">휴</i> 휴일근무</span>
          <span><i className="tc-k o">연</i> 연장근무 <em>(이름 옆 = 퇴근 시각)</em></span>
          <span><mark className="tc-hl">형광펜 밑줄</mark> = 신청서 안 냄</span>
        </div>
        {!dayList.length ? <p className="fd-empty">{y}년 {m}월에는 휴일근무·연장근무가 없습니다.</p> : (
          <div className="ed-cal">
            <div className="ed-cal-grid">
              {WD.map((w) => <div key={w} className={`ed-cal-wd${w === "토" ? " sat" : w === "일" ? " sun" : ""}`}>{w}</div>)}
              {Array.from({ length: lead }, (_, i) => <div key={`b${i}`} />)}
              {Array.from({ length: n }, (_, i) => {
                const d = makeDate(y, m, i + 1)!;
                const wd = weekdayKr(d);
                const dayCls = wd === "일" || isHoliday(d, rule, holidays) ? "sun" : wd === "토" ? "sat" : "";
                const list = byDay.get(d);
                if (!list) return <div key={d} className={`ed-cal-day off${d === today ? " today" : ""}`}><b className={dayCls}>{i + 1}</b></div>;
                const anyHol = list.some((p) => p.kinds.includes("휴일근무"));
                return (
                  <Link key={d} href={href(d)} scroll={false}
                    className={`ed-cal-day tc-day ${anyHol ? "tone-hol" : "tone-ot"}${d === sel ? " sel" : ""}${d === today ? " today" : ""}`}>
                    <b className={dayCls}>{i + 1}</b>
                    {[...list].sort((a, b) => Number(!a.kinds.includes("휴일근무")) - Number(!b.kinds.includes("휴일근무")) || (b.r.clock_out || "").localeCompare(a.r.clock_out || "")).map((p) => {
                      const h = p.kinds.includes("휴일근무");
                      return (
                        <span key={p.name} className="tc-name">
                          <i className={`tc-k ${h ? "h" : "o"}`}>{h ? "휴" : "연"}</i>
                          <span className={p.miss.length ? "tc-hl" : ""}>{p.name}</span>
                          {!h && p.r.clock_out && <em className="tc-out">{p.r.clock_out}</em>}
                        </span>
                      );
                    })}
                  </Link>
                );
              })}
            </div>
            <div className="ed-cal-panel">
              <div className="ed-cal-head"><b>{+sel.slice(5, 7)}월 {+sel.slice(8)}일 ({weekdayKr(sel)})</b><span className="caption" style={{ margin: 0 }}>{ps.length}명 근무</span></div>
              {ps.map((p) => (
                <div key={p.name} className="tc-person">
                  <div className="tc-top">
                    <b>{p.name}</b><span className="muted">{p.dept}</span>
                    {p.kinds.map((k) => <span key={k} className={`tag t-${k}`}>{k}</span>)}
                    <Link className="btn tc-edit" href={editHref(p.name)}>고치기</Link>
                  </div>
                  <div className="tc-line ed-cal-t">
                    {p.r.clock_in || "--:--"} ~ {p.r.clock_out || <span className="ed-cal-miss">퇴근 없음</span>}
                    {p.miss.length ? <> · <mark className="tc-hl">신청서 없음</mark></> : p.r.proof?.need.length ? <span className="ed-cal-ok"> · ✓ 신청서</span> : null}
                  </div>
                  {(p.r.place || p.r.work) && <div className="tc-line">{[p.r.place, p.r.work].filter(Boolean).join(" · ")}</div>}
                </div>
              ))}
              <div style={{ display: "flex", gap: 8 }}>
                {iSel > 0 ? <Link className="btn" href={href(dayList[iSel - 1])} scroll={false}>‹ 이전 날</Link> : <span className="btn" style={{ opacity: .4 }}>‹ 이전 날</span>}
                {iSel < dayList.length - 1 ? <Link className="btn primary" style={{ flex: 1, textAlign: "center" }} href={href(dayList[iSel + 1])} scroll={false}>다음 근무일 ›</Link>
                  : <span className="btn primary" style={{ flex: 1, textAlign: "center", opacity: .4 }}>다음 근무일 ›</span>}
              </div>
              <p className="caption" style={{ margin: 0 }}>형광펜 밑줄 이름 = 신청서가 없어 아직 인정되지 않은 근무. [고치기]를 누르면 그 사람의 근태 기입으로 갑니다.</p>
            </div>
          </div>
        )}
      </>
    );
  }
  // 여러 명 한꺼번에 인쇄·저장: 고른 직원(주소 pick)마다 한 장씩
  const pick = String(sp.pick ?? "").split(",").filter((x) => names.includes(x));
  const pickQ = names.filter((x) => pick.includes(x));

  /** 인쇄·PDF용 한 장: 근무 내역 [한 달 전체]와 같은 장부 (A4 한 장) */
  const printPage = (emp: string) => {
    const { mine, me, ledger, close } = build(emp);
    const rows = ledger();
    return (
      <div key={emp} className="print-only doc-page edit-print pw-print">
        <div className="pw-ph">
          <div className="pw-pt"><img src="/logo.png" alt="" /><span>{y}년 {m}월 1일 ~ {n}일</span><h1>{emp} 근무 확인부</h1><small>{[me?.dept || mine[0]?.dept, me?.rank].filter(Boolean).join(" ")}</small></div>
          <Signs close={close} />
        </div>
        <Totals rows={rows} print />
        <MonthTable rows={rows} print />
        <p className="pw-pf">위 근태 내용에 이상이 없음을 확인합니다.</p>
      </div>
    );
  };

  const hrefOf = (x: string) => `/person?month=${month}&emp=${encodeURIComponent(x)}`;
  const at = names.indexOf(emp);
  const tagged = (src: string) => src === "캡스" || src === "수기입력";
  const facts = [`근무 ${mine.filter((d) => d.in !== null).length}일`, ...([["지각", mine.filter((d) => d.late).length], ["조퇴", mine.filter((d) => d.early && tagged(d.outSrc)).length],
    ["외출", rows.filter((r) => r.kinds.includes("외출")).length]] as [string, number][]).filter(([, c]) => c).map(([l, c]) => `${l} ${c}회`)].join(" · ");
  const picker = (
    <Suspense>
      <ParamSelect name="month" value={month} options={months.map((x) => [x, `${x.slice(0, 4)}년 ${+x.slice(5)}월`])} />
      <ParamSelect name="emp" value={emp} options={empOptions} />
    </Suspense>
  );
  const tools = (
    <>
      <Suspense><ParamMulti name="pick" values={pickQ} options={names} label="여러 명 저장·인쇄" allLabel="선택 안 함" /></Suspense>
      <a className="btn" href={pickQ.length
        ? `/api/export?kind=zip&month=${month}&emps=${encodeURIComponent(pickQ.join(","))}`
        : `/api/export?kind=one&month=${month}&emp=${encodeURIComponent(emp)}`}>{pickQ.length ? `엑셀 저장 (${pickQ.length}명)` : "엑셀 저장"}</a>
      <PrintButton label={pickQ.length ? `PDF 저장 / 인쇄 (${pickQ.length}명)` : "PDF 저장 / 인쇄"} />
      {scopeBox}
      {pickQ.length > 0 && <span className="ux-sub">고른 {pickQ.length}명을 한 사람씩 한 장에 인쇄하고, 엑셀은 ZIP으로 묶어 받습니다.</span>}
    </>
  );
  return (
    <>
      {(pickQ.length ? pickQ : [emp]).map(printPage)}
      <div className="noprint">
        <Editor key={`${emp}|${month}`} employee={emp} dept={[me?.dept || mine[0]?.dept, me?.rank].filter(Boolean).join(" ")} month={month} rows={rows} close={close} today={todayKst()}
          facts={facts} picker={picker} tools={tools}
          prevHref={at > 0 ? hrefOf(names[at - 1]) : undefined} nextHref={nextEmp ? hrefOf(nextEmp) : undefined}
          staff={base.employees.filter((e) => activeNames([e], `${month}-01`, `${month}-31`).length > 0).map((e) => e.name)} />
        <details className="eg-help"><summary>작성 안내</summary>
          <p>시각을 직접 넣은 행은 엑셀의 인증 칸에 &apos;수기입력&apos;으로 표시됩니다. 근무형태(휴일·연장)는 기준에 따라 자동으로 적고, 고쳐 쓰면 그 값이 저장됩니다.
            근무지·인원·업무내용은 일일 근태 보고서에 적은 값이 <b style={{ color: "#0c3994" }}>파란 글씨</b>로 들어오고, 고쳐 쓰면 근태 기입 값으로 저장됩니다.
            Enter를 누르면 아래 날 같은 칸으로 내려갑니다.</p>
        </details>
      </div>
    </>
  );
}
