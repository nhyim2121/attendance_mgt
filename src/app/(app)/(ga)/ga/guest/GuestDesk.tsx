"use client";
/** 손님맞이 화면 (2026-12-15 시안-손님맞이.html 2차 적용 → 자리표 입력 시안 A 적용).
 *  세 칸 한 화면: ① 오시는 기업(로고 붙여넣기 → 색 자동, 오시는 분, 여러 줄 붙여넣기) ② (주)에쓰엔 참석자(직원 명부 체크 → 영문 자동)
 *  ③ 미리보기 [자리표 | 환영 화면].
 *  자리표: 1인당 한글·영문 2장, 200×80mm 실제 크기, 긴 글씨 자동 축소, A4 한 장에 3장 인쇄. 손님 자리표 띠·기업명 = 그 기업 로고 색.
 *  환영 화면: WELCOME → 기업마다 한 장면(그 기업 색·로고) → 마무리를 반복. 영상 mp4 내려받기 · A3 가로 PDF 저장·인쇄. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { blankCo, blankPerson, type GuestCo, type GuestEmp, type GuestEnMap, type GuestForm, type GuestPerson } from "@/lib/총무/guest";
import { enName, enTitle, hasHangul } from "@/lib/총무/romanize";
import { saveGuestAction, saveGuestEnAction } from "./actions";
import { readLogo } from "./logo";
import { encodeWelcome, recordWelcome, welcomePdf } from "./welcomeCanvas";

type View = "plates" | "welcome";
const WD = "일월화수목금토";
const US = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "long", day: "numeric", year: "numeric" });

/** 영문 칸을 비우면 한글에서 자동으로 */
const autoEn = (p: GuestPerson) => ({ en: p.en || enName(p.ko), ten: p.ten || enTitle(p.tko) });

function PersonRow({ p, on, del }: { p: GuestPerson; on: (k: keyof GuestPerson, v: string) => void; del: () => void }) {
  return (
    <div className="gg-ppl">
      <div className="st"><input value={p.ko} onChange={(e) => on("ko", e.target.value)} placeholder="이름 (한글)" aria-label="이름 (한글)" />
        <input value={p.tko} onChange={(e) => on("tko", e.target.value)} placeholder="직함 (한글)" aria-label="직함 (한글)" /></div>
      <div className="st"><input value={p.en} onChange={(e) => on("en", e.target.value)} placeholder={enName(p.ko) || "Name (영문)"} aria-label="이름 (영문)" />
        <input value={p.ten} onChange={(e) => on("ten", e.target.value)} placeholder={enTitle(p.tko) || "Title (영문)"} aria-label="직함 (영문)" /></div>
      <button type="button" className="x" onClick={del} aria-label="빼기">✕</button>
    </div>
  );
}

function Plate({ co, name, title, en, ours, ps, c, logo }: { co: string; name: string; title: string; en: boolean; ours: boolean; ps: string; c?: string; logo?: string }) {
  return (
    <div className={`gg-plate ${ps}${ours ? " ours" : ""}${c ? " has-c" : ""}`} style={c ? { ["--c" as string]: c } : undefined}>
      <span className="band" />
      <div className="in"><div className="cn">{co}</div><div className={`nm${en ? " en" : ""}`}>{name}</div><div className="tt">{title}</div></div>
      <img className={logo ? "lg co" : "lg"} src={logo || "/logo.png"} alt="" />
    </div>
  );
}

/** "김철수 상무" / "Michael Schneider, Managing Director" 여러 줄 → 사람들 */
function parseLines(txt: string): GuestPerson[] {
  return txt.split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => {
    if (hasHangul(l)) { const [nm, ...rest] = l.split(/[\s,]+/); return { ...blankPerson(), ko: nm, tko: rest.join(" ") }; }
    const [nm, ...rest] = l.split(/\s*[,/|]\s*/);
    return { ...blankPerson(), en: nm, ten: rest.join(", ") };
  });
}

