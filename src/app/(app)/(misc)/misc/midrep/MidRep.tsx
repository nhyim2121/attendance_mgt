"use client";
/** 업무 중간 보고 (2026-12-22, 시안 3-I 적용 · 결재란 없음)
 *  - 왼쪽: 이번 보고에 넣을 업무 고르기(주간업무일지 카드) · 업무별 상태·진행률·한 줄 요약·문제·결정 요청 고치기
 *  - 오른쪽: ① 종합표 + 결정 모음 (A4 한 장) ② 업무 일정표 (시안 M) ③ 업무별 한 장씩 (업무 하나 = A4 한 장)
 *  - 인쇄: 위 세 가지 중 고른 것만, 장마다 A4 세로 한 장 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { WorkGantt } from "@/components/기타/WorkGantt";
import { ddayText, LIGHT_COLOR, LIGHT_ORDER, LIGHT_TEXT, LIGHTS, lines, md, MID_TO, type MidItem, type MidRep, type MidTo, optList, type Track } from "@/lib/기타/midrep";
import type { DayNote } from "@/lib/기타/weekly";
import { saveMidRep } from "../actions";

type Res = { ok?: string; error?: string } | null;
type Tab = "sum" | "gantt" | "each";
const dayKr = (d: string) => `${d.slice(0, 4)}년 ${+d.slice(5, 7)}월 ${+d.slice(8, 10)}일(${"일월화수목금토"[new Date(`${d}T00:00:00Z`).getUTCDay()]})`;

export default function MidRepView({ today, rep0, last, past, daily }: { today: string; rep0: MidRep; last: MidRep | null; past: { day: string; n: number }[]; daily: DayNote[] }) {
  const router = useRouter();
  const [rep, setRep] = useState<MidRep>(rep0);
  const [sel, setSel] = useState(rep0.items.find((i) => i.on)?.key ?? rep0.items[0]?.key ?? "");
  const [tab, setTab] = useState<Tab>("sum");
  const [prn, setPrn] = useState({ sum: true, gantt: false, each: true });
  const [res, setRes] = useState<Res>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const touch = () => { setDirty(true); setRes(null); };
  const upd = (key: string, patch: Partial<MidItem>) => { setRep((r) => ({ ...r, items: r.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) })); touch(); };
  const save = () => start(async () => { const r = await saveMidRep(rep); setRes(r); if (r?.ok) { setDirty(false); router.refresh(); } });
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); save(); } };
    window.addEventListener("beforeunload", warn); window.addEventListener("keydown", key);
    return () => { window.removeEventListener("beforeunload", warn); window.removeEventListener("keydown", key); };
  });

  const on = useMemo(() => rep.items.filter((i) => i.on).sort((a, b) => (Number(!!b.ask) - Number(!!a.ask)) || LIGHT_ORDER[a.light] - LIGHT_ORDER[b.light]), [rep.items]);
  const asks = on.filter((i) => i.ask).sort((a, b) => a.askDue.localeCompare(b.askDue, undefined, { numeric: true }));
  const tracks: Track[] = on.map((i) => ({ key: i.key, cardId: i.cardId, title: i.title, sec: i.sec, start: i.start, due: i.due, pct: i.pct, light: i.light, ask: i.ask }));
  const it = rep.items.find((i) => i.key === sel);
  const sub = `관리팀 ${rep.name} → ${MID_TO[rep.to]} · ${dayKr(rep.day)}${last ? ` · 지난 보고 ${md(last.day)} 이후` : " · 첫 보고"}`;
  const pg = (k: Tab) => `mr-pg${tab === k ? "" : " scr-off"}${prn[k] ? "" : " prn-off"}`;

  return (
    <div className="mr">
      <div className="mr-bar noprint">
        <div className="u-tabs">
          {([["sum", "📋 종합표"], ["gantt", "📅 일정표"], ["each", `📄 업무별 한 장씩 (${on.length}장)`]] as const).map(([k, t]) => <button key={k} type="button" className={`tab${tab === k ? " on" : ""}`} onClick={() => setTab(k)}>{t}</button>)}
        </div>
        <span className="sp" />
        <span className="mr-prn">인쇄할 것:
          {([["sum", "종합표"], ["gantt", "일정표"], ["each", "업무별"]] as const).map(([k, t]) => <label key={k}><input type="checkbox" checked={prn[k]} onChange={(e) => setPrn((p) => ({ ...p, [k]: e.target.checked }))} />{t}</label>)}
        </span>
        <button type="button" className="fd-btn" onClick={() => window.print()}>🖨 인쇄·PDF</button>
        <button type="button" className="fd-btn pri" onClick={save} disabled={pending}>{pending ? "저장 중…" : dirty ? "💾 저장 (Ctrl+S)" : "💾 저장"}</button>
        {res && <span className={res.ok ? "fd-ok" : "fd-err"}>{res.ok ?? res.error}</span>}
      </div>

      <div className="mr-wrap">
        <aside className="mr-side noprint">
          <h3>📋 이번 보고에 넣을 업무</h3>
          <div className="mr-pick">{(Object.keys(MID_TO) as MidTo[]).map((k) => <button key={k} type="button" className={rep.to === k ? "on" : ""} onClick={() => { setRep((r) => ({ ...r, to: k })); touch(); }}>{MID_TO[k]}께</button>)}</div>
          <p className="muted">이번 주 주간업무일지 카드 {rep.items.length}건 · 체크한 것만 보고서에 들어갑니다. <Link href="/misc/weekly">카드 고치기 ›</Link></p>
          <div className="mr-list">
            {rep.items.map((i) => (
              <div key={i.key} className={`it${i.key === sel ? " sel" : ""}${i.on ? "" : " off"}`} onClick={() => setSel(i.key)}>
                <input type="checkbox" checked={i.on} onClick={(e) => e.stopPropagation()} onChange={(e) => upd(i.key, { on: e.target.checked })} />
                <span><b>{i.title}</b><small>{i.sec} · {i.pct}%{i.ask ? <em> · 결정 필요</em> : null}</small></span>
                <span className="lt" style={{ color: LIGHT_COLOR[i.light] }}>{LIGHT_TEXT[i.light].slice(0, 2)}</span>
              </div>
            ))}
            {!rep.items.length && <p className="muted">이번 주 업무 카드가 없습니다. <Link href="/misc/weekly">주간업무일지</Link>에 업무를 먼저 등록해 주세요.</p>}
          </div>
          {it && (
            <div className="mr-ed">
              <h4>✏️ {it.title}</h4>
              <div className="f2">
                <label>상태<select value={it.light} onChange={(e) => upd(it.key, { light: e.target.value as MidItem["light"] })}>{LIGHTS.map((l) => <option key={l} value={l}>{LIGHT_TEXT[l]}</option>)}</select></label>
                <label>진행률 {it.prev !== null ? `(지난 ${it.prev}%)` : ""}<input type="number" min={0} max={100} step={5} value={it.pct} onChange={(e) => upd(it.key, { pct: Math.max(0, Math.min(100, +e.target.value || 0)) })} /></label>
              </div>
              <label>한 줄 요약<input value={it.sum} placeholder="예: 계획서 초안 완료, 자부담 결정 대기" onChange={(e) => upd(it.key, { sum: e.target.value })} /></label>
              <label>지난 보고 이후 한 일 <small>(한 줄에 하나)</small><textarea rows={3} value={it.done} onChange={(e) => upd(it.key, { done: e.target.value })} /></label>
              <label>다음 할 일<textarea rows={2} value={it.next} onChange={(e) => upd(it.key, { next: e.target.value })} /></label>
              <label>문제·위험<input value={it.risk} onChange={(e) => upd(it.key, { risk: e.target.value })} /></label>
              <label>정해 주실 것 <small>(비우면 결정 필요 아님)</small><input value={it.ask} placeholder="예: 자부담 30%로 진행할지" onChange={(e) => upd(it.key, { ask: e.target.value })} /></label>
              <div className="f2">
                <label>결정 기한<input value={it.askDue} placeholder="12/29" onChange={(e) => upd(it.key, { askDue: e.target.value })} /></label>
                <label>선택지 <small>( / 로 나눔)</small><input value={it.opts} placeholder="진행 / 보류" onChange={(e) => upd(it.key, { opts: e.target.value })} /></label>
              </div>
            </div>
          )}
          <label className="mr-note">보고서 아래 덧붙일 말 (지난 보고 이후 달라진 것 등)<textarea rows={3} value={rep.note} onChange={(e) => { setRep((r) => ({ ...r, note: e.target.value })); touch(); }} /></label>
          {past.length > 0 && <div className="mr-past"><b>지난 보고</b>{past.map((p) => <Link key={p.day} href={`/misc/midrep?d=${p.day}`} className={p.day === rep.day ? "on" : ""}>{md(p.day)} <small>{p.n}건</small></Link>)}{rep.day !== today && <Link href="/misc/midrep">오늘 보고 쓰기 ›</Link>}</div>}
        </aside>

        <div className="mr-stage">
          {/* ① 종합표 + 결정 모음 */}
          <section className={pg("sum")}>
            <div className="mr-paper">
              <Head title="업무 진행 중간 보고" sub={sub} />
              <Strip items={on} />
              <table className="mr-tb">
                <thead><tr><th style={{ width: 26 }}>No</th><th style={{ width: "21%" }}>업무</th><th style={{ width: 62 }}>상태</th><th style={{ width: 78 }}>진행률</th><th>지난 보고 이후 · 다음 할 일</th><th style={{ width: "22%" }}>요청</th></tr></thead>
                <tbody>{on.map((i, n) => (
                  <tr key={i.key} className={i.ask ? "need" : ""} onClick={() => setSel(i.key)}>
                    <td className="c">{n + 1}</td>
                    <td><b>{i.title}</b><small>{i.sec}{i.due ? ` · ~${md(i.due)}` : ""}</small></td>
                    <td className="c"><LightTag l={i.light} /></td>
                    <td className="c"><b>{i.pct}%</b> <Delta i={i} /><span className="bar"><i style={{ width: `${i.pct}%`, background: LIGHT_COLOR[i.light] }} /></span></td>
                    <td>{i.sum || lines(i.done).slice(-2).join(", ") || "-"}{lines(i.next)[0] && <small>→ {lines(i.next).slice(0, 2).join(", ")}</small>}</td>
                    <td className={i.ask ? "ask" : "muted"}>{i.ask ? <>{i.ask}<small>⏰ {i.askDue ? `${i.askDue}까지` : "기한 미정"}</small></> : "없음"}</td>
                  </tr>
                ))}</tbody>
              </table>
              {asks.length > 0 && (
                <div className="mr-sec"><h4>결정 부탁드립니다 <small>({asks.length}건 · 기한 빠른 순)</small></h4>
                  <table className="mr-asks"><thead><tr><th style={{ width: "24%" }}>업무</th><th>정해 주실 것</th><th style={{ width: 62 }}>기한</th><th style={{ width: "28%" }}>결정</th></tr></thead>
                    <tbody>{asks.map((i) => <tr key={i.key}><td><b>{i.title}</b></td><td>{i.ask}{i.risk && <small>{i.risk}</small>}</td><td className="c dl">{i.askDue}</td><td className="chk">{(optList(i.opts).length ? optList(i.opts) : ["승인", "보류", "다시 검토"]).map((o) => <span key={o}>☐ {o}</span>)}</td></tr>)}</tbody></table>
                </div>
              )}
              {rep.note.trim() && <div className="mr-sec"><h4>덧붙이는 말</h4><div className="mr-box">{rep.note}</div></div>}
              <div className="mr-sec grow"><h4>의견</h4><div className="mr-box memo">(보고 받는 분 의견)</div></div>
              <Foot />
            </div>
          </section>

          {/* ② 업무 일정표 */}
          <section className={pg("gantt")}>
            <div className="mr-paper">
              <Head title="업무 일정표" sub={sub} />
              <Strip items={on} />
              <WorkGantt tracks={tracks} today={today} side="ask" empty="보고에 넣은 업무가 없습니다." />
              <div className="mr-sec grow"><h4>의견</h4><div className="mr-box memo">(보고 받는 분 의견)</div></div>
              <Foot />
            </div>
          </section>

          {/* ③ 업무별 한 장씩 */}
          <div className={pg("each")}>
            {on.map((i, n) => <ItemPage key={i.key} i={i} n={n + 1} total={on.length} sub={sub} today={today} notes={daily.filter((d) => d.card === i.cardId)} />)}
            {!on.length && <p className="muted">보고에 넣은 업무가 없습니다.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function Head({ title, sub }: { title: string; sub: string }) {
  return <div className="mr-head"><div className="t">{title}</div><div className="s">{sub}</div></div>;
}
function Foot() { return <div className="mr-foot"><span>주간업무일지 카드에서 작성 · 진행률 ▲ = 지난 보고 대비</span><span>관리팀</span></div>; }
function LightTag({ l }: { l: MidItem["light"] }) { return <span className={`mr-tag ${l}`}>{LIGHT_TEXT[l]}</span>; }
function Delta({ i }: { i: MidItem }) {
  if (i.prev === null) return <span className="mr-d new">새로</span>;
  const d = i.pct - i.prev;
  return d > 0 ? <span className="mr-d up">▲{d}</span> : d < 0 ? <span className="mr-d dn">▼{-d}</span> : <span className="mr-d">그대로</span>;
}
function Strip({ items }: { items: MidItem[] }) {
  const c = (l: MidItem["light"]) => items.filter((i) => i.light === l).length;
  return (
    <div className="mr-strip">
      <div><span>보고 업무</span><b>{items.length}건</b></div>
      <div><span>🟢 순조</span><b className="g">{c("g")}</b></div>
      <div><span>🟠 주의</span><b className="o">{c("o")}</b></div>
      <div><span>🔴 지연</span><b className="r">{c("r")}</b></div>
      <div><span>✅ 끝남 · ⏸ 보류</span><b className="k">{c("done") + c("hold")}</b></div>
      <div className="need"><span>🙋 결정 필요</span><b>{items.filter((i) => i.ask).length}건</b></div>
    </div>
  );
}

/** 업무 하나 = A4 한 장 */
function ItemPage({ i, n, total, sub, today, notes }: { i: MidItem; n: number; total: number; sub: string; today: string; notes: DayNote[] }) {
  const done = lines(i.done), next = lines(i.next);
  return (
    <section className="mr-paper one">
      <div className="mr-head"><div className="t sm">업무 중간 보고 <small>{n} / {total}</small></div><div className="s">{sub}</div></div>
      <div className="mr-band" style={{ ["--c" as string]: LIGHT_COLOR[i.light] }}>
        <div><small>{i.sec}</small><h2>{i.title}</h2></div><LightTag l={i.light} />
      </div>
      <div className="mr-one"><small>한 줄 요약</small>{i.sum || done.at(-1) || "-"}</div>
      <div className="mr-kpi">
        <div><span>진행률</span><b>{i.pct}<small>%</small></b> <Delta i={i} /><span className="bar"><i style={{ width: `${i.pct}%`, background: LIGHT_COLOR[i.light] }} /></span></div>
        <div><span>기한</span><b>{i.due ? md(i.due) : "-"}</b><small className={i.due && i.due < today ? "late" : ""}>{ddayText(today, i.due)}</small></div>
        <div><span>시작</span><b>{md(i.start) || "-"}</b><small>{i.prev !== null ? `지난 보고 ${i.prev}%` : "첫 보고"}</small></div>
        <div className={i.ask ? "need" : ""}><span>결정 필요</span><b>{i.ask ? (i.askDue || "있음") : "없음"}</b><small>{i.ask ? "아래 참고" : ""}</small></div>
      </div>
      <div className="mr-sec"><h4>일정</h4>
        <WorkGantt tracks={[{ key: i.key, cardId: i.cardId, title: i.title, sec: i.sec, start: i.start, due: i.due, pct: i.pct, light: i.light }]} today={today} side="none" sort={false} />
      </div>
      <div className="mr-two">
        <div className="mr-sec"><h4>지난 보고 이후 한 일</h4><div className="mr-box">{done.length ? <ul>{done.map((l, k) => <li key={k}>{l}</li>)}</ul> : "-"}</div></div>
        <div className="mr-sec"><h4>앞으로 할 일</h4><div className="mr-box">{next.length ? <ul>{next.map((l, k) => <li key={k}>{l}</li>)}</ul> : "-"}</div></div>
      </div>
      {notes.length > 0 && <div className="mr-sec"><h4>이번 주 진행 기록</h4><div className="mr-box notes">{notes.slice(-8).map((d) => <div key={d.id}><b>{md(d.day)}</b> {d.text}</div>)}</div></div>}
      <div className="mr-sec"><h4>문제·위험</h4><div className="mr-box">{i.risk || "특이사항 없음"}</div></div>
      {i.ask && (
        <div className="mr-sec"><h4 className="red">결정 부탁드립니다</h4>
          <div className="mr-askbox"><div><b>Q. {i.ask}</b>{i.askDue && <small>⏰ {i.askDue}까지</small>}</div>
            <div className="chk">{(optList(i.opts).length ? optList(i.opts) : ["승인", "보류", "다시 검토"]).map((o) => <span key={o}>☐ {o}</span>)}</div></div>
        </div>
      )}
      <div className="mr-sec grow"><h4>의견</h4><div className="mr-box memo">(보고 받는 분 의견)</div></div>
      <Foot />
    </section>
  );
}
