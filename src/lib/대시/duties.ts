/** 영역별 업무분장·업무 목록 (2026-11-11). 묶음마다 하는 일·주기, 관련 대장(books.ts 키)·화면 링크.
 *  메뉴(menu.ts)의 '업무분장' 묶음과 업무분장 화면(<영역>/duties)이 같이 쓴다. 정기 업무 대장 키 = ROUTINE_BOOK[영역]. */
import { IT_DUTIES } from "../보안전산/duties";

export interface Duty { task: string; cycle: string; note?: string }
export interface DutyGroup { no: string; name: string; emoji: string; desc: string; books: string[]; links?: [label: string, href: string][]; duties: Duty[] }
export type DutyArea = "hr" | "ga" | "ehs" | "it" | "cert";

/** 영역 → 업무분장 화면 주소, 정기 업무 대장 키 */
export const DUTY_HREF: Record<DutyArea, string> = { hr: "/hr/duties", ga: "/ga/duties", ehs: "/ehs/duties", it: "/it/duties", cert: "/cert/duties" };
export const ROUTINE_BOOK: Record<DutyArea, string> = { hr: "hrroutine", ga: "garoutine", ehs: "ehsroutine", it: "itroutine", cert: "certroutine" };

const HR: DutyGroup[] = [
  { no: "3-1", name: "직원채용", emoji: "🧲", desc: "채용 계획·공고·면접·합격, 입퇴사 처리, 근로계약", books: ["recruit", "applicants", "onoff", "contracts"], duties: [
    { task: "부서별 인력 요청 받아 채용 공고 (사람인·고용24)", cycle: "변경 때" },
    { task: "서류·면접 진행, 합격 통보, 불합격자 서류 반환·파기", cycle: "변경 때", note: "채용절차법: 청구 시 14일 안 반환" },
    { task: "입사 서류 받기, 4대보험 취득 신고", cycle: "변경 때", note: "입사일이 속한 달의 다음 달 15일까지" },
    { task: "근로계약서 작성·교부, 수습·계약 만료 확인", cycle: "변경 때" },
    { task: "퇴사 처리: 상실 신고·퇴직금 정산·경력증명", cycle: "변경 때", note: "퇴직금 14일 안 지급" },
  ] },
  { no: "3-2", name: "복무·근태·휴가", emoji: "⏰", desc: "출퇴근·연장·휴일근무, 연차·휴직, 공가", books: ["holidaywork", "flex", "reserve", "leavepromo", "absence"],
    links: [["근태 홈", "/attendance"], ["직원별 근태", "/person"], ["휴가 홈", "/leave"], ["연차 현황", "/leave/status"]], duties: [
    { task: "캡스·하이웍스 자료 올리기, 지각·누락 확인", cycle: "매일" },
    { task: "휴일·연장근무 신청서 확인, 근태 기입", cycle: "매주" },
    { task: "주 52시간 초과 확인", cycle: "매주" },
    { task: "월 근태 집계·근태표 인쇄 (급여 마감 전)", cycle: "매월" },
    { task: "연차 현황 업로드·사용률 확인", cycle: "매월" },
    { task: "연차사용촉진 1차·2차 통보", cycle: "매년", note: "만료 6개월 전·2개월 전" },
    { task: "휴직자 복직 예정일·고용센터 급여 신청 확인", cycle: "변경 때" },
  ] },
  { no: "3-4", name: "노무관리", emoji: "⚖️", desc: "노사협의회·법정 의무·근로자대표 합의·고충·징계·산재", books: ["compliance", "council", "agreements", "labor", "discipline", "injuries"], duties: [
    { task: "노사협의회 정기회의·회의록 게시", cycle: "분기" },
    { task: "법정 의무 교육 (성희롱 예방·장애인 인식개선·퇴직연금)", cycle: "매년" },
    { task: "취업규칙 변경 시 의견 청취·신고", cycle: "변경 때" },
    { task: "근로자대표 서면합의 (탄력·선택근무·연차 대체 등) 갱신", cycle: "매년" },
    { task: "고충·진정 접수와 처리, 산재 신고", cycle: "수시", note: "산재 3일 이상 휴업 시 1개월 안 보고" },
  ] },
  { no: "3-5", name: "조직 관리", emoji: "🌳", desc: "직원 명부·조직도·직무기술서·업무분장 개정", books: ["revisions"], links: [["직원 관리", "/employees"], ["조직도", "/org"], ["직무기술서", "/jobs"]], duties: [
    { task: "직원 명부·조직도 최신화 (입퇴사·발령 반영)", cycle: "변경 때" },
    { task: "직무기술서 작성·개정 (조직·업무 변경 반영)", cycle: "연간" },
    { task: "업무분장·사내 규정 개정 이력 정리", cycle: "변경 때" },
    { task: "비상연락망 갱신·배포", cycle: "반기" },
  ] },
  { no: "3-6", name: "인사관리", emoji: "🪪", desc: "발령·평가·포상, 제증명, 자격·선임, 외국인·인력 제도", books: ["appointments", "evaluations", "awards", "certificates", "licenses", "foreign", "programs"], duties: [
    { task: "인사발령 공지·기록", cycle: "변경 때" },
    { task: "인사평가 실시·결과 정리", cycle: "매년" },
    { task: "재직·경력증명서 발급 기록", cycle: "수시" },
    { task: "법정 선임자(안전·보건·환경) 자격·선임 유지 확인", cycle: "반기" },
    { task: "외국인 근로자 체류기간·고용허가 연장", cycle: "변경 때" },
    { task: "산업기능요원·일학습병행 등 인력 제도 신고·점검", cycle: "분기" },
  ] },
  { no: "6-7 전기", name: "전기공사업·전기공사기술자", emoji: "⚡", desc: "전기공사업 등록기준(기술능력·자본금·사무실) 유지, 전기공사기술자 경력·교육, 시공관리책임자 (전기공사업법)",
    books: ["licenses"], duties: [
    { task: "전기공사기술자 명단 관리: 등급(특급·고급·중급·초급)·경력수첩 번호·소속 확인", cycle: "변경 때", note: "등록기준: 전기공사기술자 3명 이상 (그중 1명 이상 기술사·기사·산업기사)" },
    { task: "기술자 입사 시 경력수첩 소속 변경, 퇴사 시 근무처 퇴사 처리 (한국전기공사협회)", cycle: "변경 때", note: "다른 업체에 이중 등록돼 있지 않은지 확인" },
    { task: "기술자 퇴사로 등록기준 미달 시 즉시 충원·변경 신고", cycle: "변경 때", note: "기준 미달 상태가 이어지면 영업정지·등록취소 대상. 보충 기한은 협회에 확인" },
    { task: "등록사항(상호·대표자·주소·기술자) 변경 신고", cycle: "변경 때", note: "변경일부터 30일 안" },
    { task: "등록기준 주기적 신고 (기술능력·자본금·사무실)", cycle: "변경 때", note: "등록일부터 3년마다, 3년이 지난 날부터 30일 안" },
    { task: "전기공사기술자 인정·승급 신청, 양성교육훈련 이수 확인", cycle: "수시", note: "교육 일정은 협회 공지 확인" },
    { task: "공사마다 시공관리책임자 지정·발주처 통보", cycle: "변경 때", note: "전기공사업법 제17조" },
    { task: "전년도 공사실적 신고·시공능력평가 신청", cycle: "매년", note: "매년 상반기 (기한은 한국전기공사협회 공지)" },
    { task: "전기공사공제조합 출자·보증, 등록증·등록수첩 보관", cycle: "매년" },
  ] },
  { no: "6-7 소방", name: "소방시설공사업·소방기술자", emoji: "🧯", desc: "소방시설공사업 등록기준(주된·보조 기술인력·자본금) 유지, 소방기술자 경력·실무교육, 소방안전관리자 선임 (소방시설공사업법·화재예방법)",
    books: ["licenses"], duties: [
    { task: "주된 기술인력 확보 (소방기술사 또는 소방설비기사 기계·전기 분야)", cycle: "변경 때", note: "전문 소방시설공사업: 기계·전기 분야 모두. 일반(기계/전기): 해당 분야 1명" },
    { task: "보조 기술인력 확보 (소방기술자 인정자)", cycle: "변경 때", note: "전문 2명 이상, 일반 1명 이상" },
    { task: "소방기술자 경력수첩 발급·소속 변경, 퇴사 시 근무처 변경 (한국소방시설협회)", cycle: "변경 때", note: "다른 소방시설업체에 이중 등록 금지" },
    { task: "기술인력·상호·대표자·주소 등 등록사항 변경 신고", cycle: "변경 때", note: "변경일부터 30일 안 (협회)" },
    { task: "소방기술자 실무교육 대상자·기한 관리", cycle: "변경 때", note: "2년마다 1회 이상. 안 받으면 업무 정지 대상" },
    { task: "공사 착공신고·완공검사, 현장 소방기술자 배치", cycle: "변경 때" },
    { task: "하자보수 기간 관리 (피난기구·비상조명 등 2년, 스프링클러·자탐 등 3년)", cycle: "수시" },
    { task: "전년도 공사실적 신고·시공능력평가 신청", cycle: "매년", note: "매년 상반기 (기한은 한국소방시설협회 공지)" },
    { task: "소방안전관리자·보조자 선임과 선임 신고", cycle: "변경 때", note: "선임 사유 생긴 날부터 30일 안 선임, 선임하고 14일 안 소방서 신고 (화재예방법)" },
    { task: "소방안전관리자 실무교육", cycle: "변경 때", note: "선임 후 6개월 안 첫 교육, 이후 2년마다 (한국소방안전원)" },
    { task: "소방계획서 작성, 소방훈련·교육 실시 (자체점검은 환경안전보건 4-2)", cycle: "매년" },
  ] },
  { no: "3-7", name: "교육훈련", emoji: "🎓", desc: "연간 교육 계획, 법정·직무 교육 실시 기록", books: ["trainplan", "training"], duties: [
    { task: "연간 교육 계획 수립", cycle: "매년", note: "1월" },
    { task: "산업안전보건교육 (분기)·법정 교육 실시와 기록", cycle: "분기" },
    { task: "직무·외부 교육 참석과 수료증 보관", cycle: "수시" },
    { task: "사업주 훈련 지원금 신청", cycle: "변경 때" },
    { task: "신규 입사·부서 이동 시 채용 시(8시간)·작업내용 변경 시(2시간) 안전보건교육", cycle: "수시", note: "교육훈련 홈 확인할 일에 자동 표시" },
    { task: "교육 후 개인 평가(A·B·C)·효과성 평가와 후속 조치 (ISO 7.2)", cycle: "수시" },
    { task: "반기 수강현황·법정교육 이수표 점검, 미수료자 보충 교육", cycle: "반기" },
  ] },
];

