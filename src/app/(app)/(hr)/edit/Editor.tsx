"use client";
/** 근무 확인부 (2026-12, 직원별 근태): 급여에 반영할 조출·연장·휴일근무를 확인하는 장부 화면.
 *  - 왼쪽 달력(주 합계) · 오른쪽 고른 날의 근거와 [인정]/[인정 안 함] · 급여 반영 집계 · 아래 근무 내역(휴일·연장만 / 한 달 전체).
 *  - 인정하지 않은 시간은 집계·인쇄에 들어가지 않는다. [담당 확인 완료]를 하면 그 달이 잠긴다.
 *  - 시각·근무형태·근무지·업무내용·같이 근무한 직원은 [고치기] 드로어에서 적는다 (입력을 멈추면 1.5초 뒤 자동 저장). */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Tip, useSnack } from "@/components/ux/Kit";
import { PROOF_CHECK_NAME } from "@/lib/인사노무/proof";
import { canStd, type Close, CLOSE_STEPS, type EditRow, FACTORIES, hideDailyItem, hm, isTripRow, noOutOf, num, parseStd, stdLabel, type PayItem, type PayState, shortKind, sumKind, toLedger, weekHours, weeksOf, WORK_KINDS } from "@/lib/인사노무/payView";
import { dayCls, MonthTable, Signs, Stamp, Totals } from "./Ledger";
import { revertEdits, saveEdits, setClose, setPayState } from "./actions";
import { Kinds } from "./kinds";
import { PeopleBox } from "../report/Rows";

const FIELDS = ["clock_in", "in_type", "clock_out", "out_type", "place", "note", "work"] as const;
type Field = (typeof FIELDS)[number];
const TIME_RE = /^$|^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
/** 인원 칸의 낱말 */
const words = (s: string) => s.split(/[\s,·/]+/).map((x) => x.trim()).filter(Boolean);
const isTime = (k: Field) => k === "clock_in" || k === "clock_out";
/** 같은 값인지 (시각은 08:30 = 08:30:00) */
const norm = (k: Field, v: string) => { const t = String(v).trim(); return isTime(k) && /^\d{1,2}:\d{2}$/.test(t) ? `${t}:00`.padStart(8, "0") : isTime(k) ? t.padStart(t ? 8 : 0, "0") : t; };
const typeCls = (v: string) => (v.startsWith("연장") ? " ty-ot" : v.startsWith("휴일") || v.startsWith("특근") ? " ty-hol" : v.startsWith("조출") ? " ty-early" : "");
type Item = { day: string; kind: string };
const WD = ["일", "월", "화", "수", "목", "금", "토"];
const FILTERS: [string, string][] = [["ot", "휴일·연장"], ["W", "대기"], ["Y", "인정"], ["N", "미인정"], ["all", "한 달 전체"]];
const trip = isTripRow;
const leaveOf = (r: EditRow) => r.kinds.filter((k) => k !== "출장" && !WORK_KINDS.some(([x]) => x === k));

