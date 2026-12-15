"use client";
/** 접견실 전시품 명판: 왼쪽 목록(고르기·거르기) → 오른쪽 명판 미리보기 → 인쇄.
 *  큰 명판 200×80mm(자리표와 같은 크기, A4에 3장) · 작은 명판 100×60mm(A4에 8장). 사진 + 번호·명칭·영문 명칭·기능.
 *  명칭·기능 고치기는 대장(접견실 전시품)에서, 사진도 대장 줄의 첨부로 바꾼다. */
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

export interface ShowItem { id: number; no: string; name: string; nameEn: string; func: string; spec: string; cat: string; place: string; status: string; photo: string; edit: string }
type Size = "big" | "small";
type Lang = "both" | "ko" | "en";

function Plate({ it, size, lang, showFunc }: { it: ShowItem; size: Size; lang: Lang; showFunc: boolean }) {
  return (
    <div className={`gs-plate ${size}`}>
      <div className="ph">{it.photo ? <img src={it.photo} alt="" /> : <span>사진 없음</span>}</div>
      <div className="tx">
        <div className="no">{it.no}{it.spec && <em>{it.spec}</em>}</div>
        {lang !== "en" && <div className="nm">{it.name}</div>}
        {lang !== "ko" && it.nameEn && <div className={lang === "en" ? "nm en" : "ne"}>{it.nameEn}</div>}
        {showFunc && it.func && <div className="fn">{it.func}</div>}
      </div>
      <img className="lg" src="/logo.png" alt="" />
    </div>
  );
}

export default function ShowcaseDesk({ items, ledger }: { items: ShowItem[]; ledger: string }) {
  const places = useMemo(() => [...new Set(items.map((i) => i.place).filter(Boolean))], [items]);
  const [place, setPlace] = useState(places[0] ?? "");
  const [q, setQ] = useState("");
  const [pick, setPick] = useState<Set<number>>(() => new Set(items.map((i) => i.id)));
  const [size, setSize] = useState<Size>("big");
  const [lang, setLang] = useState<Lang>("both");
  const [showFunc, setShowFunc] = useState(true);
  const [zoom, setZoom] = useState(50);

  const list = items.filter((i) => (!place || i.place === place) && (!q || `${i.no} ${i.name} ${i.nameEn} ${i.cat}`.toLowerCase().includes(q.toLowerCase())));
  const chosen = list.filter((i) => pick.has(i.id));
  const todo = items.filter((i) => i.status === "확인 필요").length;
  const per = size === "big" ? 3 : 8;
  const toggle = (id: number) => setPick((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const sheet = useRef<HTMLDivElement>(null);
  const fit = useCallback(() => {
    for (const el of sheet.current?.querySelectorAll<HTMLElement>(".nm, .ne") ?? []) {
      el.style.fontSize = "";
      let s = parseFloat(getComputedStyle(el).fontSize), n = 0;
      while (el.scrollWidth > el.clientWidth + 1 && n++ < 40) { s *= 0.94; el.style.fontSize = `${s}px`; }
    }
    for (const el of sheet.current?.querySelectorAll<HTMLElement>(".fn") ?? []) {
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
    pageStyle.current.textContent = size === "big" ? "@page{size:A4 portrait;margin:8mm 5mm}" : "@page{size:A4 portrait;margin:6mm 4mm}";
    fit();
    window.print();
  };

  return (
    <div className="gg gs">
      <div className="gg-top noprint">
        <div><small>총무관리 › 자산관리</small><h1>접견실 전시품 명판</h1></div>
        <div className="gg-seg">
          <button type="button" className={size === "big" ? "on" : ""} onClick={() => setSize("big")}>큰 명판 200×80mm</button>
          <button type="button" className={size === "small" ? "on" : ""} onClick={() => setSize("small")}>작은 명판 100×60mm</button>
        </div>
        <span className="gg-saved">{todo ? `명칭 확인 필요 ${todo}개` : ""}</span>
        <Link href={`${ledger}#form`} className="gg-btn g">＋ 전시품 등록</Link>
        <button type="button" className="gg-btn" onClick={print} disabled={!chosen.length}>인쇄 ({chosen.length}장)</button>
      </div>

      <div className="gg-lay">
        <div className="gg-form noprint">
          <div className="two">
            <div><label htmlFor="sp">전시 위치</label><select id="sp" value={place} onChange={(e) => setPlace(e.target.value)}><option value="">전체</option>{places.map((p) => <option key={p}>{p}</option>)}</select></div>
            <div><label htmlFor="sq">찾기</label><input id="sq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="번호·명칭" /></div>
          </div>
          <div className="two">
            <div><label htmlFor="sl">글자</label><select id="sl" value={lang} onChange={(e) => setLang(e.target.value as Lang)}><option value="both">한글 + 영문</option><option value="ko">한글만</option><option value="en">영문만</option></select></div>
            <div><label htmlFor="sf">기능 설명</label><select id="sf" value={showFunc ? "y" : "n"} onChange={(e) => setShowFunc(e.target.value === "y")}><option value="y">넣기</option><option value="n">빼기</option></select></div>
          </div>
          <h3>전시품 {list.length}개 <span><button type="button" className="lnk" onClick={() => setPick(new Set([...pick, ...list.map((i) => i.id)]))}>모두</button> · <button type="button" className="lnk" onClick={() => setPick(new Set([...pick].filter((id) => !list.some((i) => i.id === id))))}>모두 빼기</button></span></h3>
          <div className="gs-list">
            {list.map((i) => (
              <label key={i.id} className={`gs-it${pick.has(i.id) ? " on" : ""}`}>
                <input type="checkbox" checked={pick.has(i.id)} onChange={() => toggle(i.id)} />
                {i.photo ? <img src={i.photo} alt="" /> : <span className="np" />}
                <span className="t"><b>{i.no} {i.name}</b><small>{i.nameEn || i.cat}</small></span>
                {i.status === "확인 필요" && <span className="chk">확인 필요</span>}
                <Link href={i.edit} className="ed" onClick={(e) => e.stopPropagation()}>고치기</Link>
              </label>
            ))}
            {!list.length && <p className="hint">전시품이 없어요. [＋ 전시품 등록]에서 사진과 명칭을 넣어 주세요.</p>}
          </div>
          <p className="hint">명칭·기능·사진은 [고치기] → 대장에서 바꿔요 (사진은 그 줄의 첨부). 다 확인한 것은 상태를 &lsquo;확정&rsquo;으로.</p>
        </div>

        <div className="gg-prev">
          <div className="bar noprint"><b>{chosen.length}장 · A4 {Math.ceil(chosen.length / per)}장</b><span>실제 크기 · A4 한 장에 {per}장, 점선을 따라 자르세요 · 긴 글씨는 저절로 줄어요</span>
            <span style={{ marginLeft: "auto" }}>화면 배율</span><input type="range" min={30} max={100} value={zoom} onChange={(e) => setZoom(+e.target.value)} aria-label="화면 배율" style={{ width: 130 }} /></div>
          {chosen.length ? (
            <div className={`gs-sheet ${size}`} ref={sheet} style={{ ["--z" as string]: zoom / 100 }}>
              {chosen.map((i) => <div key={i.id} className="pw"><Plate it={i} size={size} lang={lang} showFunc={showFunc} /></div>)}
            </div>
          ) : <div className="gg-empty">왼쪽에서 인쇄할 전시품을 골라 주세요</div>}
        </div>
      </div>
    </div>
  );
}
