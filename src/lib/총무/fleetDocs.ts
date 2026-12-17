/** 법인차량 서류함 칸 (2026-12-17, /ga/car/fleet). 화면·서버 함께 씀.
 *  서류는 ga_files ref = 'lg:<차량 줄 id>/<칸>' — 칸: reg 등록증 · est 견적서 · con 계약서 · rcp 대금 영수증 · tax 취득세 · chk 검사·점검 · box 블랙박스 · etc 그 밖에 · pol-YYYY 그해 보험증권.
 *  칸 없이 'lg:<id>'로 들어온 예전 첨부는 '그 밖에'로 본다. */

export interface DocKind { k: string; label: string; ico: string; grp: "등록" | "구입" | "검사·기타" }
export const DOC_KINDS: DocKind[] = [
  { k: "reg", label: "등록증", ico: "📄", grp: "등록" },
  { k: "est", label: "견적서", ico: "📝", grp: "구입" },
  { k: "con", label: "계약서", ico: "✍️", grp: "구입" },
  { k: "rcp", label: "대금 영수증", ico: "🧾", grp: "구입" },
  { k: "tax", label: "취득세", ico: "🏛️", grp: "구입" },
  { k: "chk", label: "검사·점검", ico: "🔧", grp: "검사·기타" },
  { k: "box", label: "블랙박스", ico: "📷", grp: "검사·기타" },
  { k: "etc", label: "그 밖에", ico: "📎", grp: "검사·기타" },
];
export const kindLabel = (k: string) => (k.startsWith("pol-") ? `${k.slice(4)}년 보험증권` : DOC_KINDS.find((x) => x.k === k)?.label ?? "그 밖에");
export const isKind = (k: string) => /^pol-20\d\d$/.test(k) || DOC_KINDS.some((x) => x.k === k);
export const docRef = (id: number, kind: string) => `lg:${id}/${kind}`;
/** ref → 칸 (없으면 etc) */
export const kindOfRef = (ref: string) => { const k = ref.split("/")[1] ?? ""; return isKind(k) ? k : "etc"; };

/** 파일 이름(+ 들어 있던 폴더 이름)으로 칸 찾기. 보험증권인데 날짜가 없으면 'pol-' (부르는 쪽이 해를 정함) */
export function classifyDoc(name: string, folder = ""): string {
  const s = `${folder}/${name}`;
  if (/등록증/.test(name)) return "reg";
  if (/보험증권/.test(s)) {
    const m = name.match(/(\d{2})\.(\d{2})\.(\d{2})\s*~/);
    return m ? `pol-20${m[1]}` : "pol-";
  }
  if (/취득세|취등록세|등록세/.test(name)) return "tax";
  if (/견적/.test(name)) return "est";
  if (/계약/.test(name)) return "con";
  if (/검사|점검|진단/.test(name)) return "chk";
  if (/블랙박스/.test(name)) return "box";
  if (/영수증|대금|납부서/.test(name)) return "rcp";
  return "etc";
}
