"use client";
/** 인사관리 화면 공용 부품: 명단 창(칸·막대를 누르면 그 사람들), 도넛, 가로 막대 */
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import type { HrPerson } from "@/lib/인사노무/hrPeople";

export type ListOpen = (title: string, rows: HrPerson[]) => void;

export function PeopleModal({ title, rows, onClose, extra }: { title: string; rows: HrPerson[]; onClose: () => void; extra?: (p: HrPerson) => ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="ux-modal-bg noprint" onClick={onClose}>
      <div className="ux-modal wide" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} style={{ borderRadius: 18 }}>
        <div className="ux-modal-h"><b>{title}</b><button type="button" className="ux-ibtn soft" aria-label="닫기" onClick={onClose}>×</button></div>
        <div className="ux-modal-b">
          {rows.length ? (
            <table className="hp-tbl" style={{ whiteSpace: "normal" }}>
              <thead><tr><th>사번</th><th>성명</th><th>부서·직급</th><th>입사일</th><th>근속</th><th>{extra ? "비고" : "상태"}</th></tr></thead>
              <tbody>{rows.map((p) => (
                <tr key={p.name}><td style={{ color: "#6b7280" }}>{p.empId}</td><td><Link href={`/employees?p=${encodeURIComponent(p.name)}`}><b>{p.name}</b></Link></td>
                  <td>{p.dept} {p.rank}</td><td>{p.join}</td><td>{p.tenureText}</td><td>{extra ? extra(p) : p.active ? "재직" : `퇴사 ${p.leave}`}</td></tr>
              ))}</tbody>
            </table>
          ) : <p className="hp-empty">해당하는 사람이 없어요.</p>}
        </div>
      </div>
    </div>
  );
}

/** 도넛: segs = [이름, 수, 색] */
export function Donut({ segs, center, sub, label }: { segs: [string, number, string][]; center: ReactNode; sub: string; label: string }) {
  const tot = segs.reduce((t, s) => t + s[1], 0) || 1;
  let a = 0;
  const bg = segs.filter((s) => s[1]).map(([, n, c]) => { const b = a + (n / tot) * 360; const r = `${c} ${a}deg ${b}deg`; a = b; return r; }).join(", ") || "#eef1f7 0deg 360deg";
  return (
    <div className="hp-donut-row">
      <div className="hp-donut" role="img" aria-label={`${label}: ${segs.map(([l, n]) => `${l} ${n}`).join(", ")}`} style={{ background: `conic-gradient(${bg})` }}>
        <span><b>{center}</b><small>{sub}</small></span>
      </div>
      <div className="hp-leg">
        {segs.map(([l, n, c]) => <div key={l}><i style={{ background: c }} /><span>{l}</span><b>{n}</b><em>{Math.round((n / tot) * 100)}%</em></div>)}
      </div>
    </div>
  );
}

export function HBars({ items, color = "#0c3994", onPick }: { items: [string, HrPerson[]][]; color?: string; onPick?: ListOpen }) {
  const mx = Math.max(1, ...items.map(([, xs]) => xs.length));
  return (
    <>
      {items.map(([l, xs]) => {
        const inner = <><span>{l}</span><span className="t"><i style={{ width: `${(xs.length / mx) * 100}%`, background: color }} /></span><b>{xs.length}</b></>;
        return onPick ? <button key={l} type="button" className="hp-hb" onClick={() => onPick(l, xs)}>{inner}</button> : <div key={l} className="hp-hb">{inner}</div>;
      })}
    </>
  );
}

export const NAVY_SCALE = ["#0c3994", "#3d64b8", "#7f9bd6", "#c3cfeb", "#e84340", "#f2a19f", "#9aa3b2"];
