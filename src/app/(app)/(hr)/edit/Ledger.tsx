/** 근무 확인부의 장부 조각 (화면·인쇄 공용): 결재 칸, 급여 반영 집계, 한 달 전체 표, 확인 도장.
 *  괘선 표와 검은 글씨가 바탕이고 색은 조출 초록·연장 파랑·휴일 빨강, 출장 칸에만 쓴다 (2026-12). */
import type { ReactNode } from "react";
import { type Close, CLOSE_STEPS, cntKind, type LedgerRow, nightCnt, nightOf, num, type Pay, type PayItem, sumKind, weekHours, weeksOf, WORK_KINDS, shortKind } from "@/lib/인사노무/payView";

const sun = (r: { wd: string; holiday: boolean }) => r.wd === "일" || (r.holiday && r.wd !== "토");
export const dayCls = (r: { wd: string; holiday: boolean }) => (sun(r) ? " sun" : r.wd === "토" ? " sat" : "");

/** 확인 도장 (Y 인정 / W 확인 전 / N 인정 안 함). onClick이 없으면 도장만 */
export function Stamp({ x, big, disabled, onClick }: { x: PayItem; big?: boolean; disabled?: boolean; onClick?: () => void }) {
  const cls = `pw-st s-${x.state}${big ? " lg" : ""}`;
  const text = x.state === "Y" ? "인정" : x.state === "W" ? "확인" : "미인정";
  if (!onClick) return <span className={cls}>{text}</span>;
  return <button type="button" className={cls} disabled={disabled || !!x.why} aria-label={`${shortKind(x.kind)} ${text}`} aria-pressed={x.state === "Y"}
    title={x.why || (x.state === "Y" ? (x.how === "free" ? "신청서 없이 인정되는 근무입니다. 누르면 인정을 끕니다" : "누르면 인정을 취소합니다") : x.state === "W" ? "누르면 인정합니다" : "누르면 다시 확인합니다")} onClick={onClick}>{text}</button>;
}

/** 담당 확인 · 팀장 확인 · 급여 반영 */
export function Signs({ close, cell }: { close: Close; cell?: (k: keyof Close) => ReactNode }) {
  return (
    <table className="pw-sign"><tbody>
      <tr>{CLOSE_STEPS.map(([k, l]) => <th key={k}>{l}</th>)}</tr>
      <tr>{CLOSE_STEPS.map(([k]) => <td key={k}>{close[k] ? <span className="pw-by"><b>{close[k]!.by}</b>{close[k]!.at.slice(2).replaceAll("-", ".")}</span> : null}{cell?.(k)}</td>)}</tr>
    </tbody></table>
  );
}

/** 급여 반영 집계 */
export function Totals({ rows, print }: { rows: { pay: Pay }[]; print?: boolean }) {
  if (print) {
    return (
      <table className="pw-tot print"><tbody><tr>
        {WORK_KINDS.map(([k, l]) => <td key={k}><span className={`k-${l}`}>{l}근무</span><b>{sumKind(rows, k).toFixed(1)}</b>시간</td>)}
        <td><span>야간</span><b>{nightOf(rows).toFixed(1)}</b>시간</td>
      </tr></tbody></table>
    );
  }
  return (
    <table className="pw-tot">
      <thead><tr><th>구분</th><th>인정</th><th>인정 시간</th><th>확인 대기</th><th>미인정</th></tr></thead>
      <tbody>
        {WORK_KINDS.map(([k, l]) => {
          const y = cntKind(rows, k), w = cntKind(rows, k, "W"), no = cntKind(rows, k, "N");
          return <tr key={k}><th className={`k-${l}`}>{l}근무</th><td>{y ? `${y}건` : "–"}</td><td><b>{sumKind(rows, k).toFixed(1)}</b> 시간</td>
            <td className={w ? "" : "z"}>{w ? `${w}건 · ${sumKind(rows, k, "W").toFixed(1)}` : "–"}</td><td className="z">{no ? `${no}건` : "–"}</td></tr>;
        })}
        <tr><th>야간</th><td>{nightCnt(rows) ? `${nightCnt(rows)}건` : "–"}</td><td><b>{nightOf(rows).toFixed(1)}</b> 시간</td><td className="z">–</td><td className="z">–</td></tr>
      </tbody>
    </table>
  );
}

