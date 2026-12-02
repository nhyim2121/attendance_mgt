/** 직원별 근태 연장근무: 18시부터 인정 (2026-12-02) */
import { expect, it } from "vitest";
import { DEFAULT_RULE } from "@/lib/config";
import { hoursFor } from "@/lib/인사노무/payHours";
import { ts } from "@/lib/time";

const er = { ...DEFAULT_RULE, start: 510, end: 1050, roundMin: 30 };
const day = (out: string) => ({ day: "2026-12-01", out: ts("2026-12-01") + (+out.slice(0, 2) * 60 + +out.slice(3)) * 60_000, holiday: false }) as never;
it("연장은 18:00부터", () => {
  expect(hoursFor("연장근무", "", "연장(20:00)", undefined, er)).toEqual({ hours: 2, calc: "18:00~20:00" });
  expect(hoursFor("연장근무", "", "연장(18:00)", undefined, er).hours).toBe(0);
  expect(hoursFor("연장근무", "", "연장(01:00)", undefined, er).hours).toBe(7); // 자정 넘김
  expect(hoursFor("연장근무", "", "", day("19:47"), er)).toEqual({ hours: 1.5, calc: "18:00~19:30" });
  expect(hoursFor("연장근무", "", "", day("18:20"), er).hours).toBe(0);
});
