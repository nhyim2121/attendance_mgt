import { describe, expect, it } from "vitest";
import { elecGrade, elecLevel, elecReq, fireAssist, fireGrade, fireReq, guessFireMajor, mechInfo, mechLevel, mechReq, type PersonIn } from "@/lib/인사노무/techRules";

/** 2026-12-12 기준, 자격 취득일·졸업일 이후 경력 = 기준일까지 꽉 찬 달 (모든 업종 인정) */
const DAY = "2026-12-12";
const mo = (a: string) => { const [y1, m1, d1] = a.split("-").map(Number), [y2, m2, d2] = DAY.split("-").map(Number); return Math.max(0, (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0)); };
const P = (o: Partial<PersonIn> & { start?: string }): PersonIn => {
  // 관련 경력은 가장 이른 취득일·졸업일부터 (따로 주면 그날부터)
  const start = o.start ?? [...(o.certs ?? []).map((c) => c.got), o.grad ?? ""].filter(Boolean).sort()[0] ?? DAY;
  return { name: "가", dept: "생산팀", rank: "사원", edu: "", major: "", grad: "", three: false, certs: [], t: {}, ...o,
    work: (_f, after = "") => mo(after && after > start ? after : start) };
};

describe("전기공사기술자 등급", () => {
  it("자격 종류를 가린다", () => {
    expect(elecLevel("전기기사")).toBe("기사");
    expect(elecLevel("전기공사산업기사")).toBe("산업기사");
    expect(elecLevel("전기기능장")).toBe("기능장");
    expect(elecLevel("용접기능사")).toBe("");
  });
  it("기사 후 5년 = 고급, 2년 = 중급, 막 취득 = 초급", () => {
    expect(elecGrade(P({ certs: [{ name: "전기기사", got: "2020-01-01" }] })).grade).toBe("고급");
    expect(elecGrade(P({ certs: [{ name: "전기기사", got: "2024-06-01" }] })).grade).toBe("중급");
    expect(elecGrade(P({ certs: [{ name: "전기기사", got: "2026-06-01" }] })).grade).toBe("초급");
  });
  it("기능장은 특급, 기능사는 양성교육 필요 표시", () => {
    expect(elecGrade(P({ certs: [{ name: "전기기능장", got: "2025-01-01" }] })).grade).toBe("특급");
    const g = elecGrade(P({ certs: [{ name: "전기기능사", got: "2025-01-01" }] }));
    expect(g.grade).toBe("초급");
    expect(g.need).toBe("양성교육 이수 확인");
  });
  it("학력·경력: 전기관련 학사 후 7년 = 중급, 비관련 학사 후 4년 = 초급", () => {
    expect(elecGrade(P({ edu: "학사", major: "전기공학과", grad: "2019-02-20" })).grade).toBe("중급");
    expect(elecGrade(P({ edu: "학사", major: "경영학과", grad: "2022-02-20" })).grade).toBe("초급");
    expect(elecGrade(P({ edu: "학사", major: "경영학과", grad: "2024-02-20" })).grade).toBe("");
  });
  it("등록기준: 3명 이상, 1명 이상 기사·산업기사 이상", () => {
    const g = (grade: "초급" | "") => ({ grade, why: "", months: 0 });
    expect(elecReq([{ name: "a", g: g("초급"), hiCert: true }, { name: "b", g: g("초급"), hiCert: false }, { name: "c", g: g("초급"), hiCert: false }]).every((r) => r.ok)).toBe(true);
    expect(elecReq([{ name: "a", g: g("초급"), hiCert: false }, { name: "b", g: g("초급"), hiCert: false }, { name: "c", g: g("초급"), hiCert: false }])[1].ok).toBe(false);
  });
});

describe("소방기술자 등급", () => {
  it("소방설비기사(전기) 취득 = 중급, 5년 = 고급", () => {
    expect(fireGrade(P({ certs: [{ name: "소방설비기사(전기)", got: "2025-01-01" }] })).sub?.elec).toBe("중급");
    expect(fireGrade(P({ certs: [{ name: "소방설비기사 전기", got: "2021-01-01" }] })).grade).toBe("고급");
    expect(fireGrade(P({ certs: [{ name: "소방설비기사(전기)", got: "2025-01-01" }] })).sub?.mech).toBe("");
  });
  it("전기기사는 2년 후 전기 분야 초급", () => {
    expect(fireGrade(P({ certs: [{ name: "전기기사", got: "2024-06-01" }] })).sub?.elec).toBe("초급");
    expect(fireGrade(P({ certs: [{ name: "전기기사", got: "2025-06-01" }] })).grade).toBe("");
  });
  it("학과 짐작", () => {
    expect(guessFireMajor("소방안전관리과")).toBe("both");
    expect(guessFireMajor("전기전자공학과")).toBe("elec");
    expect(guessFireMajor("기계공학과")).toBe("mech");
    expect(guessFireMajor("경영학과")).toBe("none");
  });
  it("관련학과 학사는 초급, 경력자 고졸 7년은 초급", () => {
    expect(fireGrade(P({ edu: "학사", major: "기계공학과", grad: "2026-02-20" })).sub?.mech).toBe("초급");
    expect(fireGrade(P({ edu: "고졸", major: "인문계", grad: "2018-02-10" })).grade).toBe("초급");
  });
  it("보조인력과 등록기준", () => {
    expect(fireAssist(P({ certs: [{ name: "위험물기능사", got: "2020-01-01" }] })).ok).toBe(true);
    const rs = fireReq([
      { name: "a", certs: ["소방설비기사(기계)"], assist: { ok: true, why: "" } },
      { name: "b", certs: ["소방설비기사(전기)"], assist: { ok: true, why: "" } },
      { name: "c", certs: [], assist: { ok: true, why: "x" } },
      { name: "d", certs: [], assist: { ok: true, why: "y" } },
    ]);
    expect(rs[0].who).toEqual(["a", "b"]);
    expect(rs.every((r) => r.ok)).toBe(true);
  });
});

describe("기계설비·가스", () => {
  it("자격 구분", () => {
    expect(mechLevel("공조냉동기계산업기사")).toBe("산업기사");
    expect(mechLevel("특수용접기능사")).toBe("기능사");
    expect(mechLevel("전기용접기능사")).toBe("기능사");
    expect(mechLevel("전기기사")).toBe("");
  });
  it("등록기준: 2명 + 산업기사 이상 1명, 가스 칸은 서로 다른 사람", () => {
    const a = mechInfo(P({ name: "a", certs: [{ name: "가스산업기사", got: "2015-01-01" }, { name: "배관기능사", got: "2010-01-01" }] }));
    const b = mechInfo(P({ name: "b", certs: [{ name: "용접산업기사", got: "2018-01-01" }] }));
    const c = mechInfo(P({ name: "c", certs: [{ name: "용접기능사", got: "2020-01-01" }] }));
    const r = mechReq([{ name: "a", info: a }, { name: "b", info: b }, { name: "c", info: c }]);
    expect(r[0].ok && r[1].ok).toBe(true);
    expect(r.slice(2).map((x) => x.who[0])).toEqual(["a", "b", "c"]);
  });
});