const GA: DutyGroup[] = [
  { no: "1", name: "문서 및 자료관리", emoji: "📨", desc: "공문 수발, 법인 서류 발급, 공동인증서, 회의록", books: ["meetings"],
    links: [["공문서 수발대장", "/ga/mail"], ["우편물 관리대장", "/ga/post"], ["팩스 관리대장", "/ga/fax"], ["증빙·법인서류 발급", "/ga/issue"], ["공동인증서 관리", "/ga/certs"]], duties: [
    { task: "공문·우편·팩스 접수·발송, 회신 기한 관리", cycle: "매일" },
    { task: "등기부·납세증명 등 법인 서류 발급", cycle: "수시" },
    { task: "공동인증서 만료 확인·갱신", cycle: "매년" },
    { task: "문서 보존기간 지난 서류 폐기, 직인 날인 기록", cycle: "매년" },
    { task: "회의록 작성과 후속 조치 확인", cycle: "변경 때" },
  ] },
  { no: "2", name: "복리 및 후생", emoji: "🎁", desc: "보호구·피복, 기숙사, 경조사·선물", books: ["ppe", "ppepeople", "ppestock", "dorm"],
    links: [["보호구·피복 관리", "/ga/ppe"]], duties: [
    { task: "보호구·피복 지급 기준 정하기 (대상·품목·주기, 위험성평가 반영)", cycle: "매년", note: "안전보건규칙 제32조: 작업조건에 맞는 보호구를 근로자 수 이상" },
    { task: "개인별 사이즈 조사 (상의·하의·안전화), 입사자·일용직은 투입 때", cycle: "매년" },
    { task: "KCs 안전인증품 구매·입고, 품목·사이즈별 재고 확인", cycle: "반기", note: "산안법 제84조 안전인증 대상 보호구" },
    { task: "정기 지급 (춘추복 3/25·9/10, 하복 4/25, 동복 10/15 — 상의·하의·점퍼)과 기록부 수령 서명", cycle: "반기" },
    { task: "신규 입사·일용직 투입 시 즉시 지급, 파손·분실 교체 지급", cycle: "수시", note: "안전보건규칙 제33조: 이상 있으면 수리·교환" },
    { task: "착용·보관 상태 점검, 퇴사·종료 시 반납 확인", cycle: "분기" },
    { task: "기숙사·사택 계약·월세·입주자 관리", cycle: "매월" },
    { task: "경조사 지원·명절 선물", cycle: "변경 때" },
  ] },
  { no: "3", name: "보안·전산", emoji: "💻", desc: "보안전산(IT) 영역으로 옮김", books: [], links: [["보안전산 업무분장", "/it/duties"]], duties: [
    { task: "보안전산 영역(IT-1~IT-7)에서 관리", cycle: "-" },
  ] },
  { no: "4", name: "비품관리", emoji: "📦", desc: "비품 구매·등록·수리·폐기", books: ["fixtures"], duties: [
    { task: "비품 구매 요청 받아 구매·등록", cycle: "변경 때" },
    { task: "비품 재고 조사 (대장과 실물 대조)", cycle: "매년" },
    { task: "고장 비품 수리·폐기 처리", cycle: "수시" },
  ] },
  { no: "5", name: "차량관리", emoji: "🚗", desc: "법인차량 보험·검사·리스, 운행일지", books: ["vehicles", "drivelog"], duties: [
    { task: "운행일지 기록 확인 (업무용 승용차 비용 인정)", cycle: "매월" },
    { task: "자동차 보험 갱신", cycle: "매년" },
    { task: "자동차 정기검사", cycle: "매년", note: "차령에 따라 1~2년" },
    { task: "주유·정비·하이패스 비용 정리, 과태료 처리", cycle: "매월" },
  ] },
  { no: "6", name: "출장 및 연수관리", emoji: "✈️", desc: "출장 신청·결과보고·비용 정산", books: [], links: [["출장 증빙", "/evidence"]], duties: [
    { task: "출장 신청 확인, 결과보고·비용 정산", cycle: "변경 때" },
  ] },
  { no: "9", name: "프로젝트 관리", emoji: "🚚", desc: "수주·출하지시·배차·입출고", books: [], duties: [
    { task: "출하지시 → 배차 → 입출고 기록 → 납품 완료 확인", cycle: "수시" },
    { task: "거래명세서 출력", cycle: "수시" },
  ] },
  { no: "10", name: "입찰관리", emoji: "⚖️", desc: "공고 확인·투찰·개찰·제출 마감", books: [], links: [["입찰관리", "/bid"]], duties: [
    { task: "나라장터 등 공고 확인", cycle: "매일" },
    { task: "참가 서류 준비·투찰, 개찰 결과 기록", cycle: "변경 때" },
    { task: "입찰 참가자격 등록 정보 갱신", cycle: "매년" },
  ] },
  { no: "12", name: "지원사업 관리", emoji: "🎯", desc: "지원사업 신청·선정·진행·완료", books: ["grants"], links: [["지원사업 관리", "/ga/grants"]], duties: [
    { task: "기업마당 등 지원사업 공고 확인", cycle: "매주" },
    { task: "신청서 제출, 선정 사업 진행·결과보고·정산", cycle: "변경 때" },
  ] },
];

