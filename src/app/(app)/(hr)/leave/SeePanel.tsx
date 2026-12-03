"use client";
/** 연차 현황표 '챙길 직원' (2026-12-03): 달을 고르면 그달 1일~말일까지 쓴 휴가를 모두 넣은 말일 잔여로 초과 사용·5일 이상 남음. 기본은 기준일이 있는 달 */
import { useState } from "react";

export type SeePerson = [name: string, dept: string, remain: number];
export interface SeeMonth { label: string; asOf: string; over: SeePerson[]; many: SeePerson[] }

const n4 = (x: number) => String(Math.round(x * 10000) / 10000);

function List({ xs }: { xs: SeePerson[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? xs : xs.slice(0, 4);
  return (
    <ul>
      {shown.map(([n, d, r]) => <li key={n}><b>{n}</b><span>{d}</span><em className={r < 0 ? "neg" : ""}>{n4(r)}일</em></li>)}
      {xs.length > 4 && <li className="more"><button type="button" onClick={() => setAll(!all)}>{all ? "접기" : `외 ${xs.length - 4}명 더 보기`}</button></li>}
      {!xs.length && <li className="more">없습니다</li>}
    </ul>
  );
}

export default function SeePanel({ months }: { months: SeeMonth[] }) {
  const [i, setI] = useState(months.length - 1);
  const m = months[i];
  if (!m) return null;
  return (
    <section className="ux-panel lv-see noprint">
      <h2>챙길 직원
        <select aria-label="달 고르기" value={i} onChange={(e) => setI(+e.target.value)}>
          {months.map((x, k) => <option key={x.label} value={k}>{x.label} ({+x.asOf.slice(5, 7)}/1~{+x.asOf.slice(5, 7)}/{+x.asOf.slice(8)})</option>)}
        </select>
      </h2>
      <div key={i}>
        <div><h3>초과 사용 <b className="neg">{m.over.length}</b></h3><List xs={m.over} /></div>
        <div><h3>5일 이상 남음 <b>{m.many.length}</b></h3><List xs={m.many} /></div>
      </div>
    </section>
  );
}
