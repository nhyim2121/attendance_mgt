/** 연락처 카드 (2026-12-13, '직장인 연락처 카드 3종' 종이 양식을 참고해 사이트에서 쓰게 만듦). 사람마다 따로 (settings 'contacts:<사용자 id>').
 *  ① 내 번호: 이름·소속 팀·내선·팩스·대표번호·메일 (직원 명부·회사 정보로 처음 채움)
 *  ② 자주 쓰는 번호: 7명의 이름·부서·업무·내선번호 + 기준 날짜 (직원 명부에서 고르면 내선이 같이 들어옴)
 *  ③ 거래처: 업체 한 곳당 한 장 — 업체명·편한 연락(전화·문자·메일·메신저)·담당·직급·업무·대표번호·휴대폰·홈페이지·메일·통화 팁·등록일
 *  인쇄: 96×68mm 카드, A4 한 장에 8장 (회색 재단선) */

export interface Mine { name: string; team: string; ext: string; fax: string; main: string; mail: string }
export interface Freq { base: string; rows: { name: string; dept: string; ext: string }[] }
export const VIA_C = ["전화", "문자", "메일", "메신저"] as const;
export interface Vendor { id: string; company: string; via: string[]; name: string; role: string; tel: string; mobile: string; mail: string; tip: string; reg: string }
export interface ContactsData { mine: Mine | null; freq: Freq; vendors: Vendor[] }

export const FREQ_N = 7;
export const emptyFreq = (): Freq => ({ base: "", rows: Array.from({ length: FREQ_N }, () => ({ name: "", dept: "", ext: "" })) });
export const emptyVendor = (id: string, reg: string): Vendor => ({ id, company: "", via: [], name: "", role: "", tel: "", mobile: "", mail: "", tip: "", reg });

