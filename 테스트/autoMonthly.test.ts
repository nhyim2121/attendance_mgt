/** 1년 미만 월차 자동 생성·만료 (2026-12-02, 가짜 이름) */
import { describe, expect, it } from "vitest";
import type { Employee } from "@/lib/인사노무/employees";
import type { Leave } from "@/lib/인사노무/hiworks";
import { carryAdjusts, leaveBook } from "@/lib/인사노무/leaveBook";
import { autoMonthly, type HwStatus } from "@/lib/인사노무/leaveStatus";
import { DEFAULT_POLICY, leaveBalances } from "@/lib/인사노무/vacation";
import { reportNames, type ReportRow } from "@/lib/인사노무/daily";

const P = { ...DEFAULT_POLICY, prorateRound: "halfRound" as const };
const hw = (o: Partial<HwStatus>): HwStatus => ({ fy: 2026, name: "가나다", loginId: "", empNo: "", joinDate: null, state: "정상", granted: 6, grant: { 정기: 6, 포상: 0, 기타: 0 }, used: {}, remain: 6, months: {}, exportedAt: "2026-11-05 11:49", baseDay: "2026-11-05", edited: "", ...o });
const emp = (o: Partial<Employee>) => ({ name: "가나다", dept: "생산팀", rank: "", joinDate: "2026-04-15", leaveDate: null, ord: 1, ...o }) as Employee;
const lv = (day: string, type = "연차", name = "가나다") => ({ day, name, dept: "", rank: "", type, content: "", note: "", sheet: "휴가관리" }) as Leave;

describe("월차 자동", () => {
  it("숫자 날짜 뒤 입사일마다 +1, 같은 날은 두 번 더하지 않음", () => {
    expect(autoMonthly(hw({}), "2026-04-15", "2026-11-14", P, []).granted).toBe(6);
    const a = autoMonthly(hw({}), "2026-04-15", "2026-11-15", P, []);
    expect(a).toMatchObject({ granted: 7, remain: 7, grant: { 정기: 7 } });
    expect(a.auto).toContain("11/15");
    expect(autoMonthly(hw({}), "2026-04-15", "2026-12-15", P, []).granted).toBe(8);
    expect(autoMonthly(hw({ granted: 7, baseDay: "2026-12-01" }), "2026-04-15", "2026-12-02", P, []).granted).toBe(7); // 12/1에 직접 준 뒤
    expect(autoMonthly(hw({ granted: 7, baseDay: "2026-12-01" }), "2026-04-15", "2026-11-10", P, []).granted).toBe(6); // 앞 날짜로 보면 되돌림
  });
  it("2~10일 입사는 입사월 1일을 더해 12일, 1일 입사는 11일", () => {
    expect(autoMonthly(hw({ granted: 11 }), "2026-01-02", "2026-12-31", P, []).granted).toBe(12);
    expect(autoMonthly(hw({ granted: 10 }), "2026-01-01", "2026-12-31", P, []).granted).toBe(11);
  });
  it("입사 1년이 되면 남은 월차 만료 (연차 몫은 그대로)", () => {
    // 2027년: 비례 연차 + 월차. 2026-04-20 입사 → 2027 연차 10.5
    const s = hw({ fy: 2027, granted: 13.5, grant: { 정기: 13.5, 포상: 0, 기타: 0 }, remain: 13.5, baseDay: "2027-04-01", exportedAt: "2027-04-01 09:00" });
    const items = [{ day: "2027-02-01", days: 1 }];
    expect(autoMonthly(s, "2026-04-20", "2027-04-19", P, items).granted).toBe(13.5);
    const x = autoMonthly(s, "2026-04-20", "2027-04-20", P, items);
    expect(x.granted).toBe(11.5); // 월차 3 − 쓴 1 = 2 만료
    expect(x.auto).toContain("만료");
  });
  it("하이웍스 잔여: 선사용한 1년 미만도 생성 − 사용", () => {
    const b = leaveBook([emp({ joinDate: "2026-04-20" })], [], [], 2026, P, [hw({ granted: 6, used: { 연차: 3, 월차: 5 }, remain: 1 })])("2026-12-02").bal[0];
    expect(b).toMatchObject({ total: 7, used: 8, remain: -1 });
  });
  it("해가 바뀌면 남은 월차를 넘기고, 1년 날 만료", () => {
    const emps = [emp({ joinDate: "2026-06-22" })], leaves = [lv("2026-09-01"), lv("2027-03-02")];
    const adj = carryAdjusts(emps, leaves, [], 2027, P, []);
    expect(adj).toHaveLength(1);
    expect(adj[0].days).toBe(5); // 2026년 월차 6(7~12월) − 1
    const at = (d: string) => leaveBalances(emps, leaves, adj, 2027, d, P)[0];
    const before = at("2027-06-21"), after = at("2027-06-22");
    expect(before.total - before.annual).toBe(10); // 이월 5 + 1~5월 5
    expect(after.expired).toBe(9); // 10 − 쓴 1
    expect(after.remain).toBe(after.annual);
    expect(carryAdjusts(emps, leaves, [{ id: 1, name: "가나다", fy: 2027, days: 2, reason: "2026년 잔여 이월", createdBy: "", createdAt: "" }], 2027, P, [])).toHaveLength(0);
  });
});

it("출장과 교육에 함께 적힌 사람은 한 명", () => {
  const r = { section: "근태", ord: 0, dept: "", rank: "", name: "가나다", types: "출장,교육", title: "", detail: "", value: "", note: "" } as ReportRow;
  const n = reportNames([r]);
  expect(new Set([...n.출장, ...n.교육]).size).toBe(1);
});

it("연차 현황은 일일 보고서 휴가를 세지 않는다 (휴가 등록·파일만)", () => {
  const emps = [emp({ joinDate: "2020-01-02" })];
  const b = leaveBalances(emps, [lv("2026-11-03"), { ...lv("2026-11-04"), sheet: "사이트" } as Leave], [], 2026, "2026-12-01", P)[0];
  expect(b.used).toBe(1);
});
