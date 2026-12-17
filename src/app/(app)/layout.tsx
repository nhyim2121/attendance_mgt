import { Suspense } from "react";
import AutoDraft from "@/components/AutoDraft";
import PageMark from "@/components/PageMark";
import PrintFit from "@/components/PrintFit";
import SiteNav, { GroupBar } from "@/components/SiteNav";
import WorkGuide from "@/components/WorkGuide";
import { canBid, readableAreas, requireUser } from "@/lib/auth";
import { GUIDE_KEY, mergeGuides } from "@/lib/guide";
import { getSetting } from "@/lib/store";
import { logout } from "../login/actions";

/** 2026-11-28 B′안: 왼쪽 사이드바 없앰. 위쪽 메뉴(업무 영역 · 묶음) + 본문 위 묶음 바로가기/돌아가기 (SiteNav) */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const admin = user.role === "관리자";
  const areas = await readableAreas(user); // 권한을 직접 정한 계정: 읽기 있는 영역만 메뉴에
  // 업무 안내 패널 (2026-12-18 시안 A): 화면별 표준 업무 순서. 읽기 실패해도 화면은 열리게 기본 예시로
  const guides = mergeGuides(await getSetting<unknown>(GUIDE_KEY, null).catch(() => null));
  return (
    <div className="shell top d2 f u">
      {/* 손으로 그린 동그라미·테두리용 거친 선 (3차 L) */}
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
        <filter id="u-rough"><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves={2} seed={3} /><feDisplacementMap in="SourceGraphic" scale={3.5} /></filter>
      </svg>
      <Suspense>
        <SiteNav admin={admin} bid={canBid(user)} areas={areas}
          who={<span><b>{user.name}</b> · {user.role}</span>}
          logout={<form action={logout}><button>로그아웃</button></form>} />
      </Suspense>
      <main className="main">
        <Suspense><GroupBar admin={admin} areas={areas} /></Suspense>
        <WorkGuide guides={guides} admin={admin} />
        {children}
      </main>
      <Suspense><AutoDraft /></Suspense>
      <PrintFit />
      <PageMark />
    </div>
  );
}
