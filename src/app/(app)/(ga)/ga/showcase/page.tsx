/** 01 총무관리 › 자산관리 › 접견실 전시품 명판 (2026-12-15, 시안 A+B: 등록·고치기 + 명판 갤러리): 대장 '접견실 전시품'(사진 첨부 + 명칭·영문·기능)을 자리표처럼 인쇄. 관리자만. */
import { requireAdminPage } from "@/lib/auth";
import { BOOKS, bookHref } from "@/lib/대장/books";
import { loadRows, rowRef } from "@/lib/대장/store";
import { loadFiles } from "@/lib/총무/mail";
import ShowcaseDesk, { type ShowItem } from "./ShowcaseDesk";
import "../../../../ga-guest.css";

export const metadata = { title: "접견실 전시품 명판 · 자산관리 · 총무관리 · 통합관리시스템" };

export default async function Page() {
  await requireAdminPage();
  const book = BOOKS.find((b) => b.key === "showcase")!;
  const [rows, files] = await Promise.all([loadRows("showcase"), loadFiles("lg:")]);
  const items: ShowItem[] = rows.filter((r) => r.data.status !== "치움").map((r) => {
    const img = (files.get(rowRef(r.id)) ?? []).find((f) => f.mime.startsWith("image/"));
    const d = r.data;
    return { id: r.id, no: d.no ?? "", name: d.name ?? "", nameEn: d.nameEn ?? "", func: d.func ?? "", spec: d.spec ?? "", cat: d.cat ?? "",
      place: d.place ?? "", status: d.status ?? "", photo: img ? `/api/ga/file/${img.id}` : "", edit: `${bookHref(book)}?edit=${r.id}#form` };
  }).sort((a, b) => a.no.localeCompare(b.no, "ko", { numeric: true }));
  const opt = (k: string) => book.fields.find((x) => x.k === k)?.options ?? [];
  return <ShowcaseDesk items={items} cats={opt("cat")} places0={opt("place")} />;
}
