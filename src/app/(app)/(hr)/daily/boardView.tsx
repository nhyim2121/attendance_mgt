/** 일일 현황의 출퇴근 쪽: 맨 위 줄(캡스 올리기·마감 단계)과 [출퇴근 현황] 탭(인원 집계 + 이번 주 보드, 2026-12-23 시안 G). 보고서 화면에 끼워 넣는다. */
import { Modal, Steps } from "@/components/ux/Kit";
import { splitTypes } from "@/lib/인사노무/analytics";
import { dayBoard, type Tone, toneOf, weekBoard, WEEK_ROWS, type WeekRow } from "@/lib/인사노무/dayBoard";
import * as store from "@/lib/store";
import { dayLabel, hhmm, todayKst, tsHM, weekday, weekdayKr } from "@/lib/time";

const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8)}`;
const WB_CLS: Record<WeekRow, string> = { 휴가: "lv", "출장·외근": "tr", 교육: "ed", "연장·휴일": "ot" };
import CapsDrop from "./CapsDrop";
import QuickClock from "./QuickClock";

export async function boardView(day: string) {
  const [b, week, info] = await Promise.all([dayBoard(day), weekBoard(day), store.reportInfo(day).catch(() => null)]);
  const came = b.shown.filter((x) => x.in !== null).length;
  const step = !b.hasDay ? 0 : !info ? 1 : 2; // 메일 보내기는 뺐다 (2026-12-23)
  const strip = (
    <div className="dv-strip noprint">
      <CapsDrop day={day} note={b.lastDay ? `${dayLabel(b.lastDay)}까지 올라와 있습니다` : "아직 올린 기록이 없습니다"} />
      <Steps steps={["캡스 기록", "보고서 작성"]} at={step} />
    </div>
  );
  if (!b.hasDay && day > todayKst()) return { strip, label: "", noRec: [] as string[], board: <p className="rw-none">{dayLabel(day)}은 아직 오지 않은 날입니다.</p> };
  const of = (...t: Tone[]) => b.shown.filter((x) => t.includes(toneOf(x)));
  const ot = b.shown.filter((x) => x.group === "휴일근무" || x.overtime);
  const tiles: [string, string, string, [string, string][]][] = [
    ["출근", "in", `/ ${b.shown.length}명`, b.shown.filter((x) => x.in !== null).sort((x, y) => x.in! - y.in!).map((x) => [x.emp, tsHM(x.in)])],
    ["퇴근", "in", "명", b.shown.filter((x) => x.out !== null).sort((x, y) => x.out! - y.out!).map((x) => [x.emp, tsHM(x.out)])],
    ["지각", "late", "명", of("late").map((x) => [x.emp, `${tsHM(x.in)} 출근 (기준 ${hhmm(b.rule.start)})`])],
    ["휴가", "leave", "명", b.shown.filter((x) => x.group === "휴가" || splitTypes(x.leave).some((t) => /연차|월차|반차|외출|공가|경조|병가/.test(t))).map((x) => [x.emp, x.leave])],
    ["출장·교육", "trip", "명", b.shown.filter((x) => x.group === "출장·교육").map((x) => [x.emp, (x.leaveContent || x.leave).split("\n")[0]])],
    ["휴일·연장", "hw", "명", ot.map((x) => [x.emp, `${x.overtime ? "연장 " : "휴일 "}${x.leaveContent.split("\n")[0]}`])],
    ["기록 없음", "none", "명", b.noRec.map((x) => [x.emp, x.dept])],
  ];
  const board = (
    <div className="dv">
      {!b.hasDay && <p className="rw-none">{dayLabel(day)} 캡스 기록이 아직 없습니다. 위에서 파일을 올리면 바로 집계됩니다.</p>}
      <div className="dv-k">
        {tiles.map(([t, c, u, ps]) => (
          <Modal key={t} className="ux-plain" title={`${t} · ${dayLabel(day)}`} trigger={<span className="dv-t"><small><i className={`st-${c}`} />{t}</small><span><b className={ps.length ? (c === "late" || c === "none" ? "r" : "") : "z"}>{ps.length}</b>{u}</span></span>}>
            {ps.length ? <table className="ux-list"><tbody>{ps.map(([n, s], i) => <tr key={i}><td><b>{n}</b></td><td>{s}</td>
              {t === "기록 없음" && day <= todayKst() && <td><div className="dm none wb-qc"><QuickClock emp={n} day={day} /></div></td>}</tr>)}</tbody></table> : <p className="ux-sub">없습니다.</p>}
          </Modal>
        ))}
      </div>
      <div className="rw-h"><b>이번 주</b><span>{md(week[0].day)}({weekdayKr(week[0].day)}) ~ {md(week[5].day)}({weekdayKr(week[5].day)})</span></div>
      <div className="wb">
        <table>
          <thead><tr><th />{week.map((w) => {
            const red = !!w.holiday || weekday(w.day) === 5;
            return <th key={w.day} className={`${w.day === day ? "on" : ""}${red ? " red" : ""}`}>{md(w.day)}({weekdayKr(w.day)}){w.day === day ? " · 오늘" : w.holiday ? ` ${w.holiday}` : ""}</th>;
          })}</tr></thead>
          <tbody>{WEEK_ROWS.map((r) => (
            <tr key={r} className={`wb-${WB_CLS[r]}`}><th>{r}</th>{week.map((w) => (
              <td key={w.day} className={`${w.day === day ? "on" : ""}${w.holiday ? " hol" : ""}`}>
                {w.cells[r].map((c) => <div key={c.emp}><b>{c.emp}</b> <span>{c.label}</span></div>)}
              </td>
            ))}</tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
  return { strip, board, label: `${came}/${b.shown.length}`, noRec: b.hasDay ? b.noRec.map((x) => x.emp) : [] };
}
