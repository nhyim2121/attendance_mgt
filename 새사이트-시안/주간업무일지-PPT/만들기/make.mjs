/** 주간업무일지 PPT(매크로 포함) 시안 A~D 만들기: node make.mjs [2027-01]
 *  빈양식 4개와, 가상의 내용을 넣은 작성예시 4개. 디자인은 DESIGNS에 추가한다. */
import fs from "node:fs";
import { createRequire } from "node:module";
import { vbaProject } from "./vba.mjs";
import { EX } from "./example.mjs";
const JSZip = createRequire(import.meta.url)("jszip");
const here = (p) => new URL(p, import.meta.url);
const Pptx = new Function(fs.readFileSync(here("../../lib/pptxgen.bundle.js"), "utf8") + ";return PptxGenJS")();
const LOGO = "data:image/png;base64," + fs.readFileSync(here("../../../public/logo.png")).toString("base64");
const month = process.argv[2] ?? "2027-01";
const SECS = ["인사·노무", "총무·시설", "회계·자금", "구매·자재", "영업·입찰", "품질·인증", "안전·환경", "생산·기술", "연구개발", "정부지원사업", "전산·보안", "기타"];

const W = 11.69, H = 8.27, M = 0.4, CW = W - M * 2;
const F = "맑은 고딕", GREEN = "15803D", BLUE = "2563EB", ORANGE = "B45309", INK = "1B2537", SUB = "5B6475";
const ST = { 완료: GREEN, 진행중: BLUE, 보류: ORANGE };
/** 빈칸 표시: 저장하기 전에 빼고 글자 서식(크기·색·굵기)만 남긴다 → 직원이 그 칸에 쳐도 같은 모양 */
const BL = "\u2060", bl = (v) => (v === undefined || v === null || v === "" ? BL : String(v));
const DAYS = ["월", "화", "수", "목", "금"];

export const DESIGNS = {
  A: { name: "회사 양식", ac: "0C3994", soft: "E9EFFA", line: "B4C0D8", bg: "FFFFFF" },
  B: { name: "숫자판", ac: "0E6377", soft: "E3F0F3", line: "B5CBD1", bg: "FFFFFF", dark: "15323B" },
  C: { name: "업무 카드", ac: "2C5F2D", soft: "E6EFE3", line: "BFD0BA", bg: "F1F5EF" },
  D: { name: "요일별 기록", ac: "6D2E46", soft: "F5E9EE", line: "D9BFCA", bg: "FFFFFF" },
};

const txt = (s, t, x, y, w, h, o = {}) => s.addText(bl(t), { x, y, w, h, fontFace: F, fontSize: 11, color: INK, margin: 0, valign: "middle", isTextBox: true, ...o });
const box = (p, s, x, y, w, h, fill, line) => s.addShape(p.ShapeType.rect, { x, y, w, h, fill: { color: fill }, line: line ? { color: line, width: 0.75 } : { color: fill, width: 0 } });

/** 적는 표: cols = [머리글, 너비, 가운데?] · rows = 글자 표 */
function table(s, d, name, cols, rows, x, y, h, o = {}) {
  const b = { type: "solid", pt: 0.75, color: d.line }, w = cols.reduce((t, c) => t + c[1], 0), hh = o.hh ?? 0.32;
  const rh = (h - hh) / rows.length;
  s.addTable([
    cols.map((c) => ({ text: c[0], options: { bold: true, align: "center", color: "FFFFFF", fill: { color: d.ac }, fontSize: 10.5 } })),
    ...rows.map((r, i) => cols.map((c, j) => ({ text: bl(r[j]), options: {
      align: c[2] ? "center" : "left", bold: c[0] === "업무" || c[0] === "상태" || (o.total && i === rows.length - 1),
      color: c[0] === "상태" ? ST[r[j]] ?? INK : INK, fill: { color: o.total && i === rows.length - 1 ? d.soft : "FFFFFF" }, fontSize: o.fs ?? 9.5 } }))),
  ], { x, y, w, colW: cols.map((c) => c[1]), rowH: [hh, ...rows.map(() => rh)], border: b, fontFace: F, valign: "middle", margin: [0.02, 0.06, 0.02, 0.06], objectName: name });
}
const pad = (rows, n) => [...rows, ...Array.from({ length: Math.max(0, n - rows.length) }, () => [])];
const doneText = (r) => DAYS.map((k) => r.days[k]).filter(Boolean).join("\n");

