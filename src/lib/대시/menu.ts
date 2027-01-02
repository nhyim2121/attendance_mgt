/** 새 사이트(F안) 메뉴: 업무 영역 → 묶음 → 화면. 사이드바·업무별 대시보드의 '전체 메뉴'가 같이 쓴다.
 *  대장은 books.ts에서 가져오고, 아래 GA_GROUPS에 없는 총무 대장은 '그 밖' 묶음에 들어간다. */
import { type Area, bookHref, BOOKS, booksIn } from "../대장/books";
import { IT_DUTIES } from "../보안전산/duties";
import { type Duty, DUTIES, DUTY_HREF, type DutyArea, ROUTINE_BOOK } from "./duties";

export interface MenuItem { href: string; label: string; desc?: string; also?: string[]; exact?: boolean; admin?: boolean }
export interface MenuGroup { label: string; items: MenuItem[]; /** 대시보드가 없을 때 묶음을 누르면 바로 여는 화면 */ home?: string }
export interface MenuArea {
  key: string; /** 6대분류 번호 (01~06, 내 업무는 없음) */ no?: string; label: string; en: string; color: string; desc: string;
  dash: string; adminOnly: boolean; groups: MenuGroup[];
}

const book = (key: string): MenuItem => {
  const b = BOOKS.find((x) => x.key === key)!;
  return { href: bookHref(b), label: b.title, desc: b.desc };
};
/** 영역 맨 위 '업무분장' 묶음: 업무분장·업무 목록 화면 + 정기 업무 대장 */
const dutyGroup = (area: DutyArea, admin = false): MenuGroup => ({ label: "업무분장", items: [
  { href: DUTY_HREF[area], label: "업무분장·업무 목록", desc: "묶음별 하는 일과 주기, 관련 대장", ...(admin ? { admin: true } : {}) },
  { ...book(ROUTINE_BOOK[area]), ...(admin ? { admin: true } : {}) },
] });
const ROUTINES = Object.values(ROUTINE_BOOK);
const booksOf = (area: Area, skip: string[] = []) => booksIn(area).filter((b) => !skip.includes(b.key) && !ROUTINES.includes(b.key)).map((b) => book(b.key));

/** 총무 묶음: 회사 업무분장·X:\관리팀\1. 총무 폴더 번호(1~12) 그대로. 아직 화면이 없는 묶음은 '준비 중' 화면으로 간다. */
const GA_GROUPS: [string, string[]][] = [
  ["2. 복리 및 후생", ["dorm"]],
  ["3. 보안·전산", []],
  ["4. 비품관리", ["fixtures"]],
  ["5. 차량관리", ["vehicles", "drivelog", "vehpay", "vehfix"]],
  ["6. 출장 및 연수관리", []],
  ["9. 프로젝트 관리", []],
  ["10. 입찰관리", []],
  ["12. 지원사업 관리", []],
];
/** 준비 중인 화면 (총무 분류안 2026-11-10) */
export const GA_PLAN: Record<string, string[]> = {
  "1. 문서 및 자료관리": ["문서 보존·폐기, 직인 날인 대장", "각종 규정 (제정·개정 이력, 최신본)", "명함 신청·발주, 인장 관리"],
  "2. 복리 및 후생": ["경조사 (대상·지원금·화환)", "임직원 선물 (명절·기념일, 수령 확인)", "휴게실·복지공간 (비치품·점검)"],
  "4. 비품관리": ["구매 요청", "수리 신청", "전환(담당자 변경) 신청", "폐기"],
  "5. 차량관리": ["주유·정비·하이패스 비용", "사고·과태료"],
  "6. 출장 및 연수관리": ["출장 신청 → 일정 → 결과보고 → 비용 정산", "연수·외부교육 참가"],
  "9. 프로젝트 관리": ["수주 등록 (고객·품목·납기)", "출하지시 → 배차 → 입출고 기록 → 납품 완료", "거래명세서 출력 연결"],
};
const soon = (label: string): MenuItem => ({ href: `/ga/soon?g=${encodeURIComponent(label)}`, label: "준비 중인 화면", desc: GA_PLAN[label]?.join(" · ") });
const gaGroup = ([label, ks]: [string, string[]]): MenuGroup => ({
  label,
  items: [
    ...(label === "2. 복리 및 후생" ? [{ href: "/ga/ppe", label: "보호구·피복 관리", desc: "지급 현황·직원 현황표, 지급·구매·교체·반납·폐기, 피복 관리 규정·양식, 이카운트·작업복 바로가기", also: ["/ga/b/ppe", "/ga/b/ppepeople", "/ga/b/ppestock"] }] : []),
    ...(label === "12. 지원사업 관리" ? [{ href: "/ga/grants", label: "지원사업 관리", desc: "신청중·선정·완료 폴더별 정리, 사업 기간·다음 할 일, 지원사업 사이트 바로가기" }] : []),
    ...(label === "10. 입찰관리" ? [{ href: "/bid", label: "입찰관리", desc: "입찰 사이트 바로가기, 공고·투찰·개찰·제출 마감" }] : []),
    ...(label === "3. 보안·전산" ? [{ href: "/it?from=ga", label: "보안전산 영역", desc: "보안전산(IT) 영역에서 관리: 전산장비·계정·보안점검·개인정보·백업·방문자·CCTV" }] : []),
    ...ks.map(book),
    ...(GA_PLAN[label] ? [soon(label)] : []),
  ],
});
// 입찰 대장은 /bid 화면 안에서 쓴다. 회의록은 1번 묶음에.
const gaListed = [...GA_GROUPS.flatMap(([, ks]) => ks), "meetings", "bids", "grants", "ppe", "ppepeople", "ppestock"];
const gaRest = booksOf("ga", gaListed);

