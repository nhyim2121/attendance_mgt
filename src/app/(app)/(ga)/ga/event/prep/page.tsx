/** 01 총무관리 › 일반행정 › 사내 행사 › 준비 보드 (2026-12-21 시안 C 적용).
 *  체크리스트를 D-30 → D-14 → D-7 → D-1 → 당일 → 사후 칸으로, 아래 식순 타임라인 · 경품 카드와 예산 차트.
 *  등록·고치기·지우기, A4 가로 한 장 인쇄. 참석 인원은 참석 집계(초대장 답 + 직접 고친 것)에서. 관리자만. */
import { requireAdminPage } from "@/lib/auth";
import { getSetting } from "@/lib/store";
import { todayKst } from "@/lib/time";
import { fetchEvent, loadEventCfg, loadEventFixes } from "@/lib/총무/party";
import { emptyPrep, PREP_KEY, type Prep } from "@/lib/총무/partyPrep";
import PrepBoard from "./PrepBoard";
import "../../../../../ga-event.css";
import "../../../../../ga-event-prep.css";

export const metadata = { title: "송년회 준비 보드 · 사내 행사 · 총무관리 · 통합관리시스템" };
const norm = (s: string) => s.replace(/\s+/g, "");

export default async function Page() {
  await requireAdminPage();
  const cfg = await loadEventCfg();
  const [saved, data, fixes] = await Promise.all([getSetting<Partial<Prep> | null>(PREP_KEY, null), cfg.url ? fetchEvent(cfg) : Promise.resolve(null), loadEventFixes()]);
  const prep: Prep = { ...emptyPrep(), ...(saved ?? {}) };

  // 참석 인원 = 참석(본인) + 가족. 참석 집계 화면과 같은 방식: 시트 답에 직접 고친 것을 덮어쓴다
  const who = new Map<string, { a: string; fam: number }>();
  for (const r of data?.rows ?? []) who.set(norm(r.n), { a: r.a, fam: r.a === "참석" ? r.c.length : 0 });
  for (const [k, f] of Object.entries(fixes)) {
    const o = who.get(k);
    who.set(k, { a: f.a, fam: f.a === "참석" ? (f.f ?? (o?.a === "참석" ? o.fam : 0)) : 0 });
  }
  const yes = [...who.values()].filter((x) => x.a === "참석");
  const people = { me: yes.length, fam: yes.reduce((t, x) => t + x.fam, 0), linked: !!cfg.url && !!data?.ok };

  return <PrepBoard prep={prep} today={todayKst()} people={people} />;
}
