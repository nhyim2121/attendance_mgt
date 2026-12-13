/** 잔업시간 및 수당계산서 (2026-12-02): 직원별 근태(근무 확인부)에서 인정한 조출·연장·휴일근무를 그대로 받아, 시간대별로 나눠 직원마다 다른 시급으로 수당을 센다.
 *  - 보이는 직원은 직원별 근태와 같다 (생산팀·품질팀·영업팀 임택권 + 돋보기로 넣은 사람)
 *  - 확인부와 어긋나는 것은 위에 알리고, 직원별 근태로 가서 고친다
 *  - 한 달 전체 보고서(A4 세로)로 PDF 저장·인쇄, 결재란 담당 · 팀장 · 대표이사
 *  시급은 직원 민감 정보라 관리자만 본다.
 *  2026-12-13: 메뉴에서는 빠지고 직원별 근태의 탭 [직원별 근태 | 잔업·수당 계산]으로 연다. */
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ParamSelect } from "@/components/ParamControls";
import { Segment, UxHead } from "@/components/ux/Kit";
import { requireUser } from "@/lib/auth";
import { ruleFor } from "@/lib/config";
import { ATT_MENU } from "@/lib/인사노무/attMenu";
import { loadBase, type SearchParams } from "@/lib/인사노무/data";
import { BUCKETS, CATS, type DailyCfg, dailyPay, type Hours, monthPay, PAY_CLOSE_KEY, PAY_DAILY_KEY, PAY_STEPS, type PayClose, payIssues } from "@/lib/인사노무/overtimePay";
import { personMonth } from "@/lib/인사노무/personMonth";
import { personScope } from "@/lib/인사노무/personScope";
import { loadHourly } from "@/lib/인사노무/private";
import * as store from "@/lib/store";
import { daysInMonth, todayKst } from "@/lib/time";
import PdfButtons from "../edit/PdfButtons";
import PersonTabs from "../person/PersonTabs";
import ScopeSearch from "../edit/ScopeSearch";
import PaySigns from "./PaySigns";
import WageForm from "./WageForm";

