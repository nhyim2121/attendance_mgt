/** 근태 대시보드 그림 조각 (2026-12-01): 자리 배치·출근 시각 분포·직원×날짜 격자·부서별 막대·주 52시간·월별 추이.
 *  색은 상태에만: 출근 옅은 남색, 지각 빨강, 출장·교육 파랑, 휴가 개나리, 휴일근무 남색, 기록 없음 빨간 테두리. 글자·마우스 설명을 함께 둔다. */
import Link from "next/link";
import type { BoardRow } from "@/lib/인사노무/analytics";

export type St = "in" | "late" | "trip" | "leave" | "none" | "hw" | "off" | "";
const LABEL: Record<string, string> = { in: "정상", late: "지각", trip: "출장·교육", leave: "휴가", none: "기록 없음", hw: "휴일근무", off: "쉬는 날" };
export const Legend = ({ ks, ot }: { ks: St[]; ot?: boolean }) => <span className="ad-lg">{ks.map((k) => <span key={k}><i className={`st-${k}`} />{LABEL[k]}</span>)}{ot && <span><i className="st-in has-ot" />연장</span>}</span>;

/** 부서마다 한 줄, 사람마다 한 칸 */
export function Seats({ rows, month }: { rows: { dept: string; people: { b: BoardRow; st: St; text: string }[] }[]; month: string }) {
  return (
    <div>{rows.map((r) => (
      <div key={r.dept} className="ad-dep"><b>{r.dept}</b>
        <div>{r.people.map(({ b, st, text }) => <Link key={b.emp} href={`/person?month=${month}&emp=${encodeURIComponent(b.emp)}`} className={`seat st-${st}`} title={`${b.emp} · ${LABEL[st]}${text ? ` · ${text}` : ""}`}>{b.emp}<small>{text || LABEL[st]}</small></Link>)}</div>
        <em>{r.people.filter((x) => x.b.in !== null).length}/{r.people.length}</em></div>
    ))}</div>
  );
}

/** 출근 시각 분포: 점 하나가 한 사람 (5분 단위로 쌓는다) */
export function Arrivals({ xs, base }: { xs: { name: string; min: number; late: boolean }[]; base: number }) {
  if (!xs.length) return null;
  const lo = Math.floor(Math.min(base - 30, ...xs.map((x) => x.min)) / 30) * 30, hi = Math.ceil(Math.max(base + 30, ...xs.map((x) => x.min + 1)) / 30) * 30;
  const X = (m: number) => 2 + ((m - lo) / (hi - lo)) * 96, hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const stack = new Map<number, number>(), step = Math.max(3, Math.round((hi - lo) / 45));
  const dots = [...xs].sort((a, b) => a.min - b.min).map((x) => { const k = Math.floor(x.min / step); const n = stack.get(k) ?? 0; stack.set(k, n + 1); return { ...x, k, n }; });
  const tick = hi - lo > 240 ? 60 : 30, ticks: number[] = [];
  for (let t = lo; t <= hi; t += tick) ticks.push(t);
  const h = 34 + Math.max(...dots.map((d) => d.n + 1)) * 14;
  return (
    <div className="ad-arr"><b>출근 시각</b> <span className="ux-sub">점 하나가 한 사람</span>
      <div className="ad-strip" style={{ height: Math.max(84, h) }}><hr />
        <div className="ln" style={{ left: `${X(base)}%` }}><b>기준 {hm(base)}</b></div>
        {dots.map((d) => <i key={d.name} className={d.late ? "late" : ""} style={{ left: `${X((d.k + 0.5) * step)}%`, bottom: 26 + d.n * 14 }} title={`${d.name} ${hm(d.min)}${d.late ? " 지각" : ""}`} />)}
        {ticks.map((t) => <span key={t} style={{ left: `${X(t)}%` }}>{hm(t)}</span>)}</div></div>
  );
}

