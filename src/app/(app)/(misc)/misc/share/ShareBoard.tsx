"use client";

/** 업무공유 현황 보드: 한 줄 브리핑 · 리마인더 띠 · 통합 칸반(가운데) · 오른쪽에 상태 도넛 · 부서별 업무협조 · 부서별 현황.
 *  출처(협조·주간·프로젝트)와 부서 카드로 칸반을 거른다. [글로 복사]는 메일·메신저에 붙일 요약 글. */
import Link from "next/link";
import { useMemo, useState } from "react";
import PrintButton from "@/components/PrintButton";
import { SHARE_ST, type ShareData, type ShareItem, type ShareSrc } from "@/lib/기타/shareKinds";

const SRC_NAME: Record<ShareSrc, string> = { coop: "협조", week: "주간", proj: "프로젝트" };
const ST_COLOR = ["#98a2b3", "#3182f6", "#f59e0b", "#12a150"];
const COOP_ST = ["접수", "진행 중", "회신 대기", "완료", "보류"];
const COOP_COLOR = ["#98a2b3", "#3182f6", "#f59e0b", "#12a150", "#667085"];
const DEPT_ORDER = ["관리", "품질", "생산", "영업", "구매", "연구소", "기타"];
const md = (d: string) => (d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : "");

function Left({ x }: { x: ShareItem }) {
  if (x.st === "완료") return <span className="sh-pill g">완료</span>;
  if (x.left === null) return <span className="sh-mut">기한 없음</span>;
  if (x.left < 0) return <b className="sh-late">{-x.left}일 지남</b>;
  return <b className={x.left <= 3 ? "sh-soon" : "sh-dd"}>{x.left === 0 ? "오늘" : `D-${x.left}`}</b>;
}
const Bar = ({ pct, color }: { pct: number; color: string }) => <div className="sh-pbar"><i style={{ width: `${pct}%`, background: color }} /></div>;

