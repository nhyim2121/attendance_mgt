"use client";
/** 근태 보고서 작성에 함께 쓰는 조각: 인원 고르기 창 · 기간 · 시각 · 휴가 사유. 근태를 적는 화면은 상황판(Board.tsx) */
import { LEAVE_REASONS, PERSONAL, specialKindOf } from "@/lib/인사노무/leaveReasons";
import { useEffect, useState } from "react";
import { attCat } from "@/lib/인사노무/daily";

/** 근태 한 건: 근태·근무지·내용이 같은 사람들을 한 줄(인원)로. 저장은 사람별 행 */
export interface Group { id: number; types: string; title: string; detail: string; note: string; names: string[]; from: string; to: string; until: string }
/** 휴일·연장 근무 한 건. 저장은 사람별 행, 제목 = '근무지 / 작업내용' */
export interface HGroup { id: number; kind: "휴일" | "연장"; types: string; place: string; work: string; note: string; names: string[]; until: string }

export const LEAVE_OPTS = ["연차", "월차", "반차", "반반차", "외출", "공가", "경조휴가", "병가"];
export const FIELD_OPTS = ["출장", "외근", "교육"];
/** 출장·외근·교육(·휴일근무) 줄인가, 휴가 줄인가 */
export const isField = (types: string) => ["trip", "edu", "work"].includes(attCat(types));
export const FACTORIES = ["1공장", "2공장"];
export const SLOTS = Array.from({ length: 31 }, (_, i) => `${String(7 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
export const OT_SLOTS = Array.from({ length: 13 }, (_, i) => `${String(18 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

// ------------------------------------------------------------ 인원 고르기
export function People({ names, all, deptOf, title, onChange, disabled }: { names: string[]; all: string[]; deptOf: Record<string, string>; title: string; onChange: (n: string[]) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="rw-who">
      <b>{names.join(", ")}</b>
      <button type="button" className="rw-pick" disabled={disabled} aria-haspopup="dialog" onClick={() => setOpen(true)}>{names.length ? "고르기" : "인원 고르기"}</button>
      {open && <PeopleBox names={names} all={all} deptOf={deptOf} title={title} onClose={() => setOpen(false)} onDone={(n) => { onChange(n); setOpen(false); }} />}
    </span>
  );
}
export function PeopleBox({ names, all, deptOf, title, onClose, onDone }: { names: string[]; all: string[]; deptOf: Record<string, string>; title: string; onClose: () => void; onDone: (n: string[]) => void }) {
  const [q, setQ] = useState("");
  const [on, setOn] = useState(names);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); } }; // 뒤에 열린 창은 그대로
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  });
  const list = [...new Set([...all, ...names])]; // 명부에 없는 사람도 이미 적혀 있으면 보인다
  const t = q.trim();
  const shown = list.filter((n) => !t || n.includes(t) || (deptOf[n] ?? "").includes(t));
  const depts = [...new Set(shown.map((n) => deptOf[n] || "부서 없음"))];
  const toggle = (n: string) => setOn((v) => (v.includes(n) ? v.filter((x) => x !== n) : [...v, n]));
  return (
    <div className="ux-modal-bg" onClick={onClose}>
      <div className="ux-modal rw-box" role="dialog" aria-modal="true" aria-label={`${title} 인원 고르기`} onClick={(e) => e.stopPropagation()}>
        <div className="ux-modal-h"><b>인원 고르기</b><span className="rw-sub">{title}</span><button type="button" className="ux-ibtn soft" aria-label="닫기" onClick={onClose}>×</button></div>
        <div className="ux-modal-b">
          <input type="search" className="rw-q" autoFocus value={q} placeholder="이름·부서 찾기" aria-label="이름·부서 찾기" autoComplete="off" onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); if (shown.length === 1) { toggle(shown[0]); setQ(""); } } }} />
          <div className="rw-depts">
            {depts.map((d) => {
              const ns = shown.filter((n) => (deptOf[n] || "부서 없음") === d), every = ns.every((n) => on.includes(n));
              return (
                <div key={d} className="rw-dept">
                  <button type="button" title={every ? "이 부서 모두 빼기" : "이 부서 모두 고르기"} onClick={() => setOn((v) => (every ? v.filter((x) => !ns.includes(x)) : [...new Set([...v, ...ns])]))}>{d}</button>
                  <div>{ns.map((n) => <label key={n} className={on.includes(n) ? "on" : ""}><input type="checkbox" checked={on.includes(n)} onChange={() => toggle(n)} />{n}</label>)}</div>
                </div>
              );
            })}
            {!shown.length && <p className="rw-sub">‘{t}’ 재직자가 없습니다.</p>}
          </div>
          <div className="rw-foot"><span>고른 사람 <b>{on.length}명</b> {on.join(", ")}</span>
            <button type="button" className="pw-btn" disabled={!on.length} onClick={() => setOn([])}>모두 지우기</button>
            <button type="button" className="pw-btn pri" onClick={() => onDone(on)}>넣기</button></div>
        </div>
      </div>
    </div>
  );
}

