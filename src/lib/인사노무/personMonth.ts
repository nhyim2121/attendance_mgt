/** 직원별 근태(근무 확인부)의 그 달 자료: 화면·인쇄·엑셀이 같이 쓴다. 서버 전용. (2026-12 EditView에서 떼어 냄) */
import "server-only";
import { isHoliday } from "./analytics";
import { computeDays, getHolidays, getRecords, getRule, loadBase } from "./data";
import { employeeRows, SHEET_COLUMNS } from "./splitter";
import { daysInMonth, hhmm, makeDate, shortKst, todayKst, tsHM, weekdayKr } from "../time";
import { splitPlaceWork, splitReportTypes } from "./daily";
import { VACATION_TYPES } from "./vacation";
import * as store from "../store";
import { isSatOt, keyOn, kindsOf, PROOF_CHECK_NAME, PROOF_FROM, PROOF_NO_KEY, PROOF_OFF_KEY, proofOf } from "./proof";
import { classify, satSpan } from "./overtimePay";
import { noProofFor, ruleFor } from "../config";
import { hoursFor, payOf } from "./payHours";
import { type Close, CLOSE_KEY, closeKey, type EditRow, type LedgerRow, onlyApproved, type PayItem, toLedger, WORK_KINDS } from "./payView";

const C = (name: string) => SHEET_COLUMNS.indexOf(name);
const isLeaveText = (v: string) => /^(연차|월차|반차|반반차|외출|공가|경조|병가|포상)/.test(v.trim());
/** 보고서 근태 줄의 종류가 모두 휴가인가 (예: '외출', '반차,외출') */
const isLeaveTypes = (types: string) => !!types.trim() && types.split(/[,\s·/]+/).filter(Boolean).every(isLeaveText);