export default function Editor({ employee, dept = "", month, rows, close, today, facts = "", staff = [], deptOf = {}, cats, prevHref, nextHref, picker, tools }: {
  employee: string; dept?: string; month: string; rows: EditRow[]; close: Close; today: string; facts?: string; staff?: string[]; deptOf?: Record<string, string>; cats?: [string, number][]; prevHref?: string; nextHref?: string;
  picker?: ReactNode; // 월·직원 고르기
  tools?: ReactNode; // 저장·인쇄: 엑셀·인쇄·여러 명·직원 추가
}) {
  const router = useRouter();
  const snack = useSnack();
  // draft = 화면 값, base = 마지막으로 저장된 값. 한 덩어리로 두어 서버 값이 새로 오면 함께 맞춘다
  const [st, setSt] = useState({ draft: rows, base: rows });
  const { draft, base } = st;
  const [autoAt, setAutoAt] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const [filter, setFilter] = useState("ot");
  const locked = !!close.own;
  const firstSel = () => { const w = rows.findIndex((r) => r.pay.items.some((x) => x.state === "W")); if (w >= 0) return w; const i = rows.findIndex((r) => r.pay.items.length); return i >= 0 ? i : Math.max(0, rows.findIndex((r) => r.day === today)); };
  const [sel, setSel] = useState(firstSel);
  const [open, setOpen] = useState(-1); // 드로어로 연 날
  const [pick, setPick] = useState<string[]>([]); // 한꺼번에 인정할 근무 (날짜|종류)
  const [unlock, setUnlock] = useState(false);
  const [undoOpen, setUndoOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [mateOf, setMateOf] = useState(-1); // 같이 근무한 직원을 고르는 날

  // 서버 값이 새로 오면(저장·인정 뒤) 손대지 않은 칸만 바꾼다. 입력 중인 칸은 그대로
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSt((s) => {
      const b: EditRow[] = [], d: EditRow[] = [];
      rows.forEach((r, i) => {
        const db = s.base[i], dd = s.draft[i];
        const nb = { ...r }, nd = { ...r };
        for (const k of FIELDS) {
          if (norm(k, dd[k]) === norm(k, r[k])) { nb[k] = dd[k]; nd[k] = dd[k]; }
          else if (norm(k, dd[k]) !== norm(k, db[k])) nd[k] = dd[k];
        }
        b.push(nb); d.push(nd);
      });
      return { draft: d, base: b };
    });
  }, [rows]);

  const set = (i: number, k: Field, v: string) => setSt((s) => ({ ...s, draft: s.draft.map((r, j) => (j === i ? { ...r, [k]: v.replace(/\n/g, " ") } : r)) }));
  const changed = (i: number, k: Field) => norm(k, draft[i][k]) !== norm(k, base[i][k]);
  const changes = draft.map((r, i) => {
    const ch: Record<string, string> = {};
    for (const k of FIELDS) if (changed(i, k)) ch[k] = String(r[k]).trim();
    if (!Object.keys(ch).length) return null;
    // 인원을 바꿨으면 같이 일한 사람에게도 같은 근무지·인원을 넣는다
    const m = "note" in ch ? words(r.note).filter((n) => staff.includes(n) && n !== employee) : [];
    return { employee, day: r.day, ...ch, ...(m.length ? { mates: m, place: r.place.trim(), work: r.work.trim(), work_ot: r.work_ot.trim() } : {}) };
  }).filter((x) => x !== null);
  const bad = draft.flatMap((r) => (["clock_in", "clock_out"] as const).filter((k) => !TIME_RE.test(r[k].trim())).map((k) => `${+r.day.slice(8)}일 ${r[k]}`));

  const failed = useRef<EditRow[] | null>(null); // 저장에 실패한 내용은 고치기 전까지 자동으로 다시 보내지 않는다
  const save = () => start(async () => {
    const snap = draft;
    const sent = new Map(changes.map((c) => [c.day, c as Record<string, unknown>]));
    const r = await saveEdits(changes as Parameters<typeof saveEdits>[0]);
    if (!r.ok) { failed.current = snap; setErr(r.error ?? "저장하지 못했습니다."); return; }
    setErr("");
    // 보낸 칸만 저장된 값으로 본다 (그 사이 더 친 글자·새로 온 자동 값은 그대로)
    setSt((s) => ({ ...s, base: s.base.map((b, i) => {
      const c = sent.get(b.day);
      if (!c) return b;
      const n = { ...b };
      for (const k of FIELDS) if (k in c) n[k] = snap[i][k];
      return n;
    }) }));
    setAutoAt(new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }));
    if (r.ok.includes("같이 근무한")) snack({ text: r.ok });
  });
  // 자동 저장: 입력을 멈추고 1.5초 뒤 바뀐 날만
  useEffect(() => {
    if (locked || !changes.length || bad.length || pending || failed.current === draft) return;
    const t = setTimeout(save, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, pending]);

  // ------------------------------------------------------------ 확인 도장
  const apply = (items: Item[], state: PayState, text: string, back?: PayState) => start(async () => {
    const r = await setPayState(employee, items, state);
    if (r.error) { snack({ text: r.error }); return; }
    setPick([]);
    snack({ text, undo: back ? () => apply(items, back, "되돌렸어요") : undefined });
    router.refresh();
  });
  const label = (day: string) => `${+day.slice(5, 7)}/${+day.slice(8)}`;
  const all = rows.flatMap((r, i) => r.pay.items.map((x) => ({ i, day: r.day, x })));
  const waiting = all.filter((a) => a.x.state === "W");
  const idOf = (a: { day: string; x: PayItem }) => `${a.day}|${a.x.kind}`;
  const picked = waiting.filter((a) => pick.includes(idOf(a)));
  const word = (st: PayState) => (st === "Y" ? "인정했어요" : st === "N" ? "인정하지 않기로 했어요" : "확인 대기로 되돌렸어요");
  const mark = (day: string, x: PayItem, state: PayState) => {
    apply([{ day, kind: x.kind }], state, `${label(day)} ${shortKind(x.kind)} ${word(state)}`, x.state);
    // 처리했으면 다음 대기 건으로
    if (state !== "W" && x.state === "W") {
      const rest = waiting.filter((a) => !(a.day === day && a.x.kind === x.kind));
      const nx = rest.find((a) => a.day >= day) ?? rest[0];
      if (nx) setSel(nx.i);
    }
  };
  const toggle = (day: string, x: PayItem) => mark(day, x, x.state === "Y" ? (x.how === "free" ? "N" : "W") : x.state === "W" ? "Y" : x.how === "free" ? "Y" : "W");
  const stampOf = (day: string, x: PayItem, big = false) => <Stamp x={x} big={big} disabled={pending || locked} onClick={() => toggle(day, x)} />;
  const closeStep = (k: keyof Close, on: boolean) => start(async () => {
    const r = await setClose(employee, month, k, on);
    snack({ text: r.error ?? r.ok ?? "" });
    if (!r.error) { setUnlock(false); router.refresh(); }
  });

  // ------------------------------------------------------------ 인원
  const setMates = (i: number, next: string[]) => {
    const rest = words(draft[i].note).filter((x) => !staff.includes(x)); // 이름이 아닌 글은 그대로
    set(i, "note", [...staff.filter((s) => next.includes(s)), ...rest].join(" "));
  };

  // ------------------------------------------------------------ 요약
  const outMiss = draft.filter((r) => noOutOf(r, today));
  const cur: EditRow = { ...draft[sel], pay: rows[sel]?.pay ?? { reg: 0, night: 0, items: [] }, kinds: rows[sel]?.kinds ?? [] };
  const shown = all.filter((a) => filter === "ot" || a.x.state === filter);
  const count: Record<string, number> = { ot: all.length, W: waiting.length, Y: all.filter((a) => a.x.state === "Y").length, N: all.filter((a) => a.x.state === "N").length };
  const led = (r: EditRow, i: number) => toLedger({ ...r, pay: rows[i].pay }, words(r.note), today);
  const daysText = (l: string[]) => [...new Set(l)].slice(0, 6).map((d) => `${+d.slice(8)}일`).join(", ") + (new Set(l).size > 6 ? " …" : "");
  const types = useMemo(() => [...new Set(rows.flatMap((r) => [r.in_type, r.out_type, r.inAuto, r.outAuto]).filter(Boolean))].sort(), [rows]);
  const editedRows = rows.filter((r) => r.edited);

  // Enter = 아래 날 같은 칸으로
  const onKey = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    const k = (e.target as HTMLElement).dataset.k;
    const all = [...document.querySelectorAll<HTMLElement>(`.eg [data-k="${k}"]`)];
    all[all.indexOf(e.target as HTMLElement) + (e.shiftKey ? -1 : 1)]?.focus();
  };
  const cell = (i: number, k: Field, ph = "", area = false) => {
    const r = draft[i];
    const cls = `${isTime(k) && !TIME_RE.test(r[k].trim()) ? "bad" : ""}${k === "in_type" || k === "out_type" ? ` ty${typeCls(r[k])}` : ""}${r.fromRep?.includes(k) && !changed(i, k) ? " from-rep" : ""}`;
    const common = { value: r[k], "data-k": k, className: cls, placeholder: ph, onKeyDown: onKey, "aria-label": `${label(r.day)} ${NAME[k]}`,
      title: r.fromRep?.includes(k) && !changed(i, k) ? "일일 근태 보고서에서 가져온 값 (고쳐 쓰면 근태 기입 값으로 저장)" : undefined };
    return area ? <textarea rows={1} {...common} onChange={(e) => set(i, k, e.target.value)} />
      : <input type="text" list={k === "in_type" || k === "out_type" ? "eg-types" : undefined} {...common} onChange={(e) => set(i, k, e.target.value)} />;
  };
  const go = (d: number) => setOpen((o) => { const j = o + d; if (j < 0 || j >= draft.length) return o; setSel(j); return j; });
  /** 근무지 고르기: 1공장·2공장·출장 (출장은 일일 근태현황의 근무지가 자동으로 들어간다) */
  const placeSelect = (i: number) => {
    const r = draft[i], v = r.place.trim();
    const custom = v && !FACTORIES.includes(v);
    const onTrip = trip(r) && !!custom;
    return (
      <span className="pw-pl">
        <select aria-label={`${label(r.day)} 근무지`} disabled={locked} value={FACTORIES.includes(v) ? v : onTrip ? "출장" : v}
          onChange={(e) => set(i, "place", e.target.value === "출장" ? r.tripPlace || "출장" : e.target.value)}>
          <option value="">고르기</option>{FACTORIES.map((x) => <option key={x}>{x}</option>)}<option>출장</option>{custom && !onTrip && <option>{v}</option>}
        </select>
        {onTrip && v !== "출장" && <b className={r.fromRep?.includes("place") && !changed(i, "place") ? "from-rep" : ""}>{v}</b>}
      </span>
    );
  };
  /** 한 달 전체의 작은 시각: 8시간이 안 되는 날과 휴일은 직접 적는다 */
  const stdCell = (day: string, side: "in" | "out", shown: string) => {
    const i = rows.findIndex((r) => r.day === day), k = side === "in" ? "in_type" : "out_type";
    if (locked || !canStd({ ...draft[i], pay: rows[i].pay, kinds: rows[i].kinds }, side)) return null;
    return <StdInput key={shown} value={shown} label={`${label(day)} ${side === "in" ? "출근" : "퇴근"} 작은 시각`} onSave={(t) => set(i, k, stdLabel(t, rows[i].holiday))} />;
  };
  const choose = (day: string) => { const i = rows.findIndex((r) => r.day === day); if (i >= 0) setSel(i); };

  return (
    <div className="eg pw">
      <datalist id="eg-types">{types.map((t) => <option key={t} value={t} />)}</datalist>

      <div className="pw-head">
        <div className="pw-who"><span>{+month.slice(0, 4)}년 {+month.slice(5)}월 1일 ~ {rows.length}일</span><h2>{employee} 근무 확인부</h2>
          <small>{dept} · {facts}{all.length ? ` · 확인할 근무 ${all.length}건 중 ${all.length - waiting.length}건 처리` : ""}</small></div>
        <div className="pw-nav">
          {prevHref ? <Link className="pw-btn" href={prevHref} scroll={false}>‹ 앞 사람</Link> : <span className="pw-btn off">‹ 앞 사람</span>}
          {picker}
          {nextHref ? <Link className="pw-btn" href={nextHref} scroll={false}>다음 사람 ›</Link> : <span className="pw-btn off">다음 사람 ›</span>}
          <button type="button" className="pw-btn" aria-expanded={menu} onClick={() => setMenu(!menu)}>저장·인쇄</button>
        </div>
        <Signs close={close} cell={(k) => {
          if (close[k]) return k === "own" ? null : <button type="button" className="pw-link undo" disabled={pending} aria-label={`${CLOSE_STEPS.find(([x]) => x === k)![1]} 취소`} onClick={() => closeStep(k, false)}>취소</button>;
          if (k === "own") return waiting.length ? <small>대기 {waiting.length}건<br />처리 후</small> : <button type="button" className="pw-link" disabled={pending || changes.length > 0} onClick={() => closeStep("own", true)}>확인</button>;
          return close.own ? <button type="button" className="pw-link" disabled={pending} onClick={() => closeStep(k, true)}>확인</button> : null;
        }} />
      </div>
      {menu && (
        <div className="pw-tools ux-rise">
          {tools}
          <button type="button" className="pw-btn" disabled={locked || !editedRows.length} onClick={() => setUndoOpen(true)}>수정 되돌리기{editedRows.length ? ` (${editedRows.length}일)` : ""}</button>
        </div>
      )}
      {err && <div className="msg err">{err}</div>}

      <div className="pw-note">
        {locked ? <><b>담당 확인이 끝난 달입니다</b><span>기록을 고치려면 확인을 풀어야 합니다.</span></>
          : waiting.length || outMiss.length ? <><b>마감 전에 볼 것</b>
            {waiting.length > 0 && <span>확인 대기 <b>{waiting.length}건</b> <small>{daysText(waiting.map((a) => a.day))}</small></span>}
            {outMiss.length > 0 && <span>퇴근 기록 없음 <b>{outMiss.length}일</b> <small>{daysText(outMiss.map((r) => r.day))}</small></span>}</>
            : <><b>모두 확인했습니다</b><span>담당 확인을 하면 이 달 기록이 잠깁니다.</span></>}
        <span className="pw-state" role="status">
          {pending ? "저장 중…" : bad.length ? <em>시각 형식 확인 (HH:MM): {bad.join(", ")}</em> : locked ? "" : changes.length ? "곧 자동 저장됩니다…" : autoAt ? `자동 저장됨 ${autoAt}` : ""}</span>
        {!locked && changes.length > 0 && <><button type="button" className="pw-btn" disabled={pending} onClick={() => setSt((s) => ({ ...s, draft: s.base }))}>편집 취소</button>
          <button type="button" className="pw-btn" disabled={pending || bad.length > 0} onClick={save}>저장 {changes.length}일</button></>}
        {locked ? <button type="button" className="pw-btn" disabled={pending} onClick={() => setUnlock(true)}>확인 풀기</button>
          : <button type="button" className="pw-btn pri" disabled={pending || waiting.length > 0 || changes.length > 0} title={waiting.length ? "확인 대기를 모두 처리하면 누를 수 있습니다" : undefined} onClick={() => closeStep("own", true)}>담당 확인 완료</button>}
      </div>

      <div className="pw-top">
        <table className="pw-cal">
          <thead><tr>{WD.map((w, i) => <th key={w} className={i === 0 ? "sun" : i === 6 ? "sat" : ""}>{w}</th>)}<th>주 합계</th></tr></thead>
          <tbody>{weeksOf(rows).map((w, n) => {
            const lead = n === 0 && w.length ? WD.indexOf(w[0].wd) : 0;
            const tail = 7 - lead - w.length;
            return (
              <tr key={n}>
                {lead > 0 && Array.from({ length: lead }, (_, i) => <td key={`a${i}`} className="x" />)}
                {w.map((r0) => {
                  const i = rows.indexOf(r0), r = draft[i], lv = leaveOf(r0), miss = outMiss.includes(r);
                  const items = r0.pay.items.filter((x) => x.state !== "N" && !hideDailyItem(r0, x.kind)); // 일당제는 하루 근무 인정 표시 숨김
                  return (
                    <td key={r0.day} className={`${dayCls(r0)}${trip(r0) ? " trip" : ""}${!r.clock_in && !r.clock_out && !lv.length ? " idle" : ""}${sel === i ? " sel" : ""}${r0.day === today ? " today" : ""}`}>
                      <button type="button" className="pw-hit" aria-pressed={sel === i} aria-label={`${+r0.day.slice(8)}일 ${r0.wd}요일 보기`} onClick={() => setSel(i)} onDoubleClick={() => setOpen(i)}><b>{+r0.day.slice(8)}</b></button>
                      <span className="t">{hm(r.clock_in)}{r.clock_in || r.clock_out ? "–" : ""}{miss ? <em>없음</em> : hm(r.clock_out)}</span>
                      {lv.length > 0 && <span className="lv">{lv.join(", ")}</span>}
                      {trip(r0) && r.place.trim() && <span className="pl">{r.place}</span>}
                      {items.map((x) => (
                        <span key={x.kind} className="it">{x.state === "Y" ? <b className={`k-${shortKind(x.kind)}`}>{shortKind(x.kind)} {num(x.hours) || "–"}</b> : <span className="wait">{shortKind(x.kind)} ({x.hours.toFixed(1)})</span>}{stampOf(r0.day, x)}</span>
                      ))}
                    </td>
                  );
                })}
                {tail > 0 && Array.from({ length: tail }, (_, i) => <td key={`b${i}`} className="x" />)}
                <td className="sum"><span><b>{weekHours(w).toFixed(1)}</b> 시간</span>{WORK_KINDS.map(([k, l]) => (sumKind(w, k) ? <small key={k}>{l} {sumKind(w, k).toFixed(1)}</small> : null))}</td>
              </tr>
            );
          })}</tbody>
        </table>
        <div className="pw-side">
          <section className="pw-one" aria-live="polite">
            <div className="pw-oh"><b>{+cur.day.slice(5, 7)}월 {+cur.day.slice(8)}일 {cur.wd}요일</b>{cur.pay.items.map((x) => <b key={x.kind} className={`k-${shortKind(x.kind)}`}>{shortKind(x.kind)}근무</b>)}
              <span>{waiting.some((a) => a.i === sel) ? `대기 ${waiting.findIndex((a) => a.i === sel) + 1} / ${waiting.length}` : ""}</span></div>
            <table><tbody>
              <tr><th>출입 기록</th><td>{cur.clock_in || cur.clock_out ? `${hm(cur.clock_in) || "--:--"} 출근, ${cur.clock_out ? `${hm(cur.clock_out)} 퇴근` : "퇴근 기록 없음"}` : "기록 없음"}</td></tr>
              {cur.pay.items.map((x) => <tr key={x.kind}><th>{shortKind(x.kind)} 시간</th><td><b className="h">{x.hours ? x.hours.toFixed(1) : "–"}</b> 시간 <small>{x.calc}</small></td></tr>)}
              {cur.pay.night > 0 && <tr><th>야간</th><td>{num(cur.pay.night)} 시간 <small>22시~06시</small></td></tr>}
              {leaveOf(cur).length > 0 && <tr><th>근태</th><td>{leaveOf(cur).join(", ")}</td></tr>}
              <tr><th>근무지</th><td>{cur.place.trim() || <small>적은 내용 없음</small>}</td></tr>
              <tr><th>업무내용</th><td>{cur.work.trim() || <small>적은 내용 없음</small>}</td></tr>
              {words(cur.note).length > 0 && <tr><th>같이 근무</th><td>{words(cur.note).map((x) => <span key={x} className="mt">{x}{cur.mateOut?.[x] ? <small> {cur.mateOut[x]} 퇴근</small> : null}</span>)}</td></tr>}
              {cur.pay.items.length > 0 && <tr><th>일일 보고서</th><td>{cur.repText || <small>적힌 내용 없음</small>}</td></tr>}
              {cur.pay.items.some((x) => x.how === "proof") && <tr><th>신청서</th><td>{cur.pay.items.filter((x) => x.how === "proof").every((x) => x.state === "Y") ? "받음" : <em>받지 않음</em>}
                {(cur.files ?? []).filter((f) => f.fileName !== PROOF_CHECK_NAME).map((f) => <a key={f.id} href={`/api/attachment/${f.id}`} target="_blank" rel="noreferrer">{f.type} 파일</a>)}</td></tr>}
            </tbody></table>
            <div className="pw-do">
              {cur.pay.items.map((x) => (
                <div key={x.kind}>
                  {cur.pay.items.length > 1 && <span>{shortKind(x.kind)}</span>}
                  {x.why ? <small>{x.why}</small> : <>
                    <button type="button" className={`pw-btn${x.state === "Y" ? " on" : " pri"}`} disabled={pending || locked || x.state === "Y"} onClick={() => mark(cur.day, x, "Y")}>{x.state === "Y" ? "인정함" : "인정"}</button>
                    <button type="button" className={`pw-btn${x.state === "N" ? " on" : ""}`} disabled={pending || locked || x.state === "N"} onClick={() => mark(cur.day, x, "N")}>인정 안 함</button></>}
                </div>
              ))}
              <div><button type="button" className="pw-btn" onClick={() => setOpen(sel)}>{locked ? "자세히" : "고치기"}</button>
                <button type="button" className="pw-btn sm" aria-label="전날" disabled={sel === 0} onClick={() => setSel(sel - 1)}>‹</button><button type="button" className="pw-btn sm" aria-label="다음날" disabled={sel >= rows.length - 1} onClick={() => setSel(sel + 1)}>›</button></div>
            </div>
          </section>
          <Totals rows={rows} cats={cats} />
        </div>
      </div>

      <div className="pw-bar">
        <h3>근무 내역 <Tip text="괄호 안 시간은 아직 확인하지 않은 것이라 집계·인쇄에 들어가지 않습니다. 노란 칸은 출장입니다." /></h3>
        <div className="pw-seg" role="tablist" aria-label="근무 내역 보기">
          {FILTERS.map(([v, l]) => <button key={v} type="button" role="tab" aria-selected={filter === v} className={filter === v ? "on" : ""} onClick={() => setFilter(v)}>{l}{v in count ? ` ${count[v]}` : ""}</button>)}
        </div>
        <label className="pw-date">날짜로 이동<input type="date" min={rows[0]?.day} max={rows[rows.length - 1]?.day} onChange={(e) => e.target.value && choose(e.target.value)} /></label>
        {!locked && waiting.length > 0 && <span className="pw-bulk">
          <label><input type="checkbox" checked={picked.length === waiting.length} ref={(el) => { if (el) el.indeterminate = picked.length > 0 && picked.length < waiting.length; }}
            onChange={(e) => setPick(e.target.checked ? waiting.map(idOf) : [])} />대기 {waiting.length}건 모두</label>
          <button type="button" className="pw-btn" disabled={pending || !picked.length} onClick={() => apply(picked.map((a) => ({ day: a.day, kind: a.x.kind })), "Y", `${picked.length}건을 인정했어요`, "W")}>{picked.length ? `고른 ${picked.length}건 인정` : "고른 것 인정"}</button></span>}
      </div>
      {filter === "all" ? <MonthTable rows={draft.map(led)} sel={rows[sel]?.day} onPick={choose} stamp={(d, x) => stampOf(d, x)} placeCell={(d) => placeSelect(rows.findIndex((r) => r.day === d))} stdCell={stdCell} /> : (
        <table className="pw-items">
          <thead><tr><th>일자</th><th>구분</th><th>출퇴근 기록</th><th className="r">인정 시간</th><th>근무지</th><th>업무내용</th><th>인원</th><th>신청서</th><th className="c">확인</th></tr></thead>
          <tbody>{shown.map((a) => {
            const r = draft[a.i], x = a.x, l = led(r, a.i), w = words(r.note), no = x.state === "N", id = idOf(a);
            const form = no ? "미인정" : x.how !== "proof" ? "불필요" : x.state === "Y" || (rows[a.i].files ?? []).some((f) => f.type === x.kind) ? "있음" : "없음";
            return (
              <tr key={id} className={`${dayCls(r)}${no ? " no" : ""}${x.state === "W" ? " w" : ""}${sel === a.i ? " sel" : ""}`} onClick={() => setSel(a.i)}>
                <td className="nw">{x.state === "W" && !locked && <input type="checkbox" aria-label={`${label(a.day)} ${shortKind(x.kind)} 고르기`} checked={pick.includes(id)} onClick={(e) => e.stopPropagation()} onChange={(e) => setPick((p) => (e.target.checked ? [...p, id] : p.filter((y) => y !== id)))} />}
                  <button type="button" className="dd" aria-label={`${label(a.day)} 보기`}><b>{label(a.day)}</b> <span>{r.wd}</span></button></td>
                <td className="nw"><b className={`k-${shortKind(x.kind)}`}>{shortKind(x.kind)}근무</b></td>
                <td className="nw tm">{hm(r.clock_in) || "--:--"}{l.inStd && <i>({l.inStd})</i>} – {r.clock_out ? hm(r.clock_out) : <em>없음</em>}{l.outStd && <i>({l.outStd})</i>}</td>
                <td className="r nw">{no ? "–" : x.state === "Y" ? <b className="h">{num(x.hours) || "–"}</b> : `(${x.hours.toFixed(1)})`}{x.state === "Y" && rows[a.i].pay.night > 0 && <small>야간 {num(rows[a.i].pay.night)}</small>}</td>
                <td className="tx"><b>{r.place.trim() || "–"}</b></td><td className="tx">{r.work.trim() || "–"}</td>
                <td className="tx">{w.length ? w.join(", ") : "–"}</td>
                <td className="nw">{form === "없음" ? <em>없음</em> : form}</td>
                <td className="c" onClick={(e) => e.stopPropagation()}>{stampOf(a.day, x, true)}</td>
              </tr>
            );
          })}</tbody>
          {!shown.length && <tbody><tr><td colSpan={9} className="c none">{filter === "W" ? "확인을 기다리는 근무가 없습니다." : "해당하는 근무가 없습니다."}</td></tr></tbody>}
        </table>
      )}

      {open >= 0 && draft[open] && <Drawer onClose={() => setOpen(-1)}>{drawer(open)}</Drawer>}
      {mateOf >= 0 && draft[mateOf] && !locked && <PeopleBox names={words(draft[mateOf].note).filter((n) => staff.includes(n) && n !== employee)} all={staff.filter((n) => n !== employee)} deptOf={deptOf}
        title={`${employee} ${label(draft[mateOf].day)} 같이 근무한 직원`} onClose={() => setMateOf(-1)} onDone={(ns) => { setMates(mateOf, ns); setMateOf(-1); }} />}
      {unlock && <Pop title="담당 확인 풀기" onClose={() => setUnlock(false)}>
        <p style={{ margin: "0 0 14px" }}>{employee}의 {+month.slice(5)}월 확인을 풀면 기록을 다시 고칠 수 있습니다.{close.team || close.staff ? " 팀장 확인과 직원 확인 표시도 함께 지워집니다." : ""}</p>
        <div className="eg-pop-f"><button type="button" className="pw-btn" onClick={() => setUnlock(false)}>그대로 두기</button><button type="button" className="pw-btn pri" disabled={pending} onClick={() => closeStep("own", false)}>확인 풀기</button></div>
      </Pop>}
      {undoOpen && <Pop title="수정 되돌리기" onClose={() => setUndoOpen(false)}><Revert rows={editedRows} busy={pending} onGo={(days) => start(async () => {
        const r = await revertEdits(employee, days);
        if (r.error) { snack({ text: r.error }); return; }
        setUndoOpen(false);
        // 되돌린 날은 입력 중이던 값도 버리고 서버 값으로 맞춘다
        setSt((s) => ({ ...s, draft: s.draft.map((d, i) => (days.includes(d.day) ? s.base[i] : d)) }));
        snack({ text: r.ok ?? "되돌렸습니다." });
        router.refresh();
      })} /></Pop>}
    </div>
  );

  /** 하루 드로어 */
  function drawer(i: number) {
    const r = draft[i], real = (rows[i].files ?? []).filter((f) => f.fileName !== PROOF_CHECK_NAME);
    const field = (k: Field, l: string, ph = "", area = false) => <label className="eg-f"><span>{l}</span>{cell(i, k, ph, area)}</label>;
    return (
      <>
        <div className="eg-d-h">
          <button type="button" className="eg-ib" aria-label="전날" disabled={i === 0} onClick={() => go(-1)}>‹</button>
          <div><b>{+r.day.slice(5, 7)}월 {+r.day.slice(8)}일 ({r.wd})</b><span>{employee}</span></div>
          <button type="button" className="eg-ib" aria-label="다음날" disabled={i === draft.length - 1} onClick={() => go(1)}>›</button>
          <button type="button" className="eg-ib" aria-label="닫기" onClick={() => setOpen(-1)} style={{ marginLeft: "auto" }}>×</button>
        </div>
        <div className="eg-d-b">
          <fieldset disabled={locked} className="pw-fs">
          <div className="eg-d-k"><Kinds r={rows[i]} /></div>
          <div className="eg-two">{field("clock_in", "출근 시각", "08:30")}{field("clock_out", "퇴근 시각", "17:30")}</div>
          <div className="eg-two">{field("in_type", "출근 근무형태", r.inAuto || "예: 조출(08:00)")}{field("out_type", "퇴근 근무형태", r.outAuto || "예: 연장(20:00)")}</div>
          {rows[i].pay.items.length > 0 && <div className="eg-f"><span>확인</span><div className="pw-dk">{rows[i].pay.items.map((x) => <span key={x.kind}><b className={`k-${shortKind(x.kind)}`}>{shortKind(x.kind)} {num(x.hours) || "–"}</b>{stampOf(r.day, x, true)}</span>)}</div></div>}
          <div className="eg-f"><span>근무지</span>
            <div className="pw-seg">{[...FACTORIES, "출장"].map((p) => {
              const v = r.place.trim(), on = p === "출장" ? trip(r) && !!v && !FACTORIES.includes(v) : v === p;
              return <button key={p} type="button" aria-pressed={on} className={on ? "on" : ""} onClick={() => set(i, "place", on ? "" : p === "출장" ? r.tripPlace || "출장" : p)}>{p}</button>;
            })}</div>
            {cell(i, "place", r.tripPlace || "직접 적기", true)}
            {r.tripPlace && <small className="ux-sub">일일 근태현황의 출장 근무지: {r.tripPlace}</small>}</div>
          {field("work", "업무내용", (!leaveOf(rows[i]).length && r.workHint) || "그날 한 업무", true)}
          {staff.length > 0 && <div className="eg-f"><span>같이 근무한 직원</span><div className="pw-mates">{words(r.note).filter((n) => staff.includes(n)).map((n) => <b key={n}>{n}</b>)}<button type="button" className="pw-btn" aria-haspopup="dialog" onClick={() => setMateOf(i)}>{words(r.note).some((n) => staff.includes(n)) ? "고르기" : "인원 고르기"}</button></div></div>}
          {real.length > 0 && <div className="eg-f"><span>전에 첨부한 파일</span><div>{real.map((f) => <a key={f.id} href={`/api/attachment/${f.id}`} target="_blank" rel="noreferrer" style={{ marginRight: 10 }}>{f.type} · {f.fileName}</a>)}</div></div>}
          </fieldset>
          {locked && <p className="ux-sub">담당 확인이 끝난 달이라 고칠 수 없습니다.</p>}
          {r.edited && <p className="ux-sub">최근 수정 {r.edited}</p>}
        </div>
      </>
    );
  }
}
const NAME: Record<Field, string> = { clock_in: "출근 시각", in_type: "출근 근무형태", clock_out: "퇴근 시각", out_type: "퇴근 근무형태", place: "근무지", note: "인원", work: "업무내용" };

