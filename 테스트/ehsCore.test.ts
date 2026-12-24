/** 04 산업안전보건 할 일 기간·위반 우려·일정판 칸 (2026-12-24) */
import { describe, expect, it } from "vitest";
import { buildTodos, cellMark, cleanPlan, examplePlan, periodOf, RULES } from "@/lib/안전보건/core";

describe("기간", () => {
  it("매일·매주·매월·분기·반기·매년", () => {
    expect(periodOf("매일", "2026-12-24")).toMatchObject({ key: "D:2026-12-24", due: "2026-12-24" });
    expect(periodOf("매주", "2026-12-24")).toMatchObject({ key: "W:2026-12-21", due: "2026-12-25" }); // 목 → 월~금
    expect(periodOf("매월", "2026-02-10")).toMatchObject({ key: "M:2026-02", due: "2026-02-28" });
    expect(periodOf("분기", "2026-11-03")).toMatchObject({ key: "Q:2026-4", start: "2026-10-01", due: "2026-12-31" });
    expect(periodOf("반기", "2026-03-01")).toMatchObject({ key: "H:2026-1", due: "2026-06-30" });
    expect(periodOf("매년", "2026-03-01", "01-31")).toMatchObject({ key: "Y:2026", due: "2026-01-31" });
  });
});

describe("할 일", () => {
  const rule = RULES.find((r) => r.id === "d-check1")!;
  it("어제(평일) 안 했으면 위반 우려, 쓰기 시작한 날 전은 세지 않음", () => {
    const [t] = buildTodos([rule], {}, "2026-12-24", "2026-12-01");
    expect(t.missed?.key).toBe("D:2026-12-23");
    expect(buildTodos([rule], {}, "2026-12-24", "2026-12-24")[0].missed).toBeNull();
    // 월요일이면 앞 금요일
    expect(buildTodos([rule], {}, "2026-12-28", "2026-12-01")[0].missed?.key).toBe("D:2026-12-25");
  });
  it("했으면 위반 우려 없음, 기한 임박·법령 개정", () => {
    const done = { "d-check1|D:2026-12-23": { by: "가", at: "2026-12-23 08:00:00" } };
    expect(buildTodos([rule], done, "2026-12-24", "2026-12-01")[0].missed).toBeNull();
    const y = RULES.find((r) => r.id === "y-sup")!; // 매년 12-31, 30일 전부터 임박
    const [t] = buildTodos([y], {}, "2026-12-24", "2026-12-24", { oshRule: { date: "20270101", seen: "20260101" } });
    expect(t).toMatchObject({ soon: true, left: 7, lawChanged: true });
  });
});

describe("연간 일정판", () => {
  const ev = (date: string, done: boolean) => ({ id: date, row: "r", date, title: "", done, note: "" });
  it("칸 표시", () => {
    expect(cellMark([], "2026-12", "2026-12-24")).toBeNull();
    expect(cellMark([ev("2026-05-20", true)], "2026-05", "2026-12-24")).toMatchObject({ kind: "d" });
    expect(cellMark([ev("2026-12-19", false)], "2026-12", "2026-12-24")).toMatchObject({ kind: "x" });
    expect(cellMark([ev("2026-12-29", false), ev("2026-12-30", false)], "2026-12", "2026-12-24")).toMatchObject({ kind: "s", n: 2 });
    expect(cellMark([ev("2027-02-01", false)], "2027-02", "2026-12-24")).toMatchObject({ kind: "p" });
  });
  it("예시 일정은 시안 A 그대로, 저장 검사는 없는 업무의 일정을 버린다", () => {
    const p = examplePlan();
    expect(p.rows).toHaveLength(10);
    expect(p.events.filter((e) => e.row === "ex7")).toHaveLength(12);
    const c = cleanPlan({ rows: [{ id: "a", group: "9-9", title: " x " }], events: [{ id: "1", row: "a", date: "2026-01-01" }, { id: "2", row: "b", date: "2026-01-01" }, { id: "3", row: "a", date: "bad" }] });
    expect(c.rows[0]).toMatchObject({ group: "4-1", title: "x" });
    expect(c.events.map((e) => e.id)).toEqual(["1"]);
  });
});