/** 숫자 칸 여섯 개 (매크로가 이름으로 찾아 채운다) */
const KP = [["전체", "업무"], ["완료", "완료"], ["진행중", "진행중"], ["보류", "보류"], ["완료율", "완료율"], ["평균", "평균 진행률"]];
function kpis(p, s, pre, x, y, w, h, d, dark) {
  const g = 0.12, cw = (w - g * 5) / 6;
  KP.forEach(([k, label], i) => {
    const cx = x + i * (cw + g), c = { 완료: GREEN, 진행중: BLUE, 보류: ORANGE }[k] ?? d.ac;
    box(p, s, cx, y, cw, h, dark ? "FFFFFF" : d.soft);
    txt(s, label, cx, y + h * 0.08, cw, h * 0.3, { align: "center", fontSize: 10.5, color: SUB });
    txt(s, i > 3 ? "-" : "0", cx, y + h * 0.36, cw, h * 0.56, { align: "center", bold: true, fontSize: 24, color: c, objectName: pre + k });
  });
}
const note = (p, s, d, label, name, v, x, y, w, h) => {
  txt(s, label, x, y, w, 0.26, { bold: true, color: d.ac, fontSize: 10.5 });
  s.addText(bl(v), { x, y: y + 0.28, w, h: h - 0.28, fontFace: F, fontSize: 10, color: INK, valign: "top", margin: 5, isTextBox: true, objectName: `적기_${name}`, fill: { color: "FFFFFF" }, line: { color: d.line, width: 0.75 } });
};

// ---------------------------------------------------------------- 표지
function cover(p, k, d, ex) {
  const s = p.addSlide(); s.background = { color: d.bg };
  box(p, s, 0, 0, W, 3.0, d.dark ?? d.ac);
  txt(s, "주간업무일지", M + 0.2, 0.75, 8, 0.85, { fontSize: 40, bold: true, color: "FFFFFF" });
  txt(s, "주마다 한 장씩 적으면 마지막 장에 월 통계가 저절로 모입니다", M + 0.2, 1.7, 9, 0.4, { fontSize: 15, color: "FFFFFF" });
  const b = { type: "solid", pt: 0.75, color: d.line };
  const [y, m] = month.split("-").map(Number);
  s.addTable([["부서", ex ? "생산팀 (예시)" : ""], ["작성자", ex ? "홍길동 (예시)" : ""], ["대상 월", `${y}년 ${m}월`]].map(([a, v]) => [
    { text: a, options: { bold: true, align: "center", fill: { color: d.soft }, color: d.ac } }, { text: bl(v), options: { fill: { color: "FFFFFF" }, color: INK } }]),
    { x: M + 0.2, y: 3.4, w: 4.3, colW: [1.2, 3.1], rowH: [0.55, 0.55, 0.55], border: b, fontFace: F, fontSize: 14, valign: "middle", margin: [0.03, 0.12, 0.03, 0.12], objectName: "표지_정보" });
  txt(s, "대상 월을 바꾸면 주차별 날짜가 저절로 맞춰집니다.", M + 0.2, 5.15, 4.3, 0.3, { fontSize: 10.5, color: SUB });
  const how = [["켜기", "파일을 열고 위쪽 노란 줄의 [콘텐츠 사용]을 누릅니다."], ["적기", "왼쪽 표에 부서·이름을 적고, 주차 장에 업무를 적습니다. 업무 이름은 여러 주에 걸쳐도 똑같이 적습니다."],
    ["고르기", "상태는 완료·진행중·보류, 진행률은 0~100. 위쪽 [주간업무일지] 탭 단추로도 넣을 수 있습니다."], ["보기", "마지막 장을 누르면 숫자·표·차트가 집계됩니다. 저장은 Ctrl+S, 그대로 보내면 됩니다."]];
  how.forEach(([a, t], i) => {
    const yy = 3.4 + i * 0.82;
    s.addText(String(i + 1), { shape: p.ShapeType.ellipse, x: 5.35, y: yy + 0.06, w: 0.46, h: 0.46, fill: { color: d.ac }, color: "FFFFFF", bold: true, fontSize: 14, align: "center", valign: "middle", margin: 0, fontFace: F });
    txt(s, a, 5.98, yy, 0.85, 0.58, { bold: true, fontSize: 14, color: d.ac });
    txt(s, t, 6.85, yy, 4.4, 0.62, { fontSize: 11.5 });
  });
  s.addText([{ text: "빨간 줄(보안 위험)이 뜨고 [콘텐츠 사용]이 없을 때  ", options: { bold: true, color: ORANGE } },
    { text: "파일을 닫고 → 파일에서 마우스 오른쪽 → 속성 → 맨 아래 [차단 해제] 체크 → 확인 → 다시 엽니다. 믿을 수 있는 사람에게 직접 받은 파일일 때만 하세요.", options: { color: INK } }],
    { x: M + 0.2, y: 6.85, w: CW - 0.4, h: 0.65, fontFace: F, fontSize: 11, margin: 8, valign: "middle", fill: { color: "FFF4E5" }, isTextBox: true });
  s.addImage({ data: LOGO, x: W - 2.1, y: 7.68, w: 1.6, h: 0.3 });
}

