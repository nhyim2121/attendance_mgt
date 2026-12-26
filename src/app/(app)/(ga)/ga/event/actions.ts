"use server";
/** 사내 행사: 초대장 웹 앱 주소·마감 저장 (관리자만) */
import { revalidatePath } from "next/cache";
import { requireAdmin, requirePerm } from "@/lib/auth";
import { loadEventCfg, loadEventFixes, saveEventCfg, saveEventFixes } from "@/lib/총무/party";
import { INVITE_KEY, normInvite, type InviteText } from "@/lib/총무/invite";
import { getSetting, setSetting } from "@/lib/store";
import { KINDS, normPrep, PREP_KEY, PST, templateCheck, templateProg, type Prep, type PrepEvent, type PrepType } from "@/lib/총무/partyPrep";

export async function saveEventSetup(url: string, deadline: string): Promise<{ ok?: string; error?: string }> {
  await requirePerm("update");
  await requireAdmin();
  const u = url.trim();
  if (u && !/^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(u)) return { error: "웹 앱 주소는 https://script.google.com/macros/s/…/exec 모양이어야 합니다" };
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(deadline)) return { error: "마감 시각이 올바르지 않습니다" };
  const cfg = await loadEventCfg();
  await saveEventCfg({ ...cfg, url: u, deadline });
  revalidatePath("/ga/event");
  return { ok: "저장했습니다" };
}

/** 참석/불참·가족 수 직접 고치기. a가 null이면 고친 것을 지우고 시트 답으로 되돌린다. f: 가족 수 (null이면 시트 그대로) */
export async function setEventAnswer(name: string, a: "참석" | "불참" | null, g: string, d: string, f: number | null = null): Promise<{ ok?: string; error?: string }> {
  await requirePerm("update");
  await requireAdmin();
  const n = name.trim(), k = n.replace(/\s+/g, "");
  if (!k) return { error: "이름이 없습니다" };
  if (a !== null && a !== "참석" && a !== "불참") return { error: "참석 또는 불참만 고를 수 있습니다" };
  if (f !== null && !(Number.isInteger(f) && f >= 0 && f <= 20)) return { error: "가족 수는 0~20명으로 적어 주세요" };
  const fx = await loadEventFixes();
  if (a === null) delete fx[k];
  else fx[k] = { a, n, g: String(g || "본사"), d: String(d || ""), at: new Date().toISOString(), ...(a === "참석" && f !== null ? { f } : {}) };
  await saveEventFixes(fx);
  revalidatePath("/ga/event");
  return { ok: a === null ? `${n}: 시트 답으로 되돌렸습니다` : `${n}: ${a}${a === "참석" && f !== null ? ` · 가족 ${f}명` : ""}(으)로 고쳤습니다` };
}

/** 초대장 문구 저장 (모바일 초대장·접이 카드) */
export async function saveInvite(text: InviteText): Promise<{ ok?: string; error?: string }> {
  await requirePerm("update");
  await requireAdmin();
  const t = normInvite(text);
  if (!t.to || !t.title) return { error: "받는 분과 큰 문구를 적어 주세요" };
  await setSetting(INVITE_KEY, t);
  revalidatePath("/ga/event/card");
  return { ok: "저장했습니다. 접이 카드에는 바로 반영됩니다" };
}

// ---------------------------------------------------------------- 준비 보드: 체크리스트 · 식순 · 경품 (2026-12-21 시안 C)

type Res = { ok?: string; error?: string };
const pid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const str = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);
const ymd = (v: unknown) => { const s = str(v, 10); return /^\d{4}-\d\d-\d\d$/.test(s) ? s : ""; };
const hm = (v: unknown) => { const s = str(v, 5); return /^\d\d:\d\d$/.test(s) ? s : ""; };
const int = (v: unknown, lo: number, hi: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo; };
const pick = (v: unknown, list: readonly string[], def: string) => (list.includes(String(v)) ? String(v) : def);

async function loadPrep(): Promise<Prep> { return normPrep(await getSetting<Partial<Prep> | null>(PREP_KEY, null)); }
async function savePrep(p: Prep) { await setSetting(PREP_KEY, p); revalidatePath("/ga/event/prep"); revalidatePath("/ga/event/card"); }
async function guard() { await requirePerm("update"); await requireAdmin(); }

/** 한 줄 등록·고치기 (id 없으면 새로) */
export async function prepUpsert(type: PrepType, raw: Record<string, unknown>): Promise<Res> {
  await guard();
  const p = await loadPrep();
  const id = str(raw.id, 40) || pid();
  if (type === "check") {
    const task = str(raw.task); if (!task) return { error: "할 일을 적어 주세요" };
    const cat = str(raw.cat, 30) || "기타";
    if (!p.cats.includes(cat)) p.cats.push(cat);
    const x = { id, cat, task, owner: str(raw.owner, 40), due: ymd(raw.due), done: !!raw.done, note: str(raw.note, 300) };
    p.check = p.check.some((c) => c.id === id) ? p.check.map((c) => (c.id === id ? x : c)) : [...p.check, x];
  } else if (type === "prog") {
    const title = str(raw.title); if (!title) return { error: "순서 이름을 적어 주세요" };
    const start = hm(raw.start); if (!start) return { error: "시작 시각을 골라 주세요" };
    const x = { id, start, min: int(raw.min, 1, 600), title, desc: str(raw.desc, 300), who: str(raw.who, 60), kind: pick(raw.kind, KINDS, "본행사") };
    p.prog = p.prog.some((c) => c.id === id) ? p.prog.map((c) => (c.id === id ? x : c)) : [...p.prog, x];
  } else if (type === "prize") {
    const item = str(raw.item); if (!item) return { error: "품목을 적어 주세요" };
    const rank = str(raw.rank, 30) || "기타";
    if (!p.pcats.includes(rank)) p.pcats.push(rank);
    const x = { id, rank, item, qty: int(raw.qty, 1, 10000), price: int(raw.price, 0, 100_000_000), shop: str(raw.shop, 80), status: pick(raw.status, PST, "구매 전"), winners: str(raw.winners, 1000) };
    p.prize = p.prize.some((c) => c.id === id) ? p.prize.map((c) => (c.id === id ? x : c)) : [...p.prize, x];
  } else return { error: "알 수 없는 목록입니다" };
  await savePrep(p);
  return { ok: raw.id ? "고쳤습니다" : "등록했습니다" };
}

