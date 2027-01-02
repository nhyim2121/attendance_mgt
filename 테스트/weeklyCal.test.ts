/** 주간업무일지: 캘린더 줄 읽기·합치기, 일지 칸, 통계·기간 집계 */
import { describe, expect, it } from "vitest";
import { calKey, daysToRead, mergeCal, mergeText, parseDay, sheetOf } from "@/lib/기타/calLines";
import { blankCard, cardsOfWeek, DEFAULT_SECS, guessSec, rowsFromCards, type WCard } from "@/lib/기타/weekly";
import { inPeriod, periodStat, rate, weekRows, weekStat } from "@/lib/기타/weekStats";
import { emptyLog } from "@/lib/기타/work";

const MON = "2026-12-07";
let n = 0;
const id = () => `n${++n}`;
const card = (p: Partial<WCard>): WCard => ({ ...blankCard(id(), "기타"), ...p });
const raw = (text: string, done = false) => ({ text, done });
const merge = (cards: WCard[], day: string, lines: { text: string; done: boolean }[], skip: string[] = []) => mergeCal(cards, parseDay(day, lines), skip, MON, DEFAULT_SECS, id, [day]);

describe("캘린더 줄 읽기", () => {
  it("꾸밈을 빼고, 제목 줄은 업무로 세지 않는다", () => {
    expect(parseDay(MON, [raw("[보건]"), raw("- 방문검진 실시"), raw('<font color="#B27575">[+]송년회(17:00~)</font>', true), raw(" ")]))
      .toEqual([{ day: MON, text: "방문검진 실시", done: false, head: "보건" }, { day: MON, text: "송년회(17:00~)", done: true, head: "보건" }]);
  });
  it("[완료] 아래는 완료, [개인]은 가져오지 않는다", () => {
    expect(parseDay(MON, [raw("[완료]"), raw("명판 제작"), raw("[개인]"), raw("병원"), raw("[진행]"), raw("기술자 등록"), raw("[개인] 약속")]).map((l) => [l.text, l.done]))
      .toEqual([["명판 제작", true], ["기술자 등록", false]]);
  });
});

describe("일지에 합치기", () => {
  it("새 줄을 넣고, 다시 불러와도 겹치지 않는다", () => {
    const a = merge([], MON, [raw("단가입찰 투찰", true), raw("비품 정리")]);
    expect(a.added).toBe(2);
    expect(a.cards.map((c) => [c.title, c.status, c.sec, c.day])).toEqual([["단가입찰 투찰", "완료", "영업·입찰", MON], ["비품 정리", "진행중", "총무·시설", MON]]);
    const b = merge(a.cards, MON, [raw("단가입찰 투찰", true), raw("비품 정리", true)]);
    expect([b.added, b.closed, b.cards[1].status]).toEqual([0, 1, "완료"]);
  });
  it("일지에서 고친 글·구분·체크는 그대로 둔다", () => {
    const a = merge([], MON, [raw("비품 정리")]).cards;
    const mine = [{ ...a[0], title: "비품 정리(2층)", sec: "기타", status: "완료" as const }];
    expect(merge(mine, MON, [raw("비품 정리")]).cards).toEqual(mine);
  });
  it("일지에서 뺀 줄은 다시 넣지 않는다", () => expect(merge([], MON, [raw("비품 정리")], [calKey(MON, "비품  정리")]).cards).toEqual([]));
  it("다음 주 칸은 할 일만 가져온다", () => {
    const r = merge([], "2026-12-14", [raw("자격 확인", true), raw("개찰 확인")]);
    expect(r.cards.map((c) => c.title)).toEqual(["개찰 확인"]);
    expect(sheetOf(r.cards, DEFAULT_SECS, MON)).toMatchObject({ done: [], next: [{ items: [{ text: "개찰 확인" }] }] });
  });
  it("이어받은 업무: 지난주 줄에 취소선을 그으면 완료, 이번 주에 다시 적으면 한 건으로", () => {
    const old = "2026-12-03";
    const last = { ...emptyLog("a"), cards: [card({ title: "견적 확인", day: old, cal: calKey(old, "견적 확인") }), card({ title: "계획서 회수", day: old, cal: calKey(old, "계획서 회수") }), card({ title: "끝난 일", status: "완료" })] };
    const { cards, carried } = cardsOfWeek(null, last, DEFAULT_SECS, id);
    expect([carried, cards.map((c) => c.day)]).toEqual([2, ["", ""]]);
    expect(daysToRead(MON, cards)[0]).toBe(old);
    const r = mergeCal(cards, [...parseDay(old, [raw("견적 확인", true), raw("예전 다른 일")]), ...parseDay(MON, [raw("계획서 회수")])], [], MON, DEFAULT_SECS, id, [old, MON]);
    expect(r.cards.map((c) => [c.title, c.status, c.day])).toEqual([["견적 확인", "완료", ""], ["계획서 회수", "진행중", MON]]);
  });
});

