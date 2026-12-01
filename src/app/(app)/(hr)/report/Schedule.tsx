"use client";
/** 근태 보고서 휴가일정 입력 (2026-12-01): 달력에서 날짜를 누르거나 끌면 달력 옆(왼쪽 요일은 오른쪽, 오른쪽 요일은 왼쪽)에 입력 칸이 나온다. */
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { addWorkHours, isPartialSchedule, leaveUnit, type ReportRow, returnDays, sameSchedule, SCHEDULE_TYPES, splitReportTypes, timeLabel } from "@/lib/인사노무/daily";
import { addDays, dayLabel, isDateStr, makeDate, weekday } from "@/lib/time";
import { People, Slot, SLOTS } from "./Rows";

export interface Ask { day: string; n: number }
interface Props {
  day: string; rows: ReportRow[]; setRows: (f: (rs: ReportRow[]) => ReportRow[]) => void; blank: () => ReportRow;
  staff: string[]; deptOf: Record<string, string>; holidays: Set<string>; isWorkday: (d: string) => boolean;
  ask: Ask | null; onAsked: () => void; // 보고서 미리보기 달력에서 누른 날
}
/** 적고 있는 휴가. orig가 있으면 고치는 중 */
interface Draft { side: "l" | "r"; orig: ReportRow | null; names: string[]; kind: string; dates: string[]; detail: string; note: string }

const daysOf = (r: ReportRow) => splitReportTypes(r.types).filter(isDateStr).sort();
const kindOf = (r: ReportRow) => r.title.trim() || "연차";
const isSch = (r: ReportRow) => r.section === "휴가일정";
const isLegacy = (r: ReportRow) => !r.types && !r.title && !!r.note; // 날짜로 정리하지 못한 예전 줄
/** 달력 열 (일요일 = 0) */
const col = (d: string) => (weekday(d) + 1) % 7;
/** 일~수는 오른쪽, 목~토는 왼쪽에 연다 (누른 날을 가리지 않게) */
const sideOf = (d: string): "l" | "r" => (col(d) <= 3 ? "r" : "l");
const between = (a: string, b: string) => { const out: string[] = []; for (let d = a < b ? a : b; d <= (a < b ? b : a); d = addDays(d, 1)) out.push(d); return out; };
/** 이어진 날짜를 묶어 글자로: '12/10(목)~12/11(금), 12/21(월)' */
function dateText(ds: string[], isWorkday: (d: string) => boolean): string {
  const runs: string[][] = [];
  for (const d of ds) {
    const last = runs[runs.length - 1];
    let next = last ? addDays(last[last.length - 1], 1) : "";
    while (next && next < d && !isWorkday(next)) next = addDays(next, 1);
    if (last && next === d) last.push(d); else runs.push([d]);
  }
  return runs.map((r) => (r.length > 1 ? `${dayLabel(r[0])}~${dayLabel(r[r.length - 1])}` : dayLabel(r[0]))).join(", ");
}

