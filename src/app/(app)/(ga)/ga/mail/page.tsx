/** 총무 › 문서관리 › 공문서 수발대장 (화면은 MailBook 공용) */
import MailBook, { type Sp } from "./MailBook";

export const metadata = { title: "공문서 수발대장 · 통합관리시스템" };

export default function Page({ searchParams }: { searchParams: Promise<Sp> }) {
  return <MailBook book="doc" searchParams={searchParams} />;
}
