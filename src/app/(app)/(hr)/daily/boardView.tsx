/** 일일 현황의 출퇴근 쪽: 맨 위 줄(캡스 올리기·마감 단계)과 [출퇴근 현황] 탭(인원 집계 + 부서별 출근 현황). 보고서 화면에 끼워 넣는다. */
import FileLink from "@/components/FileLink";
import { Table } from "@/components/ui";
import { Modal, Steps } from "@/components/ux/Kit";
import { splitTypes } from "@/lib/인사노무/analytics";
import { dayBoard, type Tone, TONE_LABEL, toneOf, toneText } from "@/lib/인사노무/dayBoard";
import { attachmentsFor } from "@/lib/인사노무/evidence";
import * as store from "@/lib/store";
import { dayLabel, hhmm, todayKst, tsHM } from "@/lib/time";
import CapsDrop from "./CapsDrop";
import QuickClock from "./QuickClock";

export async function boardView(day: string) {
  const [b, atts, info] = await Promise.all([dayBoard(day), store.loadAttachments(day, day), store.reportInfo(day).catch(() => null)]);
  const came = b.shown.filter((x) => x.in !== null).length;
  const step = !b.hasDay ? 0 : !info ? 1 : !info.sent_at ? 2 : 3;
  const strip = (
    <div className="dv-strip noprint">
      <CapsDrop day={day} note={b.lastDay ? `${dayLabel(b.lastDay)}까지 올라와 있습니다` : "아직 올린 기록이 없습니다"} />
      <Steps steps={["캡스 기록", "보고서 작성", "발송"]} at={step} />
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
            {ps.length ? <table className="ux-list"><tbody>{ps.map(([n, s], i) => <tr key={i}><td><b>{n}</b></td><td>{s}</td></tr>)}</tbody></table> : <p className="ux-sub">없습니다.</p>}
          </Modal>
        ))}
      </div>
      <div className="rw-h"><b>부서별 출근 현황</b><span>{b.holiday ? `${b.holidayName} · 출근하지 않은 사람은 뺐습니다` : `재직 ${b.staff.length}명`}</span>
        <span className="dv-lg">{(Object.keys(TONE_LABEL) as Tone[]).map((t) => <span key={t}><i className={`st-${t}`} />{TONE_LABEL[t]}</span>)}</span></div>
      <div className="dv-g">
        {b.depts.map((d) => {
          const g = b.ofDept(d), n = g.filter((x) => x.in !== null).length;
          return (
            <section key={d} className="dv-d">
              <header><b>{d}</b><span><b>{n}</b> / {g.length}명</span></header>
              <span className="dv-bar">{(Object.keys(TONE_LABEL) as Tone[]).map((t) => { const c = g.filter((x) => toneOf(x) === t).length; return c ? <i key={t} className={`st-${t}`} style={{ flex: c }} title={`${TONE_LABEL[t]} ${c}명`} /> : null; })}</span>
              <ul>{g.map((x) => {
                const t = toneOf(x);
                return (
                  <li key={x.emp} className={`dm ${t}`}><i className={`st-${t}`} /><b>{x.emp}</b><span className="tm">{x.in !== null ? tsHM(x.in) : ""}{x.out !== null ? ` – ${tsHM(x.out)}` : ""}</span>
                    <span className="st" title={toneText(x)}>{toneText(x)}</span>
                    {attachmentsFor(atts, x.emp, day, day).map((a) => <FileLink key={a.id} a={a} />)}
                    {t === "none" && day <= todayKst() && <QuickClock emp={x.emp} day={day} />}</li>
                );
              })}</ul>
            </section>
          );
        })}
      </div>
      <details className="fold dv-fold"><summary>표로 보기 ({b.shown.length}명)</summary>
        <Table head={["부서", "직원", "출근", "퇴근", "상태", "근태", "근무지·사유"]} tall rows={b.shown.map((x) => [x.dept, x.emp, tsHM(x.in), tsHM(x.out), x.status, x.leave, x.leaveContent])} /></details>
    </div>
  );
  return { strip, board, label: `${came}/${b.shown.length}`, noRec: b.hasDay ? b.noRec.map((x) => x.emp) : [] };
}
