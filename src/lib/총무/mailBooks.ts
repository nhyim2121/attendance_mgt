/** 총무 › 문서관리의 세 대장 설정 (화면·입력칸·엑셀 공통, 브라우저에서도 씀).
 *  한 표(ga_mail)에 book 칸으로 나눠 담고, 번호는 대장마다 수신/발신 따로 1부터. */
export type BookKey = "doc" | "post" | "fax";

export interface MailBook {
  key: BookKey;
  title: string;          // 대장 이름
  href: string;           // 화면 주소
  prefix: string;         // 번호 앞말: 2026-공문-수신-001
  kindLabel: string;      // 종류 칸 이름 (빈칸이면 종류 칸 없음)
  kinds: string[];        // 종류 고르기 (첫 값이 기본)
  refLabel: string;       // 문서번호 칸 이름
  refHint: string;
  routeIn: string; routeInHint: string;   // 받았을 때 전달·처리 칸
  routeOut: string; routeOutHint: string; // 보냈을 때
  partyHintIn: string; partyHintOut: string;
  titleHint: string;
  cost: boolean;          // 발송 요금 칸
  pages: boolean;         // 매수 칸
  reply: boolean;         // 회신 연결·기한
  desc: string;
}

export const MAIL_BOOKS: Record<BookKey, MailBook> = {
  doc: {
    key: "doc", title: "공문서 수발대장", href: "/ga/mail", prefix: "공문",
    kindLabel: "접수·발송 방법", kinds: ["전자문서", "우편", "팩스", "이메일", "직접", "기타"],
    refLabel: "문서번호", refHint: "예: 남동발전-1234",
    routeIn: "담당·처리", routeInHint: "예: 공사팀 검토 후 회신, 대표님 결재",
    routeOut: "기안·결재", routeOutHint: "예: 김과장 기안, 대표 결재",
    partyHintIn: "예: 한국남동발전", partyHintOut: "예: 고용노동부 부천지청",
    titleHint: "예: 2026년 하반기 안전점검 협조 요청",
    cost: false, pages: false, reply: true,
    desc: "대내외 공문서를 받거나 보낼 때마다 한 줄씩 적습니다. 회신 기한과 회신한 문서를 이어 둡니다.",
  },
  post: {
    key: "post", title: "우편물 관리대장", href: "/ga/post", prefix: "우편",
    kindLabel: "우편 종류", kinds: ["일반", "등기", "택배", "퀵", "내용증명", "기타"],
    refLabel: "등기·송장번호", refHint: "등기번호 13자리, 송장번호",
    routeIn: "받는 사람·전달", routeInHint: "예: 공사팀 김과장 전달(본인 수령)",
    routeOut: "보낸 사람·내용물", routeOutHint: "예: 경리 이대리 · 세금계산서 원본",
    partyHintIn: "예: 국민건강보험공단", partyHintOut: "예: ㈜○○건설 경리부",
    titleHint: "예: 보험료 고지서, 계약서 원본",
    cost: true, pages: false, reply: false,
    desc: "우편·등기·택배·퀵이 오고 갈 때 적습니다. 등기번호로 배송 조회, 보낸 요금 합계를 봅니다.",
  },
  fax: {
    key: "fax", title: "팩스 관리대장", href: "/ga/fax", prefix: "팩스",
    kindLabel: "", kinds: ["팩스"],
    refLabel: "팩스번호", refHint: "예: 02-000-0000",
    routeIn: "전달", routeInHint: "예: 공무팀 박대리 전달",
    routeOut: "보낸 사람", routeOutHint: "예: 총무 김대리",
    partyHintIn: "예: ○○산업", partyHintOut: "예: ○○전기 견적 담당",
    titleHint: "예: 견적서, 작업 허가서",
    cost: false, pages: true, reply: true,
    desc: "팩스를 받거나 보낼 때 적습니다. 상대 팩스번호·매수와 받은 팩스 스캔본을 남깁니다.",
  },
};
export const BOOK_KEYS = Object.keys(MAIL_BOOKS) as BookKey[];
export const isBookKey = (s: unknown): s is BookKey => typeof s === "string" && s in MAIL_BOOKS;

/** 대장 번호. 공문서는 받은 것 2026-접수-001, 보낸 것(회사 문서번호) 에쓰엔-2026-001, 나머지 2026-우편-수신-001 */
export const DOC_OUT_PREFIX = "에쓰엔";
export function mailNo(m: { book: BookKey; year: number; dir: string; seq: number }): string {
  const n = String(m.seq).padStart(3, "0");
  if (m.book === "doc") return m.dir === "수신" ? `${m.year}-접수-${n}` : `${DOC_OUT_PREFIX}-${m.year}-${n}`;
  return `${m.year}-${MAIL_BOOKS[m.book]?.prefix ?? "문서"}-${m.dir}-${n}`;
}

