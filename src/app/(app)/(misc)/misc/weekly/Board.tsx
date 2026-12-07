"use client";
/** 주간업무일지 카드 보드 (2026-12-07, 시안 B+C 적용)
 *  - 가운데: 카드 보드 (진행중 · 완료 · 보류/취소), 카드를 끌어서 상태 이동, 구분(업무분장) 칩으로 걸러 보기
 *  - 위: 한 줄 기록 → 고른 카드의 '이번 주 한 일'에 붙고 요일 띠(월~금)에도 남는다
 *  - 업무 등록: 아무렇게나 써도 정리(lib/기타/weekly tidy)해서 제목·줄·구분·기한을 채운다
 *  - 카드 상세: 기한·진행률은 사이트에서 모은 행정절차·일정(입찰·지원사업·업무협조·대장 기한·개인일정)을 검색해 고르거나 절차 단계를 누른다
 *  - 오른쪽: 월 캘린더 (개인일정 + 카드 기한 + 절차 마감), 날짜를 눌러 일정 넣기
 *  - 인쇄·PDF: '주간업무보고_관리팀' 양식 (전주 주요 업무 · 금주 주요 업무 · 비고) */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { occurrences, type Plan, PLAN_COLOR, PLAN_KINDS } from "@/lib/기타/work";
import {
  blankCard, type DayNote, draftFromText, findDue, guessStep, procOf, type ProcHit, reportCols, SEC_COLORS, tidyLines,
  type WCard, type WkCfg, WSTATUS, type WStatus, weekSpan,
} from "@/lib/기타/weekly";
import { addDays, daysBetween } from "@/lib/time";
import { quickPlan, removeWeek, saveBoard, saveWeeklyCfg, togglePlanDone } from "../actions";

type Res = { ok?: string; error?: string } | null;
const rid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
const DOW = ["월", "화", "수", "목", "금", "토", "일"];
const ST_ICON: Record<WStatus, string> = { 진행중: "🔵", 완료: "✅", "보류/취소": "⏸" };
const dday = (today: string, d: string) => { const n = daysBetween(today, d); return n < 0 ? `${-n}일 지남` : n === 0 ? "오늘" : `D-${n}`; };
const words = (s: string) => s.replace(/[()「」『』\[\]·,_]/g, " ").split(/\s+/).filter((w) => w.length >= 2 && !/^\d+$/.test(w) && !/^20\d\d년?$/.test(w));

export interface BoardProps {
  monday: string; title: string; range: string; name: string; today: string;
  cards0: WCard[]; carried: number; daily0: DayNote[]; issue0: string; request0: string; remark0: string; saved: string;
  cfg0: WkCfg; hits: ProcHit[]; plans: Plan[];
}

