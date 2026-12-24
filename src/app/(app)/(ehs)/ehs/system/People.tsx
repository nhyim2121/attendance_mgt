"use client";
/** 사람별 현황 표 (시안 I): 빠진 것 있는 사람만 / 전체 / 부서로 거르기 */
import { useState } from "react";

export interface Person { name: string; dept: string; rank: string; office: boolean; need: number; hours: number; checkup: string; ppe: string }

export default function People({ people }: { people: Person[] }) {
  const [f, setF] = useState("miss");
  const miss = (p: Person) => [p.hours < p.need ? `교육 ${p.need - p.hours}h` : "", !p.checkup.startsWith("수검") ? "검진" : "", !p.office && !p.ppe ? "보호구" : ""].filter(Boolean);
  const depts = [...new Set(people.map((p) => p.dept))];
  const list = people.filter((p) => (f === "miss" ? miss(p).length > 0 : f === "all" ? true : p.dept === f));
  return (
    <>
      <div className="eh-ptool">
        <button type="button" className={f === "miss" ? "on" : ""} onClick={() => setF("miss")}>빠진 것 있는 사람 {people.filter((p) => miss(p).length).length}</button>
        <button type="button" className={f === "all" ? "on" : ""} onClick={() => setF("all")}>전체 {people.length}</button>
        {depts.map((d) => <button key={d} type="button" className={f === d ? "on" : ""} onClick={() => setF(d)}>{d}</button>)}
      </div>
      <div className="eh-box" style={{ padding: 0, overflow: "auto" }}>
        <table className="eh-ppl">
          <thead><tr><th>직원</th><th>정기교육 (반기)</th><th>올해 건강진단</th><th>보호구 (최근 지급)</th><th>빠진 것</th></tr></thead>
          <tbody>
            {list.map((p) => {
              const m = miss(p), pct = Math.min(100, (p.hours / p.need) * 100);
              return (
                <tr key={p.name}>
                  <td className="n">{p.name}<small>{p.dept}{p.rank ? ` · ${p.rank}` : ""} · {p.office ? "사무직" : "생산·품질"}</small></td>
                  <td><div className="hrs"><span className="bar"><i className={pct >= 100 ? "g" : pct > 0 ? "o" : "r"} style={{ width: `${pct}%` }} /></span><span>{p.hours} / {p.need}h</span></div></td>
                  <td className={`ck ${p.checkup.startsWith("수검") ? "y" : p.checkup ? "o" : "x"}`}>{p.checkup || "기록 없음"}</td>
                  <td className={`ck ${p.ppe ? "y" : p.office ? "n" : "x"}`}>{p.ppe || (p.office ? "대상 아님" : "기록 없음")}</td>
                  <td>{m.length ? m.map((x) => <span key={x} className="dd o">{x}</span>) : <span className="dd g">없음</span>}</td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={5} className="eh-empty">해당하는 사람이 없습니다.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
