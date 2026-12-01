/** 근태 캘린더 자료 (캘린더 화면·근태 대시보드 공용). 서버 전용.
 *  휴일·연장은 영업팀(임택권)·생산팀·품질팀(+직원 추가)은 근태 기록으로, 그 밖의 직원은 보고서·하이웍스에 적힌 것만. */
import "server-only";
import { type CalItem, CAL_TYPES } from "@/app/(app)/(hr)/calendar/types";
import { isHoliday } from "./analytics";
import { joinPlaceWork, splitPlaceWork } from "./daily";
import { getHolidays, getRule, loadBase } from "./data";
import { activeNames } from "./employees";
import { personMonth } from "./personMonth";
import { VACATION_TYPES } from "./vacation";
import * as store from "../store";
import { daysInMonth, makeDate } from "../time";

const WORK = ["휴일근무", "연장근무"];

export async function calItems(month: string) {
  const [base, rule, holidays] = await Promise.all([loadBase(), getRule(), getHolidays()]);
  const last = `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
  const deptOf = new Map(base.employees.map((e) => [e.name, e.dept]));
  // 근태 기입에서 직접 적은 근무지·업무내용이 있으면 그것으로 (보고서가 없는 날도 반영)
  const ov = new Map(base.overrides.map((o) => [`${o.employee}|${o.day}`, o]));
  const mine = base.leaves.filter((l) => CAL_TYPES.includes(l.type) && l.day.startsWith(month)).map((l) => {
    const o = ov.get(`${l.name}|${l.day}`);
    if (!o) return l;
    const [title, ...rest] = String(l.content).split("\n");
    if (WORK.includes(l.type)) {
      const [p0, w0] = splitPlaceWork(title);
      return { ...l, content: joinPlaceWork(o.place || p0, (l.type === "연장근무" ? o.workOt ?? o.work : o.work) || w0) };
    }
    return { ...l, content: [o.place ?? title, o.work ?? rest.join(" ")].filter(Boolean).join("\n") };
  });

  const employed = base.employees.filter((e) => activeNames([e], `${month}-01`, last).length > 0).map((e) => e.name);
  const extraAll = await store.getSetting<{ cal: string[]; edit: string[] }>("edit_scope_extra", { cal: [], edit: [] });
  const extra = (extraAll.cal ?? []).filter((x) => employed.includes(x));
  const inScope = (x: string) => ["생산팀", "품질팀"].includes(deptOf.get(x) ?? "") || x === "임택권" || extra.includes(x);
  const items = new Map<string, CalItem>(); // 같은 날·종류·근무지끼리 한 묶음
  const seen = new Set<string>();
  const put = (day: string, type: string, place: string, work: string, p: CalItem["people"][number]) => {
    if (seen.has(`${day}|${type}|${p.name}`)) return;
    seen.add(`${day}|${type}|${p.name}`);
    const k = `${day}|${type}|${place}`;
    const g = items.get(k) ?? { day, type, place, people: [] };
    g.people.push({ ...p, work });
    items.set(k, g);
  };
  const { build } = await personMonth(month);
  for (const x of employed.filter(inScope)) {
    for (const r of build(x).rows) {
      const miss = (r.proof?.missing ?? []).filter((k) => WORK.includes(k));
      for (const k of new Set([...r.kinds.filter((t) => WORK.includes(t)), ...miss]))
        put(r.day, k, r.place.trim(), r.work.trim(), { name: x, dept: deptOf.get(x) ?? "", in: r.clock_in, out: r.clock_out, miss: miss.includes(k), ok: !miss.includes(k) && !!r.proof?.need.length });
    }
  }
  for (const l of mine) {
    const [head, ...rest] = String(l.content).split("\n").map((t) => t.trim());
    const [place, work] = WORK.includes(l.type) ? splitPlaceWork(head ?? "") : [head ?? "", rest.join(" ").trim()];
    put(l.day, l.type, place, work, { name: l.name, dept: deptOf.get(l.name) ?? "" });
  }
  const order = base.employees.map((e) => e.name);
  const list = [...items.values()].sort((a, b) => a.day.localeCompare(b.day) || CAL_TYPES.indexOf(a.type) - CAL_TYPES.indexOf(b.type) || a.place.localeCompare(b.place, "ko"));
  for (const g of list) g.people.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  const hols: Record<string, string> = {};
  for (let i = 1; i <= daysInMonth(month); i++) {
    const d = makeDate(+month.slice(0, 4), +month.slice(5), i)!;
    if (isHoliday(d, rule, holidays)) hols[d] = holidays[d] ?? "";
  }
  /** 휴가 (대시보드 달력): 같은 날·종류끼리 */
  const off = new Map<string, CalItem>();
  for (const l of base.leaves) {
    if (!VACATION_TYPES.includes(l.type) || !l.day.startsWith(month)) continue;
    const g = off.get(`${l.day}|${l.type}`) ?? { day: l.day, type: "휴가", place: l.type, people: [] };
    if (!g.people.some((p) => p.name === l.name)) g.people.push({ name: l.name, dept: deptOf.get(l.name) ?? "" });
    off.set(`${l.day}|${l.type}`, g);
  }
  return { list, off: [...off.values()], mine, hols, employed, extra, inScope };
}