export default function Board(p: BoardProps) {
  const { monday, today } = p;
  const router = useRouter();
  const [cards, setCards] = useState<WCard[]>(p.cards0);
  const [daily, setDaily] = useState<DayNote[]>(p.daily0);
  const [issue, setIssue] = useState(p.issue0), [request, setRequest] = useState(p.request0), [remark, setRemark] = useState(p.remark0);
  const [cfg, setCfg] = useState<WkCfg>(p.cfg0);
  const [dirty, setDirty] = useState(false);
  const [res, setRes] = useState<Res>(null);
  const [pending, start] = useTransition();
  const [open, setOpen] = useState<string | null>(null);      // 카드 상세
  const [adding, setAdding] = useState(false);                 // 업무 등록 창
  const [hide, setHide] = useState<string[]>([]);              // 걸러 낸 구분
  const [cfgOpen, setCfgOpen] = useState(false);
  const [drag, setDrag] = useState<string | null>(null);
  const [strip, setStrip] = useState(true);
  const secColor = (s: string) => SEC_COLORS[Math.max(0, cfg.secs.indexOf(s)) % SEC_COLORS.length] ?? "#475569";

  const touch = () => { setDirty(true); setRes(null); };
  const upd = (id: string, patch: Partial<WCard>) => { setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c))); touch(); };
  const save = () => start(async () => { const r = await saveBoard(monday, { cards, daily, issue, request, remark }); setRes(r); if (r?.ok) setDirty(false); });
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); save(); } };
    window.addEventListener("beforeunload", warn); window.addEventListener("keydown", key);
    return () => { window.removeEventListener("beforeunload", warn); window.removeEventListener("keydown", key); };
  });

  // 한 줄 기록
  const [qCard, setQCard] = useState<string>(""), [qText, setQText] = useState("");
  const dayOf = today >= monday && today <= addDays(monday, 4) ? today : today > addDays(monday, 4) ? addDays(monday, 4) : monday;
  const [qDay, setQDay] = useState(dayOf);
  const qPreview = qText.trim() ? tidyLines(qText) : [];
  const addLine = () => {
    if (!qPreview.length) return;
    let cid = qCard;
    if (!cid) { // 새 업무로
      const d = draftFromText(qText, cfg.secs, +monday.slice(0, 4));
      const c: WCard = { ...blankCard(rid(), d.sec), title: d.title, status: d.status, due: d.due, done: d.future ? [] : d.lines.length ? d.lines : d.status === "완료" ? [] : qPreview, next: d.future ? (d.lines.length ? d.lines : qPreview) : [] };
      const s = guessStep(c.sec, `${c.title} ${d.lines.join(" ")}`); if (s) { c.step = s.label; c.pct = s.pct; }
      setCards((cs) => [...cs, c]); cid = c.id;
    } else {
      setCards((cs) => cs.map((c) => (c.id === cid ? { ...c, done: [...c.done, ...qPreview.filter((l) => !c.done.includes(l))] } : c)));
    }
    setDaily((ds) => [...ds, ...qPreview.map((t) => ({ id: rid(), day: qDay, text: t, card: cid }))]);
    setQText(""); touch();
  };

  const shown = cards.filter((c) => !hide.includes(c.sec));
  const cur = cards.find((c) => c.id === open) ?? null;
  const total = cards.filter((c) => c.title.trim());
  const avg = total.length ? Math.round(total.reduce((t, c) => t + (c.status === "완료" ? 100 : c.pct), 0) / total.length) : 0;
  const week = Array.from({ length: 5 }, (_, i) => addDays(monday, i));
  const plansOn = (d: string) => p.plans.flatMap((pl) => occurrences(pl, d, d)).filter((h) => h.p.kind !== "개인" || true);

  return (
    <div className="wb">
      <div className="wb-main noprint">
        {/* 위: 주 정보 + 한 줄 기록 */}
        <div className="wb-head">
          <div className="wb-q">
            <select value={qDay} onChange={(e) => setQDay(e.target.value)} aria-label="요일">{week.map((d, i) => <option key={d} value={d}>{DOW[i]} {md(d)}</option>)}</select>
            <select value={qCard} onChange={(e) => setQCard(e.target.value)} aria-label="붙일 업무" className="wb-qc">
              <option value="">＋ 새 업무로 등록</option>
              {cfg.secs.map((s) => { const cs = cards.filter((c) => c.sec === s && c.title); return cs.length ? <optgroup key={s} label={s}>{cs.map((c) => <option key={c.id} value={c.id}>{c.title.slice(0, 40)}</option>)}</optgroup> : null; })}
            </select>
            <input value={qText} onChange={(e) => setQText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); addLine(); } }}
              placeholder="오늘 한 일을 편하게 한 줄로 → Enter (예: 11월 매출계산서 발행했습니다)" />
            <button type="button" className="fd-btn pri" onClick={addLine} disabled={!qPreview.length}>기록</button>
          </div>
          {qPreview.length > 0 && <p className="wb-prev">정리되어 들어갈 내용 ▸ {qPreview.map((l, i) => <b key={i}>{l}</b>)}</p>}
        </div>

        <button type="button" className="wb-fold" onClick={() => setStrip(!strip)}>{strip ? "▾" : "▸"} 요일별 기록 <small>한 줄 기록 · 개인일정</small></button>
        {strip && (
          <div className="wb-strip">
            {week.map((d, i) => (
              <div key={d} className={`wb-day${d === today ? " today" : ""}`}>
                <h5>{DOW[i]} <small>{md(d)}{d === today ? " · 오늘" : ""}</small></h5>
                {daily.filter((n) => n.day === d).map((n) => (
                  <div key={n.id} className="wb-note" title={cards.find((c) => c.id === n.card)?.title}>{n.text}
                    <button type="button" aria-label="기록 지우기" onClick={() => { setDaily((ds) => ds.filter((x) => x.id !== n.id)); touch(); }}>✕</button></div>
                ))}
                {plansOn(d).map((h) => <div key={`${h.p.id}${d}`} className="wb-note auto" style={{ borderColor: PLAN_COLOR[h.p.kind] }}>📅 {h.p.from && `${h.p.from} `}{h.p.title}</div>)}
              </div>
            ))}
          </div>
        )}

        {/* 구분(업무분장) 거르기 + 설정 */}
        <div className="wb-tools">
          <span className="wb-lbl">구분</span>
          {cfg.secs.map((s) => (
            <label key={s} className={`wb-chip${hide.includes(s) ? "" : " on"}`} style={{ ["--c" as string]: secColor(s) }}>
              <input type="checkbox" checked={!hide.includes(s)} onChange={() => setHide((h) => (h.includes(s) ? h.filter((x) => x !== s) : [...h, s]))} />{s}
              <em>{cards.filter((c) => c.sec === s && c.title).length}</em>
            </label>
          ))}
          <button type="button" className="fd-btn sm" onClick={() => setCfgOpen(!cfgOpen)}>⚙ 구분·보고서 설정</button>
          <span className="sp" />
          <span className="muted">업무 {total.length}건 · 평균 진행률 <b>{avg}%</b></span>
          <button type="button" className="fd-btn pri" onClick={() => setAdding(true)}>＋ 업무 등록</button>
        </div>
        {cfgOpen && <CfgPanel cfg={cfg} onSave={(c) => start(async () => { const r = await saveWeeklyCfg(c); setRes(r); if (r?.ok) { setCfg(c); setCfgOpen(false); } })} onClose={() => setCfgOpen(false)} used={cards.map((c) => c.sec)} />}
        {p.carried > 0 && !p.saved && <p className="wk-carry">📥 지난주 진행중 업무 <b>{p.carried}건</b>을 이어받았습니다. 지난주에 적은 &lsquo;다음 주 할 일&rsquo;은 카드의 회색 줄로 들어가 있어요 — 한 일은 ✔를 누르세요.</p>}

        {/* 카드 보드 */}
        <div className="wb-board">
          {WSTATUS.map((st) => {
            const list = shown.filter((c) => c.status === st);
            return (
              <div key={st} className={`wb-col${drag ? " drop" : ""}`} onDragOver={(e) => e.preventDefault()}
                onDrop={() => { if (drag) upd(drag, { status: st, ...(st === "완료" ? { pct: 100 } : {}) }); setDrag(null); }}>
                <h4>{ST_ICON[st]} {st} <span>{list.length}</span></h4>
                <p className="wb-hint">{st === "진행중" ? "보고서: 한 일 → 전주, 다음 주 할 일 → 금주" : st === "완료" ? "보고서: 전주 주요 업무에만" : "보고서에 안 나감 (비고에 적으세요)"}</p>
                {list.map((c) => <Card key={c.id} c={c} color={secColor(c.sec)} today={today} onOpen={() => setOpen(c.id)} onDrag={() => setDrag(c.id)}
                  onCheck={(l) => upd(c.id, { plan: c.plan.filter((x) => x !== l), done: [...c.done, l] })} />)}
                {st === "진행중" && <button type="button" className="wb-add" onClick={() => setAdding(true)}>＋ 업무 등록</button>}
              </div>
            );
          })}
        </div>

        <div className="wb-foot">
          <label>📝 비고 <small>보고서 비고 칸 (일정·인원 현황 등)</small><textarea rows={5} value={remark} onChange={(e) => { setRemark(e.target.value); touch(); }} placeholder={"예) OO대학교 계약학과\n2027년~ 진행\n26.10.27~ 합격자발표"} /></label>
          <label>🚩 문제점·이슈<textarea rows={5} value={issue} onChange={(e) => { setIssue(e.target.value); touch(); }} placeholder="막힌 일, 결정이 필요한 것 (보고서에는 안 나감)" /></label>
          <label>🙋 건의·협조 요청<textarea rows={5} value={request} onChange={(e) => { setRequest(e.target.value); touch(); }} placeholder="다른 부서·윗선에 요청할 것 (보고서에는 안 나감)" /></label>
        </div>
        {res?.error && <p className="fd-err">{res.error}</p>}{res?.ok && <p className="u-okmsg">{res.ok}</p>}
        <div className="fd-btns wk-save">
          <span className="muted">{dirty ? "● 저장 안 한 내용이 있습니다 (Ctrl+S)" : p.saved ? `마지막 저장 ${p.saved.slice(5, 16)}` : ""}</span>
          {p.saved && <button type="button" className="fd-btn" onClick={() => { if (confirm(`${p.title} 일지를 지울까요?`)) start(() => removeWeek(monday)); }}>지우기</button>}
          <button type="button" className="fd-btn" onClick={() => window.print()}>🖨 인쇄·PDF</button>
          <button type="button" className="fd-btn pri" disabled={pending} onClick={save}>{pending ? "저장하는 중…" : "💾 저장"}</button>
        </div>
      </div>

      {/* 오른쪽: 캘린더 */}
      <aside className="wb-side noprint">
        <Calendar today={today} monday={monday} plans={p.plans} cards={cards} hits={p.hits} onAdd={(d, t, k, f) => start(async () => { const r = await quickPlan(d, t, k, f); setRes(r); if (r?.ok) router.refresh(); })}
          onToggle={(id, s) => start(async () => { await togglePlanDone(id, s); router.refresh(); })} pending={pending} />
      </aside>

      {adding && <AddCard secs={cfg.secs} year={+monday.slice(0, 4)} color={secColor} onClose={() => setAdding(false)}
        onAdd={(c) => { setCards((cs) => [...cs, c]); touch(); setAdding(false); setOpen(c.id); }} />}
      {cur && <Detail c={cur} secs={cfg.secs} color={secColor} hits={p.hits} today={today} onChange={(patch) => upd(cur.id, patch)} onClose={() => setOpen(null)}
        onDelete={() => { if (confirm(`'${cur.title || "이 업무"}' 카드를 지울까요?`)) { setCards((cs) => cs.filter((x) => x.id !== cur.id)); setDaily((ds) => ds.filter((d) => d.card !== cur.id)); setOpen(null); touch(); } }} />}

      <Report cfg={cfg} monday={monday} cards={cards} remark={remark} />
    </div>
  );
}

