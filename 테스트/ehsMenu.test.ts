/** 04 산업안전보건 업무 구분 10개가 메뉴 묶음·첫 사용 화면·업무분장에 같이 들어가는지 (2026-12-24) */
import { describe, expect, it } from "vitest";
import { DUTIES } from "@/lib/대시/duties";
import { sectionOfPath, SECTIONS, SOON } from "@/lib/대시/menu";

describe("산업안전보건 업무 구분", () => {
  const ehs = SECTIONS.find((s) => s.key === "ehs")!;
  it("메뉴 = 대시보드 + 업무 구분 + 10개 묶음, 첫 화면은 대시보드", () => {
    expect(ehs.groups.map((g) => g.label)).toEqual(["대시보드", "업무 구분", "관리체계", "안전보건교육", "위험성평가", "근골격계", "건강관리", "작업환경·MSDS", "점검·검사", "사고·재해", "보건관리 위탁", "보호구"]);
    expect(ehs.dash).toBe("/ehs");
    expect(ehs.groups.find((g) => g.label === "관리체계")?.home).toBe("/ehs/system");
  });
  it("묶음마다 첫 사용 화면에 하는 일·주기가 있다", () => {
    for (let i = 1; i <= 10; i++) {
      const s = SOON[`ehs-${i}`];
      expect(s.section).toBe("ehs");
      expect(s.tasks?.length).toBeGreaterThan(0);
      expect(s.plan.length).toBeGreaterThan(0);
    }
    expect(DUTIES.ehs.filter((g) => g.no.startsWith("4-"))).toHaveLength(10);
  });
  it("다른 메뉴 화면은 ?from=ehs로 걸어 위쪽 메뉴 위치가 그대로", () => {
    expect(sectionOfPath("/soon/ehs-3")).toBe("ehs");
    expect(sectionOfPath("/ehs/duties")).toBe("ehs");
    expect(sectionOfPath("/ehs/report")).toBe("ehs");
    expect(sectionOfPath("/ehs")).toBe("ehs");
    expect(sectionOfPath("/ga/ppe")).not.toBe("ehs");
  });
});