describe("캘린더에서 고치거나 지운 줄", () => {
  const TUE = "2026-12-08";
  const two = (a: string[], b: string[] = []) => [...parseDay(MON, a.map((t) => raw(t))), ...parseDay(TUE, b.map((t) => raw(t)))];
  const sync = (cards: WCard[], lines: ReturnType<typeof two>, skip: string[] = [], keep: string[] = [], days = [MON, TUE]) => mergeCal(cards, lines, skip, MON, DEFAULT_SECS, id, days, keep);
  const base = () => sync([], two(["비품 정리", "견적 확인"])).cards;

  it("지운 줄은 일지에서도 빠지고, 직접 넣은 줄은 남는다", () => {
    const r = sync([...base(), card({ title: "직접 넣은 일", day: MON })], two(["견적 확인"]));
    expect([r.removed, r.cards.map((c) => c.title)]).toEqual([1, ["견적 확인", "직접 넣은 일"]]);
    expect(mergeText(r)).toBe("지운 줄 1건");
  });
  it("고친 글을 따라가고 같은 카드로 이어진다", () => {
    const a = base();
    const r = sync(a, two(["비품 정리 및 발주", "견적 확인"]));
    expect([r.edited, r.added, r.removed]).toEqual([1, 0, 0]);
    expect(r.cards[0]).toMatchObject({ id: a[0].id, title: "비품 정리 및 발주", cal: calKey(MON, "비품 정리 및 발주") });
  });
  it("일지에서 직접 고친 글·구분은 캘린더 글이 바뀌어도 그대로", () => {
    const a = base(); a[0] = { ...a[0], title: "창고 비품 정돈", sec: "기타" };
    expect(sync(a, two(["비품 정리 2층", "견적 확인"])).cards[0]).toMatchObject({ title: "창고 비품 정돈", sec: "기타", cal: calKey(MON, "비품 정리 2층") });
  });
  it("전혀 다른 글로 바꾸면 빼고 새로 넣는다", () => {
    const r = sync(base(), two(["소방 점검", "견적 확인"]));
    expect([r.removed, r.added, r.cards.map((c) => c.title)]).toEqual([1, 1, ["견적 확인", "소방 점검"]]);
  });
  it("다른 날로 옮기면 날짜만 바뀐다", () => {
    const a = base(), r = sync(a, two(["견적 확인"], ["비품 정리"]));
    expect([r.edited, r.removed, r.added]).toEqual([1, 0, 0]);
    expect(r.cards[0]).toMatchObject({ id: a[0].id, day: TUE });
  });
  it("취소선을 지우면 다시 진행중, 일지에서 바꾼 체크는 그대로", () => {
    const done = merge([], MON, [raw("비품 정리", true)]).cards;
    const back = merge(done, MON, [raw("비품 정리")]);
    expect([back.reopened, back.cards[0].status]).toEqual([1, "진행중"]);
    const mine = [{ ...done[0], status: "진행중" as const, pct: 0 }]; // 일지에서 체크를 푼 것
    expect(merge(mine, MON, [raw("비품 정리", true)]).cards[0].status).toBe("진행중");
  });
  it("한 일·메모나 요일 기록이 붙은 업무는 지워도 남긴다", () => {
    const a = base(); a[0].memo = "업체 회신 대기";
    const r = sync(a, two([], ["다른 일"]), [], [a[1].id]);
    expect([r.kept, r.removed, r.cards.map((c) => c.cal)]).toEqual([2, 0, [undefined, undefined, calKey(TUE, "다른 일")]]);
  });
  it("읽지 않은 날의 줄과, 한 줄도 못 읽었을 때는 지우지 않는다", () => {
    const a = base();
    expect(sync(a, two([], ["다른 일"]), [], [], [TUE]).removed).toBe(0);
    expect(sync(a, [])).toMatchObject({ empty: true, removed: 0, cards: a });
  });
  it("일지에서 뺀 줄은 캘린더에서 고쳐도 다시 들어오지 않는다", () => {
    const r = sync([], two(["비품 정리 및 발주"]), [calKey(MON, "비품 정리")]);
    expect([r.added, r.skip]).toEqual([0, [calKey(MON, "비품 정리 및 발주")]]);
  });
  it("두 번 합쳐도 결과가 같다", () => {
    const l = two(["비품 정리 및 발주"], ["견적 확인"]), a = sync(base(), l);
    const b = sync(a.cards, l, a.skip);
    expect([b.cards, mergeText(b)]).toEqual([a.cards, ""]);
  });
});

