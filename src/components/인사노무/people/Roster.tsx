"use client";
/** 직원 명부 (/employees). 2026-12-14 시안 A(직원 중심): 기본은 카드 보기 = 왼쪽 명단 + 오른쪽 인사기록카드
 *  (기본 · 계약 · 발령·이력 · 자격·선임 · 평가·포상 · 서류, 대장 기록을 사람별로). 표 보기(보기 7가지·항목 고르기·엑셀·A4 인쇄)는 그대로, 줄을 누르면 같은 카드가 서랍으로.
 *  기본 칸(이름·부서·입사일·연락처·주민번호)은 '직원 등록·수정'에서. */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import CsvButton from "@/components/CsvButton";
import PrintButton from "@/components/PrintButton";
import { Badge, Fab, useSnack } from "@/components/ux/Kit";
import { daysBetween, DEPT_ORDER, type EmpProfile, type HrPerson, JOB_SEP, milText, type PersonRec, PROFILE_FIELDS, type RecTab, sortDepts, splitJobs, untilOf } from "@/lib/인사노무/hrPeople";
import { saveHrProfile, showRrn } from "@/app/(app)/(hr)/employees/actions";

type Col = { k: string; label: string; g: string; v: (p: HrPerson) => string; num?: boolean; c?: boolean };
const COLS: Col[] = [
  { k: "empId", label: "사번", g: "기본", v: (p) => p.empId }, { k: "name", label: "성명", g: "기본", v: (p) => p.name },
  { k: "dept", label: "부서", g: "기본", v: (p) => p.dept }, { k: "rank", label: "직급", g: "기본", v: (p) => p.rank }, { k: "pos", label: "직책", g: "기본", v: (p) => p.pos },
  { k: "join", label: "입사일", g: "근무", v: (p) => p.join }, { k: "tenure", label: "근속연수", g: "근무", v: (p) => p.tenureText },
  { k: "tdays", label: "근속일수", g: "근무", v: (p) => (p.join ? `${p.tdays.toLocaleString()}일` : ""), num: true },
  { k: "job", label: "직무", g: "근무", v: (p) => p.job }, { k: "grp", label: "직군", g: "근무", v: (p) => `${p.grp} · ${p.field}` }, { k: "jobcat", label: "직무 구분", g: "근무", v: (p) => p.jobcat },
  { k: "site", label: "근무지", g: "근무", v: (p) => p.site }, { k: "empType", label: "고용형태", g: "근무", v: (p) => p.empType },
  { k: "until", label: "계약·복무 만료", g: "근무", v: (p) => untilOf(p) }, { k: "leave", label: "퇴사일", g: "근무", v: (p) => p.leave }, { k: "reason", label: "퇴직 사유", g: "근무", v: (p) => p.leaveReason },
  { k: "phone", label: "휴대전화", g: "연락", v: (p) => p.phone }, { k: "emg", label: "비상연락망", g: "연락", v: (p) => p.emg }, { k: "address", label: "현주소", g: "연락", v: (p) => p.address },
  { k: "rrn", label: "주민등록번호", g: "개인", v: (p) => p.rrnMask }, { k: "birth", label: "생년월일", g: "개인", v: (p) => p.birth },
  { k: "age", label: "만나이", g: "개인", v: (p) => (p.age === null ? "" : String(p.age)), num: true }, { k: "sex", label: "성별", g: "개인", v: (p) => p.sex, c: true },
  { k: "ins", label: "4대보험 구분", g: "보험", v: (p) => p.ins }, { k: "gy", label: "고용보험", g: "보험", v: (p) => p.gy, c: true },
  { k: "cert", label: "자격증", g: "자격·학력·경력", v: (p) => p.certs.map((c) => c.name).join(", ") }, { k: "role", label: "기술자 선임", g: "자격·학력·경력", v: (p) => p.certs.filter((c) => c.role).map((c) => c.role).join(", ") },
  { k: "edu", label: "최종학력", g: "자격·학력·경력", v: (p) => p.edu }, { k: "major", label: "전공", g: "자격·학력·경력", v: (p) => p.major },
  { k: "prev", label: "동종업계 경력", g: "자격·학력·경력", v: (p) => (p.prevMonths ? `${Math.floor(p.prevMonths / 12)}년 ${p.prevMonths % 12}개월` : ""), num: true },
  { k: "career", label: "총 경력", g: "자격·학력·경력", v: (p) => `${p.careerY}년`, num: true },
  { k: "mil", label: "병역사항", g: "병역", v: (p) => milText(p) },
];
const VIEWS: [string, string[]][] = [
  ["전체 항목", COLS.map((c) => c.k).filter((k) => !["leave", "reason", "tdays", "gy", "jobcat"].includes(k))],
  ["재직현황", ["empId", "name", "dept", "rank", "pos", "join", "tenure", "tdays", "job", "grp", "site", "empType", "age", "gy"]],
  ["비상연락망", ["name", "dept", "rank", "site", "phone", "emg", "address"]],
  ["인사기록", ["empId", "name", "dept", "rank", "rrn", "ins", "edu", "major", "prev", "career", "mil"]],
  ["자격·선임", ["name", "dept", "rank", "job", "cert", "role", "edu", "prev", "career"]],
  ["병역특례·계약", ["empId", "name", "dept", "rank", "join", "empType", "until", "mil"]],
  ["퇴사자", ["empId", "name", "dept", "rank", "join", "leave", "tenure", "reason"]],
];
const RC = ["#c3d1ee", "#8ea8de", "#5b80cf", "#2d56b0", "#0c3994", "#0a2f7c", "#08245f"];

