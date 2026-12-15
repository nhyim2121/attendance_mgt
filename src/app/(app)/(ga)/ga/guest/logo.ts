/** 기업 로고 그림 받기 (2026-12-15): 붙여넣기·끌어 놓기·파일 → 작게 줄인 PNG data URL + 로고에서 뽑은 대표 색 (자리표 띠·환영 화면 색). */
const MAXW = 480, MAXH = 200;

const loadImg = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("그림을 읽지 못했어요")); i.src = src; });
const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/** 흰색·회색은 빼고, 채도 높은 색을 많이 쓴 순서로 최대 4개. 색이 없으면(검정 로고) 짙은 회남색 */
export function colorsOf(img: HTMLImageElement | HTMLCanvasElement) {
  const N = 72, w = img.width, h = img.height;
  const cv = document.createElement("canvas"); cv.width = N; cv.height = Math.max(1, Math.round((N * h) / w));
  const x = cv.getContext("2d", { willReadFrequently: true })!; x.drawImage(img, 0, 0, cv.width, cv.height);
  const d = x.getImageData(0, 0, cv.width, cv.height).data;
  const b: Record<string, { w: number; c: number; r: number; g: number; b: number }> = {};
  let dark = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const r = d[i], g = d[i + 1], bb = d[i + 2], mx = Math.max(r, g, bb), mn = Math.min(r, g, bb), l = (mx + mn) / 510;
    const s = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255));
    if (l > 0.92) continue;
    if (s < 0.18) { if (l < 0.35) dark++; continue; }
    const k = `${r >> 5},${g >> 5},${bb >> 5}`;
    const o = (b[k] ??= { w: 0, c: 0, r: 0, g: 0, b: 0 }); o.w += 1 + s; o.c++; o.r += r; o.g += g; o.b += bb;
  }
  // 너무 밝은 색은 글씨·띠에 쓰기 어려워 조금 어둡게
  const out = Object.values(b).sort((p, q) => q.w - p.w).slice(0, 4).map((o) => {
    let r = o.r / o.c, g = o.g / o.c, bb = o.b / o.c;
    const lum = 0.299 * r + 0.587 * g + 0.114 * bb;
    if (lum > 170) { const k = 170 / lum; r *= k; g *= k; bb *= k; }
    return hex(r, g, bb);
  });
  return out.length ? out : [dark ? "#222a38" : "#0c3994"];
}

export async function readLogo(file: Blob) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const k = Math.min(1, MAXW / img.width, MAXH / img.height);
    const cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
    cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height);
    return { logo: cv.toDataURL("image/png"), sw: colorsOf(cv) };
  } finally { URL.revokeObjectURL(url); }
}
