"use client";
/** 경조사 (시안 B). 왼쪽 = 접수·고치기 폼(무슨 일을 고르면 기준표대로 채움) + 할 일 + 공지 문구, 오른쪽 = 기록 표 · 기준표 · 해동진 조사용품 · 근태 경조휴가. */
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Fam, FamilyData } from "@/lib/총무/welfare";
import { FAMILY_KINDS, FLOWERS, isSad, needSteps, noticeText, STEPS, SUPPLY, SUPPLY_DOCS, SUPPLY_FOLDER, type StdRow } from "@/lib/총무/welfareStd";
import { deleteFamily, saveFamily, saveStd, toggleStep, type FamIn } from "../actions";

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const man = (n: number) => (n ? `${(n / 10000).toLocaleString("ko-KR")}만원` : "-");
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
const STEP_NAME = Object.fromEntries(STEPS);

function blank(std: StdRow[], today: string, name = "", dept = "", day = ""): FamIn {
  const s = std.find((x) => x.kind === "부모 사망")!;
  return { id: 0, emp: name, dept, kind: s.kind, target: "", day: day || today, place: "", when: "", money: s.money, flower: s.flower, leave: s.leave, supply: s.supply ? "신청함" : "해당 없음", steps: [], note: "" };
}
const fromFam = (f: Fam): FamIn => ({ id: f.id, emp: f.emp, dept: f.dept, kind: f.kind, target: f.target, day: f.day, place: f.place, when: f.when, money: f.money, flower: f.flower, leave: f.leave, supply: f.supply, steps: f.steps, note: f.note });

