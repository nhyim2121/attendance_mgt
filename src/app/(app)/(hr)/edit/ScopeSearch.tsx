"use client";
/** 돋보기(직원 추가): 기본 범위 밖의 직원을 이름으로 찾아 체크박스로 넣고 뺀다. 넣은 사람은 설정에 저장된다 (2026-12-02 체크박스).
 *  view = edit: 직원별 근태와 잔업·수당 계산이 같이 쓴다, cal: 근태 캘린더 */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveEditScope } from "./actions";

export default function ScopeSearch({ view, added, candidates, deptOf = {} }: { view: "cal" | "edit"; added: string[]; candidates: string[]; deptOf?: Record<string, string> }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [on, setOn] = useState(added);
  const [last, setLast] = useState(added.join(","));
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  if (last !== added.join(",")) { setLast(added.join(",")); setOn(added); }
  const save = (next: string[]) => { setOn(next); start(async () => {
    const r = await saveEditScope(view, next);
    if (r.error) { setMsg(r.error); setOn(added); return; }
    setMsg(""); router.refresh();
  }); };
  const t = q.trim();
  const list = [...new Set([...added, ...candidates])].filter((n) => !t || n.includes(t) || (deptOf[n] ?? "").includes(t));
  const depts = [...new Set(list.map((n) => deptOf[n] || "부서 없음"))];
  return (
    <span className="sc-wrap" style={{ opacity: pending ? 0.6 : 1 }}>
      <details className="pop left sc-pop">
        <summary className="btn" aria-label="직원 찾아서 넣기" title="기본 범위 밖 직원 찾아서 넣기">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" style={{ verticalAlign: -2 }}>
            <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
          </svg> 직원 추가{on.length ? ` (${on.length})` : ""}
        </summary>
        <div className="pop-body sc-body">
          <input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름·부서 찾기" aria-label="이름·부서 찾기" autoComplete="off" />
          <div className="sc-list">
            {depts.map((d) => (
              <div key={d} className="sc-dept"><b>{d}</b>
                <div>{list.filter((n) => (deptOf[n] || "부서 없음") === d).map((n) => (
                  <label key={n} className={on.includes(n) ? "on" : ""}><input type="checkbox" checked={on.includes(n)} disabled={pending}
                    onChange={() => save(on.includes(n) ? on.filter((x) => x !== n) : [...on, n])} />{n}</label>
                ))}</div>
              </div>
            ))}
            {!list.length && <p className="caption">{t ? `‘${t}’ 직원이 없습니다 (이미 보이거나 그 달 기록 없음).` : "더 넣을 직원이 없습니다."}</p>}
          </div>
          <p className="caption sc-n">체크하면 바로 목록에 들어가고, 풀면 빠집니다.{view === "edit" ? " 직원별 근태와 잔업·수당 계산에 같이 적용됩니다." : ""}</p>
          {msg && <p className="caption" style={{ color: "#be123c" }}>{msg}</p>}
        </div>
      </details>
    </span>
  );
}
