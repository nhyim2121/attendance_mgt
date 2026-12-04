/** 직원별 근태 > 근태 기입 탭: 직원·월을 골라 날짜별 출퇴근 시각, 근무형태(조출·연장 등), 근무지, 인원, 업무내용을 직접 기입·수정. */
import { Fragment, Suspense } from "react";
import { ParamMulti, ParamSelect } from "@/components/ParamControls";
import ScopeSearch from "./ScopeSearch";
import { NoData } from "@/components/ui";
import { getRule, loadBase, type SearchParams } from "@/lib/인사노무/data";
import { daysInMonth, todayKst } from "@/lib/time";
import PdfButtons from "./PdfButtons";
import { personMonth } from "@/lib/인사노무/personMonth";
import Editor from "./Editor";
import { MonthCal, MonthTable, Signs, Totals } from "./Ledger";
import { activeNames } from "@/lib/인사노무/employees";
import { personScope } from "@/lib/인사노무/personScope";
import { dailyRowCats, monthCats } from "@/lib/인사노무/overtimePay";
import { ruleFor } from "@/lib/config";

export default async function EditView({ sp }: { sp: SearchParams }) {
  const [rule, base] = await Promise.all([getRule(), loadBase()]);
  const head = (
    <>
      <p className="caption noprint">캡스·하이웍스로 채워지지 않은 조출·연장·출장 시각이나 근무지, 같이 근무한 인원, 업무내용을 직접 적습니다. 저장하면 대시보드와 엑셀에 바로 반영되고, 누가 언제 고쳤는지 남습니다.</p>
    </>
  );
  if (!base.months.length) return <>{head}<NoData /></>;

  const months = base.months.map((m) => m.month).reverse();
  const month = months.includes(String(sp.month)) ? String(sp.month) : months[0];
  const [y, m] = month.split("-").map(Number);
  const n = daysInMonth(month);
  const { records, build, holidays } = await personMonth(month);
  // 수당 기준 칸 (잔업·수당 계산과 같음). 일당제 직원은 근무시간 + 연장 (2026-12-04)
  const catsOf = (e: string): [string, number][] => {
    const rs = build(e).rows;
    if (!rs.some((r) => r.daily)) return monthCats(rs, ruleFor(rule, e), holidays);
    const sum = (k: string) => Math.round(rs.reduce((t, r) => t + (dailyRowCats(r)[k] ?? 0), 0) * 100) / 100;
    return ([["근무시간", sum("근무시간")], ["연장", sum("연장")]] as [string, number][]).filter(([, x]) => x > 0);
  };
  // 보이는 직원 (2026-12-02): 생산팀(조진호 제외)·품질팀(김동수 제외)·영업팀 임택권 + 돋보기로 넣은 사람. 잔업·수당 계산과 같이 쓴다
  const scope = await personScope(month, base, records, rule, String(sp.emp ?? ""));
  const names = scope.names, extra = scope.extra;
  const scopeBox = <Suspense><ScopeSearch view="edit" added={extra} candidates={scope.outside} deptOf={scope.deptOf} /></Suspense>;
  const emp = names.includes(String(sp.emp)) ? String(sp.emp) : names[0];

  const { mine, me, rows, close } = build(emp);
  const nextEmp = names[names.indexOf(emp) + 1] ?? "";
  const empOptions: [string, string][] = names.map((x) => [x, x]);

  // 여러 명 한꺼번에 인쇄·저장: 고른 직원(주소 pick)마다 한 장씩
  const pick = String(sp.pick ?? "").split(",").filter((x) => names.includes(x));
  const pickQ = names.filter((x) => pick.includes(x));

  /** 인쇄·PDF용 한 사람 두 장 (2026-12-01): 첫 장은 달력(A4 가로), 둘째 장은 [한 달 전체] 장부(A4 세로). 장마다 A4 한 장 */
  const printPage = (emp: string) => {
    const { mine, me, ledger, close } = build(emp);
    const rows = ledger();
    const page = (kind: string, body: React.ReactNode) => (
      <div className={`print-only doc-page edit-print pw-print ${kind}`}>
        <div className="pw-ph">
          <div className="pw-pt"><img src="/logo.png" alt="" /><span>{y}년 {m}월 1일 ~ {n}일</span><h1>{emp} 근무 확인부</h1><small>{[me?.dept || mine[0]?.dept, me?.rank].filter(Boolean).join(" ")}</small></div>
          <Signs close={close} />
        </div>
        <Totals rows={rows} print cats={catsOf(emp)} />
        {body}
      </div>
    );
    return (
      <Fragment key={emp}>
        {page("cal-page", <div className="pw-cw"><MonthCal rows={rows} /></div>)}
        {page("", <><MonthTable rows={rows} print /><p className="pw-pf">위 근태 내용에 이상이 없음을 확인합니다.</p></>)}
      </Fragment>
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
      <PdfButtons name={`근무확인부_${month}_${pickQ.length > 1 ? `${pickQ[0]} 외 ${pickQ.length - 1}명` : pickQ[0] ?? emp}`} count={pickQ.length} />
      {scopeBox}
      {pickQ.length > 0 && <span className="ux-sub">고른 {pickQ.length}명을 한 사람에 두 장씩(달력 가로, 한 달 전체 세로) 인쇄하고, 엑셀은 ZIP으로 묶어 받습니다.</span>}
    </>
  );
  return (
    <>
      {(pickQ.length ? pickQ : [emp]).map(printPage)}
      <div className="noprint">
        <Editor key={`${emp}|${month}`} employee={emp} dept={[me?.dept || mine[0]?.dept, me?.rank].filter(Boolean).join(" ")} month={month} rows={rows} close={close} today={todayKst()}
          facts={facts} picker={picker} tools={tools}
          prevHref={at > 0 ? hrefOf(names[at - 1]) : undefined} nextHref={nextEmp ? hrefOf(nextEmp) : undefined}
          cats={catsOf(emp)}
          deptOf={Object.fromEntries(base.employees.map((e) => [e.name, e.dept]))}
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
