"use client";
/** 월중 인원현황표 (2026-12-04): 그달 입·퇴사자 + 말일 현재 인원(부서 × 직군(관리·연구·생산·기타) × 남녀, 전월/당월). 당월에 달라진 칸은 빨간 칸.
 *  부서는 그날의 보직 이력 기준. 인쇄는 결재란 포함 A4 가로 한 장. */
import { useState } from "react";
import CsvButton from "@/components/CsvButton";
import PrintButton from "@/components/PrintButton";
import { deptRankOn, DEPT_ORDER, GRPS, type HrPerson, onDay, sortDepts } from "@/lib/인사노무/hrPeople";

const lastDay = (ym: string) => { const [y, m] = ym.split("-").map(Number); return `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`; };
const shift = (ym: string, n: number) => { const [y, m] = ym.split("-").map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const COLS: [string, string][] = [...GRPS.slice(0, 3).flatMap((g) => [[g, "남"], [g, "여"]] as [string, string][]), ["소계", "남"], ["소계", "여"], ["기타", "남"], ["기타", "여"]];

export default function MonthlyView({ people, today }: { people: HrPerson[]; today: string }) {
  const [ym, setYm] = useState(shift(today.slice(0, 7), -1));
  const max = today.slice(0, 7);
  const start = `${ym}-01`, end = lastDay(ym), pend = lastDay(shift(ym, -1));
  const m = +ym.slice(5);
  const at = (day: string) => people.filter((p) => onDay(p, day)).map((p) => ({ p, dept: deptRankOn(p, day)[0] }));
  const cur = at(end), pre = at(pend);
  const ins = people.filter((p) => p.join >= start && p.join <= end), outs = people.filter((p) => p.leave && p.leave >= start && p.leave <= end);
  const depts = sortDepts([...cur, ...pre].map((x) => x.dept)).sort((a, b) => (DEPT_ORDER.indexOf(a) < 0 ? 99 : DEPT_ORDER.indexOf(a)) - (DEPT_ORDER.indexOf(b) < 0 ? 99 : DEPT_ORDER.indexOf(b)));
  type X = { p: HrPerson; dept: string };
  const v = (xs: X[], g: string, s: string) => xs.filter(({ p }) => (g === "소계" ? p.grp !== "기타" : p.grp === g) && (p.sex || "남") === s).length;
  const noSex = cur.filter(({ p }) => !p.sex).length;
  const rowsOf = (d: string) => { const a = d === "합계" ? pre : pre.filter((x) => x.dept === d), b = d === "합계" ? cur : cur.filter((x) => x.dept === d); return [["전월", a, b], ["당월", b, a]] as [string, X[], X[]][]; };
  const csvRows: (string | number)[][] = [...depts, "합계"].flatMap((d) => rowsOf(d).map(([k, xs]) => [d, k, ...COLS.map(([g, s]) => v(xs, g, s) || ""), xs.length]));

  return (
    <div className="hp">
      <div className="hp-bar noprint">
        <div style={{ display: "flex", alignItems: "center", gap: 4, background: "#fff", border: "1px solid #c6c9ce", borderRadius: 12, padding: 3 }}>
          <button type="button" className="ux-ibtn soft" aria-label="이전 달" onClick={() => setYm(shift(ym, -1))}>‹</button>
          <input type="month" className="hp-inp" aria-label="달" value={ym} max={max} onChange={(e) => e.target.value && setYm(e.target.value)} style={{ border: 0, height: 34 }} />
          <button type="button" className="ux-ibtn soft" aria-label="다음 달" disabled={ym >= max} onClick={() => setYm(shift(ym, 1))}>›</button>
        </div>
        <span className="sp" />
        <CsvButton name={`인원현황표_${ym}.csv`} label="엑셀" head={["부서", "구분", ...COLS.map(([g, s]) => `${g} ${s}`), "합계"]} rows={csvRows} />
        <PrintButton orient="land" label="인쇄 · 저장 (A4 한 장)" className="hp-btn pri" />
      </div>

      <div style={{ display: "flex", alignItems: "flex-end", gap: 16, borderBottom: "2.5px solid #0c3994", boxShadow: "0 2px 0 #e84340", paddingBottom: 8 }}>
        <div style={{ flex: 1 }}><div style={{ fontSize: 12.5, color: "#585b60" }}>주식회사 에쓰엔 · 관리팀</div><div style={{ fontSize: 26, fontWeight: 800, color: "#0c3994", letterSpacing: 1 }}>{m}월 중 인원현황표</div></div>
        <table className="hp-sign"><tbody><tr><th rowSpan={2} style={{ width: 20, color: "#0c3994" }}>결재</th><th>담당</th><th>팀장</th><th>대표이사</th></tr><tr><td /><td /><td /></tr></tbody></table>
      </div>

      <section className="hp-card" aria-label="인원 흐름" style={{ padding: "12px 18px" }}>
        <div className="hp-flow">
          {([[`${+pend.slice(5, 7)}월 말 인원`, pre.length, "#e6edf9", "#0c3994", String(+pend.slice(5, 7))], ["입사", ins.length, "#0c3994", "#fff", "+"], ["퇴사", outs.length, "#e84340", "#fff", "−"], [`${m}월 말 인원`, cur.length, "#0c3994", "#fff", "="]] as const).map(([l, n, bg, fg, mk], i) => (
            <div key={l}><span className="m" style={{ background: bg, color: fg }}>{mk}</span><span><small>{l}</small><b style={{ color: l === "퇴사" ? "#b8232a" : "#0c3994" }}>{n}<span style={{ fontSize: 13, fontWeight: 500, color: "#1a1b1d" }}> 명</span></b></span>{i < 3 && <span className="ln" />}</div>))}
        </div>
      </section>

      <div className="hp-repwrap">
        <section className="hp-card io">
          <h3>{m}월 중 입·퇴사자 현황</h3>
          <table className="hp-rep hp-io">
            <thead><tr><th className="kind" style={{ background: "#0c3994" }} rowSpan={Math.max(ins.length, 3) + 1}>입사</th><th>성명</th><th>부서</th><th>직급</th><th>입사일</th></tr></thead>
            <tbody>
              {ins.map((p) => <tr key={p.name}><td><b>{p.name}</b></td><td>{deptRankOn(p, p.join)[0]}</td><td>{p.rank}</td><td>{p.join}</td></tr>)}
              {Array.from({ length: Math.max(0, 3 - ins.length) }, (_, i) => <tr key={i}><td style={{ height: 24 }}>{!ins.length && !i ? <span style={{ color: "#8a8f98" }}>입사자 없음</span> : ""}</td><td /><td /><td /></tr>)}
            </tbody>
          </table>
          <table className="hp-rep hp-io">
            <thead><tr><th className="kind" style={{ background: "#e84340" }} rowSpan={Math.max(outs.length, 3) + 1}>퇴사</th><th>성명</th><th>부서</th><th>사유</th><th>퇴사일</th></tr></thead>
            <tbody>
              {outs.map((p) => <tr key={p.name}><td><b>{p.name}</b></td><td>{deptRankOn(p, p.leave)[0]}</td><td>{p.leaveReason || "—"}</td><td>{p.leave}</td></tr>)}
              {Array.from({ length: Math.max(0, 3 - outs.length) }, (_, i) => <tr key={i}><td style={{ height: 24 }}>{!outs.length && !i ? <span style={{ color: "#8a8f98" }}>퇴사자 없음</span> : ""}</td><td /><td /><td /></tr>)}
            </tbody>
          </table>
        </section>

        <section className="hp-card mx">
          <h3>{ym.slice(0, 4)}년 {m}월 {+end.slice(8)}일 현재 인원 <small>부서 × 직군 × 성별 · 당월에 달라진 칸은 빨간 칸</small></h3>
          <table className="hp-rep">
            <thead>
              <tr><th rowSpan={2} colSpan={2}>구분</th>{["관리직", "연구직", "생산직", "소계", "기타"].map((g) => <th key={g} colSpan={2} className={g === "소계" ? "sub" : ""}>{g}</th>)}<th rowSpan={2} className="sub">합계</th></tr>
              <tr>{COLS.map(([g, s], i) => <th key={i} className={`${s === "남" ? "m" : "f"}${g === "소계" ? " sub" : ""}`}>{s}</th>)}</tr>
            </thead>
            <tbody>
              {[...depts, "합계"].flatMap((d) => rowsOf(d).map(([k, xs, other], j) => (
                <tr key={d + k} className={`${d === "합계" ? "sum" : ""}${j === 0 ? " prev" : ""}`}>
                  {j === 0 && <th rowSpan={2}>{d}</th>}
                  <td className="k">{k}</td>
                  {COLS.map(([g, s], i) => { const a = v(xs, g, s), b = v(other, g, s); return <td key={i} className={k === "당월" && a !== b ? "ch" : g === "소계" ? "sub" : ""}>{a || ""}</td>; })}
                  <td className={k === "당월" && xs.length !== other.length ? "ch" : "tot"}>{xs.length || ""}</td>
                </tr>)))}
            </tbody>
          </table>
          <p style={{ margin: 0, fontSize: 12, color: "#6b7280" }}>직군: 관리직 = 임원·사무·품질 · 연구직 = 연구소 · 생산직 = 생산·지사 · 기타 = 도제(일학습) — 사람마다 인사기록카드에서 바꿀 수 있어요{noSex ? ` · 성별 미입력 ${noSex}명은 남으로 셈` : ""}</p>
        </section>
      </div>
    </div>
  );
}
