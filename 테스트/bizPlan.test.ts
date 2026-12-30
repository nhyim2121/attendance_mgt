import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanPlan, mergePlan, PLAN_KEY, planHtml } from "@/lib/경영기획/plan";
import { areaOfPath, menuFor, sectionOfPath } from "@/lib/대시/menu";

const st = vi.hoisted(() => ({ user: null as null | { role: string }, db: {} as Record<string, unknown> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ currentUser: async () => st.user }));
vi.mock("@/lib/store", () => ({
  getSetting: async (k: string, f: unknown) => st.db[k] ?? f,
  setSetting: async (k: string, v: unknown) => { await new Promise((r) => setTimeout(r, 5)); st.db[k] = v; },
}));
const { GET } = await import("@/app/api/plan/app/[[...file]]/route");
const { POST } = await import("@/app/api/plan/save/route");
const get = (...file: string[]) => GET(new Request("http://x"), { params: Promise.resolve({ file }) });
const post = (body: string, type = "application/json") => POST(new Request("http://x", { method: "POST", headers: { "Content-Type": type }, body }));

beforeEach(() => { st.user = { role: "관리자" }; st.db = {}; });

describe("사업계획서", () => {
  it("메뉴: 06 경영기획·지원에 관리자만 보인다", () => {
    expect(sectionOfPath("/plan/biz")).toBe("plan");
    expect(areaOfPath("/plan/biz")).toBe("");
    const has = (admin: boolean, areas: string[] | null) => menuFor(admin, areas).some((a) => a.groups.some((g) => g.items.some((i) => i.href === "/plan/biz")));
    expect(has(true, null)).toBe(true);
    expect(has(false, ["hr", "ga", "cert"])).toBe(false);
  });
  it("고친 칸만 합치고 null은 지운다, 이상한 칸은 거절", () => {
    expect(mergePlan({ "hr.c0.b": "30명", "u1.s2": "x" }, { "hr.c0.b": "33명", "u1.s2": null, "hr.n.cmp": 7, "m3.1": "" })).toEqual({ "hr.c0.b": "33명", "hr.n.cmp": 7, "m3.1": "" });
    for (const bad of [{ __proto__x: "a" }, { "a b": "x" }, { "hr.n.cmp": 999 }, { "hr.c0.b": { x: 1 } }, [], null]) expect(() => mergePlan({}, bad)).toThrow();
    expect(cleanPlan({ ok: "a", "<x>": "b" })).toEqual({ ok: "a" });
  });
  it("내용에 </script>가 있어도 화면이 깨지지 않는다", () => {
    const h = planHtml('<head></head><script src="lib/a.js"></script>', { k: "</script>$&" }, "v1");
    expect(h).toContain('{"k":"\\u003c/script>$&"}');
    expect(h).toContain('src="/api/plan/app/a.js?v=v1"');
  });
  it("관리자만 열고 저장한다", async () => {
    st.user = null; expect((await get()).status).toBe(401); expect((await post("{}")).status).toBe(401);
    st.user = { role: "담당자" }; expect((await get("plan-form.js")).status).toBe(403); expect((await post("{}")).status).toBe(403);
  });
  it("화면·스크립트를 주고 없는 파일은 404", async () => {
    st.db[PLAN_KEY] = { "hr.c0.b": "33명" };
    const html = await (await get()).text();
    expect(html).toContain('window.PLAN_SITE={v:{"hr.c0.b":"33명"}}');
    expect(html).not.toContain('src="lib/'); expect(html).not.toContain("../public");
    expect((await get("plan-design.js")).status).toBe(200);
    for (const f of [["index.html"], ["..", "plan.ts"], ["x.js"]]) expect((await get(...f)).status).toBe(404);
  });
  it("동시에 저장해도 서로 지우지 않는다", async () => {
    const r = await Promise.all([post('{"hr.c0.b":"1명"}'), post('{"ga.c0.b":"2대"}'), post('{"c.day":"3일"}')]);
    expect(r.map((x) => x.status)).toEqual([200, 200, 200]);
    expect(st.db[PLAN_KEY]).toEqual({ "hr.c0.b": "1명", "ga.c0.b": "2대", "c.day": "3일" });
    expect((await post('{"a b":"x"}')).status).toBe(400); expect((await post("{")).status).toBe(400); expect((await post("{}", "text/plain")).status).toBe(415);
  });
});
