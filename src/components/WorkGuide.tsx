"use client";
/** 업무 안내 패널 (2026-12-18 시안 A): 메뉴 화면 왼쪽에 붙어 그 화면의 표준 업무 순서를 보여 준다.
 *  단계를 누르면 끝(✓) 표시 + 화면에서 그 일을 하는 버튼·탭을 노랗게 짚어 준다. 끝 표시는 이 PC에서 그날만.
 *  ‹ 로 얇게 접는다(이 PC에 기억). 관리자는 ✎로 순서를 고친다 (settings 'work_guides'). */
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { resetGuide, saveGuide } from "@/app/(app)/guideActions";
import { DEFAULT_GUIDES, guideKey, type Guide, type Guides } from "@/lib/guide";

const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* 저장 안 돼도 화면은 그대로 */ } };

/** 화면에서 그 글자가 있는 버튼·탭·제목을 찾아 반짝인다 (패널 안은 빼고) */
function flash(find?: string): boolean {
  if (!find) return false;
  const els = [...document.querySelectorAll<HTMLElement>(".main button, .main a, .main summary, .main h1, .main h2, .main h3, .main label, .main [role=tab], .main th")]
    .filter((e) => !e.closest(".wg") && e.offsetParent && (e.textContent || "").replace(/\s+/g, " ").includes(find));
  const el = els.sort((a, b) => (a.textContent || "").length - (b.textContent || "").length)[0];
  if (!el) return false;
  el.classList.remove("wg-hl"); void el.offsetWidth; el.classList.add("wg-hl");
  el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  setTimeout(() => el.classList.remove("wg-hl"), 2600);
  return true;
}

const toText = (g: Guide) => g.steps.map((x) => [x.t, x.d, x.find].filter((v, i) => i < 2 || v).join(" | ")).join("\n");
function fromText(t: string) {
  return t.split("\n").map((l) => l.split("|").map((v) => v.trim())).filter((p) => p[0]).map(([t, d = "", find = ""]) => ({ t, d, find: find || undefined }));
}

