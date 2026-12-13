/** 연락처 카드 (2026-12-13): ① 내 번호 ② 자주 쓰는 번호 ③ 거래처. 사람마다 따로. 인쇄하면 96×68mm 카드 8장 (A4 한 장) */
import PageHead from "@/components/대시/PageHead";
import { requireUser } from "@/lib/auth";
import { loadCompany } from "@/lib/companyStore";
import { loadContacts } from "@/lib/기타/checksStore";
import { loadBase } from "@/lib/인사노무/data";
import { todayKst } from "@/lib/time";
import ContactsClient from "./ContactsClient";

export const metadata = { title: "연락처 카드 · 통합관리시스템" };
type Sp = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function Page({ searchParams }: { searchParams: Promise<Sp> }) {
  const [me, sp] = await Promise.all([requireUser(), searchParams]);
  const [data, base, company] = await Promise.all([loadContacts(me.id), loadBase(), loadCompany()]);
  const today = todayKst();
  const people = base.employees.filter((e) => !e.leaveDate || e.leaveDate >= today)
    .map((e) => ({ name: e.name, dept: e.dept, ext: e.ext, mail: e.email, rank: [e.rank, e.position].filter(Boolean).join(" ") }));
  const meEmp = people.find((p) => p.name === me.name);
  // 내 번호를 아직 저장하지 않았으면 직원 명부·회사 정보로 채운다
  const mine = data.mine ?? { name: me.name, team: meEmp?.dept ?? "", ext: meEmp?.ext ?? "", fax: company.fax, main: company.tel, mail: meEmp?.mail ?? "" };
  const tab = ["mine", "freq", "vendor"].includes(one(sp.tab)) ? one(sp.tab) : "mine";
  return (
    <div className="home">
      <div className="noprint">
        <PageHead href="/misc/contacts" title="연락처 카드" mark="내 번호 · 자주 쓰는 번호 · 거래처"
          desc="내선번호 또 물어보기 전에. 화면에서 채워 두고, 인쇄하면 96×68mm 카드 8장(A4 한 장)으로 나와 재단선대로 잘라 공책에 붙여 씁니다" />
      </div>
      <ContactsClient init={{ ...data, mine }} people={people} today={today} tab0={tab as "mine" | "freq" | "vendor"} />
    </div>
  );
}
