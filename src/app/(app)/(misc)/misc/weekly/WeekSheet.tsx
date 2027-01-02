"use client";
/** 내 일지 (시안 E 캘린더 체크형, 2027-01-02)
 *  - 왼쪽: 캘린더(Calendar Task)에서 가져온 줄 + 직접 넣은 줄. 체크하면 오른쪽 일지의 '이번 주 한 일'로, 풀면 '다음 주로 이어지는 일'로
 *  - 오른쪽: 결재용 일지 한 장. 보이는 그대로 인쇄된다 (A4 가로, PrintFit)
 *  - 저장은 업무 카드(WCard) 그대로라 신호등 보드·업무 카드·중간 보고·엑셀과 이어진다 */
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { daysToRead, mergeCal, mergeText, sheetOf, type SheetSec, sundayOf } from "@/lib/기타/calLines";
import { blankCard, type DayNote, guessSec, SEC_COLORS, type WCard } from "@/lib/기타/weekly";
import { addDays, weekday } from "@/lib/time";
import { readCalendarLines, removeWeek, saveBoard } from "../actions";

const DOW = ["월", "화", "수", "목", "금", "토", "일"];
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
const dl = (d: string) => `${DOW[weekday(d)]} ${md(d)}`;
const rid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const dots = (d: string) => `${+d.slice(0, 4)}.${+d.slice(5, 7)}.${+d.slice(8, 10)}`;

export interface SheetProps {
  monday: string; title: string; name: string; today: string; secs: string[]; cards0: WCard[]; carried: number;
  daily: DayNote[]; issue: string; request: string; remark0: string; skip0: string[]; saved: string; savedAuto: boolean;
  /** 연결된 캘린더가 있는 계정인지 · 열 때 자동으로 불러올지 */
  calendar: boolean; auto: boolean;
}

