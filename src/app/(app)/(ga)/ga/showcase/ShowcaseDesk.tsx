"use client";
/** 접견실 전시품 명판 (2026-12-15 시안 A+B 합침).
 *  왼쪽 = 등록·고치기(A): 사진 붙여넣기·끌어 놓기 + 번호·명칭·영문·기능 → 실제 크기 명판이 바로 바뀜, [저장하고 다음]으로 번호가 하나씩 올라감.
 *  오른쪽 = 명판 갤러리(B): 명판 모양 카드, 눌러서 고치기, 체크해서 인쇄(아래 막대에 A4 몇 장).
 *  명판 10×5cm 고정(2026-12-16), 인쇄·PDF 저장은 A4 세로 2열×5줄 = 10장, 명판마다 4mm 틈(자르기 쉽게, 2026-12-15 사용자 요청). */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveShowcase, setShowcaseStatus, undoShowcasePhoto } from "./actions";
import { suggestEn } from "@/lib/총무/showcaseEn";

export interface ShowItem { id: number; no: string; name: string; nameEn: string; func: string; spec: string; cat: string; status: string; photo: string; edit: string }
type Lang = "both" | "ko" | "en";
type Draft = { id: number; no: string; name: string; nameEn: string; func: string; spec: string; cat: string; status: string };
type PlateData = { no: string; name: string; nameEn: string; func: string; spec: string; photo: string };
const PER = 10;
/** 되돌리기 한 칸: before = 바꾸기 전 글자들(null = 새로 등록한 것 → 되돌리면 '치움'으로 숨김), photo = 사진도 바꿨음 */
type Undo = { label: string; id: number; before: Draft | null; photo: boolean };
const DRAFT_KEYS = ["no", "name", "nameEn", "func", "spec", "cat", "status"] as const;
const snap = (i: ShowItem): Draft => ({ id: i.id, no: i.no, name: i.name, nameEn: i.nameEn, func: i.func, spec: i.spec, cat: i.cat, status: i.status || "확인 필요" });

/** 명판 = D안 '전시관 명판' (2026-12-16 대표님 검토용 시안에서 고름): 왼쪽 세로 막대(로고 빨강·파랑) · No. 번호 · 큰 명칭 ·
 *  기울인 영문 · 가는 구분선 · 기능 · 오른쪽 아래 로고. 사진은 등록할 때만, 명판·인쇄에는 안 나옴 */
