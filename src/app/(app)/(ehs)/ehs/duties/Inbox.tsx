"use client";
/** 업무 구분 › 할 일 (2026-12-24 시안 G 적용, 신호등 없음): 매일·매주·매월·분기·반기·매년 법정 할 일을 이번 기간 기준으로 보여 주고 체크.
 *  위반 우려(지난 기간 안 함)·기한 임박·법령 개정을 표시한다. 예시 할 일은 빼고 되살릴 수 있고, 직접 추가할 수 있다. */
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { CYCLES, type Cycle, GROUPS, groupName, lawOf, LAWS, lawUrl, type LawState, type Rule, type Todo } from "@/lib/안전보건/core";
import { ackLawAction, addTaskAction, checkLawsAction, removeTaskAction, saveLawOcAction, toggleTodoAction } from "../actions";

export interface Hire { name: string; dept: string; join: string; key: string; done: string }
export interface LawView { items: Record<string, LawState>; checkedAt: string; error: string; hasOc: boolean; envOc: boolean }

const dText = (n: number) => (n === 0 ? "오늘까지" : n > 0 ? `D-${n}` : `${-n}일 지남`);
const SEC: Record<Cycle, string> = { 매일: "날마다", 매주: "주마다", 매월: "달마다", 분기: "분기마다", 반기: "반기마다 (법정)", 매년: "해마다 (법정)" };

