/** 총무 › 문서관리 › 우편물 관리대장 (화면은 ../mail/MailBook 공용) */
import MailBook, { type Sp } from "../mail/MailBook";

export const metadata = { title: "우편물 관리대장 · 통합관리시스템" };

export default function Page({ searchParams }: { searchParams: Promise<Sp> }) {
  return <MailBook book="post" searchParams={searchParams} />;
}
