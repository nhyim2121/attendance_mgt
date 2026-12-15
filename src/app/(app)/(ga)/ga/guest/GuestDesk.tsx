"use client";
/** 손님맞이 화면 (2026-12-15 시안-손님맞이.html 2차 적용).
 *  왼쪽 입력(기업 여러 곳·외국 기업은 영문만) → 오른쪽 [자리표 | 환영 화면].
 *  자리표: 1인당 한글·영문 2장, 200×80mm 실제 크기, 긴 글씨 자동 축소, A4 한 장에 3장 인쇄.
 *  환영 화면: WELCOME → 기업마다 한 장면 → 마무리를 반복(영상처럼), 전체 화면.
 *  크기(2026-12-15) = A3 가로 · 16:9(TV) · 이 모니터에 맞춤 → 화면·인쇄(그 비율 한 장)·이미지 저장·영상 내려받기(mp4, 안 되면 webm)에 같이. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { blankPerson, type GuestCo, type GuestForm, type GuestPerson } from "@/lib/총무/guest";
import { saveGuestAction } from "./actions";
import { recordWelcome, welcomePng } from "./welcomeCanvas";

type View = "plates" | "welcome";
const WD = "일월화수목금토";
const US = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "long", day: "numeric", year: "numeric" });

function PersonRow({ p, on, del }: { p: GuestPerson; on: (k: keyof GuestPerson, v: string) => void; del: () => void }) {
  return (
    <div className="gg-ppl">
      <div className="st"><input value={p.ko} onChange={(e) => on("ko", e.target.value)} placeholder="이름 (한글)" aria-label="이름 (한글)" />
        <input value={p.tko} onChange={(e) => on("tko", e.target.value)} placeholder="직함 (한글)" aria-label="직함 (한글)" /></div>
      <div className="st"><input value={p.en} onChange={(e) => on("en", e.target.value)} placeholder="Name (영문)" aria-label="이름 (영문)" />
        <input value={p.ten} onChange={(e) => on("ten", e.target.value)} placeholder="Title (영문)" aria-label="직함 (영문)" /></div>
      <button type="button" className="x" onClick={del} aria-label="빼기">✕</button>
    </div>
  );
}

function Plate({ co, name, title, en, ours, ps }: { co: string; name: string; title: string; en: boolean; ours: boolean; ps: string }) {
  return (
    <div className={`gg-plate ${ps}${ours ? " ours" : ""}`}>
      <span className="band" />
      <div className="in"><div className="cn">{co}</div><div className={`nm${en ? " en" : ""}`}>{name}</div><div className="tt">{title}</div></div>
      <img className="lg" src="/logo.png" alt="" />
    </div>
  );
}

export default function GuestDesk({ initial }: { initial: GuestForm }) {
  const [f, setF] = useState<GuestForm>(initial);
  const [view, setView] = useState<View>("plates");
  const [zoom, setZoom] = useState(55);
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
  const setP = (list: GuestPerson[], i: number, k: keyof GuestPerson, v: string) => list.map((p, j) => (j === i ? { ...p, [k]: v } : p));

  // ---- 자리표: 1인당 한글·영문
  const plates: { tag: string; el: React.ReactNode; key: string }[] = [];
  const add = (cKo: string, cEn: string, p: GuestPerson, ours: boolean, key: string) => {
    const ko = p.ko || p.en, en = p.en || p.ko;
    if (!ko) return;
    plates.push({ tag: "한글", key: `${key}k`, el: <Plate co={cKo || cEn} name={ko} title={p.tko || p.ten} en={false} ours={ours} ps={f.ps} /> });
    plates.push({ tag: "영문", key: `${key}e`, el: <Plate co={cEn || cKo} name={en} title={p.ten || p.tko} en ours={ours} ps={f.ps} /> });
  };
  f.cos.forEach((c, ci) => c.ppl.forEach((p, i) => add(c.ko, c.en, p, false, `c${ci}-${i}`)));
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

  // ---- 환영 화면 장면
  const cos = f.cos.filter((c) => c.ko || c.en);
  const scenes: React.ReactNode[] = [
    <div key="intro" className="scene intro"><div className="wl zoom">WELCOME</div><div className="ko an d2">{f.msg}</div></div>,
    ...cos.map((c, ci) => (
      <div key={`c${ci}`} className="scene">
        <div className="k1 an">{cos.length > 1 ? "Welcome · 환영합니다" : "Welcome to SN Co., Ltd."}</div>
        <div className="cko an d1">{c.ko || c.en}</div>
        {c.ko && c.en && <div className="cen an d1">{c.en}</div>}
        <div className="msg an d2">{c.ko ? f.msg : f.msgEn}</div>
        <div className="msgen an d3">{c.ko ? f.msgEn : f.msg}</div>
        <div className="names">{c.ppl.filter((p) => p.ko || p.en).map((p, i) => (
          <span key={i} style={{ ["--i" as string]: i }}>{p.ko || p.en} {p.ko ? `${p.tko || p.ten}님` : p.ten}</span>
        ))}</div>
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

  // ---- 크기: 가로:세로
  const [scr, setScr] = useState<[number, number]>([16, 9]);
  useEffect(() => { setScr([window.screen.width, window.screen.height]); }, []);
  const [rw, rh] = f.ratio === "a3" ? [420, 297] : f.ratio === "wide" ? [16, 9] : scr;
  const shrink = Math.min(1, (rh / rw) / 0.707); // 세로가 낮으면 장면 글씨를 줄임
  const ratioName = f.ratio === "a3" ? "A3 가로" : f.ratio === "wide" ? "16:9" : `이 모니터 ${scr[0]}×${scr[1]}`;
  const fileBase = `환영화면_${(cos[0]?.ko || cos[0]?.en || "손님").replace(/[\\/:*?"<>|]/g, "")}_${f.d}`;
  const save = (b: Blob, name: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const [rec, setRec] = useState<{ s: number; total: number } | null>(null);
  const [err, setErr] = useState("");
  const stopRec = useRef({ cancel: false });
  const video = async () => {
    setErr(""); stopRec.current = { cancel: false }; setRec({ s: 0, total: n * sec });
    try {
      const W = 1920, H = Math.round((W * rh) / rw / 2) * 2;
      const r = await recordWelcome(f, W, H, sec * 1000, (s2, total) => setRec({ s: s2, total }), stopRec.current);
      if (!stopRec.current.cancel) save(r.blob, `${fileBase}.${r.ext}`);
    } catch (e) { setErr(e instanceof Error ? e.message : "영상을 만들지 못했어요"); }
    setRec(null);
  };
  const png = async () => {
    setErr("");
    try {
      const W = f.ratio === "a3" ? 3508 : 3840, H = Math.round((W * rh) / rw);
      save(await welcomePng(f, W, H, cur, sec * 1000), `${fileBase}_${cur + 1}.png`);
    } catch (e) { setErr(e instanceof Error ? e.message : "이미지를 만들지 못했어요"); }
  };

  const a3 = useRef<HTMLDivElement>(null);
  const pageStyle = useRef<HTMLStyleElement | null>(null);
  const print = () => {
    if (!pageStyle.current) { pageStyle.current = document.createElement("style"); document.head.appendChild(pageStyle.current); }
    pageStyle.current.textContent = view === "plates" ? "@page{size:A4 portrait;margin:8mm 5mm}"
      : f.ratio === "a3" ? "@page{size:A3 landscape;margin:0}" : `@page{size:297mm ${Math.round((297 * rh) / rw)}mm;margin:0}`;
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
        <div className="gg-seg" role="tablist">
          <button type="button" className={view === "plates" ? "on" : ""} onClick={() => setView("plates")}>자리표 (200×80mm, 한글·영문)</button>
          <button type="button" className={view === "welcome" ? "on" : ""} onClick={() => { setView("welcome"); show(0); }}>환영 화면 (영상)</button>
        </div>
        <span className="gg-saved">{saved}</span>
        <button type="button" className="gg-btn g" onClick={full}>모니터에 전체 화면</button>
        <button type="button" className="gg-btn" onClick={print}>인쇄</button>
      </div>

      <div className="gg-lay">
        <form className="gg-form noprint" onSubmit={(e) => e.preventDefault()}>
          <h3>방문 정보</h3>
          <div className="two"><div><label htmlFor="gd">방문일</label><input id="gd" type="date" value={f.d} onChange={(e) => set("d", e.target.value)} /></div>
            <div><label htmlFor="gt">시간</label><input id="gt" type="time" value={f.t} onChange={(e) => set("t", e.target.value)} /></div></div>
          <div className="two"><div><label htmlFor="gp">장소</label><input id="gp" value={f.place} onChange={(e) => set("place", e.target.value)} /></div>
            <div><label htmlFor="gpe">장소 (영문)</label><input id="gpe" value={f.placeEn} onChange={(e) => set("placeEn", e.target.value)} /></div></div>

          <h3>오시는 기업 <span>기업마다 사람 추가</span></h3>
          {f.cos.map((c, ci) => (
            <div key={ci} className="gg-co">
              <div className="hd">
                <input value={c.ko} onChange={(e) => setCo(ci, (x) => ({ ...x, ko: e.target.value }))} placeholder="기업명 (한글)" aria-label="기업명 (한글)" />
                <input value={c.en} onChange={(e) => setCo(ci, (x) => ({ ...x, en: e.target.value }))} placeholder="Company (영문)" aria-label="기업명 (영문)" />
                <button type="button" className="x" onClick={() => set("cos", f.cos.filter((_, i) => i !== ci))} aria-label="기업 빼기">✕</button>
              </div>
              {c.ppl.map((p, i) => <PersonRow key={i} p={p} on={(k, v) => setCo(ci, (x) => ({ ...x, ppl: setP(x.ppl, i, k, v) }))} del={() => setCo(ci, (x) => ({ ...x, ppl: x.ppl.filter((_, j) => j !== i) }))} />)}
              <button type="button" className="gg-add" onClick={() => setCo(ci, (x) => ({ ...x, ppl: [...x.ppl, blankPerson()] }))}>＋ 이 기업 사람 추가</button>
            </div>
          ))}
          <button type="button" className="gg-add big" onClick={() => set("cos", [...f.cos, { ko: "", en: "", ppl: [blankPerson()] }])}>＋ 기업 추가 (여러 기업이 함께 올 때)</button>
          <p className="hint">외국 기업은 한글 칸을 비워도 됩니다 (영문으로 채워 출력). 한 사람당 자리표 한글·영문 2장.</p>

          <h3>우리 측 참석</h3>
          <div className="gg-co ours">
            {f.ours.map((p, i) => <PersonRow key={i} p={p} on={(k, v) => set("ours", setP(f.ours, i, k, v))} del={() => set("ours", f.ours.filter((_, j) => j !== i))} />)}
            <button type="button" className="gg-add" onClick={() => set("ours", [...f.ours, blankPerson()])}>＋ 참석자 추가</button>
          </div>

          <h3>환영 화면</h3>
          <div className="two"><div><label htmlFor="gm">환영 문구</label><input id="gm" value={f.msg} onChange={(e) => set("msg", e.target.value)} /></div>
            <div><label htmlFor="gme">환영 문구 (영문)</label><input id="gme" value={f.msgEn} onChange={(e) => set("msgEn", e.target.value)} /></div></div>
          <label htmlFor="gra">크기 (화면·인쇄·이미지·영상)</label>
          <select id="gra" value={f.ratio} onChange={(e) => set("ratio", e.target.value as GuestForm["ratio"])}>
            <option value="a3">A3 가로 (420×297mm)</option><option value="wide">16:9 · TV·모니터</option><option value="screen">이 모니터에 맞춤 ({scr[0]}×{scr[1]})</option>
          </select>
          <div className="two"><div><label htmlFor="gth">배경</label><select id="gth" value={f.th} onChange={(e) => set("th", e.target.value as GuestForm["th"])}><option value="t1">남색 · 빛 번짐</option><option value="t2">흰색 · 깔끔하게</option><option value="t3">밤 · 별빛</option></select></div>
            <div><label htmlFor="gps">자리표 모양</label><select id="gps" value={f.ps} onChange={(e) => set("ps", e.target.value as GuestForm["ps"])}><option value="s1">왼쪽 색 띠</option><option value="s2">가운데 · 위 띠</option></select></div></div>
          <button type="button" className="gg-add" style={{ marginTop: 14 }} onClick={() => { if (window.confirm("입력한 방문 정보를 모두 지우고 새로 시작할까요?")) setF({ ...f, cos: [{ ko: "", en: "", ppl: [blankPerson()] }], ours: [blankPerson()] }); }}>새 방문으로 비우기</button>
        </form>

        <div className="gg-prev">
          {view === "plates" ? (
            <>
              <div className="bar noprint"><b>{people}명 · {plates.length}장 · A4 {Math.ceil(plates.length / 3)}장</b><span>실제 크기 200×80mm · A4 한 장에 3장씩, 점선을 따라 자르세요 · 이름이 길면 글씨가 저절로 줄어요</span>
                <span style={{ marginLeft: "auto" }}>화면 배율</span><input type="range" min={35} max={100} value={zoom} onChange={(e) => setZoom(+e.target.value)} aria-label="화면 배율" style={{ width: 130 }} /></div>
              {plates.length ? (
                <div className="gg-sheet" ref={sheet} style={{ ["--z" as string]: zoom / 100 }}>
                  {plates.map((p) => <div key={p.key} className="pw"><span className="tag">{p.tag}</span>{p.el}</div>)}
                </div>
              ) : <div className="gg-empty">왼쪽에 손님 이름을 넣으면 자리표가 생겨요</div>}
            </>
          ) : (
            <>
              <div className="bar noprint">
                <button type="button" className="gg-btn g" onClick={() => { setPlaying(!playing); t0.current = performance.now(); }}>{playing ? "⏸ 멈춤" : "▶ 재생"}</button>
                <button type="button" className="gg-btn g" onClick={() => { show(0); setPlaying(true); }}>⟲ 처음부터</button>
                <label className="rng">장면 길이 <input type="range" min={3} max={10} value={sec} onChange={(e) => setSec(+e.target.value)} /> <b>{sec}초</b></label>
                <span>{ratioName} · 환영 → 기업별 인사 → 마무리, 계속 반복</span>
                <span style={{ marginLeft: "auto" }} />
                <button type="button" className="gg-btn g" onClick={png}>이미지 저장</button>
                <button type="button" className="gg-btn" onClick={video} disabled={!!rec}>영상 내려받기</button>
              </div>
              {err && <p className="gg-err">{err}</p>}
              {rec && (
                <div className="gg-rec" role="dialog" aria-label="영상 만드는 중">
                  <div><b>영상 만드는 중 · {Math.floor(rec.s)} / {rec.total}초</b>
                    <div className="bar2"><i style={{ width: `${(rec.s / rec.total) * 100}%` }} /></div>
                    <small>한 바퀴({n}장면 × {sec}초)를 실제 시간으로 녹화해요. 이 창을 앞에 띄워 두세요.</small>
                    <button type="button" className="gg-btn g" onClick={() => { stopRec.current.cancel = true; }}>그만두기</button></div>
                </div>
              )}
              <div className={`gg-a3 ${f.th}`} ref={a3} style={{ aspectRatio: `${rw} / ${rh}`, ["--ar" as string]: rw / rh, ["--sk" as string]: shrink,
                ["--ph" as string]: f.ratio === "a3" ? "297mm" : `${Math.round((297 * rh) / rw)}mm`, ["--pw" as string]: f.ratio === "a3" ? "420mm" : "297mm" }}>
                <div className="sky" /><div className="orb o1" /><div className="orb o2" />
                <div className="stars">{Array.from({ length: 40 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 70}%`, animationDelay: `${(i % 7) * 0.4}s` }} />)}</div>
                <div className="sweep" />
                <div className="lgb"><img src="/logo.png" alt="주식회사 에쓰엔" /></div>
                {dt && <div className="dt">{y}년 {m}월 {d}일 ({WD[dt.getDay()]}) {f.t}<br />{US.format(dt)}</div>}
                <div key={run}>{scenes.map((s, i) => <div key={i} className={i === cur ? "sw on" : "sw"}>{s}</div>)}</div>
                <div className="ft"><span>{[f.place, f.placeEn].filter(Boolean).join(" · ")}</span><span>주식회사 에쓰엔 임직원 일동 · SN Co., Ltd.</span></div>
                <div className="line" /><div className="prog" ref={prog} />
              </div>
              <p className="tips noprint">회의실 PC에서 이 화면을 열고 [모니터에 전체 화면] → 손님이 오는 동안 계속 반복 재생, Esc로 나가기. 입력은 자동 저장되어 어느 PC에서 열어도 같아요. [영상 내려받기] = 한 바퀴 mp4(1920px 너비, TV·USB·PPT에 넣어 반복 재생), [이미지 저장] = 지금 장면 PNG, [인쇄] = 고른 크기 그대로 한 장 (PDF로 저장도).</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
