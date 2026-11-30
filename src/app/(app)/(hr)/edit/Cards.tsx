"use client";
/** 근태 기입 카드 보기 (2026-11-30): 달력 카드(한 달 한 화면) · 주간 카드(주마다 한 장). 출퇴근 시간 막대는 뺐다.
 *  날을 누르면 하루 드로어에서 고치고, 인정 스위치는 카드에서 바로 누른다. */
import type { ReactNode } from "react";
import type { EditRow } from "./Editor";
import { isTrip, Kinds, noTrip } from "./kinds";

const WD = ["일", "월", "화", "수", "목", "금", "토"];
const HM = /^(\d{1,2}):(\d{2})/;
const hm = (t: string) => { const m = HM.exec(t.trim()); return m ? `${m[1].padStart(2, "0")}:${m[2]}` : t; };
const sun = (r: EditRow) => r.wd === "일" || (r.holiday && r.wd !== "토");
const tone = (r: EditRow) => (sun(r) ? " sun" : r.wd === "토" ? " sat" : "");

export interface CardProps {
  rows: EditRow[]; // 화면 값
  match: (i: number) => boolean; // 고른 거르기에 드는 날
  idle: (i: number) => boolean; // 쉬는 날(기록 없음)
  waits: (i: number) => number; // 인정 대기 건수
  noOut: (r: EditRow) => boolean; // 퇴근 누락
  dirty: (i: number) => boolean;
  mates: (r: EditRow) => string[];
  approve: (i: number) => ReactNode;
  pick: string[];
  onPick: (day: string, on: boolean) => void;
  onOpen: (i: number) => void;
  sel: number;
  today: string;
}

function Times({ r, warn }: { r: EditRow; warn: boolean }) {
  if (!r.clock_in && !r.clock_out) return <span />;
  return <span className="ec-t">{hm(r.clock_in) || "--:--"}<s>–</s>{r.clock_out ? hm(r.clock_out) : warn ? <em>퇴근 없음</em> : ""}</span>;
}
/** 보통 근무가 아닌 것만 글자로 (정상·휴일 글자는 뺌) */
const Kind = ({ r: raw }: { r: EditRow }) => { const r = noTrip(raw); return (r.kinds.length ? <Kinds r={r} /> : r.status && !["정상", "휴일"].includes(r.status) ? <span className="ec-st">{r.status}</span> : null); };
const PickBox = ({ p, i }: { p: CardProps; i: number }) => (p.waits(i) ? (
  <input type="checkbox" className="ec-pick" aria-label={`${+p.rows[i].day.slice(8)}일 고르기`} title="한꺼번에 인정할 날로 고르기"
    checked={p.pick.includes(p.rows[i].day)} onChange={(e) => p.onPick(p.rows[i].day, e.target.checked)} />) : null);

/** 달력 카드 */
export function CalCards(p: CardProps) {
  const lead = p.rows.length ? WD.indexOf(p.rows[0].wd) : 0;
  return (
    <div className="ec-cal">
      {WD.map((w, i) => <span key={w} className={`ec-wd${i === 0 ? " sun" : i === 6 ? " sat" : ""}`}>{w}</span>)}
      {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} className="ec-blank" />)}
      {p.rows.map((r, i) => {
        const idle = p.idle(i), warn = p.noOut(r), m = p.mates(r);
        return (
          <article key={r.day} id={`eg-${r.day}`} style={{ animationDelay: `${i * 0.012}s` }}
            className={`ec-day${tone(r)}${idle ? " idle" : ""}${isTrip(r) ? " trip" : ""}${p.match(i) ? "" : " dim"}${p.waits(i) ? " wait" : ""}${warn ? " warn" : ""}${r.day === p.today ? " today" : ""}${p.sel === i ? " sel" : ""}${p.dirty(i) ? " changed" : ""}`}>
            <header>
              <button type="button" className="ec-hit" onClick={() => p.onOpen(i)} aria-label={`${+r.day.slice(5, 7)}월 ${+r.day.slice(8)}일 ${r.wd}요일 열기`}><b>{+r.day.slice(8)}</b><small>{r.wd}</small></button>
              {r.day === p.today && <span className="ec-now">오늘</span>}
              <PickBox p={p} i={i} />
            </header>
            {(r.clock_in || r.clock_out) && <Times r={r} warn={warn} />}
            <div className="ec-k"><Kind r={r} /></div>
            {[r.place, r.work].map((x) => x.trim()).filter(Boolean).map((x, n) => <p key={n} className="ec-x" title={x}>{x}</p>)}
            {m.length > 0 && <p className="ec-m" title={m.join(", ")}>{m.slice(0, 2).join(", ")}{m.length > 2 ? ` 외 ${m.length - 2}명` : ""}</p>}
            <div className="ec-ok">{p.approve(i)}</div>
          </article>
        );
      })}
    </div>
  );
}
/** 주간 카드 */
export function WeekCards(p: CardProps) {
  const weeks: number[][] = [];
  p.rows.forEach((r, i) => { if (!i || r.wd === "일") weeks.push([]); weeks[weeks.length - 1].push(i); });
  const shown = weeks.map((w) => w.filter((i) => !p.idle(i) && p.match(i)));
  return (
    <div className="ec-weeks">
      {weeks.map((w, n) => {
        const days = shown[n];
        if (!days.length) return null;
        const wait = days.reduce((t, i) => t + p.waits(i), 0);
        const wk = w.filter((i) => p.rows[i].clock_in).length;
        const md = (i: number) => `${+p.rows[i].day.slice(5, 7)}.${+p.rows[i].day.slice(8)}`;
        return (
          <section key={n} className="ec-week" style={{ animationDelay: `${n * 0.05}s` }} aria-label={`${n + 1}주`}>
            <div className="ec-wh">
              <span className="ec-wn"><b>{n + 1}주</b>{md(w[0])}~{md(w[w.length - 1])}</span>
              <span className="ec-ws">근무 {wk}일{wait > 0 && <em>인정 대기 {wait}건</em>}</span>
            </div>
            {days.map((i) => {
              const r = p.rows[i], warn = p.noOut(r), m = p.mates(r), kind = Kind({ r });
              return (
                <div key={r.day} id={`eg-${r.day}`} className={`ec-line${tone(r)}${isTrip(r) ? " trip" : ""}${p.waits(i) ? " wait" : ""}${r.day === p.today ? " today" : ""}${p.sel === i ? " sel" : ""}${p.dirty(i) ? " changed" : ""}`}>
                  <span className="ec-ld"><button type="button" className="ec-hit" onClick={() => p.onOpen(i)} aria-label={`${+r.day.slice(5, 7)}월 ${+r.day.slice(8)}일 ${r.wd}요일 열기`}><b>{+r.day.slice(8)}</b><small>{r.wd}</small></button><PickBox p={p} i={i} /></span>
                  <Times r={r} warn={warn} />
                  <span className="ec-li">{kind && <span className="ec-k">{kind}</span>}
                    <span className="ec-lt">{[r.place, r.work].map((x) => x.trim()).filter(Boolean).join(" · ")}{m.length > 0 && <small>{m.join(", ")}</small>}</span></span>
                  <span className="ec-ok">{p.approve(i)}</span>
                </div>
              );
            })}
          </section>
        );
      })}
      {!shown.some((d) => d.length) && <p className="eg-empty">해당하는 날이 없습니다.</p>}
    </div>
  );
}