/** 업무분장 묶음별 대시보드 (/hr/g/<slug>) */
export const HR_DASH: Record<string, { group: string; name: string; en: string; emoji: string }> = {
  hire: { group: "채용관리", name: "직원채용", en: "HIRING", emoji: "🧲" },
  work: { group: "근태관리", name: "복무·근태", en: "ATTENDANCE", emoji: "⏰" },
  leave: { group: "3-2. 휴가관리", name: "휴가관리", en: "LEAVE", emoji: "🏖️" },
  labor: { group: "3-4. 노무관리", name: "노무", en: "LABOR", emoji: "⚖️" },
  org: { group: "인력계획", name: "조직", en: "ORGANIZATION", emoji: "🌳" },
  people: { group: "3-6. 인사관리", name: "인사현황", en: "PEOPLE", emoji: "🪪" },
  edu: { group: "3-7. 교육훈련 관리", name: "교육훈련", en: "TRAINING", emoji: "🎓" },
};
/** 이 주소(화면·대장)가 속한 인사노무 업무분장 묶음 */
export function hrSlugOf(href: string): string | undefined {
  const g = MENU.find((a) => a.key === "hr")?.groups.find((x) => x.items.some((i) => i.href === href || i.also?.some((a) => href === a || href.startsWith(`${a}?`))));
  return g ? Object.keys(HR_DASH).find((k) => HR_DASH[k].group === g.label) : undefined;
}
const gdash = (slug: string): MenuItem => ({ href: `/hr/g/${slug}`, label: `${HR_DASH[slug].name} 홈`, desc: `${HR_DASH[slug].group} 한눈에 보기`, exact: true });
/** 인사노무 묶음: X:\관리팀\3. 인사, 노무 폴더 번호(3-1~3-7). 대장은 관리자만 열린다. */
const hrBook = (key: string): MenuItem => ({ ...book(key), admin: true });
const HR_LISTED = ["recruit", "onoff", "contracts", "holidaywork", "flex", "reserve", "leavepromo", "absence", "labor", "revisions", "certificates", "licenses", "foreign", "programs", "training", "applicants", "compliance", "council", "agreements", "discipline", "injuries", "appointments", "evaluations", "awards", "trainplan"];
const hrRest = booksOf("hr", HR_LISTED).map((it) => ({ ...it, admin: true }));

