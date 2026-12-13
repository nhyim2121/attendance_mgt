/** 새 사이트(F안) 메뉴: 업무 영역 → 묶음 → 화면. 사이드바·업무별 대시보드의 '전체 메뉴'가 같이 쓴다.
 *  대장은 books.ts에서 가져오고, 아래 GA_GROUPS에 없는 총무 대장은 '그 밖' 묶음에 들어간다. */
import { type Area, bookHref, BOOKS, booksIn } from "../대장/books";
import { IT_DUTIES } from "../보안전산/duties";
import { DUTY_HREF, type DutyArea, ROUTINE_BOOK } from "./duties";

export interface MenuItem { href: string; label: string; desc?: string; also?: string[]; exact?: boolean; admin?: boolean }
export interface MenuGroup { label: string; items: MenuItem[]; /** 대시보드가 없을 때 묶음을 누르면 바로 여는 화면 */ home?: string }
export interface MenuArea {
  key: "hr" | "ga" | "ehs" | "it" | "cert" | "misc"; label: string; en: string; color: string; desc: string;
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
  ["5. 차량관리", ["vehicles", "drivelog"]],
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
        { href: "/daily", label: "일일 현황", desc: "캡스 올리기·부서별 출근 현황과 근태 보고서를 한 화면에" },
        // 2026-12-13: 잔업·수당 계산은 직원별 근태의 탭으로 합침, 근태 캘린더는 대시보드 패널로만 (메뉴에서 뺌, 주소로는 열림)
        { href: "/person", label: "직원별 근태", desc: "근태 기입: 직원 한 명의 한 달 시각·근무지·인원·업무내용, 인쇄·엑셀 · 잔업·수당 계산 탭(관리자)", also: ["/sheets", "/edit", "/pay"] },
        { href: "/hr/apprentice", label: "일학습병행(도제)", desc: "학습근로자 출근·근무시간·지각·결근, 보고서 도제 칸 메모, 사업 기간·다음 할 일" },
      ] },
      // 2026-12-07 사용자 결정: '휴가관리'로 이름 변경, 대시보드 없이 묶음을 누르면 바로 연차 현황. 휴가 캘린더는 연차 현황 위 [연차 현황 | 휴가 캘린더] 전환으로.
      // (휴가 홈·신청서 증빙·등록·설정·연차촉진·휴직 대장은 메뉴에서만 숨김, 주소로는 열림)
      { label: "3-2. 휴가관리", home: "/leave/status", items: [
        { href: "/leave/status", label: "연차 현황", desc: "직원별 발생·사용·잔여, 월별 사용률 · 휴가 캘린더 (위쪽 전환)",
          also: ["/leave/calendar", "/leave/evidence", "/leave/register", "/hr/b/leavepromo", "/hr/b/absence"] },
      ] },
      { label: "3-4. 노무관리", items: [gdash("labor"), hrBook("compliance"), hrBook("council"), hrBook("agreements"), hrBook("labor"), hrBook("discipline"), hrBook("injuries")] },
      // 2026-12-04 재구성: 인사현황(홈 대시보드) · 직원 명부(인사기록카드·타임라인) · 재직현황표 · 월중 인원현황표 · 피벗 분석. 등록·수정은 /employees/edit
      { label: "3-6. 인사관리", items: [{ ...gdash("people"), desc: "재직 인원·근속·연령·고용형태·직군·입퇴사·챙길 일 대시보드", admin: true },
        { href: "/employees", label: "직원 명부", desc: "보기 7가지·항목 고르기, 인사기록카드(기본 정보·타임라인·인사 정보 수정), 직원 등록·수정", admin: true, also: ["/employees/edit"] },
        { href: "/hr/people/status", label: "재직현황표", desc: "재직자 목록 + 연령대·성비·고용보험·학력·근속·직군·직무·부서 요약표", admin: true },
        { href: "/hr/people/monthly", label: "월중 인원현황표", desc: "그달 입·퇴사자 + 부서 × 직군 × 성별 전월·당월 인원, 결재란", admin: true },
        { href: "/hr/people/pivot", label: "피벗 분석", desc: "직원 명부 항목을 행·열로 놓고 인원·비율·평균 근속·연령·경력", admin: true },
        // 2026-12-12: 기술자·자격증 관리 (홈 · 자격증 현황 · 선임 현황 · 업종별 기술자). 입력은 자격증·선임 관리 대장 그대로
        { href: "/hr/tech", label: "기술자·자격증 관리", desc: "자격증 보유·업종별 등록기준·법정 선임 빈 자리·만기 한눈에", admin: true, exact: true },
        { href: "/hr/tech/certs", label: "자격증 현황", desc: "사람별·자격증별 보유 현황, 취득일 없는 자격 찾기", admin: true },
        { href: "/hr/tech/roles", label: "선임 현황", desc: "법정 선임 자리별 담당·근거·교육 기한, 퇴사로 빈 자리 경고", admin: true },
        { href: "/hr/tech/grade", label: "업종별 기술자 등급", desc: "전기공사·기계설비·가스·소방(전문) 기술자 등급(자격·학력·경력)과 등록기준 충족", admin: true },
        { href: "/hr/qual", label: "정비적격심사 기술자 등급", desc: "현장심사 관련 자격증·학과 적용표, 경력·등급 자동 계산, 서류 첨부", admin: true },
        hrBook("licenses"),
        hrBook("onoff"), hrBook("contracts"), hrBook("appointments"), hrBook("evaluations"), hrBook("awards"), hrBook("certificates"),
        hrBook("foreign"), hrBook("programs")] },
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
        { href: "/ga/mail", label: "문서 수발 대장", desc: "대내외 공문서·우편·팩스, 회신 기한" },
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
    key: "misc", label: "기타", en: "MY WORK", color: "#6d28d9", desc: "주간업무일지·타부서 업무협조·업무 체크리스트·연락처 카드·개인일정·월별 캘린더", dash: "/misc", adminOnly: false,
    groups: [
      { label: "업무 기록", items: [
        { href: "/misc/board", label: "데일리 체크 보드", desc: "오늘 할 일·주간 체크·반복 업무, 업무(프로젝트)·리마인더, 업무 인수인계서" },
        { href: "/misc/weekly", label: "주간업무일지", desc: "금주 실적·차주 계획, 팀 모아보기, 인쇄·엑셀" },
        { href: "/misc/coop", label: "타부서 업무협조", desc: "품질·생산·영업·구매·연구소와 주고받는 요청" },
        // 2026-12-13: 종이 양식(직장인 상황별 체크리스트·연락처 카드 3종)을 참고해 사이트에서 채우고 인쇄
        { href: "/misc/checks", label: "업무 체크리스트", desc: "출근 체크 → 지시 체크 → 요청 체크 → 퇴근 체크, 넘어온 일·답 기다리는 요청 자동 연결, A4 인쇄" },
        { href: "/misc/contacts", label: "연락처 카드", desc: "내 번호 · 자주 쓰는 번호(내선) · 거래처 카드, 96×68mm 8장 인쇄" },
      ] },
      { label: "일정", items: [
        { href: "/misc/plan", label: "개인일정", desc: "회의·외근·출장·교육 일정, 반복 일정" },
        { href: "/misc/calendar", label: "월별 캘린더", desc: "한 달 동안 한 일과 잡힌 일" },
      ] },
      { label: "그 밖", items: booksOf("misc").map((it) => ({ ...it, admin: true })) },
    ],
  },
];
/** 총무는 업무를 하나씩 다시 만드는 중 (2026-11-20): 관리자 메뉴·총무 홈에는 여기 적은 화면만 보인다.
 *  주소·권한(areaOfPath)은 전체 MENU 기준 그대로 — 입찰(/bid)을 같이 쓰는 담당자 계정 메뉴도 그대로 둔다. */
