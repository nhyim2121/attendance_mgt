/** 휴가 공간의 각 화면: 연차 현황, 신청서 증빙, 현황 보고서, 휴가 등록, 휴가 캘린더, 연차 조정, 연차 기준.
 * 주소는 /leave/<화면> (예: /leave/status). 휴가 홈은 /leave (Home.tsx). */
import PageHead from "@/components/대시/PageHead";
import Link from "next/link";
import { Suspense } from "react";
import { hrefWith } from "@/components/Filters";
import { ParamDate, ParamSelect } from "@/components/ParamControls";
import PrintButton from "@/components/PrintButton";
import { Metric } from "@/components/ui";
import { isHoliday } from "@/lib/인사노무/analytics";
import { attachmentsFor, groupTrips } from "@/lib/인사노무/evidence";
import { bookAdjusts, getHolidays, getLeavePolicy, getRule, loadBase, type SearchParams } from "@/lib/인사노무/data";
import * as store from "@/lib/store";
import { addDays, dayLabel, daysInMonth, isDateStr, makeDate, shortKst, todayKst, weekday } from "@/lib/time";
import {
  fyLabel, fyOf, fyRange, leaveBalances, RANGE_TYPES, VACATION_TYPES, vacationDays,
} from "@/lib/인사노무/vacation";
import MonthCalendar from "@/components/인사노무/MonthCalendar";
import { leaveBook } from "@/lib/인사노무/leaveBook";
import { hwRemain, hwRemainDiffers } from "@/lib/인사노무/leaveStatus";
import { ApprovalForm, LeaveStatusForm } from "../upload/forms";
import { AdjustForm, DeleteButton, PolicyForm, VacationForm } from "./forms";
import StatusBoard, { type BoardRow } from "./StatusBoard";
import { leaveKey } from "@/lib/인사노무/leave";
import { DocHead, EvidenceTab, PersonReport, PromoteReport, SummaryReport } from "./Report";

export const TABS = {
  status: "연차 현황", evidence: "신청서 증빙", report: "현황 보고서", register: "휴가 등록·설정", calendar: "휴가 캘린더",
  adjust: "연차 조정", policy: "연차 기준",
};
const VAC = new Set(VACATION_TYPES);
// 휴가 캘린더에 보이는 유형 (출장·교육·외근은 근태 캘린더에서)
const CAL_TYPES = ["연차", "월차", "반차", "반반차", "외출", "공가", "경조휴가"];
const n2 = (x: number) => String(Math.round(x * 100) / 100);
/** 입사일 순 (입사일 없는 사람은 뒤로) */
const byJoin = <T extends { joinDate: string | null; name: string }>(xs: T[]) =>
  [...xs].sort((a, b) => (a.joinDate ?? "9999") < (b.joinDate ?? "9999") ? -1 : (a.joinDate ?? "9999") > (b.joinDate ?? "9999") ? 1 : a.name < b.name ? -1 : 1);

export type LeaveTab = keyof typeof TABS;

