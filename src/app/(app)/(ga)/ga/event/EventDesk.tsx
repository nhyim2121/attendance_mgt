"use client";
/** 사내 행사 · 송년회 참석 집계 (2026-12-17 시안 C 적용).
 *  위: 총 인원·답한 사람·참석·가족·불참·답 안 함 / 소속별·부서별·준비 계획·답 안 한 직원 / 아래: 응답 표.
 *  마감이 지나면 답 안 한 직원은 불참으로 센다. 연결 설정: 앱스 스크립트 파일 복사 → 웹 앱 주소 저장. */
import { useEffect, useMemo, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { EventData, EventFixes, EventRow } from "@/lib/총무/party";
import { saveEventSetup, setEventAnswer } from "./actions";

type Staff = { name: string; dept: string };
type Roster = { g: string; d: string; n: string; a: string; c: [string, string][]; p: number; t: string; m: string };
const GROUPS: [string, string][] = [["본사", "#0c3994"], ["대전지사", "#f59f00"], ["위원", "#8b5cf6"]];
const norm = (s: string) => s.replace(/\s+/g, "");
const won = (n: number) => n.toLocaleString("ko-KR");

function left(deadline: string, now: number) {
  const ms = new Date(`${deadline}:00+09:00`).getTime() - now;
  if (ms <= 0) return { closed: true, text: "마감" };
  const h = Math.floor(ms / 36e5), m = Math.floor((ms % 36e5) / 6e4);
  return { closed: false, text: h >= 24 ? `${Math.floor(h / 24)}일 ${h % 24}시간` : `${h}시간 ${m}분` };
}
const dlLabel = (d: string) => {
  const t = new Date(`${d}:00+09:00`);
  return `${t.getMonth() + 1}/${t.getDate()}(${"일월화수목금토"[t.getDay()]}) ${d.slice(11)}`;
};

/** 직원에게 보내는 초대장 주소 (GitHub Pages). 구글 웹 앱 주소는 구글 계정이 여럿이면 안 열려서 집계(cfg.url)에만 쓴다 */
const INVITE_URL = "https://nhyim2121.github.io/party-2026/";

export default function EventDesk({ cfg, data, scripts, staff, fixes }: { cfg: { url: string; deadline: string }; data: EventData; scripts: { code: string; html: string }; staff: Staff[]; fixes: EventFixes }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [now, setNow] = useState(() => Date.now());
  const [setup, setSetup] = useState(!cfg.url);
  const [url, setUrl] = useState(cfg.url);
  const [dl, setDl] = useState(cfg.deadline);
  const [msg, setMsg] = useState("");
  const [flt, setFlt] = useState("");
  const [q, setQ] = useState("");
  const [buf, setBuf] = useState(10);
  const [meal, setMeal] = useState(35000);
  const [per, setPer] = useState(8);
  // 인쇄 모양: 명단만(roster) / 화면 전체(dash, Ctrl+P도 이쪽). 명단을 몇 단으로 나눌지가 달라진다
  const [pmode, setPmode] = useState<"roster" | "dash">("dash");
  // 직접 고친 참석/불참: 누르면 바로 화면에 반영하고(먼저 보여 주기) 저장 뒤 서버 값으로 맞춘다
  const [fx, setFx] = useState(fixes);
  const [saving, setSaving] = useState("");
  useEffect(() => setFx(fixes), [fixes]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    try {
      const p = JSON.parse(localStorage.getItem("ga-event-plan") || "null");
      if (p) { setBuf(p.buf ?? 10); setMeal(p.meal ?? 35000); setPer(p.per ?? 8); }
    } catch {}
    return () => clearInterval(t);
  }, []);
  useEffect(() => { localStorage.setItem("ga-event-plan", JSON.stringify({ buf, meal, per })); }, [buf, meal, per]);
  // 답이 계속 들어오니 1분마다 저절로 다시 불러오기
  useEffect(() => {
    if (!cfg.url) return;
    const t = setInterval(() => router.refresh(), 60_000);
    return () => clearInterval(t);
  }, [cfg.url, router]);

  const lf = left(cfg.deadline, now);
  // 시트에 들어온 원래 답 (같은 이름이 두 번이면 나중 것)
  const orig = useMemo(() => new Map(data.rows.map((r) => [norm(r.n), r])), [data.rows]);
  const rows = useMemo(() => {
    const used = new Set<string>();
    // 가족 수를 고치면 시트의 가족 이름은 앞에서부터 남기고, 늘린 만큼은 '이름 미정'
    const fit = (c: [string, string][], f?: number): [string, string][] => f === undefined ? c : f <= c.length ? c.slice(0, f) : [...c, ...Array.from({ length: f - c.length }, () => ["이름 미정", "가족"] as [string, string])];
    const note = (o: { a: string; c: [string, string][] } | undefined, f: { a: string; f?: number }) => [
      (o?.a ?? "답 없음") !== f.a ? `원래 ${o?.a ?? "답 없음"}` : "",
      f.f !== undefined && f.f !== (o?.a === "참석" ? o.c.length : 0) ? `원래 가족 ${o?.a === "참석" ? o.c.length : 0}` : "",
    ].filter(Boolean).join(" · ") || "직접 고침";
    const out: EventRow[] = data.rows.map((r) => {
      const k = norm(r.n), f = fx[k];
      if (!f) return r;
      used.add(k);
      return { ...r, a: f.a, c: f.a === "불참" ? [] : fit(r.a === "참석" ? r.c : [], f.f), x: note(r, f) };
    });
    // 답 안 한 직원을 고친 것 → 줄을 하나 만든다
    for (const [k, f] of Object.entries(fx)) if (!used.has(k)) out.push({ t: "", g: f.g, d: f.d, n: f.n, a: f.a, c: f.a === "불참" ? [] : fit([], f.f), m: "", x: note(undefined, f) });
    return out;
  }, [data.rows, fx]);

  /** 참석/불참(a)·가족 수(fam)를 고친다. 결과가 시트 답과 같아지면 고친 것을 지운다 */
  function setAns(name: string, a: "참석" | "불참" | null, g: string, d: string, fam?: number) {
    const k = norm(name), o = orig.get(k);
    let f: number | null = a === "참석" ? (fam ?? fx[k]?.f ?? null) : null;
    if (a && f !== null && o?.a === "참석" && f === o.c.length) f = null;
    if (a && o && o.a === a && f === null) a = null; // 원래대로 돌아옴
    setFx((p) => { const n = { ...p }; if (a) n[k] = { a, n: name, g, d, at: "", ...(f !== null ? { f } : {}) }; else delete n[k]; return n; });
    setSaving(k);
    start(async () => {
      const r = await setEventAnswer(name, a, g, d, f);
      setMsg(r.error ?? r.ok ?? "");
      setSaving("");
      router.refresh();
    });
  }
  const s = useMemo(() => {
    const Y = rows.filter((r) => r.a === "참석"), N = rows.filter((r) => r.a === "불참");
    const fam = Y.reduce((n, r) => n + r.c.length, 0);
    const said = new Set(rows.map((r) => norm(r.n)));
    const none = staff.filter((e) => !said.has(norm(e.name)));
    const byGrp = GROUPS.map(([g, col]) => {
      const rs = Y.filter((r) => r.g === g);
      return { g, col, me: rs.length, fam: rs.reduce((n, r) => n + r.c.length, 0) };
    });
    const dept: Record<string, number> = {};
    for (const r of Y) if (r.g === "본사") dept[r.d || "부서 없음"] = (dept[r.d || "부서 없음"] ?? 0) + 1 + r.c.length;
    const noneBy: Record<string, string[]> = {};
    for (const e of none) (noneBy[e.dept || "부서 없음"] ??= []).push(e.name);
    return { Y, N, fam, tot: Y.length + fam, none, byGrp, dept: Object.entries(dept).sort((a, b) => b[1] - a[1]), noneBy: Object.entries(noneBy) };
  }, [rows, staff]);

  const need = Math.ceil(s.tot * (1 + buf / 100));
  const list = useMemo(() => {
    const k = q.trim();
    if (flt === "답 없음") return s.none.map((e, i) => ({ t: "", g: e.dept === "대전지사" ? "대전지사" : "본사", d: e.dept, n: e.name, a: "답 없음", c: [] as [string, string][], m: "", i: -1 - i })).filter((r) => !k || `${r.n}${r.d}${r.g}`.includes(k));
    return rows.map((r, i) => ({ ...r, i })).filter((r) => (!flt || r.a === flt || r.g === flt) && (!k || `${r.n}${r.d}${r.g}`.includes(k))).reverse();
  }, [rows, flt, q, s.none]);

  function save() {
    setMsg("");
    start(async () => {
      const r = await saveEventSetup(url, dl);
      setMsg(r.error ?? r.ok ?? "");
      if (r.ok) router.refresh();
    });
  }
  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); setMsg(`${what} 복사했습니다`); } catch { setMsg("복사하지 못했습니다 — 직접 골라 복사해 주세요"); }
  }
  // 명단: 지금 고른 칸(전체·참석·불참·소속)과 찾기 글자대로, 소속 › 부서 › 이름 순. 전체·불참·소속이면 답 안 한 직원도 끝에 넣는다
  const fltName = flt ? (flt === "참석" ? "참석자" : flt === "불참" ? "불참자" : flt === "답 없음" ? "답 안 한 직원" : flt) : "전체";
  const roster = useMemo(() => {
    const k = q.trim();
    const noAns = lf.closed ? "불참(답 없음)" : "답 없음";
    const all: Roster[] = [
      ...rows.map((r) => ({ g: r.g, d: r.d, n: r.n, a: r.a, c: r.a === "참석" ? r.c : [], p: r.a === "참석" ? 1 + r.c.length : 0, t: r.t, m: r.m })),
      ...s.none.map((e) => ({ g: e.dept === "대전지사" ? "대전지사" : "본사", d: e.dept, n: e.name, a: noAns, c: [], p: 0, t: "", m: "" })),
    ];
    const gi = (g: string) => { const i = GROUPS.findIndex(([x]) => x === g); return i < 0 ? 9 : i; };
    return all
      .filter((r) => (!flt || (flt === "참석" ? r.a === "참석" : flt === "불참" ? r.a.startsWith("불참") : flt === "답 없음" ? r.a.includes("답 없음") : r.g === flt)) && (!k || `${r.n}${r.d}${r.g}`.includes(k)))
      .sort((x, y) => gi(x.g) - gi(y.g) || (x.d || "힣").localeCompare(y.d || "힣", "ko") || x.n.localeCompare(y.n, "ko"));
  }, [rows, s.none, flt, q, lf.closed]);
  const rSum = { me: roster.filter((r) => r.a === "참석").length, fam: roster.reduce((n, r) => n + r.c.length, 0), no: roster.filter((r) => r.a.startsWith("불참")).length, none: roster.filter((r) => r.a === "답 없음").length };
  // 한 장에 맞추기 (크기는 PrintFit이 꽉 차게 맞춤)
  // 명단만: 적으면 1단 A4 세로, 많으면 2~3단 A4 가로 / 화면 인쇄: 위에 집계가 있어 자리가 적으니 한 단 더 나눠 A4 가로
  const n = roster.length;
  const nCol = pmode === "roster" ? (n <= 34 ? 1 : n <= 80 ? 2 : n <= 200 ? 3 : 4) : (n <= 12 ? 1 : n <= 36 ? 2 : n <= 90 ? 3 : n <= 200 ? 4 : 5);
  const chunks = Array.from({ length: nCol }, (_, i) => roster.slice(Math.ceil((roster.length / nCol) * i), Math.ceil((roster.length / nCol) * (i + 1))));

  // 용지 방향은 인쇄하는 동안만 @page를 직접 넣어 정한다. 이름 붙인 용지(@page port, page: port)는 이 화면에서 먹지 않아
  // 세로에 맞춘 명단이 가로 종이에 찍혀 두 장으로 넘쳤다 (2026-12-21). PrintFit은 data-print를 보고 같은 방향으로 맞춘다
  function paper(o: "port" | "land") {
    const h = document.documentElement;
    h.setAttribute("data-print", o);
    let st = document.getElementById("ge-page") as HTMLStyleElement | null;
    if (!st) { st = document.createElement("style"); st.id = "ge-page"; document.head.appendChild(st); }
    st.textContent = `@page { size: A4 ${o === "port" ? "portrait" : "landscape"}; margin: 5mm; } html[data-print] main.main, html[data-print] main.main .doc-page { page: auto !important; }`;
    return () => { h.removeAttribute("data-print"); st?.remove(); };
  }
  function printRoster() {
    const h = document.documentElement;
    flushSync(() => setPmode("roster")); // 단 수를 명단용으로 바꾼 뒤에 인쇄 (PrintFit이 그 모양으로 잰다)
    h.classList.add("ge-roster");
    const undo = paper(n <= 34 ? "port" : "land");
    const off = () => { h.classList.remove("ge-roster"); undo(); setPmode("dash"); window.removeEventListener("afterprint", off); };
    window.addEventListener("afterprint", off);
    window.print();
  }
  function printDash() {
    const undo = paper("land");
    const off = () => { undo(); window.removeEventListener("afterprint", off); };
    window.addEventListener("afterprint", off);
    window.print();
  }
  function csv() {
    const head = ["번호", "소속", "부서", "이름", "참석", "가족 수", "가족 이름(관계)", "인원", "보낸 때", "남길 말"];
    const body = roster.map((r, i) => [i + 1, r.g, r.d, r.n, r.a, r.a === "참석" ? r.c.length : "", r.c.map((c) => `${c[0]}(${c[1]})`).join(", "), r.p, r.t, r.m]);
    const foot = ["", "", "", "합계", `참석 ${rSum.me}`, rSum.fam, "", rSum.me + rSum.fam, "", ""];
    const out = [head, ...body, foot].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + out], { type: "text/csv;charset=utf-8" }));
    a.download = `2026 송년회 명단(${fltName}) ${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  const gm = Math.max(1, ...s.byGrp.map((g) => g.me + g.fam));
  const dm = Math.max(1, ...s.dept.map((d) => d[1]));
  const at = new Date(data.at);
  const status = !cfg.url ? <span className="ge-st off">● 초대장 연결 전</span>
    : data.ok ? <span className="ge-st">● 구글 시트에서 불러옴 · {at.getHours()}:{String(at.getMinutes()).padStart(2, "0")} (1분마다 새로)</span>
      : <span className="ge-st err">● 불러오지 못함: {data.error}</span>;

  return (
    <div className="ge">
      <div className="ge-top">
        <div><small>01 총무관리 › 일반행정 › 사내 행사</small><h1>🎉 2026 송년회 · 참석 집계</h1></div>
        <nav className="gp-tabs noprint"><Link href="/ga/event" className="on">📊 참석 집계</Link><Link href="/ga/event/prep">✅ 준비 보드</Link><Link href="/ga/event/card">💌 초대장</Link></nav>
        {status}
        <span className="sp" />
        <button className="ge-btn g" onClick={() => router.refresh()} disabled={busy}>↻ 새로 불러오기</button>
        <button className="ge-btn" onClick={printRoster} title="아래 표에서 고른 칸(전체·참석·불참·소속)대로 A4 한 장에 맞춰 인쇄 — 인쇄 창에서 'PDF로 저장'을 고르면 파일로 저장">🖨 명단 인쇄·PDF ({fltName} {roster.length}명)</button>
        <button className="ge-btn g" onClick={csv} title="아래 표에서 고른 칸대로, 소속·부서·이름 순">명단 엑셀(CSV)</button>
        <button className="ge-btn g" onClick={printDash}>화면 인쇄</button>
        {cfg.url && <a className="ge-btn g" href={INVITE_URL} target="_blank" rel="noreferrer">초대장 열기</a>}
        {cfg.url && <button className="ge-btn" onClick={() => copy(INVITE_URL, "초대장 링크를")}>초대장 링크 복사</button>}
        <button className="ge-btn g" onClick={() => setSetup(!setup)}>⚙ 연결 설정</button>
      </div>
      {msg && <div className="ge-msg">{msg}</div>}

      <div className="ge-info">
        <span>📅 <b>2026. 12. 29.(화) 17:00</b></span>
        <span>📍 2공장 사무동 3층 대강당</span>
        <span>💌 에쓰엔 임직원 일동 · 가족 동반 환영</span>
        <span className={lf.closed ? "dl x" : "dl"}>⏰ 마감 {dlLabel(cfg.deadline)} · {lf.closed ? "마감됨 — 답 없는 사람은 불참" : `${lf.text} 남음`}</span>
      </div>

      {setup && (
        <div className="ge-setup">
          <h3>초대장 연결 설정 <small>(처음 한 번)</small></h3>
          <ol>
            <li>구글 드라이브에서 <b>새 구글 시트</b>를 만듭니다. (이름 예: 2026 송년회 참석)</li>
            <li>시트 메뉴 <b>확장 프로그램 › Apps Script</b>를 엽니다.</li>
            <li>Code.gs 안의 글을 모두 지우고 붙여 넣습니다. <button className="ge-btn s" onClick={() => copy(scripts.code, "Code.gs를")}>Code.gs 복사</button></li>
            <li>왼쪽 <b>파일 ＋ › HTML</b>, 이름을 <b>Index</b>로 하고 안의 글을 지운 뒤 붙여 넣습니다. <button className="ge-btn s" onClick={() => copy(scripts.html, "Index.html을")}>Index.html 복사</button> 그다음 저장(💾)합니다.</li>
            <li>오른쪽 위 <b>배포 › 새 배포</b> → 유형 <b>웹 앱</b> → 실행: <b>나</b> · 액세스 권한: <b>모든 사용자</b> → 배포. 권한을 묻으면 허용합니다. (&lsquo;확인되지 않은 앱&rsquo;이 뜨면 고급 › 이동)</li>
            <li>나온 <b>웹 앱 URL</b>을 아래에 붙여 넣고 저장합니다. 이 주소가 직원들에게 보낼 초대장 링크입니다.</li>
          </ol>
          <div className="ge-form">
            <label>웹 앱 URL<input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" /></label>
            <label>마감<input type="datetime-local" value={dl} onChange={(e) => setDl(e.target.value)} /></label>
            <button className="ge-btn" onClick={save} disabled={busy}>저장</button>
          </div>
          <p className="ge-note">마감을 바꾸면 Code.gs를 다시 복사해 붙여 넣고 <b>배포 › 배포 관리 › ✏ 수정 › 버전: 새 버전</b>으로 다시 배포해야 초대장에도 반영됩니다 (주소는 그대로). 복사한 Code.gs 안의 열쇠(KEY)는 사이트만 답을 읽게 하는 비밀 값이니 다른 곳에 올리지 마세요.</p>
        </div>
      )}

      <div className="ge-kpis">
        <div className="ge-kpi main"><b>총 인원</b><span>{s.tot}</span><small>본인 {s.Y.length} + 가족 {s.fam}</small></div>
        <div className="ge-kpi"><b>답한 사람</b><span>{rows.length}</span><small>명</small></div>
        <div className="ge-kpi"><b>참석</b><span>{s.Y.length}</span><small>명 (본인)</small></div>
        <div className="ge-kpi"><b>가족 동반</b><span>{s.fam}</span><small>명 · {s.Y.filter((r) => r.c.length).length}가족</small></div>
        <div className="ge-kpi"><b>불참</b><span>{s.N.length + (lf.closed ? s.none.length : 0)}</span><small>{lf.closed && s.none.length ? `답 없음 ${s.none.length} 포함` : "명"}</small></div>
        <div className={`ge-kpi ${s.none.length && !lf.closed ? "warn" : ""}`}><b>답 안 한 직원</b><span>{s.none.length}</span><small>{lf.closed ? "→ 불참 처리" : `마감까지 ${lf.text}`}</small></div>
      </div>

      <div className="ge-grid">
        <div className="ge-box"><h3>소속별 (본인 + 가족)</h3>
          {s.byGrp.map((g) => (
            <div className="ge-bar" key={g.g}><span>{g.g}</span>
              <div className="tr"><i style={{ width: `${(g.me / gm) * 100}%`, background: g.col }} /><i style={{ width: `${(g.fam / gm) * 100}%`, background: `${g.col}66` }} /></div>
              <b>{g.me + g.fam}명</b></div>
          ))}
          <p className="ge-note">진한 색 = 본인, 옅은 색 = 가족</p>
        </div>
        <div className="ge-box"><h3>부서별 (본사, 본인 + 가족)</h3>
          {s.dept.length ? s.dept.map(([d, n]) => (
            <div className="ge-bar" key={d}><span>{d}</span><div className="tr"><i style={{ width: `${(n / dm) * 100}%`, background: "#7a1730" }} /></div><b>{n}명</b></div>
          )) : <p className="ge-note">아직 없음</p>}
        </div>
        <div className="ge-box ge-plan"><h3>준비 계획</h3>
          <div><span>총 인원</span><b>{s.tot}명</b></div>
          <div><span>여유분</span><span><input type="number" value={buf} onChange={(e) => setBuf(+e.target.value || 0)} /><em className="pv">{buf}</em> %</span></div>
          <div><span>준비 인원 (식사·좌석)</span><b>{need}명</b></div>
          <div><span>테이블 (<input type="number" value={per} onChange={(e) => setPer(Math.max(1, +e.target.value || 1))} style={{ width: 44 }} /><em className="pv">{per}</em>인)</span><b>{Math.ceil(need / per)}개</b></div>
          <div><span>1인 식대</span><span><input type="number" value={meal} step={1000} onChange={(e) => setMeal(+e.target.value || 0)} /><em className="pv">{won(meal)}</em> 원</span></div>
          <div className="tot"><span>예상 식대</span><span>{won(need * meal)}원</span></div>
        </div>
        <div className="ge-box"><h3>답 안 한 직원 <small>{s.none.length}명 · 직원 명부 기준{lf.closed ? " · 불참 처리" : ""}</small></h3>
          {s.noneBy.length ? <div className="ge-none">{s.noneBy.map(([d, ns]) => <p key={d}><b>{d}</b> {ns.map((n, j) => <span key={n}>{j ? ", " : ""}<button className="ge-lnk" title="아래 표에서 참석/불참 고르기" onClick={() => { setFlt("답 없음"); setQ(n); }}>{n}</button></span>)}</p>)}</div> : <p className="ge-note">모두 답했습니다 🎉</p>}
          {s.none.length > 0 && <p className="ge-note pv-only">{roster.some((r) => r.a.includes("답 없음")) ? <>이름은 아래 명단에 &lsquo;{lf.closed ? "불참(답 없음)" : "답 없음"}&rsquo;으로 들어 있습니다.</> : <>({fltName} 명단이라 이름은 빠졌습니다)</>}</p>}
          <p className="ge-note">이름을 누르면 아래 표에서 참석/불참을 직접 고를 수 있습니다. 이름이 명부와 똑같아야 맞춰집니다. 위원은 명부에 없어 빠집니다.</p>
        </div>
      </div>

      <div className="ge-tbl">
        <div className="ge-tbar">
          {["", "참석", "불참", "답 없음", "본사", "대전지사", "위원"].map((v) => (
            <button key={v} className={flt === v ? "on" : ""} onClick={() => setFlt(v)}>{v || "전체"}</button>
          ))}
          <span className="sp" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름·부서 찾기" />
        </div>
        <table>
          <thead><tr><th>#</th><th>보낸 때</th><th>소속</th><th>부서</th><th>이름</th><th className="c">참석</th><th className="c">가족</th><th>가족 이름 (관계)</th><th className="c">인원</th><th>남길 말</th></tr></thead>
          <tbody>
            {list.map((r: EventRow & { i: number }, k) => (
              <tr key={r.i}>
                <td className="m">{list.length - k}</td><td className="m">{r.t.slice(5)}</td>
                <td><span className={`ge-pill g${GROUPS.findIndex(([g]) => g === r.g) + 1}`}>{r.g}</span></td>
                <td>{r.d || <span className="m">-</span>}</td><td><b>{r.n}</b></td>
                <td className="c">
                  <span className={`ge-seg${saving === norm(r.n) ? " busy" : ""}`} role="group" aria-label={`${r.n} 참석 여부`}>
                    {(["참석", "불참"] as const).map((v) => (
                      <button key={v} className={r.a === v ? `on ${v === "참석" ? "y" : "n"}` : ""} disabled={busy}
                        onClick={() => r.a !== v && setAns(r.n, v, r.g, r.d)}>{v}</button>
                    ))}
                  </span>
                  {r.x && <button className="ge-fix" disabled={busy} title={`사이트에서 직접 고침 · ${r.x} — 누르면 시트의 원래 답으로`} onClick={() => setAns(r.n, null, r.g, r.d)}>✎ {r.x} ↺</button>}
                </td>
                <td className="c">{r.a === "참석" ? (
                  <span className={`ge-num${saving === norm(r.n) ? " busy" : ""}`} aria-label={`${r.n} 가족 수`}>
                    <button disabled={busy || !r.c.length} onClick={() => setAns(r.n, "참석", r.g, r.d, r.c.length - 1)} aria-label="가족 한 명 빼기">−</button>
                    <b>{r.c.length}</b>
                    <button disabled={busy || r.c.length >= 20} onClick={() => setAns(r.n, "참석", r.g, r.d, r.c.length + 1)} aria-label="가족 한 명 더하기">＋</button>
                  </span>) : "-"}</td>
                <td className="w">{r.c.length ? r.c.map((c, j) => <span key={j}>{j ? ", " : ""}{c[0]} <span className="m">({c[1]})</span></span>) : <span className="m">-</span>}</td>
                <td className="c"><b>{r.a === "참석" ? 1 + r.c.length : 0}</b></td><td className="m w memo">{r.m}</td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={10} className="ge-empty">{cfg.url ? "아직 들어온 답이 없습니다" : "위 ⚙ 연결 설정에서 초대장을 연결하면 답이 여기에 쌓입니다"}</td></tr>}
          </tbody>
        </table>
      </div>

      {/* 인쇄용 명단: 명단 인쇄 때는 이것만, 화면 인쇄(Ctrl+P) 때는 긴 응답 표 대신 집계 아래에 (한 장에 맞추려고) */}
      <div className="ge-rs" data-maxz="1.5">
        <div className="ge-rs-h">
          <h2>2026 송년회 참석 명단 <small>({fltName})</small></h2>
          <span>2026. 12. 29.(화) 17:00 · 2공장 사무동 3층 대강당</span>
          <span className="sp" />
          <span>출력 {new Date(now).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" })}</span>
        </div>
        <div className="ge-rs-s">
          <b>총 {rSum.me + rSum.fam}명</b> (본인 {rSum.me} + 가족 {rSum.fam}) · 명단 {roster.length}명{rSum.no ? ` · 불참 ${rSum.no}` : ""}{rSum.none ? ` · 답 없음 ${rSum.none}` : ""}
        </div>
        <div className="ge-rs-cols" style={{ gridTemplateColumns: `repeat(${nCol}, 1fr)` }}>
          {chunks.map((ch, ci) => (
            <table key={ci}>
              <thead><tr><th className="c">No</th><th>소속</th><th>부서</th><th>이름</th><th className="c">참석</th><th>가족 (관계)</th><th className="c">인원</th></tr></thead>
              <tbody>
                {ch.map((r, k) => (
                  <tr key={k} className={r.a === "참석" ? "" : "x"}>
                    <td className="c">{Math.ceil((roster.length / nCol) * ci) + k + 1}</td><td>{r.g}</td><td>{r.d || "-"}</td><td><b>{r.n}</b></td>
                    <td className="c">{r.a}</td><td className="w">{r.c.map((c) => `${c[0]}(${c[1]})`).join(", ")}</td><td className="c"><b>{r.p || ""}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
        {!roster.length && <p className="ge-note">명단이 없습니다</p>}
      </div>
    </div>
  );
}
