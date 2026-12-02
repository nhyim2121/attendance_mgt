"use server";
import { requirePerm } from "@/lib/auth";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getRule, loadBase } from "@/lib/인사노무/data";
import { noProofFor } from "@/lib/config";
import { offKey, PROOF_CHECK_NAME, PROOF_KINDS, PROOF_NO_KEY, PROOF_OFF_KEY, proofNeedFor } from "@/lib/인사노무/proof";
import { syncReports } from "@/lib/인사노무/reportSync";
import * as store from "@/lib/store";
import { dayLabel, isDateStr, parseClock, todayKst } from "@/lib/time";
import { type Close, CLOSE_KEY, CLOSE_STEPS, closeKey, type PayState } from "@/lib/인사노무/payView";
import { personMonth } from "@/lib/인사노무/personMonth";

/** 담당 확인이 끝난 달인가 (직원|월) */
const closedSet = async () => {
  const c = await store.getSetting<Record<string, Close>>(CLOSE_KEY, {});
  return (emp: string, day: string) => !!c[closeKey(emp, day.slice(0, 7))]?.own;
};
const OWNER = "김도아"; // 담당 확인 칸에 남는 이름 (로그인 이름이 관리자라서)
const LOCKED = "담당 확인이 끝난 달이라 고칠 수 없습니다. 고치려면 먼저 확인을 풀어 주세요.";

const FIELDS = ["clock_in", "in_type", "clock_out", "out_type", "place", "note", "work", "work_ot"] as const;

/** changes: [{employee, day, 필드: 값, mates?}] 바뀐 필드만. mates(같이 근무한 직원)에게는 같은 날 근무지·인원·업무내용을 함께 넣는다. */
export async function saveEdits(changes: (store.OverrideChange & { mates?: string[] })[]): Promise<{ ok?: string; error?: string }> {
  await requirePerm("update");
  const user = await requireUser();
  const bad: string[] = [];
  const clean = changes.filter((c) => isDateStr(c.day) && c.employee).map((c) => {
    const out: store.OverrideChange = { employee: c.employee, day: c.day };
    for (const f of FIELDS) {
      if (!(f in c)) continue;
      let v = String(c[f] ?? "").trim();
      if ((f === "clock_in" || f === "clock_out") && v) {
        if (parseClock(v) === null) bad.push(`${c.day} ${v}`);
        if (v.split(":").length === 2) v += ":00";
        v = v.padStart(8, "0");
      }
      out[f] = v;
    }
    return out;
  });
  if (bad.length) return { error: `시각 형식이 맞지 않습니다 (HH:MM): ${bad.join(", ")}` };
  const closed = await closedSet();
  if (clean.some((c) => closed(c.employee, c.day))) return { error: LOCKED };
  const skipped = new Set<string>(); // 확인이 끝난 달이라 건드리지 않은 사람
  // 같이 근무한 직원: 같은 날 근무지(있으면)·업무내용(있으면)을 똑같이, 인원은 "나를 뺀 같이 일한 사람"으로
  // 예) 김환복이 이정헌·조승연을 고르면 이정헌 = 김환복 조승연, 조승연 = 김환복 이정헌
  const mateRows: store.OverrideChange[] = [];
  const copyFrom = new Map<string, string>(); // '직원|날짜' -> 고른 사람 (보고서 줄 복사용)
  for (const c of changes) {
    if (!isDateStr(c.day) || !Array.isArray(c.mates)) continue;
    const place = String(c.place ?? "").trim(), work = String(c.work ?? "").trim(), work_ot = String(c.work_ot ?? "").trim();
    const mates = [...new Set(c.mates.map((x) => String(x).trim()).filter((x) => x && x !== c.employee))];
    const group = [c.employee, ...mates];
    const words = String(c.note ?? "").split(/[\s,·/]+/).filter(Boolean);
    const rest = words.filter((w) => !group.includes(w)); // 이름이 아닌 글은 그대로 둔다
    for (const m of mates) {
      if (closed(m, c.day)) { skipped.add(m); continue; }
      if ([...clean, ...mateRows].some((x) => x.employee === m && x.day === c.day)) continue;
      const note = [...group.filter((x) => x !== m), ...rest].join(" ");
      mateRows.push({ employee: m, day: c.day, note, ...(place ? { place } : {}), ...(work ? { work } : {}), ...(work_ot ? { work_ot } : {}) });
      copyFrom.set(`${m}|${c.day}`, c.employee);
    }
  }
  const n = await store.saveOverrides([...clean, ...mateRows], user.loginId);
  // 일일 근태현황 보고서에도 근무지·업무내용 반영 (보고서가 있는 날만)
  const emps = (await loadBase()).employees;
  const info = (name: string) => { const e = emps.find((x) => x.name === name); return { dept: e?.dept ?? "", rank: e?.rank ?? "" }; };
  const synced = await syncReports([...clean, ...mateRows].map((c) => ({ ...c, copyFrom: copyFrom.get(`${c.employee}|${c.day}`) })),
    user.loginId, info);
  revalidatePath("/", "layout");
  const who = [...new Set(mateRows.map((r) => r.employee))];
  return { ok: `${clean[0]?.employee ?? ""}: ${n - mateRows.length}일을 저장했습니다.${who.length ? ` 같이 근무한 ${who.join(", ")}에게도 ${mateRows.length}건 반영했습니다.` : ""}${synced ? ` 일일 근태현황 보고서 ${synced}일치에도 반영했습니다.` : ""}${skipped.size ? ` 같이 근무한 ${[...skipped].join(", ")}은(는) 담당 확인이 끝난 달이라 바꾸지 않았습니다.` : ""}` };
}

