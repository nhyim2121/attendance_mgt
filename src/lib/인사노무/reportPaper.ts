/** 일일 근태현황 보고서 그리기 (2026-12-01: 로고 남색·빨강, 둥근 카드). 사이트 미리보기·이미지 저장·메일 본문 공용.
 *  메일 프로그램은 grid·flex·외부 스타일·SVG를 무시하는 경우가 많아 표와 인라인 스타일만 쓴다 (둥근 그래프만 예외: 메일은 donutSrc 그림). */
import { addDays, type DateStr, dayLabel, isDateStr, makeDate, weekday } from "@/lib/time";
import {
  escapeHtml as esc, groupAttendance, isOtRow, isPartialSchedule, workKindOn, leaveUnit, otUntil, parseAttValue, reportNames, type ReportHome, type ReportRow,
  noteMemo, SCHEDULE_TYPES, scheduleRuns, scheduleToday, splitPlaceWork, splitReportTypes, timeLabel,
} from "@/lib/인사노무/daily";
import { RANK_ORDER } from "@/lib/인사노무/org";

const FONT = "'Paperlogy','Malgun Gothic','맑은 고딕',sans-serif", HFONT = "'Jalnan2','Paperlogy','Malgun Gothic','맑은 고딕',sans-serif"; // 잘난체 = 제목·숫자
const INK = "#17213a", SUB = "#5c677d", HAIR = "#e6ebf4", LINE = "#d5deee", HEAD = "#eef3fc", NAVY = "#0c3994", RED = "#d8322f", BLUE = "#2f62c4", TILE = "#dde7f9"; // 로고 남색·빨강 (2026-12-01)
const MEMO = "#c2570c"; // 비고(대표님 확인사항) 글씨: 주황 (2026-12-14)
const RAD = "14px", SEP = "border-collapse:separate;border-spacing:0;";
const TXT = `font-family:${FONT};color:${INK};`;
const HTXT = `font-family:${HFONT};font-weight:700;color:${INK};`;
const T0 = `role="presentation" cellpadding="0" cellspacing="0"`;
const LEAVE = new Set(SCHEDULE_TYPES);
const FIELD = ["출장", "교육", "외근", "휴일근무"];
const rk = (r: string) => (RANK_ORDER.includes(r) ? RANK_ORDER.indexOf(r) : RANK_ORDER.length);
const sub = (t: string) => `<span style="${TXT}color:${SUB}">${t}</span>`;
const dash = sub("–");
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8)}`;
/** 주말 색: 토 파랑, 일 빨강 */
const dayColor = (d: DateStr) => (weekday(d) === 6 ? RED : weekday(d) === 5 ? BLUE : INK);

type Col = [title: string, width: string, align?: "left" | "center" | "right"];
/** 괘선 표. rows의 칸은 [내용, 추가 td 속성·모양] 또는 내용만. null = 위 칸과 합친 칸 */
type Cell = string | { h: string; span?: number; bg?: string } | null;
/** 줄 bd = 그 줄 아래 괘선 색 (묶음 사이를 진하게), bg = 줄 바탕 */
function grid(cols: Col[], rows: { cells: Cell[]; bg?: string; bd?: string }[], size = 15): string {
  const n = cols.length;
  const th = cols.map(([t, w, a], i) => `<th style="${TXT}font-size:13.5px;font-weight:700;color:${NAVY};background:${HEAD};padding:9px ${i === n - 1 ? 16 : 10}px 9px ${i ? 10 : 16}px;text-align:${a ?? "left"};white-space:nowrap;${w ? `width:${w};` : ""}">${t}</th>`).join("");
  const last = rows.length - 1;
  const tr = rows.map((r, ri) => `<tr>${r.cells.map((c, i) => {
    if (c === null) return "";
    const o = typeof c === "string" ? { h: c } : c;
    const endRow = ri + (o.span ?? 1) - 1, end = endRow >= last;
    const bg = o.bg ?? r.bg;
    return `<td${o.span && o.span > 1 ? ` rowspan="${o.span}"` : ""} style="${TXT}font-size:${size}px;line-height:1.45;${end ? "" : `border-bottom:1px solid ${rows[endRow].bd ?? HAIR};`}${bg ? `background:${bg};` : ""}padding:9px ${i === n - 1 ? 16 : 10}px 9px ${i ? 10 : 16}px;text-align:${cols[i][2] ?? "left"};vertical-align:middle;word-break:keep-all;${cols[i][2] === "right" ? "white-space:nowrap;" : "overflow-wrap:anywhere;"}">${o.h || "&nbsp;"}</td>`;
  }).join("")}</tr>`).join("");
  return `<div style="border:1px solid ${LINE};border-radius:${RAD};overflow:hidden;background:#ffffff"><table ${T0} style="width:100%;${SEP}"><tr>${th}</tr>${tr}</table></div>`;
}
const section = (title: string, note: string, inner: string) =>
  `<div style="${TXT}margin:22px 0 9px"><span style="display:inline-block;width:5px;height:18px;border-radius:3px;background:${RED};vertical-align:-2px;margin-right:9px"></span><span style="${HTXT}font-size:19px;color:${NAVY}">${title}</span><span style="${TXT}font-size:14px;color:${NAVY};background:#e3ebfa;border-radius:99px;padding:2px 10px;margin-left:9px;white-space:nowrap">${note}</span></div>${inner}`;

/** 사람들: 부서가 바뀔 때만 부서 이름을 앞에 ('생산팀 명로완 차장, 유재민 대리') */
function people(g: ReportRow[]): string {
  const order = [...new Set(g.map((r) => r.dept))];
  const s = [...g].sort((a, b) => order.indexOf(a.dept) - order.indexOf(b.dept) || rk(a.rank) - rk(b.rank));
  return s.map((r, i) => `<span style="white-space:nowrap">${r.dept && (!i || s[i - 1].dept !== r.dept) ? `${sub(esc(r.dept))} ` : ""}<b>${esc(r.name)}</b>${r.rank ? ` ${sub(esc(r.rank))}` : ""}${i < s.length - 1 ? "," : ""}</span>`).join(" ");
}

/** 둥근 그래프 (메일은 donutSrc 그림으로 바꿔 넣는다) */
export function donutSvg(pct: number, size = 76, fg = NAVY, track = "#e3e8f1"): string {
  const r = 29, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return `<svg width="${size}" height="${size}" viewBox="0 0 74 74" style="display:block"><circle cx="37" cy="37" r="${r}" fill="none" stroke="${track}" stroke-width="11"></circle>`
    + (p > 0 ? `<circle cx="37" cy="37" r="${r}" fill="none" stroke="${fg}" stroke-width="11" stroke-dasharray="${((c * p) / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 37 37)"></circle>` : "")
    + `<text x="37" y="43" text-anchor="middle" font-family="${HFONT.replaceAll("'", "")}" font-size="17" font-weight="700" fill="${fg}">${pct}%</text></svg>`;
}
/** 대시보드 띠 바탕 (메일 그림 바탕색과 같아야 둥근 그래프 둘레가 티 나지 않는다) */
export const BAND = "#0c3994", BAND_TRACK = "#3d61a9";
/** 출근율 (출근 / 재직). 출근 집계 전(future)이거나 재직 0명이면 null */
export const presentRate = (h: ReportHome | null | undefined): number | null => (h && !h.future && h.staff ? Math.round((h.present / h.staff) * 100) : null);

