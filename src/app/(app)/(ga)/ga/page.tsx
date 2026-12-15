/** 01 총무관리 › 총무 홈 (2026-12-15 사용자 결정: 시안 A 벤토 카드 + B의 이번 주 일정·시설점검 이행률·최근 변경).
 *  알약·둥근 모서리·표·도넛·막대·게이지·차량/자산 그림. 숫자는 모두 실제 대장·문서 수발 자료 (lib/총무/home.ts), 없으면 빈 칸 안내. */
import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { addDays } from "@/lib/time";
import { gaHome, type Lane, LANES } from "@/lib/총무/home";
import "../../../ga-home.css";

export const metadata = { title: "총무 홈 · 총무관리 · 통합관리시스템" };

const WD = ["일", "월", "화", "수", "목", "금", "토"];
const dd = (left: number | null) => (left === null ? "확인" : left < 0 ? `${-left}일 지남` : left === 0 ? "오늘" : `D-${left}`);
const tone = (left: number | null) => (left === null ? "n" : left < 0 ? "r" : left <= 7 ? "r" : left <= 30 ? "o" : "b");
const stat = (left: number | null) => (left === null ? "기한 없음" : left < 0 ? "기한 지남" : left <= 7 ? "7일 안" : left <= 30 ? "30일 안" : "여유");
const LANE_TONE: Record<Lane, string> = { admin: "b", deal: "r", fac: "g", wel: "p", buy: "o" };
const DONUT = ["#3182f6", "#12a150", "#f08c00", "#7048e8", "#e84340", "#0ea5b7", "#cfd5de"];
const CAR = ["#3182f6", "#12a150", "#e84340", "#7048e8", "#f08c00"];

function Spark({ v, color }: { v: number[]; color: string }) {
  const mx = Math.max(1, ...v);
  const pts = v.map((n, i) => `${(i / Math.max(1, v.length - 1)) * 100},${28 - (n / mx) * 24}`).join(" ");
  return <svg className="gh-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points={pts} fill="none" stroke={color} strokeWidth="2" /></svg>;
}
function Empty({ text, href, btn }: { text: string; href?: string; btn?: string }) {
  return <div className="gh-empty"><span>{text}</span>{href && <Link href={href} className="gh-ebtn">{btn ?? "등록하러 가기"}</Link>}</div>;
}
function CarPic({ c }: { c: string }) {
  return (
    <svg viewBox="0 0 160 70" aria-hidden="true"><ellipse cx="80" cy="62" rx="64" ry="5" fill="#0002" />
      <path d="M18 48 Q20 30 40 28 L58 14 Q64 10 74 10 H106 Q116 10 122 18 L134 30 Q146 32 146 46 V50 H18z" fill={c} />
      <path d="M62 18 H84 V30 H50z M90 18 H108 L120 30 H90z" fill="#e8f1fe" />
      <circle cx="46" cy="52" r="10" fill="#222" /><circle cx="46" cy="52" r="4" fill="#bbb" /><circle cx="118" cy="52" r="10" fill="#222" /><circle cx="118" cy="52" r="4" fill="#bbb" />
      <rect x="138" y="38" width="8" height="5" rx="2" fill="#ffd66b" /></svg>
  );
}
function AssetPic({ cat }: { cat: string }) {
  const k = /전산/.test(cat) ? "pc" : /사무기기/.test(cat) ? "pr" : /가구/.test(cat) ? "ch" : /가전/.test(cat) ? "ac" : "bx";
  const bg = { pc: "#dfe8fb", pr: "#fff4e0", ch: "#e6f6ec", ac: "#f0ebff", bx: "#f4f6f9" }[k];
  return (
    <svg viewBox="0 0 200 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="90" fill={bg} />
      {k === "pc" && <><rect x="60" y="18" width="80" height="50" rx="4" fill="#17213a" /><rect x="65" y="23" width="70" height="40" fill="#5b8ff9" /><path d="M48 70 H152 L146 78 H54z" fill="#9aa4b8" /></>}
      {k === "pr" && <><rect x="62" y="30" width="76" height="38" rx="6" fill="#667085" /><rect x="74" y="14" width="52" height="20" fill="#fff" stroke="#cfd5de" /><rect x="74" y="58" width="52" height="22" fill="#fff" stroke="#cfd5de" /></>}
      {k === "ch" && <><rect x="80" y="12" width="40" height="36" rx="8" fill="#17213a" /><rect x="74" y="50" width="52" height="10" rx="4" fill="#344054" /><path d="M100 60 V74 M84 80 L100 74 L116 80" stroke="#344054" strokeWidth="4" fill="none" /></>}
      {k === "ac" && <><rect x="82" y="8" width="36" height="76" rx="6" fill="#fff" stroke="#cfd5de" /><rect x="88" y="16" width="24" height="10" rx="2" fill="#7048e8" /></>}
      {k === "bx" && <><path d="M70 30 L100 18 L130 30 V66 L100 78 L70 66z" fill="#c9a26b" /><path d="M70 30 L100 42 L130 30 M100 42 V78" stroke="#9c7a48" strokeWidth="2" fill="none" /></>}
    </svg>
  );
}