export default async function LeaveView({ sp, tab: page }: { sp: SearchParams; tab: LeaveTab }) {
  // 메뉴 하나에 화면 여러 개: 연차 현황(현황표·요약 보고서·직원별 내역서), 휴가 등록·설정(휴가 등록·연차 조정·연차 기준)
  const tab: LeaveTab = page === "status" && (sp.view === "summary" || sp.view === "person" || sp.view === "promote") ? "report"
    : page === "register" && sp.sec === "adjust" ? "adjust" : page === "register" && sp.sec === "policy" ? "policy" : page;
  const [base, policy, adjusts, rule, holidays] = await Promise.all([
    loadBase(), getLeavePolicy(), store.loadAdjusts(), getRule(), getHolidays(),
  ]);
  const today = todayKst();
  const curFy = fyOf(today, policy);
  const fys = [...new Set([curFy + 1, curFy, curFy - 1, curFy - 2, ...adjusts.map((a) => a.fy)])].sort((a, b) => b - a);
  const fy = fys.includes(Number(sp.fy)) ? Number(sp.fy) : curFy;
  const [fs, fe] = fyRange(fy, policy);
  // 기준일: 주소의 asof(회계연도 안) 또는 오늘. 월말 기준 보고서를 뽑을 때 바꾼다.
  const want = isDateStr(sp.asof) ? String(sp.asof) : today;
  const asOf = want < fs ? fs : want > fe ? fe : want;
  const isWorkday = (d: string) => !isHoliday(d, rule, holidays);

  const emps = base.employees;
  // 연차 대상: 기준일 재직자 중 '연차 기준'에서 뺀 사람(임원 등) 제외
  const excl = new Set(policy.exclude ?? []);
  const empOf = new Map(emps.map((e) => [e.name, e]));
  const onAt = (name: string, d: string) => {
    const e = empOf.get(name);
    return !excl.has(name) && (!e?.leaveDate || e.leaveDate >= d) && (!e?.joinDate || e.joinDate <= d);
  };
  // 하이웍스 휴가현황(종류별)을 올렸으면 그 숫자를 쓴다 (내려받은 날 이후 기준일일 때만)
  // 기준일이 그보다 앞이면 하이웍스 숫자에서 기준일 뒤 사용분을 되돌려 뺀다 (lib/leaveBook)
  const hwRows = await store.loadLeaveStatus(fy);
  const adjAll = await bookAdjusts(fy); // 자동 이월 포함
  const book = leaveBook(emps, base.leaves, adjAll, fy, policy, hwRows);
  const { bal: raw, useHw, past, hwAt } = book(asOf, (b) => onAt(b.name, asOf));
  // '예정'을 따로 나누지 않는다: 하이웍스처럼 등록된 앞날 휴가도 사용에 넣는다 (2026-12-02, 사이트에서 셀 때도). 총 부여 − 사용 = 잔여.
  const r4 = (x: number) => Math.round(x * 10000) / 10000;
  const bal = raw.map((b) => ({ ...b, used: r4(b.used + b.planned), planned: 0, remain: r4(b.total - b.used - b.planned) }));
  const active = emps.filter((e) => (!e.leaveDate || e.leaveDate >= today) && (!e.joinDate || e.joinDate <= addDays(today, 60)));
  const deptOf = new Map(emps.map((e) => [e.name, e.dept]));

  const head = (
    <div className="noprint">
      <PageHead href={`/leave/${page}`} title={TABS[page]} />
      {/* 연차 현황은 현황표만 (2026-12-03): 요약 보고서·직원별 내역서·사용 촉진 탭은 뺌 (주소로는 열림) */}
      {page === "register" && (
        <div className="tabs">
          <Link href={hrefWith(sp, "/leave/register", { sec: null })} className={tab === "register" ? "on" : ""} scroll={false}>휴가 등록</Link>
          <Link href={hrefWith(sp, "/leave/register", { sec: "adjust" })} className={tab === "adjust" ? "on" : ""} scroll={false}>연차 조정 (이월·포상)</Link>
          <Link href={hrefWith(sp, "/leave/register", { sec: "policy" })} className={tab === "policy" ? "on" : ""} scroll={false}>연차 기준</Link>
        </div>
      )}
      <div className="filters">
        <Suspense><ParamSelect name="fy" label="회계연도" value={String(fy)} options={fys.map((y) => [String(y), fyLabel(y, policy)])} /></Suspense>
        <Suspense><ParamDate name="asof" label="기준일" value={asOf} /></Suspense>
        <span className="caption" style={{ margin: 0, paddingBottom: 8 }}>{fs} ~ {fe} · 기준일 재직자{excl.size ? ` (대상 제외 ${excl.size}명)` : ""}</span>
        {tab === "status" && <><span className="spacer" /><PrintButton label="인쇄" /></>}
      </div>
    </div>
  );
  // 휴가 신청서 (첨부 유형이 휴가인 것만. 출장 신청서는 출장 증빙에서)
  const vacAtts = tab === "evidence" || tab === "report" || tab === "status"
    ? (await store.loadAttachments(fs, fe)).filter((a) => VAC.has(a.type)) : [];
  const fyText = fyLabel(fy, policy) + (policy.fyStartMonth === 1 ? "" : " 회계연도");
  const empOpts: [string, string][] = [["", "전체 직원"], ...bal.map((b): [string, string] => [b.name, `${b.name} (${b.dept})`])];

  if (tab === "evidence") {
    const emp = String(sp.emp ?? "");
    const dayOf = new Map(bal.flatMap((b) => b.items.map((it) => [`${b.name}|${it.type}|${it.day}`, it.days] as const)));
    const trips = groupTrips(base.leaves.filter((l) => l.day >= fs && l.day <= fe && (!emp || l.name === emp)), VAC);
    const rows = trips.map((t) => ({
      t, files: attachmentsFor(vacAtts, t.name, t.from, t.to),
      days: t.days.reduce((x, d) => x + (dayOf.get(`${t.name}|${t.type}|${d}`) ?? 0), 0),
    }));
    return (
      <>
        {head}
        <div className="filters noprint">
          <Suspense><ParamSelect name="emp" label="직원" value={emp} options={empOpts} /></Suspense>
          <span className="spacer" />
          <PrintButton />
        </div>
        <EvidenceTab sp={sp} rows={rows} emps={emps} fyText={fyText} today={today} />
      </>
    );
  }

  if (tab === "report") {
    const view = sp.view === "person" ? "person" : sp.view === "promote" ? "promote" : "summary";
    const emp = String(sp.emp ?? "");
    const order = [...new Set(emps.map((e) => e.dept).filter(Boolean))];
    const people = bal.filter((b) => !emp || b.name === emp);
    // 월별 사용률 추이: 회계연도 시작부터 기준일까지 매달 말일 기준 (그 시점 재직자)
    const trend: { label: string; asOf: string; total: number; used: number }[] = [];
    for (let m = fs.slice(0, 7); `${m}-01` <= asOf; m = addDays(`${m}-${daysInMonth(m)}`, 1).slice(0, 7)) {
      const end = `${m}-${String(daysInMonth(m)).padStart(2, "0")}`;
      const d = end > asOf ? asOf : end;
      const bs = d === asOf ? bal : book(d, (b) => onAt(b.name, d)).bal; // 기준일 칸은 위 숫자와 같게
      trend.push({ label: `${+m.slice(5)}월`, asOf: d, total: bs.reduce((t, b) => t + b.total, 0), used: bs.reduce((t, b) => t + b.used, 0) });
    }
    return (
      <>
        {head}
        <div className="filters noprint">
          {view === "person" && <Suspense><ParamSelect name="emp" label="직원" value={emp} options={empOpts} /></Suspense>}
          <span className="spacer" />
          <span className="caption" style={{ margin: 0, alignSelf: "center" }}>인쇄 창에서 대상 → <b>PDF로 저장</b>을 고르면 PDF가 됩니다.</span>
          <PrintButton className="btn primary" />
        </div>
        <div className="doc">
          {view === "promote"
            ? <PromoteReport bal={bal} fyText={fyText} range={[fs, fe]} asOf={asOf} today={today} />
            : view === "summary"
            ? <SummaryReport bal={bal} atts={vacAtts} fyText={fyText} range={[fs, fe]} asOf={asOf} today={today} deptOrder={order} trend={trend} />
            : byJoin(people).map((b) => <PersonReport key={b.name} b={b} all={bal} fyText={fyText} range={[fs, fe]} asOf={asOf} today={today} />)}
        </div>
      </>
    );
  }

  if (tab === "register") {
    const vs = base.vacations.filter((v) => v.endDay >= fs && v.startDay <= fe).reverse();
    return (
      <>
        {head}
        <div className="card">
          <div className="card-title">휴가 등록</div>
          <VacationForm names={active.map((e) => [e.name, e.dept])} types={VACATION_TYPES} rangeTypes={[...RANGE_TYPES]} today={today} />
        </div>
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card-title">하이웍스 휴가현황 올리기 <span className="muted" style={{ fontWeight: 400 }}>(휴가현황(종류별) · 연차 생성·사용·잔여)</span></div>
          <p className="caption">하이웍스 휴가 관리에서 내려받은 <code>…_휴가현황(종류별).xls</code>를 올리면 <b>연차 현황의 부여·사용·잔여를 하이웍스 숫자 그대로</b> 보여 줍니다
            (그 연도 전체를 새 파일로 바꿈, 월별 시트도 함께 저장). 파일에 없는 직원은 근태 기록으로 셉니다.
            {hwRows.length > 0 ? <> 지금 저장된 {fyLabel(fy, policy)} 파일: <b>{hwAt}</b> 내려받음 · {hwRows.length}명.</> : <> {fyLabel(fy, policy)} 파일은 아직 없습니다.</>}</p>
          <LeaveStatusForm />
        </div>
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card-title">하이웍스 결재 내역 올리기 <span className="muted" style={{ fontWeight: 400 }}>(근무계획 수립이력 · 휴가 신청·취소)</span></div>
          <p className="caption">하이웍스에서 내려받은 <code>…_근무계획수립이력.xls</code>를 올리면 결재완료된 휴가는 자동으로 넣고, 휴가 취소는 지웁니다. 반려된 건은 넣지 않습니다.
            연장근무·휴일근무 파일도 여기서 함께 올릴 수 있습니다 (데이터 관리 &gt; 올리기와 같은 곳에 저장).</p>
          <ApprovalForm />
        </div>
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card-title">등록한 휴가 <span className="muted" style={{ fontWeight: 400 }}>({vs.length}건)</span></div>
          <div className="tbl-wrap tall"><table className="tbl">
            <thead><tr><th>기간</th><th>직원</th><th>부서</th><th>유형</th><th>시각</th><th className="num">차감</th><th>사유</th><th>비고</th><th>등록</th><th /></tr></thead>
            <tbody>
              {vs.map((v) => (
                <tr key={v.id}>
                  <td>{v.startDay === v.endDay ? dayLabel(v.startDay) : `${dayLabel(v.startDay)} ~ ${dayLabel(v.endDay)}`}</td>
                  <td>{v.name}</td><td>{deptOf.get(v.name) ?? ""}</td><td><span className={`tag t-${v.type}`}>{v.type}</span></td>
                  <td>{v.startTime && `${v.startTime}~${v.endTime}`}</td>
                  <td className="num">{n2(vacationDays(v, isWorkday, policy, `${v.startTime}~${v.endTime}`))}</td>
                  <td>{v.reason}</td><td>{v.note}</td><td className="muted">{v.createdBy} {shortKst(v.createdAt)}</td>
                  <td><DeleteButton id={v.id} kind="vacation" /></td>
                </tr>
              ))}
            </tbody>
          </table></div>
          {!vs.length && <p className="muted">이 회계연도에 사이트에서 등록한 휴가가 없습니다.</p>}
        </div>
      </>
    );
  }

  if (tab === "calendar") {
    const months = Array.from({ length: 12 }, (_, i) => {
      const m = ((policy.fyStartMonth - 1 + i) % 12) + 1, y = fy + (policy.fyStartMonth - 1 + i >= 12 ? 1 : 0);
      return `${y}-${String(m).padStart(2, "0")}`;
    });
    const month = months.includes(String(sp.month)) ? String(sp.month) : months.includes(today.slice(0, 7)) ? today.slice(0, 7) : months[0];
    const lv = base.leaves.filter((l) => l.day.startsWith(month) && CAL_TYPES.includes(l.type));
    const hols: Record<string, string | true> = {};
    for (let i = 1; i <= daysInMonth(month); i++) {
      const d = makeDate(+month.slice(0, 4), +month.slice(5), i)!;
      if (isHoliday(d, rule, holidays)) hols[d] = holidays[d] ?? true;
    }
    return (
      <>
        {head}
        <div className="card">
          <div className="card-title" style={{ flexWrap: "wrap" }}>
            <span className="noprint"><Suspense><ParamSelect name="month" value={month} options={months.map((m) => [m, `${+m.slice(0, 4)}년 ${+m.slice(5)}월`])} /></Suspense></span>
            <span className="spacer" />
            <span className="legend">{CAL_TYPES.map((t) => <span key={t} className={`tag t-${t}`}>{t}</span>)}</span>
            <span className="noprint" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <span className="caption" style={{ margin: 0 }}>인쇄 창에서 대상 → <b>PDF로 저장</b>을 고르면 PDF가 됩니다.</span>
              <PrintButton className="btn primary" />
            </span>
          </div>
          <h2 className="print-only" style={{ margin: "0 0 8px" }}>{+month.slice(0, 4)}년 {+month.slice(5)}월 휴가 캘린더 <span style={{ fontSize: 13, fontWeight: 400 }}>(출력일 {today})</span></h2>
          <MonthCalendar month={month} today={today} holidays={hols}
            entries={lv.map((l) => ({ day: l.day, type: l.type, text: <>{l.name} <b>{l.type}</b></>, title: `${l.name} ${l.type} ${l.content}` }))} />
          <p className="caption noprint" style={{ marginTop: 8 }}>하이웍스 근태현황·일일 근태 보고서·휴가 등록을 합친 휴가입니다 (연차·월차·반차·반반차·외출·공가·경조휴가). 출장·교육·외근은 근태 공간의 <b>근태 캘린더</b>에서 봅니다. 이름에 마우스를 올리면 사유가 보입니다.</p>
        </div>
      </>
    );
  }

  if (tab === "adjust") {
    const list = adjAll.filter((a) => a.fy === fy);
    // 자동 조정: 입사 1년 날 남은 월차 소멸 (기준일 뒤면 예정)
    const auto = leaveBalances(emps, base.leaves, adjAll, fy, asOf, policy)
      .filter((b) => b.expireDay && !excl.has(b.name)).sort((a, b) => (a.expireDay! < b.expireDay! ? -1 : 1));
    return (
      <>
        {head}
        <div className="card">
          <div className="card-title">연차 조정</div>
          <p className="caption">계산으로 나오지 않는 일수를 더하거나 뺍니다: 전년도 이월, 포상휴가, 다음 연도 연차 선사용, 퇴사 정산 등.</p>
          <AdjustForm names={emps.map((e) => e.name)} fy={fy} />
        </div>
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card-title">{fyLabel(fy, policy)} 조정 내역</div>
          {list.length || auto.length ? (
            <table className="tbl"><thead><tr><th>직원</th><th className="num">일수</th><th>사유</th><th>등록</th><th /></tr></thead>
              <tbody>{list.map((a) => (
                <tr key={a.id || `carry-${a.name}`}><td>{a.name}</td><td className="num">{a.days > 0 ? "+" : ""}{a.days}</td><td>{a.reason}</td>
                  <td className="muted">{a.createdBy} {a.id ? shortKst(a.createdAt) : ""}</td><td>{a.id ? <DeleteButton id={a.id} kind="adjust" /> : null}</td></tr>
              ))}
              {auto.map((b) => {
                const later = b.expireDay! > asOf, n = later ? b.expireLater : b.expired;
                return (
                  <tr key={`auto-${b.name}`} className={later ? "planned" : ""}>
                    <td>{b.name}</td><td className="num">{n ? `-${n2(n)}` : "0"}</td>
                    <td>월차 소멸 {later ? "예정 " : ""}(입사 1년 {b.expireDay} · 남은 월차{later ? ", 지금 기록 기준" : ""})</td>
                    <td className="muted">자동 계산</td><td />
                  </tr>
                );
              })}</tbody></table>
          ) : <p className="muted">조정 내역이 없습니다.</p>}
          <p className="caption" style={{ marginTop: 8 }}>
            월차 소멸은 자동입니다: 입사 1년이 되는 날, 그 해에 생긴 월차와 사유에 &apos;이월&apos;·&apos;초과&apos;·&apos;월차&apos;가 들어간 조정을 더하고 그날 전에 쓴 휴가(1년 뒤라도 &apos;월차&apos;로 쓴 것 포함)를 뺀 나머지를 없앱니다. 없앤 월차는 하이웍스처럼 사용에 넣습니다.
            기준일 뒤의 소멸은 &apos;예정&apos;으로만 보이고 잔여에서 빼지 않습니다.</p>
        </div>
      </>
    );
  }

  if (tab === "policy") {
    return <>{head}<div className="card"><PolicyForm p={policy} /></div></>;
  }

  // ---------------------------------------------------------------- 연차 현황
  const n4 = (x: number) => String(r4(x));
  const total = bal.reduce((t, b) => t + b.total, 0), used = bal.reduce((t, b) => t + b.used, 0), remain = bal.reduce((t, b) => t + b.remain, 0);
  const LEAVE_ONLY = ["연차", "월차", "포상", "반차", "반반차", "외출", "공가", "경조휴가", "병가"];
  const notInHw = useHw ? bal.filter((b) => !b.hw).map((b) => b.name) : [];
  const types = LEAVE_ONLY.filter((t) => bal.some((b) => b.counts[t]));
  const deptName = (d: string) => d || "(부서 없음)";
  const deptOrder = [...new Set(emps.map((e) => e.dept).filter(Boolean))];
  const depts = [...new Set(bal.map((b) => deptName(b.dept)))].sort((a, b) => (deptOrder.indexOf(a) + 1 || 99) - (deptOrder.indexOf(b) + 1 || 99));
  const deptRates = depts.map((d) => {
    const g = bal.filter((b) => deptName(b.dept) === d);
    const t = g.reduce((x, b) => x + b.total, 0), u = g.reduce((x, b) => x + b.used, 0);
    return { dept: d, people: g.length, total: t, used: u, rate: t ? (u / t) * 100 : 0 };
  });
  const over = bal.filter((b) => b.remain < 0).sort((a, b) => a.remain - b.remain);
  const many = bal.filter((b) => b.remain >= 5).sort((a, b) => b.remain - a.remain);
  // 휴가 등록 창의 기간 계산용 쉬는 날 (회계연도 + 다음 두 달)
  const offDays: string[] = [];
  for (let d = fs; d <= addDays(fe, 60); d = addDays(d, 1)) if (!isWorkday(d)) offDays.push(d);
  // 생성 창의 '포상' 현재 일수: 사유가 포상으로 시작하는 조정
  const rewardOf = (name: string) => adjusts.filter((a) => a.fy === fy && a.name === name && /^포상/.test(a.reason)).reduce((t, a) => t + a.days, 0);
  // 내역에서 지운 기록 (이 회계연도)
  const hidden = (await store.loadHiddenLeaves()).filter((h) => h.day >= fs && h.day <= fe).sort((a, b) => (a.day < b.day ? -1 : 1));
  const isNew = (b: (typeof bal)[number]) => !!b.joinDate && `${+b.joinDate.slice(0, 4) + 1}${b.joinDate.slice(4)}` > asOf;
  const news = bal.filter(isNew).length;
  const heads: [string, string?][] = useHw
    ? [["정기 생성", "하이웍스 생성내역 정기 (입사 1년 미만은 월차 포함)"], ["포상·기타", "하이웍스 생성내역 포상 + 기타"]]
    : [["연차"], ["월차", "기준일까지 발생 (괄호: 이 회계연도 안에 더 생길 일수)"], ["조정"]];
  const rows: BoardRow[] = byJoin(bal).map((b) => ({
    name: b.name, dept: deptName(b.dept), rank: b.rank, joinDate: b.joinDate, isNew: isNew(b), total: b.total, used: b.used, remain: b.remain,
    give: useHw
      ? [[n4(b.hw ? b.annual : b.annual + b.monthly), b.hw ? b.annualNote : `연차 ${n4(b.annual)} + 월차 ${n4(b.monthly)}`], [b.adjust ? n4(b.adjust) : ""]]
      : [[n4(b.annual), b.annualNote], [`${n4(b.monthly)}${b.monthlyLater ? ` (+${n4(b.monthlyLater)})` : ""}`, b.monthlyItems.map(([d, n, why]) => `${d} +${n} (${why})`).join("\n")],
        [b.adjust ? n4(b.adjust) : "", b.expired ? `월차 만료 ${n4(b.expired)}일 (${b.expireDay})은 사용에 포함` : b.expireLater ? `${b.expireDay}에 월차 ${n4(b.expireLater)}일 만료 예정` : undefined]],
    days: Object.fromEntries(types.filter((t) => b.counts[t]).map((t) => [t, b.typeDays[t] ?? 0])),
    tips: Object.fromEntries(types.filter((t) => b.counts[t]).map((t) => [t, `${t} ${b.counts[t]}건${t === "외출" ? ` · ${n4(b.outingHours)}시간` : ""}`])),
    mark: b.hw?.edited ? ["✎", `연차 현황에서 직접 고친 숫자 (${b.hw.edited})`]
      : b.hw && hwRemainDiffers(b.hw) ? ["*", `하이웍스 파일의 잔여 칸은 ${n4(b.hw.remain)}일입니다 (입사 1년 미만 연차 선사용을 빼지 않음). 여기서는 생성 − 사용으로 적습니다.`] : null,
    note: b.hw ? b.annualNote : `연차 ${n4(b.annual)}일 (${b.annualNote})${b.monthlyItems.length ? ` · 월차 ${b.monthlyItems.map(([d, n]) => `${+d.slice(5, 7)}/${+d.slice(8)} +${n}`).join(", ")}` : ""}${b.expired ? ` · 월차 만료 ${n4(b.expired)}일 (${b.expireDay}, 사용에 포함)` : ""}`,
    // 휴가만 (출장·교육·휴일근무·연장근무 제외), 최근 것이 위
    items: b.items.filter((it) => LEAVE_ONLY.includes(it.type)).map((it) => ({ day: it.day, type: it.type, applied: it.applied, days: it.days, hours: it.hours, content: it.content, src: it.src })).reverse(),
    hidden: hidden.filter((h) => h.name === b.name).map((h) => ({ key: leaveKey(h), day: h.day, type: h.type, content: h.content, src: h.src, by: h.by })),
    grantNow: b.hw ? { 연차: isNew(b) ? 0 : b.hw.grant.정기, 포상: b.hw.grant.포상 + b.hw.grant.기타, 월차: isNew(b) ? b.hw.grant.정기 : 0 } : { 연차: b.annual, 포상: rewardOf(b.name), 월차: b.monthly },
    hw: useHw ? { isNew: !b.hw, edited: b.hw?.edited ?? "", ...(b.hw ? { grant: b.hw.grant, used: b.hw.used, remain: hwRemain(b.hw) } : { grant: { 정기: b.total, 포상: 0, 기타: 0 }, used: b.typeDays, remain: b.remain }) } : null,
  }));
  // 월별 사용률 (2026-12-03, 연차/휴가 사용현황 보고서와 같은 계산): 회계연도 시작부터 기준일까지 매달 말일 기준 누적, 그 시점 재직자.
  // 그날까지 쓴 휴가만 (예정 휴가 제외) — 근태 보고서 연차 사용률과 같은 기준
  // 챙길 직원도 달마다 (2026-12-03): 그달 말일 기준 잔여(그날까지 쓴 휴가만)로 초과 사용(잔여 < 0)·5일 이상 남음
  const trend: { label: string; asOf: string; total: number; used: number; over: [string, number][]; many: [string, number][] }[] = [];
  for (let m = fs.slice(0, 7); `${m}-01` <= asOf; m = addDays(`${m}-${daysInMonth(m)}`, 1).slice(0, 7)) {
    const end = `${m}-${String(daysInMonth(m)).padStart(2, "0")}`;
    const d = end > asOf ? asOf : end;
    const bs = book(d, (b) => onAt(b.name, d)).bal;
    const left = bs.map((b): [string, number] => [b.name, r4(b.total - b.used)]);
    trend.push({ label: `${+m.slice(5)}월`, asOf: d, total: bs.reduce((t, b) => t + b.total, 0), used: bs.reduce((t, b) => t + b.used, 0),
      over: left.filter(([, x]) => x < 0).sort((a, b) => a[1] - b[1]), many: left.filter(([, x]) => x >= 5).sort((a, b) => b[1] - a[1]) });
  }
  const who = (xs: [string, number][]) => xs.map(([n, x]) => `${n} ${n4(x)}일`).join(String.fromCharCode(10));
  const pctOf = (u: number, t: number) => (t ? Math.round((u / t) * 1000) / 10 : 0);
  const names = (xs: typeof bal) => (
    <ul>{xs.slice(0, 4).map((b) => <li key={b.name}><b>{b.name}</b><span>{b.dept}</span><em className={b.remain < 0 ? "neg" : ""}>{n4(b.remain)}일</em></li>)}{xs.length > 4 && <li className="more">외 {xs.length - 4}명</li>}{!xs.length && <li className="more">없습니다</li>}</ul>
  );
  return (
    <div className="lvp print-fill">
      {head}
      <div className="print-only">
        <DocHead title="연차 현황표" sub={<>{fyText} ({fs} ~ {fe}) · 기준일 {asOf} · 출력일 {today}{useHw ? ` · 하이웍스 ${hwAt} 기준` : ""}</>} />
      </div>
      <div className="lv-top">
        <section className="ux-panel lv-sum">
          {([["대상 인원", bal.length, "명", `1년 미만 ${news}명`], ["총 부여", n4(total), "일", ""], ["사용", n4(used), "일", ""], ["잔여", n4(remain), "일", over.length ? `초과 사용 ${over.length}명` : "초과 사용 없음"]] as const).map(([l, v, u, d]) => <div key={l}><small>{l}</small><b>{v}<span>{u}</span></b>{d && <em className={/초과 사용 \d/.test(d) ? "neg" : ""}>{d}</em>}</div>)}
          <div className="lv-bar"><small>평균 사용률 <b>{total ? Math.round((used / total) * 100) : 0}%</b></small><span><i style={{ width: `${total ? Math.min(100, (used / total) * 100) : 0}%` }} /></span></div>
        </section>
        <section className="ux-panel lv-dep"><h2>부서별 사용률</h2>
          {deptRates.map((d) => <div key={d.dept} title={`${d.people}명 · 사용 ${n4(d.used)} / 부여 ${n4(d.total)}일`}><span>{d.dept}</span><u><i className={d.rate > 100 ? "over" : ""} style={{ width: `${Math.min(100, d.rate)}%` }} /></u><b>{Math.round(d.rate)}%</b><small>{n4(d.used)}/{n4(d.total)}일</small></div>)}
        </section>
        <section className="ux-panel lv-see noprint"><h2>챙길 직원</h2>
          <div><div><h3>초과 사용 <b className="neg">{over.length}</b></h3>{names(over)}</div><div><h3>5일 이상 남음 <b>{many.length}</b></h3>{names(many)}</div></div>
        </section>
        {trend.length > 0 && (
          <section className="ux-panel lv-trend"><h2>월별 사용률 <small>매달 말일 기준 누적 · 그날까지 쓴 휴가 (예정 제외)</small></h2>
            <div className="lv-trend-w"><table><tbody>
              <tr><th>월</th>{trend.map((t) => <th key={t.label} title={`${t.asOf} 기준`}>{t.label}</th>)}</tr>
              <tr><th>당해연차</th>{trend.map((t) => <td key={t.label}>{n4(Math.round(t.total * 100) / 100)}</td>)}</tr>
              <tr><th>사용일수</th>{trend.map((t) => <td key={t.label}>{n4(Math.round(t.used * 100) / 100)}</td>)}</tr>
              <tr className="lv-who"><th>초과 사용</th>{trend.map((t) => <td key={t.label} title={t.over.length ? who(t.over) : "없음"} className={t.over.length ? "neg" : "z"}>{t.over.length ? `${t.over.length}명` : "–"}</td>)}</tr>
            <tr className="lv-who"><th>5일↑ 남음</th>{trend.map((t) => <td key={t.label} title={t.many.length ? who(t.many) : "없음"} className={t.many.length ? "" : "z"}>{t.many.length ? `${t.many.length}명` : "–"}</td>)}</tr>
            <tr className="rt"><th>사용률</th>{trend.map((t) => <td key={t.label}><b>{pctOf(t.used, t.total)}%</b><u><i style={{ width: `${Math.min(100, pctOf(t.used, t.total))}%` }} /></u></td>)}</tr>
            </tbody></table></div>
          </section>
        )}
      </div>
      <StatusBoard rows={rows} heads={heads} types={types} depts={depts}
        env={{ fy, range: `${fs} ~ ${fe}`, today, types: VACATION_TYPES, ranges: [...RANGE_TYPES], offDays, hoursPerDay: policy.outingHoursPerDay, asOf, hwAt }} />
      <details className="lv-note noprint"><summary>숫자 보는 법{useHw ? ` · 하이웍스 ${hwAt} 기준` : ""}</summary>
        <p>{useHw ? <>부여·사용·잔여·유형별 일수는 하이웍스 휴가현황({hwAt} 내려받음) 숫자이고, 사용에는 결재가 끝난 앞날 휴가도 들어 있습니다.{past && <> 기준일({asOf})이 하이웍스 날짜보다 앞이라 기준일 뒤 사용분과 월차를 뺀 값입니다.</>}{notInHw.length > 0 && <> 파일에 없는 직원은 근태 기록으로 셉니다: {notInHw.join(", ")}.</>} <Link href="/leave/register">새 파일 올리기</Link></> : "잔여는 기준일까지 쓴 휴가만 뺍니다."}</p>
        <p>총 부여 − 사용 = 잔여. 연차·월차 1일, 반차 0.5일, 반반차 0.25일{policy.outingDeduct ? `, 외출은 30분 단위로 ${policy.outingHoursPerDay}시간 = 1일 (점심 12~13시 제외)` : " (외출은 차감 안 함)"}. 공가·경조휴가·병가는 차감하지 않습니다. 외출과 반차를 한 번에 냈으면 반차 + 나머지 외출로, 외출만 4시간 이상이면 반차 + 나머지 외출로 셉니다. 입사 1년이 되기 전에 쓴 휴가는 연차로 신청했어도 월차로 셉니다. 숫자에 마우스를 올리면 근거가 보입니다.</p></details>
    </div>
  );
}