function Company({ c, ci, set, del, focus }: { c: GuestCo; ci: number; set: (fn: (c: GuestCo) => GuestCo) => void; del: () => void; focus: () => void }) {
  const [paste, setPaste] = useState("");
  const [err, setErr] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const take = async (b: Blob | null | undefined) => {
    if (!b) return;
    setErr("");
    try { const r = await readLogo(b); set((x) => ({ ...x, logo: r.logo, sw: r.sw, c: r.sw[0] })); }
    catch (e) { setErr(e instanceof Error ? e.message : "그림을 읽지 못했어요"); }
  };
  const color = c.c || "";
  return (
    <div className="gg-co" style={color ? { ["--c" as string]: color } : undefined} onFocus={focus}>
      <div className="gg-logo-in">
        <div className="drop" tabIndex={0} role="button" aria-label="기업 로고 넣기 (눌러서 파일, Ctrl+V 붙여넣기, 끌어 놓기)"
          onClick={() => file.current?.click()} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); file.current?.click(); } }}
          onPaste={(e) => { const it = [...e.clipboardData.items].find((x) => x.type.startsWith("image/")); if (it) { e.preventDefault(); e.stopPropagation(); take(it.getAsFile()); } }}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); take(e.dataTransfer.files[0]); }}>
          {c.logo ? <img src={c.logo} alt="" /> : <span>로고<br />Ctrl+V · 끌어 놓기<br />· 눌러서 파일</span>}
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        <div>
          <div className="hd2">
            <input value={c.ko} onChange={(e) => set((x) => ({ ...x, ko: e.target.value }))} placeholder="기업명 (한글, 외국 기업은 비워 두기)" aria-label="기업명 (한글)" />
            <button type="button" className="x" onClick={del} aria-label="기업 빼기">✕</button>
          </div>
          <input value={c.en} onChange={(e) => set((x) => ({ ...x, en: e.target.value }))} placeholder="Company (영문)" aria-label="기업명 (영문)" style={{ marginTop: 6 }} />
          <div className="sw">
            {(c.sw ?? []).map((s) => <button key={s} type="button" style={{ background: s }} className={s === color ? "on" : ""} onClick={() => set((x) => ({ ...x, c: s }))} aria-label={`색 ${s}`} />)}
            <input type="color" value={color || "#0c3994"} onChange={(e) => set((x) => ({ ...x, c: e.target.value }))} aria-label="색 직접 고르기" />
            <small>{c.logo ? "로고에서 뽑은 색 · 눌러서 바꾸기" : "로고를 넣으면 색이 저절로"}</small>
            {(c.logo || c.c) && <button type="button" className="lnk" onClick={() => set((x) => ({ ...x, logo: "", sw: [], c: "" }))}>로고·색 빼기</button>}
          </div>
          {err && <p className="gg-err" style={{ margin: "4px 0 0" }}>{err}</p>}
        </div>
      </div>
      {c.ppl.map((p, i) => <PersonRow key={i} p={p}
        on={(k, v) => set((x) => ({ ...x, ppl: x.ppl.map((q, j) => (j === i ? { ...q, [k]: v } : q)) }))}
        del={() => set((x) => ({ ...x, ppl: x.ppl.filter((_, j) => j !== i) }))} />)}
      <div className="gg-paste">
        <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={2} placeholder={"여러 분을 한 번에: 한 줄에 한 분 (명함·메일에서 복사해 붙여넣기)\n예) 김철수 상무 / Michael Schneider, Managing Director"} />
        <div><button type="button" className="gg-add" onClick={() => set((x) => ({ ...x, ppl: [...x.ppl, blankPerson()] }))}>＋ 한 분 더</button>
          <button type="button" className="gg-btn s" disabled={!paste.trim()} onClick={() => { const add = parseLines(paste); set((x) => ({ ...x, ppl: [...x.ppl.filter((p) => p.ko || p.en || p.tko || p.ten), ...add] })); setPaste(""); }}>붙여넣은 분들 넣기</button></div>
      </div>
    </div>
  );
}

