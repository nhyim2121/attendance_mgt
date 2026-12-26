import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cardHtml, DEFAULT_INVITE, eul, fillMobile, normInvite, timeKr, type InviteData } from "@/lib/총무/invite";

const d: InviteData = { text: DEFAULT_INVITE, date: "2026-12-29", time: "17:00", place: "3층 대강당", prog: [{ start: "17:30", title: "개회" }, { start: "17:00", title: "접수" }] };
const tpl = readFileSync("src/lib/총무/party-script/Index.html", "utf8");

describe("송년회 초대장", () => {
  it("조사·시각", () => {
    expect([eul("여러분"), eul("가족 모두")]).toEqual(["을", "를"]);
    expect([timeKr("17:00"), timeKr("12:30"), timeKr("09:05")]).toEqual(["오후 5시", "오후 12시 30분", "오전 9시 5분"]);
  });
  it("모바일 틀에 채울 칸이 남지 않는다 (KEY·마감·부서는 party.ts가 채움)", () => {
    const h = fillMobile(tpl, d);
    expect(new Set(h.match(/__[A-Z_]+__/g))).toEqual(new Set(["__DEPTS__", "__DEADLINE__"]));
    expect(h).toContain("12월 29일(화) 오후 5시");
    expect(h.indexOf("접수</li>")).toBeLessThan(h.indexOf("개회</li>"));
  });
  it("문구의 꺾쇠는 글자로, 없는 값은 기본으로", () => {
    expect(cardHtml({ ...d, text: normInvite({ greet: "<script>x" }) })).toContain("&lt;script&gt;x");
    expect(normInvite({ ask: "" })).toEqual({ ...DEFAULT_INVITE, ask: "" });
  });
});
