/** 근태관리 > 대시보드 (2026-12-01 한눈판): 위 = 기준(금일·명일·주간·월별·연도별)별 집계 카드(누르면 명단),
 *  가운데 = 일일 현황(자리 배치·출근 시각) | 근태 캘린더, 아래 = 직원별 근태(격자 | 월 집계 표) | 부서별·주 52시간·월별 추이·살펴볼 사람 */
import Link from "next/link";
import { Suspense } from "react";
import { ParamDate, ParamSelect } from "@/components/ParamControls";
import { Badge, Bar, Fab, Modal, ParamCheck, Segment, SnackHost, Steps, Tip, UxHead } from "@/components/ux/Kit";
import { NoData } from "@/components/ui";
import { isHoliday, splitTypes, type DayRow } from "@/lib/인사노무/analytics";
import { holidayHours, overtimeHours, weekHours } from "@/lib/인사노무/dashboard";
import { getHolidays, getRule, loadBase, rosterDays, type SearchParams } from "@/lib/인사노무/data";
import { activeNames } from "@/lib/인사노무/employees";
import { missingProofs } from "@/lib/인사노무/proofScan";
import * as store from "@/lib/store";
import { addDays, dayLabel, daysInMonth, isDateStr, makeDate, todayKst, tsHM, weekday } from "@/lib/time";
import { calItems } from "@/lib/인사노무/calItems";
import { dayBoard, toneOf, toneText } from "@/lib/인사노무/dayBoard";
import { VACATION_TYPES } from "@/lib/인사노무/vacation";
import { monthTotals, r1 } from "@/lib/인사노무/monthTotals";
import CopySummary from "./CopySummary";
import MiniCal from "./MiniCal";
import MonthTotals from "./MonthTotals";
import Toggle from "./Toggle";
import { Arrivals, DeptBars, Heat, type HeatRow, Legend, MiniBars, Seats, type St, Trend, Week52 } from "./widgets";
import { ATT_MENU } from "@/lib/인사노무/attMenu";

export const metadata = { title: "근태 대시보드 · 근태관리통합시스템" };

const PERIODS: [string, string][] = [["day", "금일"], ["next", "명일"], ["week", "주간"], ["month", "월별"], ["year", "연도별"]];
const EXEC = /대표|부사장|전무|상무|이사/;
const KINDS = [
  { k: "in", label: "출퇴근", color: "#0c3994", tip: "캡스 출근 기록이 있는 사람 (퇴근 미체크 포함). 주간·월별·연도별은 사람×날 수" },
  { k: "late", label: "지각", color: "#d8322f", tip: "출근 기준 시각을 넘어 출근 (출장·반차 출근 형태 제외)" },
  { k: "early", label: "조퇴", color: "#2f62c4", tip: "퇴근 기준 시각 전에 캡스로 퇴근 (반차·외출 신청은 제외)" },
  { k: "out", label: "외출", color: "#2f62c4", tip: "외출 신청 (하이웍스·보고서·휴가 등록)" },
  { k: "absent", label: "결근", color: "#d8322f", tip: "근무일인데 캡스 기록·휴가·출장이 모두 없는 날" },
  { k: "ot", label: "연장및휴일근무", color: "#0c3994", tip: "평일 연장근로 + 주말·공휴일 근무 (캡스 시각 기준)" },
] as const;
type Kind = (typeof KINDS)[number]["k"];
type Who = [name: string, dept: string, detail: string];

