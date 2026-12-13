"use client";
/** 연락처 카드 화면: 카드를 화면에서 바로 채우고(자동 저장), 인쇄하면 96×68mm 카드 8장이 A4 한 장에 재단선과 함께 나온다. */
import { useCallback, useEffect, useRef, useState } from "react";
import { type ContactsData, emptyVendor, FREQ_N, type Freq, type Mine, type Vendor, VIA_C } from "@/lib/기타/contacts";
import { saveContactsAction } from "../checks/actions";

type Tab = "mine" | "freq" | "vendor";
type Person = { name: string; dept: string; ext: string; mail: string; rank: string };
const rid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const mdText = (d: string) => (d ? `${+d.slice(5, 7)}월 ${+d.slice(8)}일` : "___월 ___일");

/** 칸 하나: 화면이면 입력, 인쇄면 글자 */
function F({ v, on, ph, wide }: { v: string; on?: (s: string) => void; ph?: string; wide?: boolean }) {
  return on ? <input className={`cc-in${wide ? " w" : ""}`} value={v} placeholder={ph} onChange={(e) => on(e.target.value)} /> : <span className="cc-v">{v}</span>;
}

function MineCard({ m, set }: { m: Mine; set?: (k: keyof Mine, v: string) => void }) {
  const on = (k: keyof Mine) => (set ? (v: string) => set(k, v) : undefined);
  return (
    <div className="cc cc-mine">
      <div className="cc-title grid"><b>내 번호</b></div>
      <div className="cc-r2"><div><em>이름 <small>NAME</small></em><F v={m.name} on={on("name")} /></div><div><em>소속 팀 <small>TEAM</small></em><F v={m.team} on={on("team")} /></div></div>
      <div className="cc-r2"><div><em>내선 <small>EXT</small></em><F v={m.ext} on={on("ext")} /></div><div><em>팩스 <small>FAX</small></em><F v={m.fax} on={on("fax")} /></div></div>
      <div className="cc-r"><em>대표번호 <small>MAIN</small></em><F v={m.main} on={on("main")} wide /><i>☎</i></div>
      <div className="cc-r"><em>메일 <small>MAIL</small></em><F v={m.mail} on={on("mail")} wide /><i>✉</i></div>
      <div className="cc-foot">제 번호는요, 메일주소는요,,</div>
    </div>
  );
}

function FreqCard({ f, set, setBase }: { f: Freq; set?: (i: number, k: "name" | "dept" | "ext", v: string) => void; setBase?: (v: string) => void }) {
  return (
    <div className="cc cc-freq">
      <div className="cc-title check"><b>자주 쓰는 번호</b></div>
      {f.rows.map((r, i) => (
        <div key={i} className="cc-fr">
          <span className="cc-no">{i + 1}</span>
          <em>이름</em><F v={r.name} on={set ? (v) => set(i, "name", v) : undefined} />
          <em>부서·업무</em><F v={r.dept} on={set ? (v) => set(i, "dept", v) : undefined} />
          <em>내선번호</em><F v={r.ext} on={set ? (v) => set(i, "ext", v) : undefined} />
        </div>
      ))}
      <div className="cc-foot">내선번호가 몇 번이었더라 <span className="r">{setBase ? <input type="date" className="cc-in" value={f.base} onChange={(e) => setBase(e.target.value)} /> : mdText(f.base)} 기준</span></div>
    </div>
  );
}