export default function Schedule({ day, rows, setRows, blank, staff, deptOf, holidays, isWorkday, ask, onAsked }: Props) {
  const [ym, setYm] = useState(day.slice(0, 7));
  const [f, setF] = useState<Draft | null>(null);
  const [drag, setDrag] = useState<{ from: string; to: string } | null>(null);
  const put = (p: Partial<Draft>) => setF((v) => v && { ...v, ...p });
  const sch = rows.filter(isSch);
  const open = (dates: string[], side: "l" | "r") => setF({ side, orig: null, names: [], kind: "연차", dates, detail: "", note: "" });
  const edit = (r: ReportRow, at?: string) => {
    const ds = daysOf(r), d = at ?? ds[0];
    if (d) setYm(d.slice(0, 7));
    setF({ side: d ? sideOf(d) : "r", orig: r, names: r.name ? [r.name] : [], kind: kindOf(r), dates: ds, detail: r.detail, note: r.note });
  };
  /** 날짜 누르기: 입력 칸이 열려 있으면 그 휴가에 넣거나 뺀다 */
  const pick = (d: string) => {
    if (d < day) return;
    if (!f) { open([d], sideOf(d)); return; }
    const dates = f.dates.includes(d) ? f.dates.filter((x) => x !== d) : [...f.dates, d].sort();
    if (!dates.length && !f.orig && !f.names.length && !f.note) setF(null); else put({ dates });
  };
  const seen = useRef(0);
  useEffect(() => {
    if (!ask || ask.n === seen.current) return;
    seen.current = ask.n;
    setYm(ask.day.slice(0, 7));
    pick(ask.day);
    onAsked();
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector(".ux-modal-bg")) setF(null); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  // 끌기: 여러 날을 한 번에 (주말·공휴일은 뺀다). 손을 뗄 때 넣어서 끄는 동안 달력이 움직이지 않는다
  const dragRef = useRef<{ from: string; to: string } | null>(null);
  const moveDrag = (v: { from: string; to: string } | null) => { dragRef.current = v; setDrag(v); };
  const endDrag = () => {
    const v = dragRef.current;
    moveDrag(null);
    if (!v) return;
    if (v.from === v.to) { pick(v.from); return; }
    const ds = between(v.from, v.to).filter((d) => isWorkday(d) && d >= day);
    if (!ds.length) return;
    if (f) put({ dates: [...new Set([...f.dates, ...ds])].sort() }); else open(ds, sideOf(v.to));
  };
  const down = (e: PointerEvent, d: string) => {
    if (e.button !== 0 || d < day) return;
    (e.target as Element).releasePointerCapture?.(e.pointerId); // 손가락으로 끌 때도 옆 칸으로 넘어가게
    moveDrag({ from: d, to: d });
  };

  // ---------------------------------------------------------------- 입력 칸
  const unit = f ? leaveUnit(f.kind) : "day", partial = !!f && isPartialSchedule(f.kind);
  const tm = /^(\d{1,2}:\d{2})?\s*~\s*(\d{1,2}:\d{2})?$/.exec(f?.detail.trim() ?? "");
  const st = tm?.[1] ? tm[1].padStart(5, "0") : "", et = tm?.[2] ? tm[2].padStart(5, "0") : "";
  // 같은 날 이미 적힌 휴가 (종일끼리이거나 한쪽이 종일일 때)
  const clash = f ? f.names.flatMap((n) => sch.filter((r) => r !== f.orig && r.name === n && !(partial && isPartialSchedule(kindOf(r))))
    .flatMap((r) => { const ds = daysOf(r).filter((d) => f.dates.includes(d)); return ds.length && !sameSchedule(r, { ...blank(), name: n, title: f.kind, detail: f.detail }) ? [`${n} ${dateText(ds, isWorkday)} ${kindOf(r)}`] : []; })) : [];
  const ready = !!f && f.names.length > 0 && f.dates.length > 0 && !/^[^~]*~$/.test(f.detail.trim());
  const save = () => {
    if (!f || !ready) return;
    setRows((rs) => {
      let out = rs;
      f.names.forEach((n, i) => {
        const was = f.orig && (f.orig.name === n || (i === 0 && !f.names.includes(f.orig.name))) ? f.orig : null;
        const row: ReportRow = { ...(was ?? blank()), ...(was && was.name !== n ? { dept: "", rank: "" } : {}), section: "휴가일정", name: n, title: f.kind, types: f.dates.join(","), detail: partial ? f.detail : "", note: f.note.trim(), value: "" };
        // 같은 사람·같은 종류가 이미 있으면 그 줄에 날짜를 더한다 (사유가 다르면 따로)
        const j = out.findIndex((r) => r !== was && isSch(r) && r.types && sameSchedule(r, row) && (!row.note || !r.note.trim() || r.note.trim() === row.note));
        if (j >= 0) {
          const merged = { ...out[j], types: [...new Set([...daysOf(out[j]), ...f.dates])].sort().join(","), note: out[j].note.trim() || row.note };
          out = out.flatMap((r, k) => (k === j ? [merged] : r === was ? [] : [r]));
        } else out = was && out.includes(was) ? out.map((r) => (r === was ? row : r)) : [...out, row];
      });
      return out;
    });
    setF(null);
  };
  const drop = (r: ReportRow) => { setRows((rs) => rs.filter((x) => x !== r)); if (f?.orig === r) setF(null); };

  // ---------------------------------------------------------------- 달력
  const [y, m] = ym.split("-").map(Number);
  const first = makeDate(y, m, 1)!, cells: string[] = [];
  for (let d = addDays(first, -col(first)); d < first || d.slice(0, 7) === ym || col(d) !== 0; d = addDays(d, 1)) cells.push(d);
  const go = (k: number) => { const t = new Date(Date.UTC(y, m - 1 + k, 1)); setYm(t.toISOString().slice(0, 7)); };
  const inDrag = (d: string) => !!drag && drag.from !== drag.to && between(drag.from, drag.to).includes(d) && isWorkday(d);
  const list = sch.filter((r) => !isLegacy(r)).sort((a, b) => (daysOf(a)[0] ?? "9").localeCompare(daysOf(b)[0] ?? "9"));
  const back = (r: ReportRow) => (isPartialSchedule(kindOf(r)) ? "당일 근무" : returnDays(daysOf(r), isWorkday).map((d) => dayLabel(d)).join(", ") || "–");
  const same = f && !f.orig && f.dates.length ? list.filter((r) => daysOf(r).some((d) => f.dates.includes(d))) : [];

  const panel = f && (
    <section className={`sc-panel ${f.side}`} aria-label="휴가 입력">
      <div className="sc-ph"><b>{f.orig ? "휴가 고치기" : "휴가 입력"}</b><button type="button" className="rw-del" aria-label="닫기" title="닫기 (Esc)" onClick={() => setF(null)}>×</button></div>
      {same.length > 0 && <div className="sc-same"><span>이 날 휴가</span>{same.map((r, i) => <button key={i} type="button" title="누르면 고칩니다" onClick={() => edit(r)}>{r.name || "이름 없음"} {kindOf(r)}</button>)}</div>}
      <div className="sc-f"><span>날짜</span>
        <div className="sc-dates">{f.dates.map((d) => <span key={d}>{dayLabel(d)}<button type="button" aria-label={`${dayLabel(d)} 빼기`} onClick={() => put({ dates: f.dates.filter((x) => x !== d) })}>×</button></span>)}
          <small>{f.dates.length ? "달력에서 더 누르면 함께 들어갑니다" : "달력에서 날짜를 누르세요"}</small></div></div>
      <div className="sc-f"><span>인원</span><People names={f.names} all={staff} deptOf={deptOf} title={[dateText(f.dates, isWorkday), f.kind].filter(Boolean).join(" ")} onChange={(names) => put({ names })} /></div>
      <div className="sc-f"><span>구분</span>
        <div className="sc-kinds" role="radiogroup" aria-label="휴가 구분">{SCHEDULE_TYPES.map((t) => <button key={t} type="button" role="radio" aria-checked={f.kind === t} className={f.kind === t ? "on" : ""} onClick={() => put({ kind: t, ...(leaveUnit(t) !== unit ? { detail: "" } : {}) })}>{t}</button>)}</div></div>
      {partial && <div className="sc-f"><span>시간</span>
        <div className="sc-time"><Slot label="시작 시각" v={st} on={(x) => put({ detail: unit === 4 || unit === 2 ? (x ? `${x}~${addWorkHours(x, unit)}` : "") : x && et && et > x ? `${x}~${et}` : x ? `${x}~` : "" })} /> ~{" "}
          {unit === 4 || unit === 2 ? <span>{st ? addWorkHours(st, unit) : "--:--"}</span> : <Slot label="끝 시각" v={et} on={(x) => put({ detail: st && x ? `${st}~${x}` : st ? `${st}~` : "" })} opts={SLOTS.filter((t) => !st || t > st)} />}
          <small>{unit === 4 || unit === 2 ? `${unit}시간` : timeLabel(f.detail).replace(/^.*\(|\)$/g, "")}</small></div></div>}
      <label className="sc-f"><span>사유</span><input type="text" value={f.note} placeholder="예: 개인사유, 병원" onChange={(e) => put({ note: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); save(); } }} /></label>
      <div className="sc-f"><span>출근 예정</span><b>{partial ? "당일 근무" : returnDays(f.dates, isWorkday).map((d) => dayLabel(d)).join(", ") || "–"}</b></div>
      {clash.length > 0 && <p className="sc-warn">이미 적힌 휴가가 있습니다: {clash.join(", ")}</p>}
      <div className="sc-do">{f.orig && <button type="button" className="pw-btn" onClick={() => drop(f.orig!)}>삭제</button>}
        <button type="button" className="pw-btn pri" disabled={!ready} onClick={save}>{f.orig ? "고치기" : "넣기"}</button></div>
    </section>
  );

  return (
    <div className="sc">
      <div className="sc-bar"><button type="button" className="pw-btn sm" aria-label="지난달" disabled={ym <= day.slice(0, 7)} onClick={() => go(-1)}>‹</button><b>{y}년 {m}월</b><button type="button" className="pw-btn sm" aria-label="다음 달" onClick={() => go(1)}>›</button>
        <span>날짜를 누르거나 여러 날을 끌면 입력 칸이 나옵니다. 이름을 누르면 고칩니다.</span></div>
      <div className={`sc-wrap${f ? ` open ${f.side}` : ""}`}>
        {f?.side === "l" && panel}
        <div className="sc-cal" role="grid" aria-label={`${y}년 ${m}월 휴가 달력`} onPointerUp={endDrag} onPointerLeave={() => moveDrag(null)} onPointerCancel={() => moveDrag(null)}>
          {["일", "월", "화", "수", "목", "금", "토"].map((w, i) => <div key={w} className={`sc-w${i === 0 ? " sun" : i === 6 ? " sat" : ""}`}>{w}</div>)}
          {cells.map((d) => {
            const inM = d.slice(0, 7) === ym;
            if (!inM) return <div key={d} className="sc-d x" />;
            const on = sch.filter((r) => daysOf(r).includes(d)), past = d < day, sel = !!f?.dates.includes(d) || inDrag(d);
            return (
              <div key={d} className={`sc-d${past ? " past" : ""}${on.length ? " lv" : ""}${sel ? " sel" : ""}${d === day ? " now" : ""}${col(d) === 0 || holidays.has(d) ? " sun" : col(d) === 6 ? " sat" : ""}`}
                onPointerDown={(e) => { if (!(e.target as Element).closest(".sc-n")) down(e, d); }} onPointerEnter={() => dragRef.current && d >= day && moveDrag({ ...dragRef.current, to: d })}>
                <button type="button" className="sc-no" disabled={past} aria-pressed={sel} aria-label={`${dayLabel(d)} 휴가 ${on.length}명`} onClick={(e) => e.detail === 0 && pick(d)}>{+d.slice(8)}</button>
                {on.slice(0, 4).map((r, i) => <button key={i} type="button" className={`sc-n${f?.orig === r ? " ed" : ""}`} title={`${r.name} ${kindOf(r)}${r.detail ? ` ${r.detail}` : ""}${r.note ? ` · ${r.note}` : ""}`} onClick={() => edit(r, d)}>{r.name || "이름 없음"} <i>{kindOf(r)}</i></button>)}
                {on.length > 4 && <small>외 {on.length - 4}명</small>}
              </div>
            );
          })}
        </div>
        {f?.side === "r" && panel}
      </div>

      {list.length > 0 && <table className="rw-t sched"><thead><tr><th>이름</th><th>휴가</th><th>사유</th><th>출근 예정</th><th /></tr></thead>
        <tbody>{list.map((r, i) => (
          <tr key={i} className={`${f?.orig === r ? "ed" : ""}${!r.name || !r.types ? " warn" : ""}`}>
            <td><button type="button" className="sc-go" onClick={() => edit(r)}>{r.name || "이름 없음"}</button></td>
            <td><b>{kindOf(r)}</b> {daysOf(r).length ? dateText(daysOf(r), isWorkday) : "날짜 없음"}{isPartialSchedule(kindOf(r)) ? r.detail && ` ${timeLabel(r.detail) || r.detail}` : daysOf(r).length > 1 && <span className="rw-sub"> {daysOf(r).length}일</span>}</td>
            <td>{r.note}</td><td>{back(r)}</td>
            <td><button type="button" className="rw-del" aria-label={`${r.name} 휴가 지우기`} title="이 휴가 지우기" onClick={() => drop(r)}>×</button></td>
          </tr>))}</tbody></table>}
      {sch.filter(isLegacy).map((r, i) => (
        <div key={`old${i}`} className="sc-old"><b>{r.name}</b><input type="text" aria-label="예전 형식 휴가일정" defaultValue={r.note} onBlur={(e) => { const note = e.target.value; if (note !== r.note) setRows((rs) => rs.map((x) => (x === r ? { ...r, note } : x))); }} />
          <button type="button" className="rw-del" aria-label={`${r.name} 휴가 지우기`} onClick={() => drop(r)}>×</button></div>))}
    </div>
  );
}