export default function GuestDesk({ initial, emps, enMap0 }: { initial: GuestForm; emps: GuestEmp[]; enMap0: GuestEnMap }) {
  const [f, setF] = useState<GuestForm>(initial);
  const [view, setView] = useState<View>("plates");
  const [zoom, setZoom] = useState(45);
  const [saved, setSaved] = useState<"" | "저장 중" | "저장됨" | string>("");
  const [, start] = useTransition();
  const first = useRef(true);

  // ---- 자동 저장 (입력 멈추고 0.8초 뒤)
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSaved("저장 중");
    const t = setTimeout(() => start(async () => { const r = await saveGuestAction(f); setSaved(r.ok ? "저장됨" : r.error ?? "저장 실패"); }), 800);
    return () => clearTimeout(t);
  }, [f]);

  const set = <K extends keyof GuestForm>(k: K, v: GuestForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const setCo = (ci: number, fn: (c: GuestCo) => GuestCo) => setF((x) => ({ ...x, cos: x.cos.map((c, i) => (i === ci ? fn(c) : c)) }));

  // ---- 로고 붙여넣기: 로고 칸이 아닌 곳에서 Ctrl+V 해도 마지막으로 만진 기업에 (글자 칸에서 글자 붙여넣기는 그대로)
  const lastCo = useRef(0);
  useEffect(() => {
    const h = async (e: ClipboardEvent) => {
      const it = [...(e.clipboardData?.items ?? [])].find((x) => x.type.startsWith("image/"));
      if (!it) return;
      e.preventDefault();
      const b = it.getAsFile(); if (!b) return;
      const r = await readLogo(b).catch(() => null); if (!r) return;
      setF((x) => ({ ...x, cos: x.cos.map((c, i) => (i === Math.min(lastCo.current, x.cos.length - 1) ? { ...c, logo: r.logo, sw: r.sw, c: r.sw[0] } : c)) }));
    };
    document.addEventListener("paste", h);
    return () => document.removeEventListener("paste", h);
  }, []);

  // ---- 우리 참석자: 직원 명부 체크 → 직함·영문 자동 (한 번 고친 값은 enMap에 기억)
  const [enMap, setEnMap] = useState<GuestEnMap>(enMap0);
  const fromEmp = useCallback((e: GuestEmp, map: GuestEnMap): GuestPerson => {
    const o = map[e.name];
    const tko = o?.tko || e.pos || e.rank;
    return { emp: e.name, ko: e.name, tko, en: o?.en || enName(e.name), ten: o?.ten || enTitle(tko) };
  }, []);
  const picked = new Set(f.ours.filter((p) => p.emp).map((p) => p.emp!));
  const ordered = (names: Set<string>, ours: GuestPerson[], map: GuestEnMap) => [
    ...emps.filter((e) => names.has(e.name)).map((e) => fromEmp(e, map)),
    ...ours.filter((p) => p.emp && names.has(p.emp) && !emps.some((e) => e.name === p.emp)), // 명부에서 빠진 사람은 저장된 그대로
    ...ours.filter((p) => !p.emp),
  ];
  const toggle = (name: string) => setF((x) => {
    const s = new Set(x.ours.filter((p) => p.emp).map((p) => p.emp!));
    if (s.has(name)) s.delete(name); else s.add(name);
    return { ...x, ours: ordered(s, x.ours, enMap) };
  });
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<{ name: string; tko: string; en: string; ten: string } | null>(null);
  const saveEdit = () => {
    if (!edit) return;
    const map = { ...enMap, [edit.name]: { tko: edit.tko, en: edit.en, ten: edit.ten } };
    setEnMap(map);
    setF((x) => ({ ...x, ours: ordered(new Set(x.ours.filter((p) => p.emp).map((p) => p.emp!)), x.ours, map) }));
    start(async () => { await saveGuestEnAction(edit.name, edit); });
    setEdit(null);
  };
  const manual = f.ours.map((p, i) => ({ p, i })).filter(({ p }) => !p.emp);
  const groups: { dept: string; list: GuestEmp[] }[] = [];
  for (const e of emps) {
    if (q && !`${e.name} ${e.dept} ${e.rank} ${e.pos}`.includes(q)) continue;
    const g = groups[groups.length - 1];
    if (g && g.dept === e.dept) g.list.push(e); else groups.push({ dept: e.dept, list: [e] });
  }

  // ---- 자리표: 1인당 한글·영문
  const plates: { tag: string; el: React.ReactNode; key: string }[] = [];
  const add = (cKo: string, cEn: string, p: GuestPerson, ours: boolean, key: string, c?: string, logo?: string) => {
    const a = autoEn(p);
    const ko = p.ko || a.en, en = a.en || p.ko;
    if (!ko) return;
    plates.push({ tag: "한글", key: `${key}k`, el: <Plate co={cKo || cEn} name={ko} title={p.tko || a.ten} en={!p.ko} ours={ours} ps={f.ps} c={c} logo={logo} /> });
    plates.push({ tag: "영문", key: `${key}e`, el: <Plate co={cEn || cKo} name={en} title={a.ten || p.tko} en ours={ours} ps={f.ps} c={c} logo={logo} /> });
  };
  f.cos.forEach((c, ci) => c.ppl.forEach((p, i) => add(c.ko, c.en, p, false, `c${ci}-${i}`, c.c || undefined, c.logo || undefined)));
  f.ours.forEach((p, i) => add("주식회사 에쓰엔", "SN Co., Ltd.", p, true, `o${i}`));

  const sheet = useRef<HTMLDivElement>(null);
  const fit = useCallback(() => {
    for (const el of sheet.current?.querySelectorAll<HTMLElement>(".nm, .tt, .cn") ?? []) {
      el.style.fontSize = "";
      let s = parseFloat(getComputedStyle(el).fontSize), n = 0;
      while (el.scrollWidth > el.clientWidth + 1 && n++ < 40) { s *= 0.94; el.style.fontSize = `${s}px`; }
    }
  }, []);
  useLayoutEffect(() => { if (view === "plates") fit(); });
  useEffect(() => { document.fonts?.ready.then(fit); }, [fit]);

  // ---- 환영 화면 장면 (기업 장면은 그 기업 색으로 물들이고 로고를 위에)
  const cos = f.cos.filter((c) => c.ko || c.en);
  const scenes: React.ReactNode[] = [
    <div key="intro" className="scene intro"><div className="wl zoom">WELCOME</div><div className="ko an d2">{f.msg}</div></div>,
    ...cos.map((c, ci) => (
      <div key={`c${ci}`}>
        {c.c && <div className="tint" style={{ ["--c" as string]: c.c }} />}
        <div className="scene">
          {c.logo && <div className="clg an"><img src={c.logo} alt="" /></div>}
          <div className="k1 an">{cos.length > 1 ? "Welcome · 환영합니다" : "Welcome to SN Co., Ltd."}</div>
          <div className="cko an d1">{c.ko || c.en}</div>
          {c.ko && c.en && <div className="cen an d1">{c.en}</div>}
          <div className="msg an d2">{c.ko ? f.msg : f.msgEn}</div>
          <div className="msgen an d3">{c.ko ? f.msgEn : f.msg}</div>
          <div className="names">{c.ppl.filter((p) => p.ko || p.en).map((p, i) => (
            <span key={i} style={{ ["--i" as string]: i }}>{p.ko || p.en} {p.ko ? `${p.tko || p.ten}님` : p.ten}</span>
          ))}</div>
        </div>
      </div>
    )),
    <div key="end" className="scene end">
      <div className="e1 an">{cos.length > 1 ? cos.map((c) => c.ko || c.en).join(" · ") : "함께 만들어 갈 내일을 기대합니다"}</div>
      <div className="e2 an d2">{cos.length > 1 ? "함께해 주셔서 감사합니다 · Thank you for joining us" : "Looking forward to our future together"}</div>
    </div>,
  ];
  const [cur, setCur] = useState(0);
  const [run, setRun] = useState(0); // 같은 장면도 다시 움직이게
  const [playing, setPlaying] = useState(true);
  const [sec, setSec] = useState(6);
  const prog = useRef<HTMLDivElement>(null);
  const t0 = useRef(0);
  const n = scenes.length;
  const show = useCallback((i: number) => { setCur(i); setRun((r) => r + 1); t0.current = performance.now(); }, []);
  useEffect(() => { if (cur >= n) show(0); }, [n, cur, show]);
  useEffect(() => {
    if (view !== "welcome") return;
    let id = 0;
    const tick = () => {
      const e = performance.now() - t0.current;
      if (prog.current) prog.current.style.width = `${Math.min(100, (e / (sec * 1000)) * 100)}%`;
      if (playing && e >= sec * 1000) show((cur + 1) % n);
      id = requestAnimationFrame(tick);
    };
    if (playing) id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [view, playing, sec, cur, n, show]);

  // ---- 두 가지 결과물: ① 영상 = 1920×1080 mp4 내려받기 (TV·모니터·USB) ② 인쇄·PDF 저장 = A3 가로 한 장 꽉 차게
  const fileBase = `환영화면_${(cos[0]?.ko || cos[0]?.en || "손님").replace(/[\\/:*?"<>|]/g, "")}_${f.d}`;
  const save = (b: Blob, name: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const [rec, setRec] = useState<{ s: number; total: number; live: boolean } | null>(null);
  const [err, setErr] = useState("");
  const stopRec = useRef({ cancel: false });
  const video = async () => {
    setErr(""); stopRec.current = { cancel: false }; setRec({ s: 0, total: n * sec, live: false });
    try {
      const tick = (s2: number, total: number) => setRec((r) => r && { ...r, s: s2, total });
      let r = await encodeWelcome(f, 1920, 1080, sec * 1000, tick, stopRec.current); // 프레임을 바로 인코딩 (창이 뒤로 가도 됨)
      if (!r && !stopRec.current.cancel) { setRec({ s: 0, total: n * sec, live: true }); r = await recordWelcome(f, 1920, 1080, sec * 1000, tick, stopRec.current); } // 안 되면 실시간 녹화
      if (r && !stopRec.current.cancel) save(r.blob, `${fileBase}.${r.ext}`);
    } catch (e) { setErr(e instanceof Error ? e.message : "영상을 만들지 못했어요"); }
    setRec(null);
  };
  const [busy, setBusy] = useState(false);
  const pdf = async () => {
    setErr(""); setBusy(true);
    const sc = view === "welcome" ? cur : Math.min(1, n - 1); // 지금 장면, 자리표 탭에서는 첫 기업 장면
    try { save(await welcomePdf(f, sc, sec * 1000), `${fileBase}_A3.pdf`); }
    catch (e) { setErr(e instanceof Error ? e.message : "PDF를 만들지 못했어요"); }
    setBusy(false);
  };

  const a3 = useRef<HTMLDivElement>(null);
  const pageStyle = useRef<HTMLStyleElement | null>(null);
  const print = () => {
    if (!pageStyle.current) { pageStyle.current = document.createElement("style"); document.head.appendChild(pageStyle.current); }
    pageStyle.current.textContent = view === "plates" ? "@page{size:A4 portrait;margin:8mm 5mm}" : "@page{size:A3 landscape;margin:0}";
    if (view === "welcome") { setPlaying(false); show(Math.min(1, n - 1)); setTimeout(() => window.print(), 1600); }
    else { fit(); window.print(); }
  };
  const full = () => {
    setView("welcome");
    setTimeout(() => a3.current?.requestFullscreen?.().then(() => { show(0); setPlaying(true); }).catch(() => {}), 50);
  };

  const [y, m, d] = f.d.split("-").map(Number);
  const dt = y ? new Date(y, m - 1, d) : null;
  const people = plates.length / 2;

  return (
    <div className="gg" data-print-own="">
      <div className="gg-top noprint">
        <div><small>총무관리 › 일반행정</small><h1>손님맞이</h1></div>
        <span className="gg-saved">{saved}</span>
        <button type="button" className="gg-btn g" onClick={() => { if (window.confirm("오시는 기업·우리 참석자를 모두 지우고 새 방문으로 시작할까요?")) setF({ ...f, cos: [blankCo()], ours: [] }); }}>새 방문</button>
        <button type="button" className="gg-btn g" onClick={full}>모니터에 전체 화면</button>
        <button type="button" className="gg-btn g" onClick={video} disabled={!!rec}>🎬 영상 내려받기</button>
        <button type="button" className="gg-btn g" onClick={pdf} disabled={busy}>{busy ? "PDF 만드는 중…" : "📄 환영 화면 A3 PDF"}</button>
        <button type="button" className="gg-btn" onClick={print}>🖨 {view === "plates" ? "자리표 인쇄" : "환영 화면 A3 인쇄"}</button>
      </div>
      {err && <p className="gg-err noprint">{err}</p>}
      {rec && (
        <div className="gg-rec" role="dialog" aria-label="영상 만드는 중">
          <div><b>영상 만드는 중 · {Math.floor(rec.s)} / {rec.total}초</b>
            <div className="bar2"><i style={{ width: `${(rec.s / rec.total) * 100}%` }} /></div>
            <small>{rec.live ? `이 브라우저는 빠른 만들기가 안 돼서 한 바퀴(${n}장면 × ${sec}초)를 실제 시간으로 녹화해요. 이 창을 앞에 띄워 두세요.` : `한 바퀴(${n}장면 × ${sec}초, 1920×1080 mp4)를 만들고 있어요. 다른 창으로 가도 계속 만들고, 다 되면 저절로 내려받아져요.`}</small>
            <button type="button" className="gg-btn g" onClick={() => { stopRec.current.cancel = true; }}>그만두기</button></div>
        </div>
      )}

      <div className="gg-lay3">
        {/* ① 오시는 기업 */}
        <form className="gg-form noprint" onSubmit={(e) => e.preventDefault()}>
          <h3><span className="no">1</span>오시는 기업 <span>로고를 Ctrl+V · 끌어 놓기</span></h3>
          <div className="gg-visit">
            <input type="date" value={f.d} onChange={(e) => set("d", e.target.value)} aria-label="방문일" />
            <input type="time" value={f.t} onChange={(e) => set("t", e.target.value)} aria-label="시간" />
            <input value={f.place} onChange={(e) => set("place", e.target.value)} placeholder="장소" aria-label="장소" />
            <input value={f.placeEn} onChange={(e) => set("placeEn", e.target.value)} placeholder="장소 (영문)" aria-label="장소 (영문)" />
          </div>
          {f.cos.map((c, ci) => <Company key={ci} c={c} ci={ci} set={(fn) => setCo(ci, fn)} del={() => set("cos", f.cos.filter((_, i) => i !== ci))} focus={() => { lastCo.current = ci; }} />)}
          <button type="button" className="gg-add big" onClick={() => set("cos", [...f.cos, blankCo()])}>＋ 기업 더하기 (여러 기업이 함께 올 때)</button>
          <p className="hint">영문 칸을 비우면 한글 이름·직함에서 저절로 만들어요 (흐린 글씨). 외국 기업·외국 분은 영문만 써도 돼요.</p>
          <details className="gg-more">
            <summary>환영 문구 · 배경 · 자리표 모양</summary>
            <div className="two"><div><label htmlFor="gm">환영 문구</label><input id="gm" value={f.msg} onChange={(e) => set("msg", e.target.value)} /></div>
              <div><label htmlFor="gme">환영 문구 (영문)</label><input id="gme" value={f.msgEn} onChange={(e) => set("msgEn", e.target.value)} /></div></div>
            <div className="two"><div><label htmlFor="gth">배경</label><select id="gth" value={f.th} onChange={(e) => set("th", e.target.value as GuestForm["th"])}><option value="t1">남색 · 빛 번짐</option><option value="t2">흰색 · 깔끔하게</option><option value="t3">밤 · 별빛</option></select></div>
              <div><label htmlFor="gps">자리표 모양</label><select id="gps" value={f.ps} onChange={(e) => set("ps", e.target.value as GuestForm["ps"])}><option value="s1">왼쪽 색 띠</option><option value="s2">가운데 · 위 띠</option></select></div></div>
          </details>
        </form>

        {/* ② (주)에쓰엔 참석자 */}
        <div className="gg-form gg-ours noprint">
          <h3><span className="no">2</span>(주)에쓰엔 참석자 <span><b>{f.ours.length}</b>명</span></h3>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 이름·부서 찾기" aria-label="직원 찾기" />
          <div className="chips">
            {f.ours.filter((p) => p.ko || p.en).map((p, i) => <span key={i} className="chip">{p.ko || p.en} {p.tko}{p.emp && <button type="button" onClick={() => toggle(p.emp!)} aria-label={`${p.ko} 빼기`}>✕</button>}</span>)}
            {!f.ours.length && <small className="hint">아래에서 들어갈 사람을 체크하세요</small>}
          </div>
          <div className="emps">
            {groups.map((g) => (
              <div key={g.dept}>
                <div className="grp">{g.dept}</div>
                {g.list.map((e) => {
                  const p = fromEmp(e, enMap), on = picked.has(e.name);
                  return edit?.name === e.name ? (
                    <div key={e.name} className="emp ed-on">
                      <b>{e.name}</b>
                      <div className="ed3">
                        <input value={edit.tko} onChange={(x) => setEdit({ ...edit, tko: x.target.value })} placeholder="직함 (한글)" aria-label="직함 (한글)" />
                        <input value={edit.en} onChange={(x) => setEdit({ ...edit, en: x.target.value })} placeholder="영문 이름" aria-label="영문 이름" />
                        <input value={edit.ten} onChange={(x) => setEdit({ ...edit, ten: x.target.value })} placeholder="영문 직함" aria-label="영문 직함" />
                      </div>
                      <div className="ed4"><button type="button" className="gg-btn s" onClick={saveEdit}>기억하기</button><button type="button" className="lnk" onClick={() => setEdit(null)}>그만</button></div>
                    </div>
                  ) : (
                    <label key={e.name} className={`emp${on ? " on" : ""}${e.dept === "대표이사" ? " ceo" : ""}`}>
                      <input type="checkbox" checked={on} onChange={() => toggle(e.name)} />
                      <span className="t"><b>{e.name}<em>{[e.rank, e.pos].filter(Boolean).join(" · ")}</em></b><span className="en">{p.en} · {p.ten || "—"}</span></span>
                      <button type="button" className="lnk" onClick={(x) => { x.preventDefault(); setEdit({ name: e.name, tko: p.tko, en: p.en, ten: p.ten }); }}>고치기</button>
                    </label>
                  );
                })}
              </div>
            ))}
            {!emps.length && <p className="hint">직원 명부가 비어 있어요. 아래 [＋ 직접 넣기]로 넣어 주세요.</p>}
            {!!emps.length && !groups.length && <p className="hint">&lsquo;{q}&rsquo;에 맞는 직원이 없어요</p>}
          </div>
          <p className="hint">체크하면 영문 이름·직함이 저절로 붙어요 (명부의 직책·직급으로). [고치기]로 한 번 고치면 다음 방문에도 그대로.</p>
          {manual.map(({ p, i }) => <PersonRow key={i} p={p} on={(k, v) => set("ours", f.ours.map((x, j) => (j === i ? { ...x, [k]: v } : x)))} del={() => set("ours", f.ours.filter((_, j) => j !== i))} />)}
          <button type="button" className="gg-add" onClick={() => set("ours", [...f.ours, blankPerson()])}>＋ 직접 넣기 (명부에 없는 분)</button>
        </div>

        {/* ③ 미리보기 */}
        <div className="gg-prev">
          <div className="gg-bar noprint">
            <h3 className="pvh"><span className="no">3</span>미리보기</h3>
            <div className="gg-seg" role="tablist">
              <button type="button" className={view === "plates" ? "on" : ""} onClick={() => setView("plates")}>자리표 {plates.length}장</button>
              <button type="button" className={view === "welcome" ? "on" : ""} onClick={() => { setView("welcome"); show(0); }}>환영 화면</button>
            </div>
          </div>
          {view === "plates" ? (
            <>
              <div className="gg-bar noprint"><b>{people}명 · {plates.length}장 · A4 {Math.ceil(plates.length / 3)}장</b><span>200×80mm · A4에 3장 · 이름이 길면 글씨가 저절로 줄어요</span>
                <span style={{ marginLeft: "auto" }}>화면 배율</span><input type="range" min={30} max={100} value={zoom} onChange={(e) => setZoom(+e.target.value)} aria-label="화면 배율" style={{ width: 110 }} /></div>
              {plates.length ? (
                <div className="gg-sheet" ref={sheet} style={{ ["--z" as string]: zoom / 100 }}>
                  {plates.map((p) => <div key={p.key} className="pw"><span className="tag">{p.tag}</span>{p.el}</div>)}
                </div>
              ) : <div className="gg-empty">왼쪽에 손님 이름을 넣거나 우리 참석자를 체크하면 자리표가 생겨요</div>}
            </>
          ) : (
            <>
              <div className="gg-bar noprint">
                <button type="button" className="gg-btn g" onClick={() => { setPlaying(!playing); t0.current = performance.now(); }}>{playing ? "⏸ 멈춤" : "▶ 재생"}</button>
                <button type="button" className="gg-btn g" onClick={() => { show(0); setPlaying(true); }}>⟲ 처음부터</button>
                <label className="rng">장면 길이 <input type="range" min={3} max={10} value={sec} onChange={(e) => setSec(+e.target.value)} /> <b>{sec}초</b></label>
                <span>A3 가로 · 한 바퀴 {n * sec}초</span>
              </div>
              <div className={`gg-a3 ${f.th}`} ref={a3}>
                <div className="sky" /><div className="orb o1" /><div className="orb o2" />
                <div className="stars">{Array.from({ length: 40 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 70}%`, animationDelay: `${(i % 7) * 0.4}s` }} />)}</div>
                <div className="sweep" />
                <div className="lgb"><img src="/logo.png" alt="주식회사 에쓰엔" /></div>
                {dt && <div className="dt">{y}년 {m}월 {d}일 ({WD[dt.getDay()]}) {f.t}<br />{US.format(dt)}</div>}
                <div key={run}>{scenes.map((s, i) => <div key={i} className={i === cur ? "sw on" : "sw"}>{s}</div>)}</div>
                <div className="ft"><span>{[f.place, f.placeEn].filter(Boolean).join(" · ")}</span><span>주식회사 에쓰엔 임직원 일동 · SN Co., Ltd.</span></div>
                <div className="line" /><div className="prog" ref={prog} />
              </div>
              <p className="tips noprint">[모니터에 전체 화면] → 계속 반복 재생, Esc로 나가기. [영상 내려받기] = 한 바퀴 mp4(1920×1080, TV·USB·PPT에서 반복 재생 — 사이트 접속 없이). [A3 PDF] = 지금 장면을 A3 가로 한 장 파일로. 입력은 자동 저장되어 어느 PC에서 열어도 같아요.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