export const MENU: MenuArea[] = [
  {
    key: "hr", label: "인사노무", en: "HR", color: "#0c3994", desc: "채용·근태·휴가·급여·노무·조직·인사·교육 (업무분장 3-1~3-7)", dash: "/hr", adminOnly: false,
    groups: [
      // 2026-11-27 재분류: 직원채용 + 조직 관리 → 인력계획 · 채용관리, 복무 및 근태관리 → 근태관리 (메뉴 4개)
      { label: "인력계획", items: [
        { href: "/hr/plan", label: "인력계획 대시보드", desc: "현원·정원·충원계획, 부서별 인원, 조직도·직무기술서·업무분장 한눈에", also: ["/hr/g/org"] },
        { href: "/org", label: "조직도", desc: "부서·직책 구조, 사내용·대외용 인쇄" },
        { href: "/jobs", label: "직무기술서", desc: "직무별 목적·주요 업무·필요 역량·자격 · 양식·예시 · 인쇄·엑셀" },
        { href: DUTY_HREF.hr, label: "업무분장·업무 목록", desc: "묶음별 하는 일과 주기, 관련 대장", admin: true },
        { ...book(ROUTINE_BOOK.hr), admin: true },
        hrBook("revisions"),
      ] },
      { label: "채용관리", items: [
        { href: "/hr/hire", label: "채용관리 대시보드", desc: "채용공고·지원자·면접·합격/불합격 통보, 서류 반환·파기 기한", also: ["/hr/g/hire"], admin: true },
        hrBook("recruit"), { ...hrBook("applicants"), also: ["/hr/applicant"] },
      ] },
      { label: "근태관리", items: [
        { href: "/attendance", label: "대시보드", desc: "금일·명일·주간·월별·연도별 출퇴근·지각·조퇴·외출·결근·연장및휴일근무, 월 근태 집계", exact: true,
          also: ["/hr/g/work", "/hr/b/holidaywork", "/hr/b/flex", "/hr/b/reserve", "/calendar", "/evidence"] },
        { href: "/daily", label: "일일 현황", desc: "캡스 올리기·출퇴근 현황(이번 주)·근태 보고서·일학습병행(도제) 대시보드를 한 화면에", also: ["/hr/apprentice"] },
        // 2026-12-13: 잔업·수당 계산은 직원별 근태의 탭으로 합침, 근태 캘린더는 대시보드 패널로만 (메뉴에서 뺌, 주소로는 열림)
        { href: "/person", label: "직원별 근태", desc: "근태 기입: 직원 한 명의 한 달 시각·근무지·인원·업무내용, 인쇄·엑셀 · 잔업·수당 계산 탭(관리자)", also: ["/sheets", "/edit", "/pay"] },
      ] },
      // 2026-12-07 사용자 결정: '휴가관리'로 이름 변경, 대시보드 없이 묶음을 누르면 바로 연차 현황. 휴가 캘린더는 연차 현황 위 [연차 현황 | 휴가 캘린더] 전환으로.
      // (휴가 홈·신청서 증빙·등록·설정·연차촉진·휴직 대장은 메뉴에서만 숨김, 주소로는 열림)
      { label: "3-2. 휴가관리", home: "/leave/status", items: [
        { href: "/leave/status", label: "연차 현황", desc: "직원별 발생·사용·잔여, 월별 사용률 · 휴가 캘린더 (위쪽 전환)",
          also: ["/leave/calendar", "/leave/evidence", "/leave/register", "/hr/b/leavepromo", "/hr/b/absence"] },
      ] },
      { label: "3-4. 노무관리", items: [gdash("labor"), hrBook("compliance"), hrBook("council"), hrBook("agreements"), hrBook("labor"), hrBook("discipline"), hrBook("injuries")] },
      // 2026-12-04 재구성: 인사현황(홈 대시보드) · 직원 명부(인사기록카드·타임라인) · 재직현황표 · 월중 인원현황표 · 피벗 분석. 등록·수정은 /employees/edit
      // 2026-12-14 사용자 결정: 인사관리 = 홈 대시보드(한눈에 + 인사 통계) · 직원 명부 · 입퇴사 및 인사처리 (시안 A·B·C·D 통합, 화면 위 탭도 같은 셋).
      // 나머지 화면·대장은 메뉴에서 숨기고 화면의 바로가기·카드로 연다 (주소로도 열림)
      { label: "3-6. 인사관리", items: [
        { href: "/hr/people", label: "인사관리 홈 대시보드", desc: "숫자 · 다가오는 기한(신고·계약·자격·챙길 일) · 부서·근속 · 최근 변동 · 인사 통계", admin: true, exact: true,
          also: ["/hr/g/people", "/hr/people/status", "/hr/people/monthly", "/hr/people/pivot",
            "/hr/tech", "/hr/tech/certs", "/hr/tech/roles", "/hr/tech/grade", "/hr/qual", ...["licenses", "awards", "foreign", "programs"].map((k) => book(k).href)] },
        { href: "/employees", label: "직원 명부", desc: "보기 7가지·항목 고르기, 인사기록카드(기본 정보·타임라인·인사 정보 수정), 직원 등록·수정", admin: true },
        { href: "/hr/people/flow", label: "입퇴사 및 인사처리", desc: "입사 → 재직 → 퇴사 단계별 확인 (입퇴사·근로계약·인사발령·인사평가·제증명서 대장)", admin: true,
          also: ["onoff", "contracts", "appointments", "evaluations", "certificates"].map((k) => book(k).href) },
      ] },
      { label: "3-7. 교육훈련 관리", items: [gdash("edu"),
        // 2026-11-12 정리: 기록 화면 = 교육 실시 대장, 계획·실적표 = 연간 교육 계획 대장 (대장은 각 화면의 버튼으로), 이수표·수강현황은 한 메뉴의 탭
        { href: "/hr/training/record", label: "교육 기록·결과 보고서", desc: "교육 실시 기록, 참석자·수료, 교육 평가, 결과 보고서 (전체 목록은 교육 실시 대장)", admin: true, also: ["/hr/training/sheet", "/hr/b/training"] },
        { href: "/hr/training/plan", label: "연간 교육 계획", desc: "월별 계획·실적표, 교육/훈련 계획서 양식 (입력은 연간 교육 계획 대장)", admin: true, also: ["/hr/b/trainplan"] },
        { href: "/hr/training/matrix", label: "이수·수강 현황", desc: "직원별 법정교육 이수표 · 과정별 수강현황(반기, 수료증)", admin: true, also: ["/hr/training/status"] },
        { href: "/hr/training/card", label: "개인별 교육이력카드", desc: "직원 한 명의 교육 이력·법정교육 이수·자격증 (A4)", admin: true },
      ] },
      ...(hrRest.length ? [{ label: "그 밖", items: hrRest }] : []),
      { label: "관리", items: [
        { href: "/upload", label: "데이터 관리", desc: "캡스·하이웍스 파일 올리기, 내려받기" },
        { href: "/settings", label: "근무 기준·공휴일", desc: "출퇴근 시각·공휴일" },
      ] },
    ],
  },
  {
    key: "ga", label: "총무", en: "ADMIN", color: "#0e7490", desc: "문서·비품·차량·복리후생·지원사업·입찰", dash: "/ga", adminOnly: true,
    groups: [
      dutyGroup("ga"),
      { label: "1. 문서 및 자료관리", items: [
        { href: "/ga/mail", label: "공문서 수발대장", desc: "대내외 공문서 접수·발송, 회신 기한" },
        { href: "/ga/post", label: "우편물 관리대장", desc: "우편·등기·택배·퀵 수발, 배송 조회·요금" },
        { href: "/ga/fax", label: "팩스 관리대장", desc: "팩스 수신·발신, 팩스번호·매수·스캔본" },
        { href: "/ga/issue", label: "증빙·법인서류 발급", desc: "등기부·납세증명 등 발급 기록" },
        { href: "/ga/certs", label: "공동인증서 관리", desc: "인증서 보관·만료 알림" },
        book("meetings"),
        { href: "/cert?from=ga", label: "지정·인증 (AEO·연구소 등)", desc: "인증 영역에서 관리: AEO·기업부설연구소·병역지정업체·성과공유제·일학습병행" },
        soon("1. 문서 및 자료관리"),
      ] },
      ...GA_GROUPS.map(gaGroup),
      ...(gaRest.length ? [{ label: "그 밖", items: gaRest }] : []),
    ],
  },
  {
    key: "ehs", label: "환경안전보건", en: "SAFETY", color: "#15803d", desc: "폐수·안전 점검·건강검진", dash: "/ehs", adminOnly: true,
    groups: [dutyGroup("ehs"), { label: "대장", items: booksOf("ehs") }],
  },
  {
    key: "it", label: "보안전산", en: "IT·SECURITY", color: "#4338ca", desc: "전산장비·네트워크·계정·정보보안·개인정보·백업·물리보안 (업무분장 IT-1~IT-7)", dash: "/it", adminOnly: true,
    groups: [
      dutyGroup("it"),
      ...IT_DUTIES.map((g) => ({ label: `${g.no}. ${g.name}`, items: g.books.map(book) })),
    ],
  },
  {
    key: "cert", label: "인증", en: "CERT", color: "#b45309", desc: "인증·지정 만기와 사후심사·갱신 일정", dash: "/cert/home", adminOnly: true,
    groups: [dutyGroup("cert"), { label: "인증", items: [
      { href: "/cert", label: "인증 현황", desc: "분류별 인증 카드와 일정", also: ["/cert/item"], exact: true },
      { href: "/cert#add", label: "인증 등록", desc: "새 인증·지정 등록" },
    ] }, { label: "ISO 27001 정보보호", items: [
      { href: "/cert/iso", label: "업무실적문서", desc: "ISO 27001:2022 실적문서 양식별로 화면에서 작성, 한글(.hwpx)·PDF로 추출", also: ["/cert/iso/doc"], exact: true },
      { href: "/cert/iso/year", label: "연간 작성 현황", desc: "양식 × 1~12월 작성 수, 써야 하는데 아직인 달" },
      { href: "/cert/iso/guide", label: "작성 매뉴얼", desc: "양식별 ISO 27001:2022 요구사항·목적·언제·누가·작성 순서·심사 포인트" },
    ] }],
  },
  {
    key: "misc", label: "기타", en: "MY WORK", color: "#6d28d9", desc: "주간업무일지·타부서 업무협조·업무 체크리스트·개인일정·월별 캘린더", dash: "/misc", adminOnly: false,
    groups: [
      { label: "업무 기록", items: [
        { href: "/misc/board", label: "데일리 체크 보드", desc: "오늘 할 일·주간 체크·반복 업무, 업무(프로젝트)·리마인더, 업무 인수인계서" },
        { href: "/misc/weekly", label: "주간업무일지", desc: "캘린더 줄을 체크해 일지 작성, 통계·집계 대시보드, 카드·신호등 보드, 팀 모아보기, 인쇄·엑셀" },
        // 2026-12-22: 시안 3-I (종합표 + 결정 모음, 결재란 없음) + 업무별 한 장씩 + 일정표
        { href: "/misc/midrep", label: "업무 중간 보고", desc: "진행 중인 업무 여러 건을 차장·대표님께 한 번에 · 종합표·결정 모음·일정표·업무별 한 장씩 인쇄" },
        { href: "/misc/coop", label: "타부서 업무협조", desc: "품질·생산·영업·구매·연구소와 주고받는 요청" },
        // 2026-12-21: 시안 F (칸반 + 상태 도넛·부서별 협조 + 한 줄 브리핑·부서별 현황), 관리자만
        { href: "/misc/share", label: "업무공유 현황", desc: "업무협조·주간업무일지·데일리 보드를 한 보드에 · 칸반·부서별 현황 · A4 한 장 인쇄", admin: true },
        // 2026-12-13: 종이 양식(직장인 상황별 체크리스트)을 참고해 사이트에서 채우고 인쇄 (연락처 카드는 같은 날 뺌)
        { href: "/misc/checks", label: "업무 체크리스트", desc: "출근 체크 → 지시 체크 → 요청 체크 → 퇴근 체크, 넘어온 일·답 기다리는 요청 자동 연결, A4 인쇄" },
      ] },
      { label: "일정", items: [
        { href: "/misc/plan", label: "개인일정", desc: "회의·외근·출장·교육 일정, 반복 일정" },
        { href: "/misc/calendar", label: "월별 캘린더", desc: "한 달 동안 한 일과 잡힌 일" },
      ] },
      { label: "그 밖", items: booksOf("misc").map((it) => ({ ...it, admin: true })) },
    ],
  },
];
/** 화면 열기 권한·영역 대시보드(menuOf)는 위 MENU(권한 영역 hr·ga·ehs·it·cert·misc) 기준 그대로. */
export const menuOf = (key: string) => MENU.find((a) => a.key === key)!;

