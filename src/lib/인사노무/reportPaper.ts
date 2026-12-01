/** 일일 근태현황 보고서 그리기 (2026-12-01, 근무 확인부와 같은 괘선 표). 사이트 미리보기·이미지 저장·메일 본문 공용.
 *  메일 프로그램은 grid·flex·외부 스타일·SVG를 무시하는 경우가 많아 표와 인라인 스타일만 쓴다 (둥근 그래프만 예외: 메일은 donutSrc 그림). */
import { addDays, type DateStr, dayLabel, isDateStr, makeDate, weekday } from "../time";
import {
  escapeHtml as esc, groupAttendance, isOtRow, isPartialSchedule, leaveUnit, otUntil, parseAttValue, reportCounts, type ReportHome, type ReportRow,
  SCHEDULE_TYPES, scheduleRuns, scheduleToday, splitPlaceWork, splitReportTypes, timeLabel,
} from "./daily";
import { RANK_ORDER } from "./org";

const FONT = "'Paperlogy','Malgun Gothic','맑은 고딕',sans-serif", HFONT = "'Jalnan2','Paperlogy','Malgun Gothic','맑은 고딕',sans-serif"; // 잘난체 = 제목·숫자
const INK = "#1a1b1d", SUB = "#585b60", HAIR = "#dbe0e8", RULE = "#5b6b8c", HEAD = "#eff2f7", NAVY = "#0c3994", RED = "#b8232a", BLUE = "#1b4fa8", TRIP = "#fbeac4";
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
function grid(cols: Col[], rows: { cells: Cell[]; bg?: string }[], size = 15): string {
  const th = cols.map(([t, w, a]) => `<th style="${TXT}font-size:14px;font-weight:700;color:${NAVY};background:${HEAD};border-bottom:1px solid ${RULE};border-right:1px solid ${HAIR};padding:8px 10px;text-align:${a ?? "left"};white-space:nowrap;${w ? `width:${w};` : ""}">${t}</th>`).join("");
  const tr = rows.map((r) => `<tr>${r.cells.map((c, i) => {
    if (c === null) return "";
    const o = typeof c === "string" ? { h: c } : c;
    const bg = o.bg ?? r.bg;
    return `<td${o.span && o.span > 1 ? ` rowspan="${o.span}"` : ""} style="${TXT}font-size:${size}px;line-height:1.45;border-bottom:1px solid ${HAIR};border-right:1px solid ${HAIR};padding:8px 10px;text-align:${cols[i][2] ?? "left"};vertical-align:middle;word-break:keep-all;overflow-wrap:anywhere;${bg ? `background:${bg};` : ""}">${o.h || "&nbsp;"}</td>`;
  }).join("")}</tr>`).join("");
  return `<table ${T0} style="width:100%;border-collapse:collapse;background:#ffffff;border:1.5px solid ${RULE}"><tr>${th}</tr>${tr}</table>`;
}
const section = (title: string, note: string, inner: string) =>
  `<div style="${TXT}margin:20px 0 7px"><span style="${HTXT}font-size:19px">${title}</span><span style="${TXT}font-size:15px;color:${SUB};margin-left:8px">${note}</span></div>${inner}`;

/** 사람들: 부서가 바뀔 때만 부서 이름을 앞에 ('생산팀 명로완 차장, 유재민 대리') */
function people(g: ReportRow[]): string {
  const order = [...new Set(g.map((r) => r.dept))];
  const s = [...g].sort((a, b) => order.indexOf(a.dept) - order.indexOf(b.dept) || rk(a.rank) - rk(b.rank));
  return s.map((r, i) => `<span style="white-space:nowrap">${r.dept && (!i || s[i - 1].dept !== r.dept) ? `${sub(esc(r.dept))} ` : ""}<b>${esc(r.name)}</b>${r.rank ? ` ${sub(esc(r.rank))}` : ""}${i < s.length - 1 ? "," : ""}</span>`).join(" ");
}

