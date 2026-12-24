/** 04 산업안전보건 › 관리체계 (2026-12-24 임시): 시안 I '사람별 현황' — 재직자 × 하반기 정기교육 시간 · 올해 건강진단 · 보호구 지급.
 *  자료 = 직원 명부 + 교육 실시 대장(training) · 건강검진 관리(checkup) · 보호구 지급 기록(ppe). 기록이 없으면 '기록 없음'으로 보인다. */
import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { loadBooks } from "@/lib/대장/store";
import { loadBase } from "@/lib/인사노무/data";
import { employedOn } from "@/lib/인사노무/employees";
import { halfLabel, halfOf } from "@/lib/안전보건/core";
import { todayKst } from "@/lib/time";
import People, { type Person } from "./People";
import "../../../../ehs.css";

export const metadata = { title: "관리체계 · 산업안전보건 · 통합관리시스템" };

/** 사무직 = 반기 6시간, 그 밖 = 12시간 (시행규칙 별표4). 부서로 나눈다 (임시) */
const OFFICE = ["관리팀", "영업팀", "연구소", "대전지사"];

export default async function Page() {
  await requireAdminPage();
  const today = todayKst(), y = today.slice(0, 4), half = halfOf(today);
  const hm = half.endsWith("1") ? ["01", "06"] : ["07", "12"];
  const inHalf = (d: string) => d.startsWith(y) && d.slice(5, 7) >= hm[0] && d.slice(5, 7) <= hm[1];
  const [base, rows] = await Promise.all([loadBase(), loadBooks(["training", "checkup", "ppe"])]);
  const str = (v: unknown) => String(v ?? "").trim();
  const train = rows.filter((r) => r.book === "training" && inHalf(r.day ?? "") && (str(r.data.kind) === "안전보건" || /안전보건|관리감독자|특별/.test(str(r.data.name))));
  const people: Person[] = base.employees.filter((e) => employedOn(e, today)).map((e) => {
    const office = OFFICE.includes(e.dept);
    const mine = train.filter((r) => { const who = str(r.data.who); return who.includes("전 직원") || who.split(/[,\s]+/).includes(e.name); });
    const hours = mine.reduce((t, r) => t + (Number(r.data.hours) || 0), 0);
    const ck = rows.filter((r) => r.book === "checkup" && str(r.data.emp) === e.name && (str(r.data.year) === y || (r.day ?? "").startsWith(y)));
    const ckDone = ck.find((r) => str(r.data.result) === "수검 완료");
    const ppe = rows.filter((r) => r.book === "ppe" && str(r.data.emp) === e.name).sort((a, b) => (b.day ?? "").localeCompare(a.day ?? ""));
    return {
      name: e.name, dept: e.dept, rank: e.rank, office, need: office ? 6 : 12, hours,
      checkup: ckDone ? `수검 ${(ckDone.day ?? "").slice(5).replace("-", ".")}` : ck.length ? str(ck[0].data.result) || "대상" : "",
      ppe: ppe.length ? `${str(ppe[0].data.item)} ${(ppe[0].day ?? "").slice(2).replaceAll("-", ".")}` : "",
    };
  });
  const counts = { training: train.length, checkup: rows.filter((r) => r.book === "checkup").length, ppe: rows.filter((r) => r.book === "ppe").length };
  return (
    <div className="eh">
      <div className="eh-hd">
        <div><small>04 산업안전보건 › 관리체계</small><h1>사람별 현황 <i className="ex">임시</i></h1></div>
        <span className="sp" />
        <Link className="eh-btn g" href="/hr/tech/roles?from=ehs">선임 현황 (인사관리)</Link>
        <Link className="eh-btn g" href="/ehs/report">이행 보고</Link>
      </div>
      <p className="eh-msg">관리체계 화면을 만들기 전까지 임시로 둡니다. 직원 명부 재직자 {people.length}명 × {halfLabel(half)} 정기교육 · 올해 건강진단 · 보호구를 대장 기록으로 셉니다.
        지금 대장 기록: <Link href="/hr/b/training">교육 실시 대장</Link> {counts.training}건 · <Link href="/ehs/b/checkup">건강검진 관리</Link> {counts.checkup}건 · <Link href="/ga/b/ppe">보호구 지급 기록</Link> {counts.ppe}건.
        사무직(관리·영업·연구소·대전) 반기 6시간, 그 밖 12시간으로 봅니다.</p>
      <People people={people} />
    </div>
  );
}
