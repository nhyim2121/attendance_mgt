"use server";
import { requirePerm } from "@/lib/auth";
/** 기타(내 업무) 저장: 주간업무일지 · 업무협조 · 개인일정. 관리팀 계정(관리자·담당자) 모두 쓴다. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { newId } from "@/lib/대시/notes";
import { nowKst, todayKst } from "@/lib/time";
import { type Coop, COOP_DIR, COOP_STATUS, type CoopStatus, DEPTS, isOpen, type Plan, PLAN_KINDS, REPEATS, type WeekLog, type WRow } from "@/lib/기타/work";
import { deleteCoop, deleteLog, loadCoop, loadLog, loadPlans, saveCoop, saveLog, savePlans, saveWkCfg } from "@/lib/기타/workStore";
import type { CalLine } from "@/lib/기타/calLines";
import { type DayNote, rowsFromCards, type WCard, type WkCfg, WSTATUS } from "@/lib/기타/weekly";

type Res = { ok?: string; error?: string } | null;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const isHM = (s: string) => /^\d{2}:\d{2}$/.test(s);
const pick = <T extends string>(v: string, list: readonly T[], fb: T): T => ((list as readonly string[]).includes(v) ? (v as T) : fb);
const done = () => revalidatePath("/", "layout");

// ---------------------------------------------------------------- 주간업무일지
export async function saveWeek(monday: string, rows: WRow[], issue: string, request: string): Promise<Res> {
  await requirePerm("update");
  const me = await requireUser();
  if (!isDay(monday)) return { error: "주를 알 수 없습니다." };
  const clean: WRow[] = (Array.isArray(rows) ? rows : []).slice(0, 60).map((r) => ({
    id: String(r.id || newId()).slice(0, 20), cat: String(r.cat ?? "").slice(0, 20), task: String(r.task ?? "").slice(0, 200),
    prev: String(r.prev ?? "").slice(0, 2000), done: String(r.done ?? "").slice(0, 4000), pct: Math.max(0, Math.min(100, Math.round(Number(r.pct) || 0))),
    next: String(r.next ?? "").slice(0, 4000), note: String(r.note ?? "").slice(0, 1000),
  })).filter((r) => r.task || r.done || r.next || r.prev);
  const log: WeekLog = { name: me.name, rows: clean, issue: String(issue ?? "").slice(0, 4000), request: String(request ?? "").slice(0, 4000), updatedAt: nowKst() };
  await saveLog(me.id, monday, log);
  done();
  return { ok: `저장했습니다 (${log.updatedAt.slice(11, 16)}).` };
}
/** 카드 보드 저장 (2026-12-07): 카드·요일 기록·비고. 다른 화면용 표(rows)도 같이 만든다 */
export async function saveBoard(monday: string, p: { cards: WCard[]; daily: DayNote[]; issue: string; request: string; remark: string; calSkip?: string[] }): Promise<Res> {
  await requirePerm("update");
  const me = await requireUser();
  if (!isDay(monday)) return { error: "주를 알 수 없습니다." };
  const t = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
  const lines = (v: unknown) => (Array.isArray(v) ? v : []).map((x) => t(x, 500)).filter(Boolean).slice(0, 40);
  const cards: WCard[] = (Array.isArray(p?.cards) ? p.cards : []).slice(0, 120).map((c) => ({
    id: t(c.id, 24) || newId(), sec: t(c.sec, 30) || "기타", title: t(c.title, 200), status: pick(String(c.status), WSTATUS, "진행중"),
    done: lines(c.done), next: lines(c.next), plan: lines(c.plan), due: isDay(String(c.due)) ? String(c.due) : "",
    pct: Math.max(0, Math.min(100, Math.round(Number(c.pct) || 0))), proc: t(c.proc, 200), step: t(c.step, 40), memo: t(c.memo, 1000), day: isDay(String(c.day)) ? String(c.day) : "", cal: t(c.cal, 220), ...(c.calDone ? { calDone: true } : {}),
  })).filter((c) => c.title || c.done.length || c.next.length || c.plan.length);
  const daily: DayNote[] = (Array.isArray(p?.daily) ? p.daily : []).slice(0, 300).map((d) => ({ id: t(d.id, 24) || newId(), day: isDay(String(d.day)) ? String(d.day) : monday, text: t(d.text, 500), card: t(d.card, 24) }))
    .filter((d) => d.text);
  const old = await loadLog(me.id, monday);
  // 카드 보드에서 지운 캘린더 카드는 18시 자동 저장 때 다시 들어오지 않게 적어 둔다
  const dropped = (old?.cards ?? []).filter((c) => c.cal && !cards.some((x) => x.id === c.id)).map((c) => c.cal!);
  const log: WeekLog = { name: me.name, rows: rowsFromCards(cards), cards, daily, issue: t(p?.issue, 4000), request: t(p?.request, 4000), remark: t(p?.remark, 4000), updatedAt: nowKst(),
    calSkip: Array.isArray(p?.calSkip) ? p.calSkip.map((x) => t(x, 220)).filter(Boolean).slice(-300) : [...new Set([...(old?.calSkip ?? []), ...dropped])].slice(-300) };
  if (!cards.length && !daily.length && !log.issue && !log.request && !log.remark && !old) return { error: "적은 내용이 없습니다." };
  await saveLog(me.id, monday, log);
  done();
  return { ok: `저장했습니다 (${log.updatedAt.slice(11, 16)}).` };
}
/** 캘린더(Calendar Task) 줄 읽기: 달력 주인 계정만. 저장은 하지 않고 화면에 돌려준다 */
export async function readCalendarLines(days: string[]): Promise<{ lines?: CalLine[]; error?: string }> {
  await requirePerm("update");
  const me = await requireUser();
  const { ownsCalendar, readCalendar } = await import("@/lib/기타/calendarTask");
  if (!ownsCalendar(me.loginId)) return { error: "이 계정에는 연결된 캘린더가 없습니다." };
  const list = (Array.isArray(days) ? days : []).map(String).filter(isDay).slice(0, 60);
  try { return { lines: await readCalendar(list) }; }
  catch (e) {
    console.error("캘린더 읽기 실패:", e instanceof Error ? e.message : "알 수 없음");
    return { error: "캘린더를 읽지 못했습니다. 서버 PC에서 Calendar Task가 켜져 있고 'AI 작업 플랫폼' 허용이 켜져 있는지 확인해 주세요." };
  }
}
/** 주간업무보고 설정: 구분(업무분장) 목록 · 보고서 구분 칸 · 제목 */
export async function saveWeeklyCfg(cfg: WkCfg): Promise<Res> {
  await requirePerm("update");
  const me = await requireUser();
  const secs = (Array.isArray(cfg?.secs) ? cfg.secs : []).map((s) => String(s).trim().slice(0, 30)).filter((s, i, a) => s && a.indexOf(s) === i).slice(0, 20);
  if (!secs.length) return { error: "구분을 하나 이상 남겨 주세요." };
  await saveWkCfg(me.id, { secs, who: String(cfg?.who ?? "").slice(0, 40), title: String(cfg?.title ?? "").slice(0, 60) });
  done();
  return { ok: "설정을 저장했습니다." };
}
/** 캘린더에서 바로 일정 넣기 */
export async function quickPlan(day: string, title: string, kind: string, from: string): Promise<Res> {
  await requirePerm("update");
  const me = await requireUser();
  const t = String(title ?? "").trim().slice(0, 200);
  if (!t) return { error: "일정 제목을 적어 주세요." };
  if (!isDay(day)) return { error: "날짜를 골라 주세요." };
  const p: Plan = { id: newId(), day, end: "", from: isHM(from) ? from : "", to: "", title: t, kind: pick(kind, PLAN_KINDS, "기타"), place: "", memo: "", repeat: "안 함", until: "", done: [] };
  await savePlans(me.id, [...(await loadPlans(me.id)), p]);
  done();
  return { ok: `${+day.slice(5, 7)}/${+day.slice(8, 10)} '${t}' 일정을 넣었습니다.` };
}
export async function removeWeek(monday: string): Promise<void> {
  await requirePerm("delete");
  const me = await requireUser();
  if (isDay(monday)) await deleteLog(me.id, monday);
  done();
}

