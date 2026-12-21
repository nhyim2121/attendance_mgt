/** 총무 › 문서관리 › 공문서 수발대장 (2026-12-21 시안 E: 좌우 두 줄 + 받은 공문 처리 흐름, 화면은 DocBook) */
import DocBook from "./DocBook";
import type { Sp } from "./MailBook";

export const metadata = { title: "공문서 수발대장 · 통합관리시스템" };

export default function Page({ searchParams }: { searchParams: Promise<Sp> }) {
  return <DocBook book="doc" searchParams={searchParams} />;
}