export const GA_SHOW = ["/ga/ppe"];
const gaShown = (a: MenuArea): MenuArea => (a.key !== "ga" ? a
  : { ...a, groups: a.groups.map((g) => ({ ...g, items: g.items.filter((i) => GA_SHOW.includes(i.href)) })).filter((g) => g.items.length) });
export const menuOf = (key: string) => gaShown(MENU.find((a) => a.key === key)!);
/** 이 계정에 보이는 메뉴: 관리자 전용 영역·화면을 뺀다 */
/** 보이는 메뉴. areas = 계정별 권한으로 '읽기'가 있는 영역 (권한을 직접 정한 계정만, 아니면 null = 역할 규칙) */
export const menuFor = (admin: boolean, areas: string[] | null = null): MenuArea[] => MENU
  .filter((a) => (areas ? areas.includes(a.key) : admin || !a.adminOnly))
  .map((a) => (admin ? gaShown(a) : a))
  .map((a) => ({ ...a, groups: a.groups.map((g) => ({ ...g, items: g.items.filter((i) => admin || !!areas || !i.admin) })).filter((g) => g.items.length) }));

/** 메뉴 이모지 (사이드바·전체 메뉴). 영역은 키, 화면은 주소, 대장은 끝 이름으로 찾는다. */
const EMOJI: Record<string, string> = {
  hr: "👥", ga: "🗂️", ehs: "🛡️", it: "💻", cert: "🏅", misc: "📌",
  "/it/duties": "🧩", "/hr/duties": "🧩", "/ga/duties": "🧩", "/ehs/duties": "🧩", "/cert/duties": "🧩",
  hrroutine: "🔁", garoutine: "🔁", ehsroutine: "🔁", certroutine: "🔁", "/it?from=ga": "💻",
  "/attendance": "⏰", "/daily": "📅", "/person": "🙋", "/calendar": "🗓️", "/hours": "📊", "/week52": "⏱️", "/monthly": "🧮",
  "/leave": "🏖️", "/leave/status": "📈", "/leave/calendar": "🌴", "/leave/evidence": "📎", "/leave/register": "✍️",
  "/company": "🏢", "/employees": "🪪", "/hr/people/status": "📋", "/hr/people/monthly": "🗓️", "/hr/people/pivot": "🧮", "/org": "🌳", "/jobs": "📑", "/upload": "💾", "/settings": "⚙️",
  "/ga/mail": "📨", "/ga/issue": "🧾", "/ga/certs": "🔑", "/ga/grants": "🎯", "/ga/ppe": "🦺", "/bid": "⚖️", "/cert?from=ga": "🏅", "/cert": "🏅", "/cert#add": "➕", "/cert/iso": "🛡️", "/cert/iso/year": "🗓️", "/cert/iso/guide": "📘", "/hr/qual": "🧰", "/hr/tech": "🛠️", "/hr/tech/certs": "📜", "/hr/tech/roles": "🪧", "/hr/tech/grade": "🏗️", "/users": "⚙️",
  "/misc/weekly": "📓", "/misc/coop": "🤝", "/misc/checks": "☑️", "/misc/contacts": "📇", "/misc/plan": "🧭", "/misc/calendar": "🗓️",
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
  if (path === "/" || under(path, "/users") || under(path, "/company")) return "";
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
