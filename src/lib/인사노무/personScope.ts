/** 직원별 근태(근무 확인부)와 잔업·수당 계산에 보이는 직원 (2026-12-02 사용자 결정, 두 화면 같이 적용).
 *  기본: 생산팀(조진호 제외), 품질팀(김동수 제외), 영업팀은 임택권만, 일학습병행 김진호. 그 밖의 직원은 돋보기(직원 추가)로 넣으면 설정(edit_scope_extra.edit)에 남는다. */
import "server-only";
import type { WorkRule } from "../config";
import type { Base } from "./data";
import { activeNames } from "./employees";
import type { CapsRecord } from "./loader";
import * as store from "../store";

export const inDefaultScope = (name: string, dept: string) =>
  (dept === "생산팀" && name !== "조진호") || (dept === "품질팀" && name !== "김동수") || name === "임택권" || name === "김진호";

export async function personScope(month: string, base: Base, records: CapsRecord[], rule: WorkRule, want = "") {
  const present = new Set(records.map((r) => r.emp));
  // 그 달 캡스 기록이 있는 직원 + 기록이 없어도 직접 기입한 날이 있거나 직원별 근무 기준(도제 등)이 있는 재직자
  const typedIn = new Set(base.overrides.filter((o) => o.day.startsWith(month)).map((o) => o.employee));
  const employed = new Set(base.employees.filter((e) => activeNames([e], `${month}-01`, `${month}-31`).length > 0).map((e) => e.name));
  let all = base.roster.map((r) => r.name).filter((x) => present.has(x) || (employed.has(x) && (typedIn.has(x) || !!rule.byEmp?.[x])));
  if (!all.length) all = [...present].sort();
  const extraAll = await store.getSetting<{ cal: string[]; edit: string[] }>("edit_scope_extra", { cal: [], edit: [] });
  const extra = (extraAll.edit ?? []).filter((x) => all.includes(x));
  const deptOf = Object.fromEntries(base.employees.map((e) => [e.name, e.dept]));
  const inScope = (x: string) => inDefaultScope(x, deptOf[x] ?? "") || extra.includes(x);
  return { names: all.filter((x) => inScope(x) || x === want), outside: all.filter((x) => !inScope(x)), extra, deptOf };
}