export default function Roster({ people, today, avatars, recs = {} }: { people: HrPerson[]; today: string; avatars: Record<string, number>; recs?: Record<string, PersonRec[]> }) {
  const sp = useSearchParams();
  const [mode, setMode] = useState<"card" | "table">(sp.get("v") === "table" ? "table" : "card");
  const [view0, setView] = useState(0);
  const view = mode === "card" ? 0 : view0;
  const [cols, setCols] = useState<string[] | null>(null);
  const [dept, setDept] = useState("전체");
  const [st, setSt] = useState<"재직" | "퇴사" | "전체">("재직");
  const [q, setQ] = useState("");
  const [pick, setPick] = useState(false);
  const [sel, setSel] = useState<string | null>(sp.get("p"));
  const shown = cols ?? VIEWS[view][1];
  const CC = COLS.filter((c) => shown.includes(c.k));
  const stF = view === 6 ? "퇴사" : st;
  const depts = sortDepts([...people.map((p) => p.dept), ...DEPT_ORDER.filter((d) => people.some((p) => p.dept === d))]);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return people.filter((p) => (dept === "전체" || p.dept === dept) && (stF === "전체" || (stF === "재직" ? p.active : !p.active))
      && (view !== 5 || untilOf(p) || p.special)
      && (!t || [p.name, p.empId, p.dept, p.rank, p.job, ...p.certs.map((c) => c.name)].some((x) => x.toLowerCase().includes(t))));
  }, [people, dept, stF, view, q]);
  const groups: { g: string; n: number }[] = [];
  for (const c of CC) { const last = groups[groups.length - 1]; if (last && last.g === c.g) last.n++; else groups.push({ g: c.g, n: 1 }); }
  const soon = (d: string) => !!d && daysBetween(today, d) >= 0 && daysBetween(today, d) <= 90;
  const person = people.find((p) => p.name === sel) ?? null;
  const cur = mode === "card" ? (rows.find((p) => p.name === sel) ?? person ?? rows[0] ?? null) : null;
  /** 명단 뱃지: 퇴사 · 계약·복무 만료 · 자격 갱신 · 처리 중 · 신규 */
  const badgeOf = (p: HrPerson): [string, string] | null => {
    if (!p.active) return [`퇴사 ${p.leave.slice(2).replaceAll("-", ".")}`, "red"];
    const u = untilOf(p);
    if (soon(u)) return [`${p.contractEnd ? "계약" : "복무"} D-${daysBetween(today, u)}`, "red"];
    const c = p.certs.find((x) => x.renew && daysBetween(today, x.renew) <= 60);
    if (c) return [daysBetween(today, c.renew) < 0 ? "갱신 지남" : `갱신 D-${daysBetween(today, c.renew)}`, "amber"];
    if ((recs[p.name] ?? []).some((r) => r.open)) return ["처리 중", "navy"];
    if (p.join && daysBetween(p.join, today) <= 92) return ["신규", "green"];
    return null;
  };

  return (
    <div className="hp">
      <div className="hp-bar noprint">
        <div className="ux-seg" role="tablist" aria-label="보는 방식">
          {([["card", "카드 보기"], ["table", "표 보기"]] as const).map(([v, l]) => <button key={v} type="button" role="tab" aria-selected={mode === v} className={mode === v ? "on" : ""} onClick={() => setMode(v)}>{l}</button>)}
        </div>
        {mode === "table" && <div className="ux-seg" role="tablist" aria-label="보기">
          {VIEWS.map(([l], i) => <button key={l} type="button" role="tab" aria-selected={view === i} className={view === i ? "on" : ""} onClick={() => { setView(i); setCols(null); }}>{l}</button>)}
        </div>}
        <span className="sp" />
        <Link className="hp-btn" href="/employees/edit?new=1">＋ 직원 추가</Link>
        {mode === "table" && <CsvButton name={`직원명부_${VIEWS[view][0]}_${today}.csv`} label="엑셀" head={CC.map((c) => c.label)} rows={rows.map((p) => CC.map((c) => c.v(p)))} />}
        <PrintButton orient={mode === "card" ? "port" : "land"} label={mode === "card" ? "카드 인쇄" : "인쇄 · 저장 (A4 한 장)"} className="hp-btn pri" />
      </div>
      <div className="hp-bar noprint">
        <input className="hp-inp" type="search" aria-label="찾기" placeholder="이름·사번·직무·자격증 찾기" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 230 }} />
        <div className="hp-chips" role="group" aria-label="부서">
          {["전체", ...depts].map((d) => <button key={d} type="button" className={`hp-chip${dept === d ? " on" : ""}`} aria-pressed={dept === d} onClick={() => setDept(d)}>{d}</button>)}
        </div>
        <span className="sp" />
        {view !== 6 && <div className="ux-seg" role="tablist" aria-label="재직 구분" style={{ padding: 3 }}>
          {(["재직", "퇴사", "전체"] as const).map((s) => <button key={s} type="button" role="tab" aria-selected={st === s} className={st === s ? "on" : ""} style={{ minHeight: 32, padding: "0 12px" }} onClick={() => setSt(s)}>{s}</button>)}
        </div>}
        {mode === "table" && <button type="button" className="hp-btn" aria-expanded={pick} onClick={() => setPick(!pick)} style={{ color: "#0c3994", borderColor: "#0c3994", fontWeight: 700 }}>항목 고르기 · {CC.length}</button>}
      </div>
      {mode === "card" && (
        <div className="sa-wrap">
          <aside className="hp-card sa-list noprint" aria-label="직원 명단">
            <div className="sa-cnt">{rows.length}명{dept !== "전체" ? ` · ${dept}` : ""}</div>
            <div className="sa-rows">
              {rows.map((p) => { const b = badgeOf(p); const av = avatars[p.name]; return (
                <button key={p.name} type="button" className={`sa-row${cur?.name === p.name ? " on" : ""}`} aria-current={cur?.name === p.name} onClick={() => setSel(p.name)}>
                  <span className="sa-av">{av ? <img src={`/api/ga/file/${av}`} alt="" /> : p.name.slice(0, 1)}</span>
                  <span className="sa-nm"><b>{p.name}</b> <small>{p.rank}</small><br /><small>{[p.dept, p.pos].filter(Boolean).join(" · ")}</small></span>
                  {b && <span className={`hp-pill ${b[1]}`}>{b[0]}</span>}
                </button>); })}
              {!rows.length && <p className="hp-empty" style={{ padding: 12 }}>해당하는 직원이 없어요.</p>}
            </div>
          </aside>
          {cur ? <Card key={cur.name} p={cur} today={today} avatar={avatars[cur.name]} recs={recs[cur.name] ?? []} inline onClose={() => setSel(null)} />
            : <section className="hp-card"><p className="hp-empty">왼쪽에서 직원을 고르세요.</p></section>}
        </div>
      )}
      {mode === "table" && pick && (
        <section className="hp-card hp-pick noprint" aria-label="항목 고르기">
          {[...new Set(COLS.map((c) => c.g))].map((g) => (
            <div key={g}><b>{g}</b>
              {COLS.filter((c) => c.g === g).map((c) => (
                <label key={c.k}><input type="checkbox" checked={shown.includes(c.k)}
                  onChange={() => setCols(shown.includes(c.k) ? shown.filter((x) => x !== c.k) : COLS.map((x) => x.k).filter((x) => x === c.k || shown.includes(x)))} />{c.label}</label>))}
            </div>))}
        </section>
      )}
      {mode === "table" && <>
      <div className="print-only hp-ph" style={{ fontSize: 20, fontWeight: 800, color: "#0c3994" }}>직원 명부 · {VIEWS[view][0]} <span style={{ fontSize: 13, fontWeight: 500, color: "#585b60" }}>{today} 기준 · {rows.length}명{dept !== "전체" ? ` · ${dept}` : ""}</span></div>

      <section className="hp-card" style={{ padding: 0, overflow: "hidden" }}>
        <div className="hp-scroll">
          <table className="hp-tbl">
            <thead>
              <tr className="grp">{groups.map((g, i) => <th key={i} colSpan={g.n}>{g.g}</th>)}</tr>
              <tr>{CC.map((c) => <th key={c.k} className={c.num ? "num" : c.c ? "c" : ""}>{c.label}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const u = untilOf(p), hot = p.active && soon(u), isNew = p.active && p.join && daysBetween(p.join, today) <= 92;
                return (
                  <tr key={p.name} className={`rw${sel === p.name ? " sel" : ""}`} onClick={() => setSel(p.name)}>
                    {CC.map((c) => { const v = c.v(p); return (
                      <td key={c.k} className={[c.num ? "num" : c.c ? "c" : "", !v ? "dim" : "", hot && (c.k === "until" || c.k === "mil") ? "hot" : ""].join(" ")}>
                        {c.k === "name" ? <b>{v}</b> : v || "—"}
                        {c.k === "name" && isNew && <Badge tone="navy">신규</Badge>}
                        {c.k === "name" && hot && <Badge>D-{daysBetween(today, u)}</Badge>}
                      </td>); })}
                  </tr>);
              })}
              {!rows.length && <tr><td colSpan={CC.length} className="hp-empty" style={{ textAlign: "center", padding: 24 }}>해당하는 직원이 없어요.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <p className="noprint" style={{ margin: 0, fontSize: 12.5, color: "#6b7280" }}>주민등록번호는 뒷자리를 가려 보여 주고 인사기록카드의 [보기]로만 엽니다 · 빨간 뱃지 = 90일 안에 계약·복무 만료 · 신규 = 3개월 안 입사 · 동종업계 경력은 정비적격심사의 4대보험 이력에서</p>
      </>}

      <Fab href="/employees/edit?new=1" label="직원 추가" />
      {mode === "table" && person && <Card p={person} today={today} avatar={avatars[person.name]} recs={recs[person.name] ?? []} onClose={() => setSel(null)} />}
    </div>
  );
}

