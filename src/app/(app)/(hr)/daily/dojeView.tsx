/** 일일 현황 › 일학습병행(도제) 칸 위쪽 (2026-12-23: 따로 있던 /hr/apprentice 화면을 여기로 합침).
 *  학습근로자마다 이번 달 대시보드(출근일·근무시간·지각·결근) + 일정·근태 달력(근무 요일 기준, 보고서 '해당 없음' 기간은 학교로),
 *  기록 없는 날은 달력 칸에서 바로 수기입력. 위에는 인력 제도 대장의 일학습병행 사업 진행 단계. */
import Link from "next/link";
import { Modal, Steps } from "@/components/ux/Kit";
import { netHours } from "@/lib/인사노무/dashboard";
import { getRule, loadBase, rosterDays } from "@/lib/인사노무/data";
import { activeNames } from "@/lib/인사노무/employees";
import { loadRows } from "@/lib/대장/store";
import * as store from "@/lib/store";
import { addDays, type DateStr, dayLabel, daysInMonth, todayKst, tsHM, weekday } from "@/lib/time";
import QuickClock from "./QuickClock";

const mm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const WD = "월화수목금토일";

/** 보고서 도제 줄의 '해당 없음' 비고 '사유(11/11~11/27 총 17일)' → [사유, 시작, 끝] */
function absentPeriod(note: string, day: string): [string, DateStr, DateStr] | null {
  const m = /^(.*?)\s*\((\d{1,2})\/(\d{1,2})\s*~\s*(\d{1,2})\/(\d{1,2})/.exec(note.trim());
  if (!m) return null;
  const y = +day.slice(0, 4), p = (n: number) => String(n).padStart(2, "0");
  let from = `${y}-${p(+m[2])}-${p(+m[3])}`, to = `${y}-${p(+m[4])}-${p(+m[5])}`;
  if (from > day && +m[2] > +day.slice(5, 7) + 6) from = `${y - 1}${from.slice(4)}`; // 12월 기간을 1월 보고서에 적은 경우
  if (to < from) to = `${+from.slice(0, 4) + 1}${to.slice(4)}`;
  return [m[1].trim() || "해당 없음", from, to];
}

export async function dojeView(day: DateStr) {
  const [rule, base] = await Promise.all([getRule(), loadBase()]);
  const today = todayKst(), month = day.slice(0, 7);
  const from = `${month}-01`, to = `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
  const names = base.employees.filter((e) => (e.rank === "도제" || /일학습|도제/.test(e.dept)) && activeNames([e], from, to).length).map((e) => e.name);
  if (!names.length) return <p className="caption" style={{ margin: "6px 2px 12px" }}>일학습병행 학습근로자가 없습니다. 직원 관리에서 직급을 &apos;도제&apos;(또는 부서를 &apos;일학습&apos;)로 등록하면 여기에 대시보드와 달력이 나옵니다.</p>;

  const [{ days }, rep, progs] = await Promise.all([
    from <= today ? rosterDays(from, to < today ? to : today) : Promise.resolve({ days: [] as Awaited<ReturnType<typeof rosterDays>>["days"] }),
    store.loadReportRows().catch(() => []),
    loadRows("programs").catch(() => []),
  ]);
  const prog = progs.filter((r) => /일학습/.test(r.data.kind ?? "")).find((r) => r.data.status !== "종료") ?? progs.find((r) => /일학습/.test(r.data.kind ?? ""));
  const stage = (() => {
    if (!prog) return 0;
    const f = prog.data.from ?? "", t = prog.data.to ?? "";
    if (!f || today < f) return 0;
    if (t && today > t) return 4;
    const n = String(prog.data.next ?? "");
    return /외부평가/.test(n) ? 3 : /내부평가/.test(n) ? 2 : 1;
  })();

  // 달력 칸: 일요일부터
  const first = addDays(from, -((weekday(from) + 1) % 7));
  const cells: DateStr[] = [];
  for (let d = first; d <= to || cells.length % 7; d = addDays(d, 1)) cells.push(d);

  const cards = names.map((who) => {
    const sched = rule.byEmp?.[who];
    const workdays = sched?.workdays ?? [0, 1, 2, 3, 4];
    const mine = new Map(days.filter((d) => d.emp === who).map((d) => [d.day, d]));
    // 보고서 '해당 없음' 기간 (가장 최근에 적은 것부터)
    const periods = rep.filter((r) => r.section === "도제" && r.name === who && r.value.trim() === "-")
      .sort((a, b) => (b.day ?? "").localeCompare(a.day ?? "")).map((r) => absentPeriod(r.note, r.day ?? day)).filter((x): x is [string, DateStr, DateStr] => !!x);
    const school = (d: DateStr) => periods.find(([, f, t]) => f <= d && d <= t)?.[0] ?? "";
    const memo = [...new Map(rep.filter((r) => r.section === "도제" && r.name === who && (r.day ?? "").startsWith(month) && r.value.trim() !== "-" && r.note.trim()).map((r) => [r.note.trim(), r.day ?? ""])).entries()];
    type St = { k: "in" | "late" | "abs" | "sch" | "lv" | "plan" | "off" | "hw"; t: string; sub?: string };
    const st = (d: DateStr): St => {
      const r = mine.get(d), wk = workdays.includes(weekday(d));
      if (r && r.in !== null) return { k: !wk || r.holiday ? "hw" : r.late ? "late" : "in", t: `${tsHM(r.in)}~${r.out !== null ? tsHM(r.out) : ""}`, sub: !wk || r.holiday ? "휴일 출근" : r.late ? "지각" : "" };
      if (!wk || r?.holiday) return { k: "off", t: "" };
      if (r?.leave) return { k: "lv", t: r.leave.split(",")[0] };
      const s = school(d);
      if (s) return { k: "sch", t: s };
      if (d > today) return { k: "plan", t: sched ? `${mm(sched.start ?? rule.start)}~` : "예정" };
      return { k: "abs", t: "기록 없음" };
    };
    const inMonth = cells.filter((d) => d.startsWith(month));
    const S = new Map(inMonth.map((d) => [d, st(d)]));
    const past = inMonth.filter((d) => d <= today);
    const work = past.filter((d) => ["in", "late", "hw"].includes(S.get(d)!.k));
    const plan = past.filter((d) => S.get(d)!.k !== "off" && S.get(d)!.k !== "hw").length;
    const hours = Math.round(work.reduce((t, d) => t + (netHours(mine.get(d)!, rule) ?? 0), 0) * 10) / 10;
    const late = work.filter((d) => S.get(d)!.k === "late"), abs = past.filter((d) => S.get(d)!.k === "abs"), sch = inMonth.filter((d) => S.get(d)!.k === "sch");
    const kpi: [string, number, string, string, [string, string][]][] = [
      ["출근일", work.length, `/ ${plan}일`, "#0c3994", work.map((d) => [dayLabel(d), S.get(d)!.t])],
      ["근무시간", hours, "시간", "#0e7490", work.map((d) => [dayLabel(d), `${Math.round((netHours(mine.get(d)!, rule) ?? 0) * 10) / 10}시간`])],
      ["지각", late.length, "회", "#c2410c", late.map((d) => [dayLabel(d), S.get(d)!.t])],
      ["결근", abs.length, "일", "#be123c", abs.map((d) => [dayLabel(d), "근무일인데 기록·휴가·학교 없음"])],
      ["학교·해당 없음", sch.length, "일", "#8a6d3b", sch.map((d) => [dayLabel(d), S.get(d)!.t])],
    ];
    const e = base.employees.find((x) => x.name === who);
    return (
      <section key={who} className="dj-card">
        <header>
          <b>{who}</b><span className="dj-meta">{[e?.dept, e?.rank].filter(Boolean).join(" · ")}</span>
          <span className="dj-meta">근무 {workdays.map((w) => WD[w]).join("·")} {mm(sched?.start ?? rule.start)}~{mm(sched?.end ?? rule.end)}</span>
          <Link className="pw-btn" href={`/person?emp=${encodeURIComponent(who)}&month=${month}`} style={{ marginLeft: "auto" }}>근태 기입 ›</Link>
        </header>
        <div className="dj-k">
          {kpi.map(([t, v, u, c, list]) => (
            <Modal key={t} className="ux-plain" title={`${who} · ${t} · ${+month.slice(5)}월`} trigger={<span className="dj-t"><small style={{ color: c }}>{t}</small><span><b style={{ color: v ? c : "#b6c0d4" }}>{v}</b>{u}</span></span>}>
              {list.length ? <table className="ux-list"><tbody>{list.map(([a, b], i) => <tr key={i}><td>{a}</td><td>{b}</td></tr>)}</tbody></table> : <p className="ux-sub">없습니다.</p>}
            </Modal>
          ))}
        </div>
        <table className="dj-cal">
          <thead><tr>{"일월화수목금토".split("").map((w, i) => <th key={w} className={i === 0 ? "red" : i === 6 ? "blue" : ""}>{w}</th>)}</tr></thead>
          <tbody>{Array.from({ length: cells.length / 7 }, (_, r) => (
            <tr key={r}>{cells.slice(r * 7, r * 7 + 7).map((d) => {
              if (!d.startsWith(month)) return <td key={d} className="out" />;
              const s = S.get(d)!;
              return (
                <td key={d} className={`dj-${s.k}${d === day ? " sel" : ""}${d === today ? " today" : ""}`}>
                  <span className="n">{+d.slice(8)}</span>
                  {s.t && <span className="v">{s.t}</span>}
                  {s.sub && <span className="s">{s.sub}</span>}
                  {s.k === "abs" && <span className="dm none wb-qc"><QuickClock emp={who} day={d} /></span>}
                </td>
              );
            })}</tr>
          ))}</tbody>
        </table>
        {memo.length > 0 && <p className="dj-memo"><b>보고서 메모</b> {memo.map(([n, d]) => `${dayLabel(d)} ${n}`).join(" · ")}</p>}
      </section>
    );
  });

  return (
    <div className="dj">
      <div className="dj-top">
        <b className="dj-h">일학습병행 대시보드 <small>{+month.slice(5)}월 · 학습근로자 {names.length}명</small></b>
        {prog ? <>
          <span className="dj-prog">{prog.data.name} <small>{prog.data.from ?? ""} ~ {prog.data.to ?? ""}</small></span>
          <Steps steps={["시작", "학습 (OJT·Off-JT)", "내부평가", "외부평가", "수료"]} at={stage} color="#1f8a3b" />
          {prog.data.next && <span className="dj-meta">다음 할 일 <b>{prog.data.next}</b>{prog.data.nextDue ? ` · ${prog.data.nextDue}까지` : ""}</span>}
        </> : <span className="dj-meta">사업 기간·다음 할 일은 <Link href="/hr/b/programs">인력 제도 대장</Link>에 일학습병행 사업을 적으면 나옵니다.</span>}
        <span className="dj-lg"><i className="dj-in" />출근 <i className="dj-late" />지각 <i className="dj-abs" />결근 <i className="dj-sch" />학교·해당 없음 <i className="dj-lv" />휴가 <i className="dj-plan" />예정</span>
      </div>
      <div className="dj-grid">{cards}</div>
      <p className="caption" style={{ margin: "4px 2px 10px" }}>아래는 <b>보고서에 들어갈</b> 이번 주 출근일입니다. [해당 없음]으로 적은 사유·기간은 위 달력에 &apos;학교·해당 없음&apos;으로 나옵니다. 기록 없는 날은 달력 칸의 [수기입력]으로 시각을 넣습니다.</p>
    </div>
  );
}
