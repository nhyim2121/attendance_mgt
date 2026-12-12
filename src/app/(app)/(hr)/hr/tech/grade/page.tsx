/** 기술자·자격증 › 업종별 기술자: 전기공사업 · 기계설비·가스공사업 · 소방시설공사업(전문)의 기술자 등급(자격·학력·경력)과 등록기준. 관리자만.
 *  기준은 lib/인사노무/techRules.ts, 사람별 졸업일·관련학과·경력 인정은 settings 'tech_people' (아래 '사람별 학력·경력'에서 저장). */
import Link from "next/link";
import PageHead from "@/components/대시/PageHead";
import PrintButton from "@/components/PrintButton";
import TechTabs, { dot } from "@/components/인사노무/tech/TechTabs";
import { requireAdminPage } from "@/lib/auth";
import { loadTech, type TechRow } from "@/lib/인사노무/techData";
import { type Field, FIELDS, GRADE4, guessElecMajor, guessFireMajor, ymText } from "@/lib/인사노무/techRules";
import { todayKst } from "@/lib/time";
import { saveTechPerson } from "../actions";

export const metadata = { title: "업종별 기술자 · 통합관리시스템" };
const FM: Record<string, string> = { both: "소방(기계·전기)", mech: "기계 분야", elec: "전기 분야", none: "관련 아님" };

