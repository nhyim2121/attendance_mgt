/** 주간업무일지 보기 두 가지 (2026-12-22, 중간 보고 시안 K·L을 주간업무 탭에 따로 적용). 훅 없음.
 *  - LightBoard: 신호등 보드 — 🔴 지연 / 🟠 주의 / 🟢 순조 / ✅ 끝남·보류 네 칸 (A4 가로 한 장)
 *  - MiniCards : 업무별 미니 카드 — 업무마다 작은 보고서 한 장씩 2열 (A4 세로) */
import { ddayText, LIGHT_SHORT, LIGHT_TEXT, type Light, md, sortTracks, type Track } from "@/lib/기타/midrep";
import type { WCard } from "@/lib/기타/weekly";

const COLS: [string, Light[]][] = [["🔴 지연", ["r"]], ["🟠 주의", ["o"]], ["🟢 순조", ["g"]], ["✅ 끝남 · ⏸ 보류", ["done", "hold"]]];
const count = (ts: Track[], l: Light) => ts.filter((t) => t.light === l).length;

export function LightStrip({ tracks }: { tracks: Track[] }) {
  return (
    <div className="wv-strip">
      <div><span>업무</span><b>{tracks.length}건</b></div>
      <div><span>🟢 순조</span><b className="g">{count(tracks, "g")}</b></div>
      <div><span>🟠 주의</span><b className="o">{count(tracks, "o")}</b></div>
      <div><span>🔴 지연</span><b className="r">{count(tracks, "r")}</b></div>
      <div><span>✅ 끝남 · ⏸ 보류</span><b className="k">{count(tracks, "done") + count(tracks, "hold")}</b></div>
    </div>
  );
}

export function LightBoard({ tracks, cards, today, head }: { tracks: Track[]; cards: WCard[]; today: string; head: React.ReactNode }) {
  const card = (id: string) => cards.find((c) => c.id === id);
  return (
    <div className="wv-paper land">
      {head}
      <LightStrip tracks={tracks} />
      <div className="wv-board">
        {COLS.map(([t, ls]) => {
          const list = sortTracks(tracks.filter((x) => ls.includes(x.light)));
          return (
            <div key={t} className={`wv-col ${ls[0]}`}>
              <h4><span>{t}</span><span>{list.length}</span></h4>
              {list.length ? list.map((x) => {
                const c = card(x.cardId);
                const last = c?.done.at(-1), nx = c?.next[0] ?? c?.plan[0];
                return (
                  <div key={x.key} className={`wv-kc ${x.light}`}>
                    <div className="t"><b>{x.title}</b><small>{x.due ? `~${md(x.due)} · ${ddayText(today, x.due)}` : ""}</small></div>
                    <div className="p"><span className="bar"><i style={{ width: `${x.pct}%` }} /></span><b>{x.pct}%</b></div>
                    <small className="sec">{x.sec}{c?.step ? ` · ${c.step}` : ""}</small>
                    {last && <p>✅ {last}</p>}
                    {nx && <p className="nx">→ {nx}</p>}
                    {c?.memo && <p className="mm">📝 {c.memo.split("\n")[0]}</p>}
                  </div>
                );
              }) : <p className="none">없음</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MiniCards({ tracks, cards, today, head }: { tracks: Track[]; cards: WCard[]; today: string; head: React.ReactNode }) {
  const card = (id: string) => cards.find((c) => c.id === id);
  return (
    <div className="wv-paper port">
      {head}
      <LightStrip tracks={tracks} />
      <div className="wv-grid">
        {sortTracks(tracks).map((x) => {
          const c = card(x.cardId);
          return (
            <div key={x.key} className={`wv-mc ${x.light}`}>
              <div className="hd"><span>{x.title}</span><small>{LIGHT_SHORT[x.light]}{x.due ? ` · ~${md(x.due)}` : ""}</small></div>
              <div className="bd">
                <div className="pr"><span className="bar"><i style={{ width: `${x.pct}%` }} /></span><b>{x.pct}%</b><small>{x.sec}{x.due ? ` · ${ddayText(today, x.due)}` : ""}</small></div>
                {c?.done.length ? <ul>{c.done.slice(0, 4).map((l, i) => <li key={i}>✅ {l}</li>)}</ul> : null}
                {(c?.next.length ? c.next : c?.plan ?? []).slice(0, 3).map((l, i) => <div key={i} className="nx">→ {l}</div>)}
                {c?.memo && <div className="mm">📝 {c.memo.split("\n")[0]}</div>}
                {!c?.done.length && !c?.next.length && !c?.plan.length && !c?.memo && <div className="muted">{LIGHT_TEXT[x.light]} · 적은 내용 없음</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
