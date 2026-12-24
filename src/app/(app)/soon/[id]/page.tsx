/** 아직 화면이 없는 업무의 '첫 사용' 빈 화면 (2026-12-15, 6대분류 메뉴):
 *  가운데 둥근 카드에 그림 · "아직 ○○ 화면이 없어요" · 만들 화면 목록 · 파란 [둘러보기] 버튼. 내용은 menu.ts SOON. */
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { SECTIONS, SOON } from "@/lib/대시/menu";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const s = SOON[(await params).id];
  return { title: `${s?.title ?? "준비 중"} · 통합관리시스템` };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const s = SOON[(await params).id];
  if (!s) notFound();
  const sec = SECTIONS.find((x) => x.key === s.section)!;
  // 분류 첫 화면이 빈 화면 자신이면(02 회계·재무) 처음 화면으로
  const own = sec.dash.startsWith("/soon/");
  const back = own ? "/" : sec.dash;
  return (
    <div className="fu-wrap">
      <div className="ux-title">
        <div><small>{sec.no ? `${sec.no} ` : ""}{sec.label}</small><h1>{s.title}</h1></div>
      </div>
      <section className="fu" aria-label={`${s.title} 첫 사용`}>
        <svg className="fu-ic" viewBox="0 0 24 24" width="40" height="40" aria-hidden="true">
          <path d="M6.5 3.5h11a1 1 0 0 1 1 1v15.2a.5.5 0 0 1-.8.4L12 16l-5.7 4.1a.5.5 0 0 1-.8-.4V4.5a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
        <strong>아직 {s.title} 화면이 없어요</strong>
        {s.desc && <p className="fu-note" style={{ marginTop: -4 }}>{s.desc}</p>}
        <ul className="fu-plan">{s.plan.map((x) => <li key={x}>{x}</li>)}</ul>
        {s.tasks && s.tasks.length > 0 && (
          <table className="fu-tasks">
            <caption>하는 일 · 법정 주기</caption>
            <thead><tr><th>하는 일</th><th>주기</th></tr></thead>
            <tbody>{s.tasks.map((d) => (
              <tr key={d.task}><td>{d.task}{d.note && <small>{d.note}</small>}</td><td className="cy">{d.cycle}</td></tr>
            ))}</tbody>
          </table>
        )}
        <p className="fu-note">쓰시던 엑셀·양식을 주시면 그 칸에 맞춰 만들어 드려요</p>
        <Link href={back} className="fu-btn">{own ? "다른 업무" : sec.label} 둘러보기</Link>
      </section>
    </div>
  );
}
