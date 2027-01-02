/** 주간업무일지 매일 18시 자동 저장 (2027-01-02): 캘린더를 읽어 달력 주인의 이번 주 일지에 합쳐 저장한다. 서버 전용.
 *  화면의 [캘린더 다시 불러오기] + [저장]과 같은 계산(mergeCal)이고, 로그인이 없어 service role로 읽고 쓴다. */
import "server-only";
import { createAdminClient } from "../supabase/server";
import { nowKst, todayKst } from "../time";
import { readCalendar } from "./calendarTask";
import { daysToRead, mergeCal, mergeText } from "./calLines";
import { cardsOfWeek, rowsFromCards } from "./weekly";
import { emptyLog, mondayOf } from "./work";
import { loadWkCfg, logsOf, saveLog } from "./workStore";

const rid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** dry = 저장하지 않고 결과만 (점검용) */
export async function autoSaveWeek(dry = false): Promise<string> {
  const owner = process.env.CALENDAR_TASK_OWNER;
  if (!owner || !process.env.CALENDAR_TASK_EXE) return "연결된 캘린더가 없어 건너뜀";
  const sb = createAdminClient();
  const { data: me, error } = await sb.from("profiles").select("id, name").eq("login_id", owner).maybeSingle();
  if (error || !me) throw new Error("캘린더 주인 계정을 찾지 못했습니다.");
  const monday = mondayOf(todayKst());
  const { secs } = await loadWkCfg(me.id, me.name, sb);
  const load = async () => {
    const logs = await logsOf(me.id, sb);
    const log = logs.find((l) => l.monday === monday)?.log ?? null;
    return { log, cards: cardsOfWeek(log, logs.find((l) => l.monday < monday)?.log ?? null, secs, rid).cards };
  };
  const days = daysToRead(monday, (await load()).cards);
  const lines = await readCalendar(days);
  // 캘린더를 읽는 몇 초 사이에 화면에서 저장했을 수 있으니, 일지는 저장 직전에 다시 읽는다
  const { log, cards } = await load();
  const m = mergeCal(cards, lines, log?.calSkip ?? [], monday, secs, rid, days, (log?.daily ?? []).map((d) => d.card).filter(Boolean));
  if (m.empty) throw new Error("캘린더에서 읽은 줄이 하나도 없어 저장하지 않았습니다.");
  const text = mergeText(m);
  const same = !!log && JSON.stringify([log.cards ?? [], log.calSkip ?? []]) === JSON.stringify([m.cards, m.skip]);
  if (same || (!log && !m.cards.length)) return "바뀐 내용 없음";
  if (!dry) await saveLog(me.id, monday, { ...(log ?? emptyLog(me.name)), name: me.name, cards: m.cards, rows: rowsFromCards(m.cards), daily: log?.daily ?? [], remark: log?.remark ?? "", calSkip: m.skip, updatedAt: nowKst(), auto: true }, sb);
  return `${dry ? "(점검, 저장 안 함) " : ""}${text || "표시만 갱신"} · 모두 ${m.cards.length}건`;
}