function VendorCard({ v, set }: { v: Vendor; set?: (k: keyof Vendor, x: string | string[]) => void }) {
  const on = (k: keyof Vendor) => (set ? (x: string) => set(k, x) : undefined);
  return (
    <div className="cc cc-vendor">
      <div className="cc-title plain"><b>거래처</b></div>
      <div className="cc-r2"><div><em>업체명 <small>COMPANY</small></em><F v={v.company} on={on("company")} /></div>
        <div className="cc-via"><em>편한 연락</em>{VIA_C.map((c) => (
          <label key={c}>{set ? <input type="checkbox" checked={v.via.includes(c)} onChange={() => set("via", v.via.includes(c) ? v.via.filter((x) => x !== c) : [...v.via, c])} /> : <span className="bx">{v.via.includes(c) ? "■" : "□"}</span>}{c}</label>
        ))}</div></div>
      <div className="cc-r2"><div><em>담당 <small>NAME</small></em><F v={v.name} on={on("name")} /></div><div><em>직급·업무 <small>ROLE</small></em><F v={v.role} on={on("role")} /></div></div>
      <div className="cc-r2"><div><em>대표번호 <small>TEL</small></em><F v={v.tel} on={on("tel")} /></div><div><em>휴대폰 📱</em><F v={v.mobile} on={on("mobile")} /></div></div>
      <div className="cc-r"><em>홈페이지 · 메일 <small>MAIL</small></em><F v={v.mail} on={on("mail")} wide /></div>
      <div className="cc-r"><em>✎ 통화 팁·메모</em><F v={v.tip} on={on("tip")} wide /></div>
      <div className="cc-foot">이번엔 진짜 안 까먹어야지… <span className="r">등록 {v.reg ? `${+v.reg.slice(5, 7)} / ${+v.reg.slice(8)}` : "___ / ___"}</span></div>
    </div>
  );
}

/** 인쇄: 카드 8장씩 A4 한 장 (2열 × 4줄, 재단선) */
function PrintSheets({ cards }: { cards: React.ReactNode[] }) {
  const pages: React.ReactNode[][] = [];
  for (let i = 0; i < Math.max(1, cards.length); i += 8) pages.push(cards.slice(i, i + 8));
  return <div className="print-only">{pages.map((p, i) => <div key={i} className="cc-page">{p.map((c, j) => <div key={j} className="cc-cell">{c}</div>)}</div>)}</div>;
}

