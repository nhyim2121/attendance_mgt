/** 업무 체크리스트 · 연락처 카드 저장 (서버 전용). 모양은 checks.ts · contacts.ts */
import { getSetting, setSetting } from "../store";
import { addDays, type DateStr } from "../time";
import type { ChecksData } from "./checks";
import { type ContactsData, emptyFreq, FREQ_N } from "./contacts";

const ckKey = (uid: string) => `checks:${uid}`;
export async function loadChecks(uid: string): Promise<ChecksData> {
  const d = await getSetting<Partial<ChecksData> | null>(ckKey(uid), null);
  return { start: d?.start ?? {}, orders: d?.orders ?? [], reqs: d?.reqs ?? [], end: d?.end ?? {} };
}
/** 90일 넘은 날짜 기록·끝난 지 30일 넘은 요청은 지운다 */
export async function saveChecks(uid: string, d: ChecksData, today: DateStr) {
  const keep = addDays(today, -90), keepReq = addDays(today, -30);
  const pick = <T,>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).filter(([k]) => k >= keep));
  await setSetting(ckKey(uid), {
    start: pick(d.start), end: pick(d.end), orders: d.orders.filter((o) => o.day >= keep).slice(-200),
    reqs: d.reqs.filter((r) => !r.done || (r.doneAt ?? r.day) >= keepReq).slice(-300),
  });
}

const ctKey = (uid: string) => `contacts:${uid}`;
export async function loadContacts(uid: string): Promise<ContactsData> {
  const d = await getSetting<Partial<ContactsData> | null>(ctKey(uid), null);
  const f = d?.freq ?? emptyFreq();
  return { mine: d?.mine ?? null, freq: { base: f.base ?? "", rows: Array.from({ length: FREQ_N }, (_, i) => f.rows?.[i] ?? { name: "", dept: "", ext: "" }) }, vendors: d?.vendors ?? [] };
}
export const saveContacts = (uid: string, d: ContactsData) => setSetting(ctKey(uid), d);