/** 맨 위 대시보드 띠 (2026-12-23 보고서 전체 시안 B): 남색 띠에 제목·날짜, 출근율 둥근 그래프 + 출근·자리 비움·휴가·출장·외근·교육·연차 사용률 큰 숫자.
 *  자리 비움 = 재직 − 출근(캡스 기록), 출장·외근·교육은 사람 수. donutSrc = 메일용 출근율 그림. */
function summary(day: DateStr, names: Record<string, Set<string>>, field: Set<string>, h: ReportHome | null | undefined, donutSrc?: string): string {
  const W = "#ffffff", DIM = "#c3d1ef";
  const big = (label: string, n: string | number, unit: string, color = W) => `<td style="vertical-align:bottom;padding:0 26px 0 0;white-space:nowrap">`
    + `<div style="${TXT}font-size:13.5px;color:${DIM};white-space:nowrap">${label}</div>`
    + `<span style="${HTXT}font-size:34px;line-height:1.15;color:${color}">${n}</span><span style="${TXT}font-size:14.5px;color:${DIM};margin-left:4px">${unit}</span></td>`;
  const rate = presentRate(h);
  const away = h && !h.future ? Math.max(0, h.staff - h.present) : "–";
  const tds = [
    // 메일 그림에는 숫자를 그릴 수 없어 옆에 '출근율 N%'를 글로 붙인다
    rate !== null ? (donutSrc
      ? `<td style="vertical-align:middle;padding:0 10px 0 0;width:72px"><img src="${donutSrc}" width="72" height="72" alt="출근율 ${rate}%" style="display:block"></td><td style="vertical-align:middle;padding:0 26px 0 0;white-space:nowrap"><div style="${TXT}font-size:13.5px;color:${DIM}">출근율</div><span style="${HTXT}font-size:24px;color:${W}">${rate}%</span></td>`
      : `<td style="vertical-align:middle;padding:0 26px 0 0;width:86px">${donutSvg(rate, 86, W, BAND_TRACK)}</td>`) : "",
    h ? big("출근", h.future ? "–" : h.present, `/ ${h.staff}명`) : "",
    h ? big("자리 비움", away, "명", "#ffd76a") : "",
    big("휴가", names["휴가"].size, "명"),
    big("출장·외근·교육", field.size, "명"),
    h ? big("연차 사용률", h.usedRate, "%") : "",
  ].filter(Boolean);
  return `<table ${T0} style="width:100%;${SEP}background-color:${BAND};background-image:linear-gradient(90deg,${BAND} 0%,${BAND} 24%,#1d52bd 100%);border-radius:${RAD}" bgcolor="${BAND}"><tr><td style="padding:22px 28px 22px">`
    + `<table ${T0} style="width:100%;${SEP}"><tr><td style="padding:0"><div style="${TXT}font-size:13px;color:${DIM}">주식회사 에쓰엔 관리팀 · 일일 근태</div><div style="${HTXT}font-size:30px;line-height:1.25;color:${W}">오늘의 근태 대시보드</div></td>`
    + `<td style="text-align:right;vertical-align:top;padding:0"><span style="${HTXT}display:inline-block;font-size:16px;color:${W};background:#3358a8;border-radius:99px;padding:7px 18px;white-space:nowrap">${dayLabel(day, true).replace(/^\d+년\s*/, "")}</span></td></tr></table>`
    + `<table ${T0} style="margin-top:16px;${SEP}"><tr>${tds.join("")}</tr></table></td></tr></table>`;
}

/** 작일 근무 (직전 근무일): 출장·교육 | 휴가 | 연장근무 둥근 카드 세 장 (폭·높이 같게).
 *  사이트 표 규칙(border-collapse)에 눌리지 않게 표마다 separate를 적는다. */
function yesterday(h: ReportHome): string {
  const cols: [string, [string, string][], string][] = [["출장·교육", h.trip, NAVY], ["휴가", h.leave, BLUE], ["연장근무", h.ot, RED]];
  const gray = SUB;
  const tds = cols.map(([t, xs, c], i) => `${i ? `<td style="width:10px;padding:0;font-size:0">&nbsp;</td>` : ""}<td style="height:70px;vertical-align:top;background:#ffffff;border:1px solid ${LINE};border-radius:${RAD};padding:11px 15px">`
    + `<table ${T0} style="width:100%;${SEP}"><tr><td style="${TXT}font-size:14px;font-weight:800;color:${c};padding:0">${t}</td>`
    + `<td style="${TXT}text-align:right;white-space:nowrap;padding:0"><span style="${HTXT}font-size:19px;color:${xs.length ? c : "#b6c0d4"}">${xs.length}</span><span style="${TXT}font-size:12.5px;color:${gray};margin-left:3px">명</span></td></tr></table>`
    + (xs.length ? xs.map(([nm, d]) => `<div style="${TXT}font-size:14px;line-height:1.7;word-break:keep-all"><b>${esc(nm)}</b> <span style="color:${gray}">${esc(d)}</span></div>`).join("") : `<div style="${TXT}font-size:14px;color:#9ca3af;line-height:1.7">없음</div>`)
    + `</td>`).join("");
  return section("작일 근무", dayLabel(h.yday), `<table ${T0} style="width:100%;table-layout:fixed;${SEP}"><tr>${tds}</tr></table>`);
}