/** 둥근 그래프 (메일은 donutSrc 그림으로 바꿔 넣는다) */
export function donutSvg(pct: number, size = 76): string {
  const r = 29, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return `<svg width="${size}" height="${size}" viewBox="0 0 74 74" style="display:block"><circle cx="37" cy="37" r="${r}" fill="none" stroke="#e3e8f1" stroke-width="11"></circle>`
    + (p > 0 ? `<circle cx="37" cy="37" r="${r}" fill="none" stroke="${NAVY}" stroke-width="11" stroke-dasharray="${((c * p) / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 37 37)"></circle>` : "")
    + `<text x="37" y="43" text-anchor="middle" font-family="${HFONT.replaceAll("'", "")}" font-size="17" font-weight="700" fill="${NAVY}">${pct}%</text></svg>`;
}

/** 요약 다섯 칸: 이름과 큰 숫자만, 연차 사용률은 둥근 그래프 */
function summary(counts: Record<string, number>, h: ReportHome | null | undefined, donutSrc?: string): string {
  const w = h ? "18.5%" : "33.3%";
  const cell = (label: string, n: string | number, unit: string, color: string) => `<td style="width:${w};border:1px solid ${HAIR};padding:12px 16px;vertical-align:middle">`
    + `<div style="${TXT}font-size:15px;color:${SUB};white-space:nowrap">${label}</div>`
    + `<div style="${TXT}white-space:nowrap"><span style="${HTXT}font-size:34px;line-height:1.2;color:${n ? color : "#a0a6b0"}">${n}</span><span style="${TXT}font-size:15px;margin-left:5px">${unit}</span></div></td>`;
  const tds = [
    h ? cell("출근", h.future ? "-" : h.present, `/ ${h.staff}명`, NAVY) : "",
    cell("휴가", counts.휴가, "명", INK),
    cell("출장·교육", counts.출장 + counts.교육, "명", INK),
    cell("휴일·연장", counts.휴일 + counts.연장, "명", RED),
    h ? `<td style="width:26%;border:1px solid ${HAIR};padding:8px 14px;vertical-align:middle"><table ${T0}><tr>`
      + `<td style="padding-right:12px">${donutSrc ? `<img src="${donutSrc}" width="76" height="76" alt="연차 사용률 ${h.usedRate}%" style="display:block">` : donutSvg(h.usedRate)}</td>`
      + `<td style="${TXT}font-size:15px;color:${SUB};white-space:nowrap">연차 사용률${donutSrc ? `<div style="${HTXT}font-size:20px;color:${NAVY}">${h.usedRate}%</div>` : ""}</td></tr></table></td>` : "",
  ].filter(Boolean);
  return `<table ${T0} style="width:100%;border-collapse:collapse;table-layout:fixed;background:#ffffff;border:1.5px solid ${RULE}"><tr>${tds.join("")}</tr></table>`;
}

/** 작일 근무 (직전 근무일): 예전 보고서의 '어제 근무' 그대로 — 둥근 흰 칸 안에 출장·교육 | 휴가 | 연장근무 카드 세 장.
 *  사이트 표 규칙(border-collapse)에 눌리지 않게 표마다 separate를 적는다. */
