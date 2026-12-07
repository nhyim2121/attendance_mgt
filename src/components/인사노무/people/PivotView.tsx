"use client";
/** 피벗 분석 (2026-12-04): 직원 명부의 항목을 행·열로 놓고 인원·비율·평균(근속·연령·경력)·자격증 수. 칸을 누르면 그 사람들. */
import { useState } from "react";
import CsvButton from "@/components/CsvButton";
import PrintButton from "@/components/PrintButton";
import { AGE_BANDS, EDUS, EMP_TYPES, GRPS, type HrPerson, JOBCATS, JOBS, MILITARY, SITES, sortDepts, sortRanks, splitJobs, TENURE_BANDS } from "@/lib/인사노무/hrPeople";
import { PeopleModal } from "./common";

type Dim = { label: string; get: (p: HrPerson) => string; order?: string[] };
const DIMS: Record<string, Dim> = {
  dept: { label: "부서", get: (p) => p.dept }, rank: { label: "직급", get: (p) => p.rank },
  grp: { label: "직군(월보)", get: (p) => p.grp, order: GRPS }, field: { label: "현장·사무", get: (p) => p.field, order: ["현장", "사무"] },
  job: { label: "직무 (주 직무)", get: (p) => splitJobs(p.job)[0] || "미입력", order: [...JOBS, "미입력"] },
  jobcat: { label: "직무 구분", get: (p) => p.jobcat, order: JOBCATS }, site: { label: "근무지", get: (p) => p.site || "미입력", order: [...SITES, "미입력"] },
  empType: { label: "고용형태", get: (p) => p.empType, order: EMP_TYPES }, edu: { label: "최종학력", get: (p) => p.edu || "미입력", order: [...EDUS, "미입력"] },
  age: { label: "연령대", get: (p) => p.ageBand, order: [...AGE_BANDS, "모름"] }, tenure: { label: "근속구간", get: (p) => p.tenureBand, order: TENURE_BANDS },
  sex: { label: "성별", get: (p) => p.sex || "미입력", order: ["남", "여", "미입력"] }, gy: { label: "고용보험", get: (p) => p.gy, order: ["Y", "N"] },
  mil: { label: "병역", get: (p) => p.military || "미입력", order: [...MILITARY, "미입력"] }, status: { label: "재직구분", get: (p) => (p.active ? "재직" : "퇴사"), order: ["재직", "퇴사"] },
  joinY: { label: "입사연도", get: (p) => p.join.slice(0, 4) || "모름" }, none: { label: "(없음)", get: () => "전체" },
};
type Val = { label: string; unit: string; f: (xs: HrPerson[], all: number) => number; sum: boolean; dec: number };
const VALS: Record<string, Val> = {
  count: { label: "인원", unit: "명", f: (xs) => xs.length, sum: true, dec: 0 },
  pct: { label: "비율", unit: "%", f: (xs, all) => (xs.length / (all || 1)) * 100, sum: true, dec: 1 },
  tenure: { label: "평균 근속", unit: "년", f: (xs) => xs.reduce((t, p) => t + p.tenureY, 0) / xs.length, sum: false, dec: 1 },
  age: { label: "평균 연령", unit: "세", f: (xs) => { const a = xs.filter((p) => p.age !== null); return a.length ? a.reduce((t, p) => t + (p.age ?? 0), 0) / a.length : NaN; }, sum: false, dec: 1 },
  prev: { label: "평균 동종 경력", unit: "년", f: (xs) => xs.reduce((t, p) => t + p.prevMonths / 12, 0) / xs.length, sum: false, dec: 1 },
  career: { label: "평균 총 경력", unit: "년", f: (xs) => xs.reduce((t, p) => t + p.careerY, 0) / xs.length, sum: false, dec: 1 },
  certs: { label: "자격증 수", unit: "개", f: (xs) => xs.reduce((t, p) => t + p.certs.length, 0), sum: true, dec: 0 },
};
const PRESETS: [string, string, string, string][] = [["부서 × 직급 인원", "dept", "rank", "count"], ["직군 × 성별 (월보)", "grp", "sex", "count"], ["근무지 × 고용형태", "site", "empType", "count"],
  ["부서 × 근속구간", "dept", "tenure", "count"], ["부서별 평균 근속", "dept", "none", "tenure"], ["학력 × 부서 총 경력", "edu", "dept", "career"], ["직무 × 성별 비율", "jobcat", "sex", "pct"], ["입사연도 × 재직구분", "joinY", "status", "count"]];

