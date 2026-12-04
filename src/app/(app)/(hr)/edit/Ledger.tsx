/** 근무 확인부의 장부 조각 (화면·인쇄 공용): 결재 칸, 급여 반영 집계, 한 달 전체 표, 확인 도장.
 *  로고 색(연장 남색·조출 파랑·휴일 빨강, 출장 칸 옅은 남색)과 둥근 표 (2026-12-01). */
import type { ReactNode } from "react";
import { type Close, CLOSE_STEPS, cntKind, hideDailyItem, type LedgerRow, nightCnt, nightOf, num, type Pay, type PayItem, sumKind, weekHours, weeksOf, WORK_KINDS, shortKind } from "@/lib/인사노무/payView";
import { CAT_KEYS } from "@/lib/인사노무/overtimePay";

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

/** 담당 확인 · 팀장 확인 · 직원 확인 */
export function Signs({ close, cell }: { close: Close; cell?: (k: keyof Close) => ReactNode }) {
  return (
    <table className="pw-sign"><tbody>
      <tr>{CLOSE_STEPS.map(([k, l]) => <th key={k}>{l}</th>)}</tr>
      <tr>{CLOSE_STEPS.map(([k]) => <td key={k}>{close[k] ? <span className="pw-by"><b>{close[k]!.by}</b>{close[k]!.at.slice(2).replaceAll("-", ".")}</span> : null}{cell?.(k)}</td>)}</tr>
    </tbody></table>
  );
}