export async function prepRemove(type: PrepType, id: string): Promise<Res> {
  await guard();
  const p = await loadPrep();
  if (!["check", "prog", "prize"].includes(type)) return { error: "알 수 없는 목록입니다" };
  const before = p[type].length;
  if (type === "check") p.check = p.check.filter((x) => x.id !== id);
  else if (type === "prog") p.prog = p.prog.filter((x) => x.id !== id);
  else p.prize = p.prize.filter((x) => x.id !== id);
  if (p[type].length === before) return { error: "이미 지워졌습니다" };
  await savePrep(p);
  return { ok: "지웠습니다" };
}

export async function prepToggle(id: string, done: boolean): Promise<Res> {
  await guard();
  const p = await loadPrep();
  p.check = p.check.map((c) => (c.id === id ? { ...c, done } : c));
  await savePrep(p);
  return { ok: done ? "완료로 표시했습니다" : "완료를 풀었습니다" };
}

/** 행사 정보 (이름·날짜·시각·장소). 날짜를 바꾸면 체크리스트 기한을 같이 옮길지 고른다 */
export async function prepSetEvent(ev: PrepEvent, shift: boolean): Promise<Res> {
  await guard();
  const date = ymd(ev.date), time = hm(ev.time);
  if (!date || !time) return { error: "날짜·시각을 골라 주세요" };
  const p = await loadPrep();
  const diff = Math.round((Date.parse(date) - Date.parse(p.event.date)) / 864e5);
  if (shift && diff) p.check = p.check.map((c) => (c.due ? { ...c, due: new Date(Date.parse(`${c.due}T00:00:00Z`) + diff * 864e5).toISOString().slice(0, 10) } : c));
  p.event = { name: str(ev.name, 60) || "사내 행사", date, time, place: str(ev.place, 120) };
  await savePrep(p);
  return { ok: `행사 정보를 저장했습니다${shift && diff ? ` · 기한 ${diff > 0 ? "+" : ""}${diff}일 옮김` : ""}` };
}

/** 구분 목록 고치기 (체크리스트 kind='check' · 경품 kind='prize'): rows = 새 순서대로 { from: 원래 이름(새 구분이면 ''), name: 새 이름 }.
 *  이름을 바꾸면 그 구분의 할 일·경품도 같이, 목록에서 빠진 구분의 것은 moveTo 구분으로 옮긴다 */
export async function prepSetCats(rows: { from: string; name: string }[], moveTo: string, kind: "check" | "prize" = "check"): Promise<Res> {
  await guard();
  const p = await loadPrep();
  const names = rows.map((r) => str(r.name, 30)).filter(Boolean);
  if (!names.length) return { error: "구분이 하나는 있어야 합니다" };
  if (new Set(names).size !== names.length) return { error: "같은 이름의 구분이 두 개 있습니다" };
  const rename = new Map(rows.filter((r) => r.from && str(r.name, 30)).map((r) => [r.from, str(r.name, 30)]));
  const target = names.includes(moveTo) ? moveTo : names[names.length - 1];
  let moved = 0;
  const to = (c: string) => { const t = rename.get(c); if (t) return t; moved++; return target; };
  if (kind === "prize") { p.prize = p.prize.map((x) => ({ ...x, rank: to(x.rank) })); p.pcats = names; }
  else { p.check = p.check.map((c) => ({ ...c, cat: to(c.cat) })); p.cats = names; }
  await savePrep(p);
  return { ok: `${kind === "prize" ? "경품" : "체크리스트"} 구분을 저장했습니다${moved ? ` · 지운 구분의 ${kind === "prize" ? "경품" : "할 일"} ${moved}개를 '${target}'(으)로 옮김` : ""}` };
}

/** 기본 틀로 채우기 (비어 있는 목록만) */
export async function prepSeed(): Promise<Res> {
  await guard();
  const p = await loadPrep();
  const added: string[] = [];
  if (!p.check.length) { p.check = templateCheck(p.event.date, pid); for (const c of p.check) if (!p.cats.includes(c.cat)) p.cats.push(c.cat); added.push(`체크리스트 ${p.check.length}개`); }
  if (!p.prog.length) { p.prog = templateProg(p.event.time, pid); added.push(`식순 ${p.prog.length}개`); }
  if (!added.length) return { error: "이미 채워져 있습니다" };
  await savePrep(p);
  return { ok: `기본 틀로 채웠습니다: ${added.join(", ")} · 담당과 기한을 고쳐 쓰세요` };
}
