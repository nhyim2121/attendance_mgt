/** 06 경영기획·지원 › 사업계획 › 2027년 사업계획서 (2026-12-30 시안 적용).
 *  화면은 plan-app/의 index.html·js 그대로 iframe에 띄운다(내용 쓰기 → 시안 골라 출력). 쓴 내용만 settings에 칸 이름 → 값으로 저장. */
export type PlanValues = Record<string, string | number>;
/** 고친 칸만 보낸다. null = 그 칸을 처음 내용으로 */
export type PlanPatch = Record<string, string | number | null>;
export const PLAN_KEY = "biz_plan_2027";
export const PLAN_FILES = ["pptxgen.bundle.js", "plan-logo.js", "plan-ppt.js", "plan-form.js", "plan-example.js", "plan-visual.js", "plan-design.js"] as const;
const KEY = /^[a-z][\w]{0,20}(\.\w{1,20}){0,4}$/;
const okValue = (v: unknown): v is string | number => (typeof v === "string" && v.length <= 5000) || (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 50);

/** 저장된 값에서 모양이 맞는 칸만 */
export function cleanPlan(v: unknown): PlanValues {
  const out: PlanValues = {};
  if (v && typeof v === "object" && !Array.isArray(v)) for (const [k, x] of Object.entries(v)) if (KEY.test(k) && okValue(x)) out[k] = x;
  return out;
}
/** 고친 칸을 합친다. 모양이 틀린 칸이 하나라도 있으면 저장하지 않는다 */
export function mergePlan(cur: unknown, patch: unknown): PlanValues {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new Error("저장할 내용이 올바르지 않습니다.");
  const out = cleanPlan(cur);
  for (const [k, x] of Object.entries(patch)) {
    if (!KEY.test(k) || (x !== null && !okValue(x))) throw new Error(`저장할 수 없는 칸이 있습니다: ${k.slice(0, 40)}`);
    if (x === null) delete out[k]; else out[k] = x;
  }
  if (Object.keys(out).length > 5000) throw new Error("칸이 너무 많습니다.");
  return out;
}
/** index.html에 저장된 내용과 스크립트 주소를 넣는다 */
export function planHtml(html: string, values: PlanValues, ver: string): string {
  const data = JSON.stringify(values).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  return html.replaceAll("../public/fonts/", "/fonts/")
    .replace(/<script src="lib\/([\w.-]+)"/g, (_, f: string) => `<script src="/api/plan/app/${f}?v=${ver}"`)
    .replace("</head>", () => `<script>window.PLAN_SITE={v:${data}}</script></head>`);
}