export default function PivotView({ people, today }: { people: HrPerson[]; today: string }) {
  const [row, setRow] = useState("dept");
  const [col, setCol] = useState("rank");
  const [val, setVal] = useState("count");
  const [ret, setRet] = useState(false);
  const [list, setList] = useState<{ title: string; rows: HrPerson[] } | null>(null);
  const P = ret ? people : people.filter((p) => p.active);
  const R = DIMS[row], C = DIMS[col], V = VALS[val];
  const keys = (d: Dim, k: string) => { const have = [...new Set(P.map(d.get))]; return d.order ? d.order.filter((x) => have.includes(x)).concat(have.filter((x) => !d.order!.includes(x))) : k === "rank" ? sortRanks(have) : k === "dept" ? sortDepts(have) : have.sort(); };
  const rk = keys(R, row), ck = keys(C, col);
  const fmt = (xs: HrPerson[]) => { if (!xs.length) return ""; const n = V.f(xs, P.length); return Number.isNaN(n) ? "—" : n.toFixed(V.dec); };
  const nums = rk.flatMap((r) => ck.map((c) => { const xs = P.filter((p) => R.get(p) === r && C.get(p) === c); return xs.length ? V.f(xs, P.length) || 0 : 0; }));
  const mx = Math.max(1e-9, ...nums.filter((n) => !Number.isNaN(n)));
  const lvl = (xs: HrPerson[]) => { if (!xs.length) return ""; const n = V.f(xs, P.length); return n / mx > 0.66 ? "l3" : n / mx > 0.33 ? "l2" : "l1"; };
  const dimKeys = Object.keys(DIMS).filter((k) => k !== "none");
  const chip = (k: string, cur: string, set: (v: string) => void, label: string) => <button key={k} type="button" className={`hp-chip${cur === k ? " on" : ""}`} aria-pressed={cur === k} onClick={() => set(k)}>{label}</button>;
  const title = `${R.label}${col === "none" ? "" : ` × ${C.label}`} · ${V.label}`;

  return (
    <div className="hp">
      <div className="hp-bar noprint">
        <b style={{ fontSize: 13.5, color: "#585b60" }}>자주 보는 표</b>
        <div className="hp-chips">
          {PRESETS.map(([l, r, c, v]) => <button key={l} type="button" className={`hp-chip soft${row === r && col === c && val === v ? " on" : ""}`} onClick={() => { setRow(r); setCol(c); setVal(v); }}>{l}</button>)}
        </div>
        <span className="sp" />
        <CsvButton name={`피벗_${title.replace(/[ ×·]+/g, "_")}_${today}.csv`} label="엑셀" head={[`${R.label} \\ ${C.label}`, ...ck, V.sum ? "합계" : "전체"]}
          rows={[...rk.map((r) => { const rx = P.filter((p) => R.get(p) === r); return [r, ...ck.map((c) => fmt(rx.filter((p) => C.get(p) === c))), fmt(rx)]; }), [V.sum ? "합계" : "전체", ...ck.map((c) => fmt(P.filter((p) => C.get(p) === c))), fmt(P)]]} />
        <PrintButton orient="land" label="인쇄 · 저장 (A4 한 장)" className="hp-btn pri" />
      </div>
      <div className="hp-pivot">
        <section className="hp-card fields noprint" aria-label="필드">
          <div className="hp-fl"><b>행 <small>세로로 나열</small></b><div>{dimKeys.map((k) => chip(k, row, setRow, DIMS[k].label))}</div></div>
          <div className="hp-fl"><b>열 <small>가로로 펼침</small></b><div>{[...dimKeys, "none"].map((k) => chip(k, col, setCol, DIMS[k].label))}</div></div>
          <div className="hp-fl"><b>값</b><div>{Object.keys(VALS).map((k) => chip(k, val, setVal, VALS[k].label))}</div></div>
          <label className="ux-check" style={{ borderTop: "1px solid #e3e7ef", paddingTop: 10, display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
            <input type="checkbox" checked={ret} onChange={() => setRet(!ret)} style={{ width: 17, height: 17, accentColor: "#0c3994" }} />퇴사자 포함 ({people.length - people.filter((p) => p.active).length}명)</label>
        </section>
        <section className="hp-card out">
          <h3 style={{ color: "#0c3994", fontSize: 18 }}>{title} <small>{ret ? "재직 + 퇴사" : "재직"} {P.length}명 · 단위 {V.unit} · {today} 기준</small></h3>
          <table className="hp-mat">
            <thead><tr><th>{R.label} ＼ {C.label}</th>{ck.map((c) => <th key={c}>{c}</th>)}<th>{V.sum ? "합계" : "전체"}</th></tr></thead>
            <tbody>{rk.map((r) => { const rx = P.filter((p) => R.get(p) === r); return (
              <tr key={r}><th>{r}</th>{ck.map((c) => { const xs = rx.filter((p) => C.get(p) === c); return (
                <td key={c}><button type="button" className={`hp-cell ${lvl(xs)}`} disabled={!xs.length} aria-label={`${r} ${c} ${fmt(xs)}${V.unit}`} onClick={() => setList({ title: `${r} · ${c} — ${xs.length}명`, rows: xs })}>{fmt(xs) || "·"}</button></td>); })}
                <td className="tot"><button type="button" className="hp-cell" style={{ color: "#1a1b1d", fontWeight: 800 }} onClick={() => setList({ title: `${R.label} ${r} — ${rx.length}명`, rows: rx })}>{fmt(rx)}</button></td></tr>); })}</tbody>
            <tfoot><tr><th style={{ textAlign: "left" }}>{V.sum ? "합계" : "전체"}</th>{ck.map((c) => <td key={c} style={{ textAlign: "center" }}>{fmt(P.filter((p) => C.get(p) === c))}</td>)}<td style={{ textAlign: "right" }}>{fmt(P)}</td></tr></tfoot>
          </table>
          <p style={{ margin: 0, fontSize: 12.5, color: "#6b7280" }}>색이 진할수록 값이 큽니다 · 맨 아래 줄·맨 오른쪽 칸은 {V.sum ? "합계" : "그 줄·칸 사람 전체의 평균"} · 비어 있는 칸은 '미입력'으로 모입니다</p>
        </section>
      </div>
      {list && <PeopleModal title={list.title} rows={list.rows} onClose={() => setList(null)} />}
    </div>
  );
}