/* ───────── 6대분류 메뉴 (2026-12-15 사용자 결정: 추천안) ─────────
 * 위쪽 1줄 = 업무분장 대분류 01~06 + 오른쪽 끝 '내 업무'. 화면 주소·권한은 그대로, 메뉴 자리만 옮긴다.
 * 보안전산 → 01 총무 안 '보안·전산' 묶음, 인증·지원사업 → 06, 환경안전보건 → 04(안전·보건)·05(폐수),
 * 02 회계·재무처럼 화면이 없는 것은 '첫 사용' 빈 화면(/soon/아이디)으로. */
export interface Soon { section: string; title: string; plan: string[]; tasks?: Duty[]; desc?: string }
export const SOON: Record<string, Soon> = {
  "ga-docs": { section: "ga", title: "규정·직인·명함", plan: ["문서 보존·폐기, 직인 날인 대장", "각종 규정 (제정·개정 이력, 최신본)", "명함 신청·발주, 인장 관리"] },
  "ga-welfare": { section: "ga", title: "경조사·선물·휴게실", plan: ["경조사 (대상·지원금·화환)", "임직원 선물 (명절·기념일, 수령 확인)", "휴게실·복지공간 (비치품·점검)"] },
  "ga-gift": { section: "ga", title: "명절·기념 선물", plan: ["대상자 자동 (재직자 명부 · 대전지사는 택배 주소)", "후보 선물 직원 투표 (송년회 초대장처럼 링크 하나)", "수령 확인 (사람 칸 누르기)", "해마다 품목·업체·비용 비교 → 다음 명절에 복사"] },
  "ga-perk": { section: "ga", title: "근속 포상·복지제도", plan: ["근속 5·10·15·20년 자동 (직원 명부 입사일) → 송년회 시상 준비", "복지제도 (학자금·건강검진·동호회·휴양소) 신청·지급 기록", "복지제도 안내문 한 장", "생일 챙기기 (명부에 생일 칸을 넣을지 결정 필요)"] },
  "ga-assets": { section: "ga", title: "구매·수리·폐기 신청", plan: ["구매 요청", "수리 신청", "전환(담당자 변경) 신청", "폐기"] },
  "ga-car": { section: "ga", title: "주유·정비·과태료", plan: ["주유·정비·하이패스 비용", "사고·과태료"] },
  "ga-trip": { section: "ga", title: "출장·연수", plan: ["출장 신청 → 일정 → 결과보고 → 비용 정산", "연수·외부교육 참가"] },
  "ga-project": { section: "ga", title: "프로젝트(수주·출하)", plan: ["수주 등록 (고객·품목·납기)", "출하지시 → 배차 → 입출고 기록 → 납품 완료", "거래명세서 출력 연결"] },
  "fin-cash": { section: "fin", title: "자금", plan: ["자금 일보 (입금·출금·잔액)", "계좌·카드 목록", "자금 계획 (월별 지출 예정)"] },
  "fin-acct": { section: "fin", title: "회계", plan: ["전표·증빙 보관", "법인카드 사용 내역 확인", "거래처 미수·미지급"] },
  "fin-close": { section: "fin", title: "결산", plan: ["월 결산 일정·체크리스트", "연 결산·감사 준비 자료"] },
  "fin-tax": { section: "fin", title: "세무", plan: ["부가세·원천세 신고 일정", "세금계산서 발행·수취 확인", "법인세·지방세 납부"] },
  "env-air": { section: "env", title: "대기", plan: ["배출시설 자가측정 일정·결과", "방지시설 운영일지"] },
  "env-waste": { section: "env", title: "폐기물", plan: ["폐기물 처리 실적 (올바로)", "위탁 업체 계약·허가 만기"] },
  "env-permit": { section: "env", title: "인허가", plan: ["배출시설 설치 허가·신고 사항", "변경 신고·만기 일정"] },
  "plan-budget": { section: "plan", title: "예산·성과", plan: ["연간 예산·집행 현황", "성과 지표(KPI) 목표·실적"] },
  "plan-report": { section: "plan", title: "보고", plan: ["월간 경영 보고 자료", "이사회·주주총회 일정"] },
};
const soonItem = (id: string): MenuItem => ({ href: `/soon/${id}`, label: SOON[id].title, desc: `준비 중 · ${SOON[id].plan.join(" · ")}`, admin: true });
const soonGroup = (id: string): MenuGroup => ({ label: SOON[id].title, items: [soonItem(id)], home: `/soon/${id}` });
const flat = (key: string) => MENU.find((a) => a.key === key)!.groups.flatMap((g) => g.items);
const gaBook = (key: string): MenuItem => book(key);