type CardTab = "info" | "contract" | "history" | "cert" | "eval" | "docs" | "edit";
const REC_BOOKS: Record<RecTab, [string, string][]> = {
  계약: [["/hr/b/contracts", "＋ 근로계약서"]], 발령: [["/hr/b/appointments", "＋ 인사발령"]],
  평가: [["/hr/b/evaluations", "＋ 인사평가"], ["/hr/b/awards", "＋ 포상"]], 서류: [["/hr/b/onoff", "＋ 입퇴사 처리"], ["/hr/b/certificates", "＋ 증명서 발급"]],
};
/** 대장 기록 목록 (누르면 그 줄 고치기) */
function RecList({ xs, tab, empty }: { xs: PersonRec[]; tab: RecTab; empty: string }) {
  return (
    <section className="hp-sec">
      <div className="sa-rec-h"><b>{empty.split(" ")[0]}</b>{REC_BOOKS[tab].map(([h, l]) => <Link key={h} className="hp-btn sm" href={h}>{l}</Link>)}</div>
      {xs.length ? xs.map((r) => (
        <Link key={`${r.book}${r.id}`} href={r.href} className="sa-rec"><span className="d">{r.day ? r.day.replaceAll("-", ".") : "—"}</span>
          <span><b>{r.title}</b>{r.open && <span className="hp-pill amber" style={{ marginLeft: 6 }}>진행 중</span>}<small>{r.sub}</small></span></Link>))
        : <p className="hp-empty" style={{ margin: "6px 0 0" }}>{empty}</p>}
    </section>
  );
}