export async function revertEdits(employee: string, days: string[]): Promise<{ ok?: string; error?: string }> {
  await requirePerm("update");
  await requireUser();
  const ds = days.filter(isDateStr);
  if (!ds.length) return { error: "되돌릴 날짜를 골라 주세요." };
  const closed = await closedSet();
  if (ds.some((d) => closed(employee, d))) return { error: LOCKED };
  await store.clearOverrides(employee, ds);
  revalidatePath("/", "layout");
  return { ok: `${employee}: ${ds.map((d) => dayLabel(d)).join(", ")}을(를) 원래 값으로 되돌렸습니다.` };
}

/** 휴일·연장근무 인정 (2026-11-30, 첨부 대신): 켜면 그날 그 근무를 '신청서 받음'으로 표시하고, 끄면 지운다. 여러 건을 한꺼번에.
 *  내용이 빈 증빙 한 줄(파일 이름 PROOF_CHECK_NAME)로 저장하므로, 근태 홈·할 일·근태 기입이 모두 '인정'으로 본다. 첨부 파일은 건드리지 않는다. */
async function setProof(employee: string, items: { day: string; kind: string }[], on: boolean): Promise<{ ok?: string; error?: string }> {
  await requirePerm("update");
  const user = await requireUser();
  const list = items.filter((x) => isDateStr(x.day) && (PROOF_KINDS as readonly string[]).includes(x.kind)).slice(0, 200);
  if (!employee || !list.length) return { error: "인정할 근무를 골라 주세요." };
  const days = list.map((x) => x.day).sort();
  const atts = (await store.loadAttachments(days[0], days[days.length - 1])).filter((a) => a.name === employee && a.fileName === PROOF_CHECK_NAME);
  // 신청서 없이 인정되는 근무는 '끈 목록'(설정)에 넣고 뺀다
  const [rule, base] = await Promise.all([getRule(), loadBase()]);
  const need = proofNeedFor(employee, base.employees.find((e) => e.name === employee)?.dept ?? "").filter((k) => !noProofFor(rule, employee).includes(k));
  const free = list.filter((x) => !need.includes(x.kind));
  if (free.length) {
    const cur = await store.getSetting<string[]>(PROOF_OFF_KEY, []);
    const keys = free.map((x) => offKey(employee, x.day, x.kind));
    await store.setSetting(PROOF_OFF_KEY, on ? cur.filter((k) => !keys.includes(k)) : [...new Set([...cur, ...keys])]);
  }
  let n = 0;
  for (const { day, kind } of list) {
    const mine = atts.filter((a) => a.type === kind && a.dayFrom <= day && a.dayTo >= day);
    if (on && !mine.length) {
      await store.addAttachment({ name: employee, dayFrom: day, dayTo: day, type: kind, title: `${kind} 신청서 확인`, fileName: PROOF_CHECK_NAME,
        mime: "text/plain", uploadedBy: user.name }, new Uint8Array());
      n++;
    } else if (!on) for (const a of mine) { await store.deleteAttachment(a.id); n++; }
  }
  revalidatePath("/", "layout");
  return { ok: `${n}건` };
}