export default function WeekSheet(p: SheetProps) {
  const { monday, secs } = p;
  const [cards, setCards] = useState(p.cards0), [skip, setSkip] = useState(p.skip0), [remark, setRemark] = useState(p.remark0);
  const [dirty, setDirty] = useState(false), [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null), [calMsg, setCalMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition(), [reading, startRead] = useTransition();
  const week = Array.from({ length: 5 }, (_, i) => addDays(monday, i));
  const [nd, setNd] = useState(p.today >= monday && p.today <= addDays(monday, 4) ? p.today : p.today > addDays(monday, 4) ? addDays(monday, 4) : monday), [nt, setNt] = useState("");
  const color = (s: string) => SEC_COLORS[Math.max(0, secs.indexOf(s)) % SEC_COLORS.length];

  const touch = () => { setDirty(true); setMsg(null); };
  const upd = (id: string, patch: Partial<WCard>) => { setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c))); touch(); };
  const check = (c: WCard, on: boolean) => upd(c.id, on ? { status: "완료", pct: 100 } : { status: "진행중", pct: 0, step: "" });
  const drop = (c: WCard) => { setCards((cs) => cs.filter((x) => x.id !== c.id)); if (c.cal) setSkip((s) => [...s, c.cal!]); touch(); };
  const add = () => {
    const t = nt.trim();
    if (!t) return;
    setCards((cs) => [...cs, { ...blankCard(rid(), guessSec(t, secs)), title: t.slice(0, 200), day: nd }]);
    setNt(""); touch();
  };
  const save = () => start(async () => {
    const r = await saveBoard(monday, { cards, daily: p.daily, issue: p.issue, request: p.request, remark, calSkip: skip });
    setMsg(r); if (r?.ok) setDirty(false);
  });

  // 캘린더 불러오기: 기다리는 동안 고친 내용이 사라지지 않게, 돌아온 때의 최신 카드에 합친다
  const now = useRef({ cards, skip });
  useEffect(() => { now.current = { cards, skip }; });
  const noted = useMemo(() => p.daily.map((d) => d.card).filter(Boolean), [p.daily]); // 요일 기록이 붙은 업무는 캘린더에서 지워도 남긴다
  const load = useCallback(() => startRead(async () => {
    setCalMsg(null);
    const days = daysToRead(monday, now.current.cards);
    const r = await readCalendarLines(days).catch(() => ({ error: "캘린더를 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.", lines: undefined }));
    if (!r.lines) { setCalMsg({ error: r.error }); return; }
    const m = mergeCal(now.current.cards, r.lines, now.current.skip, monday, secs, rid, days, noted);
    const text = mergeText(m);
    setCards(m.cards); setSkip(m.skip);
    if (text) { setDirty(true); setMsg(null); }
    if (m.empty) { setCalMsg({ error: "캘린더에서 읽은 줄이 하나도 없어 일지의 줄을 지우지 않았습니다. Calendar Task를 확인해 주세요." }); return; }
    setCalMsg({ ok: text ? `캘린더에서 바뀐 내용을 반영했습니다: ${text}. 확인하고 저장하세요.` : "캘린더에서 바뀐 내용이 없습니다." });
  }), [monday, secs, noted]);
  const first = useRef(true);
  useEffect(() => { if (first.current && p.calendar && p.auto) { first.current = false; load(); } }, [load, p.calendar, p.auto]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); save(); } };
    window.addEventListener("beforeunload", warn); window.addEventListener("keydown", key);
    return () => { window.removeEventListener("beforeunload", warn); window.removeEventListener("keydown", key); };
  });

  const sun = sundayOf(monday);
  const extra = [...new Set(cards.map((c) => c.day ?? "").filter((d) => d > addDays(monday, 4) && d <= sun))].sort();
  const groups: { key: string; label: string; list: WCard[] }[] = [
    { key: "old", label: "이어진 업무", list: cards.filter((c) => !c.day || c.day < monday) },
    ...[...week, ...extra].map((d) => ({ key: d, label: dl(d), list: cards.filter((c) => c.day === d) })),
    { key: "next", label: "다음 주 칸에 적은 일", list: cards.filter((c) => c.day && c.day > sun) },
  ].filter((g) => g.list.length || week.includes(g.key));

  return (
    <div className="ws">
      <div className="ws-bar noprint">
        <span className="muted" role="status">{dirty ? "● 저장 안 한 내용이 있습니다 (Ctrl+S)" : p.saved ? `마지막 저장 ${p.saved.slice(5, 16)}${p.savedAuto ? " (자동)" : ""}` : "아직 저장하지 않은 주입니다"}{p.calendar && " · 매일 18시에 캘린더 내용이 자동으로 저장됩니다"}</span>
        {p.calendar && <button type="button" className="fd-btn" disabled={reading} onClick={load}>{reading ? "캘린더 읽는 중…" : "📅 캘린더 다시 불러오기"}</button>}
        {p.saved && <button type="button" className="fd-btn" onClick={() => { if (confirm(`${p.title} 일지를 지울까요?`)) start(async () => { await removeWeek(monday); location.reload(); }); }}>지우기</button>}
        {p.saved && <a className="fd-btn" href={`/api/misc/weekly?w=${monday}&who=me`}>📊 엑셀</a>}
        <button type="button" className="fd-btn" onClick={() => window.print()}>🖨️ 인쇄·PDF</button>
        <button type="button" className="fd-btn pri" disabled={pending} onClick={save}>{pending ? "저장하는 중…" : "💾 저장"}</button>
      </div>
      <div className="noprint" role="status">
        {msg?.error && <p className="fd-err">{msg.error}</p>}{msg?.ok && <p className="u-okmsg">{msg.ok}</p>}
        {calMsg?.error && <p className="fd-err">{calMsg.error}</p>}{calMsg?.ok && <p className="u-okmsg">{calMsg.ok}</p>}
        {p.carried > 0 && !p.saved && <p className="wk-carry">지난주에 끝나지 않은 업무 <b>{p.carried}건</b>을 이어받았습니다. 끝낸 일은 체크하세요.</p>}
      </div>

      <div className="ws-in">
        <section className="ws-cal noprint" aria-label="이번 주 적은 줄">
          <h3>{p.calendar ? "캘린더에서 가져온 줄" : "이번 주 적은 줄"}</h3>
          <form className="ws-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
            <select value={nd} onChange={(e) => setNd(e.target.value)} aria-label="요일">{week.map((d) => <option key={d} value={d}>{dl(d)}</option>)}</select>
            <input value={nt} onChange={(e) => setNt(e.target.value)} placeholder="직접 한 줄 넣기" aria-label="넣을 내용" />
            <button className="fd-btn sm" disabled={!nt.trim()}>넣기</button>
          </form>
          {groups.map((g) => (
            <div key={g.key} className="ws-g">
              <h4>{g.label}</h4>
              {g.list.length ? g.list.map((c) => (
                <div key={c.id} className={`ws-l${c.status === "완료" ? " ok" : ""}`}>
                  <input type="checkbox" checked={c.status === "완료"} onChange={(e) => check(c, e.target.checked)} aria-label={`${c.title} 완료`} />
                  <textarea rows={1} value={c.title} onChange={(e) => upd(c.id, { title: e.target.value.replace(/\n/g, " ") })} aria-label="내용" />
                  <select value={c.sec} onChange={(e) => upd(c.id, { sec: e.target.value })} style={{ color: color(c.sec) }} aria-label={`${c.title} 구분`}>{[...new Set([...secs, c.sec])].map((s) => <option key={s}>{s}</option>)}</select>
                  {c.status === "보류/취소" && <em>보류</em>}
                  <button type="button" onClick={() => drop(c)} aria-label={`${c.title} 일지에서 빼기`} title="일지에서 빼기 (캘린더는 그대로)">✕</button>
                </div>
              )) : <p className="muted">적은 줄 없음</p>}
            </div>
          ))}
          <label className="ws-rm">비고 <small>적으면 일지 맨 아래에 나옵니다</small><textarea rows={3} value={remark} onChange={(e) => { setRemark(e.target.value); touch(); }} /></label>
        </section>
        <WeekPaper cards={cards} secs={secs} monday={monday} title={p.title} name={p.name} remark={remark} />
      </div>
    </div>
  );
}