/** 시간 휴가(반차·반반차·외출)를 이어 쓴 것은 한 건으로 (2026-12-11)
 *  예: 외출 13:00~13:30 + 반차 13:30~17:30 → '반차+외출 13:00~17:30 (4시간 30분)', 밑에 나눈 시간을 작게 */
const PARTIAL = ["반차", "반반차", "외출"];
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
function spanOf(s: string): [number, number] | null {
  const m = /^\s*(\d{1,2}):(\d{2})\s*~\s*(\d{1,2}):(\d{2})/.exec(s ?? "");
  if (!m) return null;
  const a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4];
  return b > a ? [a, b] : null;
}
/** 이어지거나 겹치는 조각끼리 묶는다 (사이 10분까지는 이어진 것으로) */
function joinSpans<T>(xs: { x: T; s: [number, number] }[]): { xs: { x: T; s: [number, number] }[]; s: [number, number] }[] {
  const out: { xs: { x: T; s: [number, number] }[]; s: [number, number] }[] = [];
  for (const it of [...xs].sort((a, b) => a.s[0] - b.s[0])) {
    const last = out[out.length - 1];
    if (last && it.s[0] <= last.s[1] + 10) { last.xs.push(it); last.s = [last.s[0], Math.max(last.s[1], it.s[1])]; }
    else out.push({ xs: [it], s: [...it.s] });
  }
  return out;
}
const kindSort = (ts: string[]) => [...new Set(ts)].sort((a, b) => SCHEDULE_TYPES.indexOf(a) - SCHEDULE_TYPES.indexOf(b));
const partsHtml = (ps: [kind: string, s: [number, number]][]) =>
  ps.map(([k, s]) => `<div style="${TXT}font-size:12.5px;line-height:1.35;color:${SUB};white-space:nowrap">${esc(k)} ${hm(s[0])}~${hm(s[1])}</div>`).join("");

/** 같은 사람의 시간 휴가 줄들을 이어진 것끼리 한 줄로 합친다. parts = 합친 줄의 나눈 시간 */
function mergePartialRows(rows: ReportRow[]): { rows: ReportRow[]; parts: Map<ReportRow, [string, [number, number]][]> } {
  const parts = new Map<ReportRow, [string, [number, number]][]>();
  const isPart = (r: ReportRow) => { const ts = splitReportTypes(r.types); return ts.length > 0 && ts.every((t) => PARTIAL.includes(t)) && !!spanOf(r.detail); };
  const byName = new Map<string, ReportRow[]>();
  for (const r of rows.filter(isPart)) byName.set(r.name.trim(), [...(byName.get(r.name.trim()) ?? []), r]);
  const replaced = new Map<ReportRow, ReportRow | null>(); // 원래 줄 → 합친 줄 (null = 앞 줄에 합쳐져 빠짐)
  for (const rs of byName.values()) {
    if (rs.length < 2) continue;
    for (const g of joinSpans(rs.map((x) => ({ x, s: spanOf(x.detail)! })))) {
      if (g.xs.length < 2) continue;
      const titles = [...new Set(g.xs.map(({ x }) => x.title.trim()).filter((t) => t && !LEAVE.has(t)).map((t) => (t === "개인사유" ? "개인사정" : t)))];
      const first = g.xs[0].x;
      const merged: ReportRow = { ...first, types: kindSort(g.xs.flatMap(({ x }) => splitReportTypes(x.types))).join(","), detail: `${hm(g.s[0])}~${hm(g.s[1])}`, title: titles.join(" · "), note: [...new Set(g.xs.map(({ x }) => x.note.trim()).filter(Boolean))].join(" / ") };
      parts.set(merged, g.xs.map(({ x, s }) => [splitReportTypes(x.types).join("·"), s]));
      g.xs.forEach(({ x }, i) => replaced.set(x, i ? null : merged));
    }
  }
  return { rows: rows.flatMap((r) => (replaced.has(r) ? (replaced.get(r) ? [replaced.get(r)!] : []) : [r])), parts };
}