export default function ShareBoard({ data }: { data: ShareData }) {
  const { items, reminders } = data;
  const [src, setSrc] = useState<"" | ShareSrc>("");
  const [dept, setDept] = useState("");
  const [copied, setCopied] = useState(false);

  const s = useMemo(() => {
    const sunday = new Date(Date.parse(data.monday) + 6 * 864e5).toISOString().slice(0, 10);
    const open = items.filter((x) => x.st !== "완료");
    const late = items.filter((x) => x.late);
    const done = items.filter((x) => x.st === "완료");
    const dueWeek = open.filter((x) => x.left !== null && x.left >= 0 && x.due <= sunday);
    const coops = items.filter((x) => x.src === "coop");
    const cnt = SHARE_ST.map((st) => items.filter((x) => x.st === st).length);
    const depts = DEPT_ORDER.filter((d) => items.some((x) => x.dept === d));
    const coopDepts = DEPT_ORDER.filter((d) => coops.some((x) => x.dept === d));
    return { open, late, done, dueWeek, coops, cnt, depts, coopDepts };
  }, [items, data.monday]);

  const shown = items.filter((x) => (!src || x.src === src) && (!dept || x.dept === dept));
  const sorted = (l: ShareItem[]) => [...l].sort((a, b) => Number(b.late) - Number(a.late) || (a.left ?? 9999) - (b.left ?? 9999));

  const copy = async () => {
    const line = (x: ShareItem) => `- [${SRC_NAME[x.src]}·${x.dept}] ${x.title} (${x.who}${x.due ? `, 기한 ${md(x.due)}` : ""}${x.src !== "coop" && x.st !== "완료" ? `, ${x.pct}%` : ""})`;
    const t = [
      `■ 업무공유 진행상황 · ${data.title} (${data.range})`,
      `공유 업무 ${items.length}건 · 진행 중 ${s.cnt[1]} · 대기 ${s.cnt[2]} · 완료 ${s.cnt[3]} · 기한 지남 ${s.late.length}`,
      "", "▶ 이번 주 완료", ...(s.done.map(line).length ? s.done.map(line) : ["- 없음"]),
      "", "▶ 기한 지남 · 위험", ...(s.late.length ? s.late.map((x) => `${line(x)} ${-x.left!}일 지남`) : ["- 없음"]),
      "", "▶ 진행 중", ...(sorted(s.open.filter((x) => !x.late && x.st === "진행 중")).map(line).length ? sorted(s.open.filter((x) => !x.late && x.st === "진행 중")).map(line) : ["- 없음"]),
      "", "▶ 대기 · 회신 대기", ...(items.filter((x) => x.st === "대기").map((x) => `${line(x)} ${x.raw}`).length ? items.filter((x) => x.st === "대기").map((x) => `${line(x)} ${x.raw}`) : ["- 없음"]),
      ...(reminders.length ? ["", "▶ 공지 · 리마인더", ...reminders.map((r) => `- [${r.kind}] ${r.title}${r.to ? ` (~${md(r.to)})` : ""}`)] : []),
    ].join("\n");
    try { await navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { window.prompt("복사해 쓰세요", t); }
  };

  // 상태 도넛
  const R = 54, C = 2 * Math.PI * R;
  let acc = 0;
  const arcs = s.cnt.map((n, i) => {
    const len = items.length ? (n / items.length) * C : 0;
    const el = <circle key={i} r={R} cx={70} cy={70} fill="none" stroke={ST_COLOR[i]} strokeWidth={22} strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} transform="rotate(-90 70 70)" />;
    acc += len;
    return el;
  });
  const coopMax = Math.max(1, ...s.coopDepts.map((d) => s.coops.filter((x) => x.dept === d).length));

  if (!items.length && !reminders.length) {
    return (
      <div className="sh-empty">
        <b>{data.title}에 모을 업무가 아직 없습니다.</b>
        <p>아래에서 적으면 여기에 저절로 모입니다.</p>
        <div><Link className="btn" href="/misc/coop#form">🤝 타부서 업무협조 등록</Link> <Link className="btn" href={`/misc/weekly?w=${data.monday}`}>📓 주간업무일지 쓰기</Link> <Link className="btn" href="/misc/board?tab=work">🗂 데일리 보드 업무·리마인더</Link></div>
      </div>
    );
  }

  return (
    <div className="sh-wrap">
      <div className="sh-bar noprint">
        {dept && <button type="button" className="sh-dtag" onClick={() => setDept("")}>부서: {dept} ✕</button>}
        <span className="sh-seg" role="group" aria-label="출처">
          {([["", "전체"], ["coop", "🤝 협조"], ["week", "📓 주간"], ["proj", "🗂 프로젝트"]] as const).map(([k, l]) => (
            <button key={k} type="button" className={src === k ? "on" : ""} onClick={() => setSrc(k)}>{l} <small>{k ? items.filter((x) => x.src === k).length : items.length}</small></button>
          ))}
        </span>
        <span className="sp" />
        <button type="button" className="btn ghost" onClick={copy}>{copied ? "✓ 복사했어요" : "📋 글로 복사"}</button>
        <PrintButton label="인쇄·PDF" orient="land" />
      </div>

      <section className="sh-brief">
        <h2>{data.title} 업무공유 브리핑 <small>{data.range}{src || dept ? ` · 보기: ${[src && SRC_NAME[src], dept].filter(Boolean).join(" · ")}` : ""}</small></h2>
        <p>공유된 업무 <b>{items.length}건</b> 중 <b>{s.cnt[1]}건 진행 중</b>, 이번 주 <b>{s.done.length}건 완료</b>.
          {" "}기한 지난 일 <b>{s.late.length}건</b>{s.late.length ? `(${s.late.slice(0, 4).map((x) => x.title).join(", ")}${s.late.length > 4 ? " 외" : ""})` : ""},
          {" "}이번 주 마감 <b>{s.dueWeek.length}건</b>.
          {" "}타부서 요청 <b>{s.coops.filter((x) => x.st !== "완료").length}건</b> 열림(회신 대기 {s.coops.filter((x) => x.raw === "회신 대기").length}건).</p>
      </section>

      <div className="sh-grid">
        <div className="sh-main">
          {reminders.length > 0 && (
            <div className="sh-rems">
              {reminders.map((r) => (
                <Link key={r.id} href="/misc/board?tab=work" className="sh-rem">
                  <span className="sh-src rem">{r.pin ? "📌 " : ""}{r.kind}</span> <b>{r.title}</b>
                  <small>{r.from || r.to ? `${md(r.from)} ~ ${md(r.to)} · ` : ""}확인 {r.read}/{r.all}명</small>
                </Link>
              ))}
            </div>
          )}
          <div className="sh-lanes">
            {SHARE_ST.map((st, i) => {
              const l = sorted(shown.filter((x) => x.st === st));
              return (
                <div key={st} className="sh-lane">
                  <h3><i style={{ background: ST_COLOR[i] }} />{st}<span className="n">{l.length}</span></h3>
                  {l.map((x) => (
                    <Link key={x.id} href={x.href} className={`sh-card ${x.src}${x.late ? " late" : ""}`}>
                      <div className="f"><span className={`sh-src ${x.src}`}>{SRC_NAME[x.src]}</span>{x.dept}{x.urgent && " · 🔥"}{x.st === "대기" && <span className="sh-raw">{x.raw}</span>}<span className="r"><Left x={x} /></span></div>
                      <div className="t">{x.title}</div>
                      <div className="f">👤 {x.who || "-"}{x.sub ? ` · ${x.sub}` : ""}</div>
                      {x.src !== "coop" && <Bar pct={x.pct} color={x.late ? "#d92d20" : `var(--sh-${x.src})`} />}
                    </Link>
                  ))}
                  {!l.length && <p className="sh-none">없음</p>}
                </div>
              );
            })}
          </div>
        </div>

        <aside className="sh-side">
          <div className="sh-box">
            <h3>📊 상태</h3>
            <div className="sh-donut">
              <svg width="130" height="130" viewBox="0 0 140 140" aria-hidden>{arcs}
                <text x="70" y="66" textAnchor="middle" fontSize="26" fontWeight="800" fill="#17213a">{items.length}</text>
                <text x="70" y="86" textAnchor="middle" fontSize="11" fill="#667085">공유 업무</text></svg>
              <div className="sh-legend">
                {SHARE_ST.map((st, i) => <span key={st}><i style={{ background: ST_COLOR[i] }} />{st} <b>{s.cnt[i]}</b></span>)}
                <span className="sh-late"><i style={{ background: "#d92d20" }} />기한 지남 <b>{s.late.length}</b></span>
              </div>
            </div>
          </div>

          <div className="sh-box">
            <h3>🤝 부서별 업무협조</h3>
            {s.coopDepts.length ? <>
              <div className="sh-key">{COOP_ST.map((st, i) => <span key={st}><i style={{ background: COOP_COLOR[i] }} />{st}</span>)}</div>
              {s.coopDepts.map((d) => {
                const l = s.coops.filter((x) => x.dept === d);
                return (
                  <div key={d} className="sh-hbar"><b>{d}</b>
                    <div className="sh-stack">{COOP_ST.map((st, i) => { const n = l.filter((x) => x.raw === st).length; return n ? <i key={st} style={{ width: `${(n / coopMax) * 100}%`, background: COOP_COLOR[i] }} title={`${st} ${n}`} /> : null; })}</div>
                    <span>{l.length}건</span></div>
                );
              })}
            </> : <p className="sh-none">이번 주 업무협조가 없습니다. <Link href="/misc/coop#form">등록 ›</Link></p>}
          </div>

          <div className="sh-box">
            <h3>🏢 부서별 현황 <small className="noprint">누르면 칸반 거르기</small></h3>
            <div className="sh-dcs">
              {s.depts.map((d) => {
                const l = items.filter((x) => x.dept === d), o = l.filter((x) => x.st !== "완료"), lt = l.filter((x) => x.late).length;
                const avg = o.length ? Math.round(o.reduce((t, x) => t + x.pct, 0) / o.length) : 100;
                return (
                  <button key={d} type="button" className={`sh-dc${dept === d ? " on" : ""}`} onClick={() => setDept(dept === d ? "" : d)}>
                    <div className="top"><b>{d}</b><small>{l.length}건</small><em className={lt ? "sh-late" : ""}>{avg}%</em></div>
                    <Bar pct={avg} color={lt ? "#d92d20" : "#3182f6"} />
                    <small>진행 {l.filter((x) => x.st === "진행 중").length} · 완료 {l.filter((x) => x.st === "완료").length}{lt ? <> · <span className="sh-late">지연 {lt}</span></> : null}</small>
                    <div className="row">{o.slice(0, 2).map((x) => <span key={x.id} className={`sh-src ${x.src}`}>{x.title.length > 9 ? `${x.title.slice(0, 9)}…` : x.title}</span>)}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