/** 수당 기준 칸 설명 */
const CAT_NOTE: Record<string, string> = { 연장: "평일·토 18~22시, 조출, 토요일 · 150%", 휴일: "일·공휴일 기본 · 150%", 연장야간: "평일·토 22~06시 · 200%", 휴일야간: "일·공휴일 18~22시 · 200%", 휴일심야: "일·공휴일 22~06시 · 250%" };
/** 급여 반영 집계 */
export function Totals({ rows, print, cats }: { rows: { pay: Pay }[]; print?: boolean; cats?: [string, number][] }) {
  if (print) {
    // 수당 기준 칸 (연장·휴일·연장야간·휴일야간·휴일심야 중 있는 것)
    if (cats) return (
      <table className="pw-tot print pw-cats"><tbody><tr>
        {cats.length ? cats.map(([l, h]) => <td key={l}><span className={`g-${l}`}>{l}</span><b>{h.toFixed(1)}</b>시간</td>) : <td><span>인정된 근무</span><b>0</b>시간</td>}
      </tr></tbody></table>
    );
    return (
      <table className="pw-tot print"><tbody><tr>
        {WORK_KINDS.map(([k, l]) => <td key={k}><span className={`k-${l}`}>{l}근무</span><b>{sumKind(rows, k).toFixed(1)}</b>시간</td>)}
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
        {cats ? <>
          <tr className="pw-cat-h"><th colSpan={5}>수당 기준 시간 <small>인정한 근무를 시간대별로 (잔업·수당 계산과 같음)</small></th></tr>
          {cats.length ? cats.map(([l, h]) => <tr key={l} className="pw-cat"><th className={`g-${l}`}>{l}</th><td colSpan={2}><b>{h.toFixed(1)}</b> 시간</td><td colSpan={2} className="z">{CAT_NOTE[l] ?? ""}</td></tr>)
            : <tr className="pw-cat"><th>–</th><td colSpan={4} className="z">인정된 근무가 없습니다.</td></tr>}
        </> : <tr><th>야간</th><td>{nightCnt(rows) ? `${nightCnt(rows)}건` : "–"}</td><td><b>{nightOf(rows).toFixed(1)}</b> 시간</td><td className="z">–</td><td className="z">–</td></tr>}
      </tbody>
    </table>
  );
}

const WD = [..."일월화수목금토"];
/** 인쇄용 달력 (화면 달력과 같은 내용). 종이 한 장 높이를 채운다 */
export function MonthCal({ rows }: { rows: LedgerRow[] }) {
  return (
    <table className="pw-cal print">
      <thead><tr>{WD.map((w, i) => <th key={w} className={i === 0 ? "sun" : i === 6 ? "sat" : ""}>{w}</th>)}<th>주 합계</th></tr></thead>
      <tbody>{weeksOf(rows).map((w, n) => {
        const lead = n === 0 && w.length ? WD.indexOf(w[0].wd) : 0, tail = 7 - lead - w.length;
        return (
          <tr key={n} style={{ height: `${100 / weeksOf(rows).length}%` }}>
            {Array.from({ length: lead }, (_, i) => <td key={`a${i}`} className="x" />)}
            {w.map((r) => (
              <td key={r.day} className={`${dayCls(r)}${r.trip ? " trip" : ""}${!r.in && !r.out && !r.leave.length ? " idle" : ""}`}>
                <b className="dn">{+r.day.slice(8)}</b>
                {(r.in || r.out) && <span className="t">{r.in}–{r.noOut ? <em>없음</em> : r.out}</span>}
                {r.leave.length > 0 && <span className="lv">{r.leave.join(", ")}</span>}
                {r.trip && r.place.trim() && <span className="pl">{r.place}</span>}
                {r.pay.items.filter((x) => x.state !== "N" && !hideDailyItem(r, x.kind)).map((x) => (
                  <span key={x.kind} className="it">{x.state === "Y" ? <b className={`k-${shortKind(x.kind)}`}>{shortKind(x.kind)} {num(x.hours) || "–"}</b> : <span className="wait">{shortKind(x.kind)} ({x.hours.toFixed(1)})</span>}<Stamp x={x} /></span>
                ))}
              </td>
            ))}
            {Array.from({ length: tail }, (_, i) => <td key={`b${i}`} className="x" />)}
            <td className="sum"><span><b>{weekHours(w).toFixed(1)}</b> 시간</span>{["근무시간", ...CAT_KEYS].map((g) => { const x = w.reduce((t, r) => t + (r.cats[g] ?? 0), 0); return x ? <small key={g}>{g} {x.toFixed(1)}</small> : null; })}</td>
          </tr>
        );
      })}</tbody>
    </table>
  );
}

/** 한 달 전체 (인쇄도 이 표 그대로) */
export function MonthTable({ rows, print, sel, onPick, stamp, placeCell, stdCell }: { rows: LedgerRow[]; print?: boolean; sel?: string; onPick?: (day: string) => void; stamp?: (day: string, x: PayItem) => ReactNode; placeCell?: (day: string) => ReactNode; stdCell?: (day: string, side: "in" | "out", shown: string) => ReactNode }) {
  const std = (day: string, side: "in" | "out", v: string) => stdCell?.(day, side, v) ?? (v && <i>({v})</i>);
  // 날짜별 칸 = 수당 기준 (연장·휴일·연장야간·휴일야간·휴일심야 중 그 달에 있는 것, 2026-12-02)
  const cols: string[] = [...(rows.some((r) => r.cats?.근무시간) ? ["근무시간"] : []), ...CAT_KEYS.filter((g) => rows.some((r) => r.cats?.[g] || r.wait?.[g]))]; // 일당제는 근무시간 + 연장
  if (!cols.length) cols.push("연장", "휴일");
  return (
    <table className={`pw-month${print ? " print" : ""}`}>
      <thead><tr><th>일</th><th>요일</th><th>출근</th><th>퇴근</th>{cols.map((g) => <th key={g} className={`g-${g}`}>{g}</th>)}<th className="l">근무지</th><th className="l">업무내용</th><th className="l">인원</th><th>신청서</th><th>확인</th></tr></thead>
      {weeksOf(rows).map((w, n) => (
        <tbody key={n}>
          {w.map((r) => {
            const idle = !r.in && !r.out && !r.leave.length && !r.work && !r.place;
            // 휴일·조출·연장 날은 출퇴근 시각(작은 시각 포함)을 그 근무 색으로: 조출+연장이면 출근은 조출, 퇴근은 연장 색
            const ks = r.pay.items.filter((x) => x.state !== "N").map((x) => shortKind(x.kind));
            const tone = (own: string) => { const k = ks.includes("휴일") ? "휴일" : ks.includes(own) ? own : ks[0]; return k ? ` on k-${k}` : ""; };
            return (
              <tr key={r.day} className={`${idle ? "idle" : ""}${r.trip ? " trip" : ""}${dayCls(r)}${sel === r.day ? " sel" : ""}`} onClick={onPick ? () => onPick(r.day) : undefined}>
                <td className="d">{onPick ? <button type="button" aria-label={`${+r.day.slice(8)}일 보기`}>{+r.day.slice(8)}</button> : +r.day.slice(8)}</td><td className="w">{r.wd}</td>
                <td className={`tm${tone("조출")}`}>{r.inS}{std(r.day, "in", r.inStd)}</td><td className={`tm${tone("연장")}`}>{r.noOut ? <em>없음</em> : r.outS}{std(r.day, "out", r.outStd)}</td>
                {cols.map((g) => <td key={g}>{r.cats[g] ? <b className={`g-${g}`}>{g === "근무시간" ? String(+r.cats[g].toFixed(2)) : num(r.cats[g])}</b> : r.wait[g] ? <span className="wait">({r.wait[g].toFixed(1)})</span> : ""}</td>)}
                <td className="l pc" onClick={placeCell ? (e) => e.stopPropagation() : undefined}>{placeCell && (r.in || r.out || r.place) ? placeCell(r.day) : r.place}</td>
                <td className="l tx">{r.leave.length > 0 && <span className="lv">{r.leave.join(", ")}</span>}{r.work}</td>
                <td className="l mt">{r.mates.map((x, i) => <span key={x}>{x}{i < r.mates.length - 1 ? ", " : ""}</span>)}</td>
                <td className="fm">{r.form === "없음" ? <em>없음</em> : r.form === "미인정" ? <span className="wait">미인정</span> : r.form}</td>
                <td className="ok" onClick={stamp ? (e) => e.stopPropagation() : undefined}>{r.pay.items.map((x) => <span key={x.kind}>{stamp ? stamp(r.day, x) : <Stamp x={x} />}</span>)}</td>
              </tr>
            );
          })}
          <tr className="wsum"><td colSpan={4} className="l"><b>{n + 1}주</b> 근무 {w.filter((r) => r.in || r.out).length}일</td>
            {cols.map((g) => <td key={g}>{num(w.reduce((t, r) => t + (r.cats[g] ?? 0), 0))}</td>)}
            <td colSpan={5} className="l">주 근로 <b>{weekHours(w).toFixed(1)}</b>시간 <span>/ 52시간</span></td></tr>
        </tbody>
      ))}
    </table>
  );
}
