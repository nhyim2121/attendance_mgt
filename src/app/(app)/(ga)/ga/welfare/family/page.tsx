/** 01 총무관리 › 복리후생 › 경조사 (2026-12-17 시안 B 적용): 접수(기준표로 경조금·화환·휴가·해동진 조사용품 자동) · 할 일 체크 · 공지 문구 ·
 *  근태 경조휴가 대조 · 기준표 고치기. 기록은 대장 'family'. 관리자만. */
import { requireAdminPage } from "@/lib/auth";
import { loadFamily } from "@/lib/총무/welfare";
import FamilyDesk from "./FamilyDesk";
import "../../../../../ga-welfare.css";

export const metadata = { title: "경조사 · 복리후생 · 총무관리 · 통합관리시스템" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  return <FamilyDesk d={await loadFamily()} pick={Number(one(sp.id)) || 0} preset={{ name: one(sp.new) === "1" ? "" : one(sp.new), day: one(sp.day), open: !!one(sp.new) }} />;
}
