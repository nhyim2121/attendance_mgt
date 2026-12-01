/** 근태 캘린더에 보이는 구분 (서버·화면 공용) */
export const CAL_TYPES = ["출장", "외근", "교육", "휴일근무", "연장근무"];
export interface CalItem { day: string; type: string; place: string; people: { name: string; dept: string; work?: string; in?: string; out?: string; miss?: boolean; ok?: boolean }[] }