/** 01 총무관리 업무 구분 11개: [아이디, 이름, 세부 업무, 만들 화면] (2026-12-15 사용자 표) */
const GA11: [string, string, string, string[]][] = [
  ["ga-admin", "일반행정", "사내 공지, 공문 수발, 회의 운영, 방문객 응대, 의전", ["사내 공지", "회의록", "방문객 응대", "의전·행사 일정"]],
  ["ga-doc", "문서관리", "공문서 등록, 문서번호 부여, 문서 보존·폐기, 문서중앙화", ["문서번호 발번", "보존·폐기 대장", "문서중앙화(폴더 규칙)"]],
  ["ga-asset", "자산관리", "고정자산대장, 비품 지급·반납, 자산 실사, 불용자산 처리", ["자산관리대장", "지급·반납", "자산 실사", "불용 처리"]],
  ["ga-fac", "시설관리", "공장·사무동 유지보수, 전기·수도·통신, 시설점검", ["시설점검표", "유지보수 요청", "전기·수도·통신 요금"]],
  ["ga-car", "차량관리", "법인차량 운행일지, 보험, 정비, 자동차검사", ["차량운행일지", "차량 카드(보험·검사)", "정비 기록"]],
  ["ga-con", "계약관리", "임대차, 유지보수, 용역, 보험, 계약 만료 및 갱신, 입찰", ["계약관리대장", "만기·갱신 일정", "IT 계약", "입찰관리"]],
  ["ga-buy", "구매지원", "사무용품, 소모품, 비품 구매요청 및 지급관리", ["구매요청·승인", "소모품 재고·지급"]],
  ["ga-it", "전산지원", "PC·프린터·네트워크·계정·라이선스·IT업체 관리", ["IT 장애접수", "전산장비", "계정·권한", "라이선스"]],
  ["ga-wel", "복리후생", "경조사, 명절선물, 피복, 사내 행사, 복지제도", ["경조사", "명절선물", "피복·보호구", "사내 행사", "복지제도·기숙사"]],
  ["ga-sec", "보안관리", "출입통제, 출입카드, CCTV 운영, 보안업체 관리", ["출입카드 발급", "CCTV 운영", "보안업체"]],
  ["ga-ext", "대외행정", "관공서 대응, 증명서 발급, 각종 인허가 서류 지원", ["증명서 발급", "공동인증서", "관공서 대응 기록", "인허가 서류 지원"]],
];
for (const [id, title, , plan] of GA11) SOON[id] = { section: "ga", title, plan };

// 복리후생 (2026-12-17 시안 A 홈 + B 경조사 + E 기숙사 적용, C 선물·D 근속은 준비 중)
const welGroup = (): MenuGroup => ({ label: "복리후생", home: "/ga/welfare", items: [
  { href: "/ga/welfare", label: "복리후생 홈", desc: "챙길 일(경조사·근속·기숙사·명절·행사 자동) · 앞으로 12달 달력(해마다 할 일 + 실제 일)", exact: true },
  { href: "/ga/welfare/family", label: "경조사", desc: "기준표로 경조금·화환·휴가 자동, 할 일 체크, 부고·경사 공지 문구, 해동진 조사용품, 근태 경조휴가 대조", also: ["/ga/b/family"] },
  { href: "/ga/welfare/dorm", label: "기숙사·사택", desc: "호실·침대 배치도, 빈 침대, 계약 만료, 월세·관리비", also: ["/ga/b/dorm"] },
  soonItem("ga-gift"), soonItem("ga-perk"),
] });

/** 04 산업안전보건 업무 구분 10개 → 메뉴 묶음 (2026-12-24). 아직 화면이 없어 묶음마다 '첫 사용' 화면(/soon/ehs-1~10)에
 *  만들 화면 + 업무분장의 세부 업무·법정 주기를 보인다. 다른 메뉴의 화면은 ?from=ehs로 걸어 위쪽 메뉴 위치가 바뀌지 않게 한다. */