function yesterday(h: ReportHome): string {
  const cols: [string, [string, string][], string][] = [["출장·교육", h.trip, "#6d28d9"], ["휴가", h.leave, "#1f8a3b"], ["연장근무", h.ot, "#be123c"]];
  const L = "#dfe4ee", SEP = "border-collapse:separate;border-spacing:0;", gray = "#6b7486", ink = "#1b2333";
  const tds = cols.map(([t, xs, c], i) => `<td style="width:33.3%;vertical-align:top;padding:0 0 0 ${i ? 10 : 0}px"><div style="background:#ffffff;border:1px solid ${L};border-radius:10px;padding:10px 12px;min-height:92px;box-sizing:border-box">`
    + `<table ${T0} style="width:100%;${SEP}"><tr><td style="${TXT}font-size:14px;font-weight:800;color:${c};padding:0">${t}</td>`
    + `<td style="${TXT}text-align:right;white-space:nowrap;padding:0"><span style="${HTXT}font-size:19px;color:${xs.length ? ink : "#c3c9d4"}">${xs.length}</span><span style="${TXT}font-size:12.5px;color:${gray};margin-left:3px">명</span></td></tr></table>`
    + (xs.length ? xs.map(([nm, d]) => `<div style="${TXT}font-size:14px;line-height:1.7;word-break:keep-all"><b>${esc(nm)}</b> <span style="color:${gray}">${esc(d)}</span></div>`).join("") : `<div style="${TXT}font-size:14px;color:#9ca3af;line-height:1.7">없음</div>`)
    + `</div></td>`).join("");
  return `<div style="background:#f2f4f8;border:1px solid ${L};border-radius:12px;padding:12px 16px 14px;margin-top:14px">`
    + `<div style="${TXT}margin:0 0 9px"><span style="display:inline-block;width:4px;height:17px;background:${NAVY};border-radius:2px;vertical-align:-2px;margin-right:8px"></span>`
    + `<span style="${HTXT}font-size:17px">작일 근무</span><span style="${TXT}font-size:14px;color:${gray};margin-left:7px">${dayLabel(h.yday)}</span></div>`
    + `<table ${T0} style="width:100%;table-layout:fixed;${SEP}"><tr>${tds}</tr></table></div>`;
}

/** 근태 현황: 휴가 표 + 출장·교육·외근 표 */
function attendance(att: ReportRow[]): string {
  const isField = (r: ReportRow) => splitReportTypes(r.types).some((t) => FIELD.includes(t) || t === "연장근무");
  const out: string[] = [];
  // 휴가: 종류 → (시간, 사유)가 같은 사람끼리 한 줄
  const byType = new Map<string, Map<string, ReportRow[]>>();
  for (const r of att.filter((x) => !isField(x))) {
    const ts = splitReportTypes(r.types).sort((a, b) => SCHEDULE_TYPES.indexOf(a) - SCHEDULE_TYPES.indexOf(b));
    const k = ts.join("·") || "기타";
    const special = ts.some((t) => ["경조휴가", "공가", "병가"].includes(t));
    const why = [r.title.trim(), special && !timeLabel(r.detail) ? r.detail.trim() : ""].filter((t) => t && !LEAVE.has(t)).join(" · "); // 사유에 종류 이름만 적힌 것은 뺀다
    const time = leaveUnit(r.types) === "day" ? "종일" : timeLabel(r.detail) || (special ? "종일" : r.detail.trim());
    const m = byType.get(k) ?? new Map<string, ReportRow[]>();
    const key = `${time}\u0000${why}`;
    m.set(key, [...(m.get(key) ?? []), r]);
    byType.set(k, m);
  }
  const order = [...byType.keys()].sort((a, b) => SCHEDULE_TYPES.indexOf(a.split("·")[0]) - SCHEDULE_TYPES.indexOf(b.split("·")[0]));
  const lrows = order.flatMap((k) => [...byType.get(k)!.entries()].map(([key, g], i, all) => {
    const [time, why] = key.split("\u0000");
    const t = /^(.*?)\s*(\(.*\))$/.exec(time);
    return { cells: [i ? null : { h: `<b>${esc(k)}</b>`, span: all.length }, people(g),
      t ? `<span style="white-space:nowrap">${esc(t[1])} <i style="font-size:13px;color:${SUB}">${esc(t[2])}</i></span>` : esc(time), esc(why), `${new Set(g.map((r) => r.name)).size}명`] as Cell[] };
  }));
  if (lrows.length) out.push(grid([["구분", "84px"], ["인원", ""], ["시간", "178px"], ["사유", "116px"], ["명", "50px", "right"]], lrows));
  // 출장·교육·외근 (같은 종류·근무지·내용끼리 한 줄)
  const fgroups = groupAttendance(att.filter(isField)).sort((a, b) => {
    const at = (g: ReportRow[]) => FIELD.findIndex((t) => splitReportTypes(g[0].types).includes(t));
    return at(a) - at(b);
  });
  if (fgroups.length) out.push(grid([["구분", "84px"], ["근무지", "190px"], ["업무내용", ""], ["인원", "230px"], ["기간", "104px", "center"]], fgroups.map((g) => {
    const r = g[0], v = parseAttValue(r.value), ts = splitReportTypes(r.types);
    return { bg: ts.includes("출장") ? TRIP : undefined, cells: [`<b>${esc(ts.join("·"))}</b>`, esc(r.title.trim()) || dash, esc(r.detail.trim()).split("\n").join("<br>") || dash, people(g), v.from && v.to ? `${md(v.from)}~${md(v.to)}` : "당일"] };
  })));
  return out.length ? out.join(`<div style="height:8px;font-size:0;line-height:0">&nbsp;</div>`) : `<div style="${TXT}font-size:15px;color:${SUB};border:1.5px solid ${RULE};background:#ffffff;padding:12px 14px">오늘 근태 특이사항이 없습니다.</div>`;
}