/** 보드의 카드 한 장 */
function Card({ c, color, today, onOpen, onDrag, onCheck }: { c: WCard; color: string; today: string; onOpen: () => void; onDrag: () => void; onCheck: (l: string) => void }) {
  const pct = c.status === "완료" ? 100 : c.pct;
  const late = c.status === "진행중" && c.due && c.due < today;
  return (
    <div className={`wb-card${late ? " late" : ""}`} draggable onDragStart={onDrag} onClick={onOpen} style={{ ["--c" as string]: color }}>
      <div className="wb-ct"><span className="wb-tag">{c.sec}</span>{c.step && <span className="wb-step">{c.step}</span>}</div>
      <b>{c.title || "(업무명 없음)"}</b>
      {c.plan.length > 0 && <ul className="plan">{c.plan.map((l, i) => <li key={i}><button type="button" title="한 일로 옮기기" onClick={(e) => { e.stopPropagation(); onCheck(l); }}>✔</button>{l}</li>)}</ul>}
      {c.done.length > 0 && <ul>{c.done.map((l, i) => <li key={i}>{l}</li>)}</ul>}
      {c.next.length > 0 && <ul className="next">{c.next.map((l, i) => <li key={i}>{l}</li>)}</ul>}
      {c.status !== "보류/취소" && <div className="wb-bar"><i style={{ width: `${pct}%` }} className={pct >= 100 ? "full" : ""} /></div>}
      <div className="wb-cf">{c.due && <span className={late ? "late" : ""}>📅 {md(c.due)} · {dday(today, c.due)}</span>}<span className="sp" />{c.status !== "보류/취소" && <span>{pct}%</span>}</div>
    </div>
  );
}

