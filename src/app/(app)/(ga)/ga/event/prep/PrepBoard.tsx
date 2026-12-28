"use client";
/** 송년회 준비 보드 (시안 C): 숫자 5칸 · 항목 구분별 칸(체크리스트, 구분은 ⚙ 구분 관리에서 추가·이름·순서·지우기) · 식순 타임라인(시간 띠) · 경품(예산 도넛·구매 상태 막대 · 구분별 묶음·소계, 상태 칩 누르면 다음 단계).
 *  ＋ 등록 · ✎ 고치기 · ✕ 지우기 · 체크는 바로 저장(먼저 화면에 보여 주고 서버 값으로 맞춤). */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import PrintButton from "@/components/PrintButton";
import {
  catColor, isLate, KD_C, KINDS, leftDays, PS_C, PST, rankColor, toM, toT, winnersOf,
  type Prep, type PrepCheck, type PrepProg, type PrepPrize, type PrepType,
} from "@/lib/총무/partyPrep";
import { prepRemove, prepSeed, prepSetCats, prepSetEvent, prepToggle, prepUpsert } from "../actions";

const won = (n: number) => n.toLocaleString("ko-KR");
const md = (d: string) => (d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : "");
const dd = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const WD = "일월화수목금토";

type Field = [key: string, label: string, type: "text" | "date" | "time" | "number" | "select" | "check", opts?: readonly string[], wide?: boolean];
const FIELDS: Record<PrepType, { name: string; f: Field[] }> = {
  check: { name: "체크리스트 할 일", f: [["cat", "구분", "select"], ["owner", "담당", "text"], ["task", "할 일", "text", undefined, true], ["due", "기한", "date"], ["done", "완료", "check"], ["note", "메모", "text", undefined, true]] },
  prog: { name: "식순", f: [["start", "시작 시각", "time"], ["min", "소요(분)", "number"], ["title", "순서 이름", "text", undefined, true], ["kind", "구분", "select", KINDS], ["who", "진행·담당", "text"], ["desc", "내용", "text", undefined, true]] },
  prize: { name: "경품·상품", f: [["rank", "구분", "select"], ["status", "상태", "select", PST], ["item", "품목", "text", undefined, true], ["qty", "수량", "number"], ["price", "단가(원)", "number"], ["shop", "구매처", "text"], ["winners", "당첨자 (쉼표로 나눠 적기)", "text"]] },
};
type Row = Record<string, string | number | boolean>;

function Ring({ parts, big, small, size = 104 }: { parts: { n: number; c: string; l: string }[]; big: string; small: string; size?: number }) {
  const tot = parts.reduce((t, p) => t + p.n, 0), R = 46, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden>
      <circle r={R} cx={60} cy={60} fill="none" stroke="#efe9eb" strokeWidth={18} />
      {tot > 0 && parts.map((p) => { const len = (p.n / tot) * C, el = <circle key={p.l} r={R} cx={60} cy={60} fill="none" stroke={p.c} strokeWidth={18} strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} transform="rotate(-90 60 60)"><title>{`${p.l} ${p.n}`}</title></circle>; acc += len; return el; })}
      <text x={60} y={60} textAnchor="middle" fontSize={big.length > 5 ? 15 : 22} fontWeight={900} fill="#17213a">{big}</text>
      <text x={60} y={77} textAnchor="middle" fontSize={10.5} fill="#667085">{small}</text>
    </svg>
  );
}
const Bar = ({ pct, c }: { pct: number; c: string }) => <div className="gp-pbar"><i style={{ width: `${pct}%`, background: c }} /></div>;