/** 휴가 일정: 달마다 왼쪽 달력(날짜에 이름) + 오른쪽 표(휴가 한 건이 한 줄) */
function schedule(day: DateStr, rows: ReportRow[], h?: ReportHome | null): string {
  type P = { r: ReportRow; items: [text: string, first: string, back: string][]; notes: string[] };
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
    if (!ds.length) p.items.push([`${kind} ${r.note}`.trim(), "", r.value]); // 예전 형식
    else if (isPartialSchedule(kind)) {
      const time = r.detail.trim() ? timeLabel(r.detail) || r.detail.trim() : "";
      p.items.push([`${kind} ${ds.map((d) => dayLabel(d)).join(", ")}${time ? ` ${time}` : ""}`, ds[0], "당일 근무"]);
    } else {
      const runs = scheduleRuns(r);
      if (runs) { for (const [run, b] of runs) if (!run.every((d) => dup.has(d))) p.items.push([`${kind} ${run.length > 1 ? `${dayLabel(run[0])} ~ ${dayLabel(run[run.length - 1])} · ${run.length}일` : dayLabel(run[0])}`, run[0], b]); }
      else p.items.push([`${kind} ${ds.map((d) => dayLabel(d)).join(", ")}`, ds[0], r.value]);
    }
    if (ds.length && r.note.trim()) p.notes.push(r.note.trim());
    ppl.set(r.name, p);
  }
  const list = [...ppl.values()].filter((p) => p.items.length);
  const ym = (d: string) => (d || day).slice(0, 7);
  const firsts = list.flatMap((p) => p.items.map((x) => ym(x[1])));
  const months: string[] = [];
  for (let y = +day.slice(0, 4), m = +day.slice(5, 7), i = 0; i < 3; m === 12 ? (y++, m = 1) : m++, i++) {
    const k = `${y}-${String(m).padStart(2, "0")}`;
    if (firsts.includes(k)) months.push(k);
  }
  if (!months.length) months.push(ym(day));
  const monthOf = (d: string) => { const k = ym(d); return k < months[0] ? months[0] : k > months[months.length - 1] ? months[months.length - 1] : months.includes(k) ? k : months[0]; };
  const remain = (n: string, key: string) => {
    const v = h?.remainMonths?.[n]?.[key] ?? h?.remain?.[n];
    if (v === undefined || v === null || Number.isNaN(v)) return dash;
    const x = Math.round(v * 10000) / 10000; // 외출(30분 = 0.0625일)까지 그대로
    return `<span style="white-space:nowrap;${x < 0 ? `color:${RED};font-weight:700` : ""}">${x}일</span>`;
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
        tds.push(`<td style="border:${ns.length ? "2px solid #ffd43b" : `1px solid ${HAIR}`};height:50px;vertical-align:top;padding:3px 4px;background:${ns.length ? "#fff3bf" : !inM || k === 0 || k === 6 ? "#f6f7f9" : "#ffffff"}">`
          + (inM ? `<span style="${TXT}font-size:14px;${ns.length || now ? "font-weight:700;" : ""}color:${k === 0 ? RED : k === 6 ? BLUE : INK};${now ? `border-bottom:2px solid ${RED};` : ""}">${+d.slice(8)}</span>` : "")
          + ns.slice(0, 3).map((n) => `<div style="${TXT}font-size:12.5px;line-height:1.3;font-weight:700;color:${NAVY};white-space:nowrap">${esc(n)}</div>`).join("")
          + (ns.length > 3 ? `<div style="${TXT}font-size:12px;color:${SUB}">외 ${ns.length - 3}</div>` : "") + `</td>`);
      }
      trs.push(`<tr>${tds.join("")}</tr>`);
    }
    const th = ["일", "월", "화", "수", "목", "금", "토"].map((w, i) => `<th style="${TXT}font-size:14px;font-weight:700;color:${i === 0 ? RED : i === 6 ? BLUE : NAVY};background:${HEAD};border:1px solid ${HAIR};border-bottom:1px solid ${RULE};padding:6px 0;text-align:center">${w}</th>`).join("");
    return `<table ${T0} style="width:100%;table-layout:fixed;border-collapse:collapse;background:#ffffff;border:1.5px solid ${RULE}"><tr>${th}</tr>${trs.join("")}</table>`;
  };
  const table = (key: string) => {
    const mine = list.map((p) => [p, p.items.filter((x) => monthOf(x[1]) === key).sort((a, b) => a[1].localeCompare(b[1]))] as const).filter(([, x]) => x.length)
      .sort((a, b) => a[1][0][1].localeCompare(b[1][0][1]));
    return grid([["이름", "112px"], ["휴가", ""], ["잔여", "70px", "right"], ["출근 예정", "92px", "center"]], mine.flatMap(([p, xs]) => xs.map(([t, , back], i) => {
      const last = i === xs.length - 1, note = last && p.notes.length && monthOf([...p.items].sort((a, b) => a[1].localeCompare(b[1]))[0][1]) === key ? `<div style="${TXT}font-size:13px;color:${SUB}">${esc([...new Set(p.notes)].join(" / "))}</div>` : "";
      return { cells: [i ? null : { h: `<span style="white-space:nowrap"><b>${esc(p.r.name.trim())}</b>${p.r.rank ? ` ${sub(esc(p.r.rank))}` : ""}</span>`, span: xs.length }, esc(t) + note,
        i ? null : { h: remain(p.r.name.trim(), key), span: xs.length }, `<span style="white-space:nowrap">${esc(back) || "–"}</span>`] as Cell[] };
    })), 14.5);
  };
  return months.map((key, i) => `${i ? `<div style="height:14px;font-size:0;line-height:0">&nbsp;</div>` : ""}`
    + (months.length > 1 || ym(day) !== key ? `<div style="${HTXT}font-size:15px;margin:0 0 5px">${+key.slice(0, 4)}년 ${+key.slice(5)}월</div>` : "")
    + `<table ${T0} style="width:100%;border-collapse:collapse;table-layout:fixed"><tr><td width="368" style="width:368px;vertical-align:top">${cal(key)}</td><td width="12" style="width:12px"></td><td style="vertical-align:top">${table(key)}</td></tr></table>`).join("");
}