function head(p, s, d, n, dark) {
  const c = dark ? "FFFFFF" : d.ac;
  txt(s, `${n}주차`, M, 0.28, 1.9, 0.55, { fontSize: 28, bold: true, color: c, objectName: `WK${n}` });
  txt(s, "", M + 1.75, 0.38, 3.2, 0.4, { fontSize: 15, color: dark ? "FFFFFF" : SUB, objectName: "기간" });
}

// ---------------------------------------------------------------- 주차 장
const WEEK = {
  A(p, s, d, n, rows, ex) {
    head(p, s, d, n); s.addImage({ data: LOGO, x: W - M - 1.7, y: 0.4, w: 1.7, h: 0.32 });
    const lw = 6.35, rx = M + lw + 0.15, rw = CW - lw - 0.15;
    box(p, s, M, 1.0, lw, 0.36, d.soft); txt(s, "이번 주 한 일", M, 1.0, lw, 0.36, { bold: true, align: "center", color: d.ac, fontSize: 12.5 });
    box(p, s, rx, 1.0, rw, 0.36, d.soft); txt(s, "다음 주 할 일", rx + 0.15, 1.0, 1.4, 0.36, { bold: true, color: d.ac, fontSize: 12.5 });
    txt(s, "", rx + 1.6, 1.0, rw - 1.75, 0.36, { align: "right", color: SUB, fontSize: 11, objectName: "다음기간" });
    table(s, d, "표_한일", [["구분", 0.95, 1], ["업무", 1.6], ["한 일", 2.4], ["상태", 0.7, 1], ["진행률", 0.7, 1]], pad(rows.map((r) => [r.cat, r.task, doneText(r), r.st, r.pct]), 9), M, 1.4, 5.35);
    table(s, d, "표_할일", [["구분", 0.95, 1], ["할 일", rw - 1.65], ["기한", 0.7, 1]], pad(rows.filter((r) => r.next).map((r) => [r.cat, r.next, r.due]), 9), rx, 1.4, 5.35);
    note(p, s, d, "비고 · 건의 · 협조 요청", "비고", ex?.note, M, 6.92, CW, 0.98);
  },
  B(p, s, d, n, rows, ex) {
    box(p, s, 0, 0, W, 1.95, d.dark); head(p, s, d, n, true);
    kpis(p, s, "주_", M, 0.98, CW, 0.8, d, true);
    table(s, d, "표_업무", [["구분", 0.95, 1], ["업무", 1.75], ["이번 주 한 일", 2.75], ["상태", 0.72, 1], ["진행률", 0.72, 1], ["기한", 0.7, 1], ["다음 주 할 일", 2.1], ["비고", 1.2]],
      pad(rows.map((r) => [r.cat, r.task, doneText(r), r.st, r.pct, r.due, r.next, ""]), 8), M, 2.15, 4.7);
    note(p, s, d, "건의 · 협조 요청", "비고", ex?.note, M, 6.98, CW, 0.92);
  },
  C(p, s, d, n, rows, ex) {
    head(p, s, d, n);
    const g = 0.16, cw = (CW - g * 2) / 3, ch = 2.92, b = { type: "solid", pt: 0.5, color: d.line };
    for (let i = 0; i < 6; i++) {
      const r = rows[i], x = M + (i % 3) * (cw + g), y = 1.02 + Math.floor(i / 3) * (ch + g);
      const f = [["구분", r?.cat, 0.31], ["업무", r?.task, 0.42], ["한 일", r && doneText(r), 0.79], ["다음 할 일", r?.next, 0.47], ["상태", r?.st, 0.31], ["진행률", r?.pct, 0.31], ["기한", r?.due, 0.31]];
      s.addTable(f.map(([a, v]) => [{ text: a, options: { bold: true, align: "center", color: d.ac, fill: { color: d.soft }, fontSize: 9.5 } },
        { text: bl(v), options: { fill: { color: "FFFFFF" }, bold: a === "업무" || a === "상태", fontSize: a === "업무" ? 12 : 10, color: a === "상태" ? ST[v] ?? INK : INK } }]),
        { x, y, w: cw, colW: [0.8, cw - 0.8], rowH: f.map((z) => z[2]), border: b, fontFace: F, valign: "middle", margin: [0.02, 0.07, 0.02, 0.07], objectName: `카드_${i + 1}` });
    }
    note(p, s, d, "비고 · 건의 · 협조 요청", "비고", ex?.note, M, 7.18, CW, 0.78);
  },
  D(p, s, d, n, rows, ex) {
    head(p, s, d, n);
    table(s, d, "표_요일", [["구분", 0.95, 1], ["업무", 1.74], ...DAYS.map((k) => [k, 1.34]), ["상태", 0.75, 1], ["진행률", 0.75, 1]],
      pad(rows.map((r) => [r.cat, r.task, ...DAYS.map((k) => r.days[k]), r.st, r.pct]), 8), M, 1.0, 5.2, { fs: 9 });
    const hw = (CW - 0.2) / 2;
    note(p, s, d, "다음 주 할 일", "할일", rows.filter((r) => r.next).map((r) => `${r.next}${r.due ? ` (~${r.due})` : ""}`).join("\n"), M, 6.35, hw, 1.55);
    note(p, s, d, "비고 · 건의 · 협조 요청", "비고", ex?.note, M + hw + 0.2, 6.35, hw, 1.55);
  },
};

