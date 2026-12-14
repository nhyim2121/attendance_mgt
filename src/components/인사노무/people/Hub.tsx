/** 인사관리 통합 화면 (2026-12-14, 시안 A·B·C·D 통합)
 *  한눈에 = D(숫자·부서·고용형태·근속·최근 변동) + B(기한 네 칸) · 흐름 = C(입사 → 재직 → 퇴사). 직원 = A(직원 명부·인사기록카드), 통계 = 인사현황. */
import Link from "next/link";
import type { ReactNode } from "react";
import type { Due, DueCat, Hub } from "@/lib/인사노무/hrHub";

const md = (d: string) => (d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : "");
const dtext = (x: Due) => (x.d === null ? (x.what === "선임 빈 자리" ? "빈 자리" : "") : x.d < 0 ? `${-x.d}일 지남` : x.d === 0 ? "오늘" : `D-${x.d}`);
const tone = (x: Due) => (x.d === null ? (x.what === "선임 빈 자리" ? "red" : "") : x.d < 0 || x.d <= 7 ? "red" : x.d <= 30 ? "amber" : "");

/** 인사관리 탭 = 메뉴 항목 셋 (2026-12-14) */
export const HUB_TABS: [string, string, string][] = [
  ["/hr/people", "인사관리 홈 대시보드", "숫자 · 다가오는 기한 · 부서 · 근속 · 최근 변동 · 인사 통계"],
  ["/employees", "직원 명부", "명부 · 인사기록카드"],
  ["/hr/people/flow", "입퇴사 및 인사처리", "입사 → 재직 → 퇴사 단계별 확인"],
];
export function HubTabs({ at, children }: { at: string; children?: ReactNode }) {
  return (
    <div className="hb-top">
      <nav className="tk-tabs hb-tabs noprint" aria-label="인사관리">
        {HUB_TABS.map(([href, l, d]) => <Link key={href} href={href} title={d} className={href === at ? "on" : undefined} aria-current={href === at ? "page" : undefined}>{l}</Link>)}
      </nav>
      {children}
    </div>
  );
}
const COLS: [DueCat, string, string][] = [
  ["신고", "신고·법정 기한", "#d8322f"], ["계약", "계약·수습·평가", "#c2570c"], ["자격", "자격·선임·체류", "#2f62c4"], ["챙길", "서류·챙길 일", "#15803d"],
];
const LINKS: [string, string][] = [
  ["/employees/edit?new=1", "＋ 직원 등록"], ["/hr/b/onoff", "입퇴사 처리"], ["/hr/b/contracts", "근로계약서"], ["/hr/b/appointments", "인사발령"],
  ["/hr/b/evaluations", "인사평가"], ["/hr/b/certificates", "제증명서"], ["/hr/tech", "기술자·자격증"], ["/hr/b/foreign", "외국인"],
  ["/hr/people/status", "재직현황표"], ["/hr/people/monthly", "월중 인원현황표"],
];