/** 근무 확인부의 확인 도장: Y = 인정, N = 인정 안 함, W = 확인 대기로 되돌림 (2026-12) */
export async function setPayState(employee: string, items: { day: string; kind: string }[], state: PayState): Promise<{ ok?: string; error?: string }> {
  await requirePerm("update");
  const list = items.filter((x) => isDateStr(x.day) && (PROOF_KINDS as readonly string[]).includes(x.kind)).slice(0, 200);
  if (!employee || !list.length) return { error: "확인할 근무를 골라 주세요." };
  const closed = await closedSet();
  if (list.some((x) => closed(employee, x.day))) return { error: LOCKED };
  const keys = new Set(list.map((x) => offKey(employee, x.day, x.kind)));
  const cur = await store.getSetting<string[]>(PROOF_NO_KEY, []);
  const next = cur.filter((k) => !keys.has(k));
  if (state === "N") next.push(...keys);
  await store.setSetting(PROOF_NO_KEY, next);
  return setProof(employee, list, state === "Y");
}

/** 담당 확인을 하면 그 달이 잠기고, 그 뒤 팀장·직원 확인을 따로 한다. 담당 확인을 풀면 모두 풀린다. 직원 확인에는 그 직원 이름이 남는다. */
export async function setClose(employee: string, month: string, step: keyof Close, on: boolean): Promise<{ ok?: string; error?: string }> {
  await requirePerm("update");
  const user = await requireUser();
  const i = CLOSE_STEPS.findIndex(([k]) => k === step);
  if (i < 0 || !employee || !/^\d{4}-\d{2}$/.test(month)) return { error: "잘못된 요청입니다." };
  const all = await store.getSetting<Record<string, Close>>(CLOSE_KEY, {});
  const key = closeKey(employee, month), cur: Close = { ...all[key] };
  if (on) {
    if (i > 0 && !cur.own) return { error: "담당 확인을 먼저 해 주세요." };
    if (step === "own") {
      const wait = (await personMonth(month)).build(employee).rows.reduce((t, r) => t + r.pay.items.filter((x) => x.state === "W").length, 0);
      if (wait) return { error: `확인 대기 ${wait}건을 먼저 처리해 주세요.` };
    }
    cur[step] = { by: step === "own" ? OWNER : step === "staff" ? employee : user.name, at: todayKst() };
  } else if (step === "own") for (const k of Object.keys(cur) as (keyof Close)[]) delete cur[k];
  else delete cur[step];
  const next = { ...all };
  if (Object.keys(cur).length) next[key] = cur; else delete next[key];
  await store.setSetting(CLOSE_KEY, next);
  revalidatePath("/", "layout");
  return { ok: on ? `${CLOSE_STEPS[i][1]} 했습니다.` : "확인을 풀었습니다." };
}

/** 휴일·연장 달력(cal)·근태 기입(edit)에 기본 범위 밖으로 더 보일 직원 (돋보기로 넣은 사람) */
export async function saveEditScope(view: "cal" | "edit", names: string[]): Promise<{ ok?: string; error?: string }> {
  await requirePerm("update");
  if (view !== "cal" && view !== "edit") return { error: "잘못된 화면입니다." };
  const cur = await store.getSetting<{ cal: string[]; edit: string[] }>("edit_scope_extra", { cal: [], edit: [] });
  const next = { ...cur, [view]: [...new Set(names.map((x) => String(x).trim()).filter(Boolean))].slice(0, 100) };
  await store.setSetting("edit_scope_extra", next);
  revalidatePath("/person");
  revalidatePath("/pay");
  revalidatePath("/calendar");
  return { ok: "저장했습니다." };
}
