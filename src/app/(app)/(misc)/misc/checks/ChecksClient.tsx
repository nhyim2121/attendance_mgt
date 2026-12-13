"use client";
/** 업무 체크리스트 화면: [출근 체크 | 지시 체크 | 요청 체크 | 퇴근 체크]. 고치면 잠깐 뒤 자동 저장. 인쇄 = 지금 탭 한 장 (A4 세로 꽉 차게) */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { type ChecksData, emptyEnd, emptyOrder, END_CHECKS, newId, type Order, ORDER_Q, type Req, type Stage, type StartDay, VIA } from "@/lib/기타/checks";
import { saveChecksAction } from "./actions";

type Tab = "start" | "order" | "req" | "end";
const TABS: [Tab, string, string][] = [
  ["start", "출근 체크", "출근하자마자"], ["order", "지시 체크", "지시 받을 때"], ["req", "요청 체크", "요청이 쌓일 때"], ["end", "퇴근 체크", "PC 끄기 전"],
];
const ST = ["○", "◐", "●"];
const ST_L = ["시작 전", "하는 중", "끝"];
const WD = "월화수목금토일";
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8)}`;

export default function ChecksClient({ init, day, today, start0, prevDay, nextDay, tab0, wd }: {
  init: ChecksData; day: string; today: string; start0: StartDay; prevDay: string; nextDay: string; tab0: Tab; wd: number;
}) {
  const router = useRouter();
  const [d, setD] = useState<ChecksData>(() => ({ ...init, start: { ...init.start, [day]: init.start[day] ?? start0 } }));
  const [tab, setTab] = useState<Tab>(tab0);
  const [msg, setMsg] = useState("");
  const [, start] = useTransition();
  const dirty = useRef(false);
  const latest = useRef(d);
  latest.current = d;

  const flush = useCallback(async () => {
    if (!dirty.current) return;
    dirty.current = false;
    setMsg("저장 중…");
    const r = await saveChecksAction(latest.current);
    setMsg(r.error ?? `저장됨 ${new Date().toTimeString().slice(0, 5)}`);
  }, []);
  useEffect(() => { const t = setTimeout(() => { void flush(); }, 700); return () => clearTimeout(t); }, [d, flush]);

  const up = (fn: (x: ChecksData) => void) => { setD((cur) => { const x = structuredClone(cur); fn(x); return x; }); dirty.current = true; };
  const go = (to: string, t: Tab = tab) => start(async () => { await flush(); router.push(`/misc/checks?day=${to}&tab=${t}`); });
  const pick = (t: Tab) => { setTab(t); history.replaceState(null, "", `/misc/checks?day=${day}&tab=${t}`); };

  const s = d.start[day];
  const e = d.end[day] ?? emptyEnd();
  const upS = (fn: (s: StartDay) => void) => up((x) => fn(x.start[day]));
  const upE = (fn: (e: ReturnType<typeof emptyEnd>) => void) => up((x) => { x.end[day] ??= emptyEnd(); fn(x.end[day]); });
  const orders = d.orders.filter((o) => o.day === day);
  const openReqs = d.reqs.filter((r) => !r.done || r.doneAt === day);
  const waiting = d.reqs.filter((r) => r.sent && !r.done);
  const upO = (id: string, fn: (o: Order) => void) => up((x) => { const o = x.orders.find((y) => y.id === id); if (o) fn(o); });
  const upR = (id: string, fn: (r: Req) => void) => up((x) => { const r = x.reqs.find((y) => y.id === id); if (r) fn(r); });

  const moveToReq = (o: Order) => up((x) => {
    x.reqs.push({ id: newId(), day, name: o.from, dept: "", what: o.what.split("\n")[0], due: o.q.when.v, sent: false, done: false });
    const y = x.orders.find((z) => z.id === o.id); if (y) y.moved = true;
  });

  const badge = { start: s.carried.filter((c) => !c.done).length, order: orders.length, req: d.reqs.filter((r) => !r.done).length, end: waiting.length };

  return (
    <div className="ck">
      <div className="ck-bar noprint">
        <button type="button" className="fd-btn sm" onClick={() => go(prevDay)}>‹ {md(prevDay)}</button>
        <b>{+day.slice(5, 7)}월 {+day.slice(8)}일 ({WD[wd]}){day === today ? " · 오늘" : ""}</b>
        <button type="button" className="fd-btn sm" onClick={() => go(nextDay)}>{md(nextDay)} ›</button>
        {day !== today && <button type="button" className="fd-btn sm" onClick={() => go(today)}>오늘로</button>}
        <span className="sp" />
        <small className="ck-msg">{msg}</small>
        <button type="button" className="fd-btn" onClick={() => window.print()}>🖨️ 이 장 인쇄</button>
      </div>
      <nav className="tabs noprint" aria-label="업무 체크리스트">
        {TABS.map(([k, l, sub]) => (
          <button key={k} type="button" className={tab === k ? "on" : ""} onClick={() => pick(k)}>{l} <small>{sub}</small>{badge[k] ? <span className="ck-n">{badge[k]}</span> : null}</button>
        ))}
      </nav>
      <p className="ck-flow noprint">출근 체크 → 지시 체크 → 요청 체크 → 퇴근 체크 → 다음 날 출근 체크 <small>받아 적은 지시는 요청 체크로, 답이 안 온 건 퇴근 체크로, 내일 할 일은 다음 날 출근 체크 첫 줄로 자동으로 넘어갑니다</small></p>

      {tab === "start" && (
        <section className="ck-sheet">
          <header className="ck-h"><h2><mark>출근 체크</mark></h2><i>“어제 내가 뭐 하다 갔더라?…”</i><span className="ck-date">{day.replaceAll("-", ". ")} <span className="ck-wd">{"월화수목금".split("").map((w, i) => <em key={w} className={i === wd ? "on" : ""}>{w}</em>)}</span></span></header>
          <div className="ck-box">
            <div className="ck-sub"><b>어제에서 넘어온 일</b><small>미룰 때마다 한 칸씩 칠하기</small></div>
            {s.carried.map((c, i) => (
              <div key={i} className={`ck-row${c.done ? " done" : ""}`}>
                <span className="ck-arr">→</span>
                <input value={c.text} onChange={(ev) => upS((x) => { x.carried[i].text = ev.target.value; })} placeholder="넘어온 일" />
                <label className="ck-mini"><input type="checkbox" checked={!!c.done} onChange={() => upS((x) => { x.carried[i].done = !x.carried[i].done; })} />끝</label>
                <span className="ck-delay" title="미룬 횟수 (누르면 바뀜)">미룸 {[1, 2, 3].map((n) => <button key={n} type="button" className={c.delay >= n ? "on" : ""} onClick={() => upS((x) => { x.carried[i].delay = x.carried[i].delay >= n ? n - 1 : n; })} aria-label={`미룸 ${n}`} />)}</span>
                <button type="button" className="ck-x noprint" onClick={() => upS((x) => { x.carried.splice(i, 1); })} aria-label="지우기">×</button>
              </div>
            ))}
            {!s.carried.length && <p className="ck-empty">넘어온 일이 없습니다.</p>}
            <div className="ck-foot"><button type="button" className="fd-btn sm noprint" onClick={() => upS((x) => { x.carried.push({ text: "", delay: 0 }); })}>＋ 넘어온 일</button>
              {s.carried.some((c) => c.delay >= 3 && !c.done) ? <b className="ck-warn">세 칸 다 찼어요 → 오늘 1순위로 올리거나, 과감히 지우기</b> : <small>세 칸 다 찼다면 → 오늘 1순위로 올리거나, 과감히 지우기</small>}</div>
          </div>
          <div className="ck-sub"><b>오늘 딱 3개만</b><small>이것만 끝내면 오늘은 성공</small></div>
          {s.top3.map((t, i) => (
            <div key={i} className={`ck-row ck-top st${t.st}`}>
              <span className="ck-num">{i + 1}</span>
              <input value={t.text} onChange={(ev) => upS((x) => { x.top3[i].text = ev.target.value; })} placeholder={i === 0 ? "제일 중요한 일" : ""} />
              <span className="ck-st">{ST.map((m, k) => <button key={k} type="button" className={t.st === k ? "on" : ""} title={ST_L[k]} onClick={() => upS((x) => { x.top3[i].st = k as Stage; })}>{m}</button>)}</span>
            </div>
          ))}
          <div className="ck-sub"><b>5분컷 할 일 모음</b><small>좀만 부지런하자!</small></div>
          <div className="ck-grid2">
            {s.quick.map((q, i) => (
              <label key={i} className={`ck-row${q.done ? " done" : ""}`}><input type="checkbox" checked={q.done} onChange={() => upS((x) => { x.quick[i].done = !x.quick[i].done; })} />
                <input value={q.text} onChange={(ev) => upS((x) => { x.quick[i].text = ev.target.value; })} /></label>
            ))}
          </div>
          <button type="button" className="fd-btn sm noprint" onClick={() => upS((x) => { x.quick.push({ text: "", done: false }, { text: "", done: false }); })}>＋ 5분컷 두 칸</button>
          <div className="ck-sub"><b>오늘 일정 · 회의</b></div>
          {s.sched.map((m, i) => (
            <div key={i} className="ck-row ck-sched">
              <input className="t" value={m.time} onChange={(ev) => upS((x) => { x.sched[i].time = ev.target.value; })} placeholder="00:00" />
              <input value={m.text} onChange={(ev) => upS((x) => { x.sched[i].text = ev.target.value; })} placeholder="일정·회의" />
              <span className="ck-lab">준비물</span><input className="p" value={m.prep} onChange={(ev) => upS((x) => { x.sched[i].prep = ev.target.value; })} />
            </div>
          ))}
          <button type="button" className="fd-btn sm noprint" onClick={() => upS((x) => { x.sched.push({ time: "", text: "", prep: "" }); })}>＋ 일정</button>
          <footer className="ck-legend">○ 시작 전 · ◐ 하는 중 · ● 끝</footer>
        </section>
      )}

      {tab === "order" && (
        <section className="ck-sheet">
          <header className="ck-h"><h2><mark>지시 체크</mark></h2><i>“아까 뭐라고 하셨죠…?”</i><span className="ck-date">{day.replaceAll("-", ". ")}</span></header>
          {orders.map((o) => (
            <article key={o.id} className="ck-order">
              <div className="ck-two">
                <label>지시한 분<input value={o.from} onChange={(ev) => upO(o.id, (x) => { x.from = ev.target.value; })} /></label>
                <label className="sm">받은 시각<input value={o.at} onChange={(ev) => upO(o.id, (x) => { x.at = ev.target.value; })} placeholder="00:00" /></label>
              </div>
              <div className="ck-via">받은 경로 {VIA.map((v) => <label key={v}><input type="radio" checked={o.via === v} onChange={() => upO(o.id, (x) => { x.via = v; })} />{v}</label>)}</div>
              <label className="ck-what">무엇을<textarea rows={3} value={o.what} onChange={(ev) => upO(o.id, (x) => { x.what = ev.target.value; })} /></label>
              <div className="ck-box ck-q">
                <div className="ck-sub"><b>자리 뜨기 전에 이것만 확인</b><small>{ORDER_Q.filter(([k]) => !o.q[k].on).length ? `빈칸 ${ORDER_Q.filter(([k]) => !o.q[k].on).length}개 — 지금 여쭤보기` : "다 확인했어요 ✓"}</small></div>
                <div className="ck-grid2">
                  {ORDER_Q.map(([k, l, hint]) => (
                    <div key={k} className={`ck-qi${o.q[k].on ? " on" : ""}`}>
                      <label><input type="checkbox" checked={o.q[k].on} onChange={() => upO(o.id, (x) => { x.q[k].on = !x.q[k].on; })} /><b>{l}</b><small>{hint}</small></label>
                      <input value={o.q[k].v} onChange={(ev) => upO(o.id, (x) => { x.q[k].v = ev.target.value; if (ev.target.value) x.q[k].on = true; })} />
                    </div>
                  ))}
                </div>
              </div>
              <div className="ck-sub"><b>헷갈리는 것 · 되물어볼 것</b><small>(참다가 일이 더 커짐)</small></div>
              {o.doubts.map((q, i) => <div key={i} className="ck-row"><span className="ck-arr">?</span><input value={q} onChange={(ev) => upO(o.id, (x) => { x.doubts[i] = ev.target.value; })} /></div>)}
              <div className="ck-foot noprint">
                {o.moved ? <span className="ck-ok">요청 체크로 옮겼어요 ✓</span> : <button type="button" className="fd-btn sm pri" disabled={!o.what.trim()} onClick={() => moveToReq(o)}>요청 체크로 옮기기 →</button>}
                <button type="button" className="fd-btn sm danger" onClick={() => { if (confirm("이 지시를 지울까요?")) up((x) => { x.orders = x.orders.filter((y) => y.id !== o.id); }); }}>지우기</button>
              </div>
            </article>
          ))}
          {!orders.length && <p className="ck-empty">이 날 받은 지시가 없습니다.</p>}
          <button type="button" className="fd-btn noprint" onClick={() => up((x) => { x.orders.push(emptyOrder(day)); })}>＋ 지시 받음</button>
          <footer className="ck-legend">받아 적은 일은 요청 체크로 옮기면 안 까먹어요</footer>
        </section>
      )}

      {tab === "req" && (
        <section className="ck-sheet">
          <header className="ck-h"><h2><mark>요청 체크</mark></h2><i>“그거 어떻게 됐어요?”</i></header>
          <p className="ck-key">체크 없음 = 아직 내 일 <span>|</span> 보냄 = 답 기다리는 중 <span>|</span> 끝 = 완료</p>
          <table className="ck-t">
            <thead><tr><th>이름</th><th>부서</th><th className="w">무엇을</th><th>언제까지</th><th>보냄</th><th>끝</th><th className="noprint" /></tr></thead>
            <tbody>
              {openReqs.map((r) => (
                <tr key={r.id} className={r.done ? "done" : r.sent ? "sent" : ""}>
                  <td><input value={r.name} onChange={(ev) => upR(r.id, (x) => { x.name = ev.target.value; })} /></td>
                  <td><input value={r.dept} onChange={(ev) => upR(r.id, (x) => { x.dept = ev.target.value; })} /></td>
                  <td className="w"><input value={r.what} onChange={(ev) => upR(r.id, (x) => { x.what = ev.target.value; })} /></td>
                  <td><input value={r.due} onChange={(ev) => upR(r.id, (x) => { x.due = ev.target.value; })} placeholder="월/일" /></td>
                  <td className="c"><input type="checkbox" checked={r.sent} onChange={() => upR(r.id, (x) => { x.sent = !x.sent; })} /></td>
                  <td className="c"><input type="checkbox" checked={r.done} onChange={() => upR(r.id, (x) => { x.done = !x.done; x.doneAt = x.done ? day : undefined; })} /></td>
                  <td className="noprint"><button type="button" className="ck-x" onClick={() => up((x) => { x.reqs = x.reqs.filter((y) => y.id !== r.id); })} aria-label="지우기">×</button></td>
                </tr>
              ))}
              {Array.from({ length: Math.max(0, 10 - openReqs.length) }, (_, i) => <tr key={`b${i}`} className="blank"><td /><td /><td className="w" /><td>/</td><td className="c">☐</td><td className="c">☐</td><td className="noprint" /></tr>)}
            </tbody>
          </table>
          <button type="button" className="fd-btn noprint" onClick={() => up((x) => { x.reqs.push({ id: newId(), day, name: "", dept: "", what: "", due: "", sent: false, done: false }); })}>＋ 요청 한 줄</button>
          <footer className="ck-legend">‘보냄’만 하고 끝나지 않은 건 퇴근 체크 ‘답 기다리는 중’에 자동으로 올라가요 · 마감은 하루 당겨서 적어 두기</footer>
        </section>
      )}

      {tab === "end" && (
        <section className="ck-sheet">
          <header className="ck-h"><h2><mark>퇴근 체크</mark></h2><i>‘아 맞다!’</i><span className="ck-date">{day.replaceAll("-", ". ")}</span></header>
          <div className="ck-sub"><b>끄기 전 체크</b></div>
          {END_CHECKS.map((c, i) => (
            <label key={c} className={`ck-row ck-chk${e.checks[i] ? " done" : ""}`}><input type="checkbox" checked={!!e.checks[i]} onChange={() => upE((x) => { x.checks[i] = !x.checks[i]; })} /><span>{c}</span></label>
          ))}
          <div className="ck-sub"><b>답 기다리는 중</b><small>요청 체크에서 ‘보냄’한 것</small></div>
          {waiting.map((r) => <div key={r.id} className="ck-row ck-wait"><span className="ck-lab">누구에게서</span><b>{r.name || "—"}{r.dept ? ` (${r.dept})` : ""}</b><span className="ck-lab">무엇을</span><span>{r.what}{r.due ? ` · ${r.due}까지` : ""}</span></div>)}
          {e.wait.map((w, i) => (
            <div key={i} className="ck-row ck-wait"><span className="ck-lab">누구에게서</span><input value={w.from} onChange={(ev) => upE((x) => { x.wait[i].from = ev.target.value; })} /><span className="ck-lab">무엇을</span><input value={w.what} onChange={(ev) => upE((x) => { x.wait[i].what = ev.target.value; })} />
              <button type="button" className="ck-x noprint" onClick={() => upE((x) => { x.wait.splice(i, 1); })}>×</button></div>
          ))}
          {!waiting.length && !e.wait.length && <p className="ck-empty">기다리는 답이 없습니다.</p>}
          <button type="button" className="fd-btn sm noprint" onClick={() => upE((x) => { x.wait.push({ from: "", what: "" }); })}>＋ 직접 적기</button>
          <div className="ck-sub"><b>내일 출근하면 제일 먼저</b><small>다음 날 출근 체크 첫 줄로 넘어가요</small></div>
          {e.first.map((t, i) => <div key={i} className="ck-row ck-line"><input value={t} onChange={(ev) => upE((x) => { x.first[i] = ev.target.value; })} /></div>)}
          <div className="ck-cut">연차 · 출장 전날엔 잘라서 옆자리에</div>
          <div className="ck-box ck-away">
            <div className="ck-sub"><b>연차 전날 · 부탁해요 메모</b><span className="ck-lab">부재 기간 <input type="date" value={e.away.from} onChange={(ev) => upE((x) => { x.away.from = ev.target.value; })} /> ~ <input type="date" value={e.away.to} onChange={(ev) => upE((x) => { x.away.to = ev.target.value; })} /></span></div>
            {([["urgent", "급한 건"], ["files", "자료 위치"], ["phone", "전화 오면"], ["contact", "이럴 땐 연락"]] as const).map(([k, l]) => (
              <div key={k} className="ck-row"><span className="ck-lab w">{l}</span><input value={e.away[k]} onChange={(ev) => upE((x) => { x.away[k] = ev.target.value; })} /></div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
