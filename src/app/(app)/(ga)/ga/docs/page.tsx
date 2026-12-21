/** 01 총무관리 › 문서관리 홈 (2026-12-21): 공문서 수발대장·우편물 관리대장·팩스 관리대장을 한눈에.
 *  요약 칩 · 대장 카드 3개(올해·이번 달 받음/보냄, 처리 중, 마지막 기록, 바로 적기) · 회신 기한 · 처리 중 · 최근 기록 · 월별 수발 · 자주 오가는 곳. 관리자만. */
import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { type DocLine, loadDocsHome } from "@/lib/총무/docsHome";
import { BOOK_KEYS, type BookKey, MAIL_BOOKS } from "@/lib/총무/mailBooks";
import "../../../../ga-docs.css";

export const metadata = { title: "문서관리 · 총무관리 · 통합관리시스템" };

const ICON: Record<BookKey, string> = { doc: "📨", post: "📮", fax: "📠" };
const SHORT: Record<BookKey, string> = { doc: "공문", post: "우편", fax: "팩스" };
const won = (n: number) => n.toLocaleString("ko-KR");
const md = (d: string) => `${+d.slice(5, 7)}.${+d.slice(8, 10)}`;

function Left({ x }: { x: DocLine }) {
  if (x.left === null) return <span className="pill n">기한 없음</span>;
  return <span className={`pill ${x.left < 0 ? "r" : x.left <= 3 ? "o" : "n"}`}>{x.left < 0 ? `${-x.left}일 지남` : x.left === 0 ? "오늘" : `D-${x.left}`}</span>;
}
function Row({ x, right }: { x: DocLine; right?: React.ReactNode }) {
  return (
    <li><Link href={x.href}>
      <span className={`bk ${x.book}`}>{SHORT[x.book]}</span>
      <span className={`dr ${x.dir === "수신" ? "in" : "out"}`}>{x.dir === "수신" ? "받음" : "보냄"}</span>
      <span className="tx"><b>{x.party || "-"}</b> {x.title}<small>{x.no} · {md(x.day)}</small></span>
      <span className="w">{right}</span>
    </Link></li>
  );
}

