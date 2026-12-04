/** 잔업시간 및 수당계산서 (2026-12-02, 엑셀 '잔업시간계산'과 법정 기준표) */
import { describe, expect, it } from "vitest";
import { classify, dailyPay, monthPay } from "@/lib/인사노무/overtimePay";

const er = { start: 510, end: 1050, roundMin: 30 };
const T = (s: string) => +s.slice(0, 2) * 60 + +s.slice(3);
describe("시간대 나누기", () => {
  it("평일: 18~22시 150%, 22~06시 200%, 조출 150%, 17:30~18:00은 세지 않음", () => {
    expect(classify([[T("17:30"), T("23:30")]], "평일", er)).toMatchObject({ wOt: 4, wNight: 1.5 });
    expect(classify([[T("05:30"), T("08:30")]], "평일", er)).toMatchObject({ wEarly: 2.5, wNight: 0.5 });
  });
  it("토요일: 기본 150%(점심 뺌), 연장 150%, 심야 200%", () => {
    expect(classify([[T("08:30"), T("23:00")]], "토요일", er)).toMatchObject({ sBase: 8, sOt: 4, sNight: 1 });
  });
  it("일요일·공휴일: 기본 150%, 야간 200%, 심야 250%, 자정 넘김", () => {
    expect(classify([[T("08:30"), T("01:00") + 1440]], "휴일", er)).toMatchObject({ hBase: 8, hOt: 4, hNight: 3 });
  });
});
it("엑셀 예시: 일요일 08:30~17:30, 시급 17,230원 → 206,760원 (시급이 다르면 금액도 다름)", () => {
  const row = (o: object) => ({ day: "2026-11-01", wd: "일", holiday: true, clock_in: "08:23:19", clock_out: "17:40:17", in_type: "휴일(08:30)", out_type: "휴일(17:30)", inAuto: "", outAuto: "",
    pay: { reg: 0, night: 0, items: [{ kind: "휴일근무", state: "Y", hours: 8, calc: "", how: "proof" }] }, ...o }) as never;
  expect(monthPay([row({})], 17230, er, {}).total).toBe(206760);
  expect(monthPay([row({})], 12000, er, {}).total).toBe(144000);
  // 인정하지 않은 근무는 빼고, 평일 연장(20:00) 2시간 = 2 × 17,230 × 1.5
  expect(monthPay([row({ pay: { reg: 0, night: 0, items: [{ kind: "휴일근무", state: "W", hours: 8, calc: "", how: "proof" }] } })], 17230, er, {}).total).toBe(0);
  const ot = row({ day: "2026-11-03", wd: "화", holiday: false, in_type: "", out_type: "연장(20:00)", pay: { reg: 8, night: 0, items: [{ kind: "연장근무", state: "Y", hours: 2, calc: "", how: "proof" }] } });
  expect(monthPay([ot], 17230, er, {}).total).toBe(51690);
  // 토요일 공휴일이면 휴일(주휴일) 배율
  const sat = row({ day: "2026-11-07", wd: "토", in_type: "휴일(08:30)", out_type: "휴일(20:00)" });
  expect(monthPay([sat], 10000, er, {}).total).toBe(8 * 15000 + 2 * 15000);
  expect(monthPay([sat], 10000, er, { "2026-11-07": "공휴일" }).total).toBe(8 * 15000 + 2 * 20000);
});
it("사용자 확정 배율 (2026-12-02): 휴일 심야 250%, 토요일 연장·야간은 평일과 같음", () => {
  const n = (d: string, a: string, b: string) => { const h = classify([[T(a), T(b) + (T(b) <= T(a) ? 1440 : 0)]], d as never, er); return h; };
  expect(n("휴일", "22:00", "02:00")).toMatchObject({ hNight: 4 });
  expect(n("토요일", "18:00", "23:00")).toMatchObject({ sOt: 4, sNight: 1 });
  const row = { day: "2026-11-01", wd: "일", holiday: true, clock_in: "", clock_out: "", in_type: "휴일(18:00)", out_type: "휴일(23:00)", inAuto: "", outAuto: "",
    pay: { reg: 0, night: 0, items: [{ kind: "휴일근무", state: "Y", hours: 5, calc: "", how: "proof" }] } } as never;
  expect(monthPay([row], 10000, er, {}).total).toBe(4 * 20000 + 25000); // 18~22 200% + 22~23 250%
});
it("토요일 근무는 연장근무 (공휴일인 토요일은 휴일근무), 예전 휴일근무 신청서도 인정", async () => {
  const { kindsOf, isSatOt, proofOf } = await import("@/lib/인사노무/proof");
  const d = { leave: "", in: 1, out: 2 };
  expect(isSatOt("2026-11-07", {})).toBe(true);
  expect(isSatOt("2026-11-07", { "2026-11-07": "공휴일" })).toBe(false);
  expect(kindsOf(d, "휴일(17:30)", true, "휴일(08:30)", true)).toEqual(["연장근무"]);
  expect(kindsOf(d, "휴일(17:30)", true, "휴일(08:30)", false)).toEqual(["휴일근무"]);
  const att = [{ id: 1, name: "가나다", dayFrom: "2026-11-07", dayTo: "2026-11-07", type: "휴일근무", fileName: "a.pdf" }];
  expect(proofOf("가나다", "2026-11-07", ["연장근무"], att, [], "생산팀", true).missing).toEqual([]);
});
it("토요일 연장근무의 신청서는 휴일근무 기준 (휴일근무만 신청서인 사람도 토요일은 신청서 필요)", async () => {
  const { proofOf } = await import("@/lib/인사노무/proof");
  expect(proofOf("김운경", "2026-11-07", ["연장근무"], [], [], "영업팀", true).need).toEqual(["연장근무"]); // 휴일근무만 신청서 → 토요일 필요
  expect(proofOf("김운경", "2026-11-03", ["연장근무"], [], [], "영업팀", false).need).toEqual([]); // 평일 연장은 신청서 없이
  expect(proofOf("가나다", "2026-11-07", ["연장근무"], [], ["연장근무"], "생산팀", true).need).toEqual(["연장근무"]); // 연장만 면제 → 토요일은 필요
});

it("일당제 금액은 십의 자리에서 반올림해 100원 단위 (2026-12-04): 시급 23,125원 연장 1시간 → 23,100원", () => {
  const ot = { day: "2026-11-03", wd: "화", holiday: false, clock_in: "07:27:00", clock_out: "19:04:00", in_type: "", out_type: "연장(19:00)", inAuto: "", outAuto: "",
    pay: { reg: 8, night: 0, items: [{ kind: "연장근무", state: "Y", hours: 1, calc: "", how: "proof" }] } } as never;
  const c = monthPay([ot], 23125, er, {});
  const dp = dailyPay([ot], c, 23125, { daily: 185000, vat: 0.1 }, "9999-12-31", er);
  expect(dp.days[0]).toMatchObject({ baseWon: 185000, otWon: 23100, amount: 208100 });
  expect(dp.supply).toBe(208100);
  expect(dp.vat).toBe(20800); // 20,810 → 20,800
  expect(dp.total).toBe(228900);
});
