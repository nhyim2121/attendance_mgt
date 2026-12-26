"use client";
/** 초대장: 왼쪽 문구 고치기, 가운데 접이 카드(인쇄), 오른쪽 모바일 초대장 미리보기. 미리보기는 iframe이라 사이트 모양과 섞이지 않는다. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useRef, useState, useTransition } from "react";
import { cardHtml, fillMobile, INVITE_MAX, previewMobile, type InviteData, type InviteText } from "@/lib/총무/invite";
import { saveInvite } from "../actions";

const FIELDS: [keyof InviteText, string, number?][] = [["to", "받는 분"], ["title", "큰 문구"], ["sub", "작은 문구"], ["greet", "인사말", 9], ["addr", "장소 주소"], ["ask", "문의"]];

export default function InviteDesk({ url, data, tpl }: { url: string; data: InviteData; tpl: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [text, setText] = useState(data.text);
  const [msg, setMsg] = useState("");
  const card = useRef<HTMLIFrameElement>(null);
  const shown = useDeferredValue(text);
  const now = useMemo(() => ({ ...data, text: shown }), [data, shown]);
  const cardDoc = useMemo(() => cardHtml(now), [now]);
  const mobileDoc = useMemo(() => previewMobile(fillMobile(tpl, now)), [tpl, now]);
  const dirty = JSON.stringify(text) !== JSON.stringify(data.text);

  const save = () => start(async () => {
    const r = await saveInvite(text);
    setMsg(r.error ? `⚠ ${r.error}` : r.ok ?? "");
    router.refresh();
  });
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setMsg("초대장 링크를 복사했습니다"); }
    catch { prompt("이 주소를 복사하세요", url); }
  };

  return (
    <div className="ge gc">
      <div className="ge-top">
        <div><small>01 총무관리 › 일반행정 › 사내 행사</small><h1>🎉 2026 송년회 · 초대장</h1></div>
        <nav className="gp-tabs"><Link href="/ga/event">📊 참석 집계</Link><Link href="/ga/event/prep">✅ 준비 보드</Link><Link href="/ga/event/card" className="on">💌 초대장</Link></nav>
        <span className="sp" />
        {url && <a className="ge-btn g" href={url} target="_blank" rel="noreferrer">모바일 초대장 열기</a>}
        {url && <button className="ge-btn g" onClick={copy}>링크 복사</button>}
        <button className="ge-btn" onClick={() => card.current?.contentWindow?.print()}>🖨 접이 카드 인쇄·PDF</button>
      </div>
      {msg && <div className="ge-msg" role="status">{msg}</div>}
      <div className="gc-grid">
        <section className="gc-box">
          <h3>문구</h3>
          {FIELDS.map(([k, label, rows]) => (
            <label key={k}>{label}
              {rows ? <textarea rows={rows} maxLength={INVITE_MAX[k]} value={text[k]} onChange={(e) => setText({ ...text, [k]: e.target.value })} />
                : <input maxLength={INVITE_MAX[k]} value={text[k]} onChange={(e) => setText({ ...text, [k]: e.target.value })} />}
            </label>
          ))}
          <button className="ge-btn" disabled={busy || !dirty} onClick={save}>{busy ? "저장하는 중…" : "문구 저장"}</button>
          <p>일시·장소·식순은 <Link href="/ga/event/prep">준비 보드</Link>에서 고칩니다.</p>
        </section>
        <section>
          <h3>접이 카드</h3>
          <p>A4 가로, 양면, 짧은 쪽 넘김으로 인쇄해 반으로 접습니다.</p>
          <iframe ref={card} className="gc-card" title="접이 카드 미리보기" srcDoc={cardDoc} />
        </section>
        <section>
          <h3>모바일 초대장</h3>
          <p>미리보기입니다. 고친 내용은 구글에 다시 올려야 받은 분들 화면에도 바뀝니다.</p>
          <iframe className="gc-phone" title="모바일 초대장 미리보기" srcDoc={mobileDoc} />
        </section>
      </div>
    </div>
  );
}
