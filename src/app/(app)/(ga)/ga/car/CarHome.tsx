"use client";
/** 차량관리 홈 (2026-12-16 시안 'A+C 합침' 적용): 차량 × 월 일정판, 줄마다 왼쪽에 차량 카드.
 *  위 = 요약 칩, 아래 = 보험 만기 · 올해 보험료 · 챙길 일. 카드·칸을 누르면 오른쪽 서랍에 그 차 상세. */
import Link from "next/link";
import { useMemo, useState } from "react";
import type { CarCard, CarHomeData, CarKind, CarMark } from "@/lib/총무/car";

const won = (n: number) => n.toLocaleString("ko-KR");
const dd = (today: string, d: string) => Math.round((Date.parse(d) - Date.parse(today)) / 864e5);
const pk = (p: string) => p.replace(/\s+/g, "");
const DEPT_ORDER = ["현장팀", "영업팀", "관리팀", "임원"];
const rank = (d: string) => { const i = DEPT_ORDER.indexOf(d); return i < 0 ? 99 : i; };

function Dday({ today, day }: { today: string; day: string }) {
  if (!day) return <span className="pill n">만기 없음</span>;
  const d = dd(today, day);
  return <span className={`pill ${d <= 30 ? "r" : d <= 90 ? "o" : "n"}`} title={`보험 만기 ${day}`}>{d < 0 ? `${-d}일 지남` : `D-${d}`}</span>;
}

function CarSvg({ kind, hex }: { kind: CarKind; hex: string }) {
  const body = {
    sedan: "M14 58 L30 40 Q38 32 52 31 L110 31 Q124 31 134 40 L152 52 Q168 54 170 62 L170 70 L10 70 L10 62 Q10 58 14 58Z",
    van: "M12 66 L12 30 Q12 20 24 20 L120 20 Q134 20 144 32 L164 50 Q170 54 170 62 L170 70 L12 70Z",
    truck: "M10 70 L10 34 L96 34 L96 70Z M100 70 L100 26 L138 26 Q146 26 152 36 L166 52 Q170 56 170 62 L170 70Z",
    suv: "M12 60 L26 34 Q32 26 46 26 L118 26 Q130 26 138 34 L156 50 Q170 52 170 60 L170 70 L12 70Z",
  }[kind];
  const win = kind === "truck" ? "M108 32 L136 32 Q142 32 146 38 L156 50 L108 50Z" : kind === "van" ? "M100 26 L122 26 Q132 26 140 36 L152 48 L100 48Z M30 26 L90 26 L90 46 L30 46Z" : "M40 36 L84 36 L84 50 L30 50Z M90 36 L118 36 Q126 36 132 42 L140 50 L90 50Z";
  return (
    <svg viewBox="0 0 180 90" aria-hidden>
      <ellipse cx="90" cy="80" rx="78" ry="5" fill="#0c399412" />
      <path d={body} fill={hex} stroke="#17213a55" strokeWidth="1.5" />
      <path d={win} fill="#cfe0ff" opacity=".9" />
      <circle cx="44" cy="70" r="12" fill="#17213a" /><circle cx="44" cy="70" r="5" fill="#cfd6e2" />
      <circle cx="140" cy="70" r="12" fill="#17213a" /><circle cx="140" cy="70" r="5" fill="#cfd6e2" />
    </svg>
  );
}

const MK: Record<CarMark["kind"], string> = { pay: "pay", ins: "ins", insp: "insp", fix: "fix", acc: "acc", fine: "acc", log: "log" };