/** 근태 현황: 휴가 표 + 출장·교육·외근 표 */
function attendance(att0: ReportRow[]): string {
  const isField = (r: ReportRow) => splitReportTypes(r.types).some((t) => FIELD.includes(t) || t === "연장근무");
  const { rows: att, parts } = mergePartialRows(att0);
  const out: string[] = [];
  // 휴가 (2026-12-14 시안 C): 부서마다 카드, 안에 한 사람씩 이름 · 종류 알약 · 시간 · 사유(비고는 주황 작게). 위에 종류별 인원
  type L = { r: ReportRow; k: string; time: string; why: string; memo: string; split: string };
  const ls: L[] = att.filter((x) => !isField(x)).map((r) => {
    const ts = splitReportTypes(r.types).sort((a, b) => SCHEDULE_TYPES.indexOf(a) - SCHEDULE_TYPES.indexOf(b));
    const k = (parts.has(r) ? ts.join("+") : ts.join("·")) || "기타";
    const special = ts.some((t) => ["경조휴가", "공가", "병가"].includes(t));
    const why = [r.title.trim()].filter((t) => t && !LEAVE.has(t)).map((t) => (t === "개인사유" ? "개인사정" : t)).join(" · ") // 사유에 종류 이름만 적힌 것은 뺀다, 개인사유 → 개인사정
      || (special ? "" : "개인사정"); // 공가·경조휴가·병가를 뺀 휴가는 사유가 없으면 개인사정 (2026-12-03)
    // 비고(공가·경조휴가·병가의 확인사항)는 사유와 따로 (2026-12-14)
    const memo = special && !timeLabel(r.detail) && !LEAVE.has(r.detail.trim()) ? r.detail.trim() : "";
    const time = leaveUnit(r.types) === "day" ? "종일" : timeLabel(r.detail) || (special ? "종일" : r.detail.trim());
    return { r, k, time, why, memo, split: partsHtml(parts.get(r) ?? []) };
  });
  if (ls.length) {
    const kOrd = (k: string) => SCHEDULE_TYPES.indexOf(k.split(/[·+]/)[0]);
    const kinds = [...new Set(ls.map((x) => x.k))].sort((a, b) => kOrd(a) - kOrd(b) || a.length - b.length);
    const chip = (k: string) => { const [, bg, line] = KIND_CHIP.find(([re]) => re.test(k)) ?? KIND_CHIP[KIND_CHIP.length - 1]; return `<span style="${TXT}display:inline-block;background:${bg};border:1.5px solid ${line};border-radius:99px;font-size:12.5px;font-weight:700;padding:0 8px;white-space:nowrap">${esc(k)}</span>`; };
    const sum = kinds.map((k) => `<span style="white-space:nowrap;margin-right:12px">${chip(k)} <b style="${HTXT}font-size:15px;color:${NAVY}">${new Set(ls.filter((x) => x.k === k).map((x) => x.r.name.trim())).size}</b><span style="${TXT}font-size:13px;color:${SUB}">명</span></span>`).join("");
    const byDept = new Map<string, L[]>();
    for (const x of ls) { const d = x.r.dept.trim() || "부서 미지정"; byDept.set(d, [...(byDept.get(d) ?? []), x]); }
    const depts = [...byDept.entries()].map(([d, xs]) => ({ d, xs: xs.sort((a, b) => kOrd(a.k) - kOrd(b.k) || rk(a.r.rank) - rk(b.r.rank)), n: new Set(xs.map((x) => x.r.name.trim())).size }))
      .sort((a, b) => b.n - a.n);
    const card = (d: string, xs: L[], n: number) => {
      const [fg, bg, line] = deptColor(d);
      const rows = xs.map((x, i) => {
        const t = /^(.*?)\s*(\(.*\))$/.exec(x.time);
        const time = x.time === "종일" ? "" : `<div style="${TXT}font-size:13.5px;white-space:nowrap">${esc(t ? t[1] : x.time)}${t ? ` <i style="font-size:12px;color:${SUB}">${esc(t[2])}</i>` : ""}</div>${x.split}`;
        const bd = i ? `border-top:1px solid ${HAIR};` : "";
        return `<tr><td style="${TXT}${bd}font-size:15px;padding:8px 6px 8px 14px;white-space:nowrap;vertical-align:middle"><b>${esc(x.r.name.trim())}</b>${x.r.rank ? ` ${sub(esc(x.r.rank))}` : ""}</td>`
          + `<td style="${bd}padding:8px 6px;vertical-align:middle;white-space:nowrap">${chip(x.k)}</td>`
          + `<td style="${bd}padding:8px 6px;vertical-align:middle">${time || "&nbsp;"}</td>`
          + `<td style="${TXT}${bd}font-size:13.5px;line-height:1.4;color:${SUB};padding:8px 14px 8px 6px;text-align:right;vertical-align:middle;word-break:keep-all">${esc(x.why) || "&nbsp;"}${x.memo ? `<div style="${TXT}font-size:12.5px;line-height:1.4;color:${MEMO}">${esc(x.memo)}</div>` : ""}</td></tr>`;
      }).join("");
      return `<div style="border:1px solid ${LINE};border-radius:${RAD};overflow:hidden;background:#ffffff;margin-bottom:10px">`
        + `<table ${T0} style="width:100%;${SEP}"><tr><td style="background:${bg};border-bottom:1px solid ${line};padding:8px 14px"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${fg};margin-right:7px;vertical-align:1px"></span><span style="${TXT}font-size:15px;font-weight:800;color:${fg}">${esc(d)}</span></td>`
        + `<td style="background:${bg};border-bottom:1px solid ${line};padding:8px 14px;text-align:right;white-space:nowrap"><span style="${HTXT}font-size:18px;color:${fg}">${n}</span><span style="${TXT}font-size:13px;color:${fg};margin-left:2px">명</span></td></tr></table>`
        + `<table ${T0} style="width:100%;${SEP}">${rows}</table></div>`;
    };
    // 두 줄로 쌓되 높이가 비슷하게 (낮은 쪽에 다음 부서)
    const colsN = depts.length > 1 ? 2 : 1, stacks: string[][] = Array.from({ length: colsN }, () => []), h = Array(colsN).fill(0);
    for (const x of depts) { const i = h[0] <= (h[1] ?? Infinity) ? 0 : 1; stacks[i].push(card(x.d, x.xs, x.n)); h[i] += x.xs.length + 1.5; }
    out.push(`<div style="${TXT}margin:0 0 8px;font-size:14px">${sum}</div>`
      + `<table ${T0} style="width:100%;table-layout:fixed;${SEP}"><tr>${stacks.map((st, i) => `${i ? `<td style="width:10px;font-size:0">&nbsp;</td>` : ""}<td style="vertical-align:top;padding:0">${st.join("")}</td>`).join("")}</tr></table>`);
  }
  // 출장·교육·외근 (같은 종류·근무지·내용끼리 한 줄)
  const fgroups = groupAttendance(att.filter(isField)).sort((a, b) => {
    const at = (g: ReportRow[]) => FIELD.findIndex((t) => splitReportTypes(g[0].types).includes(t));
    return at(a) - at(b);
  });
  const fmemo = (g: ReportRow[]) => [...new Set(g.map((r) => noteMemo(r.note)).filter(Boolean))].join(" / ");
  const fHasMemo = fgroups.some((g) => fmemo(g));
  if (fgroups.length) out.push(grid([["구분", "76px"], ["근무지", fHasMemo ? "150px" : "170px"], ["업무내용", ""], ["인원", fHasMemo ? "170px" : "230px"], ["기간", "96px", "center"], ...(fHasMemo ? [["비고", "120px"] as Col] : [])], fgroups.map((g) => {
    const r = g[0], v = parseAttValue(r.value), ts = splitReportTypes(r.types), memo = fmemo(g);
    // 근무지와 업무내용이 섞여 보이지 않게 (2026-12-03): 근무지는 진하게, 업무내용은 왼쪽 세로줄 + 회색 글씨
    const place = r.title.trim(), work = r.detail.trim();
    return { cells: [`<b style="color:${ts.includes("출장") ? NAVY : BLUE}">${esc(ts.join("·"))}</b>`,
      place ? `<b style="font-weight:700;color:${INK}">${esc(place)}</b>` : dash,
      work ? `<div style="border-left:3px solid #c9d6ef;padding:1px 0 1px 10px;font-size:13px;line-height:1.45;color:#4b5568">${esc(work).split("\n").join("<br>")}</div>` : dash, people(g), v.from && v.to ? `<span style="white-space:nowrap">${md(v.from)}~${md(v.to)}</span>` : "당일",
      ...(fHasMemo ? [memo ? `<span style="${TXT}font-size:12.5px;line-height:1.4;color:${MEMO}">${esc(memo)}</span>` : ""] : [])] };
  })));
  return out.length ? out.join(`<div style="height:10px;font-size:0;line-height:0">&nbsp;</div>`) : `<div style="${TXT}font-size:15px;color:${SUB};border:1px solid ${LINE};border-radius:${RAD};background:#ffffff;padding:12px 16px">오늘 근태 특이사항이 없습니다.</div>`;
}