export default function Inbox({ todos, hidden, law, hires }: { todos: Todo[]; hidden: Rule[]; law: LawView; hires: Hire[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [only, setOnly] = useState(false);
  const [adding, setAdding] = useState(false);
  const run = (f: () => Promise<{ ok?: string; error?: string }>) => start(async () => { const r = await f(); setMsg(r); if (!r.error) router.refresh(); });
  useEffect(() => { if (msg?.ok) { const t = setTimeout(() => setMsg(null), 2500); return () => clearTimeout(t); } }, [msg]);

  const risk = todos.filter((t) => t.missed && t.rule.law && !t.done);
  const soon = todos.filter((t) => t.soon && !t.done);
  const changed = LAWS.filter((l) => { const s = law.items[l.key]; return s && s.seen && s.date !== s.seen; });
  const todayLeft = todos.filter((t) => t.rule.cycle === "매일" && !t.done);
  const show = (t: Todo) => !only || (!t.done && ((t.missed && t.rule.law) || t.soon || t.lawChanged));

  return (
    <div className="eh-inbox">
      {msg && <div className={`eh-msg ${msg.error ? "err" : "ok"}`} role="status">{msg.error ?? msg.ok}</div>}
      <div className="eh-strip">
        <div>위반 우려<b className="r">{risk.length}</b></div>
        <div>기한 임박<b className="o">{soon.length}</b></div>
        <div>오늘 남은 일<b>{todayLeft.length}</b></div>
        <div>법령 개정 확인<b className={changed.length ? "v" : ""}>{law.hasOc ? changed.length : "꺼짐"}</b></div>
        <span className="sp" />
        <span className="eh-seg" role="group" aria-label="거르기">
          <button type="button" className={!only ? "on" : ""} onClick={() => setOnly(false)}>전체 {todos.length}</button>
          <button type="button" className={only ? "on" : ""} onClick={() => setOnly(true)}>챙길 것만 {todos.filter((t) => !t.done && ((t.missed && t.rule.law) || t.soon || t.lawChanged)).length}</button>
        </span>
        <button type="button" className="eh-btn g" onClick={() => setAdding(!adding)}>{adding ? "닫기" : "+ 할 일 추가"}</button>
      </div>
      {adding && <AddForm pending={pending} onAdd={(v) => run(() => addTaskAction(v))} />}

      {CYCLES.map((c) => {
        const list = todos.filter((t) => t.rule.cycle === c);
        if (!list.length) return null;
        const vis = list.filter(show);
        return (
          <section key={c} className="eh-sec" aria-label={c}>
            <h3><span className="cy">{c}</span>{SEC[c]}<small>{list[0].period.label} · 완료 {list.filter((t) => t.done).length}/{list.length}</small></h3>
            {vis.length ? vis.map((t) => <Item key={t.rule.id} t={t} pending={pending} law={law}
              onToggle={() => run(() => toggleTodoAction(`${t.rule.id}|${t.period.key}`, !t.done))}
              onRemove={() => confirm(t.rule.custom ? `'${t.rule.task}'을(를) 지울까요?` : `'${t.rule.task}'을(를) 목록에서 뺄까요? (아래 '뺀 할 일'에서 되살릴 수 있습니다)`) && run(() => removeTaskAction(t.rule.id))}
              onAck={(k) => run(() => ackLawAction(k))} />) : <p className="eh-empty">챙길 것이 없습니다.</p>}
          </section>
        );
      })}

      <section className="eh-sec" aria-label="일이 생기면">
        <h3><span className="cy">수시</span>일이 생기면<small>입사자 채용 시 교육 (직원 명부에서 자동, 최근 60일 입사)</small></h3>
        {hires.length ? hires.map((h) => (
          <div key={h.key} className={`eh-it${h.done ? " done" : ""}`}>
            <input type="checkbox" checked={!!h.done} disabled={pending} aria-label={`${h.name} 채용 시 교육`} onChange={() => run(() => toggleTodoAction(h.key, !h.done))} />
            <div className="t"><b>{h.name} 채용 시 교육 8시간</b>
              <span className="meta"><i className="gp">4-2</i>{h.dept} · {h.join.replaceAll("-", ".")} 입사 · <a href={lawUrl(lawOf("oshRule")!)} target="_blank" rel="noreferrer">산업안전보건법 시행규칙 별표4</a>{h.done && <> · {h.done}</>}</span></div>
            {!h.done && <span className="flags"><span className="fl r">과태료 대상 (산안법 제175조)</span></span>}
          </div>
        )) : <p className="eh-empty">최근 60일 안에 입사한 사람이 없습니다.</p>}
      </section>

      <LawPanel law={law} pending={pending} run={run} />

      {hidden.length > 0 && (
        <details className="eh-hid"><summary>뺀 할 일 {hidden.length}개</summary>
          {hidden.map((r) => <div key={r.id} className="li"><span>{r.cycle} · {r.task}<em>{groupName(r.group)}</em></span><button type="button" className="eh-lnk" disabled={pending} onClick={() => run(() => removeTaskAction(r.id, true))}>되살리기</button></div>)}
        </details>
      )}
    </div>
  );
}

function Item({ t, pending, law, onToggle, onRemove, onAck }: { t: Todo; pending: boolean; law: LawView; onToggle: () => void; onRemove: () => void; onAck: (k: string) => void }) {
  const { rule: r, done } = t;
  const l = lawOf(r.law);
  const legalRisk = !done && t.missed && !!r.law;
  return (
    <div className={`eh-it${done ? " done" : ""}${legalRisk ? " risk" : ""}`}>
      <input type="checkbox" checked={!!done} disabled={pending} aria-label={r.task} onChange={onToggle} />
      <div className="t">
        <b>{r.task}</b>
        <span className="meta">
          <i className="gp">{r.group}</i>{groupName(r.group)}
          {r.how && <> · {r.how}</>}
          {" · "}{l ? <a href={lawUrl(l)} target="_blank" rel="noreferrer" title={law.items[l.key] ? `시행일 ${law.items[l.key].date}` : undefined}>{l.name}{r.article ? ` ${r.article}` : ""}</a> : <span className="own">{r.custom ? "직접 추가" : "사내 기준"}</span>}
          {done && <> · <b className="by">{done.by} {done.at.slice(5, 16).replace("-", ".")}</b></>}
        </span>
      </div>
      <span className="flags">
        {legalRisk && <span className="fl r" title={r.penalty}>위반 우려 · 지난 {t.missed!.label.split(" (")[0]} 기록 없음</span>}
        {!done && t.missed && !r.law && <span className="fl n">지난 기간 안 함</span>}
        {t.soon && !done && <span className="fl o">{dText(t.left)}</span>}
        {t.lawChanged && l && <span className="fl v">법령 개정 ({law.items[l.key].date.replace(/(\d{4})(\d{2})(\d{2})/, "$1.$2.$3")} 시행) <button type="button" onClick={() => onAck(l.key)} disabled={pending}>확인함</button></span>}
        {(legalRisk || (t.soon && !done)) && r.penalty && <span className="fl pen">{r.penalty}</span>}
        <button type="button" className="eh-lnk mut" disabled={pending} onClick={onRemove}>{r.custom ? "지우기" : "빼기"}</button>
      </span>
    </div>
  );
}

function AddForm({ pending, onAdd }: { pending: boolean; onAdd: (v: { group: string; cycle: string; task: string; how: string; due: string }) => void }) {
  const [v, setV] = useState({ group: "4-7", cycle: "매일", task: "", how: "", due: "" });
  return (
    <form className="eh-addt" onSubmit={(e) => { e.preventDefault(); onAdd(v); setV({ ...v, task: "", how: "", due: "" }); }}>
      <label>업무 구분<select value={v.group} onChange={(e) => setV({ ...v, group: e.target.value })}>{GROUPS.map((g) => <option key={g.no} value={g.no}>{g.no} {g.name}</option>)}</select></label>
      <label>주기<select value={v.cycle} onChange={(e) => setV({ ...v, cycle: e.target.value })}>{CYCLES.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="w">할 일<input type="text" required value={v.task} placeholder="예: 연삭기 덮개 상태 확인" onChange={(e) => setV({ ...v, task: e.target.value })} /></label>
      <label className="w">기준·방법<input type="text" value={v.how} placeholder="선택" onChange={(e) => setV({ ...v, how: e.target.value })} /></label>
      {v.cycle === "매년" && <label>마감 (월-일)<input type="text" value={v.due} placeholder="12-31" pattern="\d{2}-\d{2}" onChange={(e) => setV({ ...v, due: e.target.value })} /></label>}
      <button className="eh-btn" disabled={pending || !v.task.trim()}>추가</button>
    </form>
  );
}

function LawPanel({ law, pending, run }: { law: LawView; pending: boolean; run: (f: () => Promise<{ ok?: string; error?: string }>) => void }) {
  const [oc, setOc] = useState("");
  return (
    <section className="eh-law" aria-label="법령 개정 확인">
      <h3>법령 개정 확인<small>근거 법령 {LAWS.length}개의 시행일을 국가법령정보센터에서 하루 한 번 받아, 바뀌면 그 법을 근거로 하는 할 일에 &apos;법령 개정&apos;을 띄웁니다. 개정 내용을 보고 할 일·주기를 고친 뒤 [확인함]을 누르세요.</small></h3>
      {!law.hasOc ? (
        <form className="eh-oc" onSubmit={(e) => { e.preventDefault(); run(() => saveLawOcAction(oc)); }}>
          <p>자동 확인이 <b>꺼져 있습니다</b>. 국가법령정보센터 Open API(open.law.go.kr)에서 무료로 신청한 <b>인증키(OC, 가입한 이메일의 @ 앞 아이디)</b>를 넣으면 켜집니다.</p>
          <input type="text" value={oc} placeholder="OC 인증키" onChange={(e) => setOc(e.target.value)} aria-label="OC 인증키" />
          <button className="eh-btn" disabled={pending || !oc.trim()}>저장하고 확인</button>
        </form>
      ) : (
        <>
          <div className="eh-lawl">
            {LAWS.map((l) => {
              const s = law.items[l.key], ch = s && s.seen && s.date !== s.seen;
              return (
                <div key={l.key} className={`li${ch ? " ch" : ""}`}>
                  <span><a href={lawUrl(l)} target="_blank" rel="noreferrer">{l.name}</a><em>{s ? `시행 ${s.date.replace(/(\d{4})(\d{2})(\d{2})/, "$1.$2.$3")}${ch ? ` (확인한 것 ${s.seen.replace(/(\d{4})(\d{2})(\d{2})/, "$1.$2.$3")})` : ""}` : "아직 못 받음"}</em></span>
                  {ch ? <button type="button" className="eh-btn" disabled={pending} onClick={() => run(() => ackLawAction(l.key))}>개정 확인함</button> : <span className="dd g">{s ? "변동 없음" : "—"}</span>}
                </div>
              );
            })}
          </div>
          <p className="tip">마지막 확인 {law.checkedAt ? law.checkedAt.slice(0, 16).replace("T", " ") : "없음"}{law.envOc ? " · 인증키: 서버 환경변수" : ""} <button type="button" className="eh-lnk" disabled={pending} onClick={() => run(checkLawsAction)}>지금 다시 확인</button></p>
          {law.error && <p className="eh-msg err">{law.error}</p>}
        </>
      )}
    </section>
  );
}
