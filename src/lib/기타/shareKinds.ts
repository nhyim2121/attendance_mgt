/** 업무공유 현황 자료 모양 (서버·화면 같이 씀). 모으는 쪽은 share.ts */
export type ShareSrc = "coop" | "week" | "proj";
export const SHARE_ST = ["시작 전", "진행 중", "대기", "완료"] as const;
export type ShareSt = (typeof SHARE_ST)[number];
export interface ShareItem {
  id: string; src: ShareSrc; title: string; who: string; dept: string;
  raw: string; st: ShareSt; pct: number; from: string; due: string;
  left: number | null; late: boolean; urgent: boolean; sub: string; href: string;
  /** 업무협조만: 받은 요청 / 보낸 요청 */ dir?: string;
}
export interface ShareRem { id: string; title: string; kind: string; from: string; to: string; read: number; all: number; pin: boolean }
export interface ShareData {
  monday: string; title: string; range: string; today: string;
  items: ShareItem[]; reminders: ShareRem[];
}