/** 부서 색 [글자, 바탕, 테두리]: 부서 이름마다 늘 같은 색 (휴가 카드) */
const DEPT_TONES: [string, string, string][] = [[NAVY, "#e6edfb", "#aac0ec"], ["#0f7c73", "#dff4f1", "#93d3ca"], ["#6b3fc0", "#efe8fc", "#c7b3f0"], ["#b85f0b", "#fdf0e1", "#f0c48f"], ["#2a7d45", "#e3f4e8", "#9fd3b0"], ["#b8326f", "#fce8f1", "#efaecb"], [RED, "#fdecec", "#f1b0ae"], ["#475569", "#eef1f6", "#cbd3df"]];
function deptColor(d: string): [string, string, string] {
  let x = 0;
  for (const c of d) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return DEPT_TONES[x % DEPT_TONES.length];
}
/** 휴가 종류 알약 색 [바탕, 테두리] */
const KIND_CHIP: [RegExp, string, string][] = [[/반반차/, "#dcf0ff", "#8ccbf2"], [/반차/, "#e4f5d3", "#a5d86e"], [/연차|월차/, "#fff3bf", "#ffd43b"], [/외출/, "#ffe6ee", "#f5a9c0"], [/./, "#ece6fb", "#c3b1ee"]];
/** 휴가 일정 (2026-12-01 A안): 달마다 왼쪽 달력(날짜에 이름) + 오른쪽 표. 휴가 한 건이 한 줄이고 날짜를 크게, 종류는 색 알약, 사람마다 진한 줄, 잔여는 이름 밑 */
function schedule(day: DateStr, rows: ReportRow[], h?: ReportHome | null): string {
  type Item = { kind: string; date: string; time?: string; len?: string; first: string; back: string; parts?: [string, [number, number]][] };
  type P = { r: ReportRow; items: Item[]; notes: string[] };
  /** 12/3(목) ~ 4(금), 달이 바뀌면 12/31(목) ~ 1/4(월) */
  const span = (a: DateStr, b: DateStr) => (a === b ? dayLabel(a) : `${dayLabel(a)} ~ ${a.slice(0, 7) === b.slice(0, 7) ? dayLabel(b).replace(/^.*\//, "") : dayLabel(b)}`);
  const ppl = new Map<string, P>();
  const marks = new Map<DateStr, string[]>();
  // 같은 사람의 같은 휴가가 두 줄에 겹쳐 적혀 있으면 한 번만: 날짜 많은 줄부터
  const daysOf = (r: ReportRow) => [...new Set(splitReportTypes(r.types).filter(isDateStr))].sort();
  const seen = new Set<string>();
  for (const r of [...rows].sort((a, b) => daysOf(b).length - daysOf(a).length)) {
    const ds = daysOf(r), kind = r.title.trim() || "휴가";
    const key = (d: string) => `${r.name.trim()}|${kind}|${isPartialSchedule(kind) ? r.detail.trim() : ""}|${d}`;
    if (ds.length && ds.every((d) => seen.has(key(d)))) continue;
    const dup = new Set(ds.filter((d) => seen.has(key(d))));
    for (const d of ds) { if (!dup.has(d)) marks.set(d, [...new Set([...(marks.get(d) ?? []), r.name.trim()])]); seen.add(key(d)); }
    const p: P = ppl.get(r.name) ?? { r, items: [], notes: [] };
    if (!ds.length) p.items.push({ kind, date: r.note.trim(), first: "", back: r.value }); // 예전 형식
    else if (isPartialSchedule(kind)) {
      const time = r.detail.trim() ? timeLabel(r.detail) || r.detail.trim() : "";
      const m = /^(.*?)\s*\((.*)\)$/.exec(time);
      p.items.push({ kind, date: ds.map((d) => dayLabel(d)).join(", "), time: m ? m[1] : time, len: m?.[2], first: ds[0], back: "당일 근무" });
    } else {
      const runs = scheduleRuns(r);
      if (runs) { for (const [run, b] of runs) if (!run.every((d) => dup.has(d))) p.items.push({ kind, date: span(run[0], run[run.length - 1]), len: `${run.length}일`, first: run[0], back: b }); }
      else p.items.push({ kind, date: ds.map((d) => dayLabel(d)).join(", "), len: `${ds.length}일`, first: ds[0], back: r.value });
    }
    if (ds.length && r.note.trim()) p.notes.push(r.note.trim());
    ppl.set(r.name, p);
  }
  // 같은 날 이어 쓴 시간 휴가(외출 13:00~13:30 + 반차 13:30~17:30)는 한 줄로 (2026-12-11)
  for (const p of ppl.values()) {
    const keep: Item[] = [], byDate = new Map<string, { x: Item; s: [number, number] }[]>();
    for (const x of p.items) {
      const s = x.back === "당일 근무" && isPartialSchedule(x.kind) ? spanOf(x.time ?? "") : null;
      if (s) byDate.set(x.date, [...(byDate.get(x.date) ?? []), { x, s }]); else keep.push(x);
    }
    for (const xs of byDate.values()) for (const g of joinSpans(xs)) {
      if (g.xs.length < 2) { keep.push(g.xs[0].x); continue; }
      const lab = timeLabel(`${hm(g.s[0])}~${hm(g.s[1])}`), m = /^(.*?)\s*\((.*)\)$/.exec(lab);
      keep.push({ ...g.xs[0].x, kind: kindSort(g.xs.map(({ x }) => x.kind)).join("+"), time: m ? m[1] : lab, len: m?.[2], parts: g.xs.map(({ x, s }) => [x.kind, s]) });
    }
    p.items = keep;
  }
  const list =[...ppl.values()].filter((p) => p.items.length);
  const ym = (d: string) => (d || day).slice(0, 7);
  const firsts = list.flatMap((p) => p.items.map((x) => ym(x.first)));
  const months: string[] = [];
  for (let y = +day.slice(0, 4), m = +day.slice(5, 7), i = 0; i < 3; m === 12 ? (y++, m = 1) : m++, i++) {
    const k = `${y}-${String(m).padStart(2, "0")}`;
    if (firsts.includes(k)) months.push(k);
  }
  if (!months.length) months.push(ym(day));
  const monthOf = (d: string) => { const k = ym(d); return k < months[0] ? months[0] : k > months[months.length - 1] ? months[months.length - 1] : months.includes(k) ? k : months[0]; };
  const remain = (n: string, key: string) => {
    const v = h?.remainMonths?.[n]?.[key] ?? h?.remain?.[n];
    if (v === undefined || v === null || Number.isNaN(v)) return "";
    const x = Math.round(v * 10000) / 10000; // 외출(30분 = 0.0625일)까지 그대로
    return `잔여 <span style="white-space:nowrap;${x < 0 ? `color:${RED};font-weight:700` : ""}">${x}일</span>`;
  };
  const cal = (key: string) => {
    const [y, m] = key.split("-").map(Number);
    const first = makeDate(y, m, 1)!;
    let d = addDays(first, -((weekday(first) + 1) % 7)); // 일요일부터
    const trs: string[] = [];
    while (+d.slice(5, 7) === m || d < first) {
      const tds: string[] = [];
      for (let k = 0; k < 7; k++, d = addDays(d, 1)) {
        const inM = +d.slice(5, 7) === m, ns = inM ? marks.get(d) ?? [] : [], now = inM && d === day;
        const on = ns.length > 0;
        tds.push(`<td${inM && d >= day ? ` data-d="${d}"` : ""} style="height:58px;vertical-align:top;padding:2px"><div style="min-height:54px;box-sizing:border-box;border-radius:9px;padding:3px 2px 4px;text-align:center;${on ? "background:#fff3bf;border:1.5px solid #ffd43b" : now ? `border:1.5px solid ${RED}` : "border:1.5px solid transparent"}">`
          + (inM ? `<div style="${TXT}font-size:15px;text-align:left;padding-left:4px;${on || now ? "font-weight:700;" : ""}color:${now ? RED : k === 0 ? RED : k === 6 ? BLUE : INK}">${+d.slice(8)}</div>` : "&nbsp;")
          + ns.slice(0, 3).map((n) => `<div style="${TXT}font-size:13.5px;line-height:1.3;font-weight:700;letter-spacing:-.4px;color:${NAVY};white-space:nowrap">${esc(n)}</div>`).join("")
          + (ns.length > 3 ? `<div style="${TXT}font-size:12px;color:${SUB}">외 ${ns.length - 3}</div>` : "") + `</div></td>`);
      }
      trs.push(`<tr>${tds.join("")}</tr>`);
    }
    const th = ["일", "월", "화", "수", "목", "금", "토"].map((w, i) => `<th style="${TXT}font-size:14px;font-weight:700;color:${i === 0 ? RED : i === 6 ? BLUE : NAVY};background:${HEAD};padding:9px 0;text-align:center">${w}</th>`).join("");
    return `<div style="border:1px solid ${LINE};border-radius:${RAD};overflow:hidden;background:#ffffff;padding-bottom:4px"><table ${T0} style="width:100%;table-layout:fixed;${SEP}"><tr>${th}</tr>${trs.join("")}</table></div>`;
  };
  const table = (key: string) => {
    const mine = list.map((p) => [p, p.items.filter((x) => monthOf(x.first) === key).sort((a, b) => a.first.localeCompare(b.first))] as const).filter(([, x]) => x.length)
      .sort((a, b) => a[1][0].first.localeCompare(b[1][0].first));
    const td = (extra: string, h: string, span = 1) => `<td${span > 1 ? ` rowspan="${span}"` : ""} style="${TXT}font-size:15px;line-height:1.4;padding:9px 5px;vertical-align:middle;${extra}">${h || "&nbsp;"}</td>`;
    const trs = mine.flatMap(([p, xs], pi) => xs.map((x, i) => {
      const last = i === xs.length - 1, end = pi === mine.length - 1;
      const own = end ? "" : "border-bottom:1px solid #b9c7e2;"; // 사람 사이는 진하게
      const bd = last ? own : `border-bottom:1px solid ${HAIR};`;
      const note = last && p.notes.length && monthOf([...p.items].sort((a, b) => a.first.localeCompare(b.first))[0].first) === key ? `<div style="${TXT}font-size:12.5px;color:${SUB};word-break:keep-all">${esc([...new Set(p.notes)].join(" / "))}</div>` : "";
      const [, bg, line] = KIND_CHIP.find(([re]) => re.test(x.kind)) ?? KIND_CHIP[KIND_CHIP.length - 1];
      const info = [p.r.rank ? esc(p.r.rank) : "", remain(p.r.name.trim(), key)].filter(Boolean).join(" · ");
      return `<tr>${i ? "" : td(`${own}background:#f8faff;padding-left:12px;white-space:nowrap;`, `<div style="${TXT}font-size:17px;font-weight:700;color:${NAVY}">${esc(p.r.name.trim())}</div>${info ? `<div style="${TXT}font-size:13px;color:${SUB}">${info}</div>` : ""}`, xs.length)}`
        + td(`${bd}word-break:keep-all;`, `<span style="${TXT}font-size:16px;font-weight:700;${x.date.includes(",") ? "" : "white-space:nowrap"}">${esc(x.date)}</span>${x.time ? `<div style="${TXT}font-size:14px;font-weight:700;color:${NAVY};white-space:nowrap">${esc(x.time)}</div>` : ""}${x.parts ? partsHtml(x.parts) : ""}${note}`)
        + td(`${bd}text-align:center;white-space:nowrap;`, `<span style="${TXT}display:inline-block;background:${bg};border:1.5px solid ${line};border-radius:99px;font-size:13px;font-weight:700;padding:1px 8px">${esc(x.kind)}</span>${x.len ? `<div style="${TXT}font-size:13px;color:${SUB};margin-top:1px">${esc(x.len)}</div>` : ""}`)
        + td(`${bd}text-align:center;padding-right:8px;font-size:14px;white-space:nowrap;`, esc(x.back) || "–") + "</tr>";
    }));
    const th = ([["이름", "112px", "left"], ["날짜", "", "left"], ["종류", "60px", "center"], ["출근 예정", "66px", "center"]] as Col[]).map(([t, w, a], i) => `<th style="${TXT}font-size:14px;font-weight:700;color:${NAVY};background:${HEAD};padding:9px ${i === 3 ? 8 : 5}px 9px ${i ? 5 : 12}px;text-align:${a};white-space:nowrap;${w ? `width:${w};` : ""}">${t}</th>`).join("");
    return `<div style="border:1px solid ${LINE};border-radius:${RAD};overflow:hidden;background:#ffffff"><table ${T0} style="width:100%;${SEP}"><tr>${th}</tr>${trs.join("")}</table></div>`;
  };
  return months.map((key, i) => `${i ? `<div style="height:14px;font-size:0;line-height:0">&nbsp;</div>` : ""}`
    + (months.length > 1 || ym(day) !== key ? `<div style="${HTXT}font-size:15px;color:${NAVY};margin:0 0 7px">${+key.slice(0, 4)}년 ${+key.slice(5)}월</div>` : "")
    + `<table ${T0} style="width:100%;table-layout:fixed;${SEP}"><tr><td width="368" style="width:368px;vertical-align:top">${cal(key)}</td><td width="12" style="width:12px"></td><td style="vertical-align:top">${table(key)}</td></tr></table>`).join("");
}