/** 구분 칩 (업무분장별 하나 고르기) */
function SecPick({ secs, value, onChange, color }: { secs: string[]; value: string; onChange: (s: string) => void; color: (s: string) => string }) {
  return (
    <div className="wb-secs" role="radiogroup" aria-label="구분">
      {secs.map((s) => <button key={s} type="button" role="radio" aria-checked={value === s} className={value === s ? "on" : ""} style={{ ["--c" as string]: color(s) }} onClick={() => onChange(s)}>{s}</button>)}
    </div>
  );
}

/** 업무 등록: 막 쓴 글 → 정리 미리보기 → 등록 */
function AddCard({ secs, year, color, onClose, onAdd }: { secs: string[]; year: number; color: (s: string) => string; onClose: () => void; onAdd: (c: WCard) => void }) {
  const [raw, setRaw] = useState("");
  const d = useMemo(() => draftFromText(raw, secs, year), [raw, secs, year]);
  const [sec, setSec] = useState<string | null>(null), [status, setStatus] = useState<WStatus | null>(null), [kind, setKind] = useState<"done" | "next" | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const S = sec ?? d.sec, ST = status ?? d.status, K = kind ?? (d.future ? "next" : "done"), T = title ?? d.title;
  const step = guessStep(S, `${T} ${d.lines.join(" ")}`);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="wb-modal" onClick={onClose}>
      <div className="wb-dlg" onClick={(e) => e.stopPropagation()}>
        <div className="wb-dh"><b>＋ 업무 등록</b><span className="sp" /><button type="button" onClick={onClose} aria-label="닫기">✕</button></div>
        <label className="wb-f">편하게 적어 주세요 <small>첫 줄 = 업무명, 다음 줄부터 한 일·할 일. 말투·날짜는 알아서 정리합니다</small>
          <textarea ref={ref} rows={5} value={raw} onChange={(e) => setRaw(e.target.value)} placeholder={"예)\nOO발전 BFP 반출정비 입찰 건\n오늘 투찰 완료했고 1순위 나왔습니다. 12월 15일까지 적격심사 서류 내야 함"} /></label>
        {raw.trim() && (
          <div className="wb-draft">
            <p className="muted">✨ 정리 결과 — 고칠 곳이 있으면 바로 고치세요</p>
            <label className="wb-f">업무명<input value={T} onChange={(e) => setTitle(e.target.value)} /></label>
            <div className="wb-f">구분 <small>업무분장 · 글에서 짐작함</small><SecPick secs={secs} value={S} onChange={setSec} color={color} /></div>
            <div className="wb-row2">
              <div className="wb-f">상태<div className="wb-seg">{WSTATUS.map((s) => <button key={s} type="button" className={ST === s ? "on" : ""} onClick={() => setStatus(s)}>{s}</button>)}</div></div>
              <div className="wb-f">아래 줄은<div className="wb-seg"><button type="button" className={K === "done" ? "on" : ""} onClick={() => setKind("done")}>이번 주 한 일</button><button type="button" className={K === "next" ? "on" : ""} onClick={() => setKind("next")}>다음 주 할 일</button></div></div>
            </div>
            {d.lines.length > 0 && <ul className="wb-lines">{d.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
            <p className="muted">{d.due && <>📅 기한 {md(d.due)} · </>}{step ? <>절차 단계 <b>{step.label}</b> ({step.pct}%)</> : "기한·진행률은 등록 뒤 카드에서 찾아 고를 수 있어요"}</p>
          </div>
        )}
        <div className="fd-btns"><button type="button" className="fd-btn" onClick={onClose}>취소</button>
          <button type="button" className="fd-btn pri" disabled={!T.trim()} onClick={() => onAdd({
            ...blankCard(rid(), S), title: T.trim(), status: ST, due: d.due, done: K === "done" ? d.lines : [], next: K === "next" ? d.lines : [],
            pct: ST === "완료" ? 100 : step?.pct ?? 0, step: step?.label ?? "",
          })}>등록</button></div>
      </div>
    </div>
  );
}

/** 줄 목록 편집: 한 줄에 하나, [정리] 누르면 말투 정리 */
function Lines({ label, hint, value, onChange }: { label: string; hint?: string; value: string[]; onChange: (v: string[]) => void }) {
  const [txt, setTxt] = useState(value.join("\n"));
  useEffect(() => setTxt(value.join("\n")), [value]);
  const commit = (t: string) => onChange(t.split("\n").map((x) => x.trim()).filter(Boolean));
  return (
    <label className="wb-f">{label} {hint && <small>{hint}</small>}
      <textarea rows={Math.max(2, Math.min(7, txt.split("\n").length + 1))} value={txt} onChange={(e) => setTxt(e.target.value)} onBlur={() => commit(txt)} />
      <button type="button" className="fd-btn sm wb-tidy" onClick={() => { const l = tidyLines(txt); setTxt(l.join("\n")); onChange(l); }}>✨ 정리</button>
    </label>
  );
}

/** 카드 상세: 구분·상태·줄 + 기한·진행률 (행정절차 검색 · 절차 단계) */
function Detail({ c, secs, color, hits, today, onChange, onClose, onDelete }: {
  c: WCard; secs: string[]; color: (s: string) => string; hits: ProcHit[]; today: string; onChange: (p: Partial<WCard>) => void; onClose: () => void; onDelete: () => void;
}) {
  const [q, setQ] = useState("");
  const text = `${c.title} ${[...c.done, ...c.next, ...c.plan].join(" ")}`;
  const ranked = useMemo(() => {
    const ws = q.trim() ? words(q) : words(c.title);
    const t = q.trim().toLowerCase();
    return hits.map((h) => {
      const hay = `${h.title} ${h.from}`.toLowerCase();
      const score = t && hay.includes(t) ? 100 : ws.reduce((s, w) => s + (hay.includes(w.toLowerCase()) ? w.length : 0), 0);
      return { h, score };
    }).filter((x) => x.score > 0 || !q.trim()).sort((a, b) => b.score - a.score || a.h.due.localeCompare(b.h.due)).slice(0, q.trim() ? 30 : 12);
  }, [q, hits, c.title]);
  const steps = procOf(c.sec), guess = guessStep(c.sec, text);
  const auto = findDue(text, +today.slice(0, 4));
  return (
    <div className="wb-modal" onClick={onClose}>
      <div className="wb-dlg wide" onClick={(e) => e.stopPropagation()}>
        <div className="wb-dh"><b>카드 상세</b><span className="sp" /><button type="button" className="fd-btn sm danger" onClick={onDelete}>카드 지우기</button><button type="button" onClick={onClose} aria-label="닫기">✕</button></div>
        <div className="wb-dgrid">
          <div>
            <label className="wb-f">업무명 <small>보고서의 번호 줄</small><input value={c.title} onChange={(e) => onChange({ title: e.target.value })} /></label>
            <div className="wb-f">구분<SecPick secs={secs} value={c.sec} onChange={(s) => onChange({ sec: s, step: "" })} color={color} /></div>
            <div className="wb-f">상태<div className="wb-seg">{WSTATUS.map((s) => <button key={s} type="button" className={c.status === s ? "on" : ""} onClick={() => onChange({ status: s, ...(s === "완료" ? { pct: 100 } : {}) })}>{ST_ICON[s]} {s}</button>)}</div></div>
            {c.plan.length > 0 && <Lines label="이번 주 할 일" hint="지난주 계획 · 한 일은 아래로 옮기세요" value={c.plan} onChange={(v) => onChange({ plan: v })} />}
            <Lines label="이번 주 한 일" hint="→ 전주 주요 업무 (- 줄)" value={c.done} onChange={(v) => onChange({ done: v })} />
            <Lines label="다음 주 할 일" hint="→ 금주 주요 업무" value={c.next} onChange={(v) => onChange({ next: v })} />
            <label className="wb-f">메모 <small>보고서에는 안 나감</small><input value={c.memo} onChange={(e) => onChange({ memo: e.target.value })} /></label>
          </div>
          <div className="wb-proc">
            <div className="wb-f">기한 · 진행률
              <div className="wb-row2">
                <input type="date" value={c.due} onChange={(e) => onChange({ due: e.target.value })} />
                <input type="range" min={0} max={100} step={5} value={c.status === "완료" ? 100 : c.pct} onChange={(e) => onChange({ pct: +e.target.value, step: "" })} /><b>{c.status === "완료" ? 100 : c.pct}%</b>
              </div>
              {auto && auto !== c.due && <button type="button" className="fd-btn sm" onClick={() => onChange({ due: auto })}>글에 있는 날짜 {md(auto)}로</button>}
              {c.proc && <p className="muted">🔗 {c.proc} <button type="button" className="wb-x" onClick={() => onChange({ proc: "" })}>연결 끊기</button></p>}
            </div>
            <div className="wb-f">절차 단계 <small>{c.sec} · 누르면 진행률{guess ? ` · 글로 보면 '${guess.label}'` : ""}</small>
              <div className="wb-steps">{steps.map((s) => <button key={s.label} type="button" className={`${c.step === s.label ? "on" : ""}${guess?.label === s.label && c.step !== s.label ? " guess" : ""}`} onClick={() => onChange({ step: s.label, pct: s.pct, ...(s.pct >= 100 ? { status: "완료" as WStatus } : {}) })}>{s.label}<small>{s.pct}%</small></button>)}</div>
            </div>
            <div className="wb-f">관련 행정절차·일정 찾기 <small>입찰 · 지원사업 · 업무협조 · 대장 기한 · 개인일정에서 자동으로 모음</small>
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`검색 (비우면 '${words(c.title).slice(0, 2).join(" ") || "업무명"}'과 비슷한 것)`} />
              <ul className="wb-hits">
                {ranked.map(({ h }, i) => (
                  <li key={i}><button type="button" onClick={() => onChange({ due: h.due, proc: `${h.from} · ${h.title}`, ...(h.pct !== null ? { pct: h.pct, step: h.step } : {}) })}>
                    <span className="d">{md(h.due)}<small>{dday(today, h.due)}</small></span><span className="t"><b>{h.title}</b><small>{h.from}{h.step && ` · ${h.step}`}</small></span>{h.pct !== null && <span className="p">{h.pct}%</span>}
                  </button>{h.href && <Link href={h.href} target="_blank" title="원래 화면 열기">↗</Link>}</li>
                ))}
                {!ranked.length && <li className="muted">찾은 절차·일정이 없습니다.</li>}
              </ul>
            </div>
          </div>
        </div>
        <div className="fd-btns"><button type="button" className="fd-btn pri" onClick={onClose}>확인</button></div>
      </div>
    </div>
  );
}

