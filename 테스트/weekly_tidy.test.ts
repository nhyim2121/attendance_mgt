import { describe, expect, it } from "vitest";
import { DEFAULT_SECS, draftFromText, findDue, guessSec, guessStep, reportCols, tidyLine, blankCard } from "../src/lib/기타/weekly";

describe("주간업무일지 막 쓴 글 정리", () => {
  it.each([
    ["일단 오늘 11월 매입계산서 거래명세서 확인하고 매입장 입력했습니다.", "11월 매입계산서 거래명세서 확인하고 매입장 입력_완료"],
    ["12월 8일(월) 2공장 사무실 이전 홍길동랑 같이 진행할 예정이에요", "12/8 2공장 사무실 이전 진행 예정_with 홍길동"],
    ["OO발전 BFP 투찰 완료했고 1순위임", "OO발전 BFP 투찰_완료, 1순위"],
    ["OO상공회의소 AI심화교육 참석했음 홍길동 사원이랑 같이", "OO상공회의소 AI심화교육 참석_완료_with 홍길동"],
    ["12월 자금사용계획서 보고해야 함", "12월 자금사용계획서 보고 예정"],
    ["1. 2공장 화재보험 가입 완료", "2공장 화재보험 가입_완료"],
    ["OO대학교 계약학과 수시2차 모집 지원자 없어서 면접 미진행", "OO대학교 계약학과 수시2차 모집 지원자 없어서 면접 미진행"],
  ])("%s", (raw, want) => expect(tidyLine(raw)).toBe(want));

  it("카드 초안: 제목·줄·구분·기한", () => {
    const d = draftFromText("OO발전 BFP(2700kW) 반출정비 입찰 건\n투찰 완료했고 1순위 나왔습니다. 12/15까지 적격심사 서류 제출해야 함", DEFAULT_SECS, 2026);
    expect(d.title).toBe("OO발전 BFP(2700kW) 반출정비 입찰 건");
    expect(d.sec).toBe("영업·입찰");
    expect(d.due).toBe("2026-12-15");
    expect(d.lines.length).toBe(2);
    expect(guessStep(d.sec, d.lines.join(" "))?.label).toBe("적격심사·서류 제출");
  });
  it("구분·날짜 짐작", () => {
    expect(guessSec("11월 매출계산서 발행", DEFAULT_SECS)).toBe("회계·자금");
    expect(guessSec("일학습병행 훈련비 신청", DEFAULT_SECS)).toBe("인사·노무");
    expect(findDue("변경계약완료(~28.11.30)", 2026)).toBe("");
    expect(findDue("2026.12.10 마감", 2026)).toBe("2026-12-10");
  });
  it("보고서 칸: 전주(한 일)·금주(할 일)를 구분별로", () => {
    const a = { ...blankCard("1", "회계·자금"), title: "11월 자금사용 마감", status: "완료" as const };
    const b = { ...blankCard("2", "영업·입찰"), title: "입찰업무수행", done: ["투찰완료_1순위"], next: ["1순위 적격심사 진행"] };
    const { last, next } = reportCols([a, b], DEFAULT_SECS);
    expect(last.find((x) => x.sec === "회계·자금")!.items[0].title).toBe("11월 자금사용 마감_완료");
    expect(next.find((x) => x.sec === "영업·입찰")!.items[0].lines).toEqual(["1순위 적격심사 진행"]);
    expect(next.find((x) => x.sec === "회계·자금")!.items).toEqual([]);
    expect(last.map((x) => x.sec)).toEqual(DEFAULT_SECS);
  });
});

describe("한 줄짜리 업무", () => {
  it("완료 한 줄 → 제목만, 상태 완료", () => {
    const d = draftFromText("11월 매출계산서 발행했습니다", DEFAULT_SECS, 2026);
    expect(d).toMatchObject({ title: "11월 매출계산서 발행", lines: [], status: "완료", sec: "회계·자금" });
  });
  it("예정 한 줄 → 다음 주 할 일", () => {
    const d = draftFromText("12월 8일 2공장 사무실 이전 진행할 예정", DEFAULT_SECS, 2026);
    expect(d).toMatchObject({ status: "진행중", future: true, due: "2026-12-08", sec: "총무·시설" });
  });
});

describe("제조업 구분 짐작", () => {
  it.each([
    ["2026년 한국남동발전 스마트 CCTV 지원사업", "정부지원사업"],
    ["2공장 이전 관련 전산 장비 및 네트워크 검토", "전산·보안"],
    ["원자재 단가 재협상 및 발주", "구매·자재"],
    ["ISO 9001 사후심사 준비", "품질·인증"],
    ["동절기 안전교육 실시", "안전·환경"],
    ["2공장 화재보험 가입", "총무·시설"],
    ["일학습병행 훈련비 신청", "인사·노무"],
    ["OO발전 BFP 적격심사 서류 제출", "영업·입찰"],
  ])("%s → %s", (t, want) => expect(guessSec(t, DEFAULT_SECS)).toBe(want));
  it("예전 구분 카드는 다시 짐작", async () => {
    const { fitSecs } = await import("../src/lib/기타/weekly");
    const c = { ...blankCard("1", "자금 및 회계"), title: "11월 매출계산서 발행" };
    expect(fitSecs([c], DEFAULT_SECS)[0].sec).toBe("회계·자금");
  });
});
