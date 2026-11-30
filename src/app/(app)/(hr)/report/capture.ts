/** 보고서 HTML을 이미지로 뜨기 (2026-11-30): 미리보기 칸은 창 크기에 따라 좁아지고 축소되므로 쓰지 않고,
 *  화면 밖에 항상 REPORT_W 너비로 따로 그려서 뜬다. 창·미리보기 크기와 상관없이 같은 이미지가 나온다. */
import { toBlob } from "html-to-image";

export const REPORT_W = 920;

export async function reportImage(html: string): Promise<Blob> {
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-20000px;top:0;pointer-events:none;zoom:1";
  const sheet = document.createElement("div");
  sheet.style.cssText = `width:${REPORT_W}px;background:#ffffff`;
  sheet.innerHTML = html;
  host.append(sheet);
  document.body.append(host);
  try {
    void sheet.offsetHeight; // 배치를 끝내 글꼴을 부르게 한 다음 기다린다
    await document.fonts.ready;
    const b = await toBlob(sheet, { pixelRatio: 2, backgroundColor: "#ffffff" });
    if (!b) throw new Error("이미지를 만들지 못했습니다.");
    return b;
  } finally {
    host.remove();
  }
}