export function HubHome({ h }: { h: Hub }) {
  const k = h.kpi, diff = k.staff - k.prevStaff;
  const mx = Math.max(1, ...h.depts.map((d) => d[1])), tm = Math.max(1, ...h.tenure.map((t) => t[1]));
  const soon = h.dues.filter((x) => x.d !== null && x.d <= 7).slice(0, 4);
  return (
    <div className="hb">
      <section className="hb-kpis">
        <div className="hp-card hb-k"><span className="l">재직</span><span className="v">{k.staff}<small>명</small></span>
          <span className="s">전월 말 {k.prevStaff} · <b style={{ color: diff > 0 ? "#15803d" : diff < 0 ? "#d8322f" : undefined }}>{diff > 0 ? `+${diff}` : diff || "변동 없음"}</b></span></div>
        <div className="hp-card hb-k"><span className="l">이번 달 입사 · 퇴사</span><span className="v">{k.joinM} <i>/</i> <em>{k.leaveM}</em></span><span className="s">올해 {k.joinY} · {k.leaveY}</span></div>
        <div className="hp-card hb-k"><span className="l">평균 근속 · 나이</span><span className="v">{k.avgT.toFixed(1)}<small>년</small>{k.avgAge !== null && <> · {k.avgAge.toFixed(0)}<small>세</small></>}</span><span className="s">재직자 기준</span></div>
        <div className="hp-card hb-k"><span className="l">자격증 보유</span><span className="v">{k.techN}<small>명</small></span><span className="s">선임 빈 자리 <b style={{ color: k.vacant ? "#d8322f" : undefined }}>{k.vacant}</b></span></div>
        <div className={`hp-card hb-k hb-alert${k.due7 + k.late ? " on" : ""}`}><span className="l">7일 안 기한 · 지남</span>
          {soon.length ? soon.map((x, i) => <Link key={i} href={x.href} className="hb-mini"><b className={tone(x)}>{dtext(x)}</b> {x.who} {x.what}</Link>)
            : <span className="s" style={{ marginTop: 6 }}>7일 안에 할 일이 없어요.</span>}
          {k.due7 + k.late > soon.length && <span className="s">그 밖에 {k.due7 + k.late - soon.length}건</span>}</div>
      </section>

      <section className="hb-board" aria-label="다가오는 기한">
        {COLS.map(([c, label, color]) => {
          const xs = h.dues.filter((x) => x.cat === c);
          return (
            <div key={c} className="hb-col">
              <h4><i style={{ background: color }} />{label}<span>{xs.length}</span></h4>
              {xs.slice(0, 6).map((x, i) => (
                <Link key={i} href={x.href} className="hb-tk" style={{ borderLeftColor: tone(x) === "red" ? "#d8322f" : tone(x) === "amber" ? "#c2570c" : color }}>
                  <span className={`d ${tone(x)}`}>{dtext(x) || md(x.date)}</span><b>{x.who}</b> {x.what}<small>{[x.sub, x.date && x.d !== null ? md(x.date) : ""].filter(Boolean).join(" · ")}</small></Link>))}
              {xs.length > 6 && <span className="hb-more">그 밖에 {xs.length - 6}건</span>}
              {!xs.length && <p className="hb-none">없음</p>}
            </div>);
        })}
      </section>

      <div className="hb-g3">
        <section className="hp-card"><h3>부서별 인원 <small>{h.depts.length}개 부서</small></h3>
          {h.depts.map(([d, n]) => <div key={d} className="hb-hb"><span>{d}</span><span className="bar"><i style={{ width: `${(n / mx) * 100}%` }} /></span><b>{n}</b></div>)}</section>
        <section className="hp-card"><h3>근속 기간 <small>재직자</small></h3>
          {h.tenure.map(([t, n]) => <div key={t} className="hb-hb"><span className="m">{t}</span><span className="bar"><i style={{ width: `${(n / tm) * 100}%`, background: "#2f62c4" }} /></span><b>{n}</b></div>)}</section>
        <section className="hp-card"><h3>최근 변동 <small>180일</small></h3>
          {h.changes.length ? <table className="hb-ch"><tbody>{h.changes.map((c, i) => (
            <tr key={i}><td className="m">{md(c.day)}</td><td><span className={`hb-tag ${c.kind === "입사" ? "g" : c.kind === "퇴사" ? "r" : "n"}`}>{c.kind}</span></td>
              <td><Link href={`/employees?p=${encodeURIComponent(c.who)}`}><b>{c.who}</b></Link> <span className="m">{c.sub}</span></td></tr>))}</tbody></table>
            : <p className="hb-none">최근 변동이 없어요.</p>}</section>
      </div>

      <nav className="hb-links noprint" aria-label="바로가기">{LINKS.map(([href, l]) => <Link key={href} href={href} className="hp-btn sm">{l}</Link>)}</nav>
    </div>
  );
}

export function HubFlow({ h }: { h: Hub }) {
  const col = (kind: "입사" | "퇴사") => h.flows.filter((f) => f.kind === kind);
  const card = (f: Hub["flows"][number], color: string) => {
    const done = f.steps.filter((s) => s.done).length;
    return (
      <div key={f.href} className="hb-fl">
        <div className="hb-fl-h"><Link href={f.href}><b>{f.who}</b></Link> <span className="m">{f.dept} · {md(f.day)}</span>
          <span className="hb-prog"><span className="bar"><i style={{ width: `${(done / f.steps.length) * 100}%`, background: color }} /></span>{done}/{f.steps.length}</span></div>
        <ul>{f.steps.map((s) => <li key={s.label}><span className={`ck${s.done ? " on" : ""}`} aria-label={s.done ? "끝남" : "남음"} />{s.label}{s.note && <em>{s.note}</em>}</li>)}</ul>
      </div>);
  };
  const ins = col("입사"), outs = col("퇴사");
  return (
    <div className="hb-flow">
      <section className="hb-step">
        <div className="hd" style={{ background: "#0f7c73" }}>1. 입사<span>진행 중 {ins.length}명</span></div>
        <div className="bd">{ins.length ? ins.map((f) => card(f, "#0f7c73")) : <p className="hb-none">진행 중인 입사가 없어요.</p>}
          <Link className="hp-btn sm" href="/hr/b/onoff">＋ 입사 처리 시작 (입퇴사 대장)</Link></div>
      </section>
      <section className="hb-step">
        <div className="hd" style={{ background: "#0c3994" }}>2. 재직<span>{h.kpi.staff}명</span></div>
        <div className="bd"><ul className="hb-on">{h.ongoing.map((o) => (
          <li key={o.label}><Link href={o.href}>{o.label}</Link><span className="m">{o.sub}</span><b className={o.n ? (o.hot ? "red" : "on") : ""}>{o.n}</b></li>))}</ul>
          <Link className="hp-btn sm" href="/hr/people/monthly">월중 인원현황표 (결재)</Link></div>
      </section>
      <section className="hb-step">
        <div className="hd" style={{ background: "#b8326f" }}>3. 퇴사<span>진행 중 {outs.length}명</span></div>
        <div className="bd">{outs.length ? outs.map((f) => card(f, "#b8326f")) : <p className="hb-none">진행 중인 퇴사가 없어요.</p>}
          <Link className="hp-btn sm" href="/hr/b/onoff">＋ 퇴사 처리 시작 (입퇴사 대장)</Link></div>
      </section>
    </div>
  );
}