// ---------------------------------------------------------------- 업무협조
export async function saveCoopForm(_prev: Res, f: FormData): Promise<Res> {
  await requirePerm("update");
  const me = await requireUser();
  const id = str(f, "id");
  const old = id ? await loadCoop(id) : null;
  const title = str(f, "title");
  if (!title) return { error: "협조 내용(제목)을 적어 주세요." };
  const due = str(f, "due"), asked = str(f, "asked") || todayKst();
  const status = pick<CoopStatus>(str(f, "status"), COOP_STATUS, old?.status ?? "접수");
  const c: Coop = {
    id: old?.id ?? newId(), dir: pick(str(f, "dir"), COOP_DIR, "받은 요청"), dept: pick(str(f, "dept"), DEPTS, "기타"),
    title: title.slice(0, 200), detail: str(f, "detail").slice(0, 4000), partner: str(f, "partner").slice(0, 60), owner: str(f, "owner").slice(0, 60) || me.name,
    asked: isDay(asked) ? asked : todayKst(), due: isDay(due) ? due : "", status, prio: str(f, "prio") === "긴급" ? "긴급" : "보통",
    doneAt: status === "완료" ? (old?.doneAt || todayKst()) : "", result: str(f, "result").slice(0, 4000),
    log: old?.log ?? [], by: old?.by ?? me.name, at: old?.at ?? nowKst(),
  };
  if (old && old.status !== c.status) c.log = [...c.log, { at: nowKst(), by: me.name, text: `상태: ${old.status} → ${c.status}` }];
  if (!old) c.log = [{ at: nowKst(), by: me.name, text: `${c.dir} 등록` }];
  await saveCoop(c);
  done();
  if (!old) redirect(`/misc/coop?id=${c.id}`);
  return { ok: "저장했습니다." };
}
export async function setCoopStatus(id: string, status: string): Promise<void> {
  await requirePerm("update");
  const me = await requireUser();
  const c = await loadCoop(id);
  if (!c || !(COOP_STATUS as readonly string[]).includes(status) || c.status === status) return;
  const s = status as CoopStatus;
  await saveCoop({ ...c, status: s, doneAt: s === "완료" ? todayKst() : isOpen({ ...c, status: s }) ? "" : c.doneAt,
    log: [...(c.log ?? []), { at: nowKst(), by: me.name, text: `상태: ${c.status} → ${s}` }] });
  done();
}
export async function addCoopLog(id: string, text: string): Promise<void> {
  await requirePerm("create");
  const me = await requireUser();
  const c = await loadCoop(id);
  const t = String(text ?? "").trim().slice(0, 2000);
  if (!c || !t) return;
  await saveCoop({ ...c, log: [...(c.log ?? []), { at: nowKst(), by: me.name, text: t }] });
  done();
}
export async function removeCoop(id: string): Promise<void> {
  await requirePerm("delete");
  await requireUser();
  await deleteCoop(id);
  done();
  redirect("/misc/coop");
}