export default function ContactsClient({ init, people, today, tab0 }: { init: ContactsData & { mine: Mine }; people: Person[]; today: string; tab0: Tab }) {
  const [d, setD] = useState(init);
  const [tab, setTab] = useState<Tab>(tab0);
  const [msg, setMsg] = useState("");
  const [sel, setSel] = useState<string[]>(() => init.vendors.map((v) => v.id));
  const [q, setQ] = useState("");
  const dirty = useRef(false);
  const latest = useRef(d);
  latest.current = d;
  const flush = useCallback(async () => {
    if (!dirty.current) return;
    dirty.current = false;
    setMsg("저장 중…");
    const r = await saveContactsAction(latest.current);
    setMsg(r.error ?? `저장됨 ${new Date().toTimeString().slice(0, 5)}`);
  }, []);
  useEffect(() => { const t = setTimeout(() => { void flush(); }, 700); return () => clearTimeout(t); }, [d, flush]);
  const up = (fn: (x: typeof d) => void) => { setD((c) => { const x = structuredClone(c); fn(x); return x; }); dirty.current = true; };
  const pick = (t: Tab) => { setTab(t); history.replaceState(null, "", `/misc/contacts?tab=${t}`); };

  const fillFreq = (i: number, name: string) => {
    const p = people.find((x) => x.name === name);
    up((x) => { x.freq.rows[i] = { name, dept: p ? [p.dept, p.rank].filter(Boolean).join(" · ") : x.freq.rows[i].dept, ext: p?.ext || x.freq.rows[i].ext }; if (!x.freq.base) x.freq.base = today; });
  };
  const vendors = d.vendors.filter((v) => !q || `${v.company} ${v.name} ${v.tip}`.includes(q));
  const printCards = tab === "mine" ? Array.from({ length: 8 }, (_, i) => <MineCard key={i} m={d.mine} />)
    : tab === "freq" ? Array.from({ length: 8 }, (_, i) => <FreqCard key={i} f={d.freq} />)
    : (() => { const vs = d.vendors.filter((v) => sel.includes(v.id)); const n = Math.max(8, Math.ceil(vs.length / 8) * 8);
      return Array.from({ length: n }, (_, i) => <VendorCard key={i} v={vs[i] ?? emptyVendor("", "")} />); })();

  return (
    <div className="cc-wrap">
      <div className="noprint">
        <div className="ck-bar">
          <nav className="tabs" aria-label="연락처 카드">
            <button type="button" className={tab === "mine" ? "on" : ""} onClick={() => pick("mine")}>① 내 번호</button>
            <button type="button" className={tab === "freq" ? "on" : ""} onClick={() => pick("freq")}>② 자주 쓰는 번호</button>
            <button type="button" className={tab === "vendor" ? "on" : ""} onClick={() => pick("vendor")}>③ 거래처 <span className="ck-n">{d.vendors.length}</span></button>
          </nav>
          <span className="sp" />
          <small className="ck-msg">{msg}</small>
          <button type="button" className="fd-btn" onClick={() => window.print()}>🖨️ 카드 8장 인쇄</button>
        </div>

        {tab === "mine" && (
          <div className="cc-edit">
            <MineCard m={d.mine} set={(k, v) => up((x) => { x.mine[k] = v; })} />
            <aside className="cc-help"><b>내 번호 카드</b><p>이름·소속·내선·메일을 한 장에. 새로 온 동료나 거래처에 건네기 좋아요.</p><p>처음에는 직원 명부(내선·메일)와 회사 정보(대표번호·팩스)로 채워 두었어요. 고치면 바로 저장됩니다.</p><p>인쇄하면 같은 카드 8장이 나옵니다.</p></aside>
          </div>
        )}
        {tab === "freq" && (
          <div className="cc-edit">
            <FreqCard f={d.freq} set={(i, k, v) => up((x) => { x.freq.rows[i][k] = v; })} setBase={(v) => up((x) => { x.freq.base = v; })} />
            <aside className="cc-help"><b>자주 쓰는 번호 카드</b><p>자주 연락하는 {FREQ_N}명의 내선번호. 직원을 고르면 부서·내선이 직원 명부에서 들어와요. 기준 날짜를 적어 두고 바뀌면 새로 씁니다.</p>
              <div className="cc-pick">{d.freq.rows.map((r, i) => (
                <label key={i}>{i + 1}<select value={people.some((p) => p.name === r.name) ? r.name : ""} onChange={(e) => fillFreq(i, e.target.value)}>
                  <option value="">직원 고르기</option>{people.map((p) => <option key={p.name} value={p.name}>{p.name} · {p.dept}{p.ext ? ` (${p.ext})` : ""}</option>)}
                </select></label>
              ))}</div>
            </aside>
          </div>
        )}
        {tab === "vendor" && (
          <>
            <div className="ck-bar sm">
              <button type="button" className="fd-btn pri" onClick={() => { const id = rid(); up((x) => { x.vendors.unshift(emptyVendor(id, today)); }); setSel((s) => [id, ...s]); }}>＋ 거래처 카드</button>
              <input className="cc-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="업체·담당·메모 찾기" />
              <span className="sp" />
              <small>인쇄할 카드 {sel.filter((id) => d.vendors.some((v) => v.id === id)).length}장 · 8장씩 A4 한 장</small>
              <button type="button" className="fd-btn sm" onClick={() => setSel(d.vendors.map((v) => v.id))}>모두</button>
              <button type="button" className="fd-btn sm" onClick={() => setSel([])}>빈 카드만</button>
            </div>
            <div className="cc-list">
              {vendors.map((v) => (
                <div key={v.id} className="cc-item">
                  <VendorCard v={v} set={(k, x) => up((y) => { const t = y.vendors.find((z) => z.id === v.id); if (t) (t as unknown as Record<string, unknown>)[k] = x; })} />
                  <div className="cc-ops">
                    <label><input type="checkbox" checked={sel.includes(v.id)} onChange={() => setSel((s) => (s.includes(v.id) ? s.filter((x) => x !== v.id) : [...s, v.id]))} /> 인쇄</label>
                    <button type="button" className="fd-btn sm danger" onClick={() => { if (confirm(`${v.company || "이 거래처"} 카드를 지울까요?`)) up((x) => { x.vendors = x.vendors.filter((z) => z.id !== v.id); }); }}>지우기</button>
                  </div>
                </div>
              ))}
              {!d.vendors.length && <p className="ck-empty">‘＋ 거래처 카드’로 업체 한 곳당 한 장씩 만들어요. 담당자·편한 연락 방법·통화 팁까지.</p>}
            </div>
          </>
        )}
      </div>
      <PrintSheets cards={printCards} />
    </div>
  );
}
