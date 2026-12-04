"use client";
/** 재직현황표 (2026-12-04): 엑셀 '재직현황표'와 같은 목록 + 오른쪽 요약표 8개(연령대·성비·고용보험·최종학력·근속기간·직군·직무·부서).
 *  요약표 줄을 누르면 그 사람만, 칸 제목을 누르면 정렬. 인쇄는 목록+요약표를 A4 가로 한 장. */
import { useState } from "react";
import CsvButton from "@/components/CsvButton";
import PrintButton from "@/components/PrintButton";
import { AGE_BANDS, EDUS, type HrPerson, JOBCATS, pct, sortDepts, TENURE_BANDS, untilOf } from "@/lib/인사노무/hrPeople";

type K = "no" | "empId" | "name" | "birth" | "sex" | "age" | "join" | "tenure" | "tdays" | "dept" | "rank" | "field" | "jobcat" | "gy" | "edu" | "note";
const COLS: [K, string, "l" | "r" | "c"][] = [["no", "순", "r"], ["empId", "사번", "l"], ["name", "성명", "l"], ["birth", "생년월일", "l"], ["sex", "성별", "c"], ["age", "만나이", "r"],
  ["join", "입사일자", "l"], ["tenure", "근속기간", "l"], ["tdays", "일수", "r"], ["dept", "부서", "l"], ["rank", "직급", "l"], ["field", "직군", "c"], ["jobcat", "직무", "c"], ["gy", "고용보험", "c"], ["edu", "학력", "c"], ["note", "비고", "l"]];
const eduS = (e: string) => (e === "전문학사" ? "전문" : e);
type Filt = { key: string; v: string; t: string; f: (p: HrPerson) => boolean } | null;

