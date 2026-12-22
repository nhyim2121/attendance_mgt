/** 업무 중간 보고 저장 + 이번 주 업무 카드 → 일정표 (서버 전용).
 *  - mid:<사용자>:<보고일> = MidRep (보고한 그대로. 다음 보고 때 '지난 보고 대비 ▲'를 여기서 본다) */
import "server-only";
import { createClient } from "../supabase/server";
import { addDays, todayKst } from "../time";
import type { MidRep, Track } from "./midrep";
import { tracksOf } from "./midrep";
import { cardsOfWeek, type DayNote, type WCard } from "./weekly";
import { mondayOf } from "./work";
import { loadWkCfg, logsOf } from "./workStore";

export async function loadMidReps(uid: string): Promise<MidRep[]> {
  const sb = await createClient();
  const r = await sb.from("settings").select("key, value").like("key", `mid:${uid}:%`).limit(500);
  if (r.error) throw new Error(`중간 보고 읽기 실패: ${r.error.message}`);
  return ((r.data ?? []) as { key: string; value: MidRep }[]).map((x) => x.value).sort((a, b) => b.day.localeCompare(a.day));
}
export async function saveMidRepRow(uid: string, rep: MidRep) {
  const sb = await createClient();
  const r = await sb.from("settings").upsert({ key: `mid:${uid}:${rep.day}`, value: rep }, { onConflict: "key" });
  if (r.error) throw new Error(`중간 보고 저장 실패: ${r.error.message}`);
}

let seq = 0;
const sid = () => `c${Date.now().toString(36)}${(seq++).toString(36)}`;
/** 이번 주 내 업무 카드 (이번 주 일지가 없으면 지난주 진행중 카드를 이어 받은 모양) + 일정표 줄 + 이번 주 한 줄 기록 */
export async function myWork(uid: string, name: string, today = todayKst()): Promise<{ monday: string; cards: WCard[]; tracks: Track[]; daily: DayNote[] }> {
  const monday = mondayOf(today);
  const [mine, cfg] = await Promise.all([logsOf(uid), loadWkCfg(uid, name)]);
  const log = mine.find((l) => l.monday === monday)?.log ?? null;
  const last = mine.find((l) => l.monday < monday)?.log ?? null;
  const { cards } = cardsOfWeek(log, last, cfg.secs, sid);
  // 지난 2주 기록까지 (업무별 한 장에 '진행 기록'으로)
  const daily = mine.filter((l) => l.monday >= addDays(monday, -14)).flatMap((l) => l.log.daily ?? []);
  return { monday, cards, tracks: tracksOf(cards, mine, monday, today), daily };
}