export default function CarHome({ d }: { d: CarHomeData }) {
  const { today, cars, marks, todo, hrefs } = d;
  const yNow = +today.slice(0, 4);
  const [y0, setY0] = useState(yNow);
  const [mode, setMode] = useState<"dept" | "due">("dept");
  const [open, setOpen] = useState<CarCard | null>(null);
  const curM = today.slice(0, 7);
  // 보는 기간: y0년 1월 ~ 다음 해 3월 (15달)
  const months = useMemo(() => Array.from({ length: 15 }, (_, i) => { const y = y0 + Math.floor(i / 12), m = (i % 12) + 1; return { y, m, k: `${y}-${String(m).padStart(2, "0")}` }; }), [y0]);
  const byCell = useMemo(() => {
    const o: Record<string, CarMark[]> = {};
    for (const m of marks) (o[`${pk(m.plate)}|${m.month}`] ??= []).push(m);
    return o;
  }, [marks]);

  // 묶음
  const groups: { title: string; sub: string; cars: CarCard[] }[] = useMemo(() => {
    if (mode === "due") return [{ title: "보험 만기 순", sub: "", cars: [...cars].sort((a, b) => (a.insEnd || "9").localeCompare(b.insEnd || "9")) }];
    const ds = [...new Set(cars.map((c) => c.dept || "부서 없음"))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, "ko"));
    return ds.map((dp) => {
      const cs = cars.filter((c) => (c.dept || "부서 없음") === dp);
      const who = [...new Set(cs.map((c) => c.driver).filter(Boolean))];
      const conds = [...new Set(cs.map((c) => (c.insCond.split("·")[1] ?? "").trim()).filter(Boolean))];
      return { title: `${dp} ${cs.length}대`, sub: [who.join(" · "), conds.length === 1 ? `${conds[0]} 운전` : ""].filter(Boolean).join(" · "), cars: cs };
    });
  }, [cars, mode]);

  // 요약
  const soon90 = cars.filter((c) => c.insEnd && dd(today, c.insEnd) >= 0 && dd(today, c.insEnd) <= 90).length;
  const payY = (y: number) => d.pays.filter((p) => p.day.startsWith(String(y)));
  const sumY = payY(yNow).reduce((a, p) => a + p.amount, 0);
  const plates = (y: number) => new Set(payY(y).filter((p) => p.amount).map((p) => pk(p.plate)));
  const both = [...plates(yNow)].filter((p) => plates(yNow - 1).has(p));
  const sumBoth = (y: number) => payY(y).filter((p) => both.includes(pk(p.plate))).reduce((a, p) => a + p.amount, 0);
  const diff = sumBoth(yNow - 1) ? Math.round(((sumBoth(yNow) - sumBoth(yNow - 1)) / sumBoth(yNow - 1)) * 100) : null;
  const top = [...payY(yNow)].sort((a, b) => b.amount - a.amount)[0];
  const topCar = top && cars.find((c) => pk(c.plate) === pk(top.plate));
  const logCars = cars.filter((c) => c.logReq);
  const lastLog = logCars.map((c) => c.lastLog).filter(Boolean).sort()[0];
  const noInsp = cars.filter((c) => !c.inspEnd).length;
  const due = [...cars].filter((c) => c.insEnd).sort((a, b) => a.insEnd.localeCompare(b.insEnd));

  const cellOf = (c: CarCard, k: string, i: number) => {
    const ms = (byCell[`${pk(c.plate)}|${k}`] ?? []).sort((a, b) => a.day.localeCompare(b.day));
    const hasLog = ms.some((m) => m.kind === "log");
    const miss = c.logReq && !hasLog && k <= curM && k >= (c.bought || "0").slice(0, 7);
    const prevMiss = miss && i > 0 && (() => { const pkm = months[i - 1].k; return !(byCell[`${pk(c.plate)}|${pkm}`] ?? []).some((m) => m.kind === "log") && pkm >= (c.bought || "0").slice(0, 7); })();
    return (
      <div key={k} className={`gc-cell${k === curM ? " now" : ""}${miss ? " miss" : ""}${open?.id === c.id ? " on" : ""}`} onClick={() => setOpen(c)}>
        {miss && !prevMiss && <span className="mk no">운행일지 없음 →</span>}
        {ms.map((m, j) => <span key={j} className={`mk ${MK[m.kind]}`} title={`${m.day} ${m.label}${m.amount ? ` · ${won(m.amount)}원` : ""}`}>{m.label}</span>)}
      </div>
    );
  };

  return (
    <div className="gc">
      <div className="gc-hd">
        <div><small>01 총무관리 › 차량관리</small><h1>차량관리</h1></div>
        <span className="pill b">{today.replaceAll("-", ".")}</span>
        <span className="pill n">법인차량 {cars.length}대{[...new Set(cars.map((c) => c.insurer).filter(Boolean))].length === 1 ? ` · ${cars[0]?.insurer}` : ""}</span>
        <div className="sp" />
        <Link className="gc-btn g" href={hrefs.vehicles}>🚗 차량 대장</Link>
        <Link className="gc-btn g" href={hrefs.drivelog}>📒 운행일지</Link>
        <Link className="gc-btn g" href={hrefs.vehpay}>🛡 보험료</Link>
        <Link className="gc-btn g" href={hrefs.vehfix}>🔧 정비·사고·과태료</Link>
        <Link className="gc-btn" href={`${hrefs.drivelog}#form`}>＋ 운행 기록 쓰기</Link>
      </div>

      <div className="gc-chips">
        <span className="chip">🚗 법인차량 <b>{cars.length}대</b></span>
        <span className="chip">🛡 90일 안 보험 만기 <b className={soon90 ? "r" : ""}>{soon90}대</b></span>
        <span className="chip">💳 {yNow} 보험료 <b>{Math.round(sumY / 1e4).toLocaleString("ko-KR")}만원</b></span>
        {logCars.length > 0 && <span className="chip">📒 운행일지 <b className="r">{lastLog ? `마지막 ${lastLog}` : "기록 없음"}</b></span>}
        <span className="chip">🔎 검사 만기 미입력 <b className={noInsp ? "o" : ""}>{noInsp}대</b></span>
      </div>

      <div className="gc-bar">
        <button type="button" className="gc-btn g" onClick={() => setY0((y) => y - 1)} aria-label="한 해 앞">‹</button>
        <b>{y0}년 + {y0 + 1}년 1~3월</b>
        <button type="button" className="gc-btn g" onClick={() => setY0((y) => y + 1)} aria-label="한 해 뒤">›</button>
        {y0 !== yNow && <button type="button" className="gc-lnk" onClick={() => setY0(yNow)}>올해로</button>}
        <div className="gc-seg"><button type="button" className={mode === "dept" ? "on" : ""} onClick={() => setMode("dept")}>부서별</button><button type="button" className={mode === "due" ? "on" : ""} onClick={() => setMode("due")}>만기 순</button></div>
        <span className="tip">차량 카드나 칸을 누르면 그 차 상세</span>
      </div>

      <div className="gc-yr" role="table">
        <div className="gc-h first">차량 ({cars.length}대)</div>
        {months.map((x) => <div key={x.k} className={`gc-h${x.y > y0 ? " nx" : ""}${x.k === curM ? " now" : ""}`}>{x.y > y0 ? `${String(x.y).slice(2)}.` : ""}{x.m}월</div>)}
        {groups.map((g) => [
          mode === "dept" ? <div key={`g-${g.title}`} className="gc-g"><b>{g.title}</b><small>{g.sub}</small></div> : null,
          ...g.cars.map((c) => [
            <div key={`c-${c.id}`} className={`gc-card${open?.id === c.id ? " on" : ""}`} onClick={() => setOpen(c)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") setOpen(c); }}>
              <div className="ic"><CarSvg kind={c.kind} hex={c.hex} /></div>
              <div className="tx">
                <div className="l1"><span className="plate">{c.plate}</span><Dday today={today} day={c.insEnd} />{c.acc > 0 && <span className="pill o">사고·과태료 {c.acc}</span>}{c.status !== "운행 중" && <span className="pill o">{c.status}</span>}</div>
                <b className="m">{c.model}</b>
                <div>{[c.year && `${c.year}년식`, c.fuel].filter(Boolean).join(" · ")}{c.dept || c.driver ? <> · 👤 {c.dept} <b>{c.driver}</b></> : null}</div>
                <div className="l3">{c.insCond && <span className="pill n">🛡 {c.insCond}</span>}{c.inspEnd ? <span className={`pill ${dd(today, c.inspEnd) <= 30 ? "o" : "n"}`}>검사 {c.inspEnd.slice(2).replaceAll("-", ".")}</span> : <span className="pill o">검사 입력 필요</span>}</div>
              </div>
            </div>,
            ...months.map((x, i) => cellOf(c, x.k, i)),
          ]),
        ])}
      </div>
      <div className="gc-leg"><span><i className="ins" />보험 만기</span><span><i className="pay" />보험료 납부</span><span><i className="log" />운행일지 있음</span><span><i className="no" />운행일지 없음</span><span><i className="acc" />사고·과태료</span><span><i className="fix" />정비·검사</span></div>

      <div className="gc-row">
        <div className="gc-box"><h3>⏰ 보험 만기 <Link href={hrefs.vehpay} className="more">보험료 ›</Link></h3>
          <ul className="gc-due">{due.map((c) => <li key={c.id} onClick={() => setOpen(c)}><span className="plate">{c.plate}</span><span>{c.model}<br /><small>{c.insEnd.replaceAll("-", ".")} · {c.insurer}</small></span><span className="w"><Dday today={today} day={c.insEnd} /></span></li>)}</ul>
        </div>
        <div className="gc-box"><h3>💳 {yNow}년 보험료 <span className="pill n">{plates(yNow).size}대</span></h3>
          <div className="gc-cost">
            <div><small>합계</small><b className="num">{won(sumY)}<small>원</small></b></div>
            <div><small>한 대 평균</small><b className="num">{plates(yNow).size ? won(Math.round(sumY / plates(yNow).size)) : 0}<small>원</small></b></div>
            <div><small>가장 많이</small><b>{topCar?.model ?? top?.plate ?? "-"}</b><br /><small>{top ? `${won(top.amount)}원` : ""}</small></div>
            <div><small>지난해보다</small><b className={`num ${diff !== null && diff <= 0 ? "ok" : "r"}`}>{diff === null ? "-" : `${diff > 0 ? "+" : ""}${diff}%`}</b><br /><small>같은 {both.length}대 비교</small></div>
          </div>
          {diff !== null && <p className="tip">{yNow - 1}년 같은 {both.length}대 {won(sumBoth(yNow - 1))}원 → {yNow}년 {won(sumBoth(yNow))}원</p>}
        </div>
        <div className="gc-box"><h3>⚠ 챙길 일</h3>
          {todo.length ? <ul className="gc-due chk">{todo.map((t, i) => <li key={i}><span className={`pill ${t.level}`}>{t.tag}</span><span>{t.text}</span>{t.href && <Link className="w more" href={t.href}>처리 ›</Link>}</li>)}</ul> : <p className="tip">챙길 일이 없어요.</p>}
        </div>
      </div>

      {open && <Drawer c={open} d={d} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Drawer({ c, d, onClose }: { c: CarCard; d: CarHomeData; onClose: () => void }) {
  const pays = d.pays.filter((p) => pk(p.plate) === pk(c.plate));
  const fixes = d.fixes.filter((f) => pk(f.plate) === pk(c.plate));
  const logs = Object.entries(d.logMonths[pk(c.plate)] ?? {}).sort((a, b) => b[0].localeCompare(a[0]));
  const q = encodeURIComponent(c.plate);
  return (
    <>
      <div className="gc-dim" onClick={onClose} />
      <aside className="gc-drawer" role="dialog" aria-label={`${c.plate} 상세`}>
        <div className="dh"><div className="ic"><CarSvg kind={c.kind} hex={c.hex} /></div>
          <div><span className="plate">{c.plate}</span><h2>{c.model}</h2><small>{[c.year && `${c.year}년식`, c.fuel, c.color].filter(Boolean).join(" · ")}</small></div>
          <button type="button" className="x" onClick={onClose} aria-label="닫기">✕</button></div>
        <dl className="gc-dl">
          <dt>관리 부서</dt><dd>{c.dept || "-"}</dd><dt>담당·주 사용자</dt><dd>{c.driver || "-"}</dd>
          <dt>보유</dt><dd>{[c.own, c.bought && `${c.bought} 부터`].filter(Boolean).join(" · ") || "-"}</dd>
          <dt>차량가액</dt><dd>{c.val ? `${won(c.val)}원` : "-"}</dd>
          <dt>보험</dt><dd>{c.insurer || "-"} · 만기 {c.insEnd || "-"} <Dday today={d.today} day={c.insEnd} /></dd>
          <dt>운전 조건</dt><dd>{c.insCond || "-"}</dd>
          <dt>자동차검사</dt><dd>{c.inspEnd || <span className="pill o">입력 필요</span>}</dd>
          <dt>운행일지</dt><dd>{c.logReq ? (c.lastLog ? `마지막 ${c.lastLog}` : <span className="pill r">기록 없음</span>) : "안 씀"}</dd>
          {c.note && <><dt>비고</dt><dd>{c.note}</dd></>}
        </dl>
        <div className="acts">
          <Link className="gc-btn" href={c.edit}>대장에서 고치기</Link>
          <Link className="gc-btn g" href={`${d.hrefs.drivelog}#form`}>＋ 운행 기록</Link>
          <Link className="gc-btn g" href={`${d.hrefs.vehfix}#form`}>＋ 정비·사고·과태료</Link>
          <Link className="gc-btn g" href={`${d.hrefs.vehpay}#form`}>＋ 보험료 납부</Link>
        </div>
        <h3>🛡 보험료 납부 <Link className="more" href={`${d.hrefs.vehpay}?q=${q}`}>모두 ›</Link></h3>
        {pays.length ? <table className="gc-t"><tbody>{pays.slice(0, 8).map((p, i) => <tr key={i}><td>{p.day}</td><td>{p.to ? `~ ${p.to}` : ""}</td><td className="r">{p.amount ? `${won(p.amount)}원` : "-"}</td></tr>)}</tbody></table> : <p className="tip">기록이 없어요.</p>}
        <h3>🔧 정비·사고·과태료 <Link className="more" href={`${d.hrefs.vehfix}?q=${q}`}>모두 ›</Link></h3>
        {fixes.length ? <table className="gc-t"><tbody>{fixes.slice(0, 8).map((f, i) => <tr key={i}><td>{f.day}</td><td><span className="pill n">{f.kind}</span> {f.what}</td><td className="r">{f.amount ? `${won(f.amount)}원` : ""}</td></tr>)}</tbody></table> : <p className="tip">기록이 없어요.</p>}
        <h3>📒 운행일지 <Link className="more" href={`${d.hrefs.drivelog}?q=${q}`}>모두 ›</Link></h3>
        {logs.length ? <p className="tip">{logs.slice(0, 12).map(([m, n]) => `${m} ${n}건`).join(" · ")}</p> : <p className="tip">사이트에 쓴 운행 기록이 없어요.</p>}
      </aside>
    </>
  );
}
