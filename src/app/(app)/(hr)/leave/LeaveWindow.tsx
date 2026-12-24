"use client";

/** 연차 현황에서 직원 한 사람의 휴가를 다루는 창 (2026-12-01): 화면 가운데 큰 창 하나에 휴가 내역(등록·수정·삭제), 휴가 생성, 숫자 수정.
 *  왼쪽은 목록, 오른쪽은 입력 칸이라 목록이 길어도 입력 칸이 화면 밖으로 나가지 않는다. */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { leaveBg, leaveFg } from "@/lib/인사노무/leaveColors";
import { addMonths, leaveTypeOn } from "@/lib/인사노무/vacation";
import {
  deleteHwRowAction, grantLeaveAction, type LeaveInput, type LeaveRef, removeLeaveAction, restoreLeaveAction, saveHwRowAction, saveLeaveAction,
} from "./actions";

type Res = { ok?: string; error?: string } | null;
export const n4 = (x: number) => String(Math.round(x * 10000) / 10000);
const dayText = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8)}(${"일월화수목금토"[new Date(`${d}T00:00:00`).getDay()]})`;
const srcText = (s: string) => (s === "사이트" ? "근태 보고서" : s === "휴가관리" ? "휴가 등록" : s === "하이웍스 결재" ? "하이웍스 결재" : "근태현황 파일");

export interface ItemView { day: string; type: string; applied?: string; days: number; hours: number; content: string; src: string }
export interface HiddenView { key: string; day: string; type: string; content: string; src: string; by: string }
const GRANT_TYPES = ["연차", "포상", "월차"] as const;
export interface WinRow {
  name: string; dept: string; rank: string; joinDate: string | null; isNew: boolean;
  total: number; used: number; remain: number; note: string;
  items: ItemView[]; hidden: HiddenView[]; grantNow: Record<(typeof GRANT_TYPES)[number], number>;
  hw: { isNew: boolean; edited: string; grant: { 정기: number; 포상: number; 기타: number }; used: Record<string, number>; remain: number } | null;
}
export interface WinEnv { fy: number; range: string; today: string; types: string[]; ranges: string[]; offDays: string[]; hoursPerDay: number; asOf: string; hwAt: string }
export type WinTab = "items" | "grant" | "hw";

/** − 숫자 + 칸 */
function Stepper({ value, step, min, max, onChange, disabled, label }: {
  value: number; step: number; min?: number; max?: number; onChange: (n: number) => void; disabled?: boolean; label: string;
}) {
  const [text, setText] = useState(n4(value));
  const [last, setLast] = useState(value);
  if (value !== last) { setLast(value); setText(n4(value)); }
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, Math.round(n * 10000) / 10000));
  return (
    <span className="lw-step">
      <button type="button" aria-label={`${label} 줄이기`} disabled={disabled || (min !== undefined && value <= min)} onClick={() => onChange(clamp(value - step))}>−</button>
      <input type="text" inputMode="decimal" aria-label={label} value={text} disabled={disabled}
        onChange={(e) => { setText(e.target.value); const n = Number(e.target.value); if (e.target.value.trim() !== "" && Number.isFinite(n)) onChange(clamp(n)); }}
        onBlur={() => setText(n4(value))} />
      <button type="button" aria-label={`${label} 늘리기`} disabled={disabled || (max !== undefined && value >= max)} onClick={() => onChange(clamp(value + step))}>+</button>
    </span>
  );
}

/** 한 번 더 눌러야 지워지는 단추 */
function Del({ label = "삭제", ask, disabled, onYes }: { label?: string; ask: string; disabled: boolean; onYes: () => void }) {
  const [on, setOn] = useState(false);
  return on ? (
    <span className="lw-ask" role="alert"><span>{ask}</span>
      <button type="button" className="lw-b red" disabled={disabled} onClick={() => { setOn(false); onYes(); }}>지우기</button>
      <button type="button" className="lw-b" onClick={() => setOn(false)}>취소</button></span>
  ) : <button type="button" className="lw-b del" disabled={disabled} onClick={() => setOn(true)}>{label}</button>;
}

/** 시작일부터 근무일 n개째 날 */
function nthWorkday(start: string, n: number, off: Set<string>): string {
  let d = new Date(`${start}T00:00:00Z`), left = Math.max(1, Math.round(n));
  if (Number.isNaN(d.getTime())) return start;
  for (let i = 0; i < 400; i++) {
    const s = d.toISOString().slice(0, 10);
    if (!off.has(s) && --left === 0) return s;
    d = new Date(d.getTime() + 86400000);
  }
  return start;
}
const FIXED: Record<string, number> = { 반차: 0.5, 반반차: 0.25 };

interface Init { type: string; start: string; days: number; reason: string }
/** 사유 기본값: 공가는 비우고 그 밖의 휴가는 '개인사정' (2026-12-02) */
export const defaultReason = (type: string) => (type === "공가" ? "" : "개인사정");
/** 휴가 한 건 입력 칸 (등록·수정 공용): 종류 · 날짜 · 일수 · 비고 */
function LeaveEditor({ name, join, init, env, off, pending, title, label, onSave, onDirty, children }: {
  name: string; join?: string | null; init: Init; env: WinEnv; off: Set<string>; pending: boolean; title: string; label: string;
  onSave: (v: LeaveInput) => void; onDirty: () => void; children?: React.ReactNode;
}) {
  const { types, ranges, hoursPerDay } = env;
  const [type0, setType] = useState(init.type);
  const [start, setStart] = useState(init.start);
  // 1년 미만(그날 기준)은 연차 없이 월차, 1년이 지나면 연차 (2026-12-02)
  const type = leaveTypeOn(type0, start, join);
  const young = !!join && start < addMonths(join, 12);
  const shownTypes = young ? types.filter((t) => t !== "연차") : types;
  const [reason, setReason] = useState(init.reason);
  const [days, setDays] = useState(init.days);
  // 반차·반반차와 외출을 한 번에 (2026-12-24, 고르지 않아도 됨)
  const [outH, setOutH] = useState(0);
  const range = ranges.includes(type), out = type === "외출", half = type in FIXED;
  const step = out ? 0.5 / hoursPerDay : 1;
  const end = range ? nthWorkday(start, days, off) : start;
  const changeType = (t: string) => {
    setType(t); onDirty(); setOutH(0);
    // 사유를 손대지 않았으면 종류에 맞춰 바꾼다
    setReason((r) => (r === "" || r === defaultReason(type) ? defaultReason(t) : r));
    if (t === "외출") setDays((d) => (d > 0 && d < 4 / hoursPerDay ? d : 1 / hoursPerDay));
    else if (ranges.includes(t)) setDays((d) => (d >= 1 ? Math.round(d) : 1));
  };
  return (
    <form className="lw-f" onSubmit={(e) => { e.preventDefault(); onSave({ name, type, start, end, startTime: "", endTime: "", reason, hours: out ? Math.round(days * hoursPerDay * 2) / 2 : undefined, outHours: half && outH ? outH : undefined }); }}>
      <h3>{title}</h3>
      <fieldset><legend>종류</legend>
        <div className="lw-types">{shownTypes.map((t) => <button key={t} type="button" aria-pressed={t === type} className={t === type ? "on" : ""} style={t === type ? { background: leaveBg(t), color: leaveFg(t), borderColor: leaveFg(t) } : undefined} onClick={() => changeType(t)}>{t}</button>)}</div></fieldset>
      <div className="lw-two">
        <label>{range ? "시작일" : "날짜"}<input type="date" required value={start} onChange={(e) => { setStart(e.target.value); onDirty(); }} /></label>
        <div><span>{out ? "시간" : "일수"}</span>
          {out ? <Stepper label="시간" value={Math.round(days * hoursPerDay * 2) / 2} step={0.5} min={0.5} max={3.5} onChange={(h) => { setDays(h / hoursPerDay); onDirty(); }} />
            : <Stepper label="일수" value={FIXED[type] ?? days} step={step} disabled={type in FIXED} min={1} max={60} onChange={(n) => { setDays(n); onDirty(); }} />}</div>
      </div>
      {half && (
        <div className="lw-two">
          <label className="lw-chk"><input type="checkbox" checked={outH > 0} onChange={(e) => { setOutH(e.target.checked ? 0.5 : 0); onDirty(); }} /> 외출도 함께</label>
          {outH > 0 && <div><span>외출 시간</span><Stepper label="외출 시간" value={outH} step={0.5} min={0.5} max={3.5} onChange={(h) => { setOutH(h); onDirty(); }} /></div>}
        </div>
      )}
      {young && <p className="lw-hint">입사 1년 미만이라 연차 대신 <b>월차</b>로 씁니다. 월차를 넘겨 쓰면 다음 해 연차에서 뺍니다.</p>}
      <p className="lw-hint">{out ? `${n4(days)}일 차감` : range && days > 1 ? `${dayText(start)} ~ ${dayText(end)} · 쉬는 날은 빼고 셉니다` : type in FIXED ? `${type}는 ${FIXED[type]}일로 정해져 있습니다${outH ? ` + 외출 ${outH}시간 ${n4(outH / hoursPerDay)}일` : ""}` : off.has(start) ? "쉬는 날입니다. 날짜를 확인해 주세요." : `${dayText(start)} 하루`}</p>
      <label>비고<input type="text" placeholder="사유 (개인사정, 병원 등)" value={reason} onChange={(e) => { setReason(e.target.value); onDirty(); }} /></label>
      <div className="lw-act"><button type="submit" className="lw-b pri" disabled={pending || !start}>{pending ? "저장 중" : label}</button>{children}</div>
    </form>
  );
}

/** 사유 칸에서 시각·시간 글자를 뺀다 (일수 칸으로 다시 넣으므로) */
const plainReason = (c: string) => c.split("\n")[0].replace(/\(?\s*\d{1,2}:\d{2}\s*[~\-]\s*\d{1,2}:\d{2}\s*\)?|\(?\s*(외출\s*)?\d+(\.\d+)?\s*시간(\s*\d+\s*분)?\s*\)?|\(?\s*\d+\s*분\s*\)?/g, "").replace(/\s+/g, " ").trim();

type Run = (fn: () => Promise<Res>, after?: () => void) => void;
interface Pane { r: WinRow; env: WinEnv; pending: boolean; run: Run; setDirty: (b: boolean) => void }

function Items({ r, env, pending, run, setDirty }: Pane) {
  const [edit, setEdit] = useState<ItemView | null>(null);
  const [n, setN] = useState(0); // 저장하면 입력 칸을 새로
  const off = useMemo(() => new Set(env.offDays), [env.offDays]);
  const refOf = (it: ItemView): LeaveRef => ({ name: r.name, day: it.day, type: it.applied || it.type, content: it.content, src: it.src });
  const done = () => { setEdit(null); setN((x) => x + 1); setDirty(false); };
  const same = (a: ItemView | null, b: ItemView) => !!a && a.day === b.day && a.type === b.type && a.content === b.content;
  // 구분별로 보기·찾기 (2026-12-02): 유형 단추 + 날짜·내용 찾기
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const kinds = [...new Set(r.items.map((it) => it.type))].sort((a, b) => (env.types.indexOf(a) + 1 || 99) - (env.types.indexOf(b) + 1 || 99));
  const t = q.trim();
  const shown = r.items.filter((it) => (!kind || it.type === kind) && (!t || `${dayText(it.day)} ${it.day} ${it.type} ${it.applied ?? ""} ${it.content} ${srcText(it.src)}`.includes(t)));
  const sumDays = shown.reduce((x, it) => x + it.days, 0);
  // 표 머리글이 찾기 줄 바로 아래에 붙도록 그 높이를 잰다
  const flt = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = flt.current;
    if (!el) return;
    const set = () => el.parentElement?.style.setProperty("--lw-flt-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="lw-cols">
      <div className="lw-list">
        <div className="lw-flt" ref={flt}>
          <div className="lw-kinds" role="group" aria-label="유형별로 보기">
            <button type="button" aria-pressed={!kind} className={!kind ? "on" : ""} onClick={() => setKind("")}>전체 <b>{r.items.length}</b></button>
            {kinds.map((k) => <button key={k} type="button" aria-pressed={kind === k} className={kind === k ? "on" : ""} style={kind === k ? { background: leaveBg(k), color: leaveFg(k), borderColor: leaveFg(k) } : undefined}
              onClick={() => setKind(kind === k ? "" : k)}>{k} <b>{r.items.filter((it) => it.type === k).length}</b></button>)}
          </div>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="날짜·내용 찾기 (예: 11/2, 병원)" aria-label="날짜·내용 찾기" />
          {(kind || t) && <span className="lw-fsum">{shown.length}건 · 차감 <b>{n4(sumDays)}</b>일</span>}
        </div>
        <table className="lw-t"><thead><tr><th>일자</th><th>유형</th><th className="r">차감</th><th>내용</th><th className="s">출처</th><th /></tr></thead>
          <tbody>{shown.map((it, i) => (
            <tr key={`${it.day}${it.type}${i}`} className={same(edit, it) ? "on" : ""}>
              <td className="nw">{dayText(it.day)}</td>
              <td className="nw"><span className="lw-pill" style={{ color: leaveFg(it.type), background: leaveBg(it.type) }}>{it.type}</span>{it.applied && it.applied !== it.type && <small>{it.applied} 신청</small>}</td>
              <td className="r">{it.days ? n4(it.days) : ""}</td>
              <td>{it.content.split("\n")[0]}{it.type === "외출" && it.hours && !/시간|\d:\d\d/.test(it.content) ? ` (${it.hours}시간)` : ""}</td>
              <td className="s">{srcText(it.src)}</td>
              <td className="nw"><button type="button" className="lw-b" aria-label={`${dayText(it.day)} ${it.type} 수정`} disabled={pending} onClick={() => { setEdit(it); setN((x) => x + 1); setDirty(false); }}>수정</button></td>
            </tr>
          ))}
          {!r.items.length && <tr><td colSpan={6} className="lw-no">이 회계연도 휴가 기록이 없습니다. 오른쪽에서 등록하세요.</td></tr>}
          {r.items.length > 0 && !shown.length && <tr><td colSpan={6} className="lw-no">찾는 휴가가 없습니다.</td></tr>}
          </tbody></table>
        {r.hidden.length > 0 && (
          <details className="lw-hid"><summary>지운 기록 {r.hidden.length}건</summary>
            <table className="lw-t"><tbody>{r.hidden.map((h) => (
              <tr key={h.key}><td className="nw">{dayText(h.day)}</td><td className="nw">{h.type}</td><td>{h.content.split("\n")[0]}</td><td className="s">{srcText(h.src)}</td>
                <td className="nw"><button type="button" className="lw-b" disabled={pending} onClick={() => run(() => restoreLeaveAction(h.key))}>되살리기</button></td></tr>
            ))}</tbody></table></details>
        )}
      </div>
      <div className="lw-side">
        {edit ? (
          <LeaveEditor key={`e${n}`} name={r.name} join={r.joinDate} env={env} off={off} pending={pending} title={`${dayText(edit.day)} ${edit.applied || edit.type} 수정`} label="저장" onDirty={() => setDirty(true)}
            init={{ type: edit.type === "외출" ? "외출" : edit.applied || edit.type, start: edit.day, reason: plainReason(edit.content), days: edit.type === "외출" ? (edit.hours || 1) / env.hoursPerDay : 1 }}
            onSave={(v) => run(() => saveLeaveAction(refOf(edit), v), done)}>
            <button type="button" className="lw-b" disabled={pending} onClick={done}>취소</button>
            <Del ask="이 기록을 지울까요?" disabled={pending} onYes={() => run(() => removeLeaveAction(refOf(edit)), done)} />
          </LeaveEditor>
        ) : (
          <LeaveEditor key={`n${n}`} name={r.name} join={r.joinDate} env={env} off={off} pending={pending} title="휴가 등록" label="등록" onDirty={() => setDirty(true)}
            init={{ type: "연차", start: env.today, days: 1, reason: defaultReason("연차") }} onSave={(v) => run(() => saveLeaveAction(null, v), done)} />
        )}
        <p className="lw-n">고치거나 등록한 휴가는 근태 판정·캘린더·보고서에도 같이 반영됩니다. 파일이나 보고서에서 온 기록을 지우면 &apos;지운 기록&apos;에서 되살릴 수 있습니다.</p>
      </div>
    </div>
  );
}

function Grant({ r, env, pending, run, setDirty }: Pane) {
  const empty = () => Object.fromEntries(GRANT_TYPES.map((t) => [t, { days: 0, note: "" }])) as Record<string, { days: number; note: string }>;
  const [v, setV] = useState(empty);
  const set = (t: string, p: Partial<{ days: number; note: string }>) => { setV((x) => ({ ...x, [t]: { ...x[t], ...p } })); setDirty(true); };
  const clear = () => { setV(empty()); setDirty(false); };
  return (
    <form className="lw-one" onSubmit={(e) => { e.preventDefault(); run(() => grantLeaveAction(env.fy, r.name, GRANT_TYPES.map((t) => ({ type: t, days: v[t].days, note: v[t].note }))), clear); }}>
      <p className="lw-hint">적용 기간 {env.range}. 더할 일수를 넣고, 줄일 때는 −로 내립니다.</p>
      <table className="lw-t lw-gt"><thead><tr><th>종류</th><th className="r">현재</th><th>더할 일수</th><th>비고</th><th className="r">바뀐 뒤</th></tr></thead>
        <tbody>{GRANT_TYPES.map((t) => (
          <tr key={t}><td><b>{t}</b></td><td className="r">{n4(r.grantNow[t])}</td>
            <td className="nw"><Stepper label={`${t} 더할 일수`} value={v[t].days} step={1} min={-60} max={60} onChange={(n) => set(t, { days: n })} /></td>
            <td><input type="text" aria-label={`${t} 비고`} placeholder="이월, 포상 등" value={v[t].note} onChange={(e) => set(t, { note: e.target.value })} /></td>
            <td className="r"><b>{n4(r.grantNow[t] + v[t].days)}</b></td></tr>
        ))}</tbody></table>
      <div className="lw-act"><button type="submit" className="lw-b pri" disabled={pending || GRANT_TYPES.every((t) => !v[t].days)}>저장</button><button type="button" className="lw-b" disabled={pending} onClick={clear}>비우기</button></div>
      <p className="lw-n">총 부여와 잔여에 더해지고 휴가 등록·설정의 연차 조정에 남습니다. 잘못 넣었으면 그 목록에서 지우세요. 1년 미만 월차는 입사일마다 자동으로 생기고 1년이 되면 남은 월차가 자동으로 만료되니, 여기서 따로 넣지 않습니다.</p>
    </form>
  );
}

const USE_TYPES = ["연차", "포상", "월차", "반차", "반반차", "외출", "공가", "경조휴가", "병가"];
const DEDUCT = ["연차", "포상", "월차", "반차", "반반차", "외출", "병가"];
function Hw({ r, env, pending, run, setDirty }: Pane) {
  const init = r.hw!;
  const str = (x: number | undefined) => (x ? n4(x) : "");
  const [g, setG] = useState({ 정기: str(init.grant.정기), 포상: str(init.grant.포상), 기타: str(init.grant.기타) });
  const [u, setU] = useState<Record<string, string>>(Object.fromEntries(USE_TYPES.map((t) => [t, str(init.used[t])])));
  const num = (s: string) => (s.trim() === "" ? 0 : Number(s));
  const granted = num(g.정기) + num(g.포상) + num(g.기타);
  const used = DEDUCT.reduce((t, k) => t + num(u[k]), 0);
  const auto = Math.round((granted - used) * 10000) / 10000;
  const [remain, setRemain] = useState(init.isNew || Math.abs(auto - init.remain) < 0.0001 ? "" : n4(init.remain));
  const bad = [...Object.values(g), ...Object.values(u), remain].some((s) => s.trim() !== "" && !Number.isFinite(Number(s)));
  const box = (label: string, value: string, on: (s: string) => void, ph = "0") => (
    <label key={label}>{label}<input type="text" inputMode="decimal" placeholder={ph} value={value} onChange={(e) => { on(e.target.value); setDirty(true); }} /></label>
  );
  return (
    <form className="lw-one" onSubmit={(e) => {
      e.preventDefault();
      run(() => saveHwRowAction(env.fy, r.name, { grant: { 정기: num(g.정기), 포상: num(g.포상), 기타: num(g.기타) }, used: Object.fromEntries(USE_TYPES.map((t) => [t, num(u[t])])), remain: remain.trim() === "" ? null : num(remain), joinDate: r.joinDate, exportedAt: env.hwAt, asOf: env.asOf }), () => setDirty(false));
    }}>
      <p className="lw-hint">{init.isNew ? "하이웍스 파일에 없는 직원입니다. 근태 기록으로 센 숫자를 채워 두었으니 고쳐 저장하세요." : "하이웍스 파일에서 온 숫자를 고칩니다."} 모두 일 단위입니다(외출 1시간 = {n4(1 / env.hoursPerDay)}일). 새 파일을 올리면 파일 숫자로 바뀝니다.{init.edited && ` 마지막 수정: ${init.edited}`}</p>
      <fieldset><legend>생성 <b>{n4(granted)}일</b></legend><div className="lw-nums">{(["정기", "포상", "기타"] as const).map((k) => box(k, g[k], (s) => setG((x) => ({ ...x, [k]: s }))))}</div></fieldset>
      <fieldset><legend>사용 <b>{n4(used)}일</b> <small>공가·경조휴가는 잔여에서 빼지 않습니다 (병가는 뺌)</small></legend>
        <div className="lw-nums">{USE_TYPES.map((t) => box(t === "외출" && num(u[t]) ? `외출 (${n4(num(u[t]) * env.hoursPerDay)}시간)` : t, u[t], (s) => setU((x) => ({ ...x, [t]: s }))))}</div></fieldset>
      <fieldset><legend>잔여 <small>비워 두면 생성 − 사용</small></legend><div className="lw-nums">{box("잔여 일수", remain, setRemain, n4(auto))}</div></fieldset>
      {bad && <p className="lw-m err" role="alert">숫자만 넣어 주세요.</p>}
      <div className="lw-act"><button type="submit" className="lw-b pri" disabled={pending || bad}>저장</button>
        {!init.isNew && <Del label="하이웍스 숫자 지우기" ask="지우면 근태 기록으로 센 숫자가 보입니다." disabled={pending} onYes={() => run(() => deleteHwRowAction(env.fy, r.name), () => setDirty(false))} />}</div>
    </form>
  );
}

export default function LeaveWindow({ r, env, tab, setTab, onClose, onMove }: {
  r: WinRow; env: WinEnv; tab: WinTab; setTab: (t: WinTab) => void; onClose: () => void; onMove: (d: 1 | -1) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<Res>(null);
  const [dirty, setDirty] = useState(false);
  const [ask, setAsk] = useState<null | (() => void)>(null);
  const box = useRef<HTMLDivElement>(null);
  // 입력하던 것이 있으면 한 번 묻고 옮긴다
  const guard = (go: () => void) => { const f = () => { setDirty(false); setMsg(null); setAsk(null); go(); }; if (dirty) setAsk(() => f); else f(); };
  const close = useRef(() => {});
  close.current = () => guard(onClose);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    const over = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab" || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), summary")].filter((x) => x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === box.current)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = over; from?.focus?.(); };
  }, []);
  const run: Run = (fn, after) => start(async () => {
    try {
      const res = await fn();
      setMsg(res);
      if (res?.ok) { after?.(); router.refresh(); }
    } catch { setMsg({ error: "저장하지 못했습니다. 잠시 뒤 다시 해 주세요." }); }
  });
  const pane = { r, env, pending, run, setDirty };
  const rate = r.total ? Math.round((r.used / r.total) * 100) : 0;
  const tabs: [WinTab, string][] = [["items", `휴가 내역 ${r.items.length}`], ["grant", "휴가 생성"], ...(r.hw ? [["hw", r.hw.isNew ? "숫자 넣기" : "숫자 수정"] as [WinTab, string]] : [])];
  return (
    <div className="lw-bg noprint" onMouseDown={(e) => { if (e.target === e.currentTarget) close.current(); }}>
      <div className="lw" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${r.name} 휴가`}>
        <header className="lw-h">
          <div className="lw-who"><button type="button" className="lw-b" aria-label="앞 직원" onClick={() => guard(() => onMove(-1))}>‹</button><button type="button" className="lw-b" aria-label="다음 직원" onClick={() => guard(() => onMove(1))}>›</button>
            <div><b>{r.name}</b><span>{[r.dept, r.rank, r.joinDate && `입사 ${r.joinDate}`, r.isNew && "1년 미만"].filter(Boolean).join(" · ")}</span></div></div>
          <dl><div><dt>총 부여</dt><dd>{n4(r.total)}</dd></div><div><dt>사용</dt><dd>{n4(r.used)}</dd></div><div><dt>잔여</dt><dd>{n4(r.remain)}</dd></div><div><dt>사용률</dt><dd>{rate}%</dd></div></dl>
          <button type="button" className="lw-b x" aria-label="닫기" onClick={() => close.current()}>×</button>
        </header>
        <nav className="lw-tabs" role="tablist">{tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => { if (k !== tab) guard(() => setTab(k)); }}>{l}</button>)}<span title={r.note}>{r.note}</span></nav>
        {ask && <div className="lw-m warn" role="alert">저장하지 않은 내용이 있습니다.<button type="button" className="lw-b red" onClick={ask}>버리고 이동</button><button type="button" className="lw-b" onClick={() => setAsk(null)}>계속 입력</button></div>}
        {msg && !ask && <div className={`lw-m ${msg.ok ? "ok" : "err"}`} role="status">{msg.ok ?? msg.error}</div>}
        <div className="lw-b0">
          {tab === "grant" ? <Grant key={r.name} {...pane} /> : tab === "hw" && r.hw ? <Hw key={`${r.name}${JSON.stringify(r.hw)}`} {...pane} /> : <Items key={r.name} {...pane} />}
        </div>
      </div>
    </div>
  );
}
