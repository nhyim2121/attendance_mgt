"use client";
/** 접견실 전시품 명판 (2026-12-15 시안 A+B 합침).
 *  왼쪽 = 등록·고치기(A): 사진 붙여넣기·끌어 놓기 + 번호·명칭·영문·기능 → 실제 크기 명판이 바로 바뀜, [저장하고 다음]으로 번호가 하나씩 올라감.
 *  오른쪽 = 명판 갤러리(B): 명판 모양 카드, 눌러서 고치기, 체크해서 인쇄(아래 막대에 A4 몇 장).
 *  명판 10×6cm 고정, 인쇄·PDF 저장은 A4 세로 2열×4줄 = 8장, 명판마다 4mm 틈(자르기 쉽게, 2026-12-15 사용자 요청). */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveShowcase, setShowcaseStatus } from "./actions";

export interface ShowItem { id: number; no: string; name: string; nameEn: string; func: string; spec: string; cat: string; place: string; status: string; photo: string; edit: string }
type Lang = "both" | "ko" | "en";
type Draft = { id: number; no: string; name: string; nameEn: string; func: string; spec: string; cat: string; place: string; status: string };
type PlateData = { no: string; name: string; nameEn: string; func: string; spec: string; photo: string };
const PER = 8;

function Plate({ it, lang, showFunc }: { it: PlateData; lang: Lang; showFunc: boolean }) {
  return (
    <div className="gs-plate">
      <div className="ph">{it.photo ? <img src={it.photo} alt="" /> : <span>사진 없음</span>}</div>
      <div className="tx">
        <div className="no">{it.no}{it.spec && <em>{it.spec}</em>}</div>
        {lang !== "en" && <div className="nm">{it.name || "명칭"}</div>}
        {lang !== "ko" && it.nameEn && <div className={lang === "en" ? "nm en" : "ne"}>{it.nameEn}</div>}
        {showFunc && it.func && <div className="fn">{it.func}</div>}
      </div>
      <img className="lg" src="/logo.png" alt="" />
    </div>
  );
}

/** 사진을 긴 변 1600px JPEG로 줄여서 올린다 */
async function shrink(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("사진을 읽지 못했어요")); i.src = url; });
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const cv = document.createElement("canvas"); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    const x = cv.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(img, 0, 0, cv.width, cv.height);
    return await new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("사진을 줄이지 못했어요"))), "image/jpeg", 0.9));
  } finally { URL.revokeObjectURL(url); }
}

/** 1-09 → 1-10 (끝 숫자 하나 올림, 자릿수 유지) */
const nextNo = (no: string) => { const m = no.match(/^(.*?)(\d+)$/); return m ? m[1] + String(+m[2] + 1).padStart(m[2].length, "0") : ""; };

