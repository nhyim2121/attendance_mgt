"use client";
/** 경영책임자 이행 보고 (2026-12-24 시안 H 적용): 중대재해처벌법 시행령 제4조 9개 의무의 반기 이행 점검을 A4 한 장으로.
 *  화면에서 고치고 [저장] → [인쇄 / PDF 저장]하면 고친 내용 그대로 나온다 (입력칸은 인쇄 때 글자만 보인다). */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import PrintButton from "@/components/PrintButton";
import { DUTIES9, halfLabel, type RepState, type Report } from "@/lib/안전보건/core";
import { saveReportAction } from "../actions";

const STATES: RepState[] = ["이행", "진행 중", "미이행", "해당 없음"];
const TONE: Record<RepState, string> = { 이행: "g", "진행 중": "o", 미이행: "r", "해당 없음": "n" };

/** 글 길이만큼 늘어나는 입력칸 (인쇄 때도 다 보이게) */
function Grow({ value, onChange, label, rows = 1 }: { value: string; onChange: (s: string) => void; label: string; rows?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const t = ref.current; if (t) { t.style.height = "auto"; t.style.height = `${t.scrollHeight}px`; } }, [value]);
  return <textarea ref={ref} rows={rows} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />;
}

export default function ReportView({ half, halves, rep: rep0, example, fixes, facts, people, today }: {
  half: string; halves: string[]; rep: Report; example: boolean; fixes: [string, number][]; facts: string[]; people: number; today: string;
}) {
  const router = useRouter();
  const [rep, setRep] = useState(rep0);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (r: Report) => { setRep(r); setDirty(true); };
  const item = (i: number, v: Partial<Report["items"][number]>) => set({ ...rep, items: rep.items.map((x, j) => (j === i ? { ...x, ...v } : x)) });
  const save = () => start(async () => { const r = await saveReportAction(half, rep); setMsg(r); if (!r.error) { setDirty(false); router.refresh(); } });

  const target = rep.items.filter((x) => x.state !== "해당 없음").length;
  const okN = rep.items.filter((x) => x.state === "이행").length;
  const pct = target ? Math.round((okN / target) * 100) : 0;
  const max = Math.max(1, ...fixes.map(([, n]) => n));

  return (
    <div className="eh">
      <div className="eh-hd noprint">
        <div><small><Link href="/ehs/duties">업무 구분</Link> › 보고</small><h1>경영책임자 이행 보고</h1></div>
        <span className="sp" />
        <span className="eh-seg" role="group" aria-label="반기">
          {halves.map((h) => <button key={h} type="button" className={h === half ? "on" : ""} onClick={() => router.push(`/ehs/report?h=${h}`)}>{halfLabel(h)}</button>)}
        </span>
        <button type="button" className="eh-btn" disabled={pending || !dirty} onClick={save}>{pending ? "저장 중" : dirty ? "저장" : "저장됨"}</button>
        <PrintButton orient="port" />
      </div>
      {msg && <div className={`eh-msg noprint ${msg.error ? "err" : "ok"}`} role="status">{msg.error ?? msg.ok}</div>}
      {example && <p className="eh-msg noprint">아직 저장한 보고가 없어 <b>예시 내용</b>을 채워 두었습니다. 우리 회사 내용으로 고친 뒤 저장하세요.</p>}
      {dirty && <p className="eh-msg noprint">고친 내용이 있습니다. 인쇄 전에 저장해 두세요 (저장하지 않아도 지금 화면 그대로 인쇄됩니다).</p>}

      <div className="eh-rep">
        <article className="eh-paper doc-page">
          <div className="ph">
            <div><h2>{halfLabel(half)} 안전보건 이행 점검</h2><small>중대재해 처벌 등에 관한 법률 시행령 제4조 · 점검일 {today.replaceAll("-", ".")} · 상시근로자 {people}명 · 작성 <input className="inl" value={rep.writer} aria-label="작성" onChange={(e) => set({ ...rep, writer: e.target.value })} /></small></div>
            <div className="sign"><div><b>담당</b><i /></div><div><b>팀장</b><i /></div><div><b>대표</b><i /></div></div>
          </div>
          <div className="ring">
            <svg viewBox="0 0 120 120" role="img" aria-label={`이행률 ${pct}퍼센트`}>
              <circle cx="60" cy="60" r="50" fill="none" stroke="#eef1f6" strokeWidth="14" />
              <circle cx="60" cy="60" r="50" fill="none" stroke="#0c3994" strokeWidth="14" strokeDasharray={`${(pct / 100) * 314} 314`} transform="rotate(-90 60 60)" strokeLinecap="round" />
              <text x="60" y="58" textAnchor="middle" fontSize="26" fill="#17213a" style={{ fontFamily: "var(--font-head)" }}>{pct}%</text>
              <text x="60" y="78" textAnchor="middle" fontSize="11" fill="#5c677d">이행 {okN} / 대상 {target}</text>
            </svg>
            <div><b>요약</b><Grow label="요약" rows={3} value={rep.summary} onChange={(s) => set({ ...rep, summary: s })} /></div>
          </div>
          <table className="ptab">
            <thead><tr><th style={{ width: 34 }}>No</th><th style={{ width: "34%" }}>의무 (시행령 제4조)</th><th>우리 회사 이행 내용</th><th style={{ width: 92 }}>상태</th></tr></thead>
            <tbody>
              {DUTIES9.map((d, i) => (
                <tr key={i}>
                  <td className="c">{i + 1}</td><td>{d}</td>
                  <td><Grow label={`${i + 1}번 이행 내용`} value={rep.items[i]?.text ?? ""} onChange={(s) => item(i, { text: s })} /></td>
                  <td className="c">
                    <select className={`st ${TONE[rep.items[i]?.state ?? "미이행"]}`} value={rep.items[i]?.state ?? "미이행"} aria-label={`${i + 1}번 상태`} onChange={(e) => item(i, { state: e.target.value as RepState })}>
                      {STATES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="p2">
            <div><h5>위험성평가 개선 조치 완료 (월별, 연간 일정판)</h5>
              <div className="bars">{fixes.map(([m, n]) => <div key={m}><b>{n || ""}</b><i style={{ height: `${(n / max) * 80}%` }} />{+m.slice(5)}월</div>)}</div>
            </div>
            <div><h5>다음 반기까지 할 일</h5><Grow label="다음 반기까지 할 일" rows={3} value={rep.next} onChange={(s) => set({ ...rep, next: s })} /></div>
          </div>
          {rep.savedAt && <p className="foot">저장 {rep.savedAt.slice(0, 16)} · {rep.savedBy}</p>}
        </article>
        <aside className="eh-box noprint eh-facts">
          <h4>사이트 기록 (참고, 인쇄 안 됨)</h4>
          <p className="tip">이행 내용을 쓸 때 참고하세요. 연간 일정판과 할 일 체크에서 모았습니다.</p>
          <ul>{facts.map((f) => <li key={f}>{f}</li>)}</ul>
          <p className="tip"><Link href="/ehs">대시보드 일정판</Link> · <Link href="/ehs/duties">할 일</Link></p>
        </aside>
      </div>
    </div>
  );
}