export interface HeatRow { emp: string; dept: string; cells: { st: St; ot: boolean; tip: string }[]; hours: number }
/** 직원 × 날짜 격자 + 오른쪽 연장·휴일 시간 막대 */
export function Heat({ rows, month, days }: { rows: HeatRow[]; month: string; days: { n: number; cls: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.hours));
  return (
    <div className="ad-hw"><table className="ad-hm">
      <thead><tr><th className="d" /><th className="n" />{days.map((d) => <th key={d.n} className={d.cls}>{d.n}</th>)}<th className="v">연장·휴일</th></tr></thead>
      <tbody>{rows.map((r, i) => (
        <tr key={r.emp} className={i && rows[i - 1].dept !== r.dept ? "cut" : ""}><td className="d">{i && rows[i - 1].dept === r.dept ? "" : r.dept}</td><td className="n"><Link href={`/person?month=${month}&emp=${encodeURIComponent(r.emp)}`}>{r.emp}</Link></td>
          {r.cells.map((c, j) => <td key={j} title={c.tip || undefined}><i className={`${c.st ? `st-${c.st}` : "st-x"}${c.ot ? " has-ot" : ""}`} /></td>)}
          <td className="v">{r.hours > 0 && <span><i style={{ width: `${(r.hours / max) * 46}%` }} />{r.hours.toFixed(1)}</span>}</td></tr>
      ))}</tbody>
    </table></div>
  );
}

/** 부서별 하루 상태 막대 */
export function DeptBars({ rows }: { rows: { dept: string; n: Partial<Record<St, number>>; total: number; pct: number }[] }) {
  return (
    <div>{rows.map((r) => (
      <div key={r.dept} className="ad-st"><b>{r.dept}</b>
        <div>{(["in", "late", "trip", "leave", "none"] as St[]).map((s) => (r.n[s] ? <i key={s} className={`st-${s}`} style={{ flex: r.n[s] }} title={`${r.dept} ${LABEL[s]} ${r.n[s]}명`}>{r.n[s]}</i> : null))}</div>
        <em>{Math.round(r.pct)}%</em></div>
    ))}</div>
  );
}
export function MiniBars({ title, rows }: { title: string; rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map(([, v]) => v));
  return <div className="ad-mb"><small>{title}</small>{rows.map(([l, v]) => <div key={l}><span>{l}</span><span>{v > 0 && <i style={{ width: `${(v / max) * 66}%` }} />}{v}</span></div>)}</div>;
}
export function Week52({ rows, limit, warn }: { rows: { emp: string; hours: number }[]; limit: number; warn: number }) {
  const max = Math.max(limit + 8, ...rows.map((r) => r.hours));
  return (
    <div>{rows.map((r) => <div key={r.emp} className="ad-wk"><b>{r.emp}</b><div title={`${r.emp} ${r.hours.toFixed(1)}시간`}><i className={r.hours >= warn ? "w" : ""} style={{ width: `${(r.hours / max) * 100}%` }} /><u style={{ left: `${(limit / max) * 100}%` }} /></div><em>{r.hours.toFixed(1)}시간</em></div>)}
      <p className="ad-n">빨간 선 = {limit}시간 · 빨간 막대 = {warn}시간 이상</p></div>
  );
}
export function Trend({ rows }: { rows: { label: string; ot: number; hol: number }[] }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.ot, r.hol]));
  return (
    <>
      <span className="ad-lg"><span><i className="st-trip" />연장</span><span><i className="st-hw" />휴일</span></span>
      <div className="ad-tr">{rows.map((r) => <div key={r.label}><span title={`${r.label} 연장 ${r.ot}시간`}><small>{r.ot || ""}</small><i className="st-trip" style={{ height: `${(r.ot / max) * 100}px` }} /></span><span title={`${r.label} 휴일 ${r.hol}시간`}><small>{r.hol || ""}</small><i className="st-hw" style={{ height: `${(r.hol / max) * 100}px` }} /></span></div>)}</div>
      <div className="ad-trl">{rows.map((r) => <span key={r.label}>{r.label}</span>)}</div>
    </>
  );
}
