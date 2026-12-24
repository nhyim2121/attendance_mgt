"use server";
/** 04 산업안전보건 서버 동작: 연간 일정 저장, 할 일 체크, 할 일 추가·숨기기, 안전 현황판, 이행 보고, 법령 확인 */
import { revalidatePath } from "next/cache";
import { requirePerm } from "@/lib/auth";
import { cleanPlan, CYCLES, type Cycle, DUTIES9, GROUPS, LAWS, newId, type Plan, type RepState, type Report, type Rule } from "@/lib/안전보건/core";
import * as S from "@/lib/안전보건/store";
import { isDateStr, nowKst } from "@/lib/time";

type Res = { ok?: string; error?: string };
const fail = (e: unknown): Res => ({ error: e instanceof Error ? e.message : String(e) });
const done = (msg: string): Res => { revalidatePath("/ehs", "layout"); return { ok: msg }; };

export async function savePlanAction(p: Plan): Promise<Res> {
  try {
    await requirePerm("update");
    await S.savePlan(cleanPlan(p));
    return done("저장했습니다.");
  } catch (e) { return fail(e); }
}

/** 할 일 체크 (key = `${ruleId}|${periodKey}`) */
export async function toggleTodoAction(key: string, on: boolean, note = ""): Promise<Res> {
  try {
    const u = await requirePerm("update");
    if (!/^[^|\s]{1,60}\|[DWMQHY]:[\d-]+$/.test(key)) return { error: "잘못된 할 일입니다." };
    const d = await S.loadDone();
    if (on) d[key] = { by: u.name, at: nowKst(), ...(note ? { note: note.slice(0, 200) } : {}) };
    else delete d[key];
    await S.saveDone(d);
    return done(on ? "했음으로 표시했습니다." : "체크를 풀었습니다.");
  } catch (e) { return fail(e); }
}

export async function addTaskAction(v: { group: string; cycle: string; task: string; how: string; due: string }): Promise<Res> {
  try {
    await requirePerm("create");
    const task = v.task.trim().slice(0, 100);
    if (!task) return { error: "할 일을 적어 주세요." };
    if (!GROUPS.some((g) => g.no === v.group)) return { error: "업무 구분을 골라 주세요." };
    if (!CYCLES.includes(v.cycle as Cycle)) return { error: "주기를 골라 주세요." };
    const due = /^\d{2}-\d{2}$/.test(v.due) ? v.due : undefined;
    const t = await S.loadTasks();
    const r: Rule = { id: newId("c-"), group: v.group, cycle: v.cycle as Cycle, task, how: v.how.trim().slice(0, 200) || undefined, custom: true, ...(due && v.cycle === "매년" ? { due } : {}) };
    await S.saveTasks({ ...t, custom: [...t.custom, r] });
    return done(`'${task}'을(를) 추가했습니다.`);
  } catch (e) { return fail(e); }
}

/** 직접 추가한 할 일은 지우고, 예시 할 일은 숨긴다 (되살리기 가능) */
export async function removeTaskAction(id: string, restore = false): Promise<Res> {
  try {
    await requirePerm("delete");
    const t = await S.loadTasks();
    if (t.custom.some((r) => r.id === id)) await S.saveTasks({ ...t, custom: t.custom.filter((r) => r.id !== id) });
    else await S.saveTasks({ ...t, hidden: restore ? t.hidden.filter((x) => x !== id) : [...new Set([...t.hidden, id])] });
    return done(restore ? "되살렸습니다." : "목록에서 뺐습니다.");
  } catch (e) { return fail(e); }
}

export async function saveBoardAction(b: S.Board): Promise<Res> {
  try {
    await requirePerm("update");
    const goal = Math.max(1, Math.min(10000, Math.round(Number(b.goal) || 500)));
    await S.saveBoard({ lastAccident: isDateStr(b.lastAccident) ? b.lastAccident : "", goal, slogan: String(b.slogan ?? "").slice(0, 80), sloganNote: String(b.sloganNote ?? "").slice(0, 40) });
    return done("안전 현황판을 저장했습니다.");
  } catch (e) { return fail(e); }
}

export async function saveReportAction(half: string, r: Report): Promise<Res> {
  try {
    const u = await requirePerm("update");
    if (!/^\d{4}-[12]$/.test(half)) return { error: "반기를 확인해 주세요." };
    const states: RepState[] = ["이행", "진행 중", "미이행", "해당 없음"];
    const clean: Report = {
      summary: String(r.summary ?? "").slice(0, 2000), next: String(r.next ?? "").slice(0, 2000), writer: String(r.writer ?? "").slice(0, 40),
      items: DUTIES9.map((_, i) => ({ text: String(r.items?.[i]?.text ?? "").slice(0, 500), state: states.includes(r.items?.[i]?.state) ? r.items[i].state : "미이행" })),
      savedAt: nowKst(), savedBy: u.name,
    };
    const all = await S.loadReports();
    await S.saveReports({ ...all, [half]: clean });
    return done("보고 내용을 저장했습니다.");
  } catch (e) { return fail(e); }
}

/** 법령 확인 인증키 저장 + 바로 확인 */
export async function saveLawOcAction(oc: string): Promise<Res> {
  try {
    await requirePerm("update");
    const cur = await S.loadLaw();
    await S.saveLaw({ ...cur, oc: oc.trim().slice(0, 60), checkedAt: "" });
    const r = await S.checkLaws(true);
    return r.error && !Object.keys(r.items).length ? { error: r.error } : done("법령 시행일을 받아 왔습니다.");
  } catch (e) { return fail(e); }
}
export async function checkLawsAction(): Promise<Res> {
  try {
    await requirePerm("update");
    const r = await S.checkLaws(true);
    return r.error && !Object.keys(r.items).length ? { error: r.error } : done("법령을 다시 확인했습니다.");
  } catch (e) { return fail(e); }
}
/** 개정된 법령을 확인했음 (그 시행일을 확인한 날짜로) */
export async function ackLawAction(key: string): Promise<Res> {
  try {
    await requirePerm("update");
    if (!LAWS.some((l) => l.key === key)) return { error: "법령을 확인해 주세요." };
    const cur = await S.loadLaw();
    const it = cur.items[key];
    if (it) await S.saveLaw({ ...cur, items: { ...cur.items, [key]: { ...it, seen: it.date } } });
    return done("확인했음으로 표시했습니다.");
  } catch (e) { return fail(e); }
}
