/** 총무 › 문서관리 › 우편물 관리대장 (2026-12-21: 공문서 수발대장과 같은 E안 — 좌우 두 줄 + 받은 우편물 도착 → 받는 사람 → 전달함 → 수령 확인. 화면은 ../mail/DocBook 공용) */
import DocBook from "../mail/DocBook";
import type { Sp } from "../mail/MailBook";

export const metadata = { title: "우편물 관리대장 · 통합관리시스템" };

export default function Page({ searchParams }: { searchParams: Promise<Sp> }) {
  return <DocBook book="post" searchParams={searchParams} />;
}