const EHS_PLAN: Record<string, [screens: string[], extra: MenuItem[]]> = {
  "4-1": [["선임 현황 (책임자·관리감독자·담당자, 보수교육 만기)", "중대재해처벌법 반기 이행 점검표"],
    [{ href: "/ehs/system", label: "사람별 현황 (임시)", desc: "재직자 × 정기교육 시간 · 건강진단 · 보호구, 빠진 것 있는 사람" },
      { href: "/ehs/report", label: "이행 보고 (경영책임자)", desc: "중처법 시행령 제4조 반기 점검 보고 (A4)" },
      { href: "/hr/tech/roles?from=ehs", label: "선임 현황 (인사관리)", desc: "인사관리 › 기술자·자격증의 자리별 담당·신고·교육 만기" }]],
  "4-2": [["교육 계획·이수 현황 (사람 × 반기 시간)", "미이수자 알림", "교육일지·서명 보관"],
    [{ href: "/hr/training/record?from=ehs", label: "교육 기록·결과 보고서", desc: "인사·노무 › 교육훈련 화면 (교육 실시 대장)" }]],
  "4-3": [["유해·위험요인 목록", "개선 조치 추적 (기한·사진·완료)", "평가 회차·근로자 참여 기록"], []],
  "4-4": [["조사 회차·다음 조사 연도", "증상조사 결과·개선 대상 작업"], []],
  "4-5": [["직원별 검진 대상·수검 여부·다음 연도", "미수검자 안내", "사후관리 (요관찰·유소견)"], [book("checkup")]],
  "4-6": [["화학물질 목록 (MSDS 파일·개정일)", "작업환경측정 결과"], []],
  "4-7": [["설비 목록·안전검사 만기", "작업 전 점검표 (휴대폰 체크)", "소방·전기 점검 기록"], [book("inspections")]],
  "4-8": [["재해·아차사고 기록", "산업재해조사표 기한", "무재해 일수"], [book("injuries")]],
  "4-9": [["월별 방문 보고서 보관", "지적사항 → 조치 → 확인", "위탁 계약 기간"], []],
  "4-10": [["총무 › 복리후생의 보호구·피복 관리를 같이 씀"],
    [{ href: "/ga/ppe?from=ehs", label: "보호구·피복 관리", desc: "총무 › 복리후생: 지급 현황·직원 현황표, 지급·교체·반납" }]],
};
const EHS_GROUPS: MenuGroup[] = DUTIES.ehs.filter((g) => g.no.startsWith("4-")).map((g, i) => {
  const id = `ehs-${i + 1}`, [plan, extra] = EHS_PLAN[g.no] ?? [[], []];
  SOON[id] = { section: "ehs", title: g.name, plan, tasks: g.duties, desc: `${g.no} · ${g.desc}` };
  // 화면이 생긴 묶음은 그 화면이 첫 화면 (4-1 관리체계 = 사람별 현황, 임시)
  const real = extra.find((x) => x.href.startsWith("/ehs/"));
  return { label: g.name, home: real ? real.href : `/soon/${id}`, items: real ? [real, ...extra.filter((x) => x !== real), soonItem(id)] : [soonItem(id), ...extra] };
});

const FULL: MenuArea[] = [
  {
    key: "ga", no: "01", label: "총무관리", en: "ADMIN", color: "#0e7490", desc: "시설·자산·계약·문서·사내 행정 (업무 구분 11개)", dash: "/ga", adminOnly: true,
    // 2026-12-15 사용자 표: 일반행정·문서관리·자산관리·시설관리·차량관리·계약관리·구매지원·전산지원·복리후생·보안관리·대외행정
    groups: [
      { label: "총무 홈", items: [{ href: "/ga", label: "총무 홈", desc: "기한·이번 주 일정·차량·자산·방문객·점검 한눈에", exact: true }] },
      // 일반행정: 손님맞이(자리표·환영 화면, 2026-12-15 적용) + 사내 행사(송년회 참석 집계, 2026-12-17) + 나머지는 준비 중
      { label: "일반행정", home: "/ga/guest", items: [
        { href: "/ga/guest", label: "손님맞이", desc: "거래처·중요 손님 방문: 자리표(200×80mm, 1인당 한글·영문) · 모니터 환영 화면(A3 가로, 영상처럼 반복)" },
        { href: "/ga/event", label: "사내 행사", desc: "송년회 등: 초대장 링크(구글 앱스 스크립트)로 받은 참석·가족 동반 답을 표로 집계 · 준비 인원·식대 · 준비 보드(체크리스트·식순·경품) · 초대장(모바일·접이 카드)", also: ["/ga/event/prep", "/ga/event/card"] },
        soonItem("ga-admin"),
      ] },
      // 문서관리: 공문서 수발대장·우편물 관리대장·팩스 관리대장 (2026-12-21) + 나머지는 준비 중
      { label: "문서관리", home: "/ga/docs", items: [
        { href: "/ga/docs", label: "문서관리 홈", desc: "공문서·우편물·팩스 대장 한눈에: 이번 달 수발, 회신 기한, 처리 중, 최근 기록, 월별 수발", exact: true },
        { href: "/ga/mail", label: "공문서 수발대장", desc: "대내외 공문서 접수·발송, 문서번호, 회신 기한" },
        { href: "/ga/post", label: "우편물 관리대장", desc: "우편·등기·택배·퀵 수발, 받는 사람 전달, 배송 조회·요금" },
        { href: "/ga/fax", label: "팩스 관리대장", desc: "팩스 수신·발신, 팩스번호·매수·스캔본" },
        soonItem("ga-doc"),
      ] },
      // 자산관리: 접견실 전시품 명판(2026-12-15) + 나머지는 준비 중
      { label: "자산관리", home: "/ga/showcase", items: [
        { href: "/ga/showcase", label: "접견실 전시품 명판", desc: "전시 부품 사진·명칭(한글·영문)·기능 → 자리표처럼 명판 인쇄 (200×80mm·100×60mm)", also: ["/ga/b/showcase"] },
        { ...book("showcase"), label: "접견실 전시품 대장" },
        soonItem("ga-asset"),
      ] },
      // 차량관리: 차량관리 홈(2026-12-16 시안 A+C 합침) + 법인차량 대장·운행일지·보험료·정비
      ...GA11.slice(3).map(([id]) => (id === "ga-wel" ? welGroup() : id !== "ga-car" ? soonGroup(id) : { label: "차량관리", home: "/ga/car", items: [
        { href: "/ga/car", label: "차량관리 홈", desc: "차량 × 월 일정판(보험 만기·납부·운행일지·정비·사고) + 보험 만기·올해 보험료·챙길 일", exact: true },
        { href: "/ga/car/fleet", label: "법인차량 대장", desc: "차 × 서류 점검표(등록증·구입·해마다 보험증권·검사) + 차 한 대 서류함·기본·보험·검사·정비", also: ["/ga/b/vehicles"] }, book("drivelog"), book("vehpay"), book("vehfix"),
      ] })),
    ],
  },
  {
    key: "fin", no: "02", label: "회계·재무", en: "FINANCE", color: "#a16207", desc: "자금·회계·결산·세무", dash: "/soon/fin-cash", adminOnly: true,
    groups: ["fin-cash", "fin-acct", "fin-close", "fin-tax"].map(soonGroup),
  },
  { ...MENU[0], no: "03", label: "인사·노무" },
  {
    key: "ehs", no: "04", label: "산업안전보건", en: "SAFETY", color: "#c2410c", desc: "안전교육·점검·건강관리 (업무 구분 10개)", dash: "/ehs", adminOnly: true,
    // 2026-12-24 업무 구분 10개 (duties.ts EHS 4-1~4-10) + 대시보드(D 현황판 · E 10칸 · A 연간 일정판) · 업무 구분에 할 일(G)·보고(H)
    groups: [
      { label: "대시보드", items: [{ href: "/ehs", label: "대시보드", desc: "안전 현황판(무재해·오늘 점검) · 업무 구분 10칸 · 연간 일정판(등록·수정·삭제, 달별 타임라인)", exact: true }] },
      { label: "업무 구분", home: "/ehs/duties", items: [
        { href: "/ehs/duties", label: "업무 구분 · 할 일", desc: "매일·매주·매월·반기·매년 법정 할 일 체크, 위반 우려·법령 개정 표시, 업무 구분 10개의 하는 일·주기" },
        { href: "/ehs/report", label: "이행 보고 (경영책임자)", desc: "중대재해처벌법 시행령 제4조 9개 의무 반기 점검 → A4 한 장 인쇄·PDF 저장" },
        book(ROUTINE_BOOK.ehs),
      ] },
      ...EHS_GROUPS,
    ],
  },
  {
    key: "env", no: "05", label: "환경관리", en: "ENVIRONMENT", color: "#15803d", desc: "대기·수질·폐기물·인허가", dash: book("wastewater").href, adminOnly: true,
    groups: [{ label: "수질", items: [book("wastewater")] }, ...["env-air", "env-waste", "env-permit"].map(soonGroup)],
  },
  {
    key: "plan", no: "06", label: "경영기획·지원", en: "PLANNING", color: "#be123c", desc: "예산·성과·보고·정부지원·인증", dash: "/plan/biz", adminOnly: true,
    groups: [
      { label: "정부지원", items: [{ href: "/ga/grants", label: "지원사업 관리", desc: "신청중·선정·완료 폴더별 정리, 사업 기간·다음 할 일, 지원사업 사이트 바로가기", also: ["/ga/b/grants"] }] },
      { label: "인증", home: "/cert/home", items: [
        { href: "/cert/home", label: "인증 홈", desc: "인증·지정 만기와 사후심사·갱신 일정 한눈에", exact: true },
        ...flat("cert"),
      ] },
      soonGroup("plan-budget"), soonGroup("plan-report"),
      { label: "사업계획", items: [{ href: "/plan/biz", label: "2027년 사업계획서", desc: "종합·6개 분야 내용 쓰기 → 시안 골라 인쇄·PDF·PPT 저장", admin: true }] },
    ],
  },
  { ...MENU[MENU.length - 1], label: "내 업무" },
];