export const metadata = { title: "잔업·수당 계산 · 근태관리통합시스템" };
const h = (x: number) => (x ? String(Math.round(x * 100) / 100) : "");
const won = (x: number) => Math.round(x).toLocaleString("ko-KR");
const hm = (m: number) => `${String(Math.floor((m % 1440) / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
/** 하루의 네 갈래 시간 (근무 확인부와 같은 나눔): 조출 · 연장 · 휴일 · 심야 */
const four = (x: Hours) => ({ 조출: x.wEarly, 연장: x.wOt, 휴일: x.sBase + x.sOt + x.hBase + x.hOt, 심야: x.wNight + x.sNight + x.hNight });
const FOUR = ["조출", "연장", "휴일", "심야"] as const;

export default async function PayPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const u = await requireUser();
  if (u.role !== "관리자") redirect("/"); // 시급이 들어 있어 관리자만
  const sp = await searchParams;
  const base = await loadBase();
  const months = base.months.map((m) => m.month).reverse();
  const month = months.includes(String(sp.month)) ? String(sp.month) : months[0];
  const { build, rule, holidays, records } = await personMonth(month);
  const scope = await personScope(month, base, records, rule, String(sp.emp ?? ""));
  const names = scope.names;
  const emp = names.includes(String(sp.emp)) ? String(sp.emp) : names.includes("명로완") ? "명로완" : names[0];
  const { rows, me } = build(emp);
  const [wages, closes, dailyAll] = await Promise.all([loadHourly(), store.getSetting<Record<string, PayClose>>(PAY_CLOSE_KEY, {}), store.getSetting<Record<string, DailyCfg>>(PAY_DAILY_KEY, {})]);
  const wage = wages[emp] ?? 0, close = closes[`${emp}|${month}`] ?? {};
  const c = monthPay(rows, wage, ruleFor(rule, emp), holidays);
  // 일당제 (2026-12-04, settings pay_daily에 있는 직원): 근무한 날 = 일당(8시간), 조출·연장은 시급 그대로(배율 없음), 합계 + 부가세 10% (계산서 발행)
  const dcfg = dailyAll[emp];
  const dp = dcfg ? dailyPay(rows, c, wage, dcfg, todayKst(), ruleFor(rule, emp)) : null; // 오늘은 아직 퇴근 전일 수 있어 퇴근 없음 알림에서 뺌
  const issues = dp ? [...payIssues(rows, c).filter((x) => !x.text.startsWith("시급이 없어")), ...dp.issues] : payIssues(rows, c);
  const [y, m] = month.split("-").map(Number);
  const all = sp.all === "1";
  const shown = c.days.filter((d) => all || d.spans.length);
  const lines = BUCKETS.filter(([k]) => c.hours[k]);
  const at = names.indexOf(emp);
  const href = (x: string) => `/pay?month=${month}&emp=${encodeURIComponent(x)}${all ? "&all=1" : ""}`;
  const fixHref = `/person?month=${month}&emp=${encodeURIComponent(emp)}`;
  const dept = [me?.dept, me?.rank].filter(Boolean).join(" ");

  // 조출과 연장을 칸으로 나눈다 (2026-12-04): 평일 출근 시각 전에 끝나는 구간 = 조출, 나머지 = 연장·휴일
  const W0 = ruleFor(rule, emp).start ?? 510;
  const early = (d: (typeof c.days)[number]) => d.spans.filter(([a, b]) => d.kind === "평일" && a < W0 && b <= W0);
  const later = (d: (typeof c.days)[number]) => d.spans.filter(([a, b]) => !(d.kind === "평일" && a < W0 && b <= W0));
  const hasEarly = c.days.some((d) => early(d).length > 0);
  const spanCells = (d: (typeof c.days)[number], cls: string) => {
    const col = (xs: [number, number][]) => [<td key="a" className={cls}>{xs.map(([a], i) => <div key={i}>{hm(a)}</div>)}</td>, <td key="b" className={cls}>{xs.map(([, b], i) => <div key={i}>{hm(b)}</div>)}</td>];
    return hasEarly ? [...col(early(d)), ...col(later(d))] : col(d.spans);
  };
  const SPAN_N = hasEarly ? 4 : 2;
  /** 날짜별 표 (화면·인쇄 같은 칸) */
  const dayTable = (ds: typeof c.days, print = false) => (
    <table className={`otp-t otp-days${print ? " print" : ""}`}>
      <thead>{hasEarly ? <>
        <tr><th rowSpan={2}>일</th><th rowSpan={2}>요일</th><th rowSpan={2}>구분</th><th rowSpan={2}>출근</th><th rowSpan={2}>퇴근</th><th colSpan={2} className="sp-g">조출 인정</th><th colSpan={2} className="sp-g">연장·휴일 인정</th>{FOUR.map((k) => <th key={k} rowSpan={2} className={`k-${k}`}>{k}</th>)}<th rowSpan={2} className="r">금액</th></tr>
        <tr><th>시작</th><th>끝</th><th>시작</th><th>끝</th></tr></>
        : <tr><th>일</th><th>요일</th><th>구분</th><th>출근</th><th>퇴근</th><th colSpan={2}>인정 시각</th>{FOUR.map((k) => <th key={k} className={`k-${k}`}>{k}</th>)}<th className="r">금액</th></tr>}</thead>
      <tbody>
        {ds.map((d) => { const f = four(d.hours); return (
          <tr key={d.day} className={`${d.kind === "휴일" ? "hol" : d.kind === "토요일" ? "sat" : ""}${d.spans.length ? "" : " idle"}`}>
            <td>{+d.day.slice(8)}</td><td>{d.wd}</td><td>{d.kind}</td><td className="tm">{d.inT.slice(0, 5)}</td><td className="tm">{d.outT.slice(0, 5)}</td>
            {spanCells(d, "tm sp-a")}
            {FOUR.map((k) => <td key={k} className={f[k] ? `on k-${k}` : ""}>{h(f[k])}</td>)}
            <td className="r">{d.amount ? won(d.amount) : ""}</td>
          </tr>
        ); })}
        {!ds.length && <tr><td colSpan={10 + SPAN_N} className="none">인정된 조출·연장·휴일근무가 없습니다.</td></tr>}
      </tbody>
      <tfoot><tr><td colSpan={5 + SPAN_N} className="l">합계 {c.days.filter((d) => d.spans.length).length}일</td>{FOUR.map((k) => <td key={k}>{h(c.sum[k])}</td>)}<td className="r">{won(c.total)}</td></tr></tfoot>
    </table>
  );
  /** 보고서(인쇄·PDF) 표: 엑셀 수당계산서처럼 근무시간(주간·야간·심야)과 수당내역(주간·야간·심야·합계). 인정된 날만 (2026-12-02) */
  // 보고서 칸 (2026-12-02 사용자 결정): 연장 · 휴일 · 연장야간 · 휴일야간 · 휴일심야. 그 직원의 그 달에 있는 칸만 보인다
  const G = CATS;
  type GKey = keyof typeof G;
  const rateOf = Object.fromEntries(BUCKETS.map(([k, , r]) => [k, r])) as Record<string, number>;
  const gh = (x: Hours, g: GKey) => G[g].reduce((t, k) => t + x[k], 0);
  // 칸 금액: 날짜는 칸마다 원 단위 반올림, 한 달은 그 합 (monthPay와 같음) → 세로합·가로합·총액이 맞는다
  const gw = (x: Hours, g: GKey) => (x === c.hours ? G[g].reduce((t, k) => t + c.amounts[k], 0) : G[g].reduce((t, k) => t + (c.days.find((d) => d.hours === x)?.money[k] ?? Math.round(x[k] * wage * rateOf[k])), 0));
  const GK = (Object.keys(G) as GKey[]).filter((g) => gh(c.hours, g) > 0);
  const repDays = c.days.filter((d) => d.spans.length);
  const reportTable = (
    <table className="otp-t otp-days otp-rep print">
      <thead>
        <tr><th rowSpan={2}>일</th><th colSpan={2}>출퇴근</th>{hasEarly ? <><th colSpan={2}>조출 인정</th><th colSpan={2}>연장·휴일 인정</th></> : <th colSpan={2}>인정 시각</th>}{GK.length > 0 && <th colSpan={GK.length}>근무 시간</th>}<th colSpan={GK.length + 1}>수당 내역</th></tr>
        <tr><th>출근</th><th>퇴근</th><th>시작</th><th>끝</th>{hasEarly && <><th>시작</th><th>끝</th></>}{GK.map((g) => <th key={g}>{g}</th>)}{GK.map((g) => <th key={g}>{g}</th>)}<th>합계</th></tr>
      </thead>
      <tbody>
        {repDays.map((d) => (
          <tr key={d.day} className={d.kind === "휴일" ? "hol" : d.kind === "토요일" ? "sat" : ""}>
            <td className="dn">{+d.day.slice(8)}({d.wd})</td>
            <td className="lt">{d.inT.slice(0, 5)}</td><td className="lt">{d.outT.slice(0, 5)}</td>
            {spanCells(d, "st")}
            {GK.map((g) => <td key={g}>{h(gh(d.hours, g))}</td>)}
            {GK.map((g) => <td key={g} className="r">{gw(d.hours, g) ? won(gw(d.hours, g)) : ""}</td>)}
            <td className="r"><b>{won(d.amount)}</b></td>
          </tr>
        ))}
        {!repDays.length && <tr><td colSpan={4 + SPAN_N + GK.length * 2} className="none">인정된 조출·연장·휴일근무가 없습니다.</td></tr>}
      </tbody>
      <tfoot><tr><td colSpan={3 + SPAN_N} className="l">합계 {repDays.length}일</td>
        {GK.map((g) => <td key={g}>{h(gh(c.hours, g))}</td>)}
        {GK.map((g) => <td key={g} className="r">{won(gw(c.hours, g))}</td>)}
        <td className="r">{won(c.total)}</td></tr></tfoot>
    </table>
  );
  /** 일당제 금액 표 */
  const dailyLines = dp && (
    <table className="otp-t otp-lines">
      <thead><tr><th className="l">구분</th><th>수량</th><th>단가</th><th className="r">금액</th></tr></thead>
      <tbody>
        <tr><td className="l">일당 (8시간)</td><td>{dp.fullDays}일</td><td>{won(dcfg!.daily)}</td><td className="r"><b>{won(dp.fullDays * dcfg!.daily)}</b></td></tr>
        {dp.shortDays > 0 && <tr><td className="l">8시간 미만 근무 ({dp.shortDays}일)</td><td>{h(dp.shortHours)}시간</td><td>{won(wage)}</td><td className="r"><b>{won(dp.shortAmt)}</b></td></tr>}
        <tr><td className="l">조출·연장 (배율 없음)</td><td>{h(dp.extra) || "0"}시간</td><td>{won(wage)}</td><td className="r"><b>{won(dp.extraAmt)}</b></td></tr>
        <tr><td className="l">공급가액</td><td /><td /><td className="r"><b>{won(dp.supply)}</b></td></tr>
        <tr><td className="l">부가세 {Math.round(dcfg!.vat * 100)}%</td><td /><td /><td className="r"><b>{won(dp.vat)}</b></td></tr>
      </tbody>
      <tfoot><tr><td className="l">합계</td><td /><td /><td className="r"><b>{won(dp.total)}</b></td></tr></tfoot>
    </table>
  );
  /** 일당제 날짜별 표 (화면·인쇄 같은 칸, 2026-12-04): 다른 직원 표처럼 일·요일·구분·출퇴근·인정 시각 + 조출 · 연장 · 일당(근무시간) · 금액 */
  const E0 = ruleFor(rule, emp).end ?? 1050;
  const dEarly = (d: { kind: string; spans: [number, number][] }) => d.spans.filter(([a, b]) => d.kind === "평일" && a < W0 && b <= W0);
  const dOt = (d: { kind: string; spans: [number, number][] }) => d.spans.filter(([a, b]) => !(d.kind === "평일" && a < W0 && b <= W0) && !(d.kind !== "평일" && a >= W0 && b <= E0));
  const dHasEarly = !!dp && dp.days.some((d) => d.worked && dEarly(d).length > 0);
  const dSpan = (xs: [number, number][], cls: string) => [<td key="a" className={cls}>{xs.map(([a], i) => <div key={i}>{hm(a)}</div>)}</td>, <td key="b" className={cls}>{xs.map(([, b], i) => <div key={i}>{hm(b)}</div>)}</td>];
  const dailyDays = (whole: boolean, print = false) => dp && (
    <table className={`otp-t otp-days${print ? " print" : ""}`}>
      <thead>{dHasEarly ? <>
        <tr><th rowSpan={2}>일</th><th rowSpan={2}>요일</th><th rowSpan={2}>구분</th><th rowSpan={2}>출근</th><th rowSpan={2}>퇴근</th><th colSpan={2} className="sp-g">조출 인정</th><th colSpan={2} className="sp-g">연장 인정</th><th rowSpan={2} className="k-조출">조출</th><th rowSpan={2} className="k-연장">연장</th><th rowSpan={2}>일당</th><th rowSpan={2} className="r">금액</th></tr>
        <tr><th>시작</th><th>끝</th><th>시작</th><th>끝</th></tr></>
        : <tr><th>일</th><th>요일</th><th>구분</th><th>출근</th><th>퇴근</th><th colSpan={2}>연장 인정</th><th className="k-조출">조출</th><th className="k-연장">연장</th><th>일당</th><th className="r">금액</th></tr>}</thead>
      <tbody>
        {dp.days.filter((d) => whole || d.worked).map((d) => (
          <tr key={d.day} className={`${d.kind === "휴일" ? "hol" : d.kind === "토요일" ? "sat" : ""}${d.worked ? "" : " idle"}`}>
            <td>{+d.day.slice(8)}</td><td>{d.wd}</td><td>{d.kind}</td><td className="tm">{d.inT.slice(0, 5)}</td><td className="tm">{d.outT.slice(0, 5)}</td>
            {dHasEarly && dSpan(dEarly(d), "tm sp-a")}{dSpan(dOt(d), "tm sp-a")}
            <td className={d.early ? "on k-조출" : ""}>{h(d.early)}</td><td className={d.extra - d.early ? "on k-연장" : ""}>{h(d.extra - d.early)}</td>
            <td className={d.worked ? "on" : ""}>{d.worked ? h(d.baseH) : ""}</td><td className="r">{d.worked ? won(d.amount) : ""}</td>
          </tr>
        ))}
        {!dp.workDays && <tr><td colSpan={dHasEarly ? 13 : 11} className="none">근무한 날이 없습니다.</td></tr>}
      </tbody>
      <tfoot>
        <tr><td colSpan={dHasEarly ? 9 : 7} className="l">합계 {dp.workDays}일</td><td>{h(dp.early)}</td><td>{h(dp.extra - dp.early)}</td><td>{h(dp.days.reduce((t, d) => t + d.baseH, 0))}</td><td className="r">{won(dp.supply)}</td></tr>
        <tr><td colSpan={dHasEarly ? 12 : 10} className="l">부가세 {Math.round(dcfg!.vat * 100)}% (계산서 발행)</td><td className="r">{won(dp.vat)}</td></tr>
        <tr><td colSpan={dHasEarly ? 12 : 10} className="l"><b>총 합계</b></td><td className="r"><b>{won(dp.total)}</b></td></tr>
      </tfoot>
    </table>
  );
  /** 일당제 보고서(인쇄·PDF) 표 (2026-12-04): 다른 직원 보고서처럼 일(숫자+요일) · 출퇴근(출근·퇴근) · 인정 시각(조출·연장) · 근무 시간 · 수당 내역 */
  const rng = (xs: [number, number][]) => xs.map(([a, b], i) => <div key={i}>{hm(a)}~{hm(b)}</div>);
  const dRep = dp ? dp.days.filter((d) => d.worked) : [];
  const dSum = (f: (d: (typeof dRep)[number]) => number) => dRep.reduce((t, d) => t + f(d), 0);
  const dailyReport = dp && (
    <table className="otp-t otp-days otp-rep print">
      <thead>
        <tr><th rowSpan={2}>일</th><th colSpan={2}>출퇴근</th><th colSpan={2}>인정 시각</th><th colSpan={3}>근무 시간</th><th colSpan={4}>수당 내역</th></tr>
        <tr><th>출근</th><th>퇴근</th><th>조출</th><th>연장</th><th>일당</th><th>조출</th><th>연장</th><th>일당</th><th>조출</th><th>연장</th><th>합계</th></tr>
      </thead>
      <tbody>
        {dRep.map((d) => (
          <tr key={d.day} className={d.kind === "휴일" ? "hol" : d.kind === "토요일" ? "sat" : ""}>
            <td className="dn">{+d.day.slice(8)}({d.wd})</td>
            <td className="lt">{d.inT.slice(0, 5)}</td><td className="lt">{d.outT.slice(0, 5)}</td>
            <td className="st">{rng(dEarly(d))}</td><td className="st">{rng(dOt(d))}</td>
            <td>{h(d.baseH)}</td><td>{h(d.early)}</td><td>{h(d.extra - d.early)}</td>
            <td className="r">{won(d.baseWon)}</td><td className="r">{d.earlyWon ? won(d.earlyWon) : ""}</td><td className="r">{d.otWon ? won(d.otWon) : ""}</td>
            <td className="r"><b>{won(d.amount)}</b></td>
          </tr>
        ))}
        {!dRep.length && <tr><td colSpan={12} className="none">근무한 날이 없습니다.</td></tr>}
      </tbody>
      <tfoot>
        <tr><td colSpan={5} className="l">합계 {dp.workDays}일</td>
          <td>{h(dSum((d) => d.baseH))}</td><td>{h(dp.early)}</td><td>{h(dp.extra - dp.early)}</td>
          <td className="r">{won(dp.base)}</td><td className="r">{won(dSum((d) => d.earlyWon))}</td><td className="r">{won(dSum((d) => d.otWon))}</td><td className="r">{won(dp.supply)}</td></tr>
        <tr><td colSpan={11} className="l">부가세 {Math.round(dcfg!.vat * 100)}% (계산서 발행)</td><td className="r">{won(dp.vat)}</td></tr>
        <tr><td colSpan={11} className="l"><b>총 합계</b></td><td className="r"><b>{won(dp.total)}</b></td></tr>
      </tfoot>
    </table>
  );
  const lineTable = (
    <table className="otp-t otp-lines">
      <thead><tr><th className="l">구분</th><th>시간</th><th>배율</th><th className="r">금액</th></tr></thead>
      <tbody>
        {lines.map(([k, l, rate]) => <tr key={k}><td className="l">{l}</td><td>{h(c.hours[k])}</td><td>{rate * 100}%</td><td className="r"><b>{won(c.amounts[k])}</b></td></tr>)}
        {!lines.length && <tr><td colSpan={4} className="none">수당이 생기는 근무가 없습니다.</td></tr>}
      </tbody>
      <tfoot><tr><td className="l">합계</td><td>{h(BUCKETS.reduce((t, [k]) => t + c.hours[k], 0))}</td><td className="calc">시급 {won(wage)}원</td><td className="r"><b>{won(c.total)}</b></td></tr></tfoot>
    </table>
  );

  return (
    <div className="ux-page">
      <UxHead crumb="인사노무 › 근태관리 › 직원별 근태" title="잔업·수당 계산" menu={ATT_MENU} right={<PersonTabs on="pay" month={month} emp={emp} admin />} />

      {/* 인쇄·PDF: 한 달 전체 보고서 (A4 세로 한 장) */}
      {/* 보고서는 인정된 근무가 있는 날만 (2026-12-02 B안). 배율별 금액 표는 화면에만 */}
      <div className="print-only doc-page edit-print pw-print otp-doc" data-maxz="1">
        <div className="pw-ph">
          <div className="pw-pt"><img src="/logo.png" alt="" /><h1>{emp} 잔업시간 및 수당계산서</h1><small>{dept}</small></div>
          <table className="pw-sign"><tbody>
            <tr>{PAY_STEPS.map(([k, l]) => <th key={k}>{l}</th>)}</tr>
            <tr>{PAY_STEPS.map(([k]) => <td key={k}>{close[k] ? <span className="pw-by">{close[k]!.by && <b>{close[k]!.by}</b>}{close[k]!.at.slice(2).replaceAll("-", ".")}</span> : null}</td>)}</tr>
          </tbody></table>
        </div>
        {dp ? <>
          <table className="pw-tot print otp-ptot"><tbody><tr>
            <td><span>근무일</span><b>{dp.workDays}</b>일</td>
            <td><span>조출·연장</span><b>{h(dp.extra) || "0"}</b>시간</td>
            <td><span>공급가액</span><b>{won(dp.supply)}</b>원</td>
            <td><span>부가세 {Math.round(dcfg!.vat * 100)}%</span><b>{won(dp.vat)}</b>원</td>
            <td className="sum"><span>합계</span><b>{won(dp.total)}</b>원</td>
          </tr></tbody></table>
          {dailyReport}
        </> : <>
        <table className="pw-tot print otp-ptot"><tbody><tr>
          {GK.map((g) => <td key={g}><span className={`g-${g}`}>{g}</span><b>{h(gh(c.hours, g))}</b>시간</td>)}
          <td className="sum"><span>수당 합계</span><b>{won(c.total)}</b>원</td>
        </tr></tbody></table>
        {reportTable}</>}
        <div className="otp-pfoot"><p className="pw-pf">위 잔업시간 및 수당이 맞음을 확인합니다.<br />출력일 {todayKst()}</p></div>
      </div>

      <div className="noprint pw otp-screen">
        <div className="otp-bar">
          <span className="otp-nav">
            {at > 0 ? <Link className="pw-btn" href={href(names[at - 1])} scroll={false}>‹ 앞 사람</Link> : <span className="pw-btn off">‹ 앞 사람</span>}
            <Suspense>
              <ParamSelect name="month" value={month} options={months.map((x) => [x, `${x.slice(0, 4)}년 ${+x.slice(5)}월`])} />
              <ParamSelect name="emp" value={emp} options={names.map((n) => [n, `${n}${wages[n] ? "" : " (시급 없음)"}`])} />
            </Suspense>
            {at < names.length - 1 ? <Link className="pw-btn" href={href(names[at + 1])} scroll={false}>다음 사람 ›</Link> : <span className="pw-btn off">다음 사람 ›</span>}
            <Suspense><ScopeSearch view="edit" added={scope.extra} candidates={scope.outside} deptOf={scope.deptOf} /></Suspense>
          </span>
          <WageForm name={emp} wage={wage} />
          <span className="sp" />
          <PdfButtons name={`수당계산서_${month}_${emp}`} count={0} note="인정된 근무만 · A4 세로 · 결재란 포함" />
        </div>

        {issues.length > 0 && (
          <div className="otp-issues" role="alert">
            <b>확인할 것 {issues.length}건</b>
            <ul>{issues.slice(0, 8).map((x, i) => <li key={i}>{x.text}</li>)}{issues.length > 8 && <li>외 {issues.length - 8}건</li>}</ul>
            <Link className="pw-btn pri" href={fixHref}>직원별 근태에서 고치기 ›</Link>
          </div>
        )}

        <div className="otp-top">
          <section className="otp-card">
            <div className="otp-h">
              <div><small>{y}년 {m}월 · 직원별 근태에서 자동 집계</small><h2>{emp} <span>{dept}</span></h2></div>
              <div className="otp-total"><small>{dp ? `합계 (부가세 ${Math.round(dcfg!.vat * 100)}% 포함)` : "수당 합계"}</small><b>{won(dp ? dp.total : c.total)}<span>원</span></b></div>
            </div>
            {dp
              ? <div className="otp-sum"><div><small>근무일</small><b>{dp.workDays}<span>일</span></b></div><div className="k-조출"><small>조출</small><b>{h(dp.early) || "0"}<span>시간</span></b></div><div className="k-연장"><small>연장</small><b>{h(dp.extra - dp.early) || "0"}<span>시간</span></b></div><div><small>일당</small><b>{won(dcfg!.daily)}<span>원</span></b></div></div>
              : <div className="otp-sum">{FOUR.map((k) => <div key={k} className={`k-${k}`}><small>{k}</small><b>{h(c.sum[k]) || "0"}<span>시간</span></b></div>)}</div>}
            <PaySigns emp={emp} month={month} close={close} />
          </section>
          <section className="otp-card otp-right">{dp ? dailyLines : lineTable}
        {dp ? <details className="otp-law" open><summary>계산 기준 (일당제 · 계산서 발행)</summary>
            <ul className="otp-dnote"><li>출퇴근 기록이 있는 날 = 8시간 = 일당 {won(dcfg!.daily)}원 (토요일·휴일도 같음)</li><li>8시간보다 짧게 일한 날은 일한 시간 × 시급 (08:30~17:30 안, 30분 단위, 점심 뺌)</li><li>인정한 조출·연장 시간은 시급 {won(wage)}원 그대로 더함 (150%·200% 배율 없음)</li><li>공급가액에 부가세 {Math.round(dcfg!.vat * 100)}%를 더해 합계</li></ul></details> :
        <details className="otp-law" open>
            <summary>계산 기준 (회사 규정)</summary>
            <table className="otp-t">
              <thead><tr><th className="l">시간대</th><th>평일</th><th>토요일</th><th>일·공휴일</th></tr></thead>
              <tbody>
                <tr><td className="l">기본 08:30~17:30 <small>점심 뺌</small></td><td>–</td><td>150%</td><td>150%</td></tr>
                <tr><td className="l">조출 06:00~08:30</td><td>150%</td><td>150%</td><td>150%</td></tr>
                <tr><td className="l">연장·야간 18:00~22:00</td><td>150%</td><td>150%</td><td>200%</td></tr>
                <tr><td className="l">심야 22:00~익일 06:00</td><td>200%</td><td>200%</td><td>250%</td></tr>
              </tbody>
            </table>
          </details>}
          </section>
        </div>

        <div className="otp-tabs">
          <h3>날짜별 내역</h3>
          <Suspense><Segment name="all" value={all ? "1" : "0"} label="날짜별 내역 보기" options={[["0", "근무한 날"], ["1", "한 달 전체"]]} /></Suspense>
        </div>
        {dp ? dailyDays(all) : dayTable(shown)}

      </div>
    </div>
  );
}