export const Slot = ({ v, on, opts = SLOTS, label }: { v: string; on: (x: string) => void; opts?: string[]; label: string }) => (
  <select aria-label={label} value={v} onChange={(e) => on(e.target.value)}><option value="">--:--</option>{(v && !opts.includes(v) ? [v, ...opts] : opts).map((t) => <option key={t}>{t}</option>)}</select>
);
export const Period = ({ g, day, setG }: { g: Group; day: string; setG: (p: Partial<Group>) => void }) => {
  const from = g.from || day, to = g.to || from, n = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;
  return (
    <span className="rw-per" title="기간을 정하면 그 기간의 다른 근무일 보고서에도 같은 줄이 들어갑니다">
      <input type="date" aria-label="시작일" value={from} onChange={(e) => e.target.value && setG({ from: e.target.value, to: g.to && g.to >= e.target.value ? g.to : e.target.value })} />
      <span>~</span>
      <input type="date" aria-label="끝일" value={to} min={from} onChange={(e) => e.target.value && setG({ from, to: e.target.value })} />
      {n > 1 && <small>{n}일</small>}
    </span>
  );
};
/** 휴가 사유 (2026-12-03): 공가·경조휴가·병가는 법령·회사 규정 목록에서 고르기(없으면 직접 입력), 그 밖은 '개인사정'이 기본 */
export function Reason({ g, set }: { g: Group; set: (p: Partial<Group>) => void }) {
  const k = specialKindOf(g.types);
  const opts = k ? LEAVE_REASONS[k] : [];
  const inList = opts.some((x) => x.label === g.title.trim());
  const [own, setOwn] = useState(!!k && !!g.title.trim() && !inList);
  if (!k) return <input type="text" aria-label="사유" value={g.title} placeholder={PERSONAL} onChange={(e) => set({ title: e.target.value })} />;
  const law = opts.find((x) => x.label === g.title.trim())?.law;
  return (
    <span className="rw-reason">
      <select aria-label={`${k} 사유`} value={own ? "__own" : inList ? g.title.trim() : ""} title={law ? `근거: ${law}` : undefined}
        onChange={(e) => { const v = e.target.value; if (v === "__own") { setOwn(true); set({ title: "" }); } else { setOwn(false); set({ title: v }); } }}>
        <option value="">{k} 사유 고르기</option>
        {opts.map((x) => <option key={x.label} value={x.label}>{x.label}</option>)}
        <option value="__own">직접 입력</option>
      </select>
      {law && <small className="rw-law">근거: {law}</small>}
      {own && <input type="text" aria-label="사유 직접 입력" value={g.title} placeholder="사유 직접 입력" onChange={(e) => set({ title: e.target.value })} />}
    </span>
  );
}
