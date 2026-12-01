"use client";
/** 근태 캘린더 화면: 왼쪽 달력(화면 높이에 맞춤) + 오른쪽 그날 명단. 구분·부서는 화면에서 바로 거른다. */
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { addDays, dayLabel, weekday } from "@/lib/time";
import { CAL_TYPES } from "./types";

export interface CalItem { day: string; type: string; place: string; people: { name: string; dept: string; work?: string; in?: string; out?: string; miss?: boolean; ok?: boolean }[] }
const SHORT: Record<string, string> = { 휴일근무: "휴일", 연장근무: "연장" };
const short = (t: string) => SHORT[t] ?? t;
const col = (d: string) => (weekday(d) + 1) % 7;

export default function WorkCal({ month, today, items, hols, prev, next, picker, tools }: {
  month: string; today: string; items: CalItem[]; hols: Record<string, string>; prev: string; next: string; picker: ReactNode; tools: ReactNode;
}) {
  const [off, setOff] = useState<string[]>([]); // 가린 구분
  const [dept, setDept] = useState("");
  const depts = [...new Set(items.flatMap((x) => x.people.map((p) => p.dept)).filter(Boolean))];
  const shown = items.filter((x) => !off.includes(x.type)).map((x) => ({ ...x, people: x.people.filter((p) => !dept || p.dept === dept) })).filter((x) => x.people.length);
  const firstMiss = shown.find((x) => x.people.some((p) => p.miss))?.day;
  const [day, setDay] = useState(today.startsWith(month) ? today : firstMiss ?? shown[0]?.day ?? `${month}-01`);
  const cnt = (t: string) => items.filter((x) => x.type === t).reduce((n, x) => n + x.people.filter((p) => !dept || p.dept === dept).length, 0);
  const missN = shown.flatMap((x) => x.people).filter((p) => p.miss).length;
  const cells: string[] = [];
  for (let d = addDays(`${month}-01`, -col(`${month}-01`)); d.slice(0, 7) <= month || col(d) !== 0; d = addDays(d, 1)) cells.push(d);
  const busy = [...new Set(shown.map((x) => x.day))].sort();
  const before = [...busy].reverse().find((d) => d < day), after = busy.find((d) => d > day);
  const cur = shown.filter((x) => x.day === day);

  return (
    <div className="pw wc">
      <div className="wc-bar noprint">
        {prev ? <Link className="pw-btn sm" href={`/calendar?month=${prev}`} aria-label="지난달">‹</Link> : <span className="pw-btn sm off">‹</span>}
        {picker}
        {next ? <Link className="pw-btn sm" href={`/calendar?month=${next}`} aria-label="다음 달">›</Link> : <span className="pw-btn sm off">›</span>}
        <div className="wc-types" role="group" aria-label="구분">
          {CAL_TYPES.map((t) => <button key={t} type="button" aria-pressed={!off.includes(t)} className={`k-${short(t)}${off.includes(t) ? " off" : ""}`} title={off.includes(t) ? "누르면 보입니다" : "누르면 가립니다"} onClick={() => setOff(off.includes(t) ? off.filter((x) => x !== t) : [...off, t])}>{short(t)} <b>{cnt(t)}</b></button>)}
        </div>
        <select aria-label="부서" value={dept} onChange={(e) => setDept(e.target.value)}><option value="">전 부서</option>{depts.map((d) => <option key={d}>{d}</option>)}</select>
        {missN > 0 && <span className="wc-miss"><u>밑줄</u> 신청서 없음 {missN}건</span>}
        <span className="wc-tools">{tools}<Link className="pw-btn" href="/evidence">출장 증빙</Link></span>
      </div>
      <div className="wc-split">
        <div className="wc-cal" style={{ gridTemplateRows: `auto repeat(${cells.length / 7}, minmax(0, 1fr))` }}>
          {["일", "월", "화", "수", "목", "금", "토"].map((w, i) => <div key={w} className={`wc-w${i === 0 ? " sun" : i === 6 ? " sat" : ""}`}>{w}</div>)}
          {cells.map((d) => {
            if (d.slice(0, 7) !== month) return <div key={d} className="wc-d x" />;
            const on = shown.filter((x) => x.day === d), hol = hols[d];
            return (
              <div key={d} className={`wc-d${d === day ? " sel" : ""}${d === today ? " now" : ""}${col(d) === 6 ? " sat" : hol !== undefined ? " sun" : ""}`} onClick={() => setDay(d)}>
                <button type="button" aria-pressed={d === day} aria-label={`${dayLabel(d)} ${on.length}건`}>{+d.slice(8)}{hol && <small>{hol}</small>}{on.length > 3 && <small className="n">{on.length}건</small>}</button>
                {on.map((x) => <div key={`${x.type}${x.place}`} className={`wc-i k-${short(x.type)}`}><b>{short(x.type)}</b> {x.place && `${x.place} · `}{x.people.map((p, i) => <span key={p.name} className={p.miss ? "miss" : ""}>{p.name}{i < x.people.length - 1 ? ", " : ""}</span>)}</div>)}
              </div>
            );
          })}
        </div>
        <aside className="wc-side noprint" aria-label="그날 명단">
          <div className="wc-sh"><b>{+day.slice(5, 7)}월 {dayLabel(day).replace(/^\d+\//, "").replace("(", "일 (")}</b><span>{cur.length ? `${new Set(cur.flatMap((x) => x.people.map((p) => p.name))).size}명` : ""}</span>
            <button type="button" className="pw-btn sm" disabled={!before} aria-label="앞 날" onClick={() => setDay(before!)}>‹</button><button type="button" className="pw-btn sm" disabled={!after} aria-label="다음 날" onClick={() => setDay(after!)}>›</button></div>
          <div className="wc-sb">
            {!cur.length && <p className="ux-sub">출장·교육·휴일·연장이 없는 날입니다.</p>}
            {cur.map((x) => (
              <div key={`${x.type}${x.place}`} className="wc-g">
                <div className={`wc-gt k-${short(x.type)}`}><i>{short(x.type)}</i>{x.place || "근무지 없음"}</div>
                {x.people.map((p) => (
                  <div key={p.name} className="wc-p"><Link href={`/person?month=${month}&emp=${encodeURIComponent(p.name)}`} title="직원별 근태 열기">{p.name}</Link><span>{p.dept}</span>
                    {(p.in || p.out) && <span className="t">{p.in || "--:--"} – {p.out || <em>퇴근 없음</em>}</span>}
                    {p.miss ? <em>신청서 없음</em> : p.ok ? <span>신청서 있음</span> : null}
                    {p.work && <small>{p.work}</small>}</div>
                ))}
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
