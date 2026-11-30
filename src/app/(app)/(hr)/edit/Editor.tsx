"use client";
/** 근태 기입 (2026-11-30 다시 짬): 달력 카드 · 주간 카드(Cards.tsx) · 목록 세 가지 보기 + 하루 드로어.
 *  - 목록에서 바로 고치고(긴 글은 줄이 늘어남), [⤢]를 누르면 오른쪽 드로어에서 하루를 크게 적는다. 입력을 멈추면 1.5초 뒤 자동 저장.
 *  - 휴일·연장근무 신청서는 첨부하지 않고 [인정] 스위치만 (신청서를 받았으면 켠다). 여러 날을 골라 한꺼번에 인정할 수도 있다. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Badge, Bar, Steps, Tip, useSnack } from "@/components/ux/Kit";
import { PROOF_CHECK_NAME, type Proof } from "@/lib/인사노무/proof";
import { CalCards, WeekCards, type CardProps } from "./Cards";
import { revertEdits, saveEdits, setProof } from "./actions";
import { isTrip, Kinds, kindCls, noTrip } from "./kinds";

export interface EditRow {
  day: string;
  wd: string;
  status: string;
  clock_in: string;
  in_type: string;
  clock_out: string;
  out_type: string;
  place: string;
  note: string; // 인원
  work: string; // 업무내용 (조출·휴일·출장 등)
  work_ot: string; // 연장 업무내용
  workHint: string; // 하이웍스·보고서의 사유 (업무내용이 비었을 때 회색으로)
  placeHint: string; // 보고서·하이웍스에서 자동으로 채워지는 근무지 (회색 안내)
  noteHint: string; // 자동으로 채워지는 같이 간 사람 (인쇄에만 씀)
  inAuto: string; // 자동 계산된 출근 근무형태 (인쇄에만 씀)
  fromRep?: string[]; // 일일 근태 보고서에서 가져온 칸 (파란 글씨)
  outAuto: string; // 자동 계산된 퇴근 근무형태 (인쇄에만 씀)
  leaveInfo?: string; // 휴가 사유·시간 (근태 구분 칸에만)
  kinds: string[]; // 근태 구분: 휴가·출장 종류 + 휴일근무·연장근무
  holiday: boolean;
  edited: string; // 최근 수정 (수정자 MM-DD HH:MM)
  proof?: Proof; // 휴일·연장근무 신청서 확인 (2026-11부터)
  files?: { id: number; fileName: string; type: string }[]; // 그날 첨부 (신청서·증빙)
}

const FIELDS = ["clock_in", "in_type", "clock_out", "out_type", "place", "note", "work"] as const;
type Field = (typeof FIELDS)[number];
const TIME_RE = /^$|^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const WORK = ["휴일근무", "연장근무", "조기출근"];
/** 인원 칸의 낱말 */
const words = (s: string) => s.split(/[\s,·/]+/).map((x) => x.trim()).filter(Boolean);
const isTime = (k: Field) => k === "clock_in" || k === "clock_out";
/** 같은 값인지 (시각은 08:30 = 08:30:00) */
const norm = (k: Field, v: string) => { const t = String(v).trim(); return isTime(k) && /^\d{1,2}:\d{2}$/.test(t) ? `${t}:00`.padStart(8, "0") : isTime(k) ? t.padStart(t ? 8 : 0, "0") : t; };
const typeCls = (v: string) => (v.startsWith("연장") ? " ty-ot" : v.startsWith("휴일") || v.startsWith("특근") ? " ty-hol" : v.startsWith("조출") ? " ty-early" : "");
/** 인정 스위치가 있는 근무 = 신청서가 필요한 것 + 신청서 없이 인정되는 것(auto) */
const needs = (r?: EditRow) => r?.proof?.need ?? [];
const autos = (r?: EditRow) => r?.proof?.auto ?? [];
const offs = (r?: EditRow) => r?.proof?.off ?? [];
const missing = (r?: EditRow) => r?.proof?.missing ?? [];
const noOut = (r: EditRow) => !!r.clock_in && !r.clock_out && !r.kinds.some((k) => ["연차", "월차", "공가", "경조휴가", "병가"].includes(k));
const worked = (r: EditRow) => !!(r.clock_in || r.clock_out || r.kinds.length);
const isOt = (r: EditRow) => r.kinds.some((k) => WORK.includes(k)) || missing(r).length > 0 || offs(r).length > 0;
type Item = { day: string; kind: string };

