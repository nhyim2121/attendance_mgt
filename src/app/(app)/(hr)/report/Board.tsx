"use client";
/** 일일 현황 › 상황판 (2026-12-21 시안 E): 사내 근무 · 휴가 · 출장·외근·교육 · 연장근무 · 휴일근무 다섯 칸.
 *  사람을 끌어다 칸에 놓거나(또는 눌러 고른 뒤 ＋), 카드를 눌러 오른쪽 서랍에서 고친다.
 *  - 연장·휴일근무의 근무지는 1공장 · 2공장 · 출장지에서 고르고, 출장·외근·교육은 출장지를 적는다.
 *  - 출장지 주소는 과태료 확인용으로 이 화면에만 작게 보인다 (보고서·메일에는 나오지 않음, daily.ts noteAddr). */
import { type Dispatch, type DragEvent, type SetStateAction, useEffect, useRef, useState } from "react";
import { useSnack } from "@/components/ux/Kit";
import { addWorkHours, attCat, isDateStrList, leaveUnit, noteAddr, noteMemo, parsePlan, splitReportTypes, timeLabel, withAddr, withMemo, withPlan } from "@/lib/인사노무/daily";
import { defaultLeaveReason, reasonForKind } from "@/lib/인사노무/leaveReasons";
import { addDays, dayLabel } from "@/lib/time";
import { FACTORIES, FIELD_OPTS, type Group, type HGroup, isField, LEAVE_OPTS, OT_SLOTS, Period, Reason, Slot, SLOTS } from "./Rows";