// ---------------------------------------------------------------- 통계 장
const WKS = ["1주차", "2주차", "3주차", "4주차"], Z = [0, 0, 0, 0];
const AX = { catAxisLabelFontFace: F, catAxisLabelFontSize: 10, catAxisLabelColor: SUB, valAxisHidden: true, valAxisLineShow: false, valGridLine: { style: "none" }, catGridLine: { style: "none" }, valAxisMinVal: 0,
  showValue: true, dataLabelFontFace: F, dataLabelFontSize: 10, dataLabelFormatCode: "0;;;", legendFontFace: F, legendFontSize: 10, legendColor: SUB };
function panel(p, s, d, title, x, y, w, h) {
  box(p, s, x, y, w, h, "FFFFFF", d.line); txt(s, title, x + 0.15, y + 0.08, w - 0.3, 0.3, { bold: true, fontSize: 12, color: d.ac });
  return { x: x + 0.08, y: y + 0.4, w: w - 0.16, h: h - 0.46 };
}
const CH = {
  week: (p, s, d, a) => s.addChart(p.ChartType.bar, ["완료", "진행중", "보류"].map((name) => ({ name, labels: WKS, values: Z })), { ...a, ...AX, barDir: "col", barGrouping: "stacked", barGapWidthPct: 60, chartColors: [GREEN, BLUE, ORANGE], dataLabelColor: "FFFFFF", dataLabelPosition: "ctr", showLegend: true, legendPos: "b", objectName: "차트_주차", altText: "주차별 완료·진행중·보류 건수" }),
  sec: (p, s, d, a) => s.addChart(p.ChartType.bar, [{ name: "업무", labels: ["업무 없음"], values: [0] }], { ...a, ...AX, barDir: "bar", catAxisOrientation: "maxMin", barGapWidthPct: 45, chartColors: [d.ac], dataLabelColor: INK, dataLabelPosition: "outEnd", showLegend: false, objectName: "차트_구분", altText: "구분별 업무 건수" }),
  state: (p, s, d, a) => s.addChart(p.ChartType.doughnut, [{ name: "상태", labels: ["완료", "진행중", "보류"], values: [0, 0, 0] }], { ...a, holeSize: 58, chartColors: [GREEN, BLUE, ORANGE], dataBorder: { pt: 1.5, color: "FFFFFF" }, showPercent: false, showValue: true, showLabel: false, dataLabelFormatCode: "0;;;", dataLabelColor: "FFFFFF", dataLabelFontSize: 12, dataLabelFontBold: true, dataLabelFontFace: F, showLegend: true, legendPos: "b", legendFontFace: F, legendFontSize: 10, legendColor: SUB, objectName: "차트_상태", altText: "상태별 업무 건수" }),
  pct: (p, s, d, a) => s.addChart(p.ChartType.line, [{ name: "평균 진행률", labels: WKS, values: Z }], { ...a, ...AX, dataLabelFormatCode: '0"%";;', valAxisMaxVal: 115, chartColors: [d.ac], lineSize: 2.5, lineDataSymbolSize: 8, dataLabelColor: INK, dataLabelPosition: "t", showLegend: false, objectName: "차트_진행률", altText: "주차별 평균 진행률" }),
};
function weekTable(s, d, x, y, w, h) {
  const r = w / 10.89;
  table(s, d, "집계_주차표", [["주차", 1.25, 1], ["기간", 1.9, 1], ["업무", 1.2, 1], ["완료", 1.2, 1], ["진행중", 1.2, 1], ["보류", 1.2, 1], ["완료율", 1.4, 1], ["평균 진행률", 1.54, 1]].map(([a, b, c]) => [a, b * r, c]),
    [...["1주차", "2주차", "3주차", "4주차", "5주차"].map((k) => [k]), ["월 전체"]], x, y, h, { total: true, fs: 10.5 });
}
function stats(p, k, d) {
  const s = p.addSlide(); s.background = { color: d.bg };
  const dark = !!d.dark;
  if (dark) box(p, s, 0, 0, W, 1.95, d.dark);
  txt(s, "월간 통계", M, 0.28, 2.6, 0.55, { fontSize: 28, bold: true, color: dark ? "FFFFFF" : d.ac });
  txt(s, "", M + 2.35, 0.38, 2.2, 0.4, { fontSize: 15, color: dark ? "FFFFFF" : SUB, objectName: "집계_월" });
  txt(s, "아직 집계 전입니다. [콘텐츠 사용]을 누르면 자동으로 채워집니다.", W - M - 5.6, 0.42, 5.6, 0.32, { fontSize: 10.5, align: "right", color: dark ? "FFFFFF" : SUB, objectName: "집계_안내" });
  const g = 0.16;
  if (k !== "A") kpis(p, s, "합_", M, 0.98, CW, 0.8, d, dark);
  if (k === "A") {
    weekTable(s, d, M, 1.0, CW, 2.75);
    const w = (CW - g) / 2, y = 3.92, h = H - y - 0.4;
    CH.week(p, s, d, panel(p, s, d, "주차별 업무 건수", M, y, w, h)); CH.sec(p, s, d, panel(p, s, d, "구분별 업무 건수", M + w + g, y, w, h));
  } else if (k === "B") {
    const w = (CW - g * 2) / 3, y = 2.12, h = 3.05;
    CH.week(p, s, d, panel(p, s, d, "주차별 업무 건수", M, y, w, h)); CH.state(p, s, d, panel(p, s, d, "상태별 업무", M + w + g, y, w, h)); CH.sec(p, s, d, panel(p, s, d, "구분별 업무 건수", M + (w + g) * 2, y, w, h));
    weekTable(s, d, M, 5.33, CW, 2.54);
  } else if (k === "C") {
    const lw = 3.6, y = 1.94, h = H - y - 0.4, rx = M + lw + g, rw = CW - lw - g;
    const h1 = 3.1; CH.state(p, s, d, panel(p, s, d, "상태별 업무", M, y, lw, h1)); CH.sec(p, s, d, panel(p, s, d, "구분별 업무 건수", M, y + h1 + g, lw, h - h1 - g));
    CH.week(p, s, d, panel(p, s, d, "주차별 업무 건수", rx, y, rw, h1)); weekTable(s, d, rx, y + h1 + g, rw, h - h1 - g);
  } else {
    const w = (CW - g) / 2, h1 = 2.95, y = 1.94;
    CH.pct(p, s, d, panel(p, s, d, "주차별 평균 진행률", M, y, w, h1)); CH.week(p, s, d, panel(p, s, d, "주차별 업무 건수", M + w + g, y, w, h1));
    const y2 = y + h1 + g, h2 = H - y2 - 0.4; CH.sec(p, s, d, panel(p, s, d, "구분별 업무 건수", M, y2, 3.6, h2)); weekTable(s, d, M + 3.6 + g, y2, CW - 3.6 - g, h2);
  }
}