export default function FamilyDesk({ d, pick, preset }: { d: FamilyData; pick: number; preset: { name: string; day: string; open: boolean } }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState("");
  const deptOf = (n: string) => d.emps.find((e) => e.name === n)?.dept ?? "";
  const picked = d.fams.find((f) => f.id === pick);
  const [f, setF] = useState<FamIn>(() => (picked ? fromFam(picked) : blank(d.std, d.today, preset.name, deptOf(preset.name), preset.day)));
  useEffect(() => { if (picked) setF(fromFam(picked)); }, [pick]); // eslint-disable-line react-hooks/exhaustive-deps
  const [std, setStd] = useState<StdRow[]>(d.std);
  const [stdEdit, setStdEdit] = useState(false);
  const years = useMemo(() => [...new Set([d.today.slice(0, 4), ...d.fams.map((x) => x.day.slice(0, 4))])].sort().reverse(), [d]);
  const [year, setYear] = useState(d.today.slice(0, 4));
  const list = d.fams.filter((x) => x.day.startsWith(year));
  const need = needSteps(f);
  const notice = noticeText(f);

  function set<K extends keyof FamIn>(k: K, v: FamIn[K]) { setF((o) => ({ ...o, [k]: v })); }
  function kind(k: string) {
    const s = d.std.find((x) => x.kind === k);
    setF((o) => ({ ...o, kind: k, ...(s ? { money: s.money, flower: s.flower, leave: s.leave, supply: s.supply ? (o.supply === "받음" ? "받음" : "신청함") : "해당 없음" } : {}) }));
  }
  function emp(n: string) { setF((o) => ({ ...o, emp: n, dept: deptOf(n) || o.dept })); }
  function run(p: Promise<{ ok?: string; error?: string; id?: number }>, after?: (id?: number) => void) {
    setMsg("");
    start(async () => {
      const r = await p;
      setMsg(r.error ?? r.ok ?? "");
      if (r.ok) { after?.(r.id); router.refresh(); }
    });
  }
  async function copy() {
    try { await navigator.clipboard.writeText(notice); setMsg("공지 문구를 복사했습니다"); } catch { setMsg("복사하지 못했습니다"); }
  }
  const stdOf = std.find((x) => x.kind === f.kind);
  const sum = list.reduce((t, x) => t + x.money, 0);
  const lost = d.leaves.filter((l) => !l.famId);

  return (
    <div className="gw">
      <div className="gw-top">
        <div><small>01 총무관리 › 복리후생</small><h1>💐 경조사</h1></div>
        <span className="sp" />
        <Link className="gw-btn g" href="/ga/welfare">복리후생 홈</Link>
        <Link className="gw-btn g" href="/ga/b/family">표로 보기·엑셀</Link>
        <button className="gw-btn g" onClick={() => print()}>인쇄</button>
        <Link className="gw-btn" href="/ga/welfare/family?new=1" onClick={() => setF(blank(d.std, d.today))}>+ 새 경조사</Link>
      </div>
      {msg && <div className="gw-msg">{msg}</div>}

      <div className="gw-lay">
        <div className="gw-card gw-f">
          <h3>{f.id ? `✎ ${f.emp} ${f.target || f.kind}` : "+ 경조사 접수"}</h3>
          <div className="row">
            <label>직원<input list="gw-emps" value={f.emp} onChange={(e) => emp(e.target.value)} placeholder="이름" /></label>
            <label>부서<input value={f.dept} onChange={(e) => set("dept", e.target.value)} /></label>
          </div>
          <datalist id="gw-emps">{d.emps.map((e) => <option key={e.name} value={e.name}>{e.dept}</option>)}</datalist>
          <div className="row">
            <label>무슨 일<select value={f.kind} onChange={(e) => kind(e.target.value)}>{FAMILY_KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
            <label>대상<input value={f.target} onChange={(e) => set("target", e.target.value)} placeholder={isSad(f.kind) ? "부친·모친·장인·장모…" : "아들·딸…"} /></label>
          </div>
          <div className="row">
            <label>날짜<input type="date" value={f.day} onChange={(e) => set("day", e.target.value)} /></label>
            <label>{isSad(f.kind) ? "발인" : "예식·일시"}<input value={f.when} onChange={(e) => set("when", e.target.value)} placeholder="12/18(금) 07:00" /></label>
          </div>
          <label>{isSad(f.kind) ? "빈소" : "장소"}<input value={f.place} onChange={(e) => set("place", e.target.value)} placeholder={isSad(f.kind) ? "○○병원 장례식장 2호실" : "○○웨딩홀"} /></label>
          <div className="gw-rule">
            <div><span>경조금</span><span><input type="number" step={10000} value={f.money} onChange={(e) => set("money", +e.target.value || 0)} /> 원</span></div>
            <div><span>화환·조화</span><select value={f.flower} onChange={(e) => set("flower", e.target.value)}>{FLOWERS.map((x) => <option key={x}>{x}</option>)}</select></div>
            <div><span>경조휴가</span><span><input type="number" value={f.leave} onChange={(e) => set("leave", +e.target.value || 0)} style={{ width: 60 }} /> 일</span></div>
            <div><span>해동진 조사용품</span><select value={f.supply} onChange={(e) => set("supply", e.target.value)}>{SUPPLY.map((x) => <option key={x}>{x}</option>)}</select></div>
            {stdOf && <p>기준표: {man(stdOf.money)} · {stdOf.flower} · 휴가 {stdOf.leave}일{stdOf.supply ? " · 조사용품 대상" : ""}</p>}
          </div>
          <div className="gw-steps">
            {need.map((k) => (
              <label key={k} className={f.steps.includes(k) ? "on" : ""}>
                <input type="checkbox" checked={f.steps.includes(k)} onChange={(e) => set("steps", e.target.checked ? [...f.steps, k] : f.steps.filter((x) => x !== k))} /> {STEP_NAME[k]}
              </label>
            ))}
          </div>
          <label>비고<input value={f.note} onChange={(e) => set("note", e.target.value)} /></label>
          <div className="gw-notice">{notice}</div>
          <div className="gw-acts">
            <button className="gw-btn g" onClick={copy}>공지 문구 복사</button>
            {f.id > 0 && <button className="gw-btn g red" disabled={busy} onClick={() => { if (confirm(`${f.emp} ${f.kind} 기록을 지울까요?`)) run(deleteFamily(f.id), () => { setF(blank(d.std, d.today)); router.push("/ga/welfare/family"); }); }}>지우기</button>}
            <button className="gw-btn wide" disabled={busy} onClick={() => run(saveFamily(f), (id) => { if (id && !f.id) router.push(`/ga/welfare/family?id=${id}`); })}>{f.id ? "고친 내용 저장" : "저장"}</button>
          </div>
        </div>

        <div className="gw-col">
          <div className="gw-card"><h3>경조사 기록 <small>{list.length}건 · 경조금 {won(sum)} · 화환 {list.filter((x) => x.flower && x.flower !== "없음").length}</small>
            <span className="r"><select value={year} onChange={(e) => setYear(e.target.value)}>{years.map((y) => <option key={y} value={y}>{y}년</option>)}</select></span></h3>
            <table className="gw-t">
              <thead><tr><th>날짜</th><th>직원</th><th>무슨 일</th><th>경조금</th><th>화환</th><th>휴가</th><th>조사용품</th><th>할 일</th></tr></thead>
              <tbody>
                {list.map((x) => (
                  <tr key={x.id} className={x.id === f.id ? "sel" : ""} onClick={() => router.push(`/ga/welfare/family?id=${x.id}`, { scroll: false })}>
                    <td>{md(x.day)}</td><td><b>{x.emp}</b> <span className="m">{x.dept}</span></td><td>{x.target ? `${x.target} · ` : ""}{x.kind}</td>
                    <td>{man(x.money)}</td><td>{x.flower && x.flower !== "없음" ? x.flower : "-"}</td><td>{x.leave ? `${x.leave}일` : "-"}</td>
                    <td>{x.supply && x.supply !== "해당 없음" && x.supply !== "신청 안 함" ? <span className={`pill ${x.supply === "받음" ? "p-ok" : "p-w"}`}>{x.supply}</span> : <span className="m">-</span>}</td>
                    <td className="steps" onClick={(e) => e.stopPropagation()}>
                      {x.need.map((k) => (
                        <button key={k} title={`${STEP_NAME[k]} ${x.steps.includes(k) ? "했음" : "안 했음"} — 눌러서 바꾸기`} className={x.steps.includes(k) ? "on" : ""} disabled={busy} onClick={() => run(toggleStep(x.id, k, !x.steps.includes(k)))}>{STEP_NAME[k].replace("해동진 ", "")}</button>
                      ))}
                      {x.done && <span className="pill p-ok">끝</span>}
                    </td>
                  </tr>
                ))}
                {!list.length && <tr><td colSpan={8} className="gw-empty">{year}년 경조사 기록이 없습니다</td></tr>}
              </tbody>
            </table>
          </div>

          {lost.length > 0 && (
            <div className="gw-card warn"><h3>⚠️ 근태에서 찾은 경조휴가 <small>경조사 기록이 없는 것 · 근태관리 휴가 기록 기준</small></h3>
              <table className="gw-t"><tbody>{lost.map((l) => (
                <tr key={l.name + l.from}><td>{md(l.from)}{l.to !== l.from ? `~${md(l.to)}` : ""}</td><td><b>{l.name}</b></td><td>경조휴가 {l.days}일</td>
                  <td><Link className="gw-btn g s" href={`/ga/welfare/family?new=${encodeURIComponent(l.name)}&day=${l.from}`} onClick={() => setF(blank(d.std, d.today, l.name, deptOf(l.name), l.from))}>접수하기</Link></td></tr>
              ))}</tbody></table></div>
          )}

          <div className="gw-two">
            <div className="gw-card"><h3>경조금 기준표 <small>{stdEdit ? "고친 뒤 저장" : "예시 — 회사 규정대로 고쳐 쓰세요"}</small>
              <span className="r">{stdEdit ? <><button className="gw-btn g s" onClick={() => { setStd(d.std); setStdEdit(false); }}>그만</button><button className="gw-btn s" disabled={busy} onClick={() => run(saveStd(std), () => setStdEdit(false))}>저장</button></>
                : <button className="gw-btn g s" onClick={() => setStdEdit(true)}>✎ 고치기</button>}</span></h3>
              <table className="gw-t std"><thead><tr><th>무슨 일</th><th>경조금</th><th>화환</th><th>휴가</th><th>조사용품</th></tr></thead><tbody>
                {std.map((r, i) => (
                  <tr key={r.kind}><td>{r.kind}</td>
                    {stdEdit ? <>
                      <td><input type="number" step={10000} value={r.money} onChange={(e) => setStd(std.map((x, j) => (j === i ? { ...x, money: +e.target.value || 0 } : x)))} /></td>
                      <td><select value={r.flower} onChange={(e) => setStd(std.map((x, j) => (j === i ? { ...x, flower: e.target.value } : x)))}>{FLOWERS.map((x) => <option key={x}>{x}</option>)}</select></td>
                      <td><input type="number" value={r.leave} style={{ width: 50 }} onChange={(e) => setStd(std.map((x, j) => (j === i ? { ...x, leave: +e.target.value || 0 } : x)))} /></td>
                      <td><input type="checkbox" checked={r.supply} onChange={(e) => setStd(std.map((x, j) => (j === i ? { ...x, supply: e.target.checked } : x)))} /></td>
                    </> : <><td>{man(r.money)}</td><td>{r.flower}</td><td>{r.leave ? `${r.leave}일` : "-"}</td><td>{r.supply ? "✔" : ""}</td></>}
                  </tr>
                ))}
              </tbody></table>
            </div>
            <div className="gw-card hd"><h3>🕯️ 해동진 조사용품 지원 <small>한국중부발전 해외동반진출협의회(해동진) 회원사 임직원</small></h3>
              <p>상(喪)을 당한 직원에게 <b>조사용품</b>을 지원받는 사업입니다. 경조사 접수에서 <b>해동진 조사용품</b>을 &lsquo;신청함 → 받음&rsquo;으로 바꿔 가며 챙깁니다.</p>
              <b className="sub">지난번(2025.06) 신청 때 낸 서류</b>
              <ul>{SUPPLY_DOCS.map((x) => <li key={x}>☐ {x}</li>)}</ul>
              <p className="gw-note">자료 폴더: {SUPPLY_FOLDER}<br />지원 기간이 연장된 적이 있으니(연장 알림 공문) 신청 전 해동진 담당자에게 지금도 지원되는지 확인하세요. 안내문 PDF는 이 PC에서 열 권한이 없어 세부 기준은 넣지 못했습니다.</p>
              <p className="gw-note">올해 조사용품: 신청 {list.filter((x) => x.supply === "신청함").length} · 받음 {list.filter((x) => x.supply === "받음").length}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