/** 04 산업안전보건 업무 구분 10개 (2026-12-24 시안 '업무 구분' 적용). 상시근로자 30명(명부) = 제조업 20~49명 기준:
 *  안전보건관리담당자 선임, 중대재해처벌법 적용, 산업안전보건위원회 대상 아님. 법정 주기는 note에 근거와 함께.
 *  환경(폐수·대기·폐기물)은 메뉴 05 환경관리로 옮겼지만 권한 영역은 ehs 그대로라 맨 끝 묶음으로 둔다. */
const EHS: DutyGroup[] = [
  { no: "4-1", name: "관리체계", emoji: "🧭", desc: "안전보건 책임자·담당자 지정, 중대재해처벌법 안전보건관리체계", books: [], links: [["선임 현황 (인사관리)", "/hr/tech/roles"]], duties: [
    { task: "안전보건관리책임자·관리감독자·안전보건관리담당자 지정", cycle: "변경 때", note: "산안법 제15·16·19조 (담당자: 제조업 20~49명)" },
    { task: "안전보건관리담당자 보수교육", cycle: "2년마다" },
    { task: "중대재해처벌법 안전보건관리체계 이행 점검·조치", cycle: "반기", note: "중대재해처벌법 시행령 제4조 (50명 미만도 2024.1.27부터)" },
    { task: "안전보건 경영방침·목표·예산 정하고 알리기", cycle: "매년" },
  ] },
  { no: "4-2", name: "안전보건교육", emoji: "🎓", desc: "근로자 정기·채용 시·작업내용 변경·특별교육, 관리감독자 교육", books: ["training"], links: [["교육 기록·결과 보고서", "/hr/training/record"]], duties: [
    { task: "근로자 정기교육", cycle: "반기", note: "사무직 반기 6시간, 그 밖 반기 12시간 (시행규칙 별표4)" },
    { task: "채용 시 교육", cycle: "변경 때", note: "입사자마다 8시간 (1주 이하 계약 1시간)" },
    { task: "작업내용 변경 시 교육", cycle: "변경 때", note: "2시간" },
    { task: "특별교육 (해당 위험 작업)", cycle: "변경 때", note: "16시간" },
    { task: "관리감독자 정기교육", cycle: "매년", note: "연 16시간" },
  ] },
  { no: "4-3", name: "위험성평가", emoji: "⚠️", desc: "유해·위험요인 찾기 → 개선 조치 → 근로자 공유", books: [], duties: [
    { task: "정기 위험성평가", cycle: "매년", note: "고용노동부 고시 「사업장 위험성평가에 관한 지침」" },
    { task: "수시 위험성평가 (설비·공정·작업 방법 바뀔 때)", cycle: "변경 때" },
    { task: "개선 조치 이행·완료 확인", cycle: "수시" },
    { task: "근로자 참여·결과 공유 기록", cycle: "매년" },
  ] },
  { no: "4-4", name: "근골격계", emoji: "🦴", desc: "근골격계 부담작업 유해요인조사·증상조사", books: [], duties: [
    { task: "근골격계 유해요인조사", cycle: "3년마다", note: "안전보건규칙 제657조 · 최근 2026.8.31~9.4 증상조사 → 다음 2029" },
    { task: "새 부담작업이 생기면 조사", cycle: "변경 때", note: "1년 안" },
    { task: "개선 대상 작업 조치", cycle: "수시" },
  ] },
  { no: "4-5", name: "건강관리", emoji: "🩺", desc: "일반·특수·배치전 건강진단과 사후관리", books: ["checkup"], duties: [
    { task: "일반건강진단 대상자 안내·수검 확인", cycle: "매년", note: "사무직 2년 1회, 그 밖 1년 1회 (산안법 제129조)" },
    { task: "특수·배치전 건강진단", cycle: "매년", note: "대상 유해인자별 주기 (산안법 제130조)" },
    { task: "결과 사후관리 (요관찰·유소견자 조치)", cycle: "수시" },
  ] },
  { no: "4-6", name: "작업환경·MSDS", emoji: "🧪", desc: "작업환경측정, 화학물질 MSDS 게시·교육", books: [], duties: [
    { task: "작업환경측정 (대상 유해인자가 있으면)", cycle: "반기", note: "6개월 1회 (산안법 제125조)" },
    { task: "MSDS 게시·비치, 화학물질 목록 최신화", cycle: "변경 때", note: "산안법 제114조" },
    { task: "MSDS 취급 근로자 교육", cycle: "변경 때", note: "새 물질 도입·새로 배치할 때" },
  ] },
  { no: "4-7", name: "점검·검사", emoji: "🔍", desc: "작업 전 점검, 위험기계 안전검사, 소방·전기 점검", books: ["inspections"], duties: [
    { task: "작업 전 안전 점검", cycle: "매일" },
    { task: "안전검사 (크레인·리프트·압력용기 등) 기한 확인", cycle: "2년마다", note: "설치 후 3년 안 최초, 이후 2년마다 (시행규칙 제126조)" },
    { task: "소방시설 자체점검 (작동·종합)", cycle: "매년", note: "소방시설법 제22조" },
    { task: "전기설비 안전점검", cycle: "매년" },
  ] },
  { no: "4-8", name: "사고·재해", emoji: "🩹", desc: "산업재해 보고·조사, 아차사고, 재발 방지", books: ["injuries"], duties: [
    { task: "산업재해조사표 제출", cycle: "변경 때", note: "사망·3일 이상 휴업 재해, 1개월 안 (시행규칙 제73조)" },
    { task: "중대재해 발생 보고", cycle: "변경 때", note: "지체 없이" },
    { task: "아차사고 기록·재발 방지 대책", cycle: "수시" },
  ] },
  { no: "4-9", name: "보건관리 위탁", emoji: "🏥", desc: "보건관리 전문기관(미래보건환경) 방문·보고서·지적사항", books: [], duties: [
    { task: "월 방문 보고서 받아 보관", cycle: "매월" },
    { task: "지적사항 조치 → 다음 방문 때 확인", cycle: "매월" },
    { task: "위탁 계약 기간·갱신 확인", cycle: "매년" },
  ] },
  { no: "4-10", name: "보호구", emoji: "🦺", desc: "작업별 보호구 지급·교체·착용 확인 (총무 › 복리후생에서 관리)", books: ["ppe"], links: [["보호구·피복 관리", "/ga/ppe"]], duties: [
    { task: "작업별 보호구 지급·교체", cycle: "변경 때" },
    { task: "보호구 착용 확인", cycle: "수시" },
  ] },
  { no: "05", name: "환경관리 (메뉴 05)", emoji: "💧", desc: "폐수·대기·폐기물", books: ["wastewater"], duties: [
    { task: "폐수 발생·위탁처리 기록, 인계서 보관", cycle: "변경 때" },
    { task: "폐수·대기 배출시설 운영일지", cycle: "매일" },
    { task: "자가측정·위탁 측정 결과 보관", cycle: "매월" },
    { task: "지정폐기물 올바로시스템 인계·처리 확인", cycle: "변경 때" },
    { task: "환경 관련 실적 보고 (폐기물 발생량 등)", cycle: "매년", note: "2월 말" },
  ] },
];

