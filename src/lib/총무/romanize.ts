/** 한글 이름·직함 → 영문 (손님맞이 자리표, 2026-12-15).
 *  이름: 성은 흔히 쓰는 표기(김 Kim, 이 Lee …), 이름은 국어의 로마자 표기법을 음절마다 붙여 "Gildong Hong" (이름 성).
 *  직함: 직급·직책 낱말을 표로 바꾼다. 자동 결과는 초안이라 화면에서 고칠 수 있고, 고친 값은 따로 기억한다. */
const SUR: Record<string, string> = {
  김: "Kim", 이: "Lee", 박: "Park", 최: "Choi", 정: "Jung", 강: "Kang", 조: "Cho", 윤: "Yoon", 장: "Jang", 임: "Lim", 한: "Han", 오: "Oh", 서: "Seo", 신: "Shin",
  권: "Kwon", 황: "Hwang", 안: "Ahn", 송: "Song", 류: "Ryu", 유: "Yoo", 전: "Jeon", 홍: "Hong", 고: "Ko", 문: "Moon", 양: "Yang", 손: "Son", 배: "Bae", 백: "Baek",
  허: "Heo", 남: "Nam", 심: "Shim", 노: "Noh", 하: "Ha", 곽: "Kwak", 성: "Sung", 차: "Cha", 주: "Joo", 우: "Woo", 구: "Koo", 민: "Min", 진: "Jin", 나: "Na", 지: "Ji",
  엄: "Eom", 채: "Chae", 원: "Won", 천: "Cheon", 방: "Bang", 공: "Kong", 현: "Hyun", 함: "Ham", 변: "Byun", 염: "Yeom", 여: "Yeo", 추: "Choo", 도: "Do", 소: "So",
  석: "Seok", 선: "Sun", 설: "Seol", 마: "Ma", 길: "Gil", 연: "Yeon", 표: "Pyo", 명: "Myung", 기: "Ki", 반: "Ban", 왕: "Wang", 금: "Keum", 옥: "Ok", 육: "Yook",
  인: "In", 제: "Je", 모: "Mo", 탁: "Tak", 국: "Kook", 은: "Eun", 용: "Yong", 경: "Kyung", 봉: "Bong", 태: "Tae", 두: "Doo", 동: "Dong", 라: "Ra", 예: "Ye",
  남궁: "Namgung", 황보: "Hwangbo", 제갈: "Jegal", 선우: "Sunwoo", 독고: "Dokgo", 사공: "Sagong",
};
const I = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
const V = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"];
const F = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"];
export const hasHangul = (s: string) => /[가-힣]/.test(s);
export function romanize(s: string) {
  return [...s].map((ch) => {
    const c = ch.charCodeAt(0) - 0xac00;
    if (c < 0 || c > 11171) return ch;
    return I[Math.floor(c / 588)] + V[Math.floor((c % 588) / 28)] + F[c % 28];
  }).join("");
}
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** 홍길동 → Gildong Hong (한글이 아니면 그대로) */
export function enName(name: string) {
  const n = name.trim().replace(/\s+/g, "");
  if (!n || !hasHangul(n)) return name.trim();
  const k = n.length >= 3 && SUR[n.slice(0, 2)] ? 2 : 1;
  const sur = n.slice(0, k), given = n.slice(k);
  return `${cap(romanize(given))} ${SUR[sur] ?? cap(romanize(sur))}`.trim();
}
const TITLE: Record<string, string> = {
  회장: "Chairman", 부회장: "Vice Chairman", 대표이사: "CEO", 대표: "CEO", 사장: "President", 부사장: "Executive Vice President", 전무: "Senior Managing Director",
  전무이사: "Senior Managing Director", 상무: "Managing Director", 상무이사: "Managing Director", 이사: "Director", 감사: "Auditor", 고문: "Advisor",
  본부장: "Head of Division", 실장: "General Manager", 공장장: "Plant Manager", 소장: "Director", 센터장: "Center Director", 부장: "General Manager", 팀장: "Team Leader",
  차장: "Deputy General Manager", 과장: "Manager", 대리: "Assistant Manager", 주임: "Senior Staff", 사원: "Staff", 수석: "Chief Engineer", 책임: "Principal Engineer",
  선임: "Senior Engineer", 연구원: "Researcher", 연구소장: "Head of R&D Center", 파트장: "Part Leader", 그룹장: "Group Leader", 매니저: "Manager", 프로: "Professional",
};
/** 부장 → General Manager, "부장 팀장" → General Manager / Team Leader (모르는 낱말은 뺀다, 한글이 아니면 그대로) */
export function enTitle(title: string) {
  const t = title.trim();
  if (!t || !hasHangul(t)) return t;
  return [...new Set(t.split(/[\s/·,]+/).map((w) => TITLE[w] ?? TITLE[w.replace(/님$/, "")] ?? "").filter(Boolean))].join(" / ");
}
