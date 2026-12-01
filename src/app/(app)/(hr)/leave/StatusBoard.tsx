"use client";

/** 직원별 연차현황표 (2026-12-01 재구성): 찾기·부서·상태·정렬, 줄을 누르면 그 사람 창(LeaveWindow)이 화면 가운데 열린다. */
import { useMemo, useState } from "react";
import { leaveBg, leaveFg } from "@/lib/인사노무/leaveColors";
import LeaveWindow, { n4, type WinEnv, type WinRow, type WinTab } from "./LeaveWindow";

export interface BoardRow extends WinRow { give: [string, string?][]; days: Record<string, number>; tips: Record<string, string>; mark: [string, string] | null }

const STATES: [string, string, (r: BoardRow) => boolean][] = [
  ["", "전체", () => true], ["over", "초과 사용", (r) => r.remain < 0], ["low", "2일 이하", (r) => r.remain >= 0 && r.remain <= 2], ["many", "5일 이상", (r) => r.remain >= 5], ["new", "1년 미만", (r) => r.isNew],
];
const rateOf = (r: BoardRow) => (r.total ? (r.used / r.total) * 100 : 0);
const SORTS: [string, string, ((a: BoardRow, b: BoardRow) => number) | null][] = [
  ["join", "입사일 순", null], ["dept", "부서 순", null], ["remain", "잔여 많은 순", (a, b) => b.remain - a.remain], ["less", "잔여 적은 순", (a, b) => a.remain - b.remain], ["rate", "사용률 높은 순", (a, b) => rateOf(b) - rateOf(a)],
];

export default function StatusBoard({ rows, heads, types, depts, env }: { rows: BoardRow[]; heads: [string, string?][]; types: string[]; depts: string[]; env: WinEnv }) {
  const [q, setQ] = useState(""), [dept, setDept] = useState(""), [st, setSt] = useState(""), [sort, setSort] = useState("join");
  const [open, setOpen] = useState<string | null>(null), [tab, setTab] = useState<WinTab>("items");
  const base = useMemo(() => rows.filter((r) => (!dept || r.dept === dept) && (!q.trim() || `${r.name}${r.dept}${r.rank}`.includes(q.trim()))), [rows, dept, q]);
  const shown = useMemo(() => {
    const xs = base.filter(STATES.find((s) => s[0] === st)![2]);
    if (sort === "dept") return [...xs].sort((a, b) => depts.indexOf(a.dept) - depts.indexOf(b.dept));
    const f = SORTS.find((s) => s[0] === sort)![2];
    return f ? [...xs].sort(f) : xs;
  }, [base, st, sort, depts]);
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
          <div className="ls-seg" role="group" aria-label="상태">{STATES.map(([k, l, f]) => { const n = base.filter(f).length; return <button key={k} type="button" aria-pressed={st === k} className={st === k ? "on" : ""} onClick={() => setSt(k)}>{l} <b>{n}</b></button>; })}</div>
          <select aria-label="부서" value={dept} onChange={(e) => setDept(e.target.value)}><option value="">모든 부서</option>{depts.map((d) => <option key={d}>{d}</option>)}</select>
          <select aria-label="정렬" value={sort} onChange={(e) => setSort(e.target.value)}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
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
                {r.give.map(([v, t], i) => <td key={i} className="c" title={t}>{v}</td>)}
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
