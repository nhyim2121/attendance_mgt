/** 인사관리 › 기술자·자격증 관리 홈 (2026-12-12): 자격증 보유, 업종별(전기공사·기계설비·가스·소방) 기술자와 등록기준, 법정 선임, 만기·보수교육. 관리자만. */
import Link from "next/link";
import PageHead from "@/components/대시/PageHead";
import TechTabs, { dday, ddayCls, ddayText, dot } from "@/components/인사노무/tech/TechTabs";
import { requireAdminPage } from "@/lib/auth";
import { sortDepts } from "@/lib/인사노무/hrPeople";
import { loadTech } from "@/lib/인사노무/techData";
import { FIELDS, GRADE4 } from "@/lib/인사노무/techRules";
import { todayKst } from "@/lib/time";

export const metadata = { title: "기술자·자격증 관리 · 통합관리시스템" };

export default async function TechHome() {
  await requireAdminPage();
  const today = todayKst();
  const { rows, left, req, roleRows } = await loadTech(today);
  const holders = rows.filter((r) => r.certs.length);
  const certN = holders.reduce((t, r) => t + r.certs.length, 0);
  const vacant = roleRows.filter((r) => !r.active);
  const due = rows.flatMap((r) => r.certs.filter((c) => c.renew).map((c) => ({ emp: r.name, cert: c.name, role: c.role, renew: c.renew, n: dday(c.renew, today)! })))
    .filter((x) => x.n <= 90).sort((a, b) => a.n - b.n);
  const fieldOk = FIELDS.map((f) => ({ ...f, reqs: req[f.key], ok: req[f.key].every((x) => x.ok) }));
  // 계산 등급이 없으면 수첩 등급(공식)으로
  const eff = (r: (typeof rows)[number], k: "elec" | "fire") => r[k].grade || ((GRADE4 as readonly string[]).includes(r.book[k]) ? r.book[k] : "");
  const dist = (k: "elec" | "fire") => GRADE4.map((g) => ({ g, n: rows.filter((r) => eff(r, k) === g).length }));
  const mechN = rows.filter((r) => r.mech.core.length || r.mech.rel.length || r.mech.cm).length;
  const depts = sortDepts(rows.map((r) => r.dept)).map((d) => {
    const rs = rows.filter((r) => r.dept === d);
    return { d, n: rs.length, h: rs.filter((r) => r.certs.length).length, c: rs.reduce((t, r) => t + r.certs.length, 0) };
  });
  const fix = [
    ...rows.flatMap((r) => r.certs.filter((c) => !c.got).map((c) => ({ text: `${r.name} ${c.name} 취득일 없음`, href: `/hr/b/licenses?edit=${c.id}#form` }))),
    ...rows.filter((r) => r.certs.length && r.edu && !r.grad).map((r) => ({ text: `${r.name} 졸업일 없음 (학력·경력 기준 계산 불가)`, href: `/hr/tech/grade#p-${encodeURIComponent(r.name)}` })),
    ...left.filter((r) => r.roles.length).map((r) => ({ text: `퇴사자 ${r.name} 선임 ${r.roles.map((x) => x.role).join(", ")} 정리 필요`, href: "/hr/tech/roles" })),
  ];

  return (
    <div className="hp tk">
      <PageHead href="/hr/tech" />
      <TechTabs at="/hr/tech" />

      <section className="hp-kpis">
        <div className="hp-card hp-kpi"><span className="l">자격증 보유 인원</span><b className="tk-big">{holders.length}<small> / {rows.length}명</small></b>
          <small className="muted">재직자의 {rows.length ? Math.round((holders.length / rows.length) * 100) : 0}%</small></div>
        <div className="hp-card hp-kpi"><span className="l">보유 자격증</span><b className="tk-big">{certN}<small>건</small></b><small className="muted">재직자 기준 · 선임 {roleRows.filter((r) => r.active).length}건</small></div>
        {fieldOk.map((f) => (
          <Link key={f.key} href={`/hr/tech/grade?f=${f.key}`} className={`hp-card hp-kpi tk-link${f.ok ? "" : " tk-ng"}`}>
            <span className="l">{f.name}</span>
            <b className="tk-big" style={{ fontSize: 22 }}>{f.ok ? "등록기준 충족" : "기준 미달"}</b>
            <small className={f.ok ? "muted" : "tk-red"}>{f.reqs.filter((x) => !x.ok).map((x) => x.label.split(":")[0]).join(" · ") || f.reqs.map((x) => `${x.who.length}명`).join(" · ")}</small>
          </Link>
        ))}
        <Link href="/hr/tech/roles" className={`hp-card hp-kpi tk-link${vacant.length ? " tk-ng" : ""}`}><span className="l">선임 빈 자리</span><b className="tk-big">{vacant.length}<small>곳</small></b>
          <small className={vacant.length ? "tk-red" : "muted"}>{vacant.length ? vacant.map((v) => v.role).join(" · ") : "퇴사로 빈 자리 없음"}</small></Link>
        <div className={`hp-card hp-kpi${due.some((d) => d.n <= 30) ? " tk-ng" : ""}`}><span className="l">90일 안 만기·교육</span><b className="tk-big">{due.length}<small>건</small></b>
          <small className="muted">30일 안 {due.filter((d) => d.n <= 30).length}건</small></div>
      </section>

      <section className="tk-cols">
        <div className="hp-card">
          <h3>업종별 기술자 <small>법령 기준 자동 계산 · 기준일 {dot(today)}</small><Link className="r" href="/hr/tech/grade">자세히 →</Link></h3>
          <table className="tk-t">
            <thead><tr><th>업종</th>{GRADE4.map((g) => <th key={g} className="num">{g}</th>)}<th>등록기준</th></tr></thead>
            <tbody>
              <tr><th><Link href="/hr/tech/grade?f=elec">전기공사기술자</Link></th>{dist("elec").map((x) => <td key={x.g} className="num">{x.n || "-"}</td>)}<td><Ok ok={fieldOk[0].ok} /></td></tr>
              <tr><th><Link href="/hr/tech/grade?f=fire">소방기술자</Link></th>{dist("fire").map((x) => <td key={x.g} className="num">{x.n || "-"}</td>)}<td><Ok ok={fieldOk[2].ok} /></td></tr>
              <tr><th><Link href="/hr/tech/grade?f=mech">기계설비·가스</Link></th><td colSpan={4} className="muted">관련 자격·건설기술인 {mechN}명 (등급 없음, 인원 기준)</td><td><Ok ok={fieldOk[1].ok} /></td></tr>
            </tbody>
          </table>
          <p className="tk-cap">등급은 자격증 취득일·졸업일과 그 업종 관련 경력으로 계산하고, 계산이 안 되면 대장의 경력수첩 등급을 씁니다. 실제 등급은 협회 경력수첩이 기준이며, 양성교육 이수는 사람별로 체크합니다.</p>
        </div>

        <div className="hp-card">
          <h3>다가오는 만기·보수교육 <small>대장의 &lsquo;보수교육·갱신 기한&rsquo; 90일 안</small></h3>
          {due.length === 0 ? <p className="muted" style={{ margin: 0 }}>90일 안에 돌아오는 기한이 없습니다.</p> : (
            <ul className="tk-due">{due.slice(0, 8).map((d, i) => (
              <li key={i}><b className={ddayCls(d.n)}>{ddayText(d.n)}</b><span>{d.emp} · {d.role || d.cert}<small>{dot(d.renew)}{d.role ? ` · ${d.cert}` : ""}</small></span></li>
            ))}</ul>
          )}
        </div>
      </section>

      <section className="tk-cols">
        <div className="hp-card">
          <h3>법정 선임 현황<Link className="r" href="/hr/tech/roles">전체 보기 →</Link></h3>
          {roleRows.length === 0 ? <p className="muted" style={{ margin: 0 }}>대장에 선임이 적힌 자격증이 없습니다. <Link href="/hr/b/licenses#form">자격증 적기</Link>에서 &lsquo;선임&rsquo;을 골라 주세요.</p> : (
            <table className="tk-t">
              <thead><tr><th>선임 자리</th><th>담당</th><th>자격</th><th>상태</th></tr></thead>
              <tbody>{roleRows.slice(0, 8).map((r) => {
                const n = dday(r.renew, today);
                return (
                  <tr key={r.id}><th>{r.role}</th><td className={r.active ? undefined : "tk-red"}>{r.emp}{r.active ? "" : " (퇴사)"}</td><td>{r.cert}</td>
                    <td>{!r.active ? <span className="tk-s bad">빈 자리</span> : n !== null && n <= 90 ? <span className={`tk-s ${ddayCls(n)}`}>교육 {ddayText(n)}</span> : <span className="tk-s">선임 중</span>}</td></tr>
                );
              })}</tbody>
            </table>
          )}
        </div>
        <div className="hp-card">
          <h3>부서별 자격 보유</h3>
          <table className="tk-t">
            <thead><tr><th>부서</th><th className="num">재직</th><th className="num">보유 인원</th><th className="num">자격증</th></tr></thead>
            <tbody>{depts.map((d) => <tr key={d.d}><th>{d.d}</th><td className="num">{d.n}</td><td className="num">{d.h}</td><td className="num">{d.c}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      {fix.length > 0 && (
        <div className="hp-card tk-fix">
          <h3>고칠 것 <small>{fix.length}건</small></h3>
          <ul>{fix.slice(0, 12).map((f, i) => <li key={i}><Link href={f.href}>{f.text}</Link></li>)}</ul>
        </div>
      )}
    </div>
  );
}

function Ok({ ok }: { ok: boolean }) {
  return ok ? <span className="tk-s">충족</span> : <span className="tk-s bad">미달</span>;
}
