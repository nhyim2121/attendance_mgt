"use client";
/** 주간업무일지 대시보드 (시안 F 현황판 + C 요일 기록, 2027-01-02): 저장한 일지로 만드는 이번 주 통계 · 기간 집계.
 *  세는 법은 lib/기타/weekStats.ts */
import { useState } from "react";
import type { SheetSec } from "@/lib/기타/calLines";
import { SEC_COLORS } from "@/lib/기타/weekly";
import { inPeriod, type Period, PERIODS, periodStat, rate, type WeekRow, type WeekStat } from "@/lib/기타/weekStats";
import { weekday } from "@/lib/time";

const DOW = ["월", "화", "수", "목", "금", "토", "일"];
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;

export default function WeekDash({ monday, title, range, name, today, saved, stat, done, next, rows, secs }: {
  monday: string; title: string; range: string; name: string; today: string; saved: boolean; stat: WeekStat; done: SheetSec[]; next: SheetSec[]; rows: WeekRow[]; secs: string[];
}) {
  const [period, setPeriod] = useState<Period>("최근 4주");
  const color = (s: string) => SEC_COLORS[Math.max(0, secs.indexOf(s)) % SEC_COLORS.length];
  const tag = (s: string) => <span className="wt-tag" style={{ ["--c" as string]: color(s) }}>{s}</span>;
  const pct = rate(stat), most = Math.max(1, ...stat.days.map((d) => d.items.length));
  const list = inPeriod(rows, period, monday), ps = periodStat(list, secs), top = Math.max(1, ...ps.weeks.map((w) => w.total));
  return (
    <div className="wt">
      <header className="wt-h"><div><h2>주간업무일지 대시보드</h2><p>{name} · {title} ({range})</p></div>
        <button type="button" className="fd-btn noprint" onClick={() => window.print()}>🖨️ 인쇄·PDF</button></header>
      {!saved && <p className="wk-carry noprint">이 주는 아직 저장한 일지가 없습니다. <b>내 일지</b>에서 저장하면 통계에 들어갑니다.</p>}

      <div className="wt-top">
        <section className="wt-box wt-don"><div className="ring" style={{ background: `conic-gradient(var(--blue) ${pct}%, #e6eaf1 0)` }}><b>{pct}%</b></div>
          <div><h3>이번 주 완료율</h3><p>업무 {stat.total}건 중<br /><b>{stat.done}건 완료</b>, {stat.total - stat.done}건 남음</p></div></section>
        <section className="wt-box"><h3>구분별 완료율</h3>
          <div className="wt-hb">{stat.bySec.map((s) => <div key={s.sec}><span>{s.sec}</span><div className="bar"><i style={{ width: `${rate(s)}%`, background: color(s.sec) }} /></div><span>{s.total ? `${s.done}/${s.total}건` : "0건"}</span></div>)}</div></section>
        <section className="wt-box"><h3>요일별 기록 수</h3>
          <div className="wt-vb">{stat.days.map((d) => { const ok = d.items.filter((i) => i.done).length, n = d.items.length; return (
            <div key={d.day}><span>{n}건</span><div className="col" style={{ height: `${(n / most) * 68}px` }}><i style={{ flex: n - ok }} /><i className="ok" style={{ flex: ok }} /></div><span>{DOW[weekday(d.day)]}</span></div>); })}</div>
          <p className="wt-key"><i className="ok" />완료<i />진행중</p></section>
      </div>

      <div className="wt-days" style={{ gridTemplateColumns: `repeat(${stat.days.length}, minmax(0, 1fr))` }}>
        {stat.days.map((d) => (
          <section key={d.day} className={`wt-day${d.day === today ? " today" : ""}`}><h3>{DOW[weekday(d.day)]}<small>{md(d.day)}{d.day === today ? " 오늘" : ""}</small></h3>
            {d.items.length ? d.items.map((i) => <div key={i.id} className="wt-ev" style={{ ["--c" as string]: color(i.sec) }}>{i.text}<small>{i.sec} · {i.done ? "완료" : "진행중"}</small></div>) : <p className="muted">기록 없음</p>}
          </section>
        ))}
      </div>

      <div className="wt-two">
        <section className="wt-box"><h3>주간 요약</h3>{done.length ? <ul>{done.map((s) => <li key={s.sec}>{tag(s.sec)}<span>{s.items.map((i) => i.text).join(", ")}</span></li>)}</ul> : <p className="muted">완료한 일이 없습니다.</p>}</section>
        <section className="wt-box"><h3>다음 주 계획</h3>{next.length ? <ul>{next.map((s) => <li key={s.sec}>{tag(s.sec)}<span>{s.items.map((i) => i.text).join(", ")}</span></li>)}</ul> : <p className="muted">이어지는 일이 없습니다.</p>}</section>
      </div>

      <section className="wt-box">
        <div className="wt-ph"><h3>기간 집계 <small>{period}</small></h3>
          <div className="wt-ps noprint">{PERIODS.map((x) => <button key={x} type="button" aria-pressed={x === period} className={`wt-pb${x === period ? " on" : ""}`} onClick={() => setPeriod(x)}>{x}</button>)}</div></div>
        {list.length ? (
          <div className="wt-two">
            <div>
              <p className="wt-sum">일지 <b>{list.length}주</b> · 완료 <b>{ps.done}건</b> · 남은 일 <b>{ps.total - ps.done}건</b></p>
              <div className="wt-wk">{ps.weeks.map((w) => <div key={w.monday}><span>{w.title}</span><div className="bar"><i className="ok" style={{ width: `${(w.done / top) * 100}%` }} /><i style={{ width: `${((w.total - w.done) / top) * 100}%` }} /></div><span>{w.done}/{w.total}건 · {rate(w)}%</span></div>)}</div>
            </div>
            <table className="wt-t"><thead><tr><th>구분</th><th>완료</th><th>남은 일</th><th>완료율</th></tr></thead>
              <tbody>{ps.bySec.map((s) => <tr key={s.sec}><td>{s.sec}</td><td>{s.done}</td><td>{s.total - s.done}</td><td>{s.total ? `${rate(s)}%` : "-"}</td></tr>)}
                <tr className="sum"><td>합계</td><td>{ps.done}</td><td>{ps.total - ps.done}</td><td>{rate(ps)}%</td></tr></tbody></table>
          </div>
        ) : <p className="muted">이 기간에 저장한 일지가 없습니다.</p>}
        <p className="wt-note">남은 일은 마지막 주에 진행중인 업무만 셉니다. 여러 주 이어진 업무를 겹쳐 세지 않기 위해서입니다.</p>
      </section>
    </div>
  );
}