export async function personMonth(month: string) {
  const [rule, base, holidays] = await Promise.all([getRule(), loadBase(), getHolidays()]);
  const [y, m] = month.split("-").map(Number);
  const n = daysInMonth(month);
  const records = await getRecords(`${month}-01`, `${month}-${String(n).padStart(2, "0")}`);
  const days = await computeDays(records, rule);
  const atts = await store.loadAttachments(`${month}-01`, `${month}-${String(n).padStart(2, "0")}`);
  const [offList, noList, closes, dailyAll] = await Promise.all([store.getSetting<string[]>(PROOF_OFF_KEY, []), store.getSetting<string[]>(PROOF_NO_KEY, []), store.getSetting<Record<string, Close>>(CLOSE_KEY, {}), store.getSetting<Record<string, unknown>>("pay_daily", {})]);
  const proofOff = new Set(offList), proofNo = new Set(noList);
  const rep = (await store.loadReportRows()).filter((r) => r.day?.startsWith(month) || r.section === "휴일근무");
  // 인원 칸에는 직원 이름만. 그 밖의 글(하이웍스 사유 등)은 업무내용 쪽으로
  const outOf = new Map(days.filter((d) => d.out !== null).map((d) => [`${d.emp}|${d.day}`, tsHM(d.out!)]));
  const allNames = new Set(base.employees.map((e) => e.name));
  const split = (note: string) => {
    const w = note.split(/[\s,·/]+/).filter(Boolean);
    return { names: w.filter((x) => allNames.has(x)).join(" "), rest: w.every((x) => allNames.has(x)) ? "" : note };
  };

  /** 직원 한 명의 그 달 근태 기입 행과 인쇄용 값 */
  const build = (emp: string) => {
    const mine = days.filter((d) => d.emp === emp);
    const sheet = employeeRows(mine, rule);
    const status = new Map(mine.map((d) => [d.day, d.status]));
    const dayOf = new Map(mine.map((d) => [d.day, d]));
    const me = base.employees.find((e) => e.name === emp);
    const ov = new Map(base.overrides.filter((o) => o.employee === emp && o.day.startsWith(month)).map((o) => [o.day, o]));
    // 인쇄용 휴가 내용: 일일 근태 보고서·휴가 등록·하이웍스의 휴가. 같은 사유는 '반반차, 외출: 사유 시간'으로 묶는다
    const vacBy = new Map<string, Map<string, string[]>>();
    for (const l of base.leaves) {
      if (l.name !== emp || !l.day.startsWith(month) || !VACATION_TYPES.includes(l.type)) continue;
      const content = String(l.content).split("\n").map((x) => x.trim()).filter((x) => x && x !== l.type).join(" ");
      const m = vacBy.get(l.day) ?? new Map<string, string[]>();
      m.set(content, [...new Set([...(m.get(content) ?? []), l.type])]);
      vacBy.set(l.day, m);
    }
    // 휴가 (2026-11-11): 근태 구분 = 종류만, 근무형태 = 시각(반차(13:30)), 사유 = 업무내용.
    // 근무지·인원 칸에 들어간 휴가 글(외출, 개인사유, 16:30~17:30 등)은 뺀다
    const leaveWords = new Map<string, Set<string>>();
    for (const r of rep) if (r.name === emp && r.section === "근태" && r.day?.startsWith(month) && isLeaveTypes(r.types)) {
      leaveWords.set(r.day, new Set([...(leaveWords.get(r.day) ?? []), r.title.trim(), r.detail.trim()].filter(Boolean)));
    }
    const noLeave = (d: string, v: string) => {
      const t = v.trim();
      if (!t || !(vacBy.has(d) || leaveWords.has(d))) return v;
      return isLeaveText(t) || /^\d{1,2}:\d{2}\s*~\s*\d{1,2}:\d{2}$/.test(t) || leaveWords.get(d)?.has(t) ? "" : v;
    };

    // 일일 근태 보고서에서 그 직원·날짜의 근무지·업무내용·인원 (근태현황 줄, 휴일 근태 줄)
    const tripPlaceOf = new Map<string, string>(); // 일일 근태현황의 출장 근무지
    const fromReport = new Map<string, { place: string; work: string; mates: string[] }>();
    const add = (d: string, place: string, work: string, mates: string[]) => {
      const cur = fromReport.get(d) ?? { place: "", work: "", mates: [] };
      fromReport.set(d, {
        place: cur.place || place, work: [cur.work, work].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(" / "),
        mates: [...new Set([...cur.mates, ...mates])],
      });
    };
    const sameAtt = (a: (typeof rep)[number], b: (typeof rep)[number]) => a.day === b.day && a.section === "근태" && b.section === "근태"
      && a.types === b.types && a.title === b.title && a.detail === b.detail && a.note === b.note;
    for (const r of rep.filter((x) => x.name === emp)) {
      if (r.section === "근태" && r.day?.startsWith(month)) {
        if (isLeaveTypes(r.types)) continue; // 휴가 보고 줄은 근태 구분 칸에만
        if (r.types.includes("출장") && r.title.trim()) tripPlaceOf.set(r.day, tripPlaceOf.get(r.day) ?? r.title.trim());
        add(r.day, r.title.trim(), r.detail.trim(), rep.filter((x) => x.name !== emp && sameAtt(x, r)).map((x) => x.name));
      } else if (r.section === "휴일근무") {
        for (const d of splitReportTypes(r.types).filter((x) => x.startsWith(month))) {
          const mates = rep.filter((x) => x.section === "휴일근무" && x.name !== emp && x.title === r.title && splitReportTypes(x.types).includes(d));
          const [place, work] = splitPlaceWork(r.title); // 근무지·업무내용을 나눠 넣는다 (2026-12)
          add(d, place, work, mates.map((x) => x.name));
        }
      }
    }

    // 날짜별 한 줄로 정리 (달력의 모든 날짜)
    const er = ruleFor(rule, emp);
    const rows: EditRow[] = Array.from({ length: n }, (_, i) => {
      const d = makeDate(y, m, i + 1)!;
      const r = sheet.filter((x) => x[C("발생일자")] === d);
      const ins = r.find((x) => x[C("모드")] === "출근"), outs = r.find((x) => x[C("모드")] === "퇴근");
      const o = ov.get(d);
      return {
        // 출퇴근 시각이 하나도 없는 날은 하이웍스·보고서에 휴일근무로 올라 있어도 휴일근무로 보이지 않는다
        day: d, wd: weekdayKr(d),
        status: status.get(d) === "휴일근무" && !ins?.[C("발생시각")] && !outs?.[C("발생시각")] ? "휴일"
          : status.get(d) ?? (isHoliday(d, rule, holidays, emp) ? "휴일" : ""),
        // 근무형태는 자동(휴일·연장, 직접 고친 값이 있으면 그 값). 근무지·인원·업무내용만 직접 입력한 값
        clock_in: ins?.[C("발생시각")] ?? "", in_type: ins?.[C("근무형태")] ?? "",
        clock_out: outs?.[C("발생시각")] ?? "", out_type: outs?.[C("근무형태")] ?? "",
        inAuto: ins?.[C("근무형태")] ?? "", outAuto: outs?.[C("근무형태")] ?? "",
        // 근무지·인원·업무내용: 직접 기입한 값 > 일일 근태 보고서에 적은 값 (하이웍스 등 그 밖의 자동 값은 넣지 않음)
        // 출장 간 날 근무지를 비워 두었으면 일일 근태현황의 근무지를 넣는다 (2026-12)
        place: noLeave(d, o?.place || (tripPlaceOf.get(d) ?? (o?.place == null ? fromReport.get(d)?.place : "") ?? "")), note: noLeave(d, o?.note ?? fromReport.get(d)?.mates.join(" ") ?? ""),
        // 업무내용: 직접 적은 값 > 보고서 (휴가는 종류만 보이고 사유·시간은 넣지 않는다, 2026-11-30)
        work: o?.work ?? fromReport.get(d)?.work ?? "", work_ot: o?.workOt ?? "",
        fromRep: [
          ...(!o?.place && (tripPlaceOf.get(d) || (o?.place == null && fromReport.get(d)?.place)) ? ["place"] : []),
          ...(o?.note == null && fromReport.get(d)?.mates.length ? ["note"] : []),
          ...(o?.work == null && fromReport.get(d)?.work ? ["work"] : []),
        ],
        placeHint: r[0]?.[C("근무지")] ?? "", noteHint: r[0]?.[C("비고")] ?? "",
        workHint: dayOf.get(d)?.leaveContent?.split("\n")[0] ?? "",
        holiday: isHoliday(d, rule, holidays, emp), pubHoliday: !!holidays[d],
        kinds: kindsOf(dayOf.get(d), outs?.[C("근무형태")] ?? "", isHoliday(d, rule, holidays, emp), ins?.[C("근무형태")] ?? "", isSatOt(d, holidays)),
        edited: o ? `${o.editedBy} ${shortKst(o.editedAt)}` : "",
        pay: { reg: 0, night: 0, items: [] },
        std: [hhmm(er.start), hhmm(er.end)] as [string, string], tripPlace: tripPlaceOf.get(d) ?? "",
        repText: (() => { const x = fromReport.get(d); return x ? [x.place, x.work, x.mates.length ? `함께 ${x.mates.join(", ")}` : ""].filter(Boolean).join(" · ") : ""; })(),
      };
    }).map((r) => {
      const o = ov.get(r.day);
      const sat = isSatOt(r.day, holidays);
      const base0 = proofOf(emp, r.day, r.kinds, atts, noProofFor(rule, emp), me?.dept ?? "", sat);
      // 신청서 없이 인정되는 사람의 휴일·연장근무도 스위치로 끌 수 있다. 근무형태를 직접 지운 날은 꺼진 것으로 본다 (2026-11-30)
      const auto = r.day >= PROOF_FROM ? ["휴일근무", "연장근무"].filter((k) => r.kinds.includes(k) && !base0.need.includes(k)) : [];
      const erased = (k: string) => (k === "연장근무" ? o?.outType === "" : o?.inType === "" && o?.outType === "");
      const off = auto.filter((k) => !base0.files.some((f) => f.type === k) && (keyOn(proofOff, emp, r.day, k, sat) || erased(k)));
      // 검토하고 인정하지 않기로 한 근무(no)는 대기에서 뺀다 (2026-12)
      const no = base0.missing.filter((k) => keyOn(proofNo, emp, r.day, k, sat));
      const proof = { ...base0, missing: base0.missing.filter((k) => !no.includes(k)), no, auto, off };
      const hide = [...proof.missing, ...no, ...off];
      // 확인할 근무와 시간 (근무형태를 감추기 전 값으로 계산)
      const dr = dayOf.get(r.day);
      const items: PayItem[] = WORK_KINDS.map(([k]) => k).filter((k) => r.kinds.includes(k)).map((kind) => {
        const how = proof.need.includes(kind) ? "proof" as const : auto.includes(kind) ? "free" as const : "fixed" as const;
        const state = how === "proof" ? (no.includes(kind) ? "N" : proof.missing.includes(kind) ? "W" : "Y") : off.includes(kind) ? "N" : "Y";
        const real = base0.files.some((f) => f.type === kind && f.fileName !== PROOF_CHECK_NAME);
        const why = state === "Y" && real ? "첨부한 신청서로 인정된 근무" : how === "free" && erased(kind) ? "근무형태를 지운 날 — 고치기에서 다시 적으면 인정" : how === "fixed" ? "신청서 확인 대상이 아닌 근무" : "";
        // 토요일 연장: 08:30~17:30(점심 뺌) + 18시 뒤를 시간대별로 (잔업·수당 계산과 같음)
        const satH = () => { const sp = satSpan(r.in_type || r.inAuto, r.out_type || r.outAuto, r.clock_in, r.clock_out, er); if (!sp) return { hours: 0, calc: "시각을 알 수 없음" }; const h = classify([sp], "토요일", er); const f = (m: number) => `${String(Math.floor((m % 1440) / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; return { hours: Math.round((h.sBase + h.sOt + h.sNight) * 10000) / 10000, calc: `${f(sp[0])}~${f(sp[1])} (토요일, 점심·17:30~18:00 뺌)` }; };
        return { kind, state, how, why, ...(sat && kind === "연장근무" ? satH() : hoursFor(kind, r.in_type || r.inAuto, r.out_type || r.outAuto, dr, er)) };
      });
      const pay = payOf(items, dr, er);
      const mateOut: Record<string, string> = {};
      for (const x of r.note.split(/[\s,·/]+/).filter(Boolean)) { const t = outOf.get(`${x}|${r.day}`); if (t) mateOut[x] = t; }
      const files = atts.filter((a) => a.name === emp && a.dayFrom <= r.day && a.dayTo >= r.day).map((a) => ({ id: a.id, fileName: a.fileName, type: a.type }));
      if (!hide.length) return { ...r, proof, files, pay, mateOut, daily: emp in dailyAll };
      // (2026-11-19 사용자 결정) 신청서가 없어 인정되지 않은 휴일·연장근무·조출은 보이지 않게: 근태 구분·줄 색·자동 근무형태에서 뺀다.
      // 직접 적은 근무형태는 그대로 두고, 인정 칸의 스위치로 언제든 인정할 수 있다.
      const pre = hide.map((k) => (k === "휴일근무" ? "휴일" : k === "연장근무" ? "연장" : "조출"));
      const strip = (v: string, typed: string | null | undefined) => (typed == null && pre.some((p) => v.startsWith(p)) ? "" : v);
      const kinds = r.kinds.filter((k) => !hide.includes(k));
      return {
        ...r, proof, files, kinds, pay, mateOut, daily: emp in dailyAll,
        status: hide.includes(r.status) ? (r.holiday ? "휴일" : "정상") : r.status,
        in_type: strip(r.in_type, o?.inType), out_type: strip(r.out_type, o?.outType),
        inAuto: strip(r.inAuto, o?.inType), outAuto: strip(r.outAuto, o?.outType),
      };
    });

    /** 장부(인쇄·엑셀): 화면과 같은 값(직접 적은 값 > 일일 근태 보고서), 한 달 전체, 인정한 근무만 (2026-12-01 보고서 값도 인쇄) */
    const ledger = (): LedgerRow[] => rows.map((r) => {
      const sp = split(r.note);
      const work = [r.work || sp.rest, r.work_ot && r.work_ot !== r.work ? `연장: ${r.work_ot}` : ""].filter(Boolean).join(" / ");
      return onlyApproved(toLedger({ ...r, work }, sp.names.split(" ").filter(Boolean), todayKst()));
    });
    return { mine, me, rows, ledger, close: closes[closeKey(emp, month)] ?? {} };
  };
  return { rule, base, holidays, records, days, build };
}
