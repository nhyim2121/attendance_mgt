"use client";
/** 복리후생 홈 (시안 A). 달력: 회색 = 해마다 하는 표준 할 일(✎로 더하고 지움), 색 = 실제 일(명절·경조사·근속·기숙사·행사). */
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { WelfareHome as D } from "@/lib/총무/welfare";
import type { CalItem } from "@/lib/총무/welfareStd";
import { saveCal } from "./actions";

const won = (n: number) => (n >= 10000 ? `${Math.round(n / 10000).toLocaleString("ko-KR")}만원` : `${n.toLocaleString("ko-KR")}원`);
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
const dd = (today: string, d: string) => {
  const n = Math.round((Date.parse(d) - Date.parse(today)) / 864e5);
  return n === 0 ? "오늘" : n > 0 && n <= 30 ? `D-${n}` : n < 0 && n >= -30 ? `${-n}일 전` : md(d);
};
const TONE: Record<string, string> = { 경조사: "p-r", 근속: "p-v", 기숙사: "p-g", 선물: "p-b", "사내 행사": "p-r" };

export default function WelfareHome({ d }: { d: D }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [edit, setEdit] = useState(false);
  const [cal, setCal] = useState<CalItem[]>(d.cal);
  const [add, setAdd] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState("");
  const [year, setYear] = useState(d.years[0]);
  const nowYm = d.today.slice(0, 7);
  const open = d.rooms.filter((r) => r.open);
  const beds = open.reduce((t, r) => t + r.beds, 0), ppl = open.reduce((t, r) => t + r.who.length, 0);

  function save() {
    start(async () => {
      const r = await saveCal(cal);
      setMsg(r.error ?? r.ok ?? "");
      if (r.ok) { setEdit(false); router.refresh(); }
    });
  }
  function addItem(m: number) {
    const t = (add[m] ?? "").trim();
    if (!t) return;
    setCal([...cal, { m, t }]);
    setAdd({ ...add, [m]: "" });
  }

  return (
    <div className="gw">
      <div className="gw-top">
        <div><small>01 총무관리 › 복리후생</small><h1>💝 복리후생 홈</h1></div>
        <span className="sp" />
        <Link className="gw-btn g" href="/ga/welfare/dorm">🏠 기숙사</Link>
        <Link className="gw-btn g" href="/ga/event">🎉 사내 행사</Link>
        <Link className="gw-btn g" href="/ga/ppe">🦺 보호구·피복</Link>
        <Link className="gw-btn" href="/ga/welfare/family?new=1">+ 경조사 접수</Link>
      </div>
      {msg && <div className="gw-msg">{msg}</div>}

      <div className="gw-kpis">
        <Link href="/ga/welfare/family" className="gw-card kpi"><b>올해 경조사</b><span>{d.yearFam.n}</span><small>건 · 경조금 {won(d.yearFam.money)}</small></Link>
        <Link href="/soon/ga-gift" className="gw-card kpi"><b>다음 명절 선물</b><span>{d.holiday ? `D-${d.holiday.left}` : "-"}</span><small>{d.holiday ? `${d.holiday.name} ${md(d.holiday.day)} · 재직 ${d.staff}명` : ""}</small></Link>
        <div className="gw-card kpi"><b>근속 기념 (1년 안)</b><span>{d.annivs.length}</span><small>명 {[...new Set(d.annivs.map((a) => a.years))].sort((a, b) => a - b).map((y) => `· ${y}년 ${d.annivs.filter((a) => a.years === y).length}`).join(" ")}</small></div>
        <Link href="/ga/welfare/dorm" className="gw-card kpi"><b>기숙사</b><span>{open.length ? `${ppl}/${beds}` : "-"}</span><small>{open.length ? `명 · 방 ${open.length}곳 · 빈 침대 ${beds - ppl}` : "아직 등록 안 됨"}</small></Link>
      </div>

      <div className="gw-card gw-calc">
        <h3>🗓️ {year}년 복리후생 연간 일정
          <small>회색 ☐ = 해마다 하는 일 (표준 예시 · 고쳐 쓰기) · 색 = 실제 일 (명절·경조사·근속·기숙사·행사)</small>
          <span className="r">
            {d.years.map((y) => <button key={y} className={`gw-btn s ${y === year ? "" : "g"}`} onClick={() => setYear(y)}>{y}년</button>)}
            {edit ? <><button className="gw-btn g s" onClick={() => { setCal(d.cal); setEdit(false); }}>그만</button><button className="gw-btn s" onClick={save} disabled={busy}>저장</button></>
              : <button className="gw-btn g s" onClick={() => setEdit(true)}>✎ 할 일 고치기</button>}
          </span></h3>
        <div className="gw-year">
          {Array.from({ length: 12 }, (_, i) => {
            const m = i + 1, ym = `${year}-${String(m).padStart(2, "0")}`;
            const items = cal.map((c, k) => ({ ...c, k })).filter((c) => c.m === m);
            const marks = d.marks.filter((x) => x.ym === ym);
            return (
              <div key={ym} className={ym === nowYm ? "now" : ym < nowYm ? "past" : ""}>
                <b>{m}월{ym === nowYm && <em>이번 달</em>}</b>
                {marks.map((x, j) => <Link key={`m${j}`} href={x.href} className={`mk ${x.tone}`} title={x.label}>{x.label}</Link>)}
                {items.map((c) => (
                  <span key={c.k} className="std">☐ {c.t}{edit && <button onClick={() => setCal(cal.filter((_, k) => k !== c.k))} title="지우기">✕</button>}</span>
                ))}
                {edit && <span className="addc"><input value={add[m] ?? ""} onChange={(e) => setAdd({ ...add, [m]: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") addItem(m); }} placeholder="+ 할 일 적고 Enter" /></span>}
              </div>
            );
          })}
        </div>
        {edit && <p className="gw-note">달마다 칸에 적고 Enter로 더하고, ✕로 지웁니다. 해마다 같은 달에 다시 보입니다. 다 고치면 <b>저장</b>.</p>}
      </div>

      <div className="gw-bot4">
        <div className="gw-card"><h3>📌 챙길 일 <small>자동으로 모음</small></h3>
          {d.todos.length ? (
            <ul className="gw-todo">{d.todos.map((t, i) => (
              <li key={i}><span className={`d ${t.tone}`}>{dd(d.today, t.day)}</span>
                <Link href={t.href} className="t">{t.title}<small>{t.sub}</small></Link>
                <span className={`pill ${TONE[t.label] ?? "p-g"}`}>{t.label}</span></li>
            ))}</ul>
          ) : <p className="gw-note">지금 챙길 일이 없습니다 🎉</p>}
        </div>
        <div className="gw-card"><h3>💐 최근 경조사 <Link href="/ga/welfare/family">경조사 ›</Link></h3>
          {d.fams.length ? <table><tbody>{d.fams.map((f) => (
            <tr key={f.id}><td>{md(f.day)}</td><td><Link href={`/ga/welfare/family?id=${f.id}`}><b>{f.emp}</b></Link> <span className="m">{f.dept}</span></td><td>{f.target || f.kind}</td>
              <td><span className={`pill ${f.done ? "p-ok" : "p-w"}`}>{f.done ? "끝" : "진행 중"}</span></td></tr>
          ))}</tbody></table> : <p className="gw-note">아직 기록이 없습니다. <Link href="/ga/welfare/family?new=1">+ 경조사 접수</Link></p>}
        </div>
        <div className="gw-card"><h3>🏅 근속 기념 (1년 안) <small>직원 명부 입사일 기준</small></h3>
          {d.annivs.length ? <table><tbody>{d.annivs.map((a) => (
            <tr key={a.name + a.day}><td>{md(a.day)}</td><td><b>{a.name}</b> <span className="m">{a.dept}</span></td><td><span className="pill p-v">{a.years}년</span></td><td className="m">{a.join} 입사</td></tr>
          ))}</tbody></table> : <p className="gw-note">1년 안에 5·10·15·20년 되는 직원이 없습니다.</p>}
        </div>
        <div className="gw-card"><h3>🧭 바로가기</h3>
          <div className="gw-links">
            <Link href="/ga/welfare/family"><span>💐</span>경조사<small>기준표·공지 문구·해동진 조사용품</small></Link>
            <Link href="/ga/welfare/dorm"><span>🏠</span>기숙사·사택<small>호실 배치도·계약 만료</small></Link>
            <Link href="/ga/ppe"><span>🦺</span>보호구·피복<small>지급·재고·사이즈</small></Link>
            <Link href="/ga/event"><span>🎉</span>사내 행사<small>초대장·참석 집계</small></Link>
            <Link href="/soon/ga-gift" className="soon"><span>🎁</span>명절·기념 선물<small>준비 중</small></Link>
            <Link href="/soon/ga-perk" className="soon"><span>🏅</span>근속·복지제도<small>준비 중</small></Link>
          </div>
        </div>
      </div>
    </div>
  );
}
