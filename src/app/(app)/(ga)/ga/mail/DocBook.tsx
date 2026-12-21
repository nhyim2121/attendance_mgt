/** 01 총무관리 › 문서관리 › 공문서 수발대장(/ga/mail)·우편물 관리대장(/ga/post) 공용 화면 (2026-12-21 시안 E = B 좌우 두 줄 + D 처리 흐름).
 *  왼쪽 수신: 접수 진행 창으로 적고 접수 → 담당 → 처리 → 완료 흐름을 탄다 (우편물: 도착 → 받는 사람 → 전달함 → 수령 확인).
 *  오른쪽 발송: 공문은 회사 문서번호(에쓰엔-2026-001)·회신 연결, 우편물은 등기번호(배송 조회)·요금. 말은 FLOW[book].
 *  주소: ?new=수신 (접수 진행 창) · ?send=1 (발송) · ?reply=<받은 id> (회신 발송) · ?edit=<id> · ?y= · ?q= */
import PageHead from "@/components/대시/PageHead";
import Link from "next/link";
import { Suspense } from "react";
import { hrefWith } from "@/components/Filters";
import { ParamSelect } from "@/components/ParamControls";
import { requireAdminPage } from "@/lib/auth";
import { loadEmployees } from "@/lib/store";
import * as mail from "@/lib/총무/mail";
import { epostUrl, FLOW, type FlowBookKey, MAIL_BOOKS } from "@/lib/총무/mailBooks";
import { addDays, daysBetween, todayKst } from "@/lib/time";
import { DocLists, type InItem, type OutItem, ReceiveWizard, type ReceiveValue } from "./DocParts";
import { ImportForm, MailForm, type MailFormValue, UndoImport } from "./forms";
import type { Sp } from "./MailBook";
import "../../../../ga-mail-doc.css";

