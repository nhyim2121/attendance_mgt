/** 출장지 주소 (과태료 확인용): 비고·일정표와 따로 저장되고 보고서·근태 판정에는 나오지 않는다 */
import { describe, expect, it } from "vitest";
import { noteAddr, noteMemo, parsePlan, placeBook, type ReportRow, reportToLeaves, withAddr, withMemo, withPlan } from "@/lib/인사노무/daily";
import { renderReportHtml } from "@/lib/인사노무/reportPaper";

const row = (x: Partial<ReportRow>): ReportRow => ({ section: "근태", ord: 1, dept: "생산팀", rank: "대리", name: "홍길동", types: "출장", title: "가나전력", detail: "점검", value: "", note: "", day: "2026-12-21", ...x });

describe("출장지 주소", () => {
  it("비고·일정표·주소가 서로 지우지 않는다", () => {
    let n = withMemo("", "연구과제");
    n = withAddr(n, "경기 하남시 1");
    expect([noteMemo(n), noteAddr(n)]).toEqual(["연구과제", "경기 하남시 1"]);
    n = withPlan(n, { "2026-12-21": ["가", "나", "서산 2"], "2026-12-22": ["다", "라"] });
    expect([noteMemo(n), noteAddr(n)]).toEqual(["연구과제", "경기 하남시 1"]);
    expect(parsePlan(n)).toEqual({ "2026-12-21": ["가", "나", "서산 2"], "2026-12-22": ["다", "라"] });
    expect(noteAddr(withMemo(n, "바꿈"))).toBe("경기 하남시 1");
    expect(withAddr(withMemo(withPlan(n, null), ""), "")).toBe("");
  });
  it("보고서와 근태 판정은 주소가 없을 때와 똑같다", () => {
    const rows = (a: string) => [row({ note: withAddr("확인", a) }), row({ section: "휴일근무", types: "2026-12-20", title: "가나전력 / 조립", note: withAddr("", a) }),
      row({ name: "김철수", value: "2026-12-21~2026-12-22", note: withPlan("", { "2026-12-21": ["가", "나", a], "2026-12-22": ["다", "라", a] }) })];
    expect(renderReportHtml("2026-12-21", rows("하남시 비밀로 1"))).toBe(renderReportHtml("2026-12-21", rows("")));
    expect(reportToLeaves(rows("하남시 비밀로 1"))).toEqual(reportToLeaves(rows("")));
  });
  it("전에 간 곳: 최근 것부터, 나중에 주소 없이 적어도 예전 주소를 기억한다", () => {
    expect(placeBook([row({ day: "2026-12-03" }), row({ day: "2026-12-01", note: withAddr("", "하남 1") }), row({ day: "2026-12-02", section: "휴일근무", title: "사아기계 / 점검", note: withAddr("", "당진 2") }),
      row({ day: "2026-12-04", title: "1공장" }), row({ day: "2026-12-04", types: "연차", title: "개인사정" })])).toEqual([["가나전력", "하남 1"], ["사아기계", "당진 2"]]);
  });
});