/** 2026-12-15 사용자 결정: 근태·휴가(잔업·수당 계산 포함)만 남기고 모든 메뉴를 '첫 사용' 화면으로 되돌림.
 *  메뉴마다 화면 구성을 새로 다르게 만들 예정. 예전 화면·자료(DB)는 지우지 않았고 주소로는 열린다.
 *  빈 화면의 '만들 화면' 목록 = 그 묶음에 있던 화면 이름. 새로 만든 묶음은 FULL의 것을 KEEP에 넣으면 다시 보인다. */
const KEEP: Record<string, string[]> = { plan: ["사업계획"], hr: ["근태관리", "3-2. 휴가관리", "관리"], ga: ["총무 홈", "일반행정", "문서관리", "자산관리", "차량관리", "복리후생"],
  ehs: ["대시보드", "업무 구분", ...EHS_GROUPS.map((g) => g.label)], // 2026-12-24 산업안전보건 업무 구분 10개
  misc: ["업무 기록"] }; // 2026-12-22: 내 업무 › 업무 기록(업무 중간 보고 포함) 다시 보이게
const clean = (label: string) => label.replace(/^[\dA-Z]+(-\d+)?\.\s*/, "");
function reset(s: MenuArea, g: MenuGroup, gi: number): MenuGroup {
  const id = `${s.key}-${gi}`;
  const plan = g.items.flatMap((i) => (i.href.startsWith("/soon/") ? SOON[i.href.slice(6)]?.plan ?? [i.label] : [i.label]));
  SOON[id] = { section: s.key, title: clean(g.label) || s.label, plan: [...new Set(plan)] };
  return soonGroup(id);
}
export const SECTIONS: MenuArea[] = FULL.map((s) => {
  const groups = s.groups.map((g, gi) => (KEEP[s.key]?.includes(g.label) ? g : reset(s, g, gi)));
  const kept = groups.find((g) => !g.items[0]?.href.startsWith("/soon/"));
  return { ...s, groups, dash: s.key === "hr" ? "/attendance" : kept ? s.dash : `/soon/${s.key}-0` };
});