/** 휴일·연장 근무: 근무일마다 구분·근무지·업무내용이 같은 사람끼리 한 줄 */
function holidayWork(rows: ReportRow[]): string {
  const by = new Map<string, ReportRow[]>();
  for (const r of rows) {
    const ds = splitReportTypes(r.types).filter(isDateStr);
    for (const d of ds.length ? ds : [""]) {
      const k = [d || "9999", isOtRow(r) ? 1 : 0, r.title.trim(), otUntil(r)].join("\u0000");
      by.set(k, [...(by.get(k) ?? []), r]);
    }
  }
  return grid([["근무일", "104px"], ["구분", "58px", "center"], ["근무지", "120px"], ["업무내용", ""], ["인원", "236px"], ["명", "42px", "right"]],
    [...by.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, g]) => {
      const d = k.split("\u0000")[0], ot = isOtRow(g[0]), [place, work] = splitPlaceWork(g[0].title), until = ot ? otUntil(g[0]) : "";
      const notes = [...new Set(g.map((x) => x.note.trim()).filter(Boolean))];
      return { cells: [d === "9999" ? dash : `<b style="color:${dayColor(d)};white-space:nowrap">${dayLabel(d)}</b>`, `<b style="color:${ot ? BLUE : RED}">${ot ? "연장" : "휴일"}</b>`, esc(place) || dash,
        (esc(work) || dash) + (until ? ` <i style="font-size:13px;color:${SUB};white-space:nowrap">(${esc(until)}까지)</i>` : "") + notes.map((n) => `<div style="${TXT}font-size:13px;color:${SUB}">${esc(n)}</div>`).join(""),
        people(g), String(new Set(g.map((r) => r.name)).size)] };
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

export function renderReportHtml(day: DateStr, input: ReportRow[], home?: ReportHome | null, donutSrc?: string): string {
  const rows = scheduleToday(day, clean(input));
  const of = (s: string) => rows.filter((r) => r.section === s);
  const parts = [`<div style="${TXT}background:#ffffff;padding:26px 28px 30px;max-width:920px;min-width:860px;box-sizing:border-box;font-size:15px">`
    + `<table ${T0} style="width:100%;border-collapse:collapse;border-bottom:2px solid ${NAVY}"><tr><td style="padding-bottom:9px"><div style="${TXT}font-size:14px;color:${SUB}">주식회사 에쓰엔 관리팀</div>`
    + `<div style="${HTXT}font-size:30px;line-height:1.2;color:${NAVY}">근태현황</div></td>`
    + `<td style="${HTXT}font-size:20px;text-align:right;vertical-align:bottom;padding-bottom:10px;white-space:nowrap">${dayLabel(day, true)}</td></tr></table>`
    + `<div style="height:2px;background:#e84340;font-size:0;line-height:0;margin-bottom:15px">&nbsp;</div>`,
  summary(reportCounts(rows, day), home, donutSrc)];
  // 작일 근무: 월요일 보고서에는 넣지 않는다 (2026-11-23, 12-01 다시 확인)
  if (home && weekday(day) !== 0) parts.push(yesterday(home));
  const att = of("근태");
  parts.push(section("근태 현황", `${att.length}명`, attendance(att)));
  const sch = of("휴가일정");
  if (sch.length) parts.push(section("휴가 일정", `${new Set(sch.map((r) => r.name)).size}명`, schedule(day, sch, home)));
  if (home?.negatives?.length) parts.push(section("초과 연차", `${home.negatives.length}명`, overUsed(home.negatives)));
  const hol = of("휴일근무");
  if (hol.length) parts.push(section("휴일·연장 근무", `${new Set(hol.map((r) => r.name)).size}명`, holidayWork(hol)));
  const appr = of("도제");
  if (appr.length) parts.push(section("일학습병행(도제)", `${appr.length}명`, grid([["이름", "200px"], ["출근일", "190px"], ["근무시간", "120px"], ["비고", ""]], appr.map((r) => {
    // 출근한 날이 있으면 근무시간 08:30~16:30, 해당 없음('-')이면 비고에 '사유(기간 총 N일)'
    const went = !!r.value.trim() && r.value.trim() !== "-";
    return { cells: [`<b>${esc(r.name)}</b>${r.rank ? ` ${sub(esc(r.rank))}` : ""}${r.dept ? ` ${sub(esc(r.dept))}` : ""}`, went ? esc(r.value) : dash, went ? "08:30~16:30" : dash, esc(r.note) || dash] };
  }))));
  parts.push("</div>");
  return parts.join("");
}
