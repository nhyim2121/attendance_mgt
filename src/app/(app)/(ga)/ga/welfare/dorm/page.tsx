/** 01 총무관리 › 복리후생 › 기숙사·사택 (2026-12-17 시안 E 적용): 대장 'dorm'(한 줄 = 방·계약 하나)을 호실·침대 배치도로.
 *  입력·고치기는 대장 화면(/ga/b/dorm). 관리자만. */
import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { addDays, todayKst } from "@/lib/time";
import { loadRooms } from "@/lib/총무/welfare";
import "../../../../../ga-welfare.css";

export const metadata = { title: "기숙사·사택 · 복리후생 · 총무관리 · 통합관리시스템" };
const won = (n: number) => n.toLocaleString("ko-KR");
const left = (today: string, d: string) => Math.round((Date.parse(d) - Date.parse(today)) / 864e5);

export default async function Page() {
  await requireAdminPage();
  const today = todayKst();
  const rooms = await loadRooms();
  const open = rooms.filter((r) => r.open), closed = rooms.filter((r) => !r.open);
  const beds = open.reduce((t, r) => t + r.beds, 0), ppl = open.reduce((t, r) => t + r.who.length, 0);
  const month = open.reduce((t, r) => t + r.rent + r.mgmt, 0);
  const next = open.filter((r) => r.end).sort((a, b) => a.end.localeCompare(b.end))[0];

  return (
    <div className="gw">
      <div className="gw-top">
        <div><small>01 총무관리 › 복리후생</small><h1>🏠 기숙사·사택</h1></div>
        <span className="sp" />
        <Link className="gw-btn g" href="/ga/welfare">복리후생 홈</Link>
        <Link className="gw-btn g" href="/ga/b/dorm">표로 고치기·엑셀</Link>
        <Link className="gw-btn" href="/ga/b/dorm#add">+ 방·계약 등록</Link>
      </div>
      <div className="gw-kpis">
        <div className="gw-card kpi"><b>방</b><span>{open.length}</span><small>곳 · 침대 {beds}</small></div>
        <div className="gw-card kpi"><b>입주</b><span>{ppl}</span><small>명 · 빈 침대 {beds - ppl}</small></div>
        <div className="gw-card kpi"><b>월 비용</b><span>{month ? won(Math.round(month / 10000)) : "-"}</span><small>{month ? "만원 (월세 + 관리비)" : "월세·관리비를 넣으면 계산"}</small></div>
        <div className="gw-card kpi"><b>다음 계약 만료</b><span>{next ? `D-${left(today, next.end)}` : "-"}</span><small>{next ? `${next.room} · ${next.end}` : ""}</small></div>
      </div>

      {open.length ? (
        <div className="gw-rooms">
          {open.map((r) => {
            const warn = r.end && r.end <= addDays(today, 60);
            const empty = Math.max(0, r.beds - r.who.length);
            return (
              <Link key={r.id} href={`/ga/b/dorm?edit=${r.id}`} className={`gw-room${warn ? " warn" : ""}`}>
                <h4>{r.room}<span className={`pill ${warn ? "p-w" : "p-g"}`}>{warn ? `만료 D-${left(today, r.end)}` : r.kind || "계약"}</span></h4>
                <div className="bed">{r.who.map((w) => <span key={w}>{w}</span>)}{Array.from({ length: empty }, (_, i) => <span key={`e${i}`} className="e">빈 침대</span>)}{!r.beds && <span className="e">정원 미입력</span>}</div>
                <small>{[r.rent ? `월세 ${won(r.rent / 10000)}만` : "", r.mgmt ? `관리비 ${won(r.mgmt / 10000)}만` : "", r.deposit ? `보증금 ${won(r.deposit / 10000)}만` : "", r.end ? `계약 ~${r.end}` : ""].filter(Boolean).join(" · ") || "계약 내용 미입력"}</small>
                {r.addr && <small className="addr">{r.addr}</small>}
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="gw-card gw-emptybox">
          <b>아직 등록된 기숙사·사택이 없습니다</b>
          <p>방(계약) 하나를 한 줄로 등록하면 여기 배치도로 나옵니다. 입주자는 한 줄에 한 명씩 적고, 정원(침대 수)을 넣으면 빈 침대가 보입니다.</p>
          <p className="gw-note">원본 자료: X:\관리팀\1. 총무\2. 복리 및 후생\2-2. 기숙사 (사택및기숙사운영대장.xlsx · 입주 서약서 · 규정) — 엑셀은 대장 화면의 &lsquo;엑셀 가져오기&rsquo;로 한 번에 넣을 수 있습니다.</p>
          <Link className="gw-btn" href="/ga/b/dorm#add">+ 방·계약 등록</Link>
        </div>
      )}

      {closed.length > 0 && (
        <div className="gw-card" style={{ marginTop: 14 }}><h3>계약 끝난 방 <small>{closed.length}곳</small></h3>
          <table className="gw-t"><tbody>{closed.map((r) => (
            <tr key={r.id}><td><Link href={`/ga/b/dorm?edit=${r.id}`}><b>{r.room}</b></Link></td><td>{r.start} ~ {r.end}</td><td className="m">{r.who.join(", ")}</td></tr>
          ))}</tbody></table></div>
      )}
    </div>
  );
}
