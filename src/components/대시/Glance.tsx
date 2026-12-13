/** 전체 홈 오른쪽 '영역별 한눈에' (2026-12-13): 인사노무 · 총무 · 환경안전보건 · 인증 · 기타 대시보드를 숫자 몇 개로 줄여 세로로 쌓는다.
 *  카드를 누르면 그 영역 대시보드로. 볼 수 있는 영역만 (menuFor). */
import Link from "next/link";

export interface GlanceStat { label: string; n: number | string; unit?: string; warn?: boolean; href?: string }
export interface GlanceArea { key: string; label: string; en: string; color: string; href: string; stats: GlanceStat[]; note?: { text: string; href: string; tone?: "r" | "o" | "" } }

export default function Glance({ areas }: { areas: GlanceArea[] }) {
  return (
    <div className="gl">
      <h2 className="gl-h">영역별 한눈에 <small>누르면 대시보드</small></h2>
      {areas.map((a) => (
        <section key={a.key} className="gl-card" style={{ ["--c" as string]: a.color }}>
          <Link href={a.href} className="gl-t"><b>{a.label}</b><em>{a.en}</em><span>대시보드 ›</span></Link>
          <div className="gl-s">
            {a.stats.map((s) => {
              const body = <><small>{s.label}</small><b>{s.n}<i>{s.unit}</i></b></>;
              return s.href ? <Link key={s.label} href={s.href} className={s.warn ? "w" : ""}>{body}</Link> : <div key={s.label} className={s.warn ? "w" : ""}>{body}</div>;
            })}
          </div>
          {a.note && <Link href={a.note.href} className={`gl-n ${a.note.tone ?? ""}`}>{a.note.text}</Link>}
        </section>
      ))}
    </div>
  );
}