const CERT: DutyGroup[] = [
  { no: "C-1", name: "인증 현황 관리", emoji: "🏅", desc: "인증·지정 목록, 유효기간, 스캔본", books: [], links: [["인증 현황", "/cert"]], duties: [
    { task: "인증·지정 목록과 유효기간 최신화", cycle: "분기" },
    { task: "인증서 스캔본·발급 서류 보관", cycle: "변경 때" },
  ] },
  { no: "C-2", name: "사후심사·갱신", emoji: "🔁", desc: "ISO·벤처·이노비즈 등 사후심사·갱신 일정", books: [], links: [["인증 현황", "/cert"]], duties: [
    { task: "ISO 사후심사 준비 (내부심사·경영검토)", cycle: "매년" },
    { task: "벤처·이노비즈·메인비즈 등 만료 전 갱신 신청", cycle: "변경 때", note: "만료 2~3개월 전" },
    { task: "심사 지적사항 시정조치", cycle: "변경 때" },
  ] },
  { no: "C-3", name: "연구소·지정 유지", emoji: "🔬", desc: "기업부설연구소·AEO·병역지정업체·성과공유제·일학습병행", books: [], links: [["인증 현황", "/cert"]], duties: [
    { task: "기업부설연구소 연구원 변동 신고", cycle: "변경 때", note: "변동일로부터 30일 안" },
    { task: "AEO 정기 자체평가 제출", cycle: "매년" },
    { task: "병역지정업체 복무관리 실태 점검 대응", cycle: "매년" },
    { task: "성과공유제·일학습병행 운영 보고", cycle: "매년" },
  ] },
];

export const DUTIES: Record<DutyArea, DutyGroup[]> = { hr: HR, ga: GA, ehs: EHS, it: IT_DUTIES, cert: CERT };