/** 구분(업무분장) 목록 · 보고서 구분 칸 · 제목 */
function CfgPanel({ cfg, used, onSave, onClose }: { cfg: WkCfg; used: string[]; onSave: (c: WkCfg) => void; onClose: () => void }) {
  const [secs, setSecs] = useState(cfg.secs), [who, setWho] = useState(cfg.who), [title, setTitle] = useState(cfg.title), [nw, setNw] = useState("");
  const mv = (i: number, d: number) => setSecs((s) => { const a = [...s]; const j = i + d; if (j < 0 || j >= a.length) return s; [a[i], a[j]] = [a[j], a[i]]; return a; });
  return (
    <div className="wb-cfg">
      <div className="wb-f">구분 (업무분장) <small>보고서에 이 순서로 ▸ 제목이 나옵니다</small>
        <ul>{secs.map((s, i) => <li key={s}><span>{s}</span><button type="button" onClick={() => mv(i, -1)}>▲</button><button type="button" onClick={() => mv(i, 1)}>▼</button>
          <button type="button" disabled={used.includes(s)} title={used.includes(s) ? "카드가 있는 구분은 못 지웁니다" : "지우기"} onClick={() => setSecs(secs.filter((x) => x !== s))}>✕</button></li>)}</ul>
        <div className="wb-row2"><input value={nw} onChange={(e) => setNw(e.target.value)} placeholder="새 구분 (예: 품질·인증)" onKeyDown={(e) => { if (e.key === "Enter" && nw.trim()) { e.preventDefault(); setSecs([...secs, nw.trim()]); setNw(""); } }} />
          <button type="button" className="fd-btn sm" onClick={() => { if (nw.trim()) { setSecs([...secs, nw.trim()]); setNw(""); } }}>추가</button></div>
      </div>
      <div>
        <label className="wb-f">보고서 제목<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="2. 주간업무보고_관리팀" /></label>
        <label className="wb-f">구분 칸 <small>줄바꿈 가능 (예: 관리 / 홍길동)</small><textarea rows={2} value={who} onChange={(e) => setWho(e.target.value)} /></label>
        <div className="fd-btns"><button type="button" className="fd-btn" onClick={onClose}>닫기</button><button type="button" className="fd-btn pri" onClick={() => onSave({ secs, who, title })}>설정 저장</button></div>
      </div>
    </div>
  );
}