function Plate({ it, lang, showFunc, withPh = false }: { it: PlateData; lang: Lang; showFunc: boolean; withPh?: boolean }) {
  const fn = showFunc && it.func;
  const ph = withPh && it.photo; // 사진 넣어 인쇄 (2026-12-16): 오른쪽에 사진 칸
  return (
    <div className={`gs-plate${ph ? " wp" : ""}`} data-k={`${it.no}|${it.name}|${it.nameEn}`}>
      {ph && <div className="pph"><img src={it.photo} alt="" /></div>}
      <div className="pno">No. {it.no}{it.spec && <em>{it.spec}</em>}</div>
      <div className="tx"><div className="in">
        {lang !== "en" && <div className="nm">{it.name || "명칭"}</div>}
        {lang !== "ko" && it.nameEn && <div className={lang === "en" ? "nm en" : "ne"}>{it.nameEn}</div>}
        {fn && <div className="ln" />}
        {fn && <div className="fn">{it.func}</div>}
      </div></div>
      <div className="ft"><img className="lg" src="/logo.png" alt="" /></div>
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

export default function ShowcaseDesk({ items, cats }: { items: ShowItem[]; cats: string[] }) {
  const router = useRouter();
  const [cat, setCat] = useState(""); // 갤러리 분류 거르기 (전시 위치는 2026-12-16 뺌)
  const [q, setQ] = useState("");
  const [st, setSt] = useState<"" | "확인 필요" | "확정">("");
  const [off, setOff] = useState<Set<number>>(new Set()); // 인쇄에서 뺀 것 (새로 넣은 것은 저절로 들어감)
  const [lang, setLang] = useState<Lang>("both");
  const [showFunc, setShowFunc] = useState(true);
  const [showPh, setShowPh] = useState(true);
  const [plPh, setPlPh] = useState(false); // 명판에 사진 넣기(인쇄에도) — 기본은 빼기 // 갤러리 카드에 사진 함께 (명칭 확인용, 명판·인쇄에는 안 나옴)
  const [zoom, setZoom] = useState(62);

  const list = items.filter((i) => (!cat || i.cat === cat) && (!st || i.status === st) && (!q || `${i.no} ${i.name} ${i.nameEn} ${i.cat}`.toLowerCase().includes(q.toLowerCase())));
  const chosen = list.filter((i) => !off.has(i.id));
  const todo = items.filter((i) => i.status === "확인 필요").length;
  const toggle = (id: number) => setOff((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  // ---- 등록·고치기 (왼쪽)
  const blank = useCallback((prev?: Draft): Draft => {
    const last = items.at(-1);
    return { id: 0, no: nextNo(prev?.no || last?.no || ""), name: "", nameEn: "", func: "", spec: "", cat: prev?.cat ?? (cat || last?.cat || ""), status: "확인 필요" };
  }, [items, cat]);
  const [dr, setDr] = useState<Draft>(() => blank());
  // ---- 영문 명칭 자동 (2026-12-16): 같은 명칭이 있으면 그 영문, 없으면 용어표(lib/총무/showcaseEn).
  //      enAuto = 영문이 비었거나 자동으로 채운 값일 때만 명칭을 따라 바뀜. 사람이 고친 영문은 덮어쓰지 않고 '추천'만 보여 줌.
  const same = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of [...items].sort((a, b) => (a.status === "확정" ? 1 : 0) - (b.status === "확정" ? 1 : 0))) // 확정이 나중에 덮어씀 = 우선
      if (i.name.trim() && i.nameEn.trim()) m.set(i.name.trim().replace(/\s+/g, " "), i.nameEn.trim());
    return m;
  }, [items]);
  const [enAuto, setEnAuto] = useState(true);
  const sug = useMemo(() => suggestEn(dr.name, same), [dr.name, same]);
  const setName = (v: string) => setDr((d) => ({ ...d, name: v, nameEn: enAuto ? suggestEn(v, same).en : d.nameEn }));
  const setEn = (v: string) => { setDr((d) => ({ ...d, nameEn: v })); setEnAuto(!v.trim()); };
  const applySug = () => { setDr((d) => ({ ...d, nameEn: sug.en })); setEnAuto(true); };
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
    setDr({ id: it.id, no: it.no, name: it.name, nameEn: it.nameEn, func: it.func, spec: it.spec, cat: it.cat, status: it.status || "확인 필요" });
    setEnAuto(!it.nameEn.trim() || it.nameEn.trim() === suggestEn(it.name).en); // 용어표 그대로면 명칭을 따라감, 손본 영문이면 그대로 둠
    setPhoto(null); setMsg("");
    document.querySelector(".gs-ed")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const fresh = () => { setDr(blank()); setEnAuto(true); setPhoto(null); setMsg(""); };
  // ---- 이전으로 되돌리기 (2026-12-16): 저장·상태 바꿈을 한 단계씩 (이 화면을 연 동안, 최근 30개)
  const [undos, setUndos] = useState<Undo[]>([]);
  const push = (u: Undo) => setUndos((l) => [...l.slice(-29), u]);
  const undo = () => {
    const u = undos.at(-1);
    if (!u || pending) return;
    start(async () => {
      let err = "";
      if (!u.before) err = (await setShowcaseStatus(u.id, "치움")).error ?? "";
      else {
        const fd = new FormData();
        fd.set("id", String(u.id));
        for (const k of DRAFT_KEYS) fd.set(`f_${k}`, u.before[k]);
        err = (await saveShowcase(fd)).error ?? "";
        if (!err && u.photo) err = (await undoShowcasePhoto(u.id)).error ?? "";
      }
      if (err) { setMsg(`되돌리지 못했어요: ${err}`); return; }
      setUndos((l) => l.slice(0, -1));
      setMsg(`↶ 되돌렸어요: ${u.label}`);
      if (dr.id === u.id) { if (u.before) { setDr(u.before); setEnAuto(false); } else { setDr(blank()); setEnAuto(true); } setPhoto(null); }
      router.refresh();
    });
  };
  const undoRef = useRef(undo); undoRef.current = undo;
  useEffect(() => { // Ctrl+Z: 글자 칸 밖에서만 (글자 칸 안에서는 브라우저의 글자 되돌리기)
    const h = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z" || e.shiftKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.closest("input, textarea, select, [contenteditable]"))) return;
      e.preventDefault(); undoRef.current();
    };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, []);

  const save = (next: boolean) => start(async () => {
    if (!dr.name.trim()) { setMsg("명칭을 써 주세요"); return; }
    if (/[가-힣]/.test(dr.nameEn)) { setMsg(`영문 명칭에 한글(${(dr.nameEn.match(/[가-힣]+/g) ?? []).join(", ")})이 남아 있어요. 영어로 고쳐 주세요.`); document.getElementById("sne")?.focus(); return; }
    const fd = new FormData();
    fd.set("id", String(dr.id));
    for (const k of ["no", "name", "nameEn", "func", "spec", "cat", "status"] as const) fd.set(`f_${k}`, dr[k]);
    if (photo) fd.set("photo", new File([photo.blob], `${dr.no || "photo"}.jpg`, { type: "image/jpeg" }));
    const old = dr.id ? items.find((i) => i.id === dr.id) : undefined;
    const r = await saveShowcase(fd);
    if (r.error) { setMsg(r.error); return; }
    if (r.id) push({ label: `${dr.no} ${dr.name} ${dr.id ? "고친 것" : "새로 등록한 것"}${photo && old?.photo ? " (사진 포함)" : ""}`, id: r.id, before: old ? snap(old) : null, photo: !!(photo && old?.photo) });
    setMsg(`${dr.no} ${dr.name} · ${r.ok}`);
    router.refresh();
    if (next) { setDr(blank(dr)); setEnAuto(true); setPhoto(null); }
    else { setDr((d) => ({ ...d, id: r.id ?? d.id })); setPhoto(null); }
  });
  const flip = (it: ShowItem) => start(async () => {
    const to = it.status === "확정" ? "확인 필요" : "확정";
    const r = await setShowcaseStatus(it.id, to);
    if (r.error) { setMsg(r.error); return; }
    push({ label: `${it.no} ${it.name} '${to}'(으)로 바꾼 것`, id: it.id, before: snap(it), photo: false });
    router.refresh();
  });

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

  // ---- 글자 크기 맞추기 (2026-12-16): 명칭·영문·기능 각각 모든 명판이 같은 크기.
  //      ① 명칭·영문은 늘 한 줄 — 한 장이라도 옆으로 넘치면 모든 명판의 명칭·영문을 함께 줄임
  //      ② 그다음 아래로 넘치면 기능 설명을 함께 줄임(55%까지), 그래도 넘치면 명칭·영문도 조금 더
  const root = useRef<HTMLDivElement>(null);
  const fit = useCallback(() => {
    const r = root.current;
    if (!r) return;
    const plates = [...r.querySelectorAll<HTMLElement>(".gs-plate")].filter((p) => p.offsetParent); // 화면에 보이는 것만
    // 명칭·영문: 모든 명판 함께 줄이되 85%까지만(너무 작아지지 않게), 그래도 넘치는 긴 명칭만 그 명판에서 따로 줄임
    for (const e of r.querySelectorAll<HTMLElement>(".gs-plate .nm, .gs-plate .ne")) e.style.fontSize = "";
    const wideOf = (sel: string) => plates.some((p) => [...p.querySelectorAll<HTMLElement>(sel)].some((e) => e.scrollWidth > e.clientWidth + 1));
    const tall = () => plates.some((p) => {
      const tx = p.querySelector<HTMLElement>(".tx"), inn = p.querySelector<HTMLElement>(".tx > .in");
      if (!tx || !inn) return false;
      const pad = parseFloat(getComputedStyle(tx).paddingTop) || 0;
      return inn.offsetHeight + pad > tx.clientHeight + 0.5 || [...p.querySelectorAll<HTMLElement>(".fn")].some((e) => e.scrollWidth > e.clientWidth + 1);
    });
    let kn = 1, ke = 1, kf = 1, n = 0;
    const set = () => { r.style.setProperty("--k-nm", kn.toFixed(3)); r.style.setProperty("--k-ne", ke.toFixed(3)); r.style.setProperty("--k-fn", kf.toFixed(3)); };
    set();
    while (kn > 0.85 && wideOf(".nm") && n++ < 30) { kn *= 0.97; set(); }
    n = 0;
    while (ke > 0.85 && wideOf(".ne") && n++ < 30) { ke *= 0.97; set(); }
    for (const p of plates) for (const e of p.querySelectorAll<HTMLElement>(".nm, .ne")) {
      let fs = parseFloat(getComputedStyle(e).fontSize), m = 0;
      while (e.scrollWidth > e.clientWidth + 1 && m++ < 40) { fs *= 0.96; e.style.fontSize = `${fs}px`; }
    }
    // 인쇄용(지금은 숨겨진) 명판에도 같은 명판의 따로 줄인 크기를 그대로
    const own = new Map<string, string[]>();
    for (const p of plates) own.set(p.dataset.k ?? "", [...p.querySelectorAll<HTMLElement>(".nm, .ne")].map((e) => e.style.fontSize));
    for (const p of r.querySelectorAll<HTMLElement>(".gs-print .gs-plate")) {
      const v = own.get(p.dataset.k ?? "");
      if (v) [...p.querySelectorAll<HTMLElement>(".nm, .ne")].forEach((e, j) => { e.style.fontSize = v[j] ?? ""; });
    }
    n = 0;
    while (tall() && kf > 0.55 && n++ < 60) { kf *= 0.95; set(); }
  }, []);
  useLayoutEffect(() => { fit(); });
  useEffect(() => { document.fonts?.ready.then(fit); }, [fit]);

  const pageStyle = useRef<HTMLStyleElement | null>(null);
  const print = () => {
    if (!pageStyle.current) { pageStyle.current = document.createElement("style"); document.head.appendChild(pageStyle.current); }
    // A4 세로 210×297: 2열(100+4+100=204) × 5줄(50×5+4×4=266), 가운데 → 좌우 3mm, 위아래 15mm(1mm 여유)
    pageStyle.current.textContent = "@page{size:A4 portrait;margin:15mm 3mm}";
    fit();
    window.print();
  };
  const pages = Math.ceil(chosen.length / PER);
  const flen = dr.func.length;

  return (
    <div className="gg gs" data-print-own="" ref={root}>
      <div className="gg-top noprint">
        <div><small>총무관리 › 자산관리</small><h1>접견실 전시품 명판</h1></div>
        <span className="gs-size">10 × 5cm · A4에 10장 · 자를 틈 4mm</span>
        <span className="gg-saved">{todo ? `명칭 확인 필요 ${todo}개` : "모두 확정"}</span>
        <button type="button" className="gg-btn g gs-undo" onClick={undo} disabled={!undos.length || pending}
          title={undos.length ? `되돌리기: ${undos.at(-1)!.label} (Ctrl+Z)` : "되돌릴 것이 없어요"}>↶ 이전으로{undos.length ? ` (${undos.length})` : ""}</button>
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
          <label htmlFor="snm">명칭 (한글)</label><input id="snm" value={dr.name} onChange={(e) => setName(e.target.value)} />
          <label htmlFor="sne">영문 명칭 {dr.name.trim() && enAuto && <span className="gs-en ok">{sug.from === "same" ? "자동 · 같은 명칭의 영문" : "자동 · 용어표"}</span>}</label>
          <input id="sne" value={dr.nameEn} onChange={(e) => setEn(e.target.value)} placeholder="명칭을 쓰면 자동으로 채워져요" />
          {!enAuto && sug.en && sug.en !== dr.nameEn.trim() && (
            <p className="gs-en-hint">추천: <b>{sug.en}</b> <button type="button" className="lnk" onClick={applySug}>이걸로 바꾸기</button> <small>(직접 고친 영문은 그대로 둬요)</small></p>)}
          {/[가-힣]/.test(dr.nameEn) && <p className="gs-en-hint warn">⚠ 용어표에 없는 말: <b>{(dr.nameEn.match(/[가-힣]+/g) ?? []).join(", ")}</b> — 영어로 직접 고쳐 주세요</p>}
          <label htmlFor="sfn">기능 설명 <span className={`cnt${flen > 60 ? " over" : ""}`}>{flen}자 · 50자 안쪽이 보기 좋아요</span></label>
          <textarea id="sfn" value={dr.func} onChange={(e) => setD("func", e.target.value)} rows={3} />
          <label>분류</label>
          <div className="gs-pills">{cats.map((c) => <button key={c} type="button" className={dr.cat === c ? "on" : ""} onClick={() => setD("cat", dr.cat === c ? "" : c)}>{c}</button>)}</div>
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
            <div><b>실제 크기 미리보기</b> <small>쓰는 대로 바로 바뀌어요 · 10×5cm · 사진은 명판에 안 나와요</small></div>
            <div className="gs-one"><Plate it={{ ...dr, photo: shownPhoto }} lang={lang} showFunc={showFunc} withPh={plPh} /></div>
          </div>
        </div>

        {/* 오른쪽: 명판 갤러리 */}
        <div className="gg-prev gs-gal">
          <div className="gg-bar">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 번호·명칭" aria-label="찾기" className="gs-q" />
            <div className="gs-pills">{(["", "확인 필요", "확정"] as const).map((s) => <button key={s || "all"} type="button" className={st === s ? "on" : ""} onClick={() => setSt(s)}>{s || "전체"} {items.filter((i) => !s || i.status === s).length}</button>)}</div>
            <div className="gs-pills"><button type="button" className={!cat ? "on" : ""} onClick={() => setCat("")}>모든 분류</button>{cats.map((c) => <button key={c} type="button" className={cat === c ? "on" : ""} onClick={() => setCat(c)}>{c} {items.filter((i) => i.cat === c).length}</button>)}</div>
          </div>
          <div className="gg-bar">
            <label>글자 <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}><option value="both">한글 + 영문</option><option value="ko">한글만</option><option value="en">영문만</option></select></label>
            <label>기능 설명 <select value={showFunc ? "y" : "n"} onChange={(e) => setShowFunc(e.target.value === "y")}><option value="y">넣기</option><option value="n">빼기</option></select></label>
            <label>명판에 사진 <select value={plPh ? "y" : "n"} onChange={(e) => setPlPh(e.target.value === "y")}><option value="n">빼기</option><option value="y">넣기 (인쇄에도)</option></select></label>
            <label className="gs-tg"><input type="checkbox" checked={showPh} onChange={(e) => setShowPh(e.target.checked)} /> 사진 함께 보기 <small>(확인용 · 인쇄 안 됨)</small></label>
            <span style={{ marginLeft: "auto" }}>카드 크기</span><input type="range" min={40} max={100} value={zoom} onChange={(e) => setZoom(+e.target.value)} aria-label="카드 크기" style={{ width: 110 }} />
          </div>
          <div className="gs-grid" style={{ ["--z" as string]: zoom / 100 }}>
            {list.map((i) => (
              <div key={i.id} className={`gs-card${off.has(i.id) ? "" : " sel"}${dr.id === i.id ? " cur" : ""}`}>
                <div className="hd">
                  <label><input type="checkbox" checked={!off.has(i.id)} onChange={() => toggle(i.id)} /> 인쇄</label>
                  <button type="button" className={`st ${i.status === "확정" ? "ok" : "chk"}`} onClick={() => flip(i)} title="눌러서 확인 필요 ↔ 확정">{i.status || "확인 필요"}</button>
                </div>
                {showPh && <button type="button" className="phv" onClick={() => open(i)} aria-label={`${i.no} 사진`}>{i.photo ? <img src={i.photo} alt="" loading="lazy" /> : <span>사진 없음</span>}</button>}
                <button type="button" className="pv" onClick={() => open(i)} aria-label={`${i.no} ${i.name} 고치기`}><div className="sc"><Plate it={i} lang={lang} showFunc={showFunc} withPh={plPh} /></div></button>
                <div className="ft"><span className="who">{!showPh && i.photo ? <img src={i.photo} alt="" /> : null}{i.no} · {i.cat || "분류 없음"}</span><button type="button" className="lnk" onClick={() => open(i)}>고치기 ›</button></div>
              </div>
            ))}
            <button type="button" className="gs-card add" onClick={fresh}>＋ 새 전시품</button>
          </div>
          {!list.length && <p className="hint">맞는 전시품이 없어요.</p>}
          <div className="gs-dock">
            <b>{chosen.length}장 고름</b>
            <span className="pg">{Array.from({ length: Math.min(Math.max(pages, 1), 12) }, (_, k) => <i key={k} className={k < pages ? "f" : ""} />)}</span>
            <span className="t">{chosen.length ? `A4 ${pages}장 (한 장에 10개, 4mm 틈)` : "인쇄할 명판을 체크하세요"}</span>
            <span style={{ marginLeft: "auto" }} />
            <button type="button" className="gg-btn g s" onClick={() => setOff(new Set())}>모두 고르기</button>
            <button type="button" className="gg-btn g s" onClick={() => setOff(new Set(list.map((i) => i.id)))}>모두 빼기</button>
            <button type="button" className="gg-btn" onClick={print} disabled={!chosen.length}>🖨 인쇄 · PDF 저장 ({chosen.length}장)</button>
          </div>
        </div>
      </div>

      {/* 인쇄 전용: 실제 크기, 명판마다 4mm 틈 */}
      <div className="gs-print">{Array.from({ length: pages }, (_, k) => (
        <div key={k} className="gs-page">{chosen.slice(k * PER, k * PER + PER).map((i) => <div key={i.id} className="pw"><Plate it={i} lang={lang} showFunc={showFunc} withPh={plPh} /></div>)}</div>
      ))}</div>
    </div>
  );
}