export default async function Page() {
  await requireAdminPage();
  const d = await loadDocsHome();
  const sum = (f: (b: (typeof d.books)[number]) => number) => d.books.reduce((t, b) => t + f(b), 0);
  const late = d.due.filter((x) => x.left !== null && x.left < 0).length;
  const soon = d.due.filter((x) => x.left !== null && x.left >= 0 && x.left <= 3).length;
  const post = d.books.find((b) => b.key === "post")!;
  const fax = d.books.find((b) => b.key === "fax")!;
  const max = Math.max(1, ...d.months.map((m) => BOOK_KEYS.reduce((t, b) => t + m.by[b].in + m.by[b].out, 0)));
  const empty = sum((b) => b.yIn + b.yOut) === 0 && !d.recent.length;

  return (
    <div className="gd">
      <div className="gd-hd">
        <div><small>01 총무관리 › 문서관리</small><h1>문서관리</h1></div>
        <span className="pill b">{d.today.replaceAll("-", ".")}</span>
        <div className="sp" />
        {BOOK_KEYS.map((k) => <Link key={k} className="gd-btn g" href={MAIL_BOOKS[k].href}>{ICON[k]} {MAIL_BOOKS[k].title}</Link>)}
        <Link className="gd-btn" href="/ga/mail?new=수신#form">＋ 공문 접수</Link>
      </div>

      <div className="gd-chips">
        <span className="chip">📥 이번 달 받음 <b>{sum((b) => b.mIn)}건</b></span>
        <span className="chip">📤 이번 달 보냄 <b>{sum((b) => b.mOut)}건</b></span>
        <span className="chip">⏳ 처리 중 <b className={d.due.length + d.open.length ? "o" : ""}>{d.due.length + d.open.length}건</b></span>
        <span className="chip">⏰ 회신 기한 지남 <b className={late ? "r" : ""}>{late}건</b> · 3일 안 <b className={soon ? "o" : ""}>{soon}건</b></span>
        <span className="chip">💌 {d.year} 우편 요금 <b>{won(post.cost)}원</b></span>
        <span className="chip">📠 {d.year} 팩스 <b>{won(fax.pages)}장</b></span>
      </div>

      {empty && <p className="gd-empty">아직 적은 문서가 없어요. 아래 대장 카드의 <b>＋ 받음</b> · <b>＋ 보냄</b>으로 첫 줄을 적으면 이 화면에 모여 보입니다.</p>}

      <div className="gd-books">
        {d.books.map((b) => (
          <div key={b.key} className={`gd-book ${b.key}`}>
            <div className="h"><span className="ic">{ICON[b.key]}</span><div><h2><Link href={b.href}>{b.title}</Link></h2><small>{MAIL_BOOKS[b.key].desc}</small></div></div>
            <div className="nums">
              <div><small>{d.year}년 받음</small><b>{b.yIn}</b></div>
              <div><small>{d.year}년 보냄</small><b>{b.yOut}</b></div>
              <div><small>이번 달</small><b>{b.mIn}<i>/</i>{b.mOut}</b></div>
              <div><small>처리 중</small><b className={b.late ? "r" : b.open ? "o" : ""}>{b.open}</b></div>
            </div>
            <p className="last">{b.last ? <>마지막: <Link href={b.last.href}>{b.last.no} · {b.last.party || b.last.title}</Link> ({md(b.last.day)})</> : "아직 기록이 없어요."}</p>
            <div className="acts">
              <Link className="gd-btn" href={`${b.href}?new=수신#form`}>＋ 받음</Link>
              <Link className="gd-btn g" href={`${b.href}?new=발신#form`}>＋ 보냄</Link>
              <Link className="more" href={b.href}>대장 열기 ›</Link>
            </div>
          </div>
        ))}
      </div>

      <div className="gd-row">
        <div className="gd-box"><h3>⏰ 회신·처리 기한 <span className="pill n">{d.due.length}</span></h3>
          {d.due.length ? <ul className="gd-list">{d.due.slice(0, 8).map((x) => <Row key={x.id} x={x} right={<Left x={x} />} />)}</ul> : <p className="tip">기한이 걸린 문서가 없어요.</p>}
        </div>
        <div className="gd-box"><h3>⏳ 처리 중 (기한 없음) <span className="pill n">{d.open.length}</span></h3>
          {d.open.length ? <ul className="gd-list">{d.open.slice(0, 8).map((x) => <Row key={x.id} x={x} right={<span className="pill o">{x.left === null ? `${md(x.day)}부터` : ""}</span>} />)}</ul> : <p className="tip">처리 중인 문서가 없어요.</p>}
        </div>
        <div className="gd-box"><h3>🕘 최근 기록</h3>
          {d.recent.length ? <ul className="gd-list">{d.recent.map((x) => <Row key={x.id} x={x} right={<span className={`pill ${x.status === "처리 중" ? "o" : "g"}`}>{x.status}</span>} />)}</ul> : <p className="tip">아직 기록이 없어요.</p>}
        </div>
      </div>

      <div className="gd-row two">
        <div className="gd-box"><h3>📊 월별 수발 (최근 12달) <span className="leg">{BOOK_KEYS.map((k) => <span key={k}><i className={k} />{SHORT[k]}</span>)}</span></h3>
          <div className="gd-bars">
            {d.months.map((m) => {
              const tot = BOOK_KEYS.reduce((t, b) => t + m.by[b].in + m.by[b].out, 0);
              return (
                <div key={m.k} className={`col${m.k === d.today.slice(0, 7) ? " now" : ""}`} title={BOOK_KEYS.map((b) => `${SHORT[b]} 받음 ${m.by[b].in} · 보냄 ${m.by[b].out}`).join("\n")}>
                  <span className="n">{tot || ""}</span>
                  <div className="stk">{BOOK_KEYS.map((b) => { const v = m.by[b].in + m.by[b].out; return v ? <i key={b} className={b} style={{ height: `${(v / max) * 100}%` }} /> : null; })}</div>
                  <small>{m.label}</small>
                </div>
              );
            })}
          </div>
        </div>
        <div className="gd-box"><h3>🏢 자주 오가는 곳 (1년)</h3>
          {d.parties.length ? <ul className="gd-par">{d.parties.map((p) => <li key={p.name}><Link href={`${MAIL_BOOKS[p.books[0]].href}?q=${encodeURIComponent(p.name)}`}>{p.name}</Link><span>{p.books.map((b) => <span key={b} className={`bk ${b}`}>{SHORT[b]}</span>)}</span><b>{p.n}건</b></li>)}</ul> : <p className="tip">아직 기록이 없어요.</p>}
          <p className="tip" style={{ marginTop: 12 }}>준비 중: 문서번호 발번 · 보존·폐기 대장 · 문서중앙화(폴더 규칙)</p>
        </div>
      </div>
    </div>
  );
}