/** 오른쪽 월 캘린더: 개인일정 · 카드 기한 · 절차 마감. 날짜를 눌러 그날 목록과 일정 넣기 */
function Calendar({ today, monday, plans, cards, hits, onAdd, onToggle, pending }: {
  today: string; monday: string; plans: Plan[]; cards: WCard[]; hits: ProcHit[]; pending: boolean;
  onAdd: (day: string, title: string, kind: string, from: string) => void; onToggle: (id: string, start: string) => void;
}) {
  const [month, setMonth] = useState(addDays(monday, 3).slice(0, 7));
  const [sel, setSel] = useState(today);
  const [t, setT] = useState(""), [k, setK] = useState<string>("회의"), [f, setF] = useState("");
  const first = `${month}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const start = addDays(first, -lead);
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const end = days[41];
  const occ = useMemo(() => plans.flatMap((pl) => occurrences(pl, start, end)), [plans, start, end]);
  const item = (d: string) => ({
    plans: occ.filter((h) => h.day === d),
    dues: cards.filter((c) => c.due === d && c.title && c.status === "진행중"),
    hits: hits.filter((h) => h.due === d),
  });
  const shift = (n: number) => { const [y, m] = month.split("-").map(Number); const x = new Date(Date.UTC(y, m - 1 + n, 1)); setMonth(`${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, "0")}`); };
  const s = item(sel);
  return (
    <div className="wb-cal">
      <div className="wb-ch"><button type="button" onClick={() => shift(-1)}>‹</button><b>{+month.slice(0, 4)}년 {+month.slice(5)}월</b><button type="button" onClick={() => shift(1)}>›</button>
        <button type="button" className="fd-btn sm" onClick={() => { setMonth(today.slice(0, 7)); setSel(today); }}>오늘</button></div>
      <div className="wb-grid">
        {DOW.map((d) => <span key={d} className="h">{d}</span>)}
        {days.map((d) => {
          const it = item(d), inWeek = d >= monday && d <= addDays(monday, 6);
          return (
            <button key={d} type="button" onClick={() => setSel(d)} className={`${d.slice(0, 7) !== month ? "out" : ""}${d === today ? " today" : ""}${d === sel ? " sel" : ""}${inWeek ? " wk" : ""}`}>
              {+d.slice(8)}
              <i>{it.plans.slice(0, 3).map((h, j) => <u key={j} style={{ background: PLAN_COLOR[h.p.kind] }} />)}{it.dues.length > 0 && <u className="due" />}{it.hits.length > 0 && <u className="hit" />}</i>
            </button>
          );
        })}
      </div>
      <p className="wb-key"><span><u style={{ background: "#0c3994" }} />일정</span><span><u className="due" />업무 기한</span><span><u className="hit" />절차 마감</span></p>
      <div className="wb-dayl">
        <b>{md(sel)} ({DOW[(new Date(`${sel}T00:00:00Z`).getUTCDay() + 6) % 7]})</b>
        <ul>
          {s.plans.map((h) => <li key={h.p.id + h.day} className={h.done ? "done" : ""}><input type="checkbox" checked={h.done} disabled={pending} onChange={() => onToggle(h.p.id, h.start)} />
            <span className="k" style={{ background: PLAN_COLOR[h.p.kind] }}>{h.p.kind}</span>{h.p.from && <small>{h.p.from}</small>}{h.p.title}</li>)}
          {s.dues.map((c) => <li key={c.id}><span className="k" style={{ background: "#e84340" }}>기한</span>{c.title}</li>)}
          {s.hits.map((h, i) => <li key={i}><span className="k" style={{ background: "#a16207" }}>마감</span>{h.title}<small>{h.from}</small></li>)}
          {!s.plans.length && !s.dues.length && !s.hits.length && <li className="muted">일정 없음</li>}
        </ul>
        <form className="wb-padd" onSubmit={(e) => { e.preventDefault(); if (t.trim()) { onAdd(sel, t, k, f); setT(""); } }}>
          <input value={t} onChange={(e) => setT(e.target.value)} placeholder={`${md(sel)}에 일정 넣기`} />
          <div className="wb-row2">
            <select value={k} onChange={(e) => setK(e.target.value)}>{PLAN_KINDS.map((x) => <option key={x}>{x}</option>)}</select>
            <input type="time" value={f} onChange={(e) => setF(e.target.value)} aria-label="시각" />
            <button className="fd-btn sm pri" disabled={pending || !t.trim()}>넣기</button>
          </div>
        </form>
        <Link href={`/misc/plan?d=${sel}`} className="muted">개인일정 화면에서 자세히 ›</Link>
      </div>
      <div className="wb-up">
        <b>다가오는 마감 <small>2주 안</small></b>
        <ul>{hits.filter((h) => h.due >= today && h.due <= addDays(today, 14)).slice(0, 8).map((h, i) => (
          <li key={i} onClick={() => { setMonth(h.due.slice(0, 7)); setSel(h.due); }}><span>{md(h.due)}</span>{h.title}<small>{h.from}</small></li>))}</ul>
      </div>
    </div>
  );
}

/** 인쇄·PDF: '주간업무보고_관리팀' 양식 (A4 가로 한 장) */
export function Report({ cfg, monday, cards, remark }: { cfg: WkCfg; monday: string; cards: WCard[]; remark: string }) {
  const { last, next } = reportCols(cards, cfg.secs);
  const col = (secs: typeof last) => secs.map((s) => (
    <div key={s.sec} className="wr-sec">
      <h4>▸ {s.sec}</h4>
      {s.items.map((it, i) => <div key={i} className="wr-it"><p>{i + 1}. {it.title}</p>{it.lines.map((l, j) => <p key={j} className="sub">- {l}</p>)}</div>)}
    </div>
  ));
  return (
    <div className="wr only-print">
      <div className="wr-band"><h2>{cfg.title || "주간업무보고"}</h2><img src="/logo.png" alt="주식회사 에쓰엔" /></div>
      <table className="wr-t">
        <colgroup><col style={{ width: "6.5%" }} /><col style={{ width: "40%" }} /><col style={{ width: "40%" }} /><col /></colgroup>
        <thead>
          <tr><th rowSpan={2}>구분</th><th>전주 주요 업무</th><th>금주 주요 업무</th><th rowSpan={2}>비고</th></tr>
          <tr><th>{weekSpan(monday)}</th><th>{weekSpan(addDays(monday, 7))}</th></tr>
        </thead>
        <tbody><tr>
          <td className="who">{cfg.who}</td>
          <td>{col(last)}</td>
          <td>{col(next)}</td>
          <td className="rm">{remark}</td>
        </tr></tbody>
      </table>
      <div className="wr-line" />
    </div>
  );
}