/** 휴일·연장 근무: 근무일마다 구분·근무지·업무내용이 같은 사람끼리 한 줄 */
/** 근무지 색 [글자, 바탕, 테두리]: 1공장 남색 · 2공장 청록, 그 밖은 나온 순서대로 */
const PLACE_FIXED: Record<string, [string, string, string]> = { "1공장": [NAVY, "#e6edfb", "#aac0ec"], "2공장": ["#0f7c73", "#dff4f1", "#93d3ca"] };
const PLACE_MORE: [string, string, string][] = [["#6b3fc0", "#efe8fc", "#c7b3f0"], ["#b85f0b", "#fdf0e1", "#f0c48f"], ["#2a7d45", "#e3f4e8", "#9fd3b0"], ["#b8326f", "#fce8f1", "#efaecb"]];

/** 휴일·연장 근무: 근무일마다 근무지·업무내용이 같은 사람끼리 한 줄.
 *  (2026-12-07) 구분은 근무일 요일로 정한다: 월~토 연장, 일요일·공휴일 휴일 (작업수당 계산과 같게).
 *  같은 날 여러 근무지가 섞여도 알아보게: 근무일 칸에 구분 알약 + 'N곳 · N명', 근무지는 색 알약(같은 근무지 줄은 한 칸으로 합침),
 *  업무내용 세로줄도 근무지 색, 같은 날 안에서 근무지가 바뀌면 줄 바탕을 번갈아 */
