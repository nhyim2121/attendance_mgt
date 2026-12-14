/** 인사관리 (2026-12-14, 시안 A·B·C·D 통합): 한눈에 · 직원(인사기록카드) · 입사→재직→퇴사 · 통계. 관리자 전용. */
import Link from "next/link";
import PageHead from "@/components/대시/PageHead";
import PrintButton from "@/components/PrintButton";
import { HUB_TABS, HubFlow, HubHome } from "@/components/인사노무/people/Hub";
import PeopleDash from "@/components/인사노무/people/PeopleDash";
import Roster from "@/components/인사노무/people/Roster";
import { SnackHost } from "@/components/ux/Kit";
import { requireAdminPage } from "@/lib/auth";
import { loadAvatars } from "@/lib/인사노무/avatar";
import { loadHub } from "@/lib/인사노무/hrHub";
import { todayKst } from "@/lib/time";

export const metadata = { title: "인사관리 · 통합관리시스템" };

export default async function HrPeoplePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const t = HUB_TABS.some(([k]) => k === sp.t) ? String(sp.t) : "home";
  const today = todayKst();
  const [h, avatars] = await Promise.all([loadHub(today), t === "staff" ? loadAvatars() : Promise.resolve(undefined)]);
  return (
    <div className="hp-page">
      <PageHead href="/hr/people" mark={today} />
      <div className="hb-top">
        <nav className="tk-tabs hb-tabs noprint" aria-label="인사관리">
          {HUB_TABS.map(([k, l, d]) => <Link key={k} href={k === "home" ? "/hr/people" : `/hr/people?t=${k}`} title={d} className={k === t ? "on" : undefined} aria-current={k === t ? "page" : undefined}>{l}</Link>)}
        </nav>
        {t === "home" && <PrintButton orient="land" label="인쇄 · 저장 (A4 한 장)" className="hp-btn sm noprint" />}
      </div>
      {t === "home" && <HubHome h={h} />}
      {t === "flow" && <HubFlow h={h} />}
      {t === "staff" && <SnackHost><Roster people={h.people} today={today} avatars={avatars!} /></SnackHost>}
      {t === "stats" && <PeopleDash people={h.people} today={today} />}
    </div>
  );
}
