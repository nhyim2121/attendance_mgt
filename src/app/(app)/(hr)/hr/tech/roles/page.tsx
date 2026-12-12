/** 기술자·자격증 › 선임 현황: 대장에서 '선임'을 고른 자격증을 자리별로. 퇴사자가 맡던 자리는 빈 자리, 보수교육 D-day. 관리자만. */
import Link from "next/link";
import PageHead from "@/components/대시/PageHead";
import PrintButton from "@/components/PrintButton";
import TechTabs, { dday, ddayCls, ddayText, dot } from "@/components/인사노무/tech/TechTabs";
import { requireAdminPage } from "@/lib/auth";
import { loadTech, ROLE_INFO } from "@/lib/인사노무/techData";
import { todayKst } from "@/lib/time";

export const metadata = { title: "선임 현황 · 통합관리시스템" };

export default async function TechRoles() {
  await requireAdminPage();
  const today = todayKst();
  const { roleRows, req } = await loadTech(today);
  const order = Object.keys(ROLE_INFO);
  const roles = [...new Set([...roleRows.map((r) => r.role)])].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  const vacant = roleRows.filter((r) => !r.active);
  const soon = roleRows.filter((r) => r.active && (dday(r.renew, today) ?? 999) <= 90);
  const short = roles.map((role) => ({ role, need: ROLE_INFO[role]?.need ?? 0, n: roleRows.filter((r) => r.role === role && r.active).length })).filter((x) => x.need && x.n < x.need);

  return (
    <div className="hp tk print-fill">
      <PageHead href="/hr/tech/roles"><PrintButton /></PageHead>
      <TechTabs at="/hr/tech/roles" />

      <div className="hp-bar">
        <p className="tk-cap" style={{ margin: 0 }}>선임 자리 {roles.length}곳 · 선임 {roleRows.filter((r) => r.active).length}건 · 빈 자리 {vacant.length} · 90일 안 교육 {soon.length}건</p>
        <span className="sp" />
        <Link className="hp-btn pri noprint" href="/hr/b/licenses#form">+ 선임 적기·바꾸기</Link>
      </div>

      {(vacant.length > 0 || short.length > 0 || soon.length > 0) && (
        <div className="hp-card tk-fix">
          <h3>확인할 것</h3>
          <ul>
            {vacant.map((v) => <li key={v.id}><b>{v.role}</b> — 맡던 {v.emp} 퇴사, 다시 선임·신고 (<Link href={`/hr/b/licenses?edit=${v.id}#form`}>대장에서 정리</Link>)</li>)}
            {short.map((s) => <li key={s.role}><b>{s.role}</b> — 필요 {s.need}명 중 {s.n}명</li>)}
            {soon.map((s) => <li key={s.id}>{s.emp} {s.role} 보수교육·갱신 {ddayText(dday(s.renew, today))} ({dot(s.renew)})</li>)}
          </ul>
        </div>
      )}

      <div className="hp-card" style={{ overflowX: "auto" }}>
        {roleRows.length === 0 ? <p className="muted" style={{ margin: 0 }}>대장에 선임이 적힌 자격증이 없습니다. <Link href="/hr/b/licenses#form">자격증 적기</Link>에서 &lsquo;선임&rsquo;을 골라 주세요.</p> : (
          <table className="tk-t" style={{ minWidth: 900 }}>
            <thead><tr><th style={{ width: "18%" }}>선임 자리</th><th style={{ width: "17%" }}>근거 · 교육 주기</th><th style={{ width: "14%" }}>담당</th><th style={{ width: "17%" }}>자격</th><th style={{ width: "10%" }}>취득일</th><th style={{ width: "12%" }}>교육·갱신 기한</th><th style={{ width: "12%" }}>상태</th></tr></thead>
            <tbody>{roles.flatMap((role) => roleRows.filter((r) => r.role === role).map((r, i) => {
              const n = dday(r.renew, today);
              const info = ROLE_INFO[role];
              return (
                <tr key={r.id}>
                  <th>{i === 0 ? role : ""}{i === 0 && info?.need ? <small className="tk-sub">필요 {info.need}명</small> : null}</th>
                  <td>{i === 0 ? <>{info?.law ?? "-"}{info?.cycle && <small className="tk-sub">{info.cycle}</small>}</> : ""}</td>
                  <td className={r.active ? undefined : "tk-red"}><Link href={`/hr/b/licenses?edit=${r.id}#form`}>{r.emp}</Link><small className="tk-sub">{r.active ? `${r.dept} ${r.rank}` : "퇴사"}</small></td>
                  <td>{r.cert}</td><td>{dot(r.got) || "-"}</td>
                  <td className={ddayCls(n) ? `tk-${ddayCls(n)}` : undefined}>{dot(r.renew) || "-"}{n !== null && <small className="tk-sub">{ddayText(n)}</small>}</td>
                  <td>{!r.active ? <span className="tk-s bad">빈 자리</span> : n !== null && n <= 90 ? <span className={`tk-s ${ddayCls(n)}`}>교육 {ddayText(n)}</span> : <span className="tk-s">선임 중</span>}</td>
                </tr>
              );
            }))}</tbody>
          </table>
        )}
      </div>

      <div className="hp-card">
        <h3>업종 등록 기술인력 <small>법령 기준으로 계산한 충족 여부 · 실제 등록 명단은 대장의 선임(전기공사기술자·소방기술자)으로 관리</small><Link className="r noprint" href="/hr/tech/grade">업종별 기술자 →</Link></h3>
        <table className="tk-t">
          <thead><tr><th style={{ width: "34%" }}>기준</th><th style={{ width: "8%" }} className="num">필요</th><th>해당자</th><th style={{ width: "9%" }}>판정</th></tr></thead>
          <tbody>{(["elec", "mech", "fire"] as const).flatMap((f) => req[f].map((x) => (
            <tr key={`${f}${x.label}`}><th>{x.label}</th><td className="num">{x.need}명</td><td>{x.who.join(", ") || <span className="muted">없음</span>}{x.note && <small className="tk-sub">{x.note}</small>}</td>
              <td>{x.ok ? <span className="tk-s">충족</span> : <span className="tk-s bad">미달</span>}</td></tr>
          )))}</tbody>
        </table>
      </div>
    </div>
  );
}
