"use client";
/** 04 산업안전보건 첫 화면 (2026-12-24 사용자 지정): 위 = D 안전 현황판, 그 밑 = E 업무 구분 10칸, 아래 = A 연간 일정판(등록·수정·삭제).
 *  일정판의 달 머리를 누르면 F 기한 타임라인이 작은 창으로 그 달 일정을 보여 준다. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useState, useTransition } from "react";
import { cellMark, GROUPS, groupName, newId, type Plan, type PlanEvent, type PlanRow, type Todo } from "@/lib/안전보건/core";
import type { Board } from "@/lib/안전보건/store";
import { saveBoardAction, savePlanAction, toggleTodoAction } from "./actions";

const pad = (n: number) => String(n).padStart(2, "0");
const md = (d: string) => `${+d.slice(5, 7)}.${+d.slice(8, 10)}`;
const dd = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const dText = (n: number) => (n === 0 ? "오늘" : n > 0 ? `D-${n}` : `${-n}일 지남`);
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** 작은 창 */
function Dlg({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="eh-ov" onClick={onClose}>
      <div className={`eh-dlg${wide ? " wide" : ""}`} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined} onClick={(e) => e.stopPropagation()}>
        <div className="eh-dlg-h"><b>{title}</b><button type="button" className="eh-x" aria-label="닫기" onClick={onClose}>×</button></div>
        {children}
      </div>
    </div>
  );
}