const pathOf = (href: string) => href.split(/[?#]/)[0];
/** 이 계정이 메뉴에서 볼 수 있는 화면: 화면 주소가 속한 권한 영역(MENU) 기준 */
function canSee(i: MenuItem, admin: boolean, areas: string[] | null): boolean {
  if (admin) return true;
  const sc = areaOfPath(pathOf(i.href));
  if (!sc) return false; // 준비 중 화면 등 영역 없는 곳은 관리자만
  if (areas) return areas.includes(sc);
  const s = MENU.find((a) => a.key === sc);
  return !!s && !s.adminOnly && !i.admin;
}
/** 보이는 메뉴(6대분류). areas = 계정별 권한으로 '읽기'가 있는 영역 (권한을 직접 정한 계정만, 아니면 null = 역할 규칙) */
export const menuFor = (admin: boolean, areas: string[] | null = null): MenuArea[] => SECTIONS
  .map((a) => ({ ...a, groups: a.groups.map((g) => ({ ...g, items: g.items.filter((i) => canSee(i, admin, areas)) })).filter((g) => g.items.length) }))
  .filter((a) => a.groups.length);
/** 지금 주소가 속한 대분류(SECTIONS의 key). 묶음 화면이 맞는 곳 → 대분류 첫 화면 → 권한 영역으로 짐작 */
const SCOPE_SECTION: Record<string, string> = { hr: "hr", ga: "ga", it: "ga", cert: "plan", ehs: "ehs", misc: "misc" };
export function sectionOfPath(path: string): string {
  if (path.startsWith("/g/")) return path.split("/")[2] ?? "";
  if (path.startsWith("/soon/")) return SOON[path.split("/")[2]]?.section ?? "";
  for (const s of SECTIONS) if (s.groups.some((g) => g.home === path || g.items.some((it) => isOn(it, path)))) return s.key;
  for (const s of SECTIONS) if (s.dash === path) return s.key;
  return SCOPE_SECTION[areaOfPath(path)] ?? "";
}

/** 메뉴 이모지 (사이드바·전체 메뉴). 영역은 키, 화면은 주소, 대장은 끝 이름으로 찾는다. */
const EMOJI: Record<string, string> = {
  hr: "👥", ga: "🗂️", ehs: "🦺", fin: "💰", env: "🌿", plan: "🎯", it: "💻", cert: "🏅", misc: "📌",
  "/it/duties": "🧩", "/hr/duties": "🧩", "/ga/duties": "🧩", "/ehs/duties": "🧩", "/cert/duties": "🧩",
  hrroutine: "🔁", garoutine: "🔁", ehsroutine: "🔁", certroutine: "🔁", "/it?from=ga": "💻",
  "/attendance": "⏰", "/daily": "📅", "/person": "🙋", "/calendar": "🗓️", "/hours": "📊", "/week52": "⏱️", "/monthly": "🧮",
  "/leave": "🏖️", "/leave/status": "📈", "/leave/calendar": "🌴", "/leave/evidence": "📎", "/leave/register": "✍️",
  "/company": "🏢", "/employees": "🪪", "/hr/people/status": "📋", "/hr/people/monthly": "🗓️", "/hr/people/pivot": "🧮", "/org": "🌳", "/jobs": "📑", "/upload": "💾", "/settings": "⚙️",
  "/ga/mail": "📨", "/ga/post": "📮", "/ga/fax": "📠", "/ga/docs": "🗂️", "/ga/issue": "🧾", "/ga/certs": "🔑", "/ga/grants": "🎯", "/ga/ppe": "🦺", "/ga/guest": "🤝", "/ga/event": "🎉", "/ga/welfare": "💝", "/ga/welfare/family": "💐", "/ga/welfare/dorm": "🏠", "/ga/showcase": "🏷️", showcase: "🏷️", "/ehs": "🦺", "/ehs/report": "📑", "/ehs/system": "👥", "/ga/car": "🚗", "/ga/car/fleet": "🗂️", vehpay: "🛡️", vehfix: "🔧", "/bid": "⚖️", "/cert?from=ga": "🏅", "/cert": "🏅", "/cert#add": "➕", "/cert/iso": "🛡️", "/cert/iso/year": "🗓️", "/cert/iso/guide": "📘", "/hr/qual": "🧰", "/hr/tech": "🛠️", "/hr/tech/certs": "📜", "/hr/tech/roles": "🪧", "/hr/tech/grade": "🏗️", "/users": "⚙️",
  "/misc/weekly": "📓", "/misc/midrep": "📑", "/misc/coop": "🤝", "/misc/share": "📊", "/misc/checks": "☑️", "/plan/biz": "📈", "/misc/plan": "🧭", "/misc/calendar": "🗓️",
  training: "🎓", licenses: "📜", recruit: "🧲", onoff: "🔁", contracts: "✒️", holidaywork: "🛠️", flex: "🕘", reserve: "🎖️", leavepromo: "📣", absence: "🍼", labor: "⚖️", revisions: "📐", certificates: "📃", foreign: "🌏", programs: "🧑‍🎓", applicants: "📇", appointments: "📢", evaluations: "📝", awards: "🏆", trainplan: "🗓️", council: "🤝", discipline: "🚨", injuries: "🩹", agreements: "✍️", compliance: "✅", meetings: "💬", fixtures: "📦", vehicles: "🚗", drivelog: "🛣️", software: "💿",
  itassets: "🖥️", helpdesk: "🛠️", itdispose: "🗑️", itcontracts: "🌐", accounts: "🔐", accessreview: "🔎", seccheck: "🛡️", incidents: "🚨", pledges: "✍️", media: "💽", privacy: "🔏", privdestroy: "🧯", itedu: "🎓", backups: "💾", cctv: "📹", idcards: "🪪", itroutine: "🔁",
  visitors: "🚪", ppe: "🦺", dorm: "🏠", grants: "🎯", bids: "⚖️", checkup: "🩺", wastewater: "💧", inspections: "🔍", tasks: "📝",
};
const ICON_EMOJI: Record<string, string> = {
  clock: "⏰", umbrella: "🏖️", mail: "📨", gauge: "⏱️", pie: "📈", car: "🚗", key: "🔑", box: "📦", medal: "🏅",
  calendarStar: "🗓️", calendarCheck: "✅", calendar: "📅", list: "📌", alert: "⚠️", users: "👥",
};
export const emojiOf = (k: string) => (k.startsWith("/ga/soon") ? "🚧" : k.startsWith("/hr/g/") ? "📊" : undefined) ?? EMOJI[k] ?? ICON_EMOJI[k] ?? EMOJI[k.split("/").pop() ?? ""] ?? "▫️";

const under = (path: string, p: string) => path === p || path.startsWith(`${p}/`);
/** 이 주소가 속한 영역. 통합 대시보드(/)·사용자 관리는 영역 없음, 나머지 근태 화면은 인사노무. */
export function areaOfPath(path: string): string {
  if (path === "/" || under(path, "/users") || under(path, "/company") || under(path, "/soon") || under(path, "/plan")) return "";
  if (path.startsWith("/g/")) return path.split("/")[2] ?? "hr"; // 묶음 안내 화면 (SiteNav)
  for (const a of MENU) if (a.key !== "hr" && (under(path, a.dash) || a.groups.some((g) => g.items.some((i) => under(path, i.href.split("#")[0]))))) return a.key;
  return "hr";
}
/** 메뉴 한 줄이 지금 주소와 맞는지 */
export function isOn(it: MenuItem, path: string): boolean {
  if (it.href.includes("#")) return false;
  if (path === it.href) return true;
  if (!it.exact && path.startsWith(`${it.href}/`)) return true;
  return !!it.also?.some((x) => under(path, x));
}