// ---------------------------------------------------------------- 개인일정
export async function savePlanForm(_prev: Res, f: FormData): Promise<Res> {
  await requirePerm("update");
  const me = await requireUser();
  const id = str(f, "id");
  const title = str(f, "title"), day = str(f, "day");
  if (!title) return { error: "일정 제목을 적어 주세요." };
  if (!isDay(day)) return { error: "날짜를 골라 주세요." };
  const end = str(f, "end"), from = str(f, "from"), to = str(f, "to"), until = str(f, "until");
  const list = await loadPlans(me.id);
  const old = list.find((p) => p.id === id);
  const p: Plan = {
    id: old?.id ?? newId(), day, end: isDay(end) && end > day ? end : "", from: f.get("allday") === "on" || !isHM(from) ? "" : from,
    to: f.get("allday") === "on" || !isHM(to) ? "" : to, title: title.slice(0, 200), kind: pick(str(f, "kind"), PLAN_KINDS, "기타"),
    place: str(f, "place").slice(0, 100), memo: str(f, "memo").slice(0, 2000), repeat: pick(str(f, "repeat"), REPEATS, "안 함"),
    until: isDay(until) ? until : "", done: old?.done ?? [],
  };
  await savePlans(me.id, old ? list.map((x) => (x.id === p.id ? p : x)) : [...list, p]);
  done();
  if (old) redirect(`/misc/plan?d=${p.day}`);
  return { ok: `${p.day.slice(5).replace("-", "/")} '${p.title}' 일정을 넣었습니다.` };
}
/** 일정 끝냄 표시 (반복 일정은 그 회차만) */
export async function togglePlanDone(id: string, start: string): Promise<void> {
  await requirePerm("update");
  const me = await requireUser();
  const list = await loadPlans(me.id);
  await savePlans(me.id, list.map((p) => (p.id !== id ? p : { ...p, done: p.done.includes(start) ? p.done.filter((d) => d !== start) : [...p.done, start].slice(-400) })));
  done();
}
export async function removePlan(id: string): Promise<void> {
  await requirePerm("delete");
  const me = await requireUser();
  await savePlans(me.id, (await loadPlans(me.id)).filter((p) => p.id !== id));
  done();
}

// ---------------------------------------------------------------- 업무 중간 보고 (2026-12-22)
export async function saveMidRep(rep: import("@/lib/기타/midrep").MidRep): Promise<Res> {
  await requirePerm("update");
  const me = await requireUser();
  const { LIGHTS } = await import("@/lib/기타/midrep");
  const { saveMidRepRow } = await import("@/lib/기타/midStore");
  const day = String(rep?.day ?? "");
  if (!isDay(day)) return { error: "보고일을 알 수 없습니다." };
  const t = (v: unknown, n: number) => String(v ?? "").slice(0, n);
  const num = (v: unknown) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
  const items = (Array.isArray(rep.items) ? rep.items : []).slice(0, 80).map((i) => ({
    key: t(i.key, 200), cardId: t(i.cardId, 24), on: !!i.on, title: t(i.title, 200), sec: t(i.sec, 30),
    start: isDay(String(i.start)) ? String(i.start) : "", due: isDay(String(i.due)) ? String(i.due) : "",
    pct: num(i.pct), prev: i.prev === null || i.prev === undefined ? null : num(i.prev), light: pick(String(i.light), LIGHTS, "g"),
    sum: t(i.sum, 300), done: t(i.done, 3000), next: t(i.next, 3000), risk: t(i.risk, 1000), ask: t(i.ask, 500), askDue: t(i.askDue, 20), opts: t(i.opts, 200),
  })).filter((i) => i.key);
  if (!items.some((i) => i.on)) return { error: "보고에 넣을 업무를 하나 이상 골라 주세요." };
  const savedAt = nowKst();
  await saveMidRepRow(me.id, { day, name: me.name, to: rep.to === "ceo" ? "ceo" : "cha", items, note: t(rep.note, 3000), savedAt });
  done();
  return { ok: `저장했습니다 (${savedAt.slice(11, 16)}). 다음 보고 때 이 진행률과 비교합니다.` };
}