export default function StatusView({ people, today }: { people: HrPerson[]; today: string }) {
  const A = people.filter((p) => p.active);
  const [sort, setSort] = useState<[K, 1 | -1]>(["join", 1]);
  const [filt, setFilt] = useState<Filt>(null);
  const P = A.filter((p) => !filt || filt.f(p));
  const val = (p: HrPerson, k: K): string | number => k === "age" ? p.age ?? -1 : k === "tenure" || k === "tdays" ? p.tdays : k === "edu" ? eduS(p.edu) : k === "no" || k === "note" ? "" : (p as unknown as Record<string, string>)[k] ?? "";
  const S = [...P].sort((a, b) => { const x = val(a, sort[0]), y = val(b, sort[0]); return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * sort[1]; });
  const note = (p: HrPerson) => [p.special ? `${p.military.replace(/\(.+\)/, "")}${p.milUntil ? ` ~${p.milUntil}` : ""}` : "", p.empType !== "정규직" ? `${p.empType}${p.contractEnd ? ` ~${p.contractEnd}` : ""}` : "", p.memo].filter(Boolean).join(" · ");
  const cell = (p: HrPerson, k: K, i: number): string | number => k === "no" ? i + 1 : k === "age" ? p.age ?? "" : k === "tdays" ? (p.join ? p.tdays.toLocaleString() : "") : k === "tenure" ? p.tenureText : k === "edu" ? eduS(p.edu) : k === "note" ? note(p) : k === "jobcat" ? p.jobcat.replace(/직$/, "") : (p as unknown as Record<string, string>)[k] ?? "";
  const sum = (title: string, key: string, labels: string[], get: (p: HrPerson) => string) => ({ title, rows: labels.map((l) => ({ l, key, f: (p: HrPerson) => get(p) === l, sub: false })) });
  const sums = [
    sum("연령대", "age", [...AGE_BANDS, ...(A.some((p) => p.age === null) ? ["모름"] : [])], (p) => p.ageBand),
    sum("성비", "sex", ["남", "여", ...(A.some((p) => !p.sex) ? ["미입력"] : [])], (p) => p.sex || "미입력"),
    sum("고용보험", "gy", ["Y", "N"], (p) => p.gy),
    sum("최종 학력", "edu", [...EDUS.map(eduS), ...(A.some((p) => !p.edu) ? ["미입력"] : [])], (p) => eduS(p.edu) || "미입력"),
    sum("근속기간", "tb", TENURE_BANDS, (p) => p.tenureBand),
    { title: "직군", rows: (["현장", "사무"] as const).flatMap((f) => [{ l: `${f}직`, key: "field", f: (p: HrPerson) => p.field === f, sub: false },
      ...(["남", "여"] as const).map((s) => ({ l: `${s}자`, key: `field-${f}`, f: (p: HrPerson) => p.field === f && p.sex === s, sub: true }))]) },
    sum("직무", "jobcat", JOBCATS, (p) => p.jobcat),
    sum("부서", "dept", sortDepts(A.map((p) => p.dept)), (p) => p.dept),
  ];

  return (
    <div className="hp">
      <div className="hp-bar noprint">
        <span style={{ fontSize: 14, color: "#585b60" }}>기준 <b>{today}</b> · 재직 {A.length}명 · 요약표 줄을 누르면 그 사람만 · 칸 제목을 누르면 정렬</span>
        {filt && <span className="ux-badge navy" style={{ fontSize: 13, padding: "4px 6px 4px 12px", display: "inline-flex", alignItems: "center", gap: 6 }}>{filt.t} · {P.length}명
          <button type="button" aria-label="조건 지우기" onClick={() => setFilt(null)} style={{ border: 0, background: "rgba(255,255,255,.25)", color: "#fff", borderRadius: 99, width: 22, height: 22, cursor: "pointer" }}>×</button></span>}
        <span className="sp" />
        <CsvButton name={`재직현황표_${today}.csv`} label="엑셀" head={COLS.map((c) => c[1])} rows={S.map((p, i) => COLS.map(([k]) => cell(p, k, i)))} />
        <PrintButton orient="land" label="인쇄 · 저장 (A4 한 장)" className="hp-btn pri" />
      </div>
      <div className="print-only hp-ph" style={{ fontSize: 22, fontWeight: 800, color: "#0c3994" }}>재직현황표 <span style={{ fontSize: 13, fontWeight: 500, color: "#585b60" }}>기준 {today} · 재직 {P.length}명{filt ? ` · ${filt.t}` : ""}</span></div>
      <div className="hp-status">
        <section className="hp-card main">
          <div className="hp-scroll">
            <table className="hp-tbl">
              <thead><tr>{COLS.map(([k, l, al]) => (
                <th key={k} className={al === "r" ? "num" : al === "c" ? "c" : ""}>
                  {k === "no" || k === "note" ? l : <button type="button" onClick={() => setSort([k, sort[0] === k ? (-sort[1] as 1 | -1) : 1])}>{l}{sort[0] === k && <span style={{ color: "#e84340" }}>{sort[1] > 0 ? " ▲" : " ▼"}</span>}</button>}
                </th>))}</tr></thead>
              <tbody>{S.map((p, i) => (
                <tr key={p.name}>{COLS.map(([k, , al]) => { const v = cell(p, k, i); return (
                  <td key={k} className={[al === "r" ? "num" : al === "c" ? "c" : "", k === "gy" && v === "N" ? "hot" : ""].join(" ")} style={k === "note" ? { color: "#8a5b00", whiteSpace: "normal", minWidth: 120 } : k === "name" ? { fontWeight: 700 } : undefined}>{v}</td>); })}</tr>))}
              </tbody>
            </table>
          </div>
        </section>
        <aside className="hp-sums" aria-label="요약표">
          {sums.map((s, si) => (
            <section key={s.title} className="hp-card hp-sum" style={{ animationDelay: `${si * 0.04}s` }}>
              <b>{s.title}</b>
              <div className="row hd"><i style={{ display: "none" }} /><span>구분</span><span>인원</span><span>비율</span></div>
              {s.rows.map((r) => {
                const n = A.filter(r.f).length, base = r.sub ? A.filter((p) => p.field === r.key.slice(6)).length : A.length;
                const on = filt?.key === r.key && filt.v === r.l;
                return (
                  <button key={r.key + r.l} type="button" aria-pressed={on} className={`row${r.sub ? " sub" : ""}${on ? " on" : ""}`}
                    style={r.sub ? { color: on ? "#fff" : r.l === "남자" ? "#0c3994" : "#b8232a" } : r.key === "field" ? { background: on ? undefined : "#fff7d1", fontWeight: 700 } : undefined}
                    onClick={() => setFilt(on ? null : { key: r.key, v: r.l, t: `${s.title} · ${r.sub ? `${r.key.slice(6)}직 ${r.l}` : r.l}`, f: r.f })}>
                    <i style={{ width: `${(n / (A.length || 1)) * 100}%` }} /><span>{r.l}</span><span><b>{n}</b></span><span>{pct(n, base)}</span>
                  </button>);
              })}
              <div className="row tot"><i style={{ display: "none" }} /><span>총계</span><span>{A.length}</span><span>100%</span></div>
            </section>))}
        </aside>
      </div>
      <p className="noprint" style={{ margin: 0, fontSize: 12.5, color: "#6b7280" }}>비고: 병역특례·계약 만료일·인사 메모 · 직군 현장 = 기능·기술직 · 칸 값은 직원 명부 › 인사기록카드에서 고칩니다 · 만료일 있는 사람 {A.filter((p) => untilOf(p)).length}명</p>
    </div>
  );
}
