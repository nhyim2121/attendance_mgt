"use client";
/** 근태 기입 카드 보기 (2026-11-30): 달력 카드(한 달 한 화면) · 주간 카드(주마다 한 장, 출퇴근 시간 막대).
 *  날을 누르면 하루 드로어에서 고치고, 인정 스위치는 카드에서 바로 누른다. */
import { type ReactNode, useMemo } from "react";
import type { EditRow } from "./Editor";
import { isTrip, Kinds, noTrip } from "./kinds";

const WD = ["일", "월", "화", "수", "목", "금", "토"];
const HM = /^(\d{1,2}):(\d{2})/;
const min = (t: string) => { const m = HM.exec(t.trim()); return m ? +m[1] * 60 + +m[2] : NaN; };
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

/** 막대에 쓸 시각: 정상 퇴근(근무형태의 시각) 뒤는 연장 구간 */
function useScale(rows: EditRow[]) {
  return useMemo(() => {
    const of = (f: (r: EditRow) => string) => rows.map((r) => /^정상\D*(\d{1,2}:\d{2})/.exec(f(r))?.[1]).find(Boolean);
    const end = of((r) => r.out_type || r.outAuto), beg = of((r) => r.in_type || r.inAuto);
    const ts = rows.flatMap((r) => [min(r.clock_in), min(r.clock_out)]).filter((x) => !Number.isNaN(x));
    const lo = Math.min(7, ...ts.map((x) => Math.floor(x / 60))), hi = Math.max(20, ...ts.map((x) => Math.ceil(x / 60)));
    return { beg: beg ? min(beg) : 8 * 60 + 30, end: end ? min(end) : 17 * 60 + 30, lo: lo * 60, hi: Math.min(24, hi) * 60 };
  }, [rows]);
}
function TimeBar({ r, s, warn }: { r: EditRow; s: ReturnType<typeof useScale>; warn: boolean }) {
  const a = min(r.clock_in), b0 = min(r.clock_out);
  if (Number.isNaN(a) || (Number.isNaN(b0) && !warn)) return <span />;
  const open = Number.isNaN(b0);
  const b = open ? Math.max(a + 30, s.end) : b0 < a ? s.hi : b0; // 자정을 넘긴 퇴근은 끝까지
  const pct = (t: number) => `${((Math.min(Math.max(t, s.lo), s.hi) - s.lo) / (s.hi - s.lo)) * 100}%`;
  const wid = (x: number, y: number) => `${((Math.min(y, s.hi) - Math.max(x, s.lo)) / (s.hi - s.lo)) * 100}%`;
  const hol = r.holiday, holOk = r.kinds.includes("휴일근무"), otOk = r.kinds.includes("연장근무");
  const over = b - s.end > 30 && a < s.end; // 퇴근이 조금 늦은 것은 나누지 않는다
  const first = over ? s.end : b;
  const early = r.kinds.includes("조기출근") && a < s.beg && b > s.beg;
  return (
    <span className="ec-bar" role="img" aria-label={open ? `${hm(r.clock_in)} 출근, 퇴근 기록 없음` : `${hm(r.clock_in)}부터 ${hm(r.clock_out)}까지`}>
      {early && <i className="early" style={{ left: pct(a), width: wid(a, s.beg) }} />}
      <i className={open ? "open" : hol ? (holOk ? "hol" : "no") : ""} style={{ left: pct(early ? s.beg : a), width: wid(early ? s.beg : a, first) }} />
      {over && <i className={otOk ? "ot" : "no"} style={{ left: pct(s.end), width: wid(s.end, b) }} />}
    </span>
  );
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
  const s = useScale(p.rows);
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
            {!idle && (r.clock_in || warn) && <TimeBar r={r} s={s} warn={warn} />}
            <div className="ec-k"><Kind r={r} /></div>
            {[r.place, r.work].map((x) => x.trim()).filter(Boolean).map((x, n) => <p key={n} className="ec-x" title={x}>{x}</p>)}
            {m.length > 0 && <p className="ec-m" title={m.join(", ")}>{m.slice(0, 2).join(", ")}{m.length > 2 ? ` 외 ${m.length - 2}명` : ""}</p>}
            <div className="ec-ok">{p.approve(i)}</div>
          </article>
        );
      })}
      <p className="ec-legend"><Legend /></p>
    </div>
  );
}
const Legend = () => <><i />정규 근무<i className="early" />인정된 조출<i className="ot" />인정된 연장<i className="hol" />인정된 휴일근무<i className="no" />인정하지 않은 시간<i className="open" />퇴근 기록 없음<i className="trip" />출장(칸 색)</>;

/** 주간 카드 */
export function WeekCards(p: CardProps) {
  const s = useScale(p.rows);
  const weeks: number[][] = [];
  p.rows.forEach((r, i) => { if (!i || r.wd === "일") weeks.push([]); weeks[weeks.length - 1].push(i); });
  const hours: number[] = [];
  for (let h = Math.ceil(s.lo / 180) * 3; h * 60 <= s.hi; h += 3) hours.push(h);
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
              <span className="ec-axis" aria-hidden="true">{hours.map((h) => <i key={h} style={{ left: `${((h * 60 - s.lo) / (s.hi - s.lo)) * 100}%` }}>{h}시</i>)}</span>
              <span className="ec-ws">근무 {wk}일{wait > 0 && <em>인정 대기 {wait}건</em>}</span>
            </div>
            {days.map((i) => {
              const r = p.rows[i], warn = p.noOut(r), m = p.mates(r), kind = Kind({ r });
              return (
                <div key={r.day} id={`eg-${r.day}`} className={`ec-line${tone(r)}${isTrip(r) ? " trip" : ""}${p.waits(i) ? " wait" : ""}${r.day === p.today ? " today" : ""}${p.sel === i ? " sel" : ""}${p.dirty(i) ? " changed" : ""}`}>
                  <span className="ec-ld"><button type="button" className="ec-hit" onClick={() => p.onOpen(i)} aria-label={`${+r.day.slice(5, 7)}월 ${+r.day.slice(8)}일 ${r.wd}요일 열기`}><b>{+r.day.slice(8)}</b><small>{r.wd}</small></button><PickBox p={p} i={i} /></span>
                  <Times r={r} warn={warn} />
                  <TimeBar r={r} s={s} warn={warn} />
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
      <p className="ec-legend"><Legend /></p>
    </div>
  );
}