/** 인사기록카드: 카드 보기에서는 오른쪽 칸(inline), 표 보기에서는 서랍 */
function Card({ p, today, avatar, recs, inline = false, onClose }: { p: HrPerson; today: string; avatar?: number; recs: PersonRec[]; inline?: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<CardTab>("info");
  const [rrn, setRrn] = useState<string | null>(null);
  const snack = useSnack();
  useEffect(() => { setTab("info"); setRrn(null); }, [p.name]);
  useEffect(() => {
    if (inline) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose, inline]);
  const kv = (k: string, v: string, hot?: boolean) => ({ k, v, hot });
  const u = untilOf(p);
  const of = (t: RecTab) => recs.filter((r) => r.tab === t);
  const secs: { t: string; items: { k: string; v: string; hot?: boolean }[] }[] = [
    { t: "인적사항", items: [kv("주민등록번호", rrn ?? p.rrnMask), kv("생년월일", p.birth ? `${p.birth} · 만 ${p.age}세${p.sex ? ` · ${p.sex}` : ""}` : p.sex), kv("휴대전화", p.phone), kv("이메일", p.email), kv("현주소", p.address), kv("비상연락망", p.emg)] },
    { t: "근무", items: [kv("입사일", p.join), kv("근속", p.join ? `${p.tenureText} (${p.tdays.toLocaleString()}일)` : ""), kv("직무 · 근무지", [p.job, p.site].filter(Boolean).join(" · ")),
      kv("직군", `${p.grp} · ${p.field} · ${p.jobcat}`), kv("고용형태", p.empType + (p.contractEnd ? ` · ${p.contractEnd} 만료` : ""), !!p.contractEnd && daysBetween(today, p.contractEnd) <= 90), ...(p.leave ? [kv("퇴사", `${p.leave} · ${p.leaveReason || "사유 미입력"}`)] : [])] },
    { t: "4대보험", items: [kv("구분", p.ins), kv("고용보험", p.gy === "Y" ? "가입" : "미가입"), kv("장애·보훈", p.disability || "해당 없음")] },
    { t: "학력 · 경력", items: [kv("최종학력", [p.edu, p.major].filter(Boolean).join(" · ")), kv("동종업계 경력", p.prevMonths ? `${Math.floor(p.prevMonths / 12)}년 ${p.prevMonths % 12}개월 (입사 전)` : "없음"), kv("총 경력", `${p.careerY}년 (당사 + 이전)`)] },
    { t: "병역", items: [kv("병역사항", milText(p), p.special && !!u && daysBetween(today, u) <= 90)] },
  ];
  const certSec = { t: "자격증 · 기술자 선임", items: p.certs.length ? p.certs.map((c) => kv(c.name, `${c.got ? `${c.got} 취득` : "취득일 모름"}${c.role ? ` · 선임: ${c.role}` : ""}${c.renew ? ` · 갱신 ${c.renew}` : ""}`, !!c.renew && daysBetween(today, c.renew) <= 60)) : [kv("자격증", "없음 (자격증·선임 관리 대장에 등록)")] };
  const contractSec = { t: "계약 정보", items: [kv("고용형태", p.empType), kv("입사일", p.join), kv("계약 만료일", p.contractEnd, !!p.contractEnd && daysBetween(today, p.contractEnd) <= 90), kv("수습 종료일", p.probationEnd), ...(p.special ? [kv("복무 만료일", p.milUntil, !!u && daysBetween(today, u) <= 90)] : [])] };
  const kvSec = (s: typeof secs[number], i = 0) => (
    <section key={s.t} className="hp-sec" style={{ animationDelay: `${i * 0.04}s` }}>
      <b>{s.t}</b>
      {s.items.map((it) => (
        <div key={it.k} className="hp-kv"><span>{it.k}</span>
          <span className={!it.v ? "miss" : ""} style={it.hot ? { color: "#b8232a", fontWeight: 700 } : undefined}>
            {it.v || "— 비어 있음"}
            {it.k === "주민등록번호" && p.rrnMask && rrn === null && <button type="button" className="hp-btn sm" style={{ marginLeft: 8, minHeight: 26 }}
              onClick={async () => { const r = await showRrn(p.name); if (r.error) snack({ text: r.error }); else setRrn(r.rrn ?? ""); }}>보기</button>}
          </span></div>))}
    </section>);
  const TABS: [CardTab, string, number?][] = [["info", "기본"], ["contract", "계약", of("계약").length], ["history", "발령·이력", of("발령").length], ["cert", "자격·선임", p.certs.length],
    ["eval", "평가·포상", of("평가").length], ["docs", "서류", of("서류").length]];
  const pills: [string, string][] = [[p.active ? `재직 · ${p.tenureText}` : `퇴사 ${p.leave}`, p.active ? "green" : "red"],
    ...(p.contractEnd && daysBetween(today, p.contractEnd) <= 90 ? [[`계약 만료 ${p.contractEnd}`, "red"] as [string, string]] : []),
    ...p.certs.filter((c) => c.renew && daysBetween(today, c.renew) <= 60).map((c) => [`${c.name} 갱신 ${c.renew}`, "amber"] as [string, string])];
  const head = (
    <div className="hp-drawer-h">
      <b>인사기록카드</b>
      <button type="button" className={`hp-btn sm${tab === "edit" ? " pri" : ""}`} onClick={() => setTab(tab === "edit" ? "info" : "edit")}>{tab === "edit" ? "수정 닫기" : "인사 정보 수정"}</button>
      <Link className="hp-btn sm" href={`/employees/edit?open=${encodeURIComponent(p.name)}`}>기본 정보·사진·첨부</Link>
      {!inline && <button type="button" className="ux-ibtn soft" aria-label="닫기" onClick={onClose}>×</button>}
    </div>);
  const body = (
    <div className="hp-drawer-b">
      <div className="hp-who">
        <div className="hp-photo">{avatar ? <img src={`/api/ga/file/${avatar}`} alt="" /> : p.name.slice(0, 1)}</div>
        <div>
          <small>{[p.empId, p.empType, p.grp].filter(Boolean).join(" · ")}</small>
          <h2>{p.name} <span>{p.rank}{p.pos ? ` · ${p.pos}` : ""}</span></h2>
          <div style={{ fontSize: 15 }}>{[p.dept, p.job, p.site].filter(Boolean).join(" · ")}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>{pills.map(([t, c]) => <span key={t} className={`hp-pill ${c}`}>{t}</span>)}</div>
        </div>
      </div>
      {tab !== "edit" && (
        <nav className="sa-tabs noprint" role="tablist" aria-label="카드 보기">
          {TABS.map(([v, l, n]) => <button key={v} type="button" role="tab" aria-selected={tab === v} className={tab === v ? "on" : ""} onClick={() => setTab(v)}>{l}{n ? <small>{n}</small> : null}</button>)}
        </nav>
      )}
      {tab === "info" && <div className="hp-secs">{secs.map((s, i) => kvSec(s, i))}</div>}
      {tab === "contract" && <div className="hp-secs">{kvSec(contractSec)}<RecList xs={of("계약")} tab="계약" empty="근로계약서 기록이 없어요." /></div>}
      {tab === "history" && <><RecList xs={of("발령")} tab="발령" empty="인사발령 기록이 없어요." /><Timeline p={p} today={today} /></>}
      {tab === "cert" && <div className="hp-secs">{kvSec(certSec)}
        <section className="hp-sec"><b>바로가기</b><div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
          <Link className="hp-btn sm" href="/hr/b/licenses">＋ 자격증·선임 대장</Link><Link className="hp-btn sm" href="/hr/tech/certs">자격증 현황</Link><Link className="hp-btn sm" href="/hr/tech/roles">선임 현황</Link><Link className="hp-btn sm" href="/hr/tech/grade">기술자 등급</Link></div></section></div>}
      {tab === "eval" && <RecList xs={of("평가")} tab="평가" empty="평가·포상 기록이 없어요." />}
      {tab === "docs" && <RecList xs={of("서류")} tab="서류" empty="입퇴사 처리·증명서 발급 기록이 없어요." />}
      {tab === "edit" && <EditProfile p={p} onDone={() => setTab("info")} />}
    </div>);
  if (inline) return <section className="hp-card sa-card" aria-label={`${p.name} 인사기록카드`}>{head}{body}</section>;
  return (
    <>
      <div className="ux-scrim noprint" onClick={onClose} />
      <aside className="hp-drawer noprint" role="dialog" aria-modal="true" aria-label={`${p.name} 인사기록카드`}>{head}{body}</aside>
    </>
  );
}

/** 구분별 기간(근무상태·부서·직급·자격) + 시점 사건. 직급·부서는 보직 이력(moves) 그대로 */
export function Timeline({ p, today }: { p: HrPerson; today: string }) {
  const [zoom, setZoom] = useState(false);
  if (!p.join) return <p className="hp-empty">입사일이 없어 타임라인을 그릴 수 없어요.</p>;
  const end = p.leave && p.leave < today ? p.leave : today;
  const stints = [...p.prior.filter((s) => s.join || s.leave).map((s) => [s.join ?? s.leave!, s.leave ?? s.join!] as [string, string]), [p.join, end] as [string, string]];
  const first = stints[0][0];
  const y0 = zoom ? Math.max(+first.slice(0, 4), +today.slice(0, 4) - 4) : +first.slice(0, 4), y1 = +today.slice(0, 4) + 1;
  const t0 = Date.parse(`${y0}-01-01`), t1 = Date.parse(`${y1}-01-01`);
  const X = (d: string) => Math.max(0, Math.min(100, ((Date.parse(d) - t0) / (t1 - t0)) * 100));
  const seg = (a: string, b: string) => ({ left: `${X(a)}%`, width: `${Math.max(X(b) - X(a), 0.8)}%` });
  // 보직 이력: until까지 그 부서·직급, 마지막 이동 뒤는 지금 부서·직급
  const mv = [...p.moves].sort((a, b) => a.until.localeCompare(b.until));
  const spans: { from: string; to: string; dept: string; rank: string }[] = [];
  let from = p.join;
  for (const m of mv) { if (m.until >= p.join) { spans.push({ from, to: m.until, dept: m.dept || p.dept, rank: m.rank || p.rank }); from = m.until; } }
  spans.push({ from, to: end, dept: p.dept, rank: p.rank });
  const merge = (k: "dept" | "rank") => spans.reduce<{ from: string; to: string; v: string }[]>((acc, s) => { const l = acc[acc.length - 1]; if (l && l.v === s[k]) l.to = s.to; else acc.push({ from: s.from, to: s.to, v: s[k] }); return acc; }, []);
  const step = Math.max(1, Math.ceil((y1 - y0) / 8));
  const ticks: number[] = []; for (let y = y0; y <= y1; y += step) ticks.push(y);
  const ev: { date: string; kind: string; t: string; c: string }[] = [
    ...p.prior.filter((s) => s.join).map((s) => ({ date: s.join!, kind: "입사", t: "이전 근무 입사", c: "#0e7490" })),
    ...p.prior.filter((s) => s.leave).map((s) => ({ date: s.leave!, kind: "퇴사", t: "이전 근무 퇴사", c: "#e84340" })),
    { date: p.join, kind: "발령", t: `입사 · ${spans[0].dept} ${spans[0].rank}`, c: "#0e7490" },
    ...spans.slice(1).map((s, i) => ({ date: s.from, kind: "발령", t: spans[i].dept !== s.dept ? `부서 이동 · ${spans[i].dept} → ${s.dept}` : `승진 · ${spans[i].rank} → ${s.rank}`, c: "#2d56b0" })),
    ...p.certs.filter((c) => c.got).map((c) => ({ date: c.got, kind: "자격", t: `${c.name} 취득${c.role ? ` · ${c.role} 선임` : ""}`, c: "#e8833a" })),
    ...(p.leave ? [{ date: p.leave, kind: "퇴사", t: `퇴사${p.leaveReason ? ` · ${p.leaveReason}` : ""}`, c: "#e84340" }] : []),
  ].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <section className="hp-sec" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <b style={{ flex: 1, margin: 0 }}>구분별 기간 <small style={{ fontWeight: 400, color: "#6b7280" }}>{y0}.01 ~ {y1 - 1}.12</small></b>
        <button type="button" className="hp-btn sm" aria-label="확대 (최근 5년)" disabled={zoom} onClick={() => setZoom(true)}>＋</button>
        <button type="button" className="hp-btn sm" aria-label="축소 (처음 입사부터)" disabled={!zoom} onClick={() => setZoom(false)}>－</button>
      </div>
      <div className="hp-tl">
        <span />
        <div className="axis">{ticks.map((y) => <span key={y} style={{ left: `${X(`${y}-01-01`)}%` }}>{y}</span>)}<span className="now" style={{ left: `${X(today)}%` }}>오늘</span></div>
        <small>근무상태</small>
        <div className="lane">{stints.map(([a, b], i) => <span key={i} title={`${a} ~ ${b}`} style={{ ...seg(a, b), background: i === stints.length - 1 ? "#2563eb" : "#93b4f5" }}>{i === stints.length - 1 ? `${p.active ? "재직" : "퇴사"} ${p.tenureText.split(" ").slice(0, 2).join(" ")}` : "이전 근무"}</span>)}</div>
        <small>부서</small>
        <div className="lane">{merge("dept").map((s, i) => <span key={i} title={`${s.v} (${s.from} ~ ${s.to})`} style={{ ...seg(s.from, s.to), background: i % 2 ? "#14a3c7" : "#0e7490" }}>{s.v}</span>)}</div>
        <small>직급</small>
        <div className="lane">{merge("rank").map((s, i, arr) => <span key={i} title={`${s.v} (${s.from} ~ ${s.to})`} style={{ ...seg(s.from, s.to), background: RC[Math.min(6, 6 - (arr.length - 1 - i))], color: 6 - (arr.length - 1 - i) >= 2 ? "#fff" : "#0b1f4d" }}>{s.v}</span>)}</div>
        <small>자격</small>
        <div className="lane">{p.certs.filter((c) => c.got).map((c, i) => <span key={i} title={`${c.name} ${c.got}`} style={{ left: `${X(c.got)}%`, width: 10, padding: 0, borderRadius: 99, background: "#e8833a" }} />)}</div>
      </div>
      <b style={{ marginTop: 8 }}>시점 사건</b>
      <div className="hp-key"><span><i style={{ background: "#2d56b0", borderRadius: 99 }} />발령</span><span><i style={{ background: "#e8833a", borderRadius: 99 }} />자격</span><span><i style={{ background: "#0e7490", borderRadius: 99 }} />입사</span><span><i style={{ background: "#e84340", borderRadius: 99 }} />퇴사</span></div>
      <div className="hp-ev">
        {ev.map((e, i) => <div key={i} style={{ animationDelay: `${i * 0.04}s` }}><i style={{ background: e.c }} /><b>{e.date}</b><small>{e.kind}</small><div>{e.t}</div></div>)}
      </div>
      <p className="hp-empty" style={{ margin: 0 }}>부서·직급 이력은 '기본 정보' 화면의 보직 이력, 자격은 자격증·선임 관리 대장에서 옵니다.</p>
    </section>
  );
}

