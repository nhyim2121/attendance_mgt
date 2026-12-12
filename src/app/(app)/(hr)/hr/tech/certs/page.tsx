/** 기술자·자격증 › 자격증 현황: 사람별 / 자격증별. 관리자만. */
import Link from "next/link";
import PageHead from "@/components/대시/PageHead";
import PrintButton from "@/components/PrintButton";
import TechTabs, { dot } from "@/components/인사노무/tech/TechTabs";
import { requireAdminPage } from "@/lib/auth";
import { sortDepts } from "@/lib/인사노무/hrPeople";
import { loadTech } from "@/lib/인사노무/techData";
import { certLv, type Field } from "@/lib/인사노무/techRules";
import { todayKst } from "@/lib/time";

export const metadata = { title: "자격증 현황 · 통합관리시스템" };
const FN: Record<Field, string> = { elec: "전기", mech: "기계설비", fire: "소방" };

export default async function TechCerts({ searchParams }: { searchParams: Promise<{ view?: string; dept?: string; q?: string; all?: string }> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const today = todayKst();
  const { rows, left } = await loadTech(today);
  const view = sp.view === "cert" ? "cert" : "person";
  const q = (sp.q ?? "").trim();
  const dept = sp.dept ?? "";
  const depts = sortDepts(rows.map((r) => r.dept));
  const shown = rows.filter((r) => (!dept || r.dept === dept) && (sp.all || r.certs.length) && (!q || r.name.includes(q) || r.certs.some((c) => c.name.includes(q))));
  const byCert = new Map<string, { name: string; who: { emp: string; dept: string; got: string }[] }>();
  for (const r of rows.filter((x) => !dept || x.dept === dept)) for (const c of r.certs) {
    const k = c.name.replace(/\s/g, "");
    const it = byCert.get(k) ?? { name: c.name, who: [] };
    it.who.push({ emp: r.name, dept: r.dept, got: c.got });
    byCert.set(k, it);
  }
  const certs = [...byCert.values()].filter((c) => !q || c.name.includes(q) || c.who.some((w) => w.emp.includes(q))).sort((a, b) => b.who.length - a.who.length || a.name.localeCompare(b.name));
  const lv = ["기술사", "기능장", "기사", "산업기사", "기능사"].map((l) => ({ l, n: rows.reduce((t, r) => t + r.certs.filter((c) => certLv(c.name) === l).length, 0) }));
  const other = rows.reduce((t, r) => t + r.certs.filter((c) => !certLv(c.name)).length, 0);
  const qsv = (v: string) => `?${new URLSearchParams({ ...(v ? { view: v } : {}), ...(dept ? { dept } : {}), ...(q ? { q } : {}), ...(sp.all ? { all: "1" } : {}) }).toString()}`;

  return (
    <div className="hp tk print-fill">
      <PageHead href="/hr/tech/certs">
        <PrintButton />
      </PageHead>
      <TechTabs at="/hr/tech/certs" />

      <form className="hp-bar noprint" method="get">
        <div className="tk-seg" role="group" aria-label="보기">
          <Link className={view === "person" ? "on" : undefined} href={qsv("")}>사람별</Link>
          <Link className={view === "cert" ? "on" : undefined} href={qsv("cert")}>자격증별</Link>
        </div>
        {view === "cert" && <input type="hidden" name="view" value="cert" />}
        <label className="tk-lab">부서
          <select name="dept" defaultValue={dept} className="hp-inp"><option value="">전체</option>{depts.map((d) => <option key={d}>{d}</option>)}</select></label>
        {view === "person" && <label className="tk-lab"><input type="checkbox" name="all" value="1" defaultChecked={!!sp.all} /> 자격증 없는 사람도</label>}
        <input type="search" name="q" defaultValue={q} placeholder="이름·자격증 찾기" aria-label="이름·자격증 찾기" className="hp-inp" />
        <button className="hp-btn">보기</button>
        <span className="sp" />
        <Link className="hp-btn pri" href="/hr/b/licenses#form">+ 자격증 적기</Link>
      </form>

      <section className="tk-cols wide">
        <div className="hp-card" style={{ overflowX: "auto" }}>
          {view === "person" ? (
            <table className="tk-t">
              <thead><tr><th style={{ width: "12%" }}>이름</th><th style={{ width: "13%" }}>부서·직급</th><th>자격증 (취득일)</th><th style={{ width: "17%" }}>업종 등급</th><th style={{ width: "16%" }}>선임</th></tr></thead>
              <tbody>{shown.map((r) => (
                <tr key={r.name}>
                  <th><Link href={`/hr/tech/grade#p-${encodeURIComponent(r.name)}`}>{r.name}</Link></th>
                  <td>{r.dept}<small className="tk-sub">{r.rank}</small></td>
                  <td><div className="tk-chips">{r.certs.length ? r.certs.map((c) => (
                    <Link key={c.id} href={`/hr/b/licenses?edit=${c.id}#form`} className={`tk-chip${c.got ? "" : " miss"}${c.fields.length ? " rel" : ""}`} title={c.fields.map((f) => FN[f]).join("·") || "업종 무관"}>
                      {c.name}<i>{c.got ? c.got.slice(0, 4) : "취득일 없음"}</i></Link>
                  )) : <span className="muted">없음</span>}</div></td>
                  <td className="tk-gr">
                    {r.elec.grade && <span>전기 <b>{r.elec.grade}</b></span>}
                    {r.fire.grade && <span>소방 <b>{r.fire.grade}</b></span>}
                    {(r.mech.core.length > 0 || r.mech.rel.length > 0) && <span>기계설비 <b>{r.mech.core.length ? "산업기사↑" : "기능사"}</b></span>}
                    {!r.elec.grade && !r.fire.grade && !r.mech.core.length && !r.mech.rel.length && <span className="muted">-</span>}
                  </td>
                  <td>{r.roles.map((x) => x.role).join(", ") || <span className="muted">-</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          ) : (
            <table className="tk-t">
              <thead><tr><th style={{ width: "26%" }}>자격증</th><th style={{ width: "10%" }}>수준</th><th style={{ width: "8%" }} className="num">인원</th><th>보유자 (취득일)</th></tr></thead>
              <tbody>{certs.map((c) => (
                <tr key={c.name}><th>{c.name}</th><td>{certLv(c.name) || "기타"}</td><td className="num">{c.who.length}</td>
                  <td>{c.who.map((w) => `${w.emp}${w.got ? ` (${dot(w.got)})` : ""}`).join(", ")}</td></tr>
              ))}</tbody>
            </table>
          )}
          <p className="tk-cap">{view === "person" ? `${shown.length}명` : `${certs.length}종`} · 파란 테두리 = 등록 업종(전기·기계설비·가스·소방) 관련 자격, 빨간 칩 = 취득일이 없어 경력을 못 셈. 칩을 누르면 대장에서 고칩니다.</p>
        </div>

        <aside className="tk-side">
          <div className="hp-card">
            <h3>자격 수준</h3>
            <div className="tk-mini">{lv.map((x) => <div key={x.l}><small>{x.l}</small><b>{x.n}</b></div>)}<div><small>면허·기타</small><b>{other}</b></div></div>
          </div>
          <div className="hp-card">
            <h3>많이 가진 자격증</h3>
            <table className="tk-t"><tbody>{certs.slice(0, 8).map((c) => <tr key={c.name}><th>{c.name}</th><td className="num">{c.who.length}명</td></tr>)}</tbody></table>
          </div>
          {left.length > 0 && (
            <div className="hp-card tk-fix">
              <h3>퇴사자 자격증 <small>{left.length}명</small></h3>
              <p className="tk-cap" style={{ margin: 0 }}>{left.map((r) => `${r.name}(${r.certs.length})`).join(", ")} — 대장에 남아 있지만 집계에서는 뺍니다.</p>
            </div>
          )}
        </aside>
      </section>
    </div>
  );
}