// ---------------------------------------------------------------- 매크로·단추 넣기
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const RIBBON = `<customUI xmlns="http://schemas.microsoft.com/office/2009/07/customui" onLoad="RibbonLoad"><ribbon><tabs><tab id="tabWeek" label="주간업무일지" insertAfterMso="TabHome">
<group id="g1" label="누른 칸에 넣기"><menu id="mSec" label="구분" size="large" imageMso="CategorizeMenu">${SECS.map((x, i) => `<button id="s${i}" label="${esc(x)}" tag="구분|${esc(x)}" onAction="BtnField"/>`).join("")}</menu>
${["완료", "진행중", "보류"].map((x, i) => `<button id="t${i}" label="${x}" tag="상태|${x}" onAction="BtnField" imageMso="${["AcceptInvitation", "RecurrenceEdit", "DeclineInvitation"][i]}"/>`).join("")}</group>
<group id="g2" label="업무"><button id="bCarry" label="지난주 이어받기" size="large" imageMso="Copy" onAction="BtnCarry" screentip="지난주 진행중 업무를 이 주로 가져옵니다"/><button id="bPage" label="장 추가" size="large" imageMso="SlideNew" onAction="BtnAddPage" screentip="적을 칸이 모자랄 때 같은 주 장을 하나 더 만듭니다"/></group>
<group id="g3" label="통계"><button id="bRef" label="통계 보기" size="large" imageMso="ChartInsert" onAction="BtnRefresh" screentip="다시 집계하고 통계 장으로 갑니다"/></group></tab></tabs></ribbon></customUI>`;