/** 작은 시각 칸: 730·0730·07:30 모두 된다. 칸을 벗어나거나 Enter를 누르면 저장 */
function StdInput({ value, label, onSave }: { value: string; label: string; onSave: (t: string) => void }) {
  const [v, setV] = useState(value);
  const t = parseStd(v);
  const done = () => { if (t === null) return; setV(t); if (t !== value) onSave(t); };
  return <input type="text" inputMode="numeric" className={`pw-std${t === null ? " bad" : ""}`} value={v} placeholder="--:--" maxLength={5} aria-label={label} aria-invalid={t === null} title="작은 시각 (예: 0730)"
    onClick={(e) => e.stopPropagation()} onChange={(e) => setV(e.target.value)} onBlur={done}
    onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { setV(value); } }} />;
}
function useEsc(fn: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && fn();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });
}
function Drawer({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  useEsc(onClose);
  return <><div className="ux-scrim" onClick={onClose} /><aside className="eg-drawer" role="dialog" aria-modal="true" aria-label="하루 근태 기입">{children}</aside></>;
}
function Pop({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  useEsc(onClose);
  return (
    <div className="ux-modal-bg" onClick={onClose}>
      <div className="ux-modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="ux-modal-h"><b>{title}</b><button type="button" className="ux-ibtn soft" aria-label="닫기" onClick={onClose}>×</button></div>
        <div className="ux-modal-b">{children}</div>
      </div>
    </div>
  );
}
function Revert({ rows, busy, onGo }: { rows: EditRow[]; busy: boolean; onGo: (days: string[]) => void }) {
  const [sel, setSel] = useState<string[]>([]);
  return (
    <>
      <p className="ux-sub" style={{ margin: "0 0 8px" }}>고른 날짜를 원래 값(캡스·하이웍스)으로 되돌립니다. 직접 적은 근무지·인원·업무내용도 지워집니다.</p>
      <div className="eg-rv">{rows.map((r) => (
        <label key={r.day}><input type="checkbox" checked={sel.includes(r.day)} onChange={(e) => setSel((v) => (e.target.checked ? [...v, r.day] : v.filter((x) => x !== r.day)))} />
          <b>{+r.day.slice(5, 7)}/{+r.day.slice(8)} ({r.wd})</b><span className="ux-sub">{r.edited}</span></label>
      ))}</div>
      <div className="eg-pop-f"><button type="button" className="pw-btn pri" disabled={busy || !sel.length} onClick={() => onGo(sel)}>{sel.length ? `${sel.length}일 되돌리기` : "되돌리기"}</button></div>
    </>
  );
}