/** 직무 체크박스: 목록에서 여러 개 + 목록에 없는 직무는 직접 입력 */
function JobChecks({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  const picked = splitJobs(value);
  const [extra, setExtra] = useState("");
  const all = [...options, ...picked.filter((j) => !options.includes(j))];
  const set = (xs: string[]) => onChange(all.filter((j) => xs.includes(j)).concat(xs.filter((j) => !all.includes(j))).join(JOB_SEP));
  const toggle = (j: string) => set(picked.includes(j) ? picked.filter((x) => x !== j) : [...picked, j]);
  const add = () => { const v = extra.trim().replaceAll(JOB_SEP, " "); if (v && !picked.includes(v)) set([...picked, v]); setExtra(""); };
  return (
    <div className="hp-checks">
      <span>{label}{picked.length > 0 && <em> · {picked.length}개 선택</em>}</span>
      <div className="hp-chk-list">
        {all.map((j) => (
          <label key={j} className={picked.includes(j) ? "on" : ""}>
            <input type="checkbox" checked={picked.includes(j)} onChange={() => toggle(j)} />{j}
          </label>))}
      </div>
      <span className="hp-chk-add">
        <input className="hp-inp" value={extra} placeholder="직접 입력" onChange={(e) => setExtra(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        <button type="button" className="hp-btn" onClick={add}>추가</button>
      </span>
    </div>
  );
}

function EditProfile({ p, onDone }: { p: HrPerson; onDone: () => void }) {
  const [f, setF] = useState<EmpProfile>(p.profile);
  const [pending, start] = useTransition();
  const router = useRouter();
  const snack = useSnack();
  const groups = [...new Set(PROFILE_FIELDS.map((x) => x.group))];
  const hint: Partial<Record<keyof EmpProfile, string>> = { grp: p.grp, jobcat: p.jobcat, empType: p.empType, ins: p.ins, gy: p.gy, edu: p.edu };
  return (
    <form className="hp-sec" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await saveHrProfile(p.name, f as Record<string, unknown>); snack({ text: r.error ?? r.ok ?? "" }); if (!r.error) { router.refresh(); onDone(); } }); }}>
      <div className="hp-form">
        {groups.map((g) => [
          <h4 key={g}>{g}</h4>,
          ...PROFILE_FIELDS.filter((x) => x.group === g).map((x) => x.type === "checks"
            ? <JobChecks key={x.k} label={x.label} options={x.options!} value={f[x.k] ?? ""} onChange={(v) => setF({ ...f, [x.k]: v })} />
            : (
            <label key={x.k}>{x.label}
              {x.type === "select"
                ? <select className="hp-inp" value={f[x.k] ?? ""} onChange={(e) => setF({ ...f, [x.k]: e.target.value })}>
                    <option value="">{hint[x.k] ? `(기본: ${hint[x.k]})` : "—"}</option>{x.options!.map((o) => <option key={o}>{o}</option>)}</select>
                : <input className="hp-inp" type={x.type} value={f[x.k] ?? ""} placeholder={x.ph} onChange={(e) => setF({ ...f, [x.k]: e.target.value })} />}
            </label>)),
        ])}
      </div>
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 14 }}>
        <button type="button" className="hp-btn" onClick={onDone}>취소</button>
        <button type="submit" className="hp-btn pri" disabled={pending}>{pending ? "저장 중…" : "저장"}</button>
      </div>
      <p className="hp-empty" style={{ margin: "8px 0 0" }}>비워 두면 부서·직급으로 짐작한 기본값을 씁니다. 성별은 주민등록번호가 있으면 그것을 따릅니다.</p>
    </form>
  );
}