async function build(k, ex) {
  const d = DESIGNS[k], p = new Pptx();
  p.defineLayout({ name: "A4", width: W, height: H }); p.layout = "A4"; p.theme = { headFontFace: F, bodyFontFace: F };
  p.title = "주간업무일지"; p.author = "주식회사 에쓰엔"; p.company = "주식회사 에쓰엔";
  cover(p, k, d, ex);
  for (let n = 1; n <= 5; n++) { const s = p.addSlide(); s.background = { color: d.bg }; WEEK[k](p, s, d, n, (ex && EX[n - 1]?.rows) || [], ex && EX[n - 1]); }
  stats(p, k, d);
  const z = await JSZip.loadAsync(await p.write({ outputType: "nodebuffer" }));
  const rd = (f) => fs.readFileSync(here(f), "utf8");
  z.file("ppt/vbaProject.bin", vbaProject([{ name: "WeekLog", code: rd("WeekLog.bas") }, { name: "AppHook", cls: true, code: rd("AppHook.cls") }]));
  z.file("customUI/customUI14.xml", RIBBON);
  const sub = async (f, fn) => z.file(f, fn(await z.file(f).async("string")));
  await sub("[Content_Types].xml", (t) => t.replace("application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml", "application/vnd.ms-powerpoint.presentation.macroEnabled.main+xml").replace("<Override", '<Default Extension="bin" ContentType="application/vnd.ms-office.vbaProject"/><Override'));
  await sub("ppt/_rels/presentation.xml.rels", (t) => t.replace("</Relationships>", '<Relationship Id="rIdVba" Type="http://schemas.microsoft.com/office/2006/relationships/vbaProject" Target="vbaProject.bin"/></Relationships>'));
  await sub("_rels/.rels", (t) => t.replace("</Relationships>", '<Relationship Id="rIdUi" Type="http://schemas.microsoft.com/office/2007/relationships/ui/extensibility" Target="customUI/customUI14.xml"/></Relationships>'));
  for (const f of Object.keys(z.files)) {
    if (/^ppt\/slides\/slide\d+\.xml$/.test(f)) await sub(f, (t) => t.replace(/<a:r>\s*<a:rPr([^>]*)>((?:(?!<\/a:rPr>).)*)<\/a:rPr>\s*<a:t>\u2060<\/a:t>\s*<\/a:r>\s*<a:endParaRPr[^>]*?(?:\/>|>.*?<\/a:endParaRPr>)/gs, "<a:endParaRPr$1>$2</a:endParaRPr>"));
    // 축 이름을 한 겹 글자로 (여러 겹이면 매크로가 바꾼 이름이 안 보인다), 눈금 빼기
    if (/^ppt\/charts\/chart\d+\.xml$/.test(f)) await sub(f, (t) => t.replace(/multiLvlStrRef/g, "strRef").replace(/multiLvlStrCache/g, "strCache").replace(/<\/?c:lvl>/g, "").replace(/<c:majorTickMark val="out"\/>/g, '<c:majorTickMark val="none"/>'));
  }
  const dir = here(ex ? "../작성예시/" : "../빈양식/"); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(new URL(`주간업무일지_${k}_${d.name.replace(/ /g, "")}${ex ? "_예시" : ""}.pptm`, dir), await z.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}
for (const k of Object.keys(DESIGNS)) { await build(k, false); await build(k, true); }
console.log("만들었습니다");