export default async function DocBook({ book, searchParams }: { book: FlowBookKey; searchParams: Promise<Sp> }) {
  await requireAdminPage();
  const cfg = MAIL_BOOKS[book], t = FLOW[book], HREF = cfg.href;
  const sp = await searchParams;
  const today = todayKst(), thisYear = +today.slice(0, 4);
  const f = mail.readFilter(sp, thisYear, book);
  const [all, years, parties, files, cands, batches, emps] = await Promise.all([
    mail.loadMails(f.y, book), mail.mailYears(thisYear, book), mail.knownParties(book), mail.loadFiles("mail:"),
    t.reply ? mail.replyCandidates(book) : Promise.resolve([]), mail.importBatches(book), loadEmployees().catch(() => []),
  ]);
  const rows = mail.filterMails(all, { ...f, dir: "", kind: "" });
  const [nos, replies] = await Promise.all([
    mail.mailNos(all.flatMap((x) => (x.replyOf ? [x.replyOf] : []))),
    mail.repliesTo(all.filter((x) => x.dir === "수신").map((x) => x.id)),
  ]);
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const editId = Number(one("edit")) || 0;
  const found = editId ? await mail.loadMail(editId) : null;
  const editing = found?.book === book ? found : null;
  const replyId = Number(one("reply")) || 0;
  const replyTo = t.reply && !editing && replyId ? await mail.loadMail(replyId) : null;
  const panel: "in" | "out" | "" = editing ? (editing.dir === "수신" ? "in" : "out") : replyTo || one("send") ? "out" : one("new") ? "in" : "";
  const back = hrefWith(sp, HREF, { edit: null, reply: null, send: null, new: null });

  // 담당 고르기: '부서 이름' (재직자만). 메일 주소가 있는 사람만 알림 가능
  const staff = [...new Map(emps.filter((e) => !e.leaveDate || e.leaveDate >= today)
    .map((e) => [`${e.dept ? `${e.dept} ` : ""}${e.name}`, { label: `${e.dept ? `${e.dept} ` : ""}${e.name}`, email: !!e.email }])).values()];
  const fl = (id: number) => (files.get(mail.mailRef(id)) ?? []).map((a) => ({ id: a.id, name: a.fileName, size: a.size }));
  const ins: InItem[] = rows.filter((x) => x.dir === "수신").map((x) => ({
    id: x.id, no: mail.mailNo(x), day: x.day, kind: x.kind, party: x.party, refNo: x.refNo, title: x.title, owner: x.owner, route: x.route, note: x.note,
    due: x.due, left: x.due ? daysBetween(today, x.due) : null, needReply: x.needReply, stage: x.stage, assignedOn: x.assignedOn, startedOn: x.startedOn, doneOn: x.doneOn,
    files: fl(x.id), replies: (replies.get(x.id) ?? []).map((r) => ({ id: r.id, no: mail.mailNo(r), day: r.day })),
    edit: `${hrefWith(sp, HREF, { edit: String(x.id), reply: null, send: null, new: null })}#form`,
    reply: `${hrefWith(sp, HREF, { reply: String(x.id), edit: null, send: null, new: null })}#form`,
  }));
  const outs: OutItem[] = rows.filter((x) => x.dir === "발신").map((x) => ({
    id: x.id, no: mail.mailNo(x), day: x.day, kind: x.kind, party: x.party, title: x.title, route: x.route, note: x.note, refNo: x.refNo,
    replyOf: x.replyOf, replyNo: x.replyOf ? nos.get(x.replyOf) ?? "지운 문서" : "", files: fl(x.id), cost: x.cost, track: book === "post" ? epostUrl(x.kind, x.refNo) : "",
    edit: `${hrefWith(sp, HREF, { edit: String(x.id), reply: null, send: null, new: null })}#form`,
  }));

  // 요약 (올해 전체 기준, 찾기와 무관)
  const ym = today.slice(0, 7);
  const insAll = all.filter((x) => x.dir === "수신");
  const openIn = insAll.filter((x) => x.stage !== "완료");
  const late = openIn.filter((x) => x.needReply && x.due && x.due < today).length;
  const soon = openIn.filter((x) => x.needReply && x.due && x.due >= today && x.due <= addDays(today, 3)).length;
  const lastSeq = (dir: mail.Dir) => Math.max(0, ...all.filter((x) => x.dir === dir && x.year === thisYear).map((x) => x.seq));
  const nextNo = f.y === thisYear ? mail.mailNo({ book, year: thisYear, dir: "수신", seq: lastSeq("수신") + 1 }) : "자동 번호";

  const recvValue: ReceiveValue = editing?.dir === "수신"
    ? { id: editing.id, no: mail.mailNo(editing), day: editing.day, kind: editing.kind, party: editing.party, refNo: editing.refNo, title: editing.title,
      owner: editing.owner, needReply: editing.needReply, due: editing.due ?? "", route: editing.route, note: editing.note }
    : { day: today, kind: cfg.kinds[0], party: "", refNo: "", title: "", owner: "", needReply: t.reply, due: "", route: "", note: "" };
  const sendValue: MailFormValue = editing?.dir === "발신"
    ? { id: editing.id, no: mail.mailNo(editing), dir: "발신", day: editing.day, kind: editing.kind, party: editing.party, title: editing.title, refNo: editing.refNo,
      route: editing.route, status: "완료", due: "", note: editing.note, replyOf: editing.replyOf ? String(editing.replyOf) : "", cost: editing.cost === null ? "" : String(editing.cost), pages: "" }
    : { dir: "발신", day: today, kind: cfg.kinds[0], party: replyTo?.party ?? "", title: replyTo ? `[회신] ${replyTo.title}` : "", refNo: "",
      route: "", status: "완료", due: "", note: "", replyOf: replyTo ? String(replyTo.id) : "", cost: "", pages: "" };
  const qs = new URLSearchParams([["book", book], ...Object.entries(sp).filter(([k, v]) => typeof v === "string" && !["edit", "copy", "book", "reply", "send", "new"].includes(k))] as [string, string][]).toString();

  return (
    <div className="md">
      <PageHead href={HREF} desc={<>{t.desc} (번호 예: {mail.mailNo({ book, year: f.y, dir: "수신", seq: 1 })} · {mail.mailNo({ book, year: f.y, dir: "발신", seq: 1 })})</>}>
        <Link className="md-btn in" href={`${hrefWith(sp, HREF, { new: "수신", edit: null, reply: null, send: null })}#form`}>{t.recvBtn}</Link>
        <Link className="md-btn out" href={`${hrefWith(sp, HREF, { send: "1", edit: null, reply: null, new: null })}#form`}>{t.sendBtn}</Link>
      </PageHead>

      <div className="md-chips">
        <span className="chip">📥 이번 달 {book === "post" ? "도착" : "접수"} <b>{insAll.filter((x) => x.day.startsWith(ym)).length}건</b></span>
        <span className="chip">📤 이번 달 발송 <b>{all.filter((x) => x.dir === "발신" && x.day.startsWith(ym)).length}건</b></span>
        <span className="chip">👤 {t.owner} 안 정함 <b className={openIn.some((x) => x.stage === "접수") ? "o" : ""}>{openIn.filter((x) => x.stage === "접수").length}건</b></span>
        <span className="chip">⏳ {book === "post" ? "수령 확인 전" : "처리 중"} <b>{openIn.length}건</b></span>
        {t.reply ? <span className="chip">⏰ 회신 기한 지남 <b className={late ? "r" : ""}>{late}건</b> · 3일 안 <b className={soon ? "o" : ""}>{soon}건</b></span>
          : <span className="chip">💌 {f.y}년 발송 요금 <b>{all.reduce((a, x) => a + (x.dir === "발신" ? x.cost ?? 0 : 0), 0).toLocaleString("ko-KR")}원</b></span>}
        <span className="sp" />
        <Suspense><ParamSelect name="y" label="" value={String(f.y)} options={years.map((y) => [String(y), `${y}년`])} /></Suspense>
        <form className="md-q" action={HREF}>
          {Object.entries(sp).filter(([k, v]) => typeof v === "string" && ["y"].includes(k)).map(([k, v]) => <input key={k} type="hidden" name={k} value={v as string} />)}
          <input type="search" name="q" defaultValue={f.q} placeholder={`🔎 ${t.partyIn}·${t.titleIn}·번호·${t.owner} 찾기`} />
        </form>
        <a className="md-btn g sm" href={`/api/ga/mail-export?${qs}`}>⬇ 엑셀</a>
      </div>

      <div id="form">
        {panel === "in" && <ReceiveWizard book={book} key={editing?.id ?? "new"} v={recvValue} kinds={cfg.kinds} staff={staff} parties={parties} nextNo={nextNo} back={back} close={back} />}
        {panel === "out" && (
          <div className="md-send">
            <div className="md-send-h"><h3>📤 {editing ? `${mail.mailNo(editing)} 고치기` : replyTo ? `${mail.mailNo(replyTo)} 에 회신 발송` : t.sendTitle}</h3>
              {!editing && f.y === thisYear && <span className="mut">번호 {mail.mailNo({ book, year: thisYear, dir: "발신", seq: lastSeq("발신") + 1 })} 로 붙습니다</span>}
              <Link className="md-btn sm g" href={back}>닫기 ✕</Link></div>
            <MailForm book={book} fixedDir="발신" key={editing?.id ?? `s${replyTo?.id ?? 0}`} parties={parties} back={back} v={sendValue}
              replies={cands.filter((c) => c.id !== editing?.id).map((c) => ({ id: c.id, no: mail.mailNo(c), party: c.party, title: c.title, open: c.status === "처리 중" }))} />
          </div>
        )}
      </div>
      {f.q && <p className="caption">「{f.q}」 찾은 결과 {rows.length}건 · <Link href={hrefWith(sp, HREF, { q: null })}>모두 보기</Link></p>}

      <DocLists book={book} ins={ins} outs={outs} staff={staff} highlight={replyTo?.id ?? 0}
        newOut={`${hrefWith(sp, HREF, { send: "1", edit: null, reply: null, new: null })}#form`} />

      <details className="fold" style={{ marginTop: 16 }}>
        <summary>예전 엑셀 대장 가져오기</summary>
        <div style={{ marginTop: 10 }}>
          <p className="caption">지금까지 엑셀로 쓰던 {cfg.title}을(를) 올리면 머리글(날짜·구분·발신처·수신처·제목·{cfg.refLabel}·비고 등)을 보고 칸을 맞춰 넣습니다. 가져온 받은 {t.noun}은(는) 「{t.stage.완료}」로 들어갑니다.</p>
          <ImportForm book={book} />
          {batches.length > 0 && (
            <table className="tbl" style={{ marginTop: 12 }}><thead><tr><th>가져온 파일</th><th /></tr></thead>
              <tbody>{batches.map((b) => <tr key={b.batch}><td>{b.batch}</td><td><UndoImport batch={b.batch} n={b.n} /></td></tr>)}</tbody></table>
          )}
        </div>
      </details>
    </div>
  );
}
