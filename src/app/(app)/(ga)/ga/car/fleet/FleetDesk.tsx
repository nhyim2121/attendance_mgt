"use client";
/** 법인차량 대장 (2026-12-17 시안 'F 서류 점검표 + C 차 한 대' 적용).
 *  위 = 차 × 서류 점검표 — 줄을 누르면 그 차, 칸을 누르면 그 서류(없으면 바로 올리기).
 *  아래 = 고른 차 한 대: 서류함(칸마다 열기·올리기·칸 옮기기·지우기) · 기본 · 보험 · 검사·정비. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import type { FleetCar, FleetData, FleetDoc } from "@/lib/총무/fleet";
import { DOC_KINDS, kindLabel } from "@/lib/총무/fleetDocs";
import CarSvg from "../CarSvg";
import { deleteCarDoc, moveCarDoc, uploadCarDocs } from "./actions";

const won = (n: number) => n.toLocaleString("ko-KR");
const dot = (s: string) => s.replaceAll("-", ".");
const dd = (today: string, d: string) => Math.round((Date.parse(d) - Date.parse(today)) / 864e5);
const DEPTS = ["현장팀", "영업팀", "관리팀", "임원"];
const kb = (n: number) => (n > 1e6 ? `${(n / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`);
const fileUrl = (id: number) => `/api/ga/file/${id}`;

type Cell = "ok" | "two" | "no" | "old" | "na" | "dash";
const CellMark = ({ s, n, title, onClick }: { s: Cell; n: number; title: string; onClick?: () => void }) => (
  <button type="button" className={`d ${s}`} title={title} onClick={onClick} disabled={s === "na"}>
    {s === "ok" ? "✓" : s === "two" ? n : s === "no" ? "✕" : s === "old" ? "!" : s === "na" ? "·" : "—"}
  </button>
);

function insPill(today: string, day: string) {
  if (!day) return { cls: "n", txt: "만기 없음" };
  const d = dd(today, day);
  return { cls: d <= 30 ? "r" : d <= 60 ? "o" : "g", txt: d < 0 ? `${-d}일 지남` : `D-${d}` };
}
function inspPill(today: string, c: FleetCar) {
  if (!c.inspEnd) return { cls: "o", txt: "확인 필요", sub: "새 등록증 보고 입력" };
  const d = dd(today, c.inspEnd);
  return { cls: d < 0 ? "r" : d <= 31 ? "r" : d <= 90 ? "o" : "g", txt: d < 0 ? `${-d}일 지남` : d <= 400 ? `D-${d}` : `${c.inspEnd.slice(0, 4)}년`, sub: dot(c.inspEnd) };
}

export default function FleetDesk({ d, pick }: { d: FleetData; pick: number }) {
  const { today, years, hrefs } = d;
  const router = useRouter();
  const [dept, setDept] = useState("전체");
  const [sel, setSel] = useState(pick && d.cars.some((c) => c.id === pick) ? pick : d.cars[0]?.id ?? 0);
  const [tab, setTab] = useState<"서류" | "기본" | "보험" | "검사·정비">("서류");
  const [focus, setFocus] = useState("");
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [busy, start] = useTransition();
  const detRef = useRef<HTMLDivElement>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  const cars = useMemo(() => d.cars.filter((c) => dept === "전체" || c.dept === dept), [d.cars, dept]);
  const c = d.cars.find((x) => x.id === sel) ?? d.cars[0];
  const thisY = +today.slice(0, 4);
  const allMiss = d.cars.reduce((s, x) => s + x.check.miss.length, 0);
  const allDocs = d.cars.reduce((s, x) => s + x.docs.length, 0);
  const regOld = d.cars.filter((x) => x.check.regOld).length;

  const docsOf = (x: FleetCar, k: string) => x.docs.filter((f) => f.kind === k);
  function cellOf(x: FleetCar, k: string): Cell {
    const n = docsOf(x, k).length;
    if (k === "reg") return !n ? "no" : x.check.regOld ? "old" : n > 1 ? "two" : "ok";
    if (k.startsWith("pol-")) { const y = +k.slice(4); return n ? (n > 1 ? "two" : "ok") : x.check.polNeed.includes(y) ? "no" : "na"; }
    if (n) return n > 1 ? "two" : "ok";
    if (k === "est") return docsOf(x, "con").length ? "dash" : "no";
    if (k === "rcp") return "no";
    return "dash";
  }
  /** 칸 누르기: 파일 1개면 열기, 여러 개면 서류함의 그 칸, 없으면 바로 올리기 */
  function onCell(x: FleetCar, k: string) {
    const fs = docsOf(x, k);
    if (fs.length === 1) { window.open(fileUrl(fs[0].id), "_blank"); return; }
    setSel(x.id); setTab("서류"); setFocus(k);
    setTimeout(() => {
      detRef.current?.querySelector(`[data-k="${k}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (!fs.length) inputs.current[k]?.click();
    }, 60);
  }
  function pickCar(id: number) {
    setSel(id); setFocus("");
    setTimeout(() => detRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  }
  function upload(kind: string, files: FileList | File[] | null) {
    if (!c || !files || !files.length) return;
    const fd = new FormData();
    fd.set("id", String(c.id)); fd.set("kind", kind);
    for (const f of Array.from(files)) fd.append("files", f);
    start(async () => { const r = await uploadCarDocs(fd); setMsg(r); if (r.ok) router.refresh(); });
  }
  const move = (f: FleetDoc, kind: string) => start(async () => { const r = await moveCarDoc(c.id, f.id, kind); setMsg(r); if (r.ok) router.refresh(); });
  const del = (f: FleetDoc) => { if (confirm(`'${f.name}' 파일을 지울까요?`)) start(async () => { const r = await deleteCarDoc(c.id, f.id); setMsg(r); if (r.ok) router.refresh(); }); };

  const kindOptions = [...DOC_KINDS.map((k) => [k.k, k.label]), ...years.map((y) => [`pol-${y}`, `${y}년 보험증권`])];
  const DocTile = ({ k, label, ico, need }: { k: string; label: string; ico: string; need: boolean }) => {
    const fs = docsOf(c, k), st = cellOf(c, k);
    return (
      <div className={`gf-tile ${fs.length ? (st === "old" ? "old" : "ok") : need ? "no" : ""} ${focus === k ? "focus" : ""}`} data-k={k}>
        <div className="th"><span className="i">{ico}</span><b>{label}</b>
          <small>{fs.length ? (st === "old" ? "검사 만기 지남·모름 — 새로 올리기" : `${fs.length}개`) : need ? "없음" : "—"}</small></div>
        {fs.map((f) => (
          <div className="fl" key={f.id}>
            <a href={fileUrl(f.id)} target="_blank" rel="noreferrer" title={f.name}>{f.mime.startsWith("image/") ? "🖼️" : "📄"} {f.name}</a>
            <span className="sz">{kb(f.size)}</span>
            <select value={f.kind} onChange={(e) => move(f, e.target.value)} title="다른 칸으로 옮기기" disabled={busy}>
              {kindOptions.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
            <button type="button" className="x" onClick={() => del(f)} title="지우기" disabled={busy}>✕</button>
          </div>
        ))}
        <label className="up">＋ 올리기<input ref={(el) => { inputs.current[k] = el; }} type="file" multiple hidden onChange={(e) => { upload(k, e.target.files); e.target.value = ""; }} /></label>
      </div>
    );
  };

  if (!c) return <div className="gc"><p>법인차량 대장에 차가 없어요. <Link href={`${hrefs.vehicles}#form`}>차량 등록</Link></p></div>;
  const ip = insPill(today, c.insEnd), sp = inspPill(today, c);
  const payY = c.pays.filter((p) => p.day.startsWith(String(thisY))).reduce((s, p) => s + p.amount, 0);
  const payPrev = c.pays.filter((p) => p.day.startsWith(String(thisY - 1))).reduce((s, p) => s + p.amount, 0);
  const polYears = [...new Set([...c.check.polNeed, ...c.docs.filter((f) => f.kind.startsWith("pol-")).map((f) => +f.kind.slice(4))])].sort();

  return (
    <div className="gc gf">
      <div className="gc-hd">
        <div><small>01 총무관리 › 차량관리</small><h1>법인차량 대장</h1></div>
        <div className="sp" />
        <Link className="gc-btn g" href="/ga/car">🚗 차량관리 홈</Link>
        <Link className="gc-btn g" href={hrefs.vehicles}>📋 표로 고치기</Link>
        <button type="button" className="gc-btn g" onClick={() => window.print()}>🖨 점검표 인쇄</button>
        <Link className="gc-btn" href={`${hrefs.vehicles}#form`}>＋ 차량 등록</Link>
      </div>

      <div className="gf-bar">
        {["전체", ...DEPTS].map((x) => (
          <button key={x} type="button" className={`chip ${dept === x ? "on" : ""}`} onClick={() => setDept(x)}>
            {x}<b>{x === "전체" ? d.cars.length : d.cars.filter((y) => y.dept === x).length}</b>
          </button>
        ))}
        <span className="sum">서류 <b>{allDocs}</b>개 · <span className="pill r">빠짐 {allMiss}</span> <span className="pill o">새 등록증 필요 {regOld}대</span></span>
      </div>

      {/* 위: 차 × 서류 점검표 */}
      <div className="gf-mx">
        <table>
          <thead>
            <tr>
              <th colSpan={3} />
              <th className="grp sep">등록</th><th className="grp sep" colSpan={4}>구입</th>
              <th className="grp sep" colSpan={years.length}>보험증권 (해마다 1장)</th>
              <th className="grp sep" colSpan={3}>검사·기타</th><th className="sep" colSpan={2} />
            </tr>
            <tr>
              <th className="l">차량</th><th>보험</th><th>검사</th>
              <th className="sep">등록증</th><th className="sep">견적서</th><th>계약서</th><th>대금 영수증</th><th>취득세</th>
              {years.map((y, i) => <th key={y} className={i ? "" : "sep"}>{String(y).slice(2)}</th>)}
              <th className="sep">검사·점검</th><th>블랙박스</th><th>그 밖에</th><th className="sep">갖춤</th><th>합계</th>
            </tr>
          </thead>
          <tbody>
            {DEPTS.concat([...new Set(cars.map((x) => x.dept))].filter((x) => !DEPTS.includes(x))).map((g) => {
              const list = cars.filter((x) => x.dept === g);
              if (!list.length) return null;
              return [
                <tr key={`g${g}`} className="gh"><td colSpan={13 + years.length}>{g || "부서 없음"} <small>{list.length}대</small></td></tr>,
                ...list.map((x) => {
                  const a = insPill(today, x.insEnd), b = inspPill(today, x);
                  return (
                    <tr key={x.id} className={x.id === c.id ? "on" : ""} onClick={() => pickCar(x.id)}>
                      <td className="l"><span className="plate">{x.plate}</span><small>{x.model}{x.driver ? ` · ${x.driver}` : ""}</small></td>
                      <td><span className={`pill ${a.cls}`}>{a.txt}</span></td>
                      <td><span className={`pill ${b.cls}`}>{b.txt}</span></td>
                      {["reg", "est", "con", "rcp", "tax"].map((k, i) => (
                        <td key={k} className={i < 2 ? "sep" : ""} onClick={(e) => e.stopPropagation()}>
                          <CellMark s={cellOf(x, k)} n={docsOf(x, k).length} title={`${x.plate} ${kindLabel(k)}`} onClick={() => onCell(x, k)} />
                        </td>
                      ))}
                      {years.map((y, i) => (
                        <td key={y} className={i ? "" : "sep"} onClick={(e) => e.stopPropagation()}>
                          <CellMark s={cellOf(x, `pol-${y}`)} n={docsOf(x, `pol-${y}`).length} title={`${x.plate} ${y}년 보험증권`} onClick={() => onCell(x, `pol-${y}`)} />
                        </td>
                      ))}
                      {["chk", "box", "etc"].map((k, i) => (
                        <td key={k} className={i ? "" : "sep"} onClick={(e) => e.stopPropagation()}>
                          <CellMark s={cellOf(x, k)} n={docsOf(x, k).length} title={`${x.plate} ${kindLabel(k)}`} onClick={() => onCell(x, k)} />
                        </td>
                      ))}
                      <td className="sep"><span className={`pill ${x.check.miss.length ? "r" : "g"}`}>{x.check.have}/{x.check.need}</span></td>
                      <td className="sum">{x.docs.length}</td>
                    </tr>
                  );
                }),
              ];
            })}
          </tbody>
        </table>
        <p className="tip">줄을 누르면 아래에 그 차 · 칸을 누르면 파일 열기(여러 개면 서류함) · 빨간 ✕ 를 누르면 바로 올리기 · <b>!</b> = 등록증은 있는데 검사 만기가 지났거나 몰라서 새 등록증 필요 · 가운데 점 = 그해엔 보험료 낸 기록 없음</p>
      </div>

      {/* 아래: 차 한 대 */}
      <div className="gf-det" ref={detRef}>
        <div className="gf-hero">
          <div className="pic"><CarSvg kind={c.kind} hex={c.hex} /></div>
          <div className="tt">
            <span className="plate big">{c.plate}</span>
            <h2>{c.model || "차종 없음"}</h2>
            <div className="mut">{[c.dept, c.driver && `담당 ${c.driver}`, c.insCond].filter(Boolean).join(" · ")}</div>
            <div className="kpi">
              <div><small>보험 만기</small><b>{ip.txt}</b><span className={`pill ${ip.cls}`}>{c.insEnd ? dot(c.insEnd) : "비어 있음"}</span></div>
              <div><small>자동차검사</small><b>{sp.txt}</b><span className={`pill ${sp.cls}`}>{sp.sub}</span></div>
              <div><small>{thisY} 보험료</small><b>{payY ? won(payY) : "—"}</b><span className="tip">{payPrev ? `지난해 ${won(payPrev)}` : "지난해 없음"}</span></div>
              <div><small>서류</small><b>{c.check.have}/{c.check.need}</b><span className={`pill ${c.check.miss.length ? "r" : "g"}`}>{c.check.miss.length ? `빠짐 ${c.check.miss.length}` : "다 있음"}</span></div>
            </div>
          </div>
          <dl>
            <span className="h">자동차등록증</span>
            <dt>차종</dt><dd>{[c.vtype, c.year && `${c.year}년식`].filter(Boolean).join(" · ") || "—"}</dd>
            <dt>연료</dt><dd>{c.fuel || "—"}</dd>
            <dt>정원</dt><dd>{c.seats ? `${c.seats}명` : "—"}</dd>
            <dt>최초등록</dt><dd>{c.firstReg ? dot(c.firstReg) : "—"}</dd>
            <dt>차대번호</dt><dd className="vin">{c.vin || "—"}</dd>
            <dt>출고가격</dt><dd>{c.price ? `${won(c.price)}원` : "—"}</dd>
          </dl>
        </div>

        <div className="gf-tabs">
          {(["서류", "기본", "보험", "검사·정비"] as const).map((t) => <button key={t} type="button" className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t === "서류" ? `서류함 ${c.docs.length}` : t}</button>)}
          {msg && <span className={`msg ${msg.error ? "err" : ""}`}>{msg.error ?? msg.ok}</span>}
          {busy && <span className="msg">처리 중…</span>}
        </div>

        {tab === "서류" && (
          <>
            <label className="gf-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); upload("auto", e.dataTransfer.files); }}>
              📂 <b>{c.plate}</b> 서류를 여기에 끌어다 놓거나 눌러서 고르기 <small>— 파일 이름(등록증·견적·계약·영수증·취득세·보험증권 날짜 등)을 보고 칸을 찾아 넣어요. 틀리면 파일 옆에서 칸을 바꾸면 돼요.</small>
              <input type="file" multiple hidden onChange={(e) => { upload("auto", e.target.files); e.target.value = ""; }} />
            </label>
            <div className="gf-sec">🗂 등록 · 구입</div>
            <div className="gf-grid">
              {DOC_KINDS.filter((k) => k.grp !== "검사·기타").map((k) => (
                <DocTile key={k.k} k={k.k} label={k.k === "reg" ? "자동차등록증" : k.label} ico={k.ico} need={k.k === "reg" || k.k === "rcp" || ((k.k === "est") && !docsOf(c, "con").length)} />
              ))}
            </div>
            <div className="gf-sec">🛡️ 보험증권 <small>보험료를 낸 해마다 1장 · {polYears.filter((y) => docsOf(c, `pol-${y}`).length).length}/{c.check.polNeed.length}</small></div>
            <div className="gf-grid">
              {polYears.map((y) => <DocTile key={y} k={`pol-${y}`} label={`${y}년`} ico="🛡️" need={c.check.polNeed.includes(y)} />)}
              {!polYears.includes(thisY) && <DocTile k={`pol-${thisY}`} label={`${thisY}년`} ico="🛡️" need={false} />}
            </div>
            <div className="gf-sec">🔧 검사 · 기타</div>
            <div className="gf-grid">
              {DOC_KINDS.filter((k) => k.grp === "검사·기타").map((k) => <DocTile key={k.k} k={k.k} label={k.label} ico={k.ico} need={false} />)}
            </div>
            <div className={`gf-miss ${c.check.miss.length ? "" : "ok"}`}>
              {c.check.miss.length ? <><b>빠진 것 {c.check.miss.length}</b> {c.check.miss.join(" · ")}</> : <b>꼭 있어야 할 서류는 다 있어요 👍</b>}
            </div>
          </>
        )}

        {tab === "기본" && (
          <div className="gf-two">
            <div className="gf-box"><h4>자동차등록증</h4><div className="kv">
              <div>차종</div><div>{c.model || "—"}</div><div>차종 구분</div><div>{c.vtype || "—"}</div><div>연식</div><div>{c.year || "—"}</div>
              <div>연료</div><div>{c.fuel || "—"}</div><div>승차정원</div><div>{c.seats ? `${c.seats}명` : "—"}</div><div>차대번호</div><div>{c.vin || "—"}</div>
              <div>최초등록일</div><div>{c.firstReg ? dot(c.firstReg) : "—"}</div><div>출고(취득)가격</div><div>{c.price ? `${won(c.price)}원` : "—"}</div>
            </div></div>
            <div className="gf-box"><h4>회사 관리</h4><div className="kv">
              <div>관리 부서</div><div>{c.dept || "—"}</div><div>담당 · 주 사용자</div><div>{c.driver || "—"}</div><div>보유 형태</div><div>{c.own || "—"}</div>
              <div>구입·계약일</div><div>{c.bought ? dot(c.bought) : "—"}</div><div>차량가액</div><div>{c.val ? `${won(c.val)}원` : "—"}</div><div>색상</div><div>{c.color || "—"}</div>
              <div>운행일지</div><div>{c.logReq ? "써야 함" : "안 씀"}</div><div>상태</div><div>{c.status}</div><div>비고</div><div>{c.note || "—"}</div>
            </div><Link className="gc-btn g" href={c.edit} style={{ marginTop: 12 }}>✏️ 고치기</Link></div>
          </div>
        )}

        {tab === "보험" && (
          <div className="gf-two">
            <div className="gf-box"><h4>보험료 납부 <small>{c.pays.length}건</small></h4>
              {c.pays.length ? (
                <table className="gf-t"><thead><tr><th>납부일</th><th>보험 기간</th><th className="r">보험료</th><th className="r">지난번 대비</th></tr></thead>
                  <tbody>{c.pays.map((p, i) => { const prev = c.pays[i + 1]?.amount; return (
                    <tr key={p.day + i}><td>{dot(p.day)}</td><td>{p.from && p.to ? `${dot(p.from)} ~ ${dot(p.to)}` : "—"}</td><td className="r">{p.amount ? won(p.amount) : "—"}</td>
                      <td className="r">{prev && p.amount ? `${p.amount >= prev ? "▲" : "▼"} ${Math.abs(Math.round((p.amount / prev - 1) * 100))}%` : ""}</td></tr>); })}</tbody></table>
              ) : <p className="tip">기록이 없어요</p>}
            </div>
            <div className="gf-box"><h4>지금 보험</h4><div className="kv">
              <div>보험사</div><div>{c.insurer || "—"}</div><div>만기</div><div>{c.insEnd ? <>{dot(c.insEnd)} <span className={`pill ${ip.cls}`}>{ip.txt}</span></> : "—"}</div><div>운전 조건</div><div>{c.insCond || "—"}</div>
            </div>
              <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                <Link className="gc-btn" href={`${hrefs.vehpay}#form`}>＋ 보험료 납부 기록</Link>
                <button type="button" className="gc-btn g" onClick={() => onCell(c, `pol-${thisY}`)}>🛡️ {thisY}년 증권 올리기</button>
              </div></div>
          </div>
        )}

        {tab === "검사·정비" && (
          <div className="gf-two">
            <div className="gf-box"><h4>자동차검사</h4><div className="kv">
              <div>검사 만기</div><div>{c.inspEnd ? <>{dot(c.inspEnd)} <span className={`pill ${sp.cls}`}>{sp.txt}</span></> : <span className="pill o">확인 필요 — 새 등록증의 '검사 유효기간' 보고 입력</span>}</div>
              <div>받는 때</div><div>만기 전후 31일 안 (지나면 과태료)</div>
            </div>
              <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                <Link className="gc-btn g" href={c.edit}>✏️ 검사 만기 고치기</Link>
                <a className="gc-btn g" href="https://www.car365.go.kr" target="_blank" rel="noreferrer">🔎 자동차365</a>
              </div></div>
            <div className="gf-box"><h4>정비 · 사고 · 과태료 <small>{c.fixes.length}건</small></h4>
              {c.fixes.length ? (
                <table className="gf-t"><thead><tr><th>날짜</th><th>구분</th><th>내용</th><th className="r">금액</th></tr></thead>
                  <tbody>{c.fixes.map((f, i) => <tr key={f.day + i}><td>{dot(f.day)}</td><td>{f.kind}</td><td>{[f.what, f.shop].filter(Boolean).join(" · ")}</td><td className="r">{f.amount ? won(f.amount) : ""}</td></tr>)}</tbody></table>
              ) : <p className="tip">기록이 없어요</p>}
              <Link className="gc-btn" href={`${hrefs.vehfix}#form`} style={{ marginTop: 12 }}>＋ 정비·사고 기록</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