function holidayWork(rows: ReportRow[], holidays?: Iterable<string>): string {
  const hs = holidays ? [...holidays] : undefined;
  const by = new Map<string, ReportRow[]>();
  for (const r of rows) {
    const ds = splitReportTypes(r.types).filter(isDateStr);
    for (const d of ds.length ? ds : [""]) {
      const [place, work] = splitPlaceWork(r.title);
      const k = [d || "9999", place || "힣힣", work, otUntil(r), d ? "" : isOtRow(r) ? 1 : 0].join("\u0000");
      by.set(k, [...(by.get(k) ?? []), r]);
    }
  }
  const list = [...by.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, g]) => {
    const d = k.split("\u0000")[0], [place, work] = splitPlaceWork(g[0].title);
    return { d, g, place, work, kind: workKindOn(g[0], d, hs) };
  });
  const colors = new Map<string, [string, string, string]>();
  for (const x of list) if (x.place && !colors.has(x.place)) colors.set(x.place, PLACE_FIXED[x.place] ?? PLACE_MORE[[...colors.keys()].filter((p) => !PLACE_FIXED[p]).length % PLACE_MORE.length]);
  const GRAY: [string, string, string] = [SUB, "#f1f3f7", "#d5dbe6"];
  const chip = (k: "휴일" | "연장") => `<span style="${TXT}display:inline-block;font-size:12.5px;font-weight:700;white-space:nowrap;border-radius:99px;padding:0 9px;${k === "연장" ? `color:#ffffff;background:${BLUE}` : `color:#ffffff;background:${RED}`}">${k}</span>`;
  const dayBg = (d: string) => (d === "9999" ? "#ffffff" : weekday(d as DateStr) === 6 ? "#fdf1f1" : weekday(d as DateStr) === 5 ? "#eef3fd" : "#f8faff");
  const runLen = (i: number, same: (a: (typeof list)[number], b: (typeof list)[number]) => boolean) => { let n = 1; while (i + n < list.length && same(list[i], list[i + n])) n++; return n; };
  const sameDay = (a: (typeof list)[number], b: (typeof list)[number]) => a.d === b.d && (a.d !== "9999" || a.kind === b.kind);
  let band = 0;
  return grid([["근무일", "112px"], ["근무지", "150px"], ["업무내용", ""], ["인원", "236px"], ["명", "48px", "right"]],
    list.map((x, i) => {
      const prev = list[i - 1], firstOfDay = !prev || !sameDay(prev, x), firstOfPlace = firstOfDay || prev.place !== x.place;
      const lastOfDay = i === list.length - 1 || !sameDay(x, list[i + 1]);
      if (firstOfDay) band = 0; else if (firstOfPlace) band++;
      const [fg, bg, line] = x.place ? colors.get(x.place)! : GRAY;
      const day = list.slice(i, i + (firstOfDay ? runLen(i, sameDay) : 0));
      const places = new Set(day.map((y) => y.place || "-")).size, heads = new Set(day.flatMap((y) => y.g.map((r) => r.name))).size;
      const dateCell: Cell = firstOfDay ? {
        h: (x.d === "9999" ? dash : `<div style="${HTXT}font-size:15.5px;color:${x.kind === "휴일" ? RED : dayColor(x.d as DateStr)};white-space:nowrap">${dayLabel(x.d as DateStr)}</div>`)
          + `<div style="margin-top:3px;white-space:nowrap">${chip(x.kind)}<span style="${TXT}font-size:12px;color:${SUB};margin-left:5px">${places > 1 ? `${places}곳 · ` : ""}${heads}명</span></div>`,
        span: day.length, bg: x.d !== "9999" && x.kind === "휴일" ? "#fdf1f1" : dayBg(x.d),
      } : null;
      const placeCell: Cell = firstOfPlace ? {
        h: x.place ? `<span style="${TXT}display:inline-block;font-size:14px;font-weight:700;color:${fg};background:${bg};border:1.5px solid ${line};border-radius:8px;padding:2px 9px;word-break:keep-all"><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${fg};margin-right:6px;vertical-align:1px"></span>${esc(x.place)}</span>` : dash,
        span: runLen(i, (a, b) => sameDay(a, b) && a.place === b.place),
      } : null;
      const until = x.kind === "연장" ? otUntil(x.g[0]) : "";
      const notes = [...new Set(x.g.map((r) => noteMemo(r.note)).filter(Boolean))];
      return { bd: lastOfDay ? "#b9c7e2" : undefined, bg: band % 2 ? "#fafbfe" : undefined, cells: [dateCell, placeCell,
        `<div style="border-left:3px solid ${line};padding:1px 0 1px 10px;color:#4b5568">${esc(x.work) || dash}${until ? ` <span style="${TXT}display:inline-block;font-size:12.5px;font-weight:700;color:${BLUE};white-space:nowrap;margin-left:4px">${esc(until)}까지</span>` : ""}`
          + notes.map((n) => `<div style="${TXT}font-size:13px;color:${SUB}">${esc(n)}</div>`).join("") + `</div>`,
        people(x.g), `${new Set(x.g.map((r) => r.name)).size}명`] };
    }));
}