/** 일지 한 장 (화면 = 인쇄물) */
export function WeekPaper({ cards, secs, monday, title, name, remark }: { cards: WCard[]; secs: string[]; monday: string; title: string; name: string; remark: string }) {
  const { done, next } = sheetOf(cards, secs, monday);
  const rows = (list: SheetSec[], empty: string) => (list.length ? list.map((s) => (
    <tr key={s.sec}><th scope="row">{s.sec}</th>
      <td>{s.items.map((i) => <div key={i.id} className="it">{i.text}{i.lines.map((l, k) => <small key={k}>- {l}</small>)}</div>)}</td>
      <td className="d">{[...new Set(s.items.flatMap((i) => i.days))].sort().map((d) => (d > sundayOf(monday) ? md(d) : DOW[weekday(d)])).join(", ") || "-"}</td></tr>
  )) : <tr><td colSpan={3} className="none">{empty}</td></tr>);
  return (
    <section className="ws-paper" data-maxz="2.2" aria-label="주간업무일지">
      <header><div><h2>주간업무일지</h2><p>{name} · {dots(monday)}(월) ~ {dots(addDays(monday, 4))}(금) · {title}</p></div>
        <table className="sg"><tbody><tr><th>담당</th><th>팀장</th><th>대표이사</th></tr><tr><td /><td /><td /></tr></tbody></table></header>
      <table className="mt">
        <tbody>
          <tr><th className="h" colSpan={3}>이번 주 한 일</th></tr>
          <tr><th className="c1">구분</th><th>내용</th><th className="c3">적은 요일</th></tr>
          {rows(done, "완료한 일이 없습니다.")}
          <tr><th className="h" colSpan={3}>다음 주로 이어지는 일</th></tr>
          {rows(next, "남은 일이 없습니다.")}
          {remark.trim() && <tr><th scope="row">비고</th><td colSpan={2} className="rm">{remark}</td></tr>}
        </tbody>
      </table>
    </section>
  );
}