const VIEWS: [string, string][] = [["cal", "달력"], ["week", "주간"], ["list", "목록"]];
const VIEW_KEY = "eg-view"; // 고른 보기는 이 브라우저에 기억
const FILTERS: [string, string][] = [["all", "한 달 전체"], ["work", "근무한 날"], ["ot", "휴일·연장"], ["wait", "인정 대기"], ["out", "퇴근 누락"]];

export default function Editor({ employee, dept = "", month, rows, staff = [], prevHref, nextHref, picker, tools }: {
  employee: string; dept?: string; month: string; rows: EditRow[]; staff?: string[]; prevHref?: string; nextHref?: string;
  picker?: ReactNode; // 월·직원 고르기
  tools?: ReactNode; // ☰ 도구: 엑셀·인쇄·여러 명·직원 추가
}) {
  const router = useRouter();
  const snack = useSnack();
  // draft = 화면 값, base = 마지막으로 저장된 값. 한 덩어리로 두어 서버 값이 새로 오면 함께 맞춘다
  const [st, setSt] = useState({ draft: rows, base: rows });
  const { draft, base } = st;
  const [autoAt, setAutoAt] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const [filter, setFilter] = useState("all");
  const [view, setView] = useState("cal");
  useEffect(() => { try { const v = localStorage.getItem(VIEW_KEY); if (v && VIEWS.some(([k]) => k === v)) setView(v); } catch { /* 기억 못 해도 달력으로 */ } }, []);
  const pickView = (v: string) => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* 무시 */ } };
  const [open, setOpen] = useState(-1); // 드로어로 연 날
  const [pick, setPick] = useState<string[]>([]); // 한꺼번에 인정할 날
  const [mates, setMates] = useState(-1); // 같이 근무한 직원 모달
  const [undoOpen, setUndoOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [today, setToday] = useState("");
  useEffect(() => setToday(new Date().toLocaleDateString("sv-SE")), []);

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
    if (!changes.length || bad.length || pending || failed.current === draft) return;
    const t = setTimeout(save, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, pending]);

  // ------------------------------------------------------------ 인정
  const apply = (items: Item[], on: boolean, text: string, undo = true) => start(async () => {
    const r = await setProof(employee, items, on);
    if (r.error) { snack({ text: r.error }); return; }
    setPick([]);
    snack({ text, undo: undo ? () => apply(items, !on, on ? "인정을 되돌렸어요" : "다시 인정했어요", false) : undefined });
    router.refresh();
  });
  const label = (day: string) => `${+day.slice(5, 7)}/${+day.slice(8)}`;
  const waiting: Item[] = rows.flatMap((r) => missing(r).map((kind) => ({ day: r.day, kind })));
  const picked = waiting.filter((x) => pick.includes(x.day));
  const needN = rows.reduce((t, r) => t + needs(r).length, 0), okN = needN - waiting.length;

  // ------------------------------------------------------------ 인원
  const toggleMate = (i: number, name: string) => {
    const w = words(draft[i].note);
    const names = w.filter((x) => staff.includes(x));
    const rest = w.filter((x) => !staff.includes(x));
    const next = names.includes(name) ? names.filter((n) => n !== name) : [...names, name];
    set(i, "note", [...staff.filter((s) => next.includes(s)), ...rest].join(" "));
  };

  // ------------------------------------------------------------ 요약·마감
  const outMiss = draft.filter((r) => noOut(r) && (!today || r.day < today));
  const noWork = rows.filter((r, i) => isOt(r) && !missing(r).length && !offs(r).length && !draft[i].work.trim());
  const at = outMiss.length ? 0 : waiting.length ? 1 : noWork.length ? 2 : 3;
  const show = (r: EditRow, i: number) => (filter === "work" ? worked(r) : filter === "ot" ? isOt(rows[i]) : filter === "wait" ? missing(rows[i]).length > 0 : filter === "out" ? outMiss.includes(r) : true);
  const list = draft.map((r, i) => [r, i] as const).filter(([r, i]) => show(r, i));
  const count: Record<string, number> = { wait: waiting.length, out: outMiss.length };
  const types = useMemo(() => [...new Set(rows.flatMap((r) => [r.in_type, r.out_type, r.inAuto, r.outAuto]).filter(Boolean))].sort(), [rows]);
  const places = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of draft) if (x.place.trim()) m.set(x.place.trim(), (m.get(x.place.trim()) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]).map(([p]) => p).slice(0, 6);
  }, [draft]);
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
  /** 인정 스위치: 신청서가 필요한 근무마다 하나 */
  const approve = (r: EditRow, big = false) => {
    const nd = [...needs(r), ...autos(r)];
    if (!nd.length) return big ? <span className="ux-sub">인정이 필요한 근무가 없습니다.</span> : null;
    return nd.map((k) => {
      const free = autos(r).includes(k);
      const on = free ? !offs(r).includes(k) : !missing(r).includes(k);
      const byFile = on && (r.files ?? []).some((f) => f.type === k && f.fileName !== PROOF_CHECK_NAME); // 전에 붙인 파일로 인정된 것은 여기서 끄지 않는다
      return (
        <button key={k} type="button" role="switch" aria-checked={on} disabled={pending || byFile} className={`eg-sw${on ? " on" : ""}${big ? " lg" : ""}`}
          title={byFile ? "전에 첨부한 신청서로 인정된 근무입니다" : free ? (on ? "신청서 없이 인정되는 근무입니다. 누르면 인정을 끕니다" : "누르면 인정합니다") : on ? "누르면 인정을 취소합니다" : "신청서를 받았으면 눌러 인정합니다"}
          onClick={() => apply([{ day: r.day, kind: k }], !on, `${label(r.day)} ${k}${on ? " 인정을 취소했어요" : "를 인정했어요"}`)}>
          <i aria-hidden="true" /><span>{k.replace("근무", "").replace("조기출근", "조출")} {on ? "인정" : free ? "안 함" : "대기"}</span>
        </button>
      );
    });
  };
  const cards: CardProps = {
    rows: draft, match: (i) => show(draft[i], i), idle: (i) => !worked(draft[i]) && !missing(rows[i]).length && (draft[i].holiday || !draft[i].status || draft[i].status === "휴일" || !today || draft[i].day > today),
    waits: (i) => missing(rows[i]).length, noOut: (r) => outMiss.includes(r), dirty: (i) => FIELDS.some((k) => changed(i, k)),
    mates: (r) => words(r.note), approve: (i) => approve(rows[i]), pick, onPick: (day, on) => setPick((p) => (on ? [...p, day] : p.filter((x) => x !== day))),
    onOpen: setOpen, sel: open, today,
  };
  const go = (d: number) => setOpen((o) => { const j = o + d; return j >= 0 && j < draft.length ? j : o; });
  const jump = (day: string) => {
    const i = draft.findIndex((r) => r.day === day);
    if (i < 0) return;
    setFilter("all");
    setOpen(i);
    requestAnimationFrame(() => document.getElementById(`eg-${day}`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
  };

  return (
    <div className="eg">
      <datalist id="eg-types">{types.map((t) => <option key={t} value={t} />)}</datalist>

      {/* 고정헤더: 뒤로가기 · 이름 · 월/직원 · 저장 상태 · 도구 */}
      <div className="eg-bar">
        <button type="button" className="eg-ib" aria-label="뒤로가기" title="뒤로가기" onClick={() => router.back()}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
        <div className="eg-who"><b>{employee}</b><span>{dept} · {+month.slice(0, 4)}년 {+month.slice(5)}월</span></div>
        <div className="eg-pick">
          {prevHref ? <Link className="eg-ib" href={prevHref} aria-label="이전 직원" title="이전 직원" scroll={false}>‹</Link> : <span className="eg-ib off">‹</span>}
          {picker}
          {nextHref ? <Link className="eg-ib" href={nextHref} aria-label="다음 직원" title="다음 직원" scroll={false}>›</Link> : <span className="eg-ib off">›</span>}
        </div>
        <span className="eg-state" role="status">
          {pending ? <em>저장 중…</em> : bad.length ? <em className="bad">시각 형식 확인 (HH:MM): {bad.join(", ")}</em>
            : changes.length ? <em>곧 자동 저장됩니다…</em> : autoAt ? <em className="ok">✓ 자동 저장됨 {autoAt}</em> : <em>고치면 자동 저장됩니다</em>}
        </span>
        {changes.length > 0 && <button type="button" className="ux-btn eg-sm" disabled={pending} onClick={() => setSt((s) => ({ ...s, draft: s.base }))}>편집 취소</button>}
        <button type="button" className="ux-btn primary eg-sm" disabled={pending || !changes.length || bad.length > 0} onClick={save}>저장{changes.length ? ` ${changes.length}일` : ""}</button>
        <button type="button" className="eg-ib" aria-label="도구 열기" aria-expanded={menu} title="엑셀·인쇄·직원 추가·되돌리기" onClick={() => setMenu(!menu)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></button>
      </div>
      {menu && (
        <div className="eg-tools ux-rise">
          {tools}
          <button type="button" className="btn" disabled={!editedRows.length} onClick={() => setUndoOpen(true)}>수정 되돌리기{editedRows.length ? ` (${editedRows.length}일)` : ""}</button>
        </div>
      )}
      {err && <div className="msg err">{err}</div>}

      {/* 마감 단계 + 인정 진행 */}
      <div className="eg-sum ux-rise">
        <div className="eg-sum-l"><b>이 달 마감</b><Steps steps={["퇴근 기록 확인", "휴일·연장 인정", "업무내용 적기"]} at={at} /></div>
        <div className="eg-sum-r"><span>인정 <b>{okN}</b> / {needN}건 <Tip text="신청서가 필요한 휴일·연장근무(직원별 기준) 중 인정한 건수. 인정하지 않은 근무는 근태 구분·인쇄에 나오지 않습니다." /></span>
          <Bar pct={needN ? (okN / needN) * 100 : 100} color={waiting.length ? "#c2410c" : "#1f8a3b"} label="인정 진행률" /></div>
      </div>

      <div className="eg-filter">
        <div className="eg-view" role="radiogroup" aria-label="보기 방식">
          {VIEWS.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={view === v} className={view === v ? "on" : ""} onClick={() => pickView(v)}>{l}</button>)}
        </div>
        <div className="ux-seg" role="tablist" aria-label="보기">
          {FILTERS.map(([v, l]) => (
            <button key={v} type="button" role="tab" aria-selected={filter === v} className={filter === v ? "on" : ""} onClick={() => setFilter(v)}>
              {l}{count[v] ? <> <Badge bounce={v === "wait"}>{count[v]}</Badge></> : null}</button>
          ))}
        </div>
        <label className="eg-date">날짜로 이동<input type="date" min={draft[0]?.day} max={draft[draft.length - 1]?.day} onChange={(e) => e.target.value && jump(e.target.value)} /></label>
        {waiting.length > 0 && (
          <span className="eg-bulk">
            <label className="ux-check"><input type="checkbox" checked={picked.length === waiting.length} ref={(el) => { if (el) el.indeterminate = picked.length > 0 && picked.length < waiting.length; }}
              onChange={(e) => setPick(e.target.checked ? [...new Set(waiting.map((x) => x.day))] : [])} />대기 {waiting.length}건 모두</label>
            <button type="button" className="ux-btn primary eg-sm" disabled={pending || !picked.length} onClick={() => apply(picked, true, `${picked.length}건을 인정했어요`)}>{picked.length ? `고른 ${picked.length}건 인정` : "골라서 인정"}</button>
          </span>
        )}
      </div>

      {view === "cal" && <CalCards {...cards} />}
      {view === "week" && <WeekCards {...cards} />}
      {view === "list" && <div className="eg-grid" role="table" aria-label={`${employee} ${month} 근태 기입`}>
        <div className="eg-row eg-h" role="row">
          <span role="columnheader">일자</span><span role="columnheader">근태</span><span role="columnheader">출근</span><span role="columnheader">퇴근</span>
          <span role="columnheader">근무지</span><span role="columnheader" className="eg-tiph">같이 근무 <Tip text="이름을 고르면 그 직원의 같은 날에도 근무지·업무내용이 함께 저장됩니다." /></span><span role="columnheader">업무내용</span>
          <span role="columnheader" className="eg-tiph">인정 <Tip text="휴일·연장근무 신청서를 받았으면 켭니다. 켜야 근태 구분과 인쇄에 나옵니다." /></span><span />
        </div>
        {list.map(([r, i], n) => {
          const miss = missing(rows[i]);
          const dirty = FIELDS.some((k) => changed(i, k));
          const w = words(r.note), names = w.filter((x) => staff.includes(x)), rest = w.filter((x) => !staff.includes(x));
          return (
            <div key={r.day} id={`eg-${r.day}`} role="row"
              className={`eg-row ${isTrip(r) ? "trip" : ""} ${kindCls(r)}${dirty ? " changed" : ""}${r.day === today ? " today" : ""}${r.wd === "월" && i > 0 ? " wk" : ""}${open === i ? " sel" : ""}${worked(r) || miss.length ? "" : " idle"}`}
              style={n < 14 ? { animationDelay: `${n * 0.02}s` } : undefined}>
              <span className={`eg-day${r.wd === "일" || (r.holiday && r.wd !== "토") ? " sun" : r.wd === "토" ? " sat" : ""}`} role="cell">
                {miss.length > 0 ? <input type="checkbox" aria-label={`${label(r.day)} 고르기`} checked={pick.includes(r.day)} onChange={(e) => setPick((p) => (e.target.checked ? [...p, r.day] : p.filter((x) => x !== r.day)))} /> : <i />}
                <b>{+r.day.slice(8)}</b><small>{r.wd}</small></span>
              <span className="eg-kind" role="cell"><Kinds r={noTrip(r)} />{outMiss.includes(r) && <span className="eg-warn">퇴근 없음</span>}</span>
              <span className="eg-time" role="cell" data-l="출근">{cell(i, "clock_in")}{cell(i, "in_type")}</span>
              <span className="eg-time" role="cell" data-l="퇴근">{cell(i, "clock_out")}{cell(i, "out_type")}</span>
              <span className="eg-txt" role="cell" data-l="근무지">{cell(i, "place", "", true)}</span>
              <span className="eg-mates" role="cell" data-l="같이 근무">
                {names.map((x) => <button key={x} type="button" className={`eg-name${r.fromRep?.includes("note") && !changed(i, "note") ? " from-rep" : ""}`} title={`${x} 빼기`} onClick={() => toggleMate(i, x)}>{x}<i aria-hidden="true">×</i></button>)}
                {rest.length > 0 && <em>{rest.join(" ")}</em>}
                {staff.length > 0 && <button type="button" className="eg-add" aria-label={`${label(r.day)} 같이 근무한 직원 고르기`} title="같이 근무한 직원 고르기" onClick={() => setMates(i)}>＋</button>}
              </span>
              <span className="eg-txt" role="cell" data-l="업무내용">{cell(i, "work", "", true)}</span>
              <span className="eg-ok" role="cell">{approve(rows[i])}</span>
              <span role="cell"><button type="button" className="eg-open" aria-label={`${label(r.day)} 크게 보기`} title={r.edited ? `크게 보기 · 최근 수정 ${r.edited}` : "크게 보기"} onClick={() => setOpen(i)}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" /></svg></button></span>
            </div>
          );
        })}
        {!list.length && <p className="eg-empty">{filter === "wait" ? "인정을 기다리는 근무가 없습니다." : filter === "out" ? "퇴근 기록이 빠진 날이 없습니다." : "해당하는 날이 없습니다."}</p>}
      </div>}

      {open >= 0 && draft[open] && <Drawer onClose={() => setOpen(-1)}>{drawer(open)}</Drawer>}
      {mates >= 0 && draft[mates] && (
        <Pop title={`${label(draft[mates].day)} (${draft[mates].wd}) 같이 근무한 직원`} onClose={() => setMates(-1)}>
          <p className="ux-sub" style={{ margin: "0 0 10px" }}>고른 직원의 같은 날에도 근무지·업무내용·인원이 함께 저장됩니다.</p>
          <MateGrid staff={staff.filter((n) => n !== employee)} on={words(draft[mates].note)} toggle={(n) => toggleMate(mates, n)} />
          <div className="eg-pop-f"><button type="button" className="ux-btn primary" onClick={() => setMates(-1)}>다 골랐어요</button></div>
        </Pop>
      )}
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
          <div className="eg-d-k"><Kinds r={r} /></div>
          <div className="eg-two">{field("clock_in", "출근 시각", "08:30")}{field("clock_out", "퇴근 시각", "17:30")}</div>
          <div className="eg-two">{field("in_type", "출근 근무형태", r.inAuto || "예: 조출(08:00)")}{field("out_type", "퇴근 근무형태", r.outAuto || "예: 연장(20:00)")}</div>
          <div className="eg-f"><span>휴일·연장근무 인정</span><div className="eg-ok lg">{approve(rows[i], true)}</div></div>
          <div className="eg-f"><span>근무지</span>
            {places.length > 0 && <div className="eg-chips">{places.map((p) => <button key={p} type="button" className={r.place.trim() === p ? "on" : ""} onClick={() => set(i, "place", r.place.trim() === p ? "" : p)}>{p}</button>)}</div>}
            {cell(i, "place", r.placeHint || "직접 적기", true)}</div>
          {field("work", "업무내용", r.workHint || "그날 한 업무", true)}
          {staff.length > 0 && <div className="eg-f"><span>같이 근무한 직원</span><MateGrid staff={staff.filter((n) => n !== employee)} on={words(r.note)} toggle={(n) => toggleMate(i, n)} /></div>}
          {real.length > 0 && <div className="eg-f"><span>전에 첨부한 파일</span><div>{real.map((f) => <a key={f.id} href={`/api/attachment/${f.id}`} target="_blank" rel="noreferrer" style={{ marginRight: 10 }}>{f.type} · {f.fileName}</a>)}</div></div>}
          {r.edited && <p className="ux-sub">최근 수정 {r.edited}</p>}
        </div>
      </>
    );
  }
}
const NAME: Record<Field, string> = { clock_in: "출근 시각", in_type: "출근 근무형태", clock_out: "퇴근 시각", out_type: "퇴근 근무형태", place: "근무지", note: "인원", work: "업무내용" };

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
function MateGrid({ staff, on, toggle }: { staff: string[]; on: string[]; toggle: (n: string) => void }) {
  const [q, setQ] = useState("");
  return (
    <>
      <input type="search" className="eg-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름 찾기" aria-label="이름 찾기" />
      <div className="eg-mg">{staff.filter((n) => n.includes(q.trim())).map((n) => (
        <label key={n} className={on.includes(n) ? "on" : ""}><input type="checkbox" checked={on.includes(n)} onChange={() => toggle(n)} />{n}</label>
      ))}</div>
    </>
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
      <div className="eg-pop-f"><button type="button" className="ux-btn danger" disabled={busy || !sel.length} onClick={() => onGo(sel)}>{sel.length ? `${sel.length}일 되돌리기` : "되돌리기"}</button></div>
    </>
  );
}