/** 한 달 전체 (인쇄도 이 표 그대로) */
export function MonthTable({ rows, print, sel, onPick, stamp, placeCell }: { rows: LedgerRow[]; print?: boolean; sel?: string; onPick?: (day: string) => void; stamp?: (day: string, x: PayItem) => ReactNode; placeCell?: (day: string) => ReactNode }) {
  return (
    <table className={`pw-month${print ? " print" : ""}`}>
      <thead><tr><th>일</th><th>요일</th><th>출근</th><th>퇴근</th><th>조출</th><th>연장</th><th>휴일</th><th>야간</th><th className="l">근무지</th><th className="l">업무내용</th><th className="l">인원</th><th>신청서</th><th>확인</th></tr></thead>
      {weeksOf(rows).map((w, n) => (
        <tbody key={n}>
          {w.map((r) => {
            const idle = !r.in && !r.out && !r.leave.length && !r.work && !r.place;
            return (
              <tr key={r.day} className={`${idle ? "idle" : ""}${r.trip ? " trip" : ""}${dayCls(r)}${sel === r.day ? " sel" : ""}`} onClick={onPick ? () => onPick(r.day) : undefined}>
                <td className="d">{onPick ? <button type="button" aria-label={`${+r.day.slice(8)}일 보기`}>{+r.day.slice(8)}</button> : +r.day.slice(8)}</td><td className="w">{r.wd}</td>
                <td className="tm">{r.in}{r.inStd && <i>({r.inStd})</i>}</td><td className="tm">{r.noOut ? <em>없음</em> : r.out}{r.outStd && <i>({r.outStd})</i>}</td>
                {WORK_KINDS.map(([k, l]) => {
                  const x = r.pay.items.find((i) => i.kind === k);
                  return <td key={k}>{!x || x.state === "N" ? "" : x.state === "W" ? <span className="wait">({x.hours.toFixed(1)})</span> : <b className={`k-${l}`}>{x.hours ? num(x.hours) : "–"}</b>}</td>;
                })}
                <td>{r.pay.items.some((x) => x.state === "Y") && <b>{num(r.pay.night)}</b>}</td>
                <td className="l pc" onClick={placeCell ? (e) => e.stopPropagation() : undefined}>{placeCell && (r.in || r.out || r.place) ? placeCell(r.day) : r.place}</td>
                <td className="l tx">{r.leave.length > 0 && <span className="lv">{r.leave.join(", ")}</span>}{r.work}</td>
                <td className="l mt">{r.mates.map((x, i) => <span key={x}>{x}{i < r.mates.length - 1 ? ", " : ""}</span>)}</td>
                <td className="fm">{r.form === "없음" ? <em>없음</em> : r.form === "미인정" ? <span className="wait">미인정</span> : r.form}</td>
                <td className="ok" onClick={stamp ? (e) => e.stopPropagation() : undefined}>{r.pay.items.map((x) => <span key={x.kind}>{stamp ? stamp(r.day, x) : <Stamp x={x} />}</span>)}</td>
              </tr>
            );
          })}
          <tr className="wsum"><td colSpan={4} className="l"><b>{n + 1}주</b> 근무 {w.filter((r) => r.in || r.out).length}일</td>
            {WORK_KINDS.map(([k]) => <td key={k}>{num(sumKind(w, k))}</td>)}<td>{num(nightOf(w))}</td>
            <td colSpan={5} className="l">주 근로 <b>{weekHours(w).toFixed(1)}</b>시간 <span>/ 52시간</span></td></tr>
        </tbody>
      ))}
    </table>
  );
}
