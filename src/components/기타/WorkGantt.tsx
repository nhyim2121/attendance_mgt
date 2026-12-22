/** 업무 일정표 (2026-12-22, 시안 M): 업무마다 시작 ~ 기한 막대, 색칠 = 진행률, 빨간 선 = 오늘.
 *  중간 보고 · 주간업무일지 · 내 업무 대시보드에서 같이 쓴다 (훅 없음, 서버·화면 어디서나). */
import { ddayText, ganttAxis, LIGHT_COLOR, LIGHT_TEXT, md, sortTracks, type Track } from "@/lib/기타/midrep";
import { daysBetween } from "@/lib/time";

export function WorkGantt({ tracks, today, side = "status", empty = "진행 중인 업무 카드가 없습니다. 주간업무일지에 업무를 등록하면 여기에 막대로 나옵니다.", sort = true }: {
  tracks: Track[]; today: string; side?: "status" | "ask" | "none"; empty?: string; sort?: boolean;
}) {
  if (!tracks.length) return <p className="muted">{empty}</p>;
  const ax = ganttAxis(tracks, today);
  const span = Math.max(1, daysBetween(ax.from, ax.to));
  const pc = (d: string) => Math.max(0, Math.min(100, (daysBetween(ax.from, d) / span) * 100));
  const list = sort ? sortTracks(tracks) : tracks;
  return (
    <div className={`gtt${side === "none" ? " noside" : ""}`}>
      <div className="gtt-r hd">
        <span>업무</span>
        <div className="gtt-ax">
          {ax.ticks.map((t) => <span key={t.day} className="tk" style={{ left: `${pc(t.day)}%` }}>{t.label}</span>)}
          <span className="tk now" style={{ left: `${pc(today)}%` }}>오늘</span>
        </div>
        {side !== "none" && <span>{side === "ask" ? "요청" : "상태"}</span>}
      </div>
      {list.map((t) => {
        const s = t.start < ax.from ? ax.from : t.start;
        const e = t.due ? t.due : ax.to;
        const w = Math.max(1.2, pc(e) - pc(s));
        return (
          <div key={t.key} className="gtt-r">
            <span className="nm"><b>{t.title}</b><small>{t.sec} · {t.due ? `~${md(t.due)} ${ddayText(today, t.due)}` : "기한 없음"}</small></span>
            <div className="gtt-tr">
              {ax.ticks.map((k) => <i key={k.day} className="gl" style={{ left: `${pc(k.day)}%` }} />)}
              <span className={`pl${t.due ? "" : " open"}`} style={{ left: `${pc(s)}%`, width: `${w}%` }} title={`${md(t.start)} ~ ${t.due ? md(t.due) : "기한 없음"} · ${t.pct}%`}>
                <i style={{ width: `${t.pct}%`, background: LIGHT_COLOR[t.light] }} />
                <em>{t.pct}%</em>
              </span>
              <i className="now" style={{ left: `${pc(today)}%` }} />
            </div>
            {side === "status" && <span className="st" style={{ color: LIGHT_COLOR[t.light] }}>{LIGHT_TEXT[t.light]}</span>}
            {side === "ask" && <span className={t.ask ? "ask" : "st muted"}>{t.ask ? `🙋 ${t.ask}` : LIGHT_TEXT[t.light]}</span>}
          </div>
        );
      })}
      <div className="gtt-lg"><span><i style={{ background: "#e3e7ee" }} />기간(시작~기한)</span><span><i style={{ background: "#15803d" }} />진행률(색 = 신호등)</span><span><i className="ln" />오늘</span><span>시작일 = 그 업무 카드가 처음 생긴 주</span></div>
    </div>
  );
}