export default async function GaHome({ searchParams }: { searchParams: Promise<{ w?: string }> }) {
  await requireAdminPage();
  const w = Math.max(-8, Math.min(8, Math.trunc(Number((await searchParams).w) || 0)));
  const h = await gaHome(w);
  const urgent = h.late + h.soon7;
  const total = h.byKind.reduce((s, k) => s + k.n, 0);
  let acc = 0;
  const donut = h.byKind.slice(0, 6).map((k, i) => { const a = acc; acc += (k.n / Math.max(1, total)) * 100; return `${DONUT[i]} ${a}% ${acc}%`; });
  if (acc < 100) donut.push(`${DONUT[6]} ${acc}% 100%`);
  const mx = Math.max(1, ...h.mailMonths.map((m) => m.in + m.out));
  const rate = h.insp.total ? Math.round((h.insp.done / h.insp.total) * 100) : 0;
  const days = Array.from({ length: 7 }, (_, i) => addDays(h.weekStart, i));

  return (
    <div className="gh">
      <div className="gh-title">
        <div><small>총무관리 › 총무 홈</small><h1>{urgent ? `오늘 챙길 총무 일 ${urgent}건` : "급한 총무 일은 없어요"}</h1></div>
        <div className="gh-pills">
          {h.late > 0 && <span className="gh-pill r">기한 지남 {h.late}</span>}
          <span className="gh-pill o">7일 안 {h.soon7}</span>
          <span className="gh-pill b">기한 있는 일 {h.dues.length}</span>
        </div>
      </div>

      <div className="gh-grid">
        {/* 숫자 카드 4 */}
        <div className="gh-c s3 gh-kpi"><div className="lab">처리 중 공문<span className="ic b">✉</span></div>
          <div className="num">{h.mailsOpen}<small>건</small></div>
          {h.mailNext ? <span className={`gh-pill ${tone(h.mailNext.left)}`}>회신 {dd(h.mailNext.left)}</span> : <span className="gh-pill n">회신 기한 없음</span>}
          <Spark v={h.mailMonths.map((m) => m.in + m.out)} color="#3182f6" /></div>
        <div className="gh-c s3 gh-kpi"><div className="lab">30일 안 기한<span className="ic r">⏰</span></div>
          <div className="num">{h.dues.filter((d) => d.left !== null && d.left <= 30).length}<small>건</small></div>
          {h.dues[0] ? <span className={`gh-pill ${tone(h.dues[0].left)}`}>{h.dues[0].kind} {dd(h.dues[0].left)}</span> : <span className="gh-pill n">없음</span>}</div>
        <div className="gh-c s3 gh-kpi"><div className="lab">전산 요청·장애<span className="ic p">🖥</span></div>
          <div className="num">{h.itOpen}<small>건</small></div><span className={`gh-pill ${h.itOpen ? "o" : "g"}`}>{h.itOpen ? "처리 중" : "모두 처리"}</span>
          <Spark v={h.itMonths} color="#7048e8" /></div>
        <div className="gh-c s3 gh-kpi"><div className="lab">관리 자산<span className="ic g">📦</span></div>
          <div className="num">{h.assets}<small>개</small></div><span className="gh-pill g">비품 + 전산장비</span>
          <Spark v={h.assetMonths} color="#12a150" /></div>

        {/* 이번 주 일정 (시안 B) */}
        <div className="gh-c s12">
          <h3>{w === 0 ? "이번 주 총무 일정" : `${h.weekStart.slice(5).replace("-", "/")} 주 총무 일정`}
            <nav className="gh-seg" aria-label="주 고르기">
              <Link href={`/ga?w=${w - 1}`}>지난주</Link><Link href="/ga" className={w === 0 ? "on" : ""}>이번 주</Link><Link href={`/ga?w=${w + 1}`}>다음 주</Link>
            </nav></h3>
          <div className="gh-week">
            {days.map((d, i) => {
              const evs = h.week.filter((e) => e.day === d);
              return (
                <div key={d} className={`d${d === h.today ? " today" : ""}`}>
                  <b>{+d.slice(8)} {WD[i]}{d === h.today ? " · 오늘" : ""}</b>
                  {evs.map((e, k) => <Link key={k} href={e.href} className={`ev ${LANE_TONE[e.lane]}`} title={e.text}>{e.time && `${e.time} `}{e.text}</Link>)}
                </div>
              );
            })}
          </div>
          <div className="gh-legend">{(Object.keys(LANES) as Lane[]).map((k) => <span key={k} className={`gh-pill ${LANE_TONE[k]}`}>● {LANES[k]}</span>)}</div>
        </div>

        {/* 다가오는 기한 표 */}
        <div className="gh-c s8"><h3>다가오는 기한 <span className="gh-pill n">계약·차량·시설·대외·전산</span></h3>
          {h.dues.length ? (
            <div className="gh-scroll"><table className="gh-t"><thead><tr><th>업무 구분</th><th>내용</th><th>출처</th><th>기한</th><th>상태</th></tr></thead>
              <tbody>{h.dues.map((d, i) => (
                <tr key={i}><td><span className="gh-pill n">{d.kind}</span></td><td><Link href={d.href}>{d.title}</Link></td><td className="mut">{d.sub}</td>
                  <td className={`dday ${tone(d.left)}`}>{dd(d.left)}</td><td><span className={`gh-pill ${tone(d.left)}`}>{stat(d.left)}</span></td></tr>
              ))}</tbody></table></div>
          ) : <Empty text="기한 있는 총무 일이 없어요" />}
        </div>

        {/* 도넛: 업무 구분별 기록 */}
        <div className="gh-c s4"><h3>업무 구분별 기록 <span className="more">대장 + 올해 문서 수발</span></h3>
          {total ? (
            <div className="gh-donut-wrap">
              <div className="gh-donut" style={{ background: `conic-gradient(${donut.join(",")})` }}><div><span>합계<b>{total}</b>건</span></div></div>
              <div className="gh-leg">{h.byKind.slice(0, 6).map((k, i) => <span key={k.kind}><i style={{ background: DONUT[i] }} />{k.kind}<em>{k.n}</em></span>)}
                {h.byKind.length > 6 && <span><i style={{ background: DONUT[6] }} />그 밖<em>{h.byKind.slice(6).reduce((s, k) => s + k.n, 0)}</em></span>}</div>
            </div>
          ) : <Empty text="아직 쌓인 총무 기록이 없어요" />}
        </div>

        {/* 막대: 월별 문서 수발 */}
        <div className="gh-c s5"><h3>월별 문서 수발 <span className="more"><span className="gh-dot b" />수신 <span className="gh-dot o" />발신</span></h3>
          <div className="gh-bars">{h.mailMonths.map((m, i) => (
            <div key={m.m} title={`${m.m} 수신 ${m.in} · 발신 ${m.out}`}><b>{m.in + m.out}</b>
              <span className="stk" style={{ height: `${((m.in + m.out) / mx) * 100}%` }}><i className="o" style={{ flex: m.out }} /><i className={i === 5 ? "r" : "b"} style={{ flex: m.in }} /></span>
              {+m.m.slice(5)}월</div>
          ))}</div></div>

        {/* 차량 */}
        <div className="gh-c s7"><h3>법인차량 <Link className="more" href="/ga/b/drivelog">운행일지 ›</Link></h3>
          {h.cars.length ? <div className="gh-cars">{h.cars.slice(0, 3).map((c, i) => {
            const near = [c.ins, c.insp].filter((x): x is number => x !== null).sort((a, b) => a - b)[0] ?? null;
            const lab = near === null ? "만기 미입력" : near === c.insp ? `검사 ${dd(c.insp)}` : `보험 ${dd(c.ins)}`;
            return <Link key={c.plate} href={c.href} className="car"><CarPic c={CAR[i % CAR.length]} /><b>{c.plate}</b><small>{c.model}{c.km ? ` · 이번 달 ${c.km.toLocaleString()}km` : ""}</small><span className={`gh-pill ${tone(near)}`}>{lab}</span></Link>;
          })}</div> : <Empty text="등록된 법인차량이 없어요" href="/ga/b/vehicles" btn="차량 등록" />}
        </div>

        {/* 자산 */}
        <div className="gh-c s8"><h3>자산 · 최근 등록 <Link className="more" href="/ga/b/fixtures">비품관리대장 ›</Link></h3>
          {h.recentAssets.length ? <div className="gh-ph">{h.recentAssets.map((a, i) => (
            <Link key={i} href={a.href}><figure><AssetPic cat={a.cat} /><figcaption><b>{a.name}</b>{a.sub || a.cat}
              {a.status && <div><span className={`gh-pill ${a.status === "사용 중" ? "g" : a.status === "수리 중" ? "o" : "n"}`}>{a.status}</span></div>}</figcaption></figure></Link>
          ))}</div> : <Empty text="등록된 자산이 없어요" href="/ga/b/fixtures" btn="자산 등록" />}
        </div>

        {/* 오늘 방문객 */}
        <div className="gh-c s4"><h3>오늘 방문객 <Link className="more" href="/it/b/visitors">방문자 관리대장 ›</Link></h3>
          {h.visitorsToday.length ? h.visitorsToday.map((v, i) => (
            <div key={i} className="gh-row"><span className="av" style={{ background: CAR[i % CAR.length] }}>{(v.org || v.name).slice(0, 2)}</span>
              <div className="t">{v.org ? `${v.org} ` : ""}{v.name}<small>{[v.time, v.purpose].filter(Boolean).join(" · ")}</small></div></div>
          )) : <Empty text="오늘 오는 손님이 없어요" />}
        </div>

        {/* 시설점검 이행률 (시안 B) */}
        <div className="gh-c s4"><h3>시설점검 이행률 <Link className="more" href="/ehs/b/inspections">점검 기록 ›</Link></h3>
          {h.insp.total ? <>
            <div className="gh-gauge" style={{ background: `conic-gradient(from 270deg,#12a150 0 ${rate * 1.8}deg,#e3e8ef ${rate * 1.8}deg 180deg,transparent 180deg)` }} />
            <div className="gh-gnum">{rate}%</div><p className="gh-gsub">이번 달 {h.insp.total}건 중 {h.insp.done}건 적합·조치 완료</p>
          </> : <Empty text="이번 달 점검 기록이 아직 없어요" href="/ehs/b/inspections" btn="점검 기록" />}
          {h.insp.open.map((o, i) => (
            <Link key={i} href={o.href} className="gh-row"><div className="t">{o.target}<small>{o.sub}</small></div><span className={`gh-pill ${o.left === null ? "r" : tone(o.left)}`}>{o.left === null ? "조치 필요" : dd(o.left)}</span></Link>
          ))}
        </div>

        {/* 최근 변경 타임라인 (시안 B) */}
        <div className="gh-c s4"><h3>최근 변경 <span className="more">타임라인</span></h3>
          {h.changes.length ? <div className="gh-tl">{h.changes.map((c, i) => (
            <Link key={i} href={c.href} className={LANE_TONE[c.lane]}><b>{c.text}</b><small>{c.sub} · {c.day === h.today ? "오늘" : c.day === addDays(h.today, -1) ? "어제" : `${+c.day.slice(5, 7)}/${+c.day.slice(8)}`}</small></Link>
          ))}</div> : <Empty text="최근 기록이 없어요" />}
        </div>
      </div>
    </div>
  );
}