type Book = [place: string, addr: string][];
interface Props {
  day: string; staff: string[]; deptOf: Record<string, string>; noRec: string[]; book: Book;
  groups: Group[]; hgroups: HGroup[]; setGroups: Dispatch<SetStateAction<Group[]>>; setHGroups: Dispatch<SetStateAction<HGroup[]>>;
  newGroup: (g?: Partial<Group>) => Group; newHGroup: (g?: Partial<HGroup>) => HGroup;
  isWorkday: (d: string) => boolean; hol: string[]; outs: Record<string, { out: string; type: string }>;
}
type Card = { h: false; g: Group } | { h: true; g: HGroup };
const WORK_OPTS = ["연장", "휴일"];
/** 칸 [이름, 색 이름, 새로 넣을 때 기본 구분] */
const COLS = [["휴가", "leave", "연차"], ["출장·외근·교육", "trip", "출장"], ["연장근무", "ot", "연장"], ["휴일근무", "hol", "휴일"]] as const;
const colOf = (c: Card) => (c.h ? (c.g.kind === "연장" ? "ot" : "hol") : isField(c.g.types) ? "trip" : "leave");
const colOfKind = (k: string) => (k === "연장" ? "ot" : k === "휴일" ? "hol" : FIELD_OPTS.includes(k) ? "trip" : "leave");
const TONES: Record<string, string> = { 외근: "out", 교육: "edu" };
const toneOf = (k: string) => TONES[k] ?? colOfKind(k);
const kindOf = (c: Card) => (c.h ? c.g.kind : splitReportTypes(c.g.types).join("·"));
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8)}`;
const away = (place: string) => !!place.trim() && !FACTORIES.includes(place.trim());

/** 앞뒤 빈칸은 저장할 때 다듬어지므로, 띄어쓰기를 치는 동안에는 친 글자를 그대로 보여 준다 */
function Txt({ value, onChange, label, ph, list, warn, clean }: { value: string; onChange: (v: string) => void; label: string; ph?: string; list?: string; warn?: boolean; clean?: (v: string) => string }) {
  const [own, setOwn] = useState(value);
  const flat = (s: string) => s.trim().replace(/\s+/g, " ");
  return <input type="text" aria-label={label} className={warn ? "need" : undefined} list={list} autoComplete="off" placeholder={ph} value={flat(own) === flat(value) ? own : value}
    onChange={(e) => { const v = clean ? clean(e.target.value) : e.target.value; setOwn(v); onChange(v); }} />;
}

/** 출장지·주소: 전에 간 곳을 고르면 주소도 따라 들어오고, 다른 곳으로 바꾸면 예전 곳의 주소는 지운다 */
function Site({ place, addr, book, onChange, label = "", edu }: { place: string; addr: string; book: Book; onChange: (place: string, addr: string) => void; label?: string; edu?: boolean }) {
  const known = (p: string) => book.find((b) => b[0] === p.trim())?.[1] ?? "";
  const move = (v: string) => onChange(v, v.trim() === place.trim() ? addr : known(v) || (addr && known(place) === addr ? "" : addr));
  return (
    <>
      <label className="bd-f"><span>{label}출장지</span><Txt label={`${label}출장지`} value={place} list="bd-book" ph={edu ? "예: 서산상공회의소" : "예: SK나래에너지(하남)"} clean={(v) => v.replace(/\//g, " ")} onChange={move} /></label>
      {!FACTORIES.includes(place.trim()) && <label className="bd-f"><span>주소 (과태료 확인용 · 보고서에는 안 나옴)</span><Txt label={`${label}주소`} value={addr} ph="예: 경기 하남시 …" warn={away(place) && !addr} onChange={(v) => onChange(place, v)} /></label>}
    </>
  );
}

export default function Board(p: Props) {
  const snack = useSnack();
  const [cur, setCur] = useState<number | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [over, setOver] = useState("");
  const drag = useRef<{ names?: string[]; card?: number } | null>(null);
  const cards: Card[] = [...p.groups.map((g) => ({ h: false as const, g })), ...p.hgroups.map((g) => ({ h: true as const, g }))];
  const find = (id: number | null) => cards.find((c) => c.g.id === id);
  const setG = (id: number, x: Partial<Group>) => p.setGroups((gs) => gs.map((g) => (g.id === id ? { ...g, ...x } : g)));
  const setH = (id: number, x: Partial<HGroup>) => p.setHGroups((gs) => gs.map((g) => (g.id === id ? { ...g, ...x } : g)));
  const drop = (id: number) => { p.setGroups((gs) => gs.filter((g) => g.id !== id)); p.setHGroups((gs) => gs.filter((g) => g.id !== id)); };
  const setNames = (c: Card, names: string[]) => (c.h ? setH(c.g.id, { names }) : setG(c.g.id, { names }));

  const make = (kind: string, x: { names: string[]; place?: string; work?: string; addr?: string }): Card => {
    const note = withAddr("", x.addr ?? "");
    if (WORK_OPTS.includes(kind)) return { h: true, g: p.newHGroup({ kind: kind as HGroup["kind"], types: kind === "연장" ? p.day : "", names: x.names, place: x.place ?? "", work: x.work ?? "", note }) };
    return { h: false, g: FIELD_OPTS.includes(kind) ? p.newGroup({ types: kind, names: x.names, title: x.place ?? "", detail: x.work ?? "", note })
      : p.newGroup({ types: kind, names: x.names, title: defaultLeaveReason(kind) }) };
  };
  const put = (c: Card) => (c.h ? p.setHGroups((gs) => [...gs, c.g]) : p.setGroups((gs) => [...gs, c.g]));
  const add = (kind: string, names: string[]) => { const c = make(kind, { names }); put(c); setCur(c.g.id); setPicked([]); };
  const erase = (c: Card) => {
    drop(c.g.id);
    setCur(null);
    if (c.g.names.length) snack({ text: `지웠습니다: ${kindOf(c)} ${c.g.names.join(", ")}`, undo: () => put(c) });
  };
  /** 구분 바꾸기. 휴가 ↔ 출장 ↔ 연장·휴일로 넘어가면 맞는 칸만 옮긴다 */
  const change = (c: Card, kind: string) => {
    if (kindOf(c) === kind) return;
    if (c.h && WORK_OPTS.includes(kind)) { setH(c.g.id, { kind: kind as HGroup["kind"], types: kind === "연장" ? p.day : "", until: "" }); return; }
    if (!c.h && !WORK_OPTS.includes(kind) && isField(c.g.types) === isField(kind)) {
      setG(c.g.id, { types: kind, ...(isField(kind) ? {} : { title: reasonForKind(c.g.types, kind, c.g.title), ...(leaveUnit(kind) !== leaveUnit(c.g.types) || attCat(kind) !== attCat(c.g.types) ? { detail: "" } : {}) }) });
      return;
    }
    const plan = c.h ? null : parsePlan(c.g.note), one = plan?.[p.day] ?? Object.values(plan ?? {})[0];
    const from = c.h ? { place: c.g.place, work: c.g.work, addr: noteAddr(c.g.note) }
      : isField(c.g.types) ? { place: one?.[0] ?? c.g.title, work: one?.[1] ?? c.g.detail, addr: one ? one[2] : noteAddr(c.g.note) } : {};
    const n = make(kind, { names: c.g.names, ...from });
    drop(c.g.id);
    put(n);
    setCur(n.g.id);
  };
  const close = () => { const c = find(cur); if (c && !c.g.names.length) drop(c.g.id); setCur(null); };
  const dropOn = (col: string, kind: string, id?: number) => {
    const d = drag.current;
    drag.current = null;
    setOver("");
    if (!d) return;
    if (d.names) {
      const c = id === undefined ? undefined : find(id);
      if (c) { setNames(c, [...new Set([...c.g.names, ...d.names])]); setPicked([]); }
      else if (kind) add(kind, d.names);
      return;
    }
    const c = find(d.card ?? null);
    if (!c || colOf(c) === col) return;
    if (!kind) erase(c);
    else { setCur(c.g.id); change(c, kind); }
  };
  const zone = (col: string, kind: string) => ({
    onDragOver: (e: DragEvent) => { if (drag.current) { e.preventDefault(); setOver(col); } },
    onDragLeave: (e: DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(""); },
    onDrop: (e: DragEvent) => { e.preventDefault(); dropOn(col, kind); },
  });
  const end = () => { drag.current = null; setOver(""); };

  const out = new Set(p.groups.flatMap((g) => g.names));
  const free = p.staff.filter((n) => !out.has(n));
  const depts = [...new Set(free.map((n) => p.deptOf[n] || "부서 없음"))];
  const nr = new Set(p.noRec);
  const c = find(cur);
  return (
    <div className="bd">
      <div className="bd-g">
        <section className={`bd-c in${over === "in" ? " over" : ""}`} {...zone("in", "")} aria-label="사내 근무">
          <header><b>사내 근무</b><strong>{free.length}</strong></header>
          {depts.map((d) => <div key={d}><small>{d}</small>{free.filter((n) => (p.deptOf[n] || "부서 없음") === d).map((n) => (
            <button key={n} type="button" draggable className={`bd-p${picked.includes(n) ? " on" : ""}${nr.has(n) ? " nr" : ""}`} aria-pressed={picked.includes(n)} title={nr.has(n) ? "출퇴근 기록 없음" : undefined}
              onDragStart={(e) => { drag.current = { names: picked.includes(n) ? picked : [n] }; e.dataTransfer.setData("text/plain", n); }} onDragEnd={end}
              onClick={() => setPicked((v) => (v.includes(n) ? v.filter((x) => x !== n) : [...v, n]))}>{n}</button>))}</div>)}
          {free.some((n) => nr.has(n)) && <p className="bd-h"><i />출퇴근 기록 없음</p>}
        </section>
        {COLS.map(([title, col, kind]) => {
          const mine = cards.filter((x) => colOf(x) === col);
          return (
            <section key={col} className={`bd-c t-${col}${over === col ? " over" : ""}`} {...zone(col, kind)} aria-label={title}>
              <header><b>{title}</b><strong>{new Set(mine.flatMap((x) => x.g.names)).size}</strong>
                <button type="button" className="bd-add" aria-label={picked.length ? `고른 ${picked.length}명을 ${title}에 넣기` : `${title} 추가`} onClick={() => add(kind, picked)}>＋{picked.length ? ` ${picked.length}명` : ""}</button></header>
              {mine.map((x) => (
                <button key={x.g.id} type="button" draggable className="bd-k" onClick={() => setCur(x.g.id)}
                  onDragStart={(e) => { drag.current = { card: x.g.id }; e.dataTransfer.setData("text/plain", x.g.names.join(", ")); }} onDragEnd={end}
                  onDrop={(e) => { if (drag.current?.names) { e.preventDefault(); e.stopPropagation(); dropOn(col, kind, x.g.id); } }}><Face c={x} day={p.day} /></button>
              ))}
              {!mine.length && <p className="bd-n">없음</p>}
            </section>
          );
        })}
      </div>
      <p className="bd-h">사람을 끌어다 칸에 놓거나, 눌러서 고른 뒤 ＋를 누르세요. 카드 위에 놓으면 그 일에 함께 들어갑니다. 카드를 누르면 고치고, ‘사내 근무’로 끌어오면 지워집니다.</p>
      <datalist id="bd-book">{p.book.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</datalist>
      {c && <Drawer key={c.g.id} c={c} p={p} change={(k) => change(c, k)} setG={(x) => setG(c.g.id, x)} setH={(x) => setH(c.g.id, x)} setNames={(n) => setNames(c, n)} close={close} erase={() => erase(c)} />}
    </div>
  );
}

/** 카드 겉모습: 구분·때 / 이름 / 장소(주소는 작게) / 업무·사유 */
function Face({ c, day }: { c: Card; day: string }) {
  const f = !c.h && isField(c.g.types) ? c.g : null, plan = f ? parsePlan(f.note) : null, today = plan?.[day];
  const place = c.h ? c.g.place : f ? today?.[0] ?? f.title : "";
  const addr = c.h ? noteAddr(c.g.note) : f ? (plan ? today?.[2] ?? "" : noteAddr(f.note)) : "";
  const work = c.h ? c.g.work : f ? today?.[1] ?? f.detail : c.g.title;
  let when = "";
  if (c.h) when = isDateStrList(c.g.types).map((d) => dayLabel(d)).join(", ") + (c.g.kind === "연장" && c.g.until ? ` ~${c.g.until}` : "");
  else {
    const span = c.g.from && c.g.to > c.g.from ? `${md(c.g.from)}~${md(c.g.to)}` : "", whole = leaveUnit(c.g.types) === "day";
    when = [span, f || whole ? "" : timeLabel(c.g.detail) || c.g.detail].filter(Boolean).join(" · ") || (f ? "당일" : whole ? "종일" : "");
  }
  const memo = f ? noteMemo(f.note) : "";
  return (
    <>
      <span className="bd-top"><i className={`t-${toneOf(kindOf(c))}`}>{kindOf(c) || "구분 없음"}</i>{when || (c.h ? <em>날짜를 고르세요</em> : "")}</span>
      <b>{c.g.names.join(", ") || <em>사람을 고르세요</em>}</b>
      {(c.h || f) && <span className="bd-pl">{place || <em>{c.h ? "근무지 없음" : "출장지 없음"}</em>}{away(place) && <small className={addr ? "" : "no"}>{addr ? `(${addr})` : "주소 없음"}</small>}</span>}
      {work && <span className="bd-w">{work}</span>}
      {memo && <span className="bd-m">{memo}</span>}
    </>
  );
}

function Drawer({ c, p, change, setG, setH, setNames, close, erase }: { c: Card; p: Props; change: (k: string) => void; setG: (x: Partial<Group>) => void; setH: (x: Partial<HGroup>) => void; setNames: (n: string[]) => void; close: () => void; erase: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const shut = useRef(close);
  useEffect(() => { shut.current = close; });
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") shut.current(); };
    window.addEventListener("keydown", h);
    return () => { window.removeEventListener("keydown", h); was?.focus?.(); };
  }, []);
  const kind = kindOf(c), names = c.g.names, t = q.trim();
  const all = [...new Set([...p.staff, ...names])].filter((n) => !t || n.includes(t) || (p.deptOf[n] ?? "").includes(t));
  const depts = [...new Set(all.map((n) => p.deptOf[n] || "부서 없음"))];
  const toggle = (n: string) => setNames(names.includes(n) ? names.filter((x) => x !== n) : [...names, n]);
  return (
    <div className="bd-bg" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="bd-dr" role="dialog" aria-modal="true" aria-label={`${kind} 고치기`} tabIndex={-1} ref={box}>
        <div className="bd-dh"><b>{kind || "근태"}{c.h ? "근무" : ""}</b><button type="button" className="pw-btn" onClick={close}>닫기</button></div>
        <div className="bd-f"><span>구분</span><div className="bd-ks">{[...LEAVE_OPTS, ...FIELD_OPTS, ...WORK_OPTS].map((k) => <button key={k} type="button" className={`t-${toneOf(k)}${kind === k ? " on" : ""}`} aria-pressed={kind === k} onClick={() => change(k)}>{k}</button>)}</div></div>
        {c.h ? <WorkForm g={c.g} p={p} set={setH} /> : isField(c.g.types) ? <FieldForm g={c.g} p={p} set={setG} /> : <LeaveForm key={c.g.types} g={c.g} day={p.day} set={setG} />}
        <div className="bd-f"><span>인원 <b>{names.length}명</b>{names.length ? ` · ${names.join(", ")}` : ""}</span>
          <input type="search" aria-label="이름·부서 찾기" placeholder="이름·부서 찾기" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="bd-pp">{depts.map((d) => <div key={d}><small>{d}</small>{all.filter((n) => (p.deptOf[n] || "부서 없음") === d).map((n) => <button key={n} type="button" className={`bd-p${names.includes(n) ? " on" : ""}`} aria-pressed={names.includes(n)} onClick={() => toggle(n)}>{n}</button>)}</div>)}</div></div>
        <div className="bd-ft"><button type="button" className="pw-btn del" onClick={erase}>지우기</button><span>적는 대로 자동 저장됩니다</span><button type="button" className="pw-btn pri" onClick={close}>다 적음</button></div>
      </div>
    </div>
  );
}

function LeaveForm({ g, day, set }: { g: Group; day: string; set: (x: Partial<Group>) => void }) {
  const unit = leaveUnit(g.types), special = attCat(g.types) === "special", fix = unit === 4 || unit === 2;
  const m = /^(\d{1,2}:\d{2})?\s*~\s*(\d{1,2}:\d{2})?$/.exec(g.detail.trim());
  const st = m?.[1] ? m[1].padStart(5, "0") : "", et = m?.[2] ? m[2].padStart(5, "0") : "";
  return (
    <>
      <div className="bd-f"><span>기간</span><Period g={g} day={day} setG={set} /></div>
      {!special && unit !== "day" && <div className="bd-f"><span>시간</span><div className="bd-t">
        <Slot label="시작 시각" v={st} on={(x) => set({ detail: fix ? (x ? `${x}~${addWorkHours(x, unit)}` : "") : x && et && et > x ? `${x}~${et}` : x ? `${x}~` : "" })} /> ~
        {fix ? <b>{st ? addWorkHours(st, unit) : "--:--"}</b> : <Slot label="끝 시각" v={et} on={(x) => set({ detail: st && x ? `${st}~${x}` : "" })} opts={SLOTS.filter((x) => !st || x > st)} />}
        <small>{fix ? `${unit}시간` : timeLabel(g.detail).replace(/^.*\(|\)$/g, "")}</small></div></div>}
      <div className="bd-f"><span>사유</span><Reason g={g} set={set} /></div>
      {special && <label className="bd-f"><span>비고</span><Txt label="비고" value={g.detail} ph="예: 증빙 제출 예정" onChange={(v) => set({ detail: v })} /></label>}
    </>
  );
}

function FieldForm({ g, p, set }: { g: Group; p: Props; set: (x: Partial<Group>) => void }) {
  const edu = attCat(g.types) === "edu", from = g.from || p.day, to = g.to || from, days: string[] = [];
  for (let d = from; d <= to && days.length < 31; d = addDays(d, 1)) if (p.isWorkday(d) || d === p.day) days.push(d);
  const plan = parsePlan(g.note), planOn = days.length > 1 && !!plan;
  const work = edu ? "예: 산업안전 보건교육" : "예: 고압전동기 설치";
  return (
    <>
      <div className="bd-f"><span>기간</span><Period g={g} day={p.day} setG={set} />
        {days.length > 1 && <label className="bd-ck"><input type="checkbox" checked={planOn} onChange={(e) => {
          if (e.target.checked) {
            const a = noteAddr(g.note);
            set({ note: withPlan(withAddr(g.note, ""), Object.fromEntries(days.map((d) => [d, [g.title, g.detail, a]]))) });
          } else {
            const x = plan?.[p.day] ?? Object.values(plan ?? {})[0] ?? [g.title, g.detail];
            set({ note: withAddr(withPlan(g.note, null), x[2] ?? ""), title: x[0], detail: x[1] });
          }
        }} />날짜마다 출장지가 다름</label>}</div>
      {planOn ? days.map((d) => {
        const v = plan?.[d] ?? ["", "", ""];
        const put = (x: [string, string, string?]) => set({ note: withPlan(g.note, { ...plan, [d]: x }) });
        return (
          <fieldset key={d} className="bd-day"><legend>{dayLabel(d)}{d === p.day ? " · 보고일" : ""}</legend>
            <Site place={v[0]} addr={v[2] ?? ""} book={p.book} edu={edu} label={`${md(d)} `} onChange={(a, b) => put([a, v[1], b])} />
            <label className="bd-f"><span>업무</span><Txt label={`${md(d)} 업무`} value={v[1]} ph={work} onChange={(x) => put([v[0], x, v[2]])} /></label></fieldset>
        );
      }) : <>
        <Site place={g.title} addr={noteAddr(g.note)} book={p.book} edu={edu} onChange={(a, b) => set({ title: a, note: withAddr(g.note, b) })} />
        <label className="bd-f"><span>업무</span><Txt label="업무" value={g.detail} ph={work} onChange={(v) => set({ detail: v })} /></label></>}
      <label className="bd-f"><span>비고 (보고서에 주황 작은 글씨)</span><Txt label="비고" value={noteMemo(g.note)} ph="대표님 확인사항" onChange={(v) => set({ note: withMemo(g.note, v) })} /></label>
    </>
  );
}

function WorkForm({ g, p, set }: { g: HGroup; p: Props; set: (x: Partial<HGroup>) => void }) {
  const [trip, setTrip] = useState(away(g.place));
  const ot = g.kind === "연장", ds = isDateStrList(g.types), out = trip || away(g.place);
  const opts = [...new Set([...(ot ? [p.day] : p.hol), ...ds])].sort();
  const flip = (d: string) => set({ types: (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d]).sort().join(",") });
  const hasOuts = ot && ds.includes(p.day) && Object.keys(p.outs).length > 0;
  return (
    <>
      <div className="bd-f"><span>근무지</span><div className="bd-sg">
        {FACTORIES.map((f) => { const on = !out && g.place.trim() === f; return <button key={f} type="button" className={on ? "on" : ""} aria-pressed={on} onClick={() => { setTrip(false); set({ place: f, note: "" }); }}>{f}</button>; })}
        <button type="button" className={out ? "on" : ""} aria-pressed={out} onClick={() => { if (!out) { setTrip(true); set({ place: "", note: "" }); } }}>출장지</button></div></div>
      {out && <Site place={g.place} addr={noteAddr(g.note)} book={p.book} onChange={(a, b) => set({ place: a, note: withAddr("", b) })} />}
      <label className="bd-f"><span>업무</span><Txt label="업무" value={g.work} ph="예: 모터 조립" onChange={(v) => set({ work: v })} /></label>
      <div className="bd-f"><span>근무한 날{ot ? "" : " (토요일은 보고서에 연장으로 나옵니다)"}</span><div className="bd-ds">
        {opts.map((d) => <label key={d} className="bd-ck"><input type="checkbox" checked={ds.includes(d)} onChange={() => flip(d)} />{dayLabel(d)}</label>)}
        <input type="date" aria-label="다른 날짜 추가" title="다른 날짜 추가" value="" onChange={(e) => { const v = e.target.value; if (v && !ds.includes(v)) flip(v); }} /></div></div>
      {ot && <label className="bd-f"><span>연장 신청 시각</span><select aria-label="연장 신청 시각" value={g.until} onChange={(e) => set({ until: e.target.value })}><option value="">고르기</option>{(g.until && !OT_SLOTS.includes(g.until) ? [g.until, ...OT_SLOTS] : OT_SLOTS).map((x) => <option key={x}>{x}</option>)}</select></label>}
      {ot && g.names.length > 0 && <p className="bd-o">{!hasOuts ? `${dayLabel(p.day)} 퇴근 기록이 아직 없습니다.` : <>퇴근 기록 {g.names.map((n) => { const o = p.outs[n]; return <span key={n}><b>{n}</b> {o ? o.out : <em>없음</em>}{o && g.until && o.out < g.until && <em> 신청보다 일찍</em>}</span>; })}</>}</p>}
    </>
  );
}