export default function ShowcaseDesk({ items, cats, places0 }: { items: ShowItem[]; cats: string[]; places0: string[] }) {
  const router = useRouter();
  const places = useMemo(() => [...new Set([...places0, ...items.map((i) => i.place).filter(Boolean)])], [items, places0]);
  const [place, setPlace] = useState(places.find((p) => items.some((i) => i.place === p)) ?? "");
  const [q, setQ] = useState("");
  const [st, setSt] = useState<"" | "확인 필요" | "확정">("");
  const [off, setOff] = useState<Set<number>>(new Set()); // 인쇄에서 뺀 것 (새로 넣은 것은 저절로 들어감)
  const [lang, setLang] = useState<Lang>("both");
  const [showFunc, setShowFunc] = useState(true);
  const [zoom, setZoom] = useState(62);

  const list = items.filter((i) => (!place || i.place === place) && (!st || i.status === st) && (!q || `${i.no} ${i.name} ${i.nameEn} ${i.cat}`.toLowerCase().includes(q.toLowerCase())));
  const chosen = list.filter((i) => !off.has(i.id));
  const todo = items.filter((i) => i.status === "확인 필요").length;
  const toggle = (id: number) => setOff((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  // ---- 등록·고치기 (왼쪽)
  const blank = useCallback((prev?: Draft): Draft => {
    const last = items.filter((i) => !place || i.place === place).pop();
    return { id: 0, no: nextNo(prev?.no || last?.no || ""), name: "", nameEn: "", func: "", spec: "", cat: prev?.cat ?? last?.cat ?? "", place: prev?.place ?? (place || last?.place || ""), status: "확인 필요" };
  }, [items, place]);
  const [dr, setDr] = useState<Draft>(() => blank());
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const cur = items.find((i) => i.id === dr.id);
  const shownPhoto = photo?.url || cur?.photo || "";
  const setD = (k: keyof Draft, v: string) => setDr((d) => ({ ...d, [k]: v }));
  const takePhoto = async (b: Blob | null | undefined) => {
    if (!b || !b.type.startsWith("image/")) return;
    try { const s = await shrink(b); setPhoto((p) => { if (p) URL.revokeObjectURL(p.url); return { blob: s, url: URL.createObjectURL(s) }; }); }
    catch (e) { setMsg(e instanceof Error ? e.message : "사진을 읽지 못했어요"); }
  };
  const open = (it: ShowItem) => {
    setDr({ id: it.id, no: it.no, name: it.name, nameEn: it.nameEn, func: it.func, spec: it.spec, cat: it.cat, place: it.place, status: it.status || "확인 필요" });
    setPhoto(null); setMsg("");
    document.querySelector(".gs-ed")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const fresh = () => { setDr(blank()); setPhoto(null); setMsg(""); };
  const save = (next: boolean) => start(async () => {
    if (!dr.name.trim()) { setMsg("명칭을 써 주세요"); return; }
    const fd = new FormData();
    fd.set("id", String(dr.id));
    for (const k of ["no", "name", "nameEn", "func", "spec", "cat", "place", "status"] as const) fd.set(`f_${k}`, dr[k]);
    if (photo) fd.set("photo", new File([photo.blob], `${dr.no || "photo"}.jpg`, { type: "image/jpeg" }));
    const r = await saveShowcase(fd);
    if (r.error) { setMsg(r.error); return; }
    setMsg(`${dr.no} ${dr.name} · ${r.ok}`);
    router.refresh();
    if (next) { setDr(blank(dr)); setPhoto(null); }
    else { setDr((d) => ({ ...d, id: r.id ?? d.id })); setPhoto(null); }
  });
  const flip = (it: ShowItem) => start(async () => { await setShowcaseStatus(it.id, it.status === "확정" ? "확인 필요" : "확정"); router.refresh(); });

  // 사진 붙여넣기: 글자 칸이 아닌 곳에서 Ctrl+V (그림이 있을 때만)
  const take = useRef(takePhoto); take.current = takePhoto;
  useEffect(() => {
    const h = (e: ClipboardEvent) => {
      const it = [...(e.clipboardData?.items ?? [])].find((x) => x.type.startsWith("image/"));
      if (!it) return;
      e.preventDefault(); take.current(it.getAsFile());
    };
    document.addEventListener("paste", h);
    return () => document.removeEventListener("paste", h);
  }, []);

  // ---- 긴 글씨 줄이기 (미리보기·카드·인쇄 모두)
  const root = useRef<HTMLDivElement>(null);
  const fit = useCallback(() => {
    for (const el of root.current?.querySelectorAll<HTMLElement>(".gs-plate .nm, .gs-plate .ne") ?? []) {
      el.style.fontSize = "";
      let s = parseFloat(getComputedStyle(el).fontSize), n = 0;
      while (el.scrollWidth > el.clientWidth + 1 && n++ < 40) { s *= 0.94; el.style.fontSize = `${s}px`; }
    }
    for (const el of root.current?.querySelectorAll<HTMLElement>(".gs-plate .fn") ?? []) {
      el.style.fontSize = "";
      let s = parseFloat(getComputedStyle(el).fontSize), n = 0;
      while (el.scrollHeight > el.clientHeight + 1 && n++ < 30) { s *= 0.94; el.style.fontSize = `${s}px`; }
    }
  }, []);
  useLayoutEffect(() => { fit(); });
  useEffect(() => { document.fonts?.ready.then(fit); }, [fit]);

  const pageStyle = useRef<HTMLStyleElement | null>(null);
  const print = () => {
    if (!pageStyle.current) { pageStyle.current = document.createElement("style"); document.head.appendChild(pageStyle.current); }
    // A4 세로 210×297: 2열(100+4+100=204) × 4줄(60×4+4×3=252), 가운데 → 좌우 3mm, 위아래 22mm(1mm 여유)
    pageStyle.current.textContent = "@page{size:A4 portrait;margin:22mm 3mm}";
    fit();
    window.print();
  };
  const pages = Math.ceil(chosen.length / PER);
  const flen = dr.func.length;

  return (
    <div className="gg gs" data-print-own="" ref={root}>
      <div className="gg-top noprint">
        <div><small>총무관리 › 자산관리</small><h1>접견실 전시품 명판</h1></div>
        <span className="gs-size">10 × 6cm · A4에 8장 · 자를 틈 4mm</span>
        <span className="gg-saved">{todo ? `명칭 확인 필요 ${todo}개` : "모두 확정"}</span>
      </div>

      <div className="gs-lay noprint">
        {/* 왼쪽: 등록·고치기 */}
        <div className="gg-form gs-ed">
          <h3>{dr.id ? <span>고치기 <b className="gs-badge">{dr.no || "번호 없음"}</b></span> : <span>새 전시품</span>}
            {dr.id ? <button type="button" className="lnk" onClick={fresh}>＋ 새로 쓰기</button> : <span>사진 → 명칭·기능 → 저장하고 다음</span>}</h3>
          <div className="gs-drop" tabIndex={0} role="button" aria-label="사진 넣기 (눌러서 파일, Ctrl+V, 끌어 놓기)"
            onClick={() => document.getElementById("gs-file")?.click()}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); document.getElementById("gs-file")?.click(); } }}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); takePhoto(e.dataTransfer.files[0]); }}>
            {shownPhoto ? <img src={shownPhoto} alt="" /> : <span>📷 사진을 끌어다 놓거나 눌러서 고르기<br /><small>Ctrl+V 붙여넣기도 돼요</small></span>}
            {shownPhoto && <span className="chg">{photo ? "새 사진 (저장하면 바뀜)" : "눌러서 사진 바꾸기"}</span>}
          </div>
          <input id="gs-file" type="file" accept="image/*" hidden onChange={(e) => { takePhoto(e.target.files?.[0]); e.target.value = ""; }} />
          <div className="two">
            <div><label htmlFor="sno">번호</label><input id="sno" value={dr.no} onChange={(e) => setD("no", e.target.value)} placeholder="예: 1-01" /></div>
            <div><label htmlFor="ssp">규격·재질</label><input id="ssp" value={dr.spec} onChange={(e) => setD("spec", e.target.value)} placeholder="예: 0.18×20×50" /></div>
          </div>
          <label htmlFor="snm">명칭 (한글)</label><input id="snm" value={dr.name} onChange={(e) => setD("name", e.target.value)} />
          <label htmlFor="sne">영문 명칭</label><input id="sne" value={dr.nameEn} onChange={(e) => setD("nameEn", e.target.value)} />
          <label htmlFor="sfn">기능 설명 <span className={`cnt${flen > 60 ? " over" : ""}`}>{flen}자 · 50자 안쪽이 보기 좋아요</span></label>
          <textarea id="sfn" value={dr.func} onChange={(e) => setD("func", e.target.value)} rows={3} />
          <label>분류</label>
          <div className="gs-pills">{cats.map((c) => <button key={c} type="button" className={dr.cat === c ? "on" : ""} onClick={() => setD("cat", dr.cat === c ? "" : c)}>{c}</button>)}</div>
          <label htmlFor="spl">전시 위치</label>
          <div className="gs-pills">{places.map((p) => <button key={p} type="button" className={dr.place === p ? "on" : ""} onClick={() => setD("place", p)}>{p}</button>)}
            <input id="spl" value={places.includes(dr.place) ? "" : dr.place} onChange={(e) => setD("place", e.target.value)} placeholder="다른 곳" /></div>
          <label>상태</label>
          <div className="gs-pills">{["확인 필요", "확정", "치움"].map((s) => <button key={s} type="button" className={dr.status === s ? "on" : ""} onClick={() => setD("status", s)}>{s}</button>)}</div>
          <div className="gs-acts">
            {dr.id ? <button type="button" className="gg-btn" disabled={pending} onClick={() => save(false)}>{pending ? "저장 중…" : "저장"}</button>
              : <>
                <button type="button" className="gg-btn" disabled={pending} onClick={() => save(true)}>{pending ? "저장 중…" : "저장하고 다음 ▶"}</button>
                <button type="button" className="gg-btn g" disabled={pending} onClick={() => save(false)}>저장</button>
              </>}
          </div>
          {msg && <p className="gs-msg">{msg}</p>}
          <div className="gs-live">
            <div><b>실제 크기 미리보기</b> <small>쓰는 대로 바로 바뀌어요 · 10×6cm</small></div>
            <div className="gs-one"><Plate it={{ ...dr, photo: shownPhoto }} lang={lang} showFunc={showFunc} /></div>
          </div>
        </div>

        {/* 오른쪽: 명판 갤러리 */}
        <div className="gg-prev gs-gal">
          <div className="gg-bar">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 번호·명칭" aria-label="찾기" className="gs-q" />
            <div className="gs-pills">{(["", "확인 필요", "확정"] as const).map((s) => <button key={s || "all"} type="button" className={st === s ? "on" : ""} onClick={() => setSt(s)}>{s || "전체"} {items.filter((i) => !s || i.status === s).length}</button>)}</div>
            <div className="gs-pills">{places.length > 1 && <button type="button" className={!place ? "on" : ""} onClick={() => setPlace("")}>모든 위치</button>}{places.map((p) => <button key={p} type="button" className={place === p ? "on" : ""} onClick={() => setPlace(p)}>{p}</button>)}</div>
          </div>
          <div className="gg-bar">
            <label>글자 <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}><option value="both">한글 + 영문</option><option value="ko">한글만</option><option value="en">영문만</option></select></label>
            <label>기능 설명 <select value={showFunc ? "y" : "n"} onChange={(e) => setShowFunc(e.target.value === "y")}><option value="y">넣기</option><option value="n">빼기</option></select></label>
            <span style={{ marginLeft: "auto" }}>카드 크기</span><input type="range" min={40} max={100} value={zoom} onChange={(e) => setZoom(+e.target.value)} aria-label="카드 크기" style={{ width: 110 }} />
          </div>
          <div className="gs-grid" style={{ ["--z" as string]: zoom / 100 }}>
            {list.map((i) => (
              <div key={i.id} className={`gs-card${off.has(i.id) ? "" : " sel"}${dr.id === i.id ? " cur" : ""}`}>
                <div className="hd">
                  <label><input type="checkbox" checked={!off.has(i.id)} onChange={() => toggle(i.id)} /> 인쇄</label>
                  <button type="button" className={`st ${i.status === "확정" ? "ok" : "chk"}`} onClick={() => flip(i)} title="눌러서 확인 필요 ↔ 확정">{i.status || "확인 필요"}</button>
                </div>
                <button type="button" className="pv" onClick={() => open(i)} aria-label={`${i.no} ${i.name} 고치기`}><div className="sc"><Plate it={i} lang={lang} showFunc={showFunc} /></div></button>
                <div className="ft"><span>{i.no} · {i.place || "위치 없음"}</span><button type="button" className="lnk" onClick={() => open(i)}>고치기 ›</button></div>
              </div>
            ))}
            <button type="button" className="gs-card add" onClick={fresh}>＋ 새 전시품</button>
          </div>
          {!list.length && <p className="hint">맞는 전시품이 없어요.</p>}
          <div className="gs-dock">
            <b>{chosen.length}장 고름</b>
            <span className="pg">{Array.from({ length: Math.min(Math.max(pages, 1), 12) }, (_, k) => <i key={k} className={k < pages ? "f" : ""} />)}</span>
            <span className="t">{chosen.length ? `A4 ${pages}장 (한 장에 8개, 4mm 틈)` : "인쇄할 명판을 체크하세요"}</span>
            <span style={{ marginLeft: "auto" }} />
            <button type="button" className="gg-btn g s" onClick={() => setOff(new Set())}>모두 고르기</button>
            <button type="button" className="gg-btn g s" onClick={() => setOff(new Set(list.map((i) => i.id)))}>모두 빼기</button>
            <button type="button" className="gg-btn" onClick={print} disabled={!chosen.length}>🖨 인쇄 · PDF 저장 ({chosen.length}장)</button>
          </div>
        </div>
      </div>

      {/* 인쇄 전용: 실제 크기, 명판마다 4mm 틈 */}
      <div className="gs-print">{Array.from({ length: pages }, (_, k) => (
        <div key={k} className="gs-page">{chosen.slice(k * PER, k * PER + PER).map((i) => <div key={i.id} className="pw"><Plate it={i} lang={lang} showFunc={showFunc} /></div>)}</div>
      ))}</div>
    </div>
  );
}