/** 받은 공문 처리 흐름 */
export const STAGES = ["접수", "담당", "처리", "완료"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABEL: Record<Stage, string> = { 접수: "접수", 담당: "담당 지정", 처리: "처리 중", 완료: "완료" };

/** 처리 흐름이 있는 대장(공문서·우편물)의 화면 말 — 같은 화면(FlowBook)을 대장마다 다른 말로 쓴다 */
export type FlowBookKey = "doc" | "post";
export interface FlowText {
  noun: string; recvBtn: string; sendBtn: string; recvTitle: string; recvDone: string; sendTitle: string;
  steps: [string, string, string];
  dayIn: string; kindIn: string; partyIn: string; partyHint: string; refIn: string; refHint: string; titleIn: string; titleHint: string; fileIn: string;
  owner: string; ownerHint: string; reply: boolean;
  stage: Record<Stage, string>;            // 진행 막대·거르기 이름
  assign: string; start: string; done: string; noOwner: string;
  inHead: string; outHead: string; emptyIn: string; emptyOut: string;
  mailSubject: string; mailIntro: string; desc: string;
}
export const FLOW: Record<FlowBookKey, FlowText> = {
  doc: {
    noun: "공문", recvBtn: "＋ 📥 공문 접수", sendBtn: "＋ 📤 공문 발송", recvTitle: "공문 접수", recvDone: "접수하기", sendTitle: "공문 발송",
    steps: ["접수 정보", "담당·기한", "확인"],
    dayIn: "접수일", kindIn: "받은 방법", partyIn: "발신기관", partyHint: "예: 한국남동발전", refIn: "상대 문서번호", refHint: "예: 남동-4521",
    titleIn: "제목", titleHint: "예: 2027년 협력사 안전점검 협조 요청", fileIn: "스캔본",
    owner: "담당", ownerHint: "예: 공사팀 김과장 — 비우면 나중에", reply: true,
    stage: { 접수: "접수", 담당: "담당 지정", 처리: "처리 중", 완료: "완료" },
    assign: "👤 담당 정하기", start: "▶ 처리 시작", done: "✓ 완료", noOwner: "담당 없음",
    inHead: "📥 수신 (접수)", outHead: "📤 발신 (발송)", emptyIn: "받은 공문이 아직 없습니다. 위 [＋ 📥 공문 접수]로 첫 공문을 적어 보세요.", emptyOut: "보낸 공문이 아직 없습니다.",
    mailSubject: "[공문 접수]", mailIntro: "받은 공문의 담당으로 지정되었습니다.",
    desc: "받은 공문은 접수 → 담당 지정 → 처리 중 → 완료 순서로 챙기고, 보낸 공문은 회사 문서번호로 적습니다. 회신을 보내면 받은 공문과 이어지고 그 공문은 완료됩니다.",
  },
  post: {
    noun: "우편물", recvBtn: "＋ 📥 우편물 도착", sendBtn: "＋ 📤 우편물 발송", recvTitle: "우편물 도착", recvDone: "도착 적기", sendTitle: "우편물 발송",
    steps: ["도착 정보", "받는 사람", "확인"],
    dayIn: "도착일", kindIn: "우편 종류", partyIn: "보낸 곳", partyHint: "예: 국민건강보험공단", refIn: "등기·송장번호", refHint: "등기번호 13자리, 송장번호",
    titleIn: "내용", titleHint: "예: 보험료 고지서, 계약서 원본", fileIn: "사진·스캔본",
    owner: "받는 사람", ownerHint: "예: 공사팀 김과장 — 비우면 나중에", reply: false,
    stage: { 접수: "도착", 담당: "받는 사람", 처리: "전달함", 완료: "수령 확인" },
    assign: "👤 받는 사람 정하기", start: "📦 전달함", done: "✓ 수령 확인", noOwner: "받는 사람 없음",
    inHead: "📥 받은 우편물", outHead: "📤 보낸 우편물", emptyIn: "받은 우편물이 아직 없습니다. 위 [＋ 📥 우편물 도착]으로 첫 우편물을 적어 보세요.", emptyOut: "보낸 우편물이 아직 없습니다.",
    mailSubject: "[우편물 도착]", mailIntro: "앞으로 온 우편물이 도착했습니다. 총무에서 받아 가세요.",
    desc: "받은 우편물은 도착 → 받는 사람 지정 → 전달함 → 수령 확인 순서로 챙기고, 보낸 우편물은 등기번호·요금을 적습니다. 등기번호 13자리는 🔎로 우체국 배송 조회가 열립니다.",
  },
};
export const isFlowBook = (b: unknown): b is FlowBookKey => b === "doc" || b === "post";
/** 우체국 등기번호(13자리)면 배송 조회 주소 */
export const epostUrl = (kind: string, refNo: string) => {
  const n = refNo.replace(/[\s-]/g, "");
  return ["등기", "일반", "내용증명"].includes(kind) && /^\d{13}$/.test(n) ? `https://service.epost.go.kr/trace.RetrieveDomRigiTraceList.comm?sid1=${n}` : "";
};
