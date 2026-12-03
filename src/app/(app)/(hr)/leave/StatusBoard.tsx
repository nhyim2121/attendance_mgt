"use client";

/** 직원별 연차현황표 (2026-12-01 재구성): 찾기·부서·상태·정렬, 줄을 누르면 그 사람 창(LeaveWindow)이 화면 가운데 열린다. */
import { useMemo, useState } from "react";
import { leaveBg, leaveFg } from "@/lib/인사노무/leaveColors";
import LeaveWindow, { n4, type WinEnv, type WinRow, type WinTab } from "./LeaveWindow";

export interface BoardRow extends WinRow { give: [string, string?][]; days: Record<string, number>; tips: Record<string, string>; mark: [string, string] | null }

const rateOf = (r: BoardRow) => (r.total ? (r.used / r.total) * 100 : 0);
/** 구분 단추 (2026-12-03): 전체 · 부서별 · 초과 사용 · 1년 미만 (입사일 순 고정, 부서·정렬 고르기는 뺌) */
const stateOf = (k: string): ((r: BoardRow) => boolean) =>
  k === "" ? () => true : k === "over" ? (r) => r.remain < 0 : k === "new" ? (r) => r.isNew : (r) => r.dept === k.slice(2);

export default function StatusBoard({ rows, heads, types, depts, env }: { rows: BoardRow[]; heads: [string, string?][]; types: string[]; depts: string[]; env: WinEnv }) {
  const [q, setQ] = useState(""), [st, setSt] = useState("");
  const [open, setOpen] = useState<string | null>(null), [tab, setTab] = useState<WinTab>("items");
  const base = useMemo(() => rows.filter((r) => !q.trim() || `${r.name}${r.dept}${r.rank}`.includes(q.trim())), [rows, q]);
  const shown = useMemo(() => base.filter(stateOf(st)), [base, st]);
  const segs: [string, string][] = [["", "전체"], ...depts.map((d): [string, string] => [`d:${d}`, d]), ["over", "초과 사용"], ["new", "1년 미만"]];
  const sum = (f: (r: BoardRow) => number) => n4(shown.reduce((t, r) => t + f(r), 0));
  const cur = open === null ? null : rows.find((r) => r.name === open) ?? null;
  const show = (name: string, t: WinTab) => { setTab(t); setOpen(name); };
  const move = (d: 1 | -1) => {
    const list = shown.some((r) => r.name === open) ? shown : rows;
    const i = list.findIndex((r) => r.name === open);
    const to = list[(i + d + list.length) % list.length];
    if (tab === "hw" && !to.hw) setTab("items");
    setOpen(to.name);
  };
  return (
    <section className="ux-panel ls">
      <div className="ls-h">
        <h2>직원별 연차현황표<small>{shown.length === rows.length ? `${rows.length}명` : `${shown.length}명 / ${rows.length}명`}</small></h2>
        <div className="ls-tools noprint">
          <div className="ls-seg" role="group" aria-label="구분">{segs.map(([k, l]) => { const n = base.filter(stateOf(k)).length; return <button key={k} type="button" aria-pressed={st === k} className={`${st === k ? "on" : ""}${k.startsWith("d:") ? " dp" : ""}`} onClick={() => setSt(k)}>{l} <b>{n}</b></button>; })}</div>
          <input type="search" aria-label="직원 찾기" placeholder="이름·부서 찾기" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="tbl-wrap ls-w" tabIndex={0} role="region" aria-label="직원별 연차현황표">
        <table className="ls-t">
          <thead><tr><th>부서</th><th>이름</th><th className="j">입사일</th>{heads.map(([h, t]) => <th key={h} className="c" title={t}>{h}</th>)}<th className="c">총 부여</th><th className="c">사용</th><th className="c">잔여</th><th className="rt">사용률</th>{types.map((t) => <th key={t} className="c ty" style={{ color: leaveFg(t) }}>{t}</th>)}<th className="noprint" aria-label="관리" /></tr></thead>
          <tbody>{shown.map((r) => {
            const rate = rateOf(r);
            return (
              <tr key={r.name} onClick={() => show(r.name, "items")}>
                <td className="d">{r.dept}</td>
                <td className="nm"><b>{r.name}</b> <span>{r.rank}</span>{r.isNew && <i title="입사 1년 미만: 쓴 휴가는 월차로 셉니다">1년 미만</i>}</td>
                <td className="j">{r.joinDate ?? "-"}</td>
                {r.give.map(([v, t], i) => { const adj = /조정|포상/.test(heads[i]?.[0] ?? ""), n = parseFloat(v); return <td key={i} className={`c${adj && n < 0 ? " adj-neg" : adj && n > 0 ? " adj-pos" : ""}`} title={t}>{v}</td>; })}
                <td className="c"><b>{n4(r.total)}</b></td><td className="c">{n4(r.used)}</td>
                <td className="c"><span className={`ls-r${r.remain < 0 ? " neg" : r.remain <= 2 ? " low" : ""}`}>{n4(r.remain)}</span>{r.mark && <span className="ls-mk" title={r.mark[1]}>{r.mark[0]}</span>}</td>
                <td className="rt"><div><span><i className={rate > 100 ? "over" : ""} style={{ width: `${Math.min(100, rate)}%` }} /></span>{Math.round(rate)}%</div></td>
                {types.map((t) => <td key={t} className="c ty" title={r.tips[t]}>{r.days[t] ? <span style={{ color: leaveFg(t), background: leaveBg(t) }}>{n4(r.days[t])}</span> : ""}</td>)}
                <td className="act noprint" onClick={(e) => e.stopPropagation()}>
                  <button type="button" onClick={() => show(r.name, "items")} aria-label={`${r.name} 휴가 등록·수정·삭제`}>등록·수정</button>
                  <button type="button" onClick={() => show(r.name, "grant")} aria-label={`${r.name} 휴가 생성`}>생성</button>
                  {r.hw && <button type="button" onClick={() => show(r.name, "hw")} aria-label={`${r.name} 하이웍스 숫자 ${r.hw.isNew ? "넣기" : "수정"}`}>숫자</button>}
                </td>
              </tr>
            );
          })}
          {!shown.length && <tr><td className="no" colSpan={8 + heads.length + types.length}>조건에 맞는 직원이 없습니다.</td></tr>}</tbody>
          {shown.length > 0 && <tfoot><tr><td colSpan={3 + heads.length}>합계 {shown.length}명</td><td className="c">{sum((r) => r.total)}</td><td className="c">{sum((r) => r.used)}</td><td className="c">{sum((r) => r.remain)}</td><td className="rt">{(() => { const t = shown.reduce((x, r) => x + r.total, 0); return t ? `${Math.round((shown.reduce((x, r) => x + r.used, 0) / t) * 100)}%` : ""; })()}</td>{types.map((t) => <td key={t} className="c">{sum((r) => r.days[t] ?? 0)}</td>)}<td className="noprint" /></tr></tfoot>}
        </table>
      </div>
      {cur && <LeaveWindow r={cur} env={env} tab={tab} setTab={setTab} onClose={() => setOpen(null)} onMove={move} />}
    </section>
  );
}
