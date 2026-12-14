"use client";
/** 인사현황 대시보드 (인사관리 홈 /hr/g/people, 2026-12-04): 요약 숫자 · 고용형태·직군 도넛 · 직급별 · 입퇴사 · 퇴직 사유 · 직군×성별 ·
 *  부서×직급 · 챙길 일 · 명부 채움. 칸·막대를 누르면 그 사람들. 인쇄는 A4 가로 한 장 (PrintFit). */
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, Bar, Tip } from "@/components/ux/Kit";
import PrintButton from "@/components/PrintButton";
import { daysBetween, EMP_TYPES, GRPS, type HrPerson, REASONS, sortDepts, sortRanks, untilOf } from "@/lib/인사노무/hrPeople";
import { Donut, HBars, NAVY_SCALE, PeopleModal } from "./common";

type Due = { d: number; date: string; p: HrPerson; what: string; kind: string; tone: "red" | "amber" | "navy" };

/** embed = 인사관리 홈 대시보드 아래에 붙일 때 (2026-12-14): 위 줄·숫자 칸·챙길 일은 홈과 겹쳐서 뺀다 */
export default function PeopleDash({ people, today, embed = false }: { people: HrPerson[]; today: string; embed?: boolean }) {
  const [list, setList] = useState<{ title: string; rows: HrPerson[]; extra?: (p: HrPerson) => string } | null>(null);
  const [period, setPeriod] = useState<"y" | "m">("y");
  const open = (title: string, rows: HrPerson[], extra?: (p: HrPerson) => string) => setList({ title, rows, extra });
  const A = useMemo(() => people.filter((p) => p.active), [people]);
  const year = today.slice(0, 4);
  const cnt = (f: (p: HrPerson) => boolean) => A.filter(f).length;
  const avgT = A.length ? A.reduce((t, p) => t + p.tenureY, 0) / A.length : 0;
  const aged = A.filter((p) => p.age !== null);
  const avgAge = aged.length ? aged.reduce((t, p) => t + (p.age ?? 0), 0) / aged.length : null;
  const joined = people.filter((p) => p.join.startsWith(year)), left = people.filter((p) => p.leave.startsWith(year) && p.leave <= today);
  const turnover = A.length ? (left.length / (A.length + left.length / 2)) * 100 : 0;
  const special = A.filter((p) => p.special);
  const disab = A.filter((p) => p.disability);
  const depts = sortDepts(A.map((p) => p.dept)), ranks = sortRanks(A.map((p) => p.rank));
  const maxCell = Math.max(1, ...depts.flatMap((d) => ranks.map((r) => cnt((p) => p.dept === d && p.rank === r))));
  const lvl = (n: number) => !n ? "" : n / maxCell > 0.6 ? "l3" : n / maxCell > 0.3 ? "l2" : "l1";

  // 입퇴사 (연도별 최근 5년 / 월별 최근 12개월)
  const flow = period === "y"
    ? Array.from({ length: 5 }, (_, i) => String(+year - 4 + i)).map((k) => [k, k] as const)
    : Array.from({ length: 12 }, (_, i) => { const d = new Date(+year, +today.slice(5, 7) - 12 + i, 1); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; return [k, `${d.getMonth() + 1}월`] as const; });
  const fl = flow.map(([k, label]) => ({ k, label, j: people.filter((p) => p.join.startsWith(k)), l: people.filter((p) => p.leave.startsWith(k) && p.leave <= today) }));
  const fm = Math.max(1, ...fl.flatMap((f) => [f.j.length, f.l.length]));
  const leavers = people.filter((p) => p.leave && p.leave <= today && p.leave >= `${+year - 4}-01-01`);
  const reasons = [...REASONS, "미입력"].map((r) => [r, leavers.filter((p) => (p.leaveReason || "미입력") === r)] as [string, HrPerson[]]).filter(([r, xs]) => xs.length || r !== "기타");

  // 챙길 일 (90일 안)
  const due: Due[] = [];
  for (const p of A) {
    const u = untilOf(p);
    if (u) { const d = daysBetween(today, u); if (d >= 0 && d <= 90) due.push({ d, date: u, p, what: p.contractEnd ? "계약 만료" : `${p.military} 복무 만료`, kind: p.contractEnd ? "계약" : "병역", tone: "red" }); }
    if (p.join) for (const n of [1, 3, 5, 10, 15, 20, 25, 30]) { const an = `${+p.join.slice(0, 4) + n}${p.join.slice(4)}`; const d = daysBetween(today, an); if (d >= 0 && d <= 90) due.push({ d, date: an, p, what: `근속 ${n}주년`, kind: "근속", tone: "navy" }); }
    const pe = p.probationEnd || (p.join ? (() => { const x = new Date(p.join); x.setMonth(x.getMonth() + 3); return x.toISOString().slice(0, 10); })() : "");
    if (pe) { const d = daysBetween(today, pe); if (d >= 0 && d <= 90) due.push({ d, date: pe, p, what: "수습 종료 (평가)", kind: "수습", tone: "amber" }); }
    for (const c of p.certs) if (c.renew) { const d = daysBetween(today, c.renew); if (d >= -30 && d <= 90) due.push({ d, date: c.renew, p, what: `${c.name}${c.role ? ` (${c.role})` : ""} 보수교육·갱신`, kind: "자격", tone: "amber" }); }
  }
  due.sort((a, b) => a.d - b.d);

  const miss: [string, (p: HrPerson) => boolean][] = [["휴대전화", (p) => !p.phone], ["주민등록번호", (p) => !p.rrnMask], ["성별", (p) => !p.sex], ["현주소", (p) => !p.address],
    ["비상연락처", (p) => !p.emg], ["최종학력", (p) => !p.edu], ["직무", (p) => !p.job], ["근무지", (p) => !p.site], ["병역사항", (p) => !p.military && p.sex !== "여"]];
  const males = cnt((p) => p.sex === "남"), females = cnt((p) => p.sex === "여");
  const fs = (["현장", "사무"] as const).map((f) => { const xs = A.filter((p) => p.field === f); return { f, xs, m: xs.filter((p) => p.sex === "남").length, w: xs.filter((p) => p.sex === "여").length }; });

  const kpis: { l: string; v: string; u: string; s: string; tip: string; badge?: string; c?: string }[] = [
    { l: "현재 인원", v: String(A.length), u: "명", s: `남 ${males} · 여 ${females}${A.length - males - females ? ` · 미입력 ${A.length - males - females}` : ""}`, tip: "기준일에 재직 중인 직원 (퇴사일 = 마지막 근무일)" },
    { l: "평균 근속", v: avgT.toFixed(1), u: "년", s: `10년 이상 ${cnt((p) => p.tenureY >= 10)}명 · 1년 미만 ${cnt((p) => p.tenureY < 1)}명`, tip: "입사일부터 오늘까지 (재입사는 지금 입사일 기준)", c: "#1a1b1d" },
    { l: "평균 연령", v: avgAge === null ? "—" : avgAge.toFixed(1), u: "세", s: aged.length < A.length ? `생년월일 있는 ${aged.length}명 기준` : `60세 이상 ${cnt((p) => (p.age ?? 0) >= 60)}명`, tip: "생년월일(주민등록번호)로 계산한 만 나이", c: "#1a1b1d" },
    { l: "올해 입사 · 퇴사", v: `${joined.length} · ${left.length}`, u: "명", s: `이직률 ${turnover.toFixed(1)}%`, tip: "이직률 = 올해 퇴사자 ÷ 평균 인원(현재 + 퇴사자 절반)", c: "#1a1b1d", badge: joined.some((p) => daysBetween(p.join, today) <= 31) ? "신규" : undefined },
    { l: "병역특례", v: String(special.length), u: "명", s: "산업기능요원 · 전문연구요원", tip: "복무 만료 90일 전부터 '챙길 일'에 나옵니다", c: "#b8232a", badge: special.some((p) => p.milUntil && daysBetween(today, p.milUntil) <= 90) ? "만료 임박" : undefined },
    { l: "장애인 고용", v: A.length ? ((disab.length / A.length) * 100).toFixed(1) : "0", u: "%", s: A.length < 50 ? "의무 대상 아님 (상시 50명 미만)" : `의무 3.1% · ${disab.length}명`, tip: "상시근로자 50명 이상이면 3.1% 의무 고용 (인사 정보의 장애·보훈 칸)", c: "#1a1b1d" },
  ];

  return (
    <div className="hp">
      {!embed && <div className="hp-bar noprint">
        <span style={{ fontSize: 14, color: "#585b60" }}>기준일 <b>{today}</b> · 재직 {A.length}명 · 퇴사자 {people.length - A.length}명은 명부에서</span>
        <span className="sp" />
        <Link className="hp-btn" href="/employees">직원 명부</Link>
        <PrintButton orient="land" label="인쇄 · 저장 (A4 한 장)" className="hp-btn pri" />
      </div>}

      {!embed && <section className="hp-kpis" aria-label="요약">
        {kpis.map((k, i) => (
          <div key={k.l} className="hp-card hp-kpi" style={{ animationDelay: `${i * 0.04}s` }}>
            <span className="l">{k.l}<Tip text={k.tip} label={`${k.l} 설명`} />{k.badge && <Badge bounce>{k.badge}</Badge>}</span>
            <span className="v" style={{ color: k.c }}>{k.v}<small>{k.u}</small></span>
            <span className="s">{k.s}</span>
          </div>
        ))}
      </section>}

      <div className="hp-g3">
        <section className="hp-card" style={{ animationDelay: ".08s" }}>
          <h3>고용형태별 인원</h3>
          <Donut label="고용형태" center={A.length} sub="명" segs={EMP_TYPES.map((t, i) => [t, cnt((p) => p.empType === t), [NAVY_SCALE[0], NAVY_SCALE[1], NAVY_SCALE[3], NAVY_SCALE[4], NAVY_SCALE[5]][i]] as [string, number, string]).filter((s) => s[1])} />
        </section>
        <section className="hp-card" style={{ animationDelay: ".12s" }}>
          <h3>직급별 인원</h3>
          <div className="hp-cols">
            {ranks.map((r) => { const n = cnt((p) => p.rank === r); const mx = Math.max(...ranks.map((x) => cnt((p) => p.rank === x))); return (
              <div key={r}><b>{n}</b><i title={`${r} ${n}명`} style={{ height: `${(n / mx) * 118}px`, background: n === mx ? "#0c3994" : undefined, cursor: "pointer" }} onClick={() => open(`직급 · ${r} ${n}명`, A.filter((p) => p.rank === r))} /></div>); })}
          </div>
          <div className="hp-xl">{ranks.map((r) => <span key={r} title={r}>{r.replace("대표이사", "대표")}</span>)}</div>
        </section>
        <section className="hp-card" style={{ animationDelay: ".16s" }}>
          <h3>직군별 인원 <small>월중 인원현황표 기준</small></h3>
          <Donut label="직군" center={A.length} sub="명" segs={GRPS.map((g, i) => [g, cnt((p) => p.grp === g), NAVY_SCALE[i === 3 ? 4 : i]] as [string, number, string])} />
        </section>
      </div>

      <div className="hp-g3">
        <section className="hp-card" style={{ animationDelay: ".2s" }}>
          <h3>입·퇴사 인원
            <span className="r noprint">
              <span className="ux-seg" role="tablist" aria-label="기간" style={{ padding: 3 }}>
                {([["y", "연도별"], ["m", "월별"]] as const).map(([v, l]) => <button key={v} type="button" role="tab" aria-selected={period === v} className={period === v ? "on" : ""} style={{ minHeight: 30, padding: "0 12px" }} onClick={() => setPeriod(v)}>{l}</button>)}
              </span>
            </span></h3>
          <div className="hp-key"><span><i style={{ background: "#0c3994" }} />입사</span><span><i style={{ background: "#e84340" }} />퇴사</span></div>
          <div className="hp-cols" style={{ gap: 4 }}>
            {fl.map((f) => (
              <div key={f.k} className="pair">
                <span><b style={{ fontSize: 11 }}>{f.j.length || ""}</b><i title={`${f.label} 입사 ${f.j.length}명`} style={{ height: `${(f.j.length / fm) * 110}px`, background: "#0c3994", cursor: "pointer" }} onClick={() => open(`${f.label} 입사 ${f.j.length}명`, f.j)} /></span>
                <span><b style={{ fontSize: 11, color: "#b8232a" }}>{f.l.length || ""}</b><i title={`${f.label} 퇴사 ${f.l.length}명`} style={{ height: `${(f.l.length / fm) * 110}px`, background: "#e84340", cursor: "pointer" }} onClick={() => open(`${f.label} 퇴사 ${f.l.length}명`, f.l, (p) => `${p.leave} · ${p.leaveReason || "사유 미입력"}`)} /></span>
              </div>))}
          </div>
          <div className="hp-xl" style={{ gap: 4 }}>{fl.map((f) => <span key={f.k}>{f.label}</span>)}</div>
        </section>
        <section className="hp-card" style={{ animationDelay: ".24s" }}>
          <h3>퇴직 사유 <small>최근 5년 · {leavers.length}명</small></h3>
          <HBars items={reasons} color="#3d64b8" onPick={(l, xs) => open(`퇴직 사유 · ${l} ${xs.length}명`, xs, (p) => `${p.leave} 퇴사`)} />
          <span style={{ fontSize: 12.5, color: "#6b7280", marginTop: "auto" }}>사유는 인사기록카드 › 수정에서 · 올해 이직률 {turnover.toFixed(1)}%</span>
        </section>
        <section className="hp-card" style={{ animationDelay: ".28s" }}>
          <h3>직군 × 성별 <small>현장 = 기능·기술직</small></h3>
          {[{ f: "전체", xs: A, m: males, w: females }, ...fs].map((r) => (
            <div key={r.f} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}><b>{r.f === "전체" ? "전체" : `${r.f}직`}</b><span>{r.xs.length}명 · {A.length ? Math.round((r.xs.length / A.length) * 100) : 0}%</span></div>
              <div className="hp-stack">
                <span title={`남 ${r.m}명`} style={{ width: `${(r.m / (r.xs.length || 1)) * 100}%`, background: "#0c3994" }}>{r.m || ""}</span>
                <span title={`여 ${r.w}명`} style={{ width: `${(r.w / (r.xs.length || 1)) * 100}%`, background: "#f2a19f", color: "#5c1210" }}>{r.w || ""}</span>
              </div>
            </div>))}
          <div className="hp-key" style={{ marginTop: "auto" }}><span><i style={{ background: "#0c3994" }} />남</span><span><i style={{ background: "#f2a19f" }} />여</span>{A.length - males - females > 0 && <span style={{ color: "#b8232a" }}>성별 미입력 {A.length - males - females}명</span>}</div>
        </section>
      </div>

      <div className="hp-g2">
        <section className="hp-card" style={{ animationDelay: ".32s", overflowX: "auto" }}>
          <h3>부서 × 직급 <small>칸을 누르면 그 사람들</small><Link className="r noprint" href="/hr/people/pivot">피벗으로 ›</Link></h3>
          <table className="hp-mat">
            <thead><tr><th>부서</th>{ranks.map((r) => <th key={r}>{r.replace("대표이사", "대표")}</th>)}<th>계</th></tr></thead>
            <tbody>{depts.map((d) => (
              <tr key={d}><th>{d}</th>{ranks.map((r) => { const xs = A.filter((p) => p.dept === d && p.rank === r); return (
                <td key={r}><button type="button" className={`hp-cell ${lvl(xs.length)}`} disabled={!xs.length} aria-label={`${d} ${r} ${xs.length}명`} onClick={() => open(`${d} · ${r} ${xs.length}명`, xs)}>{xs.length || "·"}</button></td>); })}
                <td className="tot">{cnt((p) => p.dept === d)}</td></tr>))}</tbody>
            <tfoot><tr><th style={{ textAlign: "left" }}>계</th>{ranks.map((r) => <td key={r}>{cnt((p) => p.rank === r)}</td>)}<td style={{ textAlign: "right" }}>{A.length}</td></tr></tfoot>
          </table>
        </section>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {!embed && <section className="hp-card" style={{ animationDelay: ".36s" }}>
            <h3>챙길 일 <small>90일 안 · 계약·병역특례 만료, 수습 종료, 근속 주년, 자격 갱신</small></h3>
            <div>
              {due.slice(0, 8).map((x, i) => (
                <div key={i} className="hp-due"><span className={`d${x.d <= 30 ? " hot" : ""}`}>{x.d < 0 ? `${-x.d}일 지남` : x.d === 0 ? "오늘" : `D-${x.d}`}</span>
                  <span><Link href={`/employees?p=${encodeURIComponent(x.p.name)}`}><b>{x.p.name}</b></Link> <span style={{ color: "#6b7280" }}>{x.p.dept} {x.p.rank}</span> · {x.what} <span style={{ color: "#6b7280", fontSize: 12 }}>{x.date}</span></span>
                  <span className={`hp-pill ${x.tone}`}>{x.kind}</span></div>))}
              {!due.length && <p className="hp-empty">90일 안에 챙길 일이 없어요.</p>}
              {due.length > 8 && <p className="hp-empty">그 밖에 {due.length - 8}건</p>}
            </div>
          </section>}
          <section className="hp-card noprint" style={{ animationDelay: ".4s" }}>
            <h3>명부 채움 <small>비어 있는 칸 · 누르면 그 사람들 → 명부에서 채우기</small></h3>
            {miss.map(([l, f]) => { const m = A.filter(f); const v = A.length ? ((A.length - m.length) / A.length) * 100 : 100; return (
              <button key={l} type="button" className="hp-hb" style={{ gridTemplateColumns: "92px 1fr 76px" }} onClick={() => open(`${l} 비어 있음 · ${m.length}명`, m)}>
                <span>{l}</span><Bar pct={v} label={`${l} 채움`} color="#0c3994" /><b style={{ color: m.length ? "#b8232a" : "#1f6b35" }}>{m.length ? `${m.length}명 비어` : "다 채움"}</b></button>); })}
          </section>
        </div>
      </div>

      {list && <PeopleModal title={list.title} rows={list.rows} extra={list.extra} onClose={() => setList(null)} />}
    </div>
  );
}