export default function EhsHome({ today, plan: plan0, todos, board, lastInjury }: {
  today: string; plan: Plan; todos: Todo[]; board: Board; lastInjury: string;
}) {
  const router = useRouter();
  const [plan, setPlan] = useState(plan0);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  const [year, setYear] = useState(+today.slice(0, 4));
  const [cell, setCell] = useState<{ row: PlanRow; m: number } | null>(null);
  const [rowEdit, setRowEdit] = useState<PlanRow | "new" | null>(null);
  const [monthPop, setMonthPop] = useState<number | null>(null);
  const [boardEdit, setBoardEdit] = useState(false);

  const save = (next: Plan, ok = "저장했습니다.") => {
    setPlan(next);
    start(async () => {
      const r = await savePlanAction(next);
      setMsg(r.error ? r : { ok });
      if (!r.error) router.refresh();
    });
  };
  useEffect(() => { if (msg?.ok) { const t = setTimeout(() => setMsg(null), 2500); return () => clearTimeout(t); } }, [msg]);

  const evByRow = useMemo(() => {
    const o: Record<string, PlanEvent[]> = {};
    for (const e of plan.events) (o[e.row] ??= []).push(e);
    for (const k in o) o[k].sort((a, b) => a.date.localeCompare(b.date));
    return o;
  }, [plan.events]);
  const rowOf = (id: string) => plan.rows.find((r) => r.id === id);
  const yEvents = plan.events.filter((e) => e.date.startsWith(String(year)));

  // ---------------- D 안전 현황판
  const since = board.lastAccident || lastInjury;
  const safeDays = since ? Math.max(0, dd(since, today)) : null;
  const check = (id: string) => todos.find((t) => t.rule.id === id);
  const plants = [["1공장", check("d-check1")], ["2공장", check("d-check2")]] as const;
  const week = plan.events.filter((e) => !e.done && e.date >= today && dd(today, e.date) <= 7).sort((a, b) => a.date.localeCompare(b.date));
  const overdue = plan.events.filter((e) => !e.done && e.date < today);
  const missedTodos = todos.filter((t) => t.missed && t.rule.law);
  const monthLeft = plan.events.filter((e) => !e.done && e.date.startsWith(today.slice(0, 7)) && e.date >= today);
  const todayLeft = todos.filter((t) => t.rule.cycle === "매일" && !t.done);
  const toggle = (t: Todo) => start(async () => {
    const r = await toggleTodoAction(`${t.rule.id}|${t.period.key}`, !t.done);
    setMsg(r);
    router.refresh();
  });

  // ---------------- E 10칸
  const tiles = GROUPS.map((g) => {
    const rows = plan.rows.filter((r) => r.group === g.no).map((r) => r.id);
    const evs = plan.events.filter((e) => rows.includes(e.row) && e.date.startsWith(today.slice(0, 4)));
    const gTodos = todos.filter((t) => t.rule.group === g.no);
    const late = evs.filter((e) => !e.done && e.date < today);
    const next = evs.filter((e) => !e.done && e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
    const miss = gTodos.filter((t) => t.missed && t.rule.law);
    const soon = gTodos.filter((t) => t.soon && t.rule.cycle !== "매일");
    const tone = late.length || miss.length ? "r" : (next && dd(today, next.date) <= 14) || soon.length ? "o" : evs.length || gTodos.length ? "g" : "n";
    const doneN = evs.filter((e) => e.done).length;
    const nx = late[0] ? { t: late[0].title, d: dText(dd(today, late[0].date)), c: "r" } : miss[0] ? { t: `${miss[0].rule.task} (지난 ${miss[0].missed!.label.split(" ")[0]})`, d: "위반 우려", c: "r" }
      : next ? { t: next.title, d: dText(dd(today, next.date)), c: dd(today, next.date) <= 14 ? "o" : "n" } : soon[0] ? { t: soon[0].rule.task, d: dText(soon[0].left), c: "o" } : null;
    return { g, tone, doneN, total: evs.length, todoN: gTodos.length, nx };
  });

  // ---------------- A 연간 일정판
  const curMonth = today.slice(0, 7);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const groupsShown = GROUPS.filter((g) => plan.rows.some((r) => r.group === g.no));
  const hasEx = plan.rows.some((r) => r.ex);
  const sel = cell ? (evByRow[cell.row.id] ?? []).filter((e) => e.date.startsWith(`${year}-${pad(cell.m)}`)) : [];

  return (
    <div className="eh">
      <div className="eh-hd">
        <div><small>04 산업안전보건</small><h1>대시보드</h1></div>
        <span className="sp" />
        <Link className="eh-btn g" href="/ehs/duties">업무 구분 · 할 일</Link>
        <Link className="eh-btn g" href="/ehs/report">이행 보고</Link>
      </div>
      {msg && <div className={`eh-msg ${msg.error ? "err" : "ok"}`} role="status">{msg.error ?? msg.ok}</div>}

      {/* D 안전 현황판 */}
      <section className="eh-board" aria-label="안전 현황판">
        <div className="eh-big">
          <div className="top"><span>무재해 달성{board.ex && <i className="ex">예시</i>}</span><span>{since ? `마지막 재해 ${since.replaceAll("-", ".")}` : "마지막 재해일을 넣어 주세요"}<button type="button" className="eh-lnk" onClick={() => setBoardEdit(true)}>편집</button></span></div>
          {safeDays !== null ? (
            <div className="digits" aria-label={`무재해 ${safeDays}일째`}>{String(safeDays).split("").map((c, i) => <span key={i}>{c}</span>)}<em>일째</em></div>
          ) : <div className="digits"><button type="button" className="eh-btn" onClick={() => setBoardEdit(true)}>마지막 재해일 넣기</button></div>}
          {safeDays !== null && <div className="goal"><span>목표 {board.goal}일</span><div className="bar"><i style={{ width: `${Math.min(100, (safeDays / board.goal) * 100)}%` }} /></div><b>{safeDays >= board.goal ? "달성!" : `${board.goal - safeDays}일 남음`}</b></div>}
          {board.slogan && <div className="slogan">&quot;{board.slogan}&quot;<small>{board.sloganNote}</small></div>}
        </div>
        <div className="eh-box">
          <h4>오늘 작업 전 점검 <Link href="/ehs/duties">할 일 전체</Link></h4>
          <div className="plants">
            {plants.map(([name, t]) => (
              <button key={name} type="button" className={`plant ${t?.done ? "ok" : "no"}`} disabled={!t || pending} onClick={() => t && toggle(t)} title={t?.done ? "누르면 체크를 풉니다" : "누르면 했음으로 표시합니다"}>
                <b>{name}</b><span className="st">{t?.done ? "완료" : "아직"}</span>
                <small>{t?.done ? `${t.done.at.slice(11, 16)} · ${t.done.by}` : t ? "누르면 완료로 표시" : "할 일 목록에서 숨김"}</small>
              </button>
            ))}
          </div>
          <h4 style={{ marginTop: 14 }}>앞으로 7일</h4>
          {week.length ? week.slice(0, 4).map((e) => (
            <div key={e.id} className="li"><span>{rowOf(e.row)?.title} · {e.title}<em>{md(e.date)} · {groupName(rowOf(e.row)?.group ?? "")}</em></span><span className={`dd ${dd(today, e.date) <= 2 ? "o" : "n"}`}>{dText(dd(today, e.date))}</span></div>
          )) : <p className="eh-empty">7일 안에 잡힌 일정이 없습니다.</p>}
        </div>
      </section>
      <div className="eh-three">
        <div className="eh-box"><small>놓친 일</small><div className="num r">{overdue.length + missedTodos.length}<span>건 · 일정 {overdue.length} · 법정 할 일 {missedTodos.length}</span></div></div>
        <div className="eh-box"><small>이번 달 남은 일정</small><div className="num">{monthLeft.length}<span>건</span></div></div>
        <div className="eh-box"><small>오늘 할 일 남음</small><div className="num">{todayLeft.length}<span>/ {todos.filter((t) => t.rule.cycle === "매일").length}건</span></div></div>
      </div>

      {/* E 업무 구분 10칸 */}
      <section aria-label="업무 구분 10칸">
        <div className="eh-sum">
          <span><i className="dot r" /> 지연 {tiles.filter((t) => t.tone === "r").length}</span><span><i className="dot o" /> 임박 {tiles.filter((t) => t.tone === "o").length}</span>
          <span><i className="dot g" /> 정상 {tiles.filter((t) => t.tone === "g").length}</span><span><i className="dot n" /> 일정 없음 {tiles.filter((t) => t.tone === "n").length}</span>
        </div>
        <div className="eh-tiles">
          {tiles.map(({ g, tone, doneN, total, todoN, nx }) => (
            <Link key={g.no} href={g.href} className={`eh-tile ${tone}`}>
              <span className="no">{g.no}</span><span className="nm">{g.name}</span>
              {total ? <><span className="v">{doneN}/{total}<span>올해 완료</span></span><span className="bar"><i className={tone} style={{ width: `${(doneN / total) * 100}%` }} /></span></>
                : <span className="v">{todoN}<span>할 일</span></span>}
              <span className="nx">{nx ? <><span className="t">{nx.t}</span><span className={`dd ${nx.c}`}>{nx.d}</span></> : <span className="t">남은 일 없음</span>}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* A 연간 일정판 */}
      <section className="eh-plan" aria-label="연간 일정판">
        <div className="eh-bar">
          <b>{year} 안전보건 연간 일정</b>
          <span className="eh-yr"><button type="button" aria-label="앞 해" onClick={() => setYear(year - 1)}>‹</button><button type="button" aria-label="다음 해" onClick={() => setYear(year + 1)}>›</button></span>
          <span className="tip">칸을 누르면 그 달 일정 등록·수정, 달 이름을 누르면 그 달 타임라인</span>
          <span className="sp" />
          {hasEx && <button type="button" className="eh-btn g" disabled={pending} onClick={() => confirm("예시 업무와 일정을 모두 지울까요? 직접 넣은 것은 그대로 둡니다.") && save({ rows: plan.rows.filter((r) => !r.ex), events: plan.events.filter((e) => !rowOf(e.row)?.ex) }, "예시를 지웠습니다.")}>예시 지우기</button>}
          <button type="button" className="eh-btn" onClick={() => setRowEdit("new")}>+ 업무 추가</button>
        </div>
        <div className="eh-yrwrap">
          <table className="eh-yrt">
            <thead><tr><th>업무</th>{months.map((m) => {
              const k = `${year}-${pad(m)}`, n = yEvents.filter((e) => e.date.startsWith(k)).length;
              return <th key={m} className={k === curMonth ? "now" : ""}><button type="button" className="mh" onClick={() => setMonthPop(m)} aria-label={`${m}월 타임라인 (${n}건)`}>{m}월{n ? <small>{n}</small> : null}</button></th>;
            })}</tr></thead>
            <tbody>
              {groupsShown.map((g) => (
                <GroupRows key={g.no} no={g.no} name={g.name}>
                  {plan.rows.filter((r) => r.group === g.no).map((r) => (
                    <tr key={r.id}>
                      <td><button type="button" className="rt" onClick={() => setRowEdit(r)}>{r.title}{r.ex && <i className="ex">예시</i>}<small>{r.sub}</small></button></td>
                      {months.map((m) => {
                        const k = `${year}-${pad(m)}`, evs = (evByRow[r.id] ?? []).filter((e) => e.date.startsWith(k)), mk = cellMark(evs, k, today);
                        return (
                          <td key={m} className={k === curMonth ? "now" : ""}>
                            <button type="button" className="cb" onClick={() => setCell({ row: r, m })} aria-label={`${r.title} ${m}월 ${evs.length ? `${evs.length}건` : "일정 없음"}`} title={evs.map((e) => `${md(e.date)} ${e.title}${e.done ? " ✓" : ""}`).join("\n")}>
                              {mk ? <i className={`c ${mk.kind}`}>{mk.kind === "d" ? "✓" : mk.kind === "x" ? "✕" : mk.kind === "s" ? (mk.n > 1 ? mk.n : "!") : "○"}</i> : <i className="c e">+</i>}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </GroupRows>
              ))}
              {!plan.rows.length && <tr><td colSpan={13} className="eh-empty">업무가 없습니다. 오른쪽 위 [+ 업무 추가]로 넣어 주세요.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="eh-legend"><span><i className="c d">✓</i>완료</span><span><i className="c p">○</i>예정</span><span><i className="c s">!</i>이번 달 남음 (숫자 = 개수)</span><span><i className="c x">✕</i>날짜 지났는데 안 함</span></div>
      </section>

      {/* 칸: 그 달 일정 */}
      {cell && (
        <Dlg title={<>{cell.row.title} · {year}년 {cell.m}월<small>{groupName(cell.row.group)}</small></>} onClose={() => setCell(null)}>
          <EventList events={sel} pending={pending}
            onToggle={(e) => save({ ...plan, events: plan.events.map((x) => (x.id === e.id ? { ...x, done: !x.done } : x)) }, e.done ? "완료를 풀었습니다." : "완료로 표시했습니다.")}
            onEdit={(e) => save({ ...plan, events: plan.events.map((x) => (x.id === e.id ? e : x)) }, "고쳤습니다.")}
            onDelete={(e) => confirm(`${md(e.date)} '${e.title}' 일정을 지울까요?`) && save({ ...plan, events: plan.events.filter((x) => x.id !== e.id) }, "지웠습니다.")} />
          <EventForm key={`${cell.row.id}${cell.m}${sel.length}`} defDate={`${year}-${pad(cell.m)}-${pad(Math.min(15, lastDay(year, cell.m)))}`} min={`${year}-${pad(cell.m)}-01`} max={`${year}-${pad(cell.m)}-${pad(lastDay(year, cell.m))}`}
            pending={pending} onAdd={(v) => save({ ...plan, events: [...plan.events, { id: newId("e"), row: cell.row.id, note: "", ...v }] }, "일정을 넣었습니다.")} />
        </Dlg>
      )}

      {/* 업무 추가·수정 */}
      {rowEdit && <RowDlg row={rowEdit === "new" ? null : rowEdit} count={rowEdit === "new" ? 0 : (evByRow[rowEdit.id] ?? []).length} pending={pending} onClose={() => setRowEdit(null)}
        onSave={(r) => { save(rowEdit === "new" ? { ...plan, rows: [...plan.rows, r] } : { ...plan, rows: plan.rows.map((x) => (x.id === r.id ? r : x)) }, rowEdit === "new" ? "업무를 추가했습니다." : "업무를 고쳤습니다."); setRowEdit(null); }}
        onDelete={(r) => { if (confirm(`'${r.title}' 업무와 일정 ${(evByRow[r.id] ?? []).length}건을 모두 지울까요?`)) { save({ rows: plan.rows.filter((x) => x.id !== r.id), events: plan.events.filter((e) => e.row !== r.id) }, "업무를 지웠습니다."); setRowEdit(null); } }} />}

      {/* F 그 달 타임라인 */}
      {monthPop && <MonthPop year={year} m={monthPop} today={today} plan={plan} onClose={() => setMonthPop(null)} onPick={(e) => { const r = rowOf(e.row); if (r) { setMonthPop(null); setCell({ row: r, m: +e.date.slice(5, 7) }); } }} />}

      {boardEdit && <BoardDlg board={board} lastInjury={lastInjury} pending={pending} onClose={() => setBoardEdit(false)}
        onSave={(b) => start(async () => { const r = await saveBoardAction(b); setMsg(r); if (!r.error) { setBoardEdit(false); router.refresh(); } })} />}
    </div>
  );
}

function GroupRows({ no, name, children }: { no: string; name: string; children: ReactNode }) {
  return <><tr className="grp"><td colSpan={13}><b>{no}</b> {name}</td></tr>{children}</>;
}

function EventList({ events, pending, onToggle, onEdit, onDelete }: {
  events: PlanEvent[]; pending: boolean; onToggle: (e: PlanEvent) => void; onEdit: (e: PlanEvent) => void; onDelete: (e: PlanEvent) => void;
}) {
  const [ed, setEd] = useState<PlanEvent | null>(null);
  if (!events.length) return <p className="eh-empty">이 달에 잡힌 일정이 없습니다. 아래에서 넣어 주세요.</p>;
  return (
    <ul className="eh-evs">
      {events.map((e) => ed?.id === e.id ? (
        <li key={e.id} className="edit">
          <input type="date" value={ed.date} onChange={(x) => setEd({ ...ed, date: x.target.value })} aria-label="날짜" />
          <input type="text" value={ed.title} onChange={(x) => setEd({ ...ed, title: x.target.value })} aria-label="내용" />
          <input type="text" value={ed.note} placeholder="메모 (증빙·담당 등)" onChange={(x) => setEd({ ...ed, note: x.target.value })} aria-label="메모" />
          <span className="ac"><button type="button" className="eh-btn" disabled={pending || !ed.title.trim() || !ed.date} onClick={() => { onEdit({ ...ed, title: ed.title.trim() }); setEd(null); }}>저장</button><button type="button" className="eh-btn g" onClick={() => setEd(null)}>취소</button></span>
        </li>
      ) : (
        <li key={e.id} className={e.done ? "done" : ""}>
          <label><input type="checkbox" checked={e.done} disabled={pending} onChange={() => onToggle(e)} /> <b>{md(e.date)}</b> {e.title}</label>
          {e.note && <small>{e.note}</small>}
          <span className="ac"><button type="button" className="eh-lnk" onClick={() => setEd(e)}>수정</button><button type="button" className="eh-lnk red" disabled={pending} onClick={() => onDelete(e)}>삭제</button></span>
        </li>
      ))}
    </ul>
  );
}

function EventForm({ defDate, min, max, pending, onAdd }: { defDate: string; min: string; max: string; pending: boolean; onAdd: (v: { date: string; title: string; done: boolean }) => void }) {
  const [date, setDate] = useState(defDate);
  const [title, setTitle] = useState("");
  const [done, setDone] = useState(false);
  return (
    <form className="eh-add" onSubmit={(e) => { e.preventDefault(); if (title.trim()) onAdd({ date, title: title.trim(), done }); }}>
      <b>일정 넣기</b>
      <input type="date" value={date} min={min} max={max} required onChange={(e) => setDate(e.target.value)} aria-label="날짜" />
      <input type="text" value={title} placeholder="예: 하반기 정기교육 4차 (2시간)" required onChange={(e) => setTitle(e.target.value)} aria-label="내용" />
      <label className="chk"><input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} /> 이미 함</label>
      <button className="eh-btn" disabled={pending || !title.trim()}>넣기</button>
    </form>
  );
}

function RowDlg({ row, count, pending, onClose, onSave, onDelete }: {
  row: PlanRow | null; count: number; pending: boolean; onClose: () => void; onSave: (r: PlanRow) => void; onDelete: (r: PlanRow) => void;
}) {
  const [v, setV] = useState<PlanRow>(row ? { ...row } : { id: newId("r"), group: "4-2", title: "", sub: "" });
  return (
    <Dlg title={row ? "업무 고치기" : "업무 추가"} onClose={onClose}>
      <form className="eh-form" onSubmit={(e) => { e.preventDefault(); if (v.title.trim()) onSave({ ...v, title: v.title.trim(), sub: v.sub.trim(), ...(row?.ex && v.title === row.title ? {} : { ex: undefined }) }); }}>
        <label>업무 구분<select value={v.group} onChange={(e) => setV({ ...v, group: e.target.value })}>{GROUPS.map((g) => <option key={g.no} value={g.no}>{g.no} {g.name}</option>)}</select></label>
        <label>업무 이름<input type="text" required value={v.title} placeholder="예: 작업환경측정" onChange={(e) => setV({ ...v, title: e.target.value })} /></label>
        <label>주기·설명<input type="text" value={v.sub} placeholder="예: 6개월 1회" onChange={(e) => setV({ ...v, sub: e.target.value })} /></label>
        <div className="ac">
          <button className="eh-btn" disabled={pending || !v.title.trim()}>{row ? "저장" : "추가"}</button>
          {row && <button type="button" className="eh-btn red" disabled={pending} onClick={() => onDelete(row)}>업무 지우기{count ? ` (일정 ${count}건)` : ""}</button>}
        </div>
      </form>
    </Dlg>
  );
}

/** F: 그 달 기한 타임라인 (작은 창) */
function MonthPop({ year, m, today, plan, onClose, onPick }: { year: number; m: number; today: string; plan: Plan; onClose: () => void; onPick: (e: PlanEvent) => void }) {
  const k = `${year}-${pad(m)}`, n = lastDay(year, m);
  const evs = plan.events.filter((e) => e.date.startsWith(k)).sort((a, b) => a.date.localeCompare(b.date));
  const rows = plan.rows.filter((r) => evs.some((e) => e.row === r.id));
  const pos = (d: string) => `${((+d.slice(8, 10) - 1) / Math.max(1, n - 1)) * 100}%`;
  const tone = (e: PlanEvent) => (e.done ? "d" : e.date < today ? "x" : dd(today, e.date) <= 7 ? "s" : "p");
  return (
    <Dlg title={<>{year}년 {m}월 일정<small>{evs.length}건 · 완료 {evs.filter((e) => e.done).length}</small></>} onClose={onClose} wide>
      {!evs.length ? <p className="eh-empty">이 달에 잡힌 일정이 없습니다. 일정판의 칸을 눌러 넣어 주세요.</p> : (
        <>
          <div className="eh-tl">
            <div className="ax"><span />{[1, 8, 15, 22, n].map((d) => <i key={d} style={{ left: pos(`${k}-${pad(d)}`) }}>{d}일</i>)}</div>
            {k === today.slice(0, 7) && <div className="today" style={{ left: `calc(130px + (100% - 140px) * ${(+today.slice(8, 10) - 1) / Math.max(1, n - 1)})` }} />}
            {rows.map((r) => (
              <div key={r.id} className="lane"><b title={r.title}>{r.title}</b>
                <div className="track">{evs.filter((e) => e.row === r.id).map((e) => (
                  <button key={e.id} type="button" className={`mk ${tone(e)}`} style={{ left: pos(e.date) }} onClick={() => onPick(e)} title={`${md(e.date)} ${e.title}`}>{+e.date.slice(8, 10)}</button>
                ))}</div>
              </div>
            ))}
          </div>
          <ul className="eh-tll">{evs.map((e) => (
            <li key={e.id}><button type="button" onClick={() => onPick(e)}><span className={`c ${tone(e)}`} /><b>{md(e.date)}</b> {plan.rows.find((r) => r.id === e.row)?.title} · {e.title}</button>
              <span className={`dd ${tone(e) === "x" ? "r" : tone(e) === "s" ? "o" : e.done ? "g" : "n"}`}>{e.done ? "완료" : dText(dd(today, e.date))}</span></li>
          ))}</ul>
        </>
      )}
    </Dlg>
  );
}

function BoardDlg({ board, lastInjury, pending, onClose, onSave }: { board: Board; lastInjury: string; pending: boolean; onClose: () => void; onSave: (b: Board) => void }) {
  const [v, setV] = useState(board);
  return (
    <Dlg title="안전 현황판 편집" onClose={onClose}>
      <form className="eh-form" onSubmit={(e) => { e.preventDefault(); onSave(v); }}>
        <label>마지막 재해일<input type="date" value={v.lastAccident} onChange={(e) => setV({ ...v, lastAccident: e.target.value })} />
          <small>{lastInjury ? `산재 처리 대장의 마지막 재해일 ${lastInjury} — 비워 두면 이 날짜를 씁니다` : "산재 처리 대장에 기록이 없어 여기 넣은 날짜로 셉니다"}</small></label>
        <label>목표 일수<input type="number" min={1} value={v.goal} onChange={(e) => setV({ ...v, goal: +e.target.value })} /></label>
        <label>안전 한마디<input type="text" value={v.slogan} onChange={(e) => setV({ ...v, slogan: e.target.value })} /></label>
        <label>한마디 설명<input type="text" value={v.sloganNote} onChange={(e) => setV({ ...v, sloganNote: e.target.value })} /></label>
        <div className="ac"><button className="eh-btn" disabled={pending}>저장</button></div>
      </form>
    </Dlg>
  );
}