describe("구분 짐작 (캘린더에 자주 적는 말)", () => {
  it.each([["출하 성적서 3부 발행", "품질·인증"], ["제품 출하 일정", "영업·입찰"], ["준공식 준비", "총무·시설"], ["일자리전환 지원금 신청", "정부지원사업"], ["감사패 수령(택배 영업소)", "총무·시설"], ["건설기술인 자격 확인", "인사·노무"]])("%s → %s",
    (t, sec) => expect(guessSec(t, DEFAULT_SECS)).toBe(sec));
});

describe("일지·엑셀·통계", () => {
  const cards = [card({ title: "A", sec: "총무·시설", status: "완료", day: MON }), card({ title: "B", sec: "총무·시설", day: "2026-12-10" }), card({ title: "C", sec: "영업·입찰", done: ["투찰"], next: ["개찰"], day: "2026-12-08" }),
    card({ title: "D", status: "보류/취소" }), card({ title: "E", day: "2026-12-15" })];
  it("한 일·이어지는 일", () => {
    const s = sheetOf(cards, DEFAULT_SECS, MON);
    expect(s.done.flatMap((x) => x.items.map((i) => i.text))).toEqual(["A", "C"]);
    expect(s.next.flatMap((x) => x.items.map((i) => i.text))).toEqual(["B", "C", "E"]);
  });
  it("엑셀 실적 칸에 완료한 날이 나온다", () => expect(rowsFromCards(cards)[0]).toMatchObject({ task: "A", done: "12/7 완료", pct: 100 }));
  it("이번 주: 보류와 다음 주 일은 빼고 센다", () => {
    const s = weekStat(cards, [], MON, DEFAULT_SECS);
    expect([s.total, s.done, rate(s), s.days.map((d) => d.items.length)]).toEqual([3, 1, 33, [1, 1, 0, 1, 0]]);
    expect(s.bySec.map((x) => x.sec)).toEqual(DEFAULT_SECS); // 0건인 구분도 같은 순서로
    expect(s.bySec.filter((x) => x.total)).toEqual([{ sec: "총무·시설", total: 2, done: 1 }, { sec: "영업·입찰", total: 1, done: 0 }]);
  });
  it("기간 집계: 이어진 업무를 겹쳐 세지 않는다", () => {
    const log = (c: WCard[]) => ({ ...emptyLog("a"), cards: c });
    const rows = weekRows([{ monday: MON, log: log([card({ title: "A", status: "완료" }), card({ title: "B" })]) }, { monday: "2026-11-30", log: log([card({ title: "Z", status: "완료" }), card({ title: "B" })]) }], DEFAULT_SECS);
    expect(periodStat(rows, DEFAULT_SECS)).toMatchObject({ total: 3, done: 2, weeks: [{ monday: "2026-11-30", total: 2, done: 1 }, { monday: MON, total: 2, done: 1 }] });
    expect(inPeriod(rows, "최근 4주", "2026-11-30").length).toBe(1);
    expect(periodStat([], DEFAULT_SECS).total).toBe(0);
  });
});