/** 초과 연차: 잔여가 마이너스인 사람 */
function overUsed(xs: NonNullable<ReportHome["negatives"]>): string {
  const f = (v: number) => `${Math.round(v * 10000) / 10000}일`;
  return grid([["이름", ""], ["생성", "112px", "right"], ["사용", "112px", "right"], ["예정", "112px", "right"], ["잔여 연차", "124px", "right"]],
    [...xs].sort((a, b) => a.remain - b.remain).map((x) => ({ cells: [`<b>${esc(x.name)}</b>${x.dept ? ` ${sub(esc(x.dept))}` : ""}`, f(x.total), f(x.used), x.planned ? f(x.planned) : "–", `<b style="color:${RED}">${f(x.remain)}</b>`] })));
}

const clean = (rows: ReportRow[]): ReportRow[] => rows.map((r) => ({
  section: r.section ?? "", ord: r.ord ?? 0, dept: String(r.dept ?? ""), rank: String(r.rank ?? ""), name: String(r.name ?? ""),
  types: r.types ?? "", title: r.title ?? "", detail: r.detail ?? "", value: r.value ?? "", note: r.note ?? "", day: r.day,
}));

export function renderReportHtml(day: DateStr, input: ReportRow[], home?: ReportHome | null, donutSrc?: string, holidays?: Iterable<string>): string {
  const hs = holidays ? [...holidays] : undefined; // 공휴일 날짜 (휴일·연장 구분)
  const rows = scheduleToday(day, clean(input));
  const of = (s: string) => rows.filter((r) => r.section === s);
  const names = reportNames(rows, day, hs);
  const field = new Set([...names["출장"], ...names["교육"], ...of("근태").filter((r) => splitReportTypes(r.types).includes("외근")).map((r) => r.name)]);
  const parts = [`<div style="${TXT}background:#ffffff;padding:24px 26px 30px;max-width:920px;min-width:860px;box-sizing:border-box;font-size:15px">`,
  summary(day, names, field, home, donutSrc)];
  // 작일 근무: 월요일 보고서에는 넣지 않는다 (2026-11-23, 12-01 다시 확인)
  if (home && weekday(day) !== 0) parts.push(yesterday(home));
  const att = of("근태");
  parts.push(section("근태 현황", `${new Set(att.map((r) => r.name.trim())).size}명`, attendance(att))); // 외출+반차처럼 두 줄인 사람도 한 명
  const sch = of("휴가일정");
  if (sch.length) parts.push(section("휴가 일정", `${new Set(sch.map((r) => r.name)).size}명`, schedule(day, sch, home)));
  if (home?.negatives?.length) parts.push(section("초과 연차", `${home.negatives.length}명`, overUsed(home.negatives)));
  const hol = of("휴일근무");
  if (hol.length) {
    // 근무일마다 요일로 가른다: 토·일을 다 나온 사람은 연장·휴일 양쪽에 센다
    const cnt = (ot: boolean) => new Set(hol.filter((r) => { const ds = splitReportTypes(r.types).filter(isDateStr); return (ds.length ? ds : [""]).some((d) => (workKindOn(r, d, hs) === "연장") === ot); }).map((r) => r.name)).size;
    const note = [cnt(false) ? `휴일 ${cnt(false)}명` : "", cnt(true) ? `연장 ${cnt(true)}명` : ""].filter(Boolean).join(" · ");
    parts.push(section("휴일·연장 근무", note || `${new Set(hol.map((r) => r.name)).size}명`, holidayWork(hol, hs)));
  }
  const appr = of("도제");
  if (appr.length) parts.push(section("일학습병행(도제)", `${appr.length}명`, grid([["이름", "200px"], ["출근일", "190px"], ["근무시간", "120px"], ["비고", ""]], appr.map((r) => {
    // 출근한 날이 있으면 근무시간 08:30~16:30, 해당 없음('-')이면 비고에 '사유(기간 총 N일)'
    const went = !!r.value.trim() && r.value.trim() !== "-";
    return { cells: [`<b>${esc(r.name)}</b>${r.rank ? ` ${sub(esc(r.rank))}` : ""}${r.dept ? ` ${sub(esc(r.dept))}` : ""}`, went ? esc(r.value) : dash, went ? "08:30~16:30" : dash, esc(r.note) || dash] };
  }))));
  parts.push("</div>");
  return parts.join("");
}
