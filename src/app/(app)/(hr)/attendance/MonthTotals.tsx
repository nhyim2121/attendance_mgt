/** 근태 대시보드의 월 근태 집계 표 (화면 안에서 굴리고, 인쇄하면 이 표만 한 장에) */
import Link from "next/link";
import CsvButton from "@/components/CsvButton";
import PrintButton from "@/components/PrintButton";
import { r1, TOTAL_HEAD, type TotalRow } from "@/lib/인사노무/monthTotals";

const f = (x: number) => (x ? String(r1(x)) : "");

export default function MonthTotals({ month, rows, overtimeMin }: { month: string; rows: TotalRow[]; overtimeMin: number }) {
  const tot = (k: Exclude<keyof TotalRow, "emp" | "dept">) => rows.reduce((t, r) => t + r[k], 0);
  const title = `${+month.slice(0, 4)}년 ${+month.slice(5)}월`;
  return (
    <section className="ux-panel ux-rise mt" id="month-total" style={{ animationDelay: ".42s" }}>
      <div className="mt-h">
        <h2>월 근태 집계<small>{title} · {rows.length}명</small></h2>
        <span className="noprint">
          <CsvButton name={`월근태집계_${month}.csv`} label="엑셀(CSV)" head={TOTAL_HEAD}
            rows={rows.map((r) => [r.dept, r.emp, r.work, r1(r.hours), r1(r.overtime), r1(r.night), r1(r.holiday), r.late, r.early, r1(r.vac), r.trip])} />
          <PrintButton label="인쇄" />
        </span>
      </div>
      {rows.length ? (
        <div className="mt-w" tabIndex={0} role="region" aria-label={`${title} 월 근태 집계 표`}>
          <table className="mt-t">
            <thead><tr>{["부서", "이름", "근무일", "실근로", "연장", "야간", "휴일", "지각", "조퇴", "휴가", "출장·교육·외근"].map((h, i) => <th key={h} className={i >= 2 ? "r" : ""}>{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.emp}>
                <td className="d">{r.dept}</td><td><Link href={`/person?emp=${encodeURIComponent(r.emp)}&month=${month}`}>{r.emp}</Link></td>
                <td className="r">{r.work || ""}</td><td className="r">{f(r.hours)}</td><td className="r ot">{f(r.overtime)}</td><td className="r">{f(r.night)}</td><td className="r hol">{f(r.holiday)}</td>
                <td className={`r${r.late >= 3 ? " hol" : ""}`}>{r.late || ""}</td><td className="r">{r.early || ""}</td><td className="r">{f(r.vac)}</td><td className="r">{r.trip || ""}</td>
              </tr>))}</tbody>
            <tfoot><tr><td colSpan={2}>합계</td><td className="r">{tot("work")}</td><td className="r">{Math.round(tot("hours")).toLocaleString()}</td><td className="r">{r1(tot("overtime"))}</td><td className="r">{r1(tot("night"))}</td><td className="r">{r1(tot("holiday"))}</td><td className="r">{tot("late")}</td><td className="r">{tot("early")}</td><td className="r">{r1(tot("vac"))}</td><td className="r">{tot("trip")}</td></tr></tfoot>
          </table>
        </div>
      ) : <p className="ux-sub">{title} 기록이 없습니다.</p>}
      <p className="mt-n">시간 단위. 연장 = 평일 퇴근 기준 + {overtimeMin}분 이후, 야간 = 22:00~06:00, 휴일 = 주말·공휴일 근로, 휴가 = 연차 차감 일수. 지각 3회 이상은 빨간색.</p>
    </section>
  );
}