export default function WorkGuide({ guides, admin }: { guides: Guides; admin: boolean }) {
  const path = usePathname();
  const key = guideKey(path, guides);
  const g = key ? guides[key] : null;
  const [fold, setFold] = useState(true); // 처음엔 접힌 채 (화면 폭을 안 뒤 정한다)
  const [done, setDone] = useState<number[]>([]);
  const [edit, setEdit] = useState<{ title: string; when: string; steps: string; tip: string } | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const doneKey = key ? `wg-done:${key}:${today()}` : "";

  // 넓은 화면(1800px~)만 본문 옆에 붙여 두고 접음 여부를 기억한다. 좁으면 늘 접힌 채 시작, 펼치면 본문 위에 뜬다 (work-guide.css)
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = matchMedia("(min-width: 1800px)");
    const on = () => { setWide(mq.matches); setFold(mq.matches ? read("wg-fold") === "1" : true); };
    on(); mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  useEffect(() => { if (!matchMedia("(min-width: 1800px)").matches) setFold(true); }, [path]); // 좁은 화면: 다른 화면으로 가면 다시 접기
  // 떠 있는 패널은 바깥을 누르면 닫는다
  useEffect(() => {
    if (wide || fold) return;
    const close = (e: MouseEvent) => { if (!(e.target as Element).closest?.(".wg")) setFold(true); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setFold(true); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [wide, fold]);
  useEffect(() => {
    setEdit(null); setMsg("");
    try { setDone(doneKey ? JSON.parse(read(doneKey) || "[]") : []); } catch { setDone([]); }
  }, [doneKey]);
  const pct = useMemo(() => (g ? Math.round((done.length / g.steps.length) * 100) : 0), [done, g]);

  if (!g || !key) return null;
  const toggleFold = () => { const f = !fold; setFold(f); if (wide) write("wg-fold", f ? "1" : null); };
  const toggle = (i: number) => {
    const n = done.includes(i) ? done.filter((x) => x !== i) : [...done, i];
    setDone(n); write(doneKey, n.length ? JSON.stringify(n) : null);
  };
  const run = (p: Promise<{ ok?: string; error?: string }>) => start(async () => {
    try { const r = await p; setMsg(r.error || r.ok || ""); if (r.ok) { setEdit(null); router.refresh(); } }
    catch (e) { setMsg(e instanceof Error ? e.message : "저장하지 못했습니다"); }
  });

  if (fold) return (
    <aside className="wg fold" aria-label="업무 안내">
      <button className="wg-tog" onClick={toggleFold} title="업무 안내 펴기">›</button>
      <button className="wg-vert" onClick={toggleFold}>📋 업무 안내 {done.length}/{g.steps.length}</button>
    </aside>
  );

  return (
    <aside className="wg" aria-label="업무 안내">
      <button className="wg-tog" onClick={toggleFold} title="접기">‹</button>
      {edit ? (
        <div className="wg-edit">
          <h2>✎ 업무 안내 고치기</h2>
          <label>제목<input value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></label>
          <label>언제<input value={edit.when} onChange={(e) => setEdit({ ...edit, when: e.target.value })} placeholder="예: 매일 · 오전 9시 30분까지" /></label>
          <label>단계 <small>한 줄에 한 단계 · <code>할 일 | 설명 | 화면에서 찾을 글자</code></small>
            <textarea rows={9} value={edit.steps} onChange={(e) => setEdit({ ...edit, steps: e.target.value })} /></label>
          <label>💡 도움말<textarea rows={3} value={edit.tip} onChange={(e) => setEdit({ ...edit, tip: e.target.value })} /></label>
          <div className="wg-btns">
            <button className="btn primary" disabled={busy} onClick={() => run(saveGuide(key, { title: edit.title, when: edit.when, steps: fromText(edit.steps), tip: edit.tip, exact: g.exact }))}>저장</button>
            <button className="btn" disabled={busy} onClick={() => setEdit(null)}>취소</button>
          </div>
          <div className="wg-btns sm">
            {DEFAULT_GUIDES[key] && <button disabled={busy} onClick={() => confirm("처음 예시로 되돌릴까요?") && run(resetGuide(key))}>처음 예시로</button>}
            <button disabled={busy} onClick={() => confirm("이 화면의 업무 안내를 지울까요?") && run(saveGuide(key, null))}>이 화면 안내 지우기</button>
          </div>
          {msg && <p className="wg-msg">{msg}</p>}
        </div>
      ) : (
        <>
          <h2>📋 {g.title} 표준 업무</h2>
          <div className="wg-when">{g.when}{g.when && " · "}오늘 {done.length}/{g.steps.length} 끝</div>
          <div className="wg-bar"><i style={{ width: `${pct}%` }} /></div>
          <ol>
            {g.steps.map((x, i) => (
              <li key={i} className={done.includes(i) ? "done" : ""}>
                <button className="wg-chk" onClick={() => toggle(i)} title={done.includes(i) ? "끝 표시 지우기" : "끝냈어요"}>{done.includes(i) ? "✓" : i + 1}</button>
                <div><b>{x.t}</b>{x.d && <span>{x.d}</span>}
                  {x.find && <button className="wg-go" onClick={() => setMsg(flash(x.find) ? "" : `이 화면에서 '${x.find}'을(를) 찾지 못했어요. 아래로 내려 보거나 탭을 바꿔 보세요.`)}>화면에서 보기 →</button>}</div>
              </li>
            ))}
          </ol>
          {g.tip && <div className="wg-tip"><b>💡 알아 두기</b>{g.tip}</div>}
          {admin && <button className="wg-pen" onClick={() => setEdit({ title: g.title, when: g.when, steps: toText(g), tip: g.tip || "" })}>✎ 순서 고치기</button>}
          {msg && <p className="wg-msg">{msg}</p>}
        </>
      )}
    </aside>
  );
}