export default async function TechGrade({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const f: Field = sp.f === "fire" || sp.f === "mech" ? sp.f : "elec";
  const today = todayKst();
  const { rows, req } = await loadTech(today);
  const meta = FIELDS.find((x) => x.key === f)!;
  const rel = (r: TechRow) => f === "elec" ? !!r.elec.grade || !!r.book.elec || r.certs.some((c) => c.fields.includes("elec")) || r.months.elec > 0
    : f === "fire" ? !!r.fire.grade || !!r.book.fire || r.fireAssist.ok || r.certs.some((c) => c.fields.includes("fire"))
      : r.mech.core.length > 0 || r.mech.rel.length > 0 || !!r.mech.cm || r.mech.gas.hi || r.mech.gas.mid || r.mech.gas.low;
  const gi = (g: string) => (g ? GRADE4.indexOf(g as never) : 9);
  const list = rows.filter(rel).sort((a, b) => f === "mech" ? (b.mech.core.length - a.mech.core.length) || a.name.localeCompare(b.name) : gi(a[f].grade) - gi(b[f].grade) || a.name.localeCompare(b.name));
  const reqs = req[f];

  return (
    <div className="hp tk print-fill">
      <PageHead href="/hr/tech/grade"><PrintButton /></PageHead>
      <TechTabs at="/hr/tech/grade" />

      <div className="tk-seg noprint" role="group" aria-label="업종">
        {FIELDS.map((x) => <Link key={x.key} href={`?f=${x.key}`} className={x.key === f ? "on" : undefined}>{x.name}</Link>)}
      </div>

      <div className={`hp-card${reqs.every((x) => x.ok) ? "" : " tk-ng"}`}>
        <h3>{meta.name} 등록기준 <small>{meta.law} · 기준일 {dot(today)}</small>
          <span className="r">{reqs.every((x) => x.ok) ? <span className="tk-s">충족</span> : <span className="tk-s bad">미달</span>}</span></h3>
        <table className="tk-t">
          <thead><tr><th style={{ width: "40%" }}>기준</th><th style={{ width: "8%" }} className="num">필요</th><th>해당자</th><th style={{ width: "8%" }}>판정</th></tr></thead>
          <tbody>{reqs.map((x) => (
            <tr key={x.label}><th>{x.label}</th><td className="num">{x.need}명</td><td>{x.who.join(", ") || <span className="muted">없음</span>}{x.note && <small className="tk-sub">{x.note}</small>}</td>
              <td>{x.ok ? <span className="tk-s">충족</span> : <span className="tk-s bad">미달</span>}</td></tr>
          ))}</tbody>
        </table>
      </div>

      <div className="hp-card" style={{ overflowX: "auto" }}>
        <h3>{f === "elec" ? "전기공사기술자 등급" : f === "fire" ? "소방기술자 등급 (기계·전기 분야)" : "기계설비·가스 기술인력"} <small>{list.length}명</small></h3>
        {f === "mech" ? (
          <table className="tk-t" style={{ minWidth: 900 }}>
            <thead><tr><th style={{ width: "11%" }}>이름</th><th style={{ width: "11%" }}>부서</th><th style={{ width: "22%" }}>기계설비 산업기사 이상</th><th style={{ width: "18%" }}>기계설비 기능사</th><th style={{ width: "13%" }}>건설기술인</th><th>가스(제1종) 칸</th><th style={{ width: "10%" }}>가스 실무</th></tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r.name}><th>{r.name}</th><td>{r.dept}<small className="tk-sub">{r.rank}</small></td>
                <td>{r.mech.core.join(", ") || "-"}</td><td>{r.mech.rel.join(", ") || "-"}</td><td>{r.mech.cm || "-"}</td>
                <td>{[r.mech.gas.hi && "① 가스산업기사↑", r.mech.gas.mid && "② 용접산기·가스기능사↑", r.mech.gas.low && "③ 용접·배관기능사↑"].filter(Boolean).join(" · ") || "-"}</td>
                <td>{ymText(r.months.gas)}</td></tr>
            ))}</tbody>
          </table>
        ) : (
          <table className="tk-t" style={{ minWidth: 960 }}>
            <thead><tr><th style={{ width: "10%" }}>이름</th><th style={{ width: "10%" }}>부서</th><th style={{ width: "15%" }}>학력 · 전공</th><th style={{ width: "20%" }}>관련 자격 (취득일)</th><th style={{ width: "10%" }}>관련 경력</th>
              <th style={{ width: "8%" }}>계산 등급</th><th style={{ width: "8%" }}>수첩 (공식)</th><th>근거</th>{f === "fire" && <th style={{ width: "9%" }}>보조인력</th>}</tr></thead>
            <tbody>{list.map((r) => {
              const g = r[f];
              const cs = r.certs.filter((c) => c.fields.includes(f));
              return (
                <tr key={r.name}>
                  <th><a href={`#p-${encodeURIComponent(r.name)}`}>{r.name}</a></th>
                  <td>{r.dept}<small className="tk-sub">{r.rank}</small></td>
                  <td>{r.edu || "-"}{r.major && ` · ${r.major}`}<small className="tk-sub">{r.grad ? `졸업 ${dot(r.grad)}` : r.edu ? "졸업일 없음" : ""}</small></td>
                  <td>{cs.map((c) => `${c.name}${c.got ? ` (${dot(c.got)})` : " (취득일 없음)"}`).join(", ") || <span className="muted">-</span>}</td>
                  <td>{ymText(r.months[f])}</td>
                  <td>{g.grade ? <b className={`tk-g g${gi(g.grade)}`}>{g.grade}</b> : <span className="muted">해당 없음</span>}</td>
                  <td>{r.book[f] ? <b>{r.book[f]}</b> : <span className="muted">-</span>}</td>
                  <td>{f === "fire" && g.sub ? <>{g.sub.mech && <span>기계 {g.sub.mech} · {g.sub.mechWhy}<br /></span>}{g.sub.elec && <span>전기 {g.sub.elec} · {g.sub.elecWhy}</span>}{!g.sub.mech && !g.sub.elec && "-"}</> : g.why || "-"}
                    {g.need && <small className="tk-sub tk-red">{g.need}</small>}</td>
                  {f === "fire" && <td>{r.fireAssist.ok ? <span title={r.fireAssist.why}>가능<small className="tk-sub">{r.fireAssist.why}</small></span> : "-"}</td>}
                </tr>
              );
            })}</tbody>
          </table>
        )}
        <p className="tk-cap">수첩 (공식) = 대장의 &lsquo;전기공사기술자 경력수첩&rsquo;·&lsquo;소방기술인정자격수첩&rsquo; 줄(또는 해당 선임)의 등급 칸 · 계산 등급과 다르면 수첩이 기준이며, 계산 등급이 더 높으면 등급 변경 신청을 검토할 수 있습니다.
          관련 경력 = 이 업종 관련 업무로 인정한 당사 근무(아래에서 사람별로 고름) + 정비적격심사의 다른 회사 관련 경력(4대보험 이력). 자격 후 경력은 취득일 이후만, 학력 기준은 졸업일 이후만 셉니다.
          {f === "fire" && " 같은 등급 안 여러 기준의 경력 비율을 합산하는 규정(별표 4의2 비고 1)은 자동으로 따지지 않습니다."}
          {f === "elec" && " 특급·고급은 국가기술자격으로만 인정되고, 학력·경력만으로는 중급까지입니다. 기능사·학력경력자 초급은 양성교육 이수가 필요합니다."}</p>
      </div>

      <details className="hp-card noprint" open={false}>
        <summary><b>사람별 학력·경력 설정</b> <small className="muted">졸업일 · 3년제 · 관련 학과 · 업종별로 당사 근무를 관련 경력으로 인정할지 · 양성교육 · 건설기술인 (최종학력·전공은 직원 명부 인사 정보)</small></summary>
        <div style={{ overflowX: "auto" }}>
          <table className="tk-t tk-form" style={{ minWidth: 1100 }}>
            <thead><tr><th>이름</th><th>학력 · 전공</th><th>졸업일 · 3년제</th><th>전기 학과</th><th>소방 학과</th><th>당사 근무 인정 (전기·소방·기계설비·가스)</th><th>교육 · 건설기술인</th><th /></tr></thead>
            <tbody>{rows.map((r) => {
              const t = r.t;
              const w = (k: "elec" | "fire" | "mech" | "gas") => t.work?.[k] === undefined ? "" : t.work?.[k] ? "1" : "0";
              return (
                <tr key={r.name} id={`p-${encodeURIComponent(r.name)}`}>
                  <th>{r.name}<small className="tk-sub">{r.dept}</small></th>
                  <td>{r.edu || "-"}{r.major && <small className="tk-sub">{r.major}</small>}</td>
                  <td><form action={saveTechPerson} id={`tf-${r.name}`}><input type="hidden" name="name" value={r.name} /></form>
                    <input type="date" name="grad" form={`tf-${r.name}`} defaultValue={t.grad ?? ""} aria-label={`${r.name} 졸업일`} className="hp-inp sm" />
                    {!t.grad && r.grad && <small className="tk-sub">정비적격심사 {dot(r.grad)}</small>}
                    <label className="tk-ck"><input type="checkbox" name="three" form={`tf-${r.name}`} defaultChecked={!!t.three} /> 3년제</label></td>
                  <td><select name="elecMajor" form={`tf-${r.name}`} defaultValue={t.elecMajor ?? ""} className="hp-inp sm" aria-label={`${r.name} 전기 관련 학과`}>
                    <option value="">자동 ({guessElecMajor(r.major) ? "예" : "아니오"})</option><option value="y">예</option><option value="n">아니오</option></select></td>
                  <td><select name="fireMajor" form={`tf-${r.name}`} defaultValue={t.fireMajor ?? ""} className="hp-inp sm" aria-label={`${r.name} 소방 관련 학과`}>
                    <option value="">자동 ({FM[guessFireMajor(r.major)]})</option>{Object.entries(FM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                    <label className="tk-ck"><input type="checkbox" name="fireHigh" form={`tf-${r.name}`} defaultChecked={!!t.fireHigh} /> 고교 소방학과</label></td>
                  <td><div className="tk-works">{(["elec", "fire", "mech", "gas"] as const).map((k) => (
                    <select key={k} name={`w_${k}`} form={`tf-${r.name}`} defaultValue={w(k)} className="hp-inp sm" aria-label={`${r.name} ${k} 경력 인정`}>
                      <option value="">{({ elec: "전기", fire: "소방", mech: "기계", gas: "가스" })[k]} 자동({r.workDefault[k] ? "인정" : "안 함"})</option>
                      <option value="1">{({ elec: "전기", fire: "소방", mech: "기계", gas: "가스" })[k]} 인정</option><option value="0">{({ elec: "전기", fire: "소방", mech: "기계", gas: "가스" })[k]} 안 함</option></select>
                  ))}</div></td>
                  <td><label className="tk-ck"><input type="checkbox" name="elecEdu" form={`tf-${r.name}`} defaultChecked={!!t.elecEdu} /> 전기 양성교육</label>
                    <label className="tk-ck"><input type="checkbox" name="gasEdu" form={`tf-${r.name}`} defaultChecked={!!t.gasEdu} /> 가스 시공관리자 교육</label>
                    <span className="tk-works"><select name="cm" form={`tf-${r.name}`} defaultValue={t.cm ?? ""} className="hp-inp sm" aria-label={`${r.name} 건설기술인 등급`}><option value="">건설기술인 없음</option>{GRADE4.map((g) => <option key={g}>{g}</option>)}</select>
                      <select name="cmField" form={`tf-${r.name}`} defaultValue={t.cmField ?? "기계"} className="hp-inp sm" aria-label={`${r.name} 건설기술인 분야`}>{["기계", "건축", "토목", "전기·전자", "안전관리"].map((x) => <option key={x}>{x}</option>)}</select></span></td>
                  <td><button className="hp-btn sm" form={`tf-${r.name}`}>저장</button></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        <p className="tk-cap">&lsquo;자동&rsquo;은 그 업종 관련 자격증이 있으면 당사 근무를 관련 경력으로 인정합니다. 자격증 없이 학력·경력으로 인정받을 사람은 &lsquo;인정&rsquo;으로 바꿔 주세요. 다른 회사 경력은 <Link href="/hr/qual">정비적격심사</Link>의 4대보험 이력(관련 경력 체크)을 함께 씁니다.</p>
      </details>

      <Criteria f={f} />
    </div>
  );
}

function Criteria({ f }: { f: Field }) {
  if (f === "elec") return (
    <div className="hp-card">
      <h3>전기공사기술자 등급 기준 <small>전기공사업법 시행령 별표 4의2</small></h3>
      <table className="tk-t tk-rule">
        <thead><tr><th style={{ width: "10%" }}>등급</th><th>국가기술자격자</th><th>학력·경력자 (전기관련학과)</th><th>순수경력자 (그 외 학과)</th></tr></thead>
        <tbody>
          <tr><th>특급</th><td>기술사 · 기능장</td><td>-</td><td>-</td></tr>
          <tr><th>고급</th><td>기사 후 5년 · 산업기사 후 8년 · 기능사 후 11년</td><td>-</td><td>-</td></tr>
          <tr><th>중급</th><td>기사 후 2년 · 산업기사 후 5년 · 기능사 후 8년</td><td>석사 후 5년 · 학사 후 7년 · 전문학사 후 9년(3년제 8년) · 고졸 후 11년</td><td>학사 후 9년 · 전문학사 후 12년(3년제 11년) · 고졸 이하 후 15년</td></tr>
          <tr><th>초급</th><td>기사 · 산업기사 · 기능사(양성교육)</td><td>학사 이상 · 전문학사 후 2년(3년제 1년) · 고졸 후 4년</td><td>학사 후 4년 · 전문학사 후 6년(3년제 5년) · 고졸 이하 후 8년</td></tr>
        </tbody>
      </table>
      <p className="tk-cap">전기 관련 자격: 전기공사·전기·철도신호·전기철도·원자력·신재생에너지발전설비(태양광) 기사·산업기사, 전기기능장, 전기·철도전기신호·신재생(태양광) 기능사, 발송배전·전기응용·건축전기설비 등 기술사.
        등록기준: 전기공사기술자 3명 이상, 그중 1명 이상은 기술사·기능장·기사·산업기사.</p>
    </div>
  );
  if (f === "fire") return (
    <div className="hp-card">
      <h3>소방기술자 등급 기준 <small>소방시설공사업법 시행규칙 별표 4의2 &lt;개정 2024.1.4&gt;</small></h3>
      <table className="tk-t tk-rule">
        <thead><tr><th style={{ width: "8%" }}>등급</th><th>기술자격 (기계·전기 분야)</th><th>학력·경력자 (관련학과)</th><th>경력자 (그 외 학과)</th></tr></thead>
        <tbody>
          <tr><th>특급</th><td>소방기술사 · 소방시설관리사 후 5년 · 관련 기술사 후 5년 · 소방설비기사 후 8년 · 소방설비산업기사 후 11년 · 관련 기사(전기기사·일반기계기사 등) 후 13년</td><td>박사 후 3년 · 석사 후 7년 · 학사 후 11년 · 전문학사 후 15년</td><td>-</td></tr>
          <tr><th>고급</th><td>소방시설관리사 · 관련 기술사 후 3년 · 소방설비기사 후 5년 · 소방설비산업기사 후 8년 · 관련 기사 후 11년 · 관련 산업기사 후 13년</td><td>박사 후 1년 · 석사 후 4년 · 학사 후 7년 · 전문학사 후 10년 · 고교 소방학과 후 13년 · 고교 관련학과 후 15년</td><td>학사 이상 후 12년 · 전문학사 후 15년 · 고졸 후 18년 · 22년</td></tr>
          <tr><th>중급</th><td>관련 기술사 · 소방설비기사 · 소방설비산업기사 후 3년 · 관련 기사 후 5년 · 관련 산업기사 후 8년</td><td>박사 · 석사 후 2년 · 학사 후 5년 · 전문학사 후 8년 · 고교 소방학과 후 10년 · 고교 관련학과 후 12년</td><td>학사 이상 후 9년 · 전문학사 후 12년 · 고졸 후 15년 · 18년</td></tr>
          <tr><th>초급</th><td>소방설비산업기사 · 관련 기사 후 2년 · 관련 산업기사 후 4년 · 위험물기능사 후 6년(기계)</td><td>석사·학사 · 소방학과 졸업 · 전문학사 후 2년 · 고교 소방학과 후 3년 · 고교 관련학과 후 5년</td><td>학사 이상 후 3년 · 전문학사 후 5년 · 고졸 후 7년 · 9년</td></tr>
        </tbody>
      </table>
      <p className="tk-cap">관련 학과: 소방(기계·전기) · 전기공학·전자(전기) · 기계·건축·화학공학·산업안전(기계). 경력은 소방시설공사업 등에서 소방시설 설계·시공·감리·점검 업무만 인정.
        전문 소방시설공사업 등록기준: 주된 기술인력 = 소방기술사 또는 소방설비기사 기계·전기 각 1명(둘 다 가진 1명 가능) · 보조기술인력 2명 이상.</p>
    </div>
  );
  return (
    <div className="hp-card">
      <h3>기계설비·가스공사업 기술능력 <small>건설산업기본법 시행령 별표 2 &lt;개정 2025.10.1&gt; · 기계설비법 시행령 별표 2</small></h3>
      <table className="tk-t tk-rule">
        <tbody>
          <tr><th style={{ width: "18%" }}>기계설비공사</th><td>다음 중 2명 이상: 「건설기술 진흥법」 기계·건축 분야 초급 이상 건설기술인, 「국가기술자격법」 관련 종목 기술자격취득자.
            그중 1명 이상은 기계 분야 초급 이상 건설기술인 또는 기계설비법 시행령 별표 2 제1호가목 1)~4) 자격자(기술사·기능장·기사·산업기사). 자본금 1억5천만원 이상.</td></tr>
          <tr><th>가스시설공사 (제1종)</th><td>① 가스산업기사 이상 + 가스 관계 실무 5년(취득 전후 포함) 1명 · ② 토목 초급 이상 건설기술인 또는 용접산업기사·가스기능사 이상 1명 · ③ 용접기능사·특수용접기능사·배관기능사 이상 또는 가스 실무 5년 + 가스시설시공관리자 양성교육 1명</td></tr>
          <tr><th>기계설비 관련 자격</th><td>기술사: 건축기계설비·기계·건설기계·공조냉동기계·산업기계설비·용접·소음진동 / 기능장: 배관·에너지관리·판금제관·용접 /
            기사: 일반기계·건축설비·건설기계설비·공조냉동기계·설비보전·메카트로닉스·용접·소음진동·에너지관리·신재생(태양광) / 산업기사: 건축설비·배관·정밀측정·건설기계설비·공조냉동기계·생산자동화·판금제관·용접·소음진동·에너지관리·신재생(태양광) /
            기능사: 온수온돌·배관·전산응용기계제도·정밀측정·공조냉동기계·설비보전·생산자동화·판금제관·용접·특수용접·에너지관리·신재생(태양광)</td></tr>
        </tbody>
      </table>
      <p className="tk-cap">건설기술인 등급(역량지수)은 경력수첩의 등급을 사람별로 적어 둡니다. &lsquo;관련 종목&rsquo;의 정확한 범위는 국토교통부 고시를 따르며, 여기서는 기계설비법 별표 2의 자격으로 셉니다.</p>
    </div>
  );
}
