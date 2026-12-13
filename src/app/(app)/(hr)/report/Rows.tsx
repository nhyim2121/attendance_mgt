"use client";
/** 근태 보고서 작성 표 (2026-12-01): 휴가 표(구분·인원·시간·사유) / 출장·외근·교육 표(구분·인원·기간·근무지·업무) / 휴일·연장 근무 표.
 *  근무지는 1공장·2공장·직접 입력, 인원은 검색창 + 체크박스 창에서 고른다. */
import { LEAVE_REASONS, PERSONAL, reasonForKind, specialKindOf } from "@/lib/인사노무/leaveReasons";
import { type ReactNode, useEffect, useState } from "react";
import { addWorkHours, attCat, isDateStrList, leaveUnit, noteMemo, parsePlan, splitReportTypes, timeLabel, withMemo, withPlan } from "@/lib/인사노무/daily";
import { addDays, dayLabel } from "@/lib/time";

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
const OT_SLOTS = Array.from({ length: 13 }, (_, i) => `${String(18 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8)}`;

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

// ------------------------------------------------------------ 근무지: 1공장 · 2공장 · 직접 입력
export function Place({ value, onChange, ph = "예: SK나래에너지(하남)", label = "근무지" }: { value: string; onChange: (v: string) => void; ph?: string; label?: string }) {
  const factory = FACTORIES.includes(value);
  const [free, setFree] = useState(!!value && !factory);
  const mode = factory ? value : value || free ? "__" : "";
  return (
    <span className="rw-place">
      <select aria-label={label} value={mode} onChange={(e) => { const v = e.target.value; setFree(v === "__"); onChange(v === "__" ? (factory ? "" : value) : v); }}>
        <option value="">고르기</option>{FACTORIES.map((x) => <option key={x}>{x}</option>)}<option value="__">직접 입력</option>
      </select>
      {mode === "__" && <input type="text" aria-label={`${label} 직접 입력`} value={value} placeholder={ph} onChange={(e) => onChange(e.target.value.replace(/\//g, " "))} />}
    </span>
  );
}

export const Slot = ({ v, on, opts = SLOTS, label }: { v: string; on: (x: string) => void; opts?: string[]; label: string }) => (
  <select aria-label={label} value={v} onChange={(e) => on(e.target.value)}><option value="">--:--</option>{(v && !opts.includes(v) ? [v, ...opts] : opts).map((t) => <option key={t}>{t}</option>)}</select>
);
/** 구분 고르기. 여러 종류가 섞인 예전 줄(반차·외출)은 그대로 보여 준다 */
const Kind = ({ g, opts, setG }: { g: Group; opts: string[]; setG: (p: Partial<Group>) => void }) => {
  const cur = splitReportTypes(g.types).join(",");
  return (
    <select className="rw-kind" aria-label="구분" value={cur} onChange={(e) => {
      const v = e.target.value;
      setG({ types: v, ...(leaveUnit(v) !== leaveUnit(g.types) || isField(v) !== isField(g.types) ? (isField(v) ? {} : { detail: "" }) : {}),
        ...(!isField(v) && !isField(g.types) ? { title: reasonForKind(g.types, v, g.title) } : {}) });
    }}>
      {!cur && <option value="">고르기</option>}{!opts.includes(cur) && cur && <option value={cur}>{cur.replaceAll(",", "·")}</option>}{opts.map((t) => <option key={t}>{t}</option>)}
    </select>
  );
};
const Period = ({ g, day, setG }: { g: Group; day: string; setG: (p: Partial<Group>) => void }) => {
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
function Reason({ g, set }: { g: Group; set: (p: Partial<Group>) => void }) {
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

const Del = ({ on }: { on: () => void }) => <button type="button" className="rw-del" aria-label="이 줄 지우기" title="이 줄 지우기" onClick={on}>×</button>;

interface TableProps { groups: Group[]; day: string; staff: string[]; deptOf: Record<string, string>; setG: (id: number, p: Partial<Group>) => void; remove: (id: number) => void; isWorkday: (d: string) => boolean }

export function LeaveTable({ groups, day, staff, deptOf, setG, remove }: TableProps) {
  if (!groups.length) return <p className="rw-none">적은 휴가가 없습니다.</p>;
  return (
    <table className="rw-t leave"><thead><tr><th>구분</th><th>인원</th><th>기간·시간</th><th>사유</th><th /></tr></thead>
      <tbody>{groups.map((g) => {
        const set = (p: Partial<Group>) => setG(g.id, p), unit = leaveUnit(g.types), special = attCat(g.types) === "special";
        const m = /^(\d{1,2}:\d{2})?\s*~\s*(\d{1,2}:\d{2})?$/.exec(g.detail.trim());
        const st = m?.[1] ? m[1].padStart(5, "0") : "", et = m?.[2] ? m[2].padStart(5, "0") : "";
        return (
          <tr key={g.id} className={!g.types && g.names.length ? "warn" : ""}>
            <td><Kind g={g} opts={LEAVE_OPTS} setG={set} /></td>
            <td><People names={g.names} all={staff} deptOf={deptOf} title={g.types.replaceAll(",", "·") || "휴가"} onChange={(names) => set({ names })} /></td>
            <td><Period g={g} day={day} setG={set} />
              {special ? <input type="text" aria-label="비고" value={g.detail} placeholder="비고 (예: 증빙 제출 예정)" onChange={(e) => set({ detail: e.target.value })} />
                : unit === "day" ? null
                  : <span className="rw-time">
                    <Slot label="시작 시각" v={st} on={(x) => set({ detail: unit === 4 || unit === 2 ? (x ? `${x}~${addWorkHours(x, unit)}` : "") : x && et && et > x ? `${x}~${et}` : x ? `${x}~` : "" })} /> ~
                    {unit === 4 || unit === 2 ? <span>{st ? addWorkHours(st, unit) : "--:--"}</span>
                      : <Slot label="끝 시각" v={et} on={(x) => set({ detail: st && x ? `${st}~${x}` : "" })} opts={SLOTS.filter((t) => !st || t > st)} />}
                    <small>{unit === 4 || unit === 2 ? `${unit}시간` : timeLabel(g.detail).replace(/^.*\(|\)$/g, "")}</small></span>}</td>
            <td><Reason g={g} set={set} /></td>
            <td><Del on={() => remove(g.id)} /></td>
          </tr>
        );
      })}</tbody></table>
  );
}

export function FieldTable({ groups, day, staff, deptOf, setG, remove, isWorkday }: TableProps) {
  if (!groups.length) return <p className="rw-none">적은 출장·외근·교육이 없습니다.</p>;
  return (
    <table className="rw-t field"><thead><tr><th>구분</th><th>인원</th><th>기간</th><th>근무지</th><th>업무</th><th>비고</th><th /></tr></thead>
      <tbody>{groups.map((g) => {
        const set = (p: Partial<Group>) => setG(g.id, p), edu = attCat(g.types) === "edu";
        const from = g.from || day, to = g.to || from, days: string[] = [];
        for (let d = from; d <= to && days.length < 31; d = addDays(d, 1)) if (isWorkday(d) || d === day) days.push(d);
        const plan = parsePlan(g.note), multi = days.length > 1, planOn = multi && !!plan;
        const first = (): [string, string] => plan?.[day] ?? Object.values(plan ?? {})[0] ?? [g.title, g.detail];
        return [
          <tr key={g.id} className={splitReportTypes(g.types).includes("출장") ? "trip" : ""}>
            <td><Kind g={g} opts={FIELD_OPTS} setG={set} /></td>
            <td><People names={g.names} all={staff} deptOf={deptOf} title={[g.types.replaceAll(",", "·"), g.title].filter(Boolean).join(" · ")} onChange={(names) => set({ names })} /></td>
            <td><Period g={g} day={day} setG={set} />
              {multi && <label className="rw-chk" title="연속 출장 중 날짜마다 근무지가 다를 때"><input type="checkbox" checked={planOn} onChange={(e) => {
                if (e.target.checked) set({ note: withPlan(g.note, Object.fromEntries(days.map((d) => [d, [g.title, g.detail]]))) });
                else { const t = first(); set({ note: withPlan(g.note, null), title: t[0], detail: t[1] }); }
              }} />날짜마다 근무지가 다름</label>}</td>
            {planOn ? <td colSpan={2} className="rw-sub">아래에 날짜마다 적습니다</td> : <>
              <td><Place value={g.title} onChange={(v) => set({ title: v })} ph={edu ? "예: 서산상공회의소" : "예: SK나래에너지(하남)"} /></td>
              <td><input type="text" aria-label="업무" value={g.detail} placeholder={edu ? "예: 산업안전 보건교육" : "예: 고압전동기 설치"} onChange={(e) => set({ detail: e.target.value })} /></td></>}
            <td><input type="text" aria-label="비고" value={noteMemo(g.note)} placeholder="대표님 확인사항" title="보고서에 주황 작은 글씨로 나옵니다" onChange={(e) => set({ note: withMemo(g.note, e.target.value) })} /></td>
            <td><Del on={() => remove(g.id)} /></td>
          </tr>,
          ...(planOn ? days.map((d) => {
            const v = plan![d] ?? ["", ""];
            const put = (k: 0 | 1, x: string) => set({ note: withPlan(g.note, { ...plan!, [d]: k === 0 ? [x, v[1]] : [v[0], x] }) });
            return (
              <tr key={`${g.id}-${d}`} className="sub"><td /><td /><td className="rw-d"><b>{dayLabel(d)}</b>{d === day && <small>보고일</small>}</td>
                <td><Place value={v[0]} onChange={(x) => put(0, x)} label={`${md(d)} 근무지`} /></td>
                <td><input type="text" aria-label={`${md(d)} 업무`} value={v[1]} placeholder="업무" onChange={(e) => put(1, e.target.value)} /></td><td /><td /></tr>
            );
          }) : []),
        ];
      })}</tbody></table>
  );
}

export function WorkTable({ groups, day, staff, deptOf, setH, remove, hol, outs }: {
  groups: HGroup[]; day: string; staff: string[]; deptOf: Record<string, string>; setH: (id: number, p: Partial<HGroup>) => void; remove: (id: number) => void; hol: string[]; outs: Record<string, { out: string; type: string }>;
}) {
  if (!groups.length) return <p className="rw-none">적은 휴일·연장 근무가 없습니다.</p>;
  return (
    <table className="rw-t work"><thead><tr><th>구분</th><th>날짜</th><th>인원</th><th>근무지</th><th>업무</th><th>연장 시각</th><th /></tr></thead>
      <tbody>{groups.map((g) => {
        const ds = isDateStrList(g.types), ot = g.kind === "연장";
        const opts = [...new Set([...(ot ? [day] : hol), ...ds])].sort();
        const toggle = (d: string) => setH(g.id, { types: (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d]).sort().join(",") });
        const hasOuts = ot && ds.includes(day) && Object.keys(outs).length > 0;
        return [
          <tr key={g.id} className={g.names.length && !ds.length ? "warn" : ""}>
            <td><select className={`rw-kind k-${g.kind}`} aria-label="구분" value={g.kind} onChange={(e) => { const k = e.target.value as HGroup["kind"]; setH(g.id, { kind: k, types: k === "연장" ? day : "", until: k === "연장" ? g.until : "" }); }}><option value="휴일">휴일근무</option><option value="연장">연장근무</option></select></td>
            <td><span className="rw-days">{opts.map((d) => <label key={d}><input type="checkbox" checked={ds.includes(d)} onChange={() => toggle(d)} />{dayLabel(d)}</label>)}
              <input type="date" aria-label="다른 날짜 추가" title="다른 날짜 추가" value="" onChange={(e) => { const v = e.target.value; if (v && !ds.includes(v)) toggle(v); }} /></span></td>
            <td><People names={g.names} all={staff} deptOf={deptOf} title={[`${g.kind}근무`, g.place].filter(Boolean).join(" · ")} onChange={(names) => setH(g.id, { names })} /></td>
            <td><Place value={g.place} onChange={(v) => setH(g.id, { place: v })} ph="예: 태안발전본부" /></td>
            <td><input type="text" aria-label="업무" value={g.work} placeholder="예: 모터 조립" onChange={(e) => setH(g.id, { work: e.target.value })} /></td>
            <td>{ot ? <select aria-label="연장 신청 시각" title="직원별 근태의 퇴근 근무형태가 연장(이 시각)으로 들어갑니다" value={g.until} onChange={(e) => setH(g.id, { until: e.target.value })}><option value="">고르기</option>{OT_SLOTS.map((t) => <option key={t}>{t}</option>)}</select> : <span className="rw-sub">–</span>}</td>
            <td><Del on={() => remove(g.id)} /></td>
          </tr>,
          ...(ot && g.names.length > 0 ? [<tr key={`${g.id}-o`} className="sub"><td /><td colSpan={6} className="rw-outs">
            {!hasOuts ? <span className="rw-sub">{dayLabel(day)} 퇴근 기록이 아직 없습니다.</span> : <><span className="rw-sub">퇴근 기록</span>{g.names.map((n) => {
              const o = outs[n], ok = !!o && !!g.until && o.out >= g.until, early = !!o && !!g.until && o.out < g.until;
              return <span key={n}><b>{n}</b> {o ? o.out : <em>없음</em>}{ok && <small> 시각까지 근무</small>}{early && <em> 신청보다 일찍</em>}</span>;
            })}</>}</td></tr>] : []),
        ];
      })}</tbody></table>
  );
}

export const Head = ({ title, note, children }: { title: string; note?: string; children?: ReactNode }) => <div className="rw-h"><b>{title}</b>{note && <span>{note}</span>}{children}</div>;
