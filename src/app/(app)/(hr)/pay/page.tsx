/** 잔업시간 및 수당계산서 (2026-12-02): 근무 확인부(직원별 근태)에서 인정한 조출·연장·휴일근무를 시간대별로 나눠, 직원마다 다른 시급으로 수당을 센다.
 *  시급은 직원 민감 정보라 관리자만 본다. 직원별 근태현황표(근무 확인부)와는 따로 둔 화면. */
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ParamSelect } from "@/components/ParamControls";
import PrintButton from "@/components/PrintButton";
import { UxHead } from "@/components/ux/Kit";
import { requireUser } from "@/lib/auth";
import { ruleFor } from "@/lib/config";
import { ATT_MENU } from "@/lib/인사노무/attMenu";
import { loadBase, type SearchParams } from "@/lib/인사노무/data";
import { BUCKETS, monthPay } from "@/lib/인사노무/overtimePay";
import { personMonth } from "@/lib/인사노무/personMonth";
import { loadHourly } from "@/lib/인사노무/private";
import { todayKst } from "@/lib/time";
import WageForm from "./WageForm";

export const metadata = { title: "잔업·수당 계산 · 근태관리통합시스템" };
const h = (x: number) => (x ? String(Math.round(x * 100) / 100) : "");
const won = (x: number) => Math.round(x).toLocaleString("ko-KR");
const hm = (m: number) => `${String(Math.floor((m % 1440) / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export default async function PayPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const u = await requireUser();
  if (u.role !== "관리자") redirect("/"); // 시급이 들어 있어 관리자만
  const sp = await searchParams;
  const base = await loadBase();
  const months = base.months.map((m) => m.month).reverse();
  const month = months.includes(String(sp.month)) ? String(sp.month) : months[0];
  const { build, rule, holidays, records } = await personMonth(month);
  const names = base.roster.map((r) => r.name).filter((n) => records.some((r) => r.emp === n));
  const emp = names.includes(String(sp.emp)) ? String(sp.emp) : names.includes("명로완") ? "명로완" : names[0];
  const { rows, me } = build(emp);
  const wages = await loadHourly();
  const wage = wages[emp] ?? 0;
  const er = ruleFor(rule, emp);
  const c = monthPay(rows, wage, er, holidays);
  const [y, m] = month.split("-").map(Number);
  const worked = c.days.filter((d) => d.spans.length);
  const lines = BUCKETS.filter(([k]) => c.hours[k]);
  const head = (
    <div className="otp-bar noprint">
      <Suspense>
        <ParamSelect name="month" label="기준 월" value={month} options={months.map((x) => [x, `${x.slice(0, 4)}년 ${+x.slice(5)}월`])} />
        <ParamSelect name="emp" label="직원" value={emp} options={names.map((n) => [n, `${n}${wages[n] ? "" : " (시급 없음)"}`])} />
      </Suspense>
      <WageForm name={emp} wage={wage} />
      <span className="sp" />
      <PrintButton label="인쇄 / PDF" />
    </div>
  );
  return (
    <div className="ux-page">
      <UxHead crumb="인사노무 › 근태관리" title="잔업·수당 계산" menu={ATT_MENU} />
      {head}
      {!wage && <div className="msg warn noprint">{emp}의 시급이 없습니다. 위 칸에 통상시급을 넣고 저장하면 수당이 계산됩니다.</div>}
      <div className="otp print-fill">
        <div className="otp-h">
          <div><small>{y}년 {m}월 · 출력일 {todayKst()}</small><h2>잔업시간 및 수당계산서</h2>
            <p>{emp} <span>{[me?.dept, me?.rank].filter(Boolean).join(" ")}</span> · 시급 <b>{wage ? `${won(wage)}원` : "미입력"}</b></p></div>
          <div className="otp-total"><small>수당 합계</small><b>{won(c.total)}<span>원</span></b></div>
        </div>

        <div className="otp-sum">
          {(["조출", "연장", "휴일", "심야"] as const).map((k) => <div key={k} className={`k-${k}`}><small>{k}</small><b>{h(c.sum[k]) || "0"}<span>시간</span></b></div>)}
        </div>

        <table className="otp-t otp-lines">
          <thead><tr><th className="l">구분</th><th>시간</th><th>배율</th><th className="l">계산</th><th className="r">금액</th></tr></thead>
          <tbody>
            {lines.map(([k, l, rate]) => <tr key={k}><td className="l">{l}</td><td>{h(c.hours[k])}</td><td>{rate * 100}%</td>
              <td className="l calc">{h(c.hours[k])}시간 × {won(wage)}원 × {rate}</td><td className="r"><b>{won(c.amounts[k])}</b></td></tr>)}
            {!lines.length && <tr><td colSpan={5} className="none">인정된 조출·연장·휴일근무가 없습니다.</td></tr>}
          </tbody>
          <tfoot><tr><td className="l">합계</td><td>{h(BUCKETS.reduce((t, [k]) => t + c.hours[k], 0))}</td><td /><td className="l calc">원 단위 반올림</td><td className="r"><b>{won(c.total)}</b></td></tr></tfoot>
        </table>

        <table className="otp-t otp-days">
          <thead>
            <tr><th rowSpan={2}>일</th><th rowSpan={2}>요일</th><th rowSpan={2}>구분</th><th rowSpan={2}>출근</th><th rowSpan={2}>퇴근</th><th rowSpan={2} className="l">인정 시각</th>
              <th colSpan={3}>평일</th><th colSpan={3}>토요일</th><th colSpan={3}>일요일·공휴일</th><th rowSpan={2} className="r">금액</th></tr>
            <tr><th>조출</th><th>연장</th><th>심야</th><th>기본</th><th>연장</th><th>심야</th><th>기본</th><th>연장</th><th>심야</th></tr>
          </thead>
          <tbody>
            {worked.map((d) => (
              <tr key={d.day} className={d.kind === "휴일" ? "hol" : d.kind === "토요일" ? "sat" : ""}>
                <td>{+d.day.slice(8)}</td><td>{d.wd}</td><td>{d.kind}</td><td className="tm">{d.inT.slice(0, 5)}</td><td className="tm">{d.outT.slice(0, 5)}</td>
                <td className="l tm">{d.spans.map(([a, b]) => `${hm(a)}~${hm(b)}`).join(", ")}</td>
                {(["wEarly", "wOt", "wNight", "sBase", "sOt", "sNight", "hBase", "hOt", "hNight"] as const).map((k) => <td key={k}>{h(d.hours[k])}</td>)}
                <td className="r">{won(d.amount)}</td>
              </tr>
            ))}
            {!worked.length && <tr><td colSpan={16} className="none">인정된 근무가 없습니다.</td></tr>}
          </tbody>
          <tfoot><tr><td colSpan={6} className="l">합계 {worked.length}일</td>
            {(["wEarly", "wOt", "wNight", "sBase", "sOt", "sNight", "hBase", "hOt", "hNight"] as const).map((k) => <td key={k}>{h(c.hours[k])}</td>)}
            <td className="r">{won(c.total)}</td></tr></tfoot>
        </table>

        <details className="otp-law" open>
          <summary>계산 기준 (근로기준법 · 회사 규정)</summary>
          <table className="otp-t">
            <thead><tr><th className="l">시간대</th><th>평일</th><th>토요일 (무급휴일)</th><th>일요일·공휴일 (주휴일)</th></tr></thead>
            <tbody>
              <tr><td className="l">기본 08:30~17:30 (점심 12~13시 뺌)</td><td>–</td><td>150%</td><td>150%</td></tr>
              <tr><td className="l">조출 06:00~08:30</td><td>150%</td><td>150%</td><td>150%</td></tr>
              <tr><td className="l">연장 18:00~22:00</td><td>150%</td><td>150%</td><td>200%</td></tr>
              <tr><td className="l">심야 22:00~06:00</td><td>200%</td><td>200%</td><td>250%</td></tr>
            </tbody>
          </table>
          <p>연장근로·야간(심야)근로·휴일근로는 각각 통상임금의 50%를 더 줍니다(근로기준법 제56조). 연장은 18:00부터 인정하고, 17:30~18:00은 세지 않습니다.
            근무 확인부(직원별 근태)에서 <b>인정</b>한 조출·연장·휴일근무만 셉니다. 금액 = 시간 × 시급 × 배율.</p>
        </details>
      </div>
    </div>
  );
}