export default async function AttendanceDash({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const [rule, holidays, base] = await Promise.all([getRule(), getHolidays(), loadBase()]);
  const head = <UxHead crumb="인사노무 › 근태관리" title="근태 대시보드" menu={ATT_MENU} />;
  if (!base.months.length) return <div className="ux-page">{head}<NoData /></div>;

  const today = todayKst();
  const p = PERIODS.some(([v]) => v === sp.p) ? String(sp.p) : "day";
  const at = isDateStr(sp.day) && String(sp.day) <= addDays(today, 60) ? String(sp.day) : today;
  const dept = String(sp.dept ?? "");
  const withApp = sp.app !== "0", noExec = sp.exec === "1";
  const from = p === "day" ? at : p === "next" ? addDays(at, 1) : p === "week" ? addDays(at, -weekday(at)) : p === "month" ? `${at.slice(0, 7)}-01` : `${at.slice(0, 4)}-01-01`;
  const to = p === "next" ? addDays(at, 1) : at;
  const label = p === "day" ? dayLabel(at, true) : p === "next" ? `${dayLabel(to, true)} 예정` : `${dayLabel(from)} ~ ${dayLabel(to)}`;

  const empOf = new Map(base.employees.map((e) => [e.name, e]));
  const keep = (name: string, d: string) => {
    const e = empOf.get(name);
    const dp = d || e?.dept || "";
    if (dept && dp !== dept) return false;
    if (!withApp && /일학습/.test(dp)) return false;
    if (noExec && EXEC.test(e?.rank ?? "")) return false;
    return true;
  };
  const staffAt = activeNames(base.employees, to, to).filter((n) => keep(n, empOf.get(n)?.dept ?? ""));
  const depts = [...new Set(base.employees.filter((e) => activeNames([e], today, today).length).map((e) => e.dept).filter(Boolean))];

  // 실제 기록 (명일은 기록이 없으니 신청·일정으로)
  const { records, days: all } = p === "next" ? { records: [], days: [] as DayRow[] } : await rosterDays(from, to);
  const days = all.filter((d) => d.day >= from && d.day <= to && keep(d.emp, d.dept));
  const tagged = (s: string) => s === "캡스" || s === "수기입력";
  const hm = (t: number | null) => (t === null ? "" : tsHM(t));
  const lists: Record<Kind, Who[]> = { in: [], late: [], early: [], out: [], absent: [], ot: [] };
  const multi = p !== "day";
  const dl = (d: DayRow) => (multi ? `${+d.day.slice(5, 7)}/${+d.day.slice(8)} ` : "");
  for (const d of days) {
    if (d.in !== null) lists.in.push([d.emp, d.dept, `${dl(d)}${hm(d.in)}${d.out !== null ? ` ~ ${hm(d.out)}` : " · 퇴근 미체크"}`]);
    if (d.late) lists.late.push([d.emp, d.dept, `${dl(d)}${hm(d.in)} 출근`]);
    if (d.early && tagged(d.outSrc)) lists.early.push([d.emp, d.dept, `${dl(d)}${hm(d.out)} 퇴근`]);
    if (splitTypes(d.leave).includes("외출")) lists.out.push([d.emp, d.dept, `${dl(d)}${d.leaveOut || d.leaveIn || "외출"}`]);
    if (!d.holiday && d.status === "기록 없음" && d.day <= today) lists.absent.push([d.emp, d.dept, `${dl(d)}기록 없음`]);
    const ot = overtimeHours(d, rule) + holidayHours(d, rule);
    if (ot > 0) lists.ot.push([d.emp, d.dept, `${dl(d)}${weekday(d.day) === 6 || d.day in holidays ? "휴일" : "연장"} ${Math.round(ot * 10) / 10}시간`]);
  }
  if (p === "next") {
    const lv = base.leaves.filter((l) => l.day === to && keep(l.name, empOf.get(l.name)?.dept ?? ""));
    for (const l of lv) {
      const dp = empOf.get(l.name)?.dept ?? "";
      if (l.type === "외출") lists.out.push([l.name, dp, "외출 신청"]);
      if (l.type === "휴일근무" || l.type === "연장근무") lists.ot.push([l.name, dp, `${weekday(to) === 6 || to in holidays ? "휴일근무" : "연장근무"} 신청`]); // 날짜로 가른다 (월~토 연장, 일·공휴일 휴일)
    }
  }
  const nextOff = p === "next" ? new Set(base.leaves.filter((l) => l.day === to && !["외출", "휴일근무", "연장근무"].includes(l.type)).map((l) => l.name)) : new Set<string>();
  const nextHoliday = p === "next" && isHoliday(to, rule, holidays);
  const persons = (xs: Who[]) => new Set(xs.map((x) => x[0])).size;
  const inCount = p === "day" ? persons(lists.in) : p === "next" ? (nextHoliday ? 0 : staffAt.filter((n) => !nextOff.has(n)).length) : lists.in.length;
  const value = (k: Kind) => (k === "in" ? inCount : lists[k].length);

  // 살펴볼 사람: 52시간·신청서 빠짐·지각 잦음·퇴근 미체크
  const watch: [string, string, string, string][] = [];
  const weekDays = (await rosterDays(addDays(at, -weekday(at)), at)).days.filter((d) => keep(d.emp, d.dept));
  const week = weekHours(weekDays, at, rule);
  if (p !== "next") {
    week.filter((w) => w.hours >= 48).forEach((w) => watch.push(["52시간", w.emp, `이번 주 ${Math.round(w.hours)}시간${w.hours > 52 ? " · 초과" : " · 경고"}`, "#d8322f"]));
    const miss = (await missingProofs()).filter((m) => m.day >= from && m.day <= to && keep(m.emp, empOf.get(m.emp)?.dept ?? ""));
    miss.slice(0, 6).forEach((m) => watch.push(["신청서", m.emp, `${dayLabel(m.day)} ${m.kinds.join("·")} 신청서 없음`, "#b45309"]));
    const lateN = new Map<string, number>(); lists.late.forEach(([n]) => lateN.set(n, (lateN.get(n) ?? 0) + 1));
    [...lateN].filter(([, n]) => n >= 3).forEach(([n, c]) => watch.push(["지각", n, `${c}회`, "#c2410c"]));
    days.filter((d) => d.status === "퇴근 기록 없음" && d.day < today).slice(0, 5).forEach((d) => watch.push(["퇴근", d.emp, `${dayLabel(d.day)} 퇴근 미체크`, "#4b5563"]));
  }

  const month = at.slice(0, 7);
  const [totals, board, cal] = await Promise.all([monthTotals(month, keep), dayBoard(at), calItems(month)]);
  const seen = board.shown.filter((b) => keep(b.emp, b.dept));
  const seatDepts = board.depts.map((d) => ({ dept: d, people: board.ofDept(d).filter((b) => keep(b.emp, b.dept)).map((b) => {
    const st = toneOf(b) as St;
    return { b, st, text: b.in !== null && st !== "trip" ? hm(b.in) : toneText(b) };
  }) })).filter((r) => r.people.length);
  const minOf = (t: number) => { const [h, m] = tsHM(t).split(":").map(Number); return h * 60 + m; };
  const arrivals = seen.filter((b) => b.in !== null).map((b) => ({ name: b.emp, min: minOf(b.in!), late: b.late }));
  const deptDay = seatDepts.map((r) => {
    const c: Partial<Record<St, number>> = {};
    for (const x of r.people) c[x.st] = (c[x.st] ?? 0) + 1;
    return { dept: r.dept, n: c, total: r.people.length, pct: (r.people.filter((x) => x.b.in !== null || x.st === "trip").length / r.people.length) * 100 };
  });
  const perDept = (fn: (r: (typeof totals)[number]) => number, avg: boolean): [string, number][] => depts.filter((d) => !dept || d === dept).map((d) => {
    const g = totals.filter((r) => r.dept === d);
    return [d, g.length ? r1(g.reduce((t, r) => t + fn(r), 0) / (avg ? g.length : 1)) : 0];
  });
  // 직원 × 날짜 격자, 여섯 달 추이 (한 번에 읽는다)
  const six = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) - 6 + i, 1)).toISOString().slice(0, 7));
  const nDays = daysInMonth(month);
  const half = (await rosterDays(`${six[0]}-01`, `${month}-${String(nDays).padStart(2, "0")}`)).days.filter((d) => keep(d.emp, d.dept));
  const trend = six.map((m) => {
    const g = half.filter((d) => d.day.startsWith(m));
    return { label: `${+m.slice(5)}월`, ot: Math.round(g.reduce((t, d) => t + overtimeHours(d, rule), 0)), hol: Math.round(g.reduce((t, d) => t + holidayHours(d, rule), 0)) };
  });
  const dayOf = new Map(half.filter((d) => d.day.startsWith(month)).map((d) => [`${d.emp}|${d.day}`, d]));
  const leaveOf = new Map<string, string[]>();
  for (const l of base.leaves) if (l.day.startsWith(month)) leaveOf.set(`${l.name}|${l.day}`, [...(leaveOf.get(`${l.name}|${l.day}`) ?? []), l.type]);
  const monthDays = Array.from({ length: nDays }, (_, i) => makeDate(+month.slice(0, 4), +month.slice(5), i + 1)!);
  const heat: HeatRow[] = activeNames(base.employees, monthDays[0], monthDays[nDays - 1]).filter((x) => keep(x, empOf.get(x)?.dept ?? "")).map((emp) => {
    let hours = 0;
    const cells = monthDays.map((day) => {
      const d = dayOf.get(`${emp}|${day}`), types = leaveOf.get(`${emp}|${day}`) ?? (d ? splitTypes(d.leave) : []);
      const ot = d ? overtimeHours(d, rule) : 0, hol = d ? holidayHours(d, rule) : 0;
      hours += ot + hol;
      const rest = d ? d.holiday : isHoliday(day, rule, holidays), came = !!d && d.in !== null;
      const st: St = types.some((t) => ["출장", "교육", "외근"].includes(t)) ? "trip" : rest ? (hol > 0 || (came && types.includes("휴일근무")) ? "hw" : "off") : d?.late ? "late"
        : types.some((t) => VACATION_TYPES.includes(t)) ? "leave" : came ? "in" : d && d.status === "기록 없음" && day <= today ? "none" : "";
      const tip = [`${emp} ${dayLabel(day)}`, came ? `${hm(d!.in)}${d!.out !== null ? `–${hm(d!.out)}` : ""}` : "", st === "late" ? "지각" : "", types.join(", "), ot > 0 ? `연장 ${r1(ot)}시간` : "", hol > 0 ? `휴일 ${r1(hol)}시간` : "", st === "none" ? "기록 없음" : ""].filter(Boolean).join(" · ");
      return { st, ot: ot > 0, tip: st === "off" || (!st && !types.length) ? "" : tip };
    });
    return { emp, dept: empOf.get(emp)?.dept ?? "", cells, hours: r1(hours) };
  });
  heat.sort((a, b) => depts.indexOf(a.dept) - depts.indexOf(b.dept));
  const calKeep = [...cal.list, ...cal.off].map((x) => ({ ...x, people: x.people.filter((p) => keep(p.name, p.dept)) })).filter((x) => x.people.length);

  // 오늘 마감 단계: 캡스 기록 → 근태 확인(퇴근 미체크 없음) → 보고서 작성 → 발송
  const info = await store.reportInfo(today).catch(() => null);
  const stepAt = !records.some((r) => r.day === today) && p === "day" && at === today ? 0 : !info ? 2 : !info.sent_at ? 3 : 4;

  const summary = `[${label}] ${KINDS.map((k) => `${k.label} ${value(k.k)}`).join(" · ")}`;
  const unit = (k: Kind) => (k === "in" ? (p === "day" || p === "next" ? `/ ${staffAt.length}명` : "명·일") : k === "ot" ? "건" : p === "day" || p === "next" ? "명" : "회");

  return (
    <SnackHost>
      <div className="ux-page att-fit">
        <div className="noprint">{head}</div>
        <div className="ux-bar-row noprint">
          <Suspense><Segment name="p" value={p} label="기준" options={PERIODS.map(([v, l]) => [v, l])} /></Suspense>
          <Suspense><ParamDate name="day" label="기준일" value={at} /></Suspense>
          <Suspense><ParamSelect name="dept" label="부서" value={dept} options={[["", "전 부서"], ...depts.map((d): [string, string] => [d, d])]} /></Suspense>
          <Suspense><ParamCheck name="app" on={withApp} label="일학습병행 포함" /></Suspense>
          <Suspense><ParamCheck name="exec" on={noExec} label="임원 제외" /></Suspense>
          <span style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
            <span className="ux-sub">기준: <b>{label}</b></span><CopySummary text={summary} />
          </span>
        </div>

        {p === "day" && at === today && (
          <section className="ux-panel ux-rise noprint" aria-label="오늘 마감 단계" style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <b style={{ fontSize: 13 }}>오늘 마감</b>
            <Steps steps={["캡스 기록 올리기", "근태 확인", "보고서 작성", "발송"]} at={stepAt === 0 ? 0 : stepAt === 2 ? 2 : stepAt === 3 ? 3 : 4} />
            {stepAt < 4 && <Link href={stepAt === 0 ? "/daily" : "/daily?tab=report"} style={{ marginLeft: "auto", fontSize: 13 }}>{stepAt === 0 ? "캡스 파일 올리기 ›" : stepAt === 2 ? "보고서 쓰기 ›" : "보고서 보내기 ›"}</Link>}
          </section>
        )}

        <div className="ux-cards noprint">
          {KINDS.map((k, i) => {
            const v = value(k.k);
            const xs = lists[k.k];
            const card = (
              <span className="ux-card" style={{ animation: "ux-rise .45s ease both", animationDelay: `${0.05 + i * 0.06}s` }}>
                <span className="ux-card-l" style={{ color: k.color }}><span className="dot" style={{ background: k.color }} />{k.label}<Tip text={k.tip} label={`${k.label} 기준`} />
                  {k.k === "ot" && watch.some((w) => w[0] === "신청서") && <Badge bounce>신청서 {watch.filter((w) => w[0] === "신청서").length}</Badge>}
                  {k.k === "absent" && v > 0 && <Badge bounce>확인</Badge>}</span>
                <span className={`ux-num${v ? "" : " zero"}`}>{v.toLocaleString()}<small>{unit(k.k)}</small></span>
                <Bar pct={k.k === "in" ? (staffAt.length ? (inCount / Math.max(1, p === "day" || p === "next" ? staffAt.length : days.filter((d) => !d.holiday).length)) * 100 : 0) : Math.min(100, (v / Math.max(1, staffAt.length)) * 100)} color={k.color} label={`${k.label} 비율`} />
                <span className="ux-sub">{k.k === "in" ? (p === "next" ? `휴가·출장 예정 ${nextOff.size}명 제외` : `${persons(lists.in)}명 출근`) : xs.length ? `${persons(xs)}명` : "없음"}</span>
              </span>
            );
            return (
              <Modal key={k.k} className="ux-plain" title={`${k.label} · ${label}`} trigger={card} wide={xs.length > 12}>
                {xs.length ? (
                  <table className="ux-list"><thead><tr><th>이름</th><th>부서</th><th>내용</th></tr></thead>
                    <tbody>{xs.slice(0, 300).map(([n, d, t], j) => <tr key={j}><td><Link href={`/person?emp=${encodeURIComponent(n)}&month=${(t.match(/^(\d+)\//) ? `${at.slice(0, 4)}-${t.split("/")[0].padStart(2, "0")}` : at.slice(0, 7))}`}><b>{n}</b></Link></td><td>{d}</td><td>{t}</td></tr>)}</tbody></table>
                ) : <p className="ux-sub">{k.k === "in" && p === "next" ? `명일 근무 예정 ${inCount}명 (휴가·출장 예정자 제외)` : "해당하는 사람이 없습니다."}</p>}
                {xs.length > 300 && <p className="ux-sub">앞 300건만 보입니다.</p>}
              </Modal>
            );
          })}
        </div>

        <div className="ad-g a noprint">
          <section className="ux-panel ad-p"><h2>일일 현황<small>{dayLabel(at, true)}{board.holiday ? ` · ${board.holidayName}` : ""}</small><Link href={`/daily?day=${at}`}>일일 현황 ›</Link></h2>
            <Legend ks={["in", "late", "trip", "leave", "none"]} />
            {seatDepts.length ? <Seats rows={seatDepts} month={month} /> : <p className="ux-sub">{board.holiday ? "쉬는 날이라 출근한 사람이 없습니다." : "이 날짜의 기록이 없습니다."}</p>}
            <Arrivals xs={arrivals} base={Math.round(rule.start)} />
          </section>
          <section className="ux-panel ad-p"><h2>근태 캘린더<small>{+month.slice(5)}월 · 출장·교육, 휴일·연장, 휴가</small><Link href={`/calendar?month=${month}`}>캘린더 ›</Link></h2>
            <MiniCal key={at} month={month} start={at} items={calKeep} hols={cal.hols} />
          </section>
        </div>
        <div className="ad-g b">
          <section className="ux-panel ad-p"><h2 className="noprint">직원별 근태<small>{+month.slice(0, 4)}년 {+month.slice(5)}월</small><Link href={`/person?month=${month}`}>직원별 근태 ›</Link></h2>
            <Toggle labels={["그림", "월 집계 표"]} legend={<Legend ks={["in", "late", "trip", "leave", "hw", "none", "off"]} ot />}>
              {[<Heat key="h" rows={heat} month={month} days={monthDays.map((d, i) => ({ n: i + 1, cls: weekday(d) === 5 ? "a" : isHoliday(d, rule, holidays) ? "s" : "" }))} />,
                <MonthTotals key="t" month={month} rows={totals} overtimeMin={rule.overtimeMin} />]}
            </Toggle>
          </section>
          <div className="ad-side noprint">
            <section className="ux-panel ad-p"><h2>부서별 근태<small>{dayLabel(at)} 출근율 (출장·교육 포함)</small></h2>
              <DeptBars rows={deptDay} />
              <div className="ad-two"><MiniBars title="이달 1인 평균 연장·휴일(시간)" rows={perDept((r) => r.overtime + r.holiday, true)} /><MiniBars title="이달 지각(회)" rows={perDept((r) => r.late, false)} /></div>
            </section>
            <section className="ux-panel ad-p"><h2>주 52시간<small>이번 주 많은 순</small></h2>{week.length ? <Week52 rows={week.slice(0, 6)} limit={52} warn={48} /> : <p className="ux-sub">이번 주 기록이 없습니다.</p>}</section>
            <section className="ux-panel ad-p"><h2>월별 추이<small>전 직원 연장·휴일 시간</small></h2><Trend rows={trend} /></section>
            <section className="ux-panel ad-p"><h2>살펴볼 사람 {watch.length > 0 && <Badge>{watch.length}</Badge>}</h2>
              {watch.length ? <table className="ux-list"><tbody>{watch.slice(0, 12).map(([tag, nm, t, c], j) => <tr key={j}><td style={{ width: 74 }}><span className="ux-tag" style={{ color: c, background: `${c}18` }}>{tag}</span></td><td style={{ whiteSpace: "nowrap" }}><b>{nm}</b></td><td className="ux-sub">{t}</td></tr>)}</tbody></table> : <p className="ux-sub">살펴볼 사람이 없습니다.</p>}
            </section>
          </div>
        </div>

        <Fab href="/daily?tab=report" label="보고서 쓰기" icon="pen" />
      </div>
    </SnackHost>
  );
}