export default function PrepBoard({ prep, today, people }: { prep: Prep; today: string; people: { me: number; fam: number; linked: boolean } }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [p, setP] = useState(prep);
  useEffect(() => setP(prep), [prep]);
  const [msg, setMsg] = useState("");
  const [ed, setEd] = useState<{ type: PrepType; row: Row; isNew: boolean } | null>(null);
  const [evEd, setEvEd] = useState<null | { name: string; date: string; time: string; place: string; shift: boolean }>(null);
  const [catEd, setCatEd] = useState<null | { kind: "check" | "prize"; rows: { from: string; name: string }[]; moveTo: string }>(null);
  const [pf, setPf] = useState("");

  const ev = p.event, tot = people.me + people.fam;
  const prog = useMemo(() => [...p.prog].sort((a, b) => toM(a.start) - toM(b.start)), [p.prog]);
  const s = useMemo(() => {
    const done = p.check.filter((x) => x.done).length, late = p.check.filter((x) => isLate(x, today)).length;
    const st = prog.length ? toM(prog[0].start) : 0, en = prog.length ? Math.max(...prog.map((x) => toM(x.start) + x.min)) : 0;
    const budget = p.prize.reduce((t, x) => t + x.qty * x.price, 0), qty = p.prize.reduce((t, x) => t + x.qty, 0);
    const given = p.prize.reduce((t, x) => t + Math.min(x.qty, winnersOf(x).length), 0);
    const week = p.check.filter((x) => !x.done && x.due && leftDays(today, x.due) >= 0 && leftDays(today, x.due) <= 7).length;
    return { week, done, all: p.check.length, late, pct: p.check.length ? Math.round((done / p.check.length) * 100) : 0, st, en, budget, qty, given, left: dd(today, ev.date) };
  }, [p, prog, today, ev.date]);
  const wd = WD[new Date(`${ev.date}T00:00:00`).getDay()];

  const run = (f: () => Promise<{ ok?: string; error?: string }>, after?: () => void) => start(async () => {
    const r = await f();
    setMsg(r.error ? `⚠ ${r.error}` : r.ok ?? "");
    if (!r.error) after?.();
    router.refresh();
  });
  const toggle = (c: PrepCheck) => {
    setP((o) => ({ ...o, check: o.check.map((x) => (x.id === c.id ? { ...x, done: !c.done } : x)) }));
    run(() => prepToggle(c.id, !c.done));
  };
  const del = (type: PrepType, id: string, name: string) => {
    if (!confirm(`'${name}'을(를) 지울까요?`)) return;
    run(() => prepRemove(type, id), () => setEd(null));
  };
  const open = (type: PrepType, row?: PrepCheck | PrepProg | PrepPrize, cat?: string) => {
    const blank: Record<PrepType, Row> = {
      check: { cat: cat ?? p.cats[0] ?? "기타", task: "", owner: "", due: today, done: false, note: "" },
      prog: { start: prog.length ? toT(s.en) : ev.time, min: 10, title: "", desc: "", who: "", kind: "본행사" },
      prize: { rank: cat ?? (p.pcats.includes("행운상") ? "행운상" : p.pcats[0] ?? "기타"), item: "", qty: 1, price: 0, shop: "", status: "구매 전", winners: "" },
    };
    setEd({ type, row: row ? { ...(row as unknown as Row) } : blank[type], isNew: !row });
  };
  const save = () => { if (ed) run(() => prepUpsert(ed.type, ed.row), () => setEd(null)); };
  const Acts = ({ type, row, name }: { type: PrepType; row: PrepCheck | PrepProg | PrepPrize; name: string }) => (
    <span className="gp-a noprint"><button type="button" className="gp-ic" title="고치기" onClick={() => open(type, row)}>✎</button><button type="button" className="gp-ic x" title="지우기" onClick={() => del(type, row.id, name)}>✕</button></span>
  );
  const nextSt = (x: PrepPrize) => {
    const st = PST[(PST.indexOf(x.status as (typeof PST)[number]) + 1) % PST.length];
    setP((o) => ({ ...o, prize: o.prize.map((y) => (y.id === x.id ? { ...y, status: st } : y)) }));
    run(() => prepUpsert("prize", { ...x, status: st }));
  };
  const openCats = (kind: "check" | "prize") => {
    const list = kind === "prize" ? p.pcats : p.cats;
    setCatEd({ kind, rows: list.map((c) => ({ from: c, name: c })), moveTo: list.includes("기타") ? "기타" : list[list.length - 1] });
  };
  const Add = ({ type, label }: { type: PrepType; label: string }) => <button type="button" className="ge-btn s noprint" onClick={() => open(type)}>＋ {label}</button>;

  const kindMin = KINDS.map((k) => ({ l: k, c: KD_C[k], n: p.prog.filter((x) => x.kind === k).reduce((t, x) => t + x.min, 0) })).filter((x) => x.n);
  const rankWon = p.pcats.map((r) => ({ l: r, c: rankColor(p.pcats, r), n: p.prize.filter((x) => x.rank === r).reduce((t, x) => t + x.qty * x.price, 0) })).filter((x) => x.n);
  const stQty = PST.map((st) => ({ st, n: p.prize.filter((x) => x.status === st).reduce((t, x) => t + x.qty, 0), k: p.prize.filter((x) => x.status === st).length }));
  const stOrd = (x: PrepPrize) => PST.indexOf(x.status as (typeof PST)[number]);
  const groups = p.pcats.map((r) => {
    const all = p.prize.filter((x) => x.rank === r);
    const l = all.filter((x) => !pf || x.status === pf).sort((a, b) => stOrd(a) - stOrd(b) || b.qty * b.price - a.qty * a.price);
    return { r, all, l, c: rankColor(p.pcats, r), qty: all.reduce((t, x) => t + x.qty, 0), sum: all.reduce((t, x) => t + x.qty * x.price, 0), given: all.reduce((t, x) => t + Math.min(x.qty, winnersOf(x).length), 0) };
  });
  const emptyG = groups.filter((g) => !g.all.length);

  return (
    <div className="ge gp">
      <div className="ge-top">
        <div><small>01 총무관리 › 일반행정 › 사내 행사</small><h1>🎉 {ev.name} · 준비 보드</h1></div>
        <nav className="gp-tabs noprint"><Link href="/ga/event">📊 참석 집계</Link><Link href="/ga/event/prep" className="on">✅ 준비 보드</Link><Link href="/ga/event/card">💌 초대장</Link></nav>
        <span className="sp" />
        <button className="ge-btn g noprint" onClick={() => setEvEd({ ...ev, shift: true })}>⚙ 행사 정보</button>
        <PrintButton label="인쇄·PDF" orient="land" className="ge-btn" />
      </div>
      {msg && <div className="ge-msg noprint">{msg}</div>}

      <div className="gp-kpis">
        <div className="gp-kpi main"><small>행사까지</small><b>{s.left > 0 ? `D-${s.left}` : s.left === 0 ? "D-DAY" : `D+${-s.left}`}</b><div className="d">{md(ev.date)}({wd}) {ev.time} · {ev.place}</div></div>
        <div className="gp-kpi"><small>체크리스트</small><b>{s.pct}<i>%</i></b><div className="d">{s.done}/{s.all} 완료 · 7일 안 마감 {s.week}{s.late ? <> · <span className="gp-late">기한 지남 {s.late}</span></> : null}</div></div>
        <div className="gp-kpi"><small>식순</small><b>{prog.length}<i>순서</i></b><div className="d">{prog.length ? `${toT(s.st)} ~ ${toT(s.en)} (${s.en - s.st}분)` : "아직 없음"}</div></div>
        <div className="gp-kpi"><small>경품 예산</small><b>{won(s.budget)}<i>원</i></b><div className="d">경품 {p.prize.length}종 · {s.qty}개{tot ? ` · 1인당 ${won(Math.round(s.budget / tot))}원` : ""}</div></div>
        <div className="gp-kpi"><small>참석 인원 · 경품 지급</small><b>{tot}<i>명</i></b><div className="d">{people.linked ? `본인 ${people.me} + 가족 ${people.fam}` : "참석 집계 연결 전"} · 지급 {s.given}/{s.qty}</div></div>
      </div>

      {!p.check.length && !p.prog.length && (
        <div className="gp-seed noprint"><b>처음이면 기본 틀로 시작하세요.</b> 체크리스트 25개(장소·식사 · 초대·안내 · 제작물·소품 · 경품·레크리에이션 · 진행·식순 · 예산·정산, 기한은 행사일 기준)와 식순 8개({ev.time} 시작)를 채웁니다. 담당·기한·시간은 고쳐 쓰면 됩니다.
          <button className="ge-btn" disabled={busy} onClick={() => run(prepSeed)}>기본 틀로 채우기</button></div>
      )}

      <div className="gp-cathead noprint">
        <b>✅ 체크리스트</b><small>항목 구분별 · 기한 순</small><span className="sp" />
        <button type="button" className="ge-btn g s" onClick={() => openCats("check")}>⚙ 구분 관리</button>
      </div>
      <div className="gp-lanes" style={{ ["--n" as string]: p.cats.length }}>
        {p.cats.map((cat) => {
          const l = p.check.filter((x) => x.cat === cat).sort((a, b) => Number(a.done) - Number(b.done) || (a.due || "9").localeCompare(b.due || "9"));
          const d = l.filter((x) => x.done).length, col = catColor(p.cats, cat), lt = l.filter((x) => isLate(x, today)).length;
          return (
            <div key={cat} className="gp-lane" style={{ ["--cc" as string]: col }}>
              <h4><span className="gp-ph" style={{ background: col }}>{cat}</span>{lt > 0 && <span className="gp-late">⚠{lt}</span>}<span className="n">{d}/{l.length}</span></h4>
              <Bar pct={l.length ? (d / l.length) * 100 : 0} c={col} />
              {l.map((x) => {
                const late = isLate(x, today), left = x.due ? leftDays(today, x.due) : null;
                return (
                  <div key={x.id} className={`gp-tc${x.done ? " done" : ""}${late ? " lt" : ""}`}>
                    <input type="checkbox" className="gp-ck" checked={x.done} onChange={() => toggle(x)} aria-label={`${x.task} 완료`} />
                    <span className="tx"><b>{x.task}</b><small>{x.owner || "담당 미정"}{x.due ? ` · ${md(x.due)}` : ""}
                      {!x.done && left !== null && (late ? <> · <span className="gp-late">{-left}일 지남</span></> : left <= 7 ? <> · <span className="gp-soon">{left === 0 ? "오늘" : `D-${left}`}</span></> : null)}
                      {x.note ? ` · ${x.note}` : ""}</small></span>
                    <Acts type="check" row={x} name={x.task} />
                  </div>
                );
              })}
              <button type="button" className="gp-add noprint" onClick={() => open("check", undefined, cat)}>＋ 추가</button>
            </div>
          );
        })}
      </div>

      <div className="gp-bot">
        <div className="gp-card">
          <h3>🕰 일정표(식순) <span className="r">{prog.length ? `${toT(s.st)} ~ ${toT(s.en)} · ${s.en - s.st}분` : ""} <Add type="prog" label="순서" /></span></h3>
          {prog.length ? <>
            <div className="gp-ribbon">{prog.map((x) => <div key={x.id} style={{ flex: x.min, background: KD_C[x.kind] ?? "#667085" }} title={`${x.start} ${x.title} (${x.min}분)`}>{x.min >= 15 ? x.title.split("·")[0] : ""}</div>)}</div>
            <div className="gp-ticks"><span>{toT(s.st)}</span><span>{toT(s.st + Math.round((s.en - s.st) / 2))}</span><span>{toT(s.en)} 끝</span></div>
            <div className="gp-key">{kindMin.map((k) => <span key={k.l}><i style={{ background: k.c }} />{k.l} {k.n}분</span>)}</div>
            <div className="gp-tl">{prog.map((x, i) => {
              const gap = i > 0 && toM(x.start) !== toM(prog[i - 1].start) + prog[i - 1].min;
              return (
                <div key={x.id} className="it" style={{ ["--c" as string]: KD_C[x.kind] }}>
                  <b className="tm">{x.start}</b>
                  <span className="tx"><b>{x.title}</b> <small>{[x.min ? `${x.start} ~ ${toT(toM(x.start) + x.min)} (${x.min}분)` : "", x.who, x.desc].filter(Boolean).join(" · ")}</small>{gap && <small className="gp-late"> · 앞 순서와 시간이 안 이어짐</small>}</span>
                  <span className="gp-chip" style={{ background: `${KD_C[x.kind]}22`, color: KD_C[x.kind] }}>{x.kind}</span>
                  <Acts type="prog" row={x} name={x.title} />
                </div>
              );
            })}</div>
          </> : <p className="gp-none">식순이 없습니다. ＋ 순서로 넣거나 위의 기본 틀로 채우세요.</p>}
        </div>

        <div className="gp-card">
          <h3>🎁 경품·상품 <span className="r"><small>구분별 · 상태 순</small><button type="button" className="ge-btn g s noprint" onClick={() => openCats("prize")}>⚙ 구분 관리</button><Add type="prize" label="경품" /></span></h3>
          {p.prize.length ? <>
            <div className="gp-flex">
              <Ring parts={rankWon} big={`${Math.round(s.budget / 10000)}만`} small="경품 예산(원)" />
              <div style={{ flex: 1 }}>
                <div className="gp-stk">{stQty.map((x) => x.n ? <i key={x.st} style={{ width: `${(x.n / Math.max(1, s.qty)) * 100}%`, background: PS_C[x.st] }} title={`${x.st} ${x.n}개`} /> : null)}</div>
                <div className="gp-key">{stQty.map((x) => <span key={x.st}><i style={{ background: PS_C[x.st] }} />{x.st} {x.n}개</span>)}</div>
                <div className="gp-key">{rankWon.map((x) => <span key={x.l}><i style={{ background: x.c }} />{x.l} {Math.round(x.n / 10000)}만</span>)}</div>
                <small className="gp-mut">예산 {won(s.budget)}원{tot ? ` · 1인당 ${won(Math.round(s.budget / tot))}원` : ""} · 지급 {s.given}/{s.qty}</small>
              </div>
            </div>
            <div className="gp-pf noprint">
              <button type="button" className={pf ? "" : "on"} onClick={() => setPf("")}>전체 {p.prize.length}</button>
              {stQty.map((x) => <button type="button" key={x.st} className={pf === x.st ? "on" : ""} style={{ ["--c" as string]: PS_C[x.st] }} onClick={() => setPf(pf === x.st ? "" : x.st)}><i />{x.st} {x.k}</button>)}
            </div>
            <div className="gp-pz">
              {groups.filter((g) => g.l.length).map((g) => (
                <div key={g.r} className="gp-pg" style={{ ["--cc" as string]: g.c }}>
                  <div className="h">
                    <span className="gp-ph" style={{ background: g.c }}>{g.r}</span>
                    <small>{g.all.length}종 · {g.qty}개 · 지급 {g.given}/{g.qty}</small>
                    <b>{won(g.sum)}원</b>
                    <button type="button" className="gp-ic noprint" title={`${g.r}에 경품 추가`} onClick={() => open("prize", undefined, g.r)}>＋</button>
                  </div>
                  {g.l.map((x) => {
                    const w = winnersOf(x);
                    return (
                      <div key={x.id} className={`gp-pr${x.status === "지급 완료" ? " done" : ""}`}>
                        <span className="it"><b>{x.item}</b>{(x.shop || w.length > 0) && <small>{x.shop}{x.shop && w.length ? " · " : ""}{w.length ? `🎯 ${w.join(", ")}${w.length < x.qty ? ` (남은 ${x.qty - w.length})` : ""}` : ""}</small>}</span>
                        <span className="q">{x.qty}개 × {won(x.price)}</span>
                        <b className="m">{won(x.qty * x.price)}</b>
                        <button type="button" className="gp-chip st" style={{ background: `${PS_C[x.status]}22`, color: PS_C[x.status] }} title="누르면 다음 단계로" onClick={() => nextSt(x)}>{x.status}</button>
                        <Acts type="prize" row={x} name={x.item} />
                      </div>
                    );
                  })}
                </div>
              ))}
              {pf && !groups.some((g) => g.l.length) && <p className="gp-none">&lsquo;{pf}&rsquo; 상태인 경품이 없습니다.</p>}
              <div className="gp-ptot"><span>합계</span><small>{p.prize.length}종 · {s.qty}개 · 지급 {s.given}/{s.qty}</small><b>{won(s.budget)}원</b></div>
              {!pf && emptyG.length > 0 && (
                <div className="gp-pempty noprint"><small>빈 구분</small>{emptyG.map((g) => <button type="button" key={g.r} style={{ ["--c" as string]: g.c }} onClick={() => open("prize", undefined, g.r)}>＋ {g.r}</button>)}</div>
              )}
            </div>
          </> : <p className="gp-none">경품이 없습니다. ＋ 경품으로 구분·품목·수량·단가를 넣으세요. 구분(1등·2등·근속 포상·게임 상품 …)은 ⚙ 구분 관리에서 바꿉니다.</p>}
        </div>
      </div>

      {ed && (
        <div className="gp-modal noprint" onClick={(e) => { if (e.target === e.currentTarget) setEd(null); }}>
          <form className="gp-mbox" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <h3>{FIELDS[ed.type].name} {ed.isNew ? "등록" : "고치기"}</h3>
            <div className="gp-mgrid">
              {FIELDS[ed.type].f.map(([k, l, t, opts, wide]) => {
                const v = ed.row[k];
                const set = (nv: string | number | boolean) => setEd({ ...ed, row: { ...ed.row, [k]: nv } });
                if (t === "check") return <label key={k} className="c"><input type="checkbox" className="gp-ck" checked={!!v} onChange={(e) => set(e.target.checked)} /> {l}</label>;
                if (t === "select") return <label key={k} className={wide ? "w" : ""}>{l}<select value={String(v)} onChange={(e) => set(e.target.value)}>{(k === "cat" ? p.cats : k === "rank" ? p.pcats : opts!).map((o) => <option key={o}>{o}</option>)}</select></label>;
                return <label key={k} className={wide ? "w" : ""}>{l}<input type={t} value={String(v ?? "")} min={t === "number" ? 0 : undefined} autoFocus={k === "task" || k === "title" || k === "item"} onChange={(e) => set(t === "number" ? Number(e.target.value) : e.target.value)} /></label>;
              })}
            </div>
            {ed.type === "prize" && <p className="gp-mut">금액 {won(Number(ed.row.qty) * Number(ed.row.price))}원 · 당첨자가 수량만큼 차면 상태를 &lsquo;지급 완료&rsquo;로 바꾸세요.</p>}
            <div className="gp-mfoot">
              <button className="ge-btn" disabled={busy}>{busy ? "저장 중…" : "저장"}</button>
              <button type="button" className="ge-btn g" onClick={() => setEd(null)}>닫기</button>
              <span className="sp" />
              {!ed.isNew && <button type="button" className="ge-btn del" disabled={busy} onClick={() => del(ed.type, String(ed.row.id), String(ed.row.task ?? ed.row.title ?? ed.row.item))}>🗑 지우기</button>}
            </div>
          </form>
        </div>
      )}

      {catEd && (
        <div className="gp-modal noprint" onClick={(e) => { if (e.target === e.currentTarget) setCatEd(null); }}>
          <form className="gp-mbox" onSubmit={(e) => { e.preventDefault(); run(() => prepSetCats(catEd.rows, catEd.moveTo, catEd.kind), () => setCatEd(null)); }}>
            <h3>⚙ {catEd.kind === "prize" ? "경품" : "체크리스트"} 구분 관리</h3>
            <p className="gp-mut" style={{ marginTop: -6 }}>이름을 바꾸면 그 구분의 {catEd.kind === "prize" ? "경품" : "할 일"}도 같이 바뀝니다. 순서는 ↑↓, 지운 구분의 {catEd.kind === "prize" ? "경품" : "할 일"}은 아래에서 고른 구분으로 옮깁니다.</p>
            <div className="gp-cats">
              {catEd.rows.map((r, i) => {
                const n = !r.from ? 0 : catEd.kind === "prize" ? p.prize.filter((x) => x.rank === r.from).length : p.check.filter((x) => x.cat === r.from).length;
                const unit = catEd.kind === "prize" ? "경품" : "할 일";
                const set = (rows: typeof catEd.rows) => setCatEd({ ...catEd, rows });
                return (
                  <div key={i} className="gp-catrow">
                    <i style={{ background: (catEd.kind === "prize" ? rankColor : catColor)(catEd.rows.map((x) => x.name), r.name) }} />
                    <input value={r.name} placeholder={catEd.kind === "prize" ? "구분 이름 (예: 행운상)" : "구분 이름 (예: 장소·식사)"} autoFocus={!r.from && i === catEd.rows.length - 1} onChange={(e) => set(catEd.rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                    <small>{r.from ? `${unit} ${n}` : "새 구분"}{r.from && r.name !== r.from ? ` · 원래 '${r.from}'` : ""}</small>
                    <button type="button" className="gp-ic" disabled={i === 0} onClick={() => { const a = [...catEd.rows]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; set(a); }}>↑</button>
                    <button type="button" className="gp-ic" disabled={i === catEd.rows.length - 1} onClick={() => { const a = [...catEd.rows]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; set(a); }}>↓</button>
                    <button type="button" className="gp-ic x" title={n ? `${unit} ${n}개는 옮겨집니다` : "지우기"} onClick={() => set(catEd.rows.filter((_, j) => j !== i))}>✕</button>
                  </div>
                );
              })}
            </div>
            <button type="button" className="gp-add" onClick={() => setCatEd({ ...catEd, rows: [...catEd.rows, { from: "", name: "" }] })}>＋ 구분 추가</button>
            {(catEd.kind === "prize" ? p.pcats : p.cats).some((c) => !catEd.rows.some((r) => r.from === c)) && (
              <label className="gp-move">지운 구분의 {catEd.kind === "prize" ? "경품" : "할 일"}을 옮길 곳
                <select value={catEd.moveTo} onChange={(e) => setCatEd({ ...catEd, moveTo: e.target.value })}>{catEd.rows.filter((r) => r.name.trim()).map((r) => <option key={r.name}>{r.name}</option>)}</select></label>
            )}
            <div className="gp-mfoot"><button className="ge-btn" disabled={busy}>저장</button><button type="button" className="ge-btn g" onClick={() => setCatEd(null)}>닫기</button></div>
          </form>
        </div>
      )}

      {evEd && (
        <div className="gp-modal noprint" onClick={(e) => { if (e.target === e.currentTarget) setEvEd(null); }}>
          <form className="gp-mbox" onSubmit={(e) => { e.preventDefault(); run(() => prepSetEvent(evEd, evEd.shift), () => setEvEd(null)); }}>
            <h3>⚙ 행사 정보</h3>
            <div className="gp-mgrid">
              <label className="w">행사 이름<input value={evEd.name} onChange={(e) => setEvEd({ ...evEd, name: e.target.value })} /></label>
              <label>날짜<input type="date" value={evEd.date} onChange={(e) => setEvEd({ ...evEd, date: e.target.value })} /></label>
              <label>시작 시각<input type="time" value={evEd.time} onChange={(e) => setEvEd({ ...evEd, time: e.target.value })} /></label>
              <label className="w">장소<input value={evEd.place} onChange={(e) => setEvEd({ ...evEd, place: e.target.value })} /></label>
              {evEd.date !== ev.date && <label className="c w"><input type="checkbox" className="gp-ck" checked={evEd.shift} onChange={(e) => setEvEd({ ...evEd, shift: e.target.checked })} /> 체크리스트 기한도 {dd(ev.date, evEd.date) > 0 ? "+" : ""}{dd(ev.date, evEd.date)}일 같이 옮기기</label>}
            </div>
            <div className="gp-mfoot"><button className="ge-btn" disabled={busy}>저장</button><button type="button" className="ge-btn g" onClick={() => setEvEd(null)}>닫기</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
