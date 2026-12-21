"use client";
/** 공문서·우편물 대장 E안 (B 좌우 두 줄 + D 처리 흐름) 브라우저 부품. 말은 대장마다 FLOW[book] (lib/총무/mailBooks.ts):
 *  접수 진행 창(1 접수 정보 → 2 담당·기한 → 3 확인) · 왼쪽 수신(진행 막대·다음 단계 버튼·목록/보드) · 오른쪽 발송 · 회신끼리 노랗게 잇기. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { FLOW, type FlowBookKey, type FlowText, STAGES, type Stage } from "@/lib/총무/mailBooks";
import { assignDoc, moveDoc, receiveDoc } from "./actions";
import { AttachBtn, DeleteFile, DeleteMail } from "./forms";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.gif,.webp,.bmp,.tif,.tiff,.hwp,.hwpx,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.eml,.txt,.zip";
const md = (d: string) => `${+d.slice(5, 7)}.${+d.slice(8, 10)}`;
const kb = (n: number) => (n >= 1 << 20 ? `${(n / (1 << 20)).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`);

export interface DocFile { id: number; name: string; size: number }
export interface InItem {
  id: number; no: string; day: string; kind: string; party: string; refNo: string; title: string; owner: string; route: string; note: string;
  due: string | null; left: number | null; needReply: boolean; stage: Stage; assignedOn: string | null; startedOn: string | null; doneOn: string | null;
  files: DocFile[]; replies: { id: number; no: string; day: string }[]; edit: string; reply: string;
}
export interface OutItem { id: number; no: string; day: string; kind: string; party: string; title: string; route: string; note: string; refNo: string; replyOf: number | null; replyNo: string; files: DocFile[]; edit: string; cost: number | null; track: string }
export interface ReceiveValue { id?: number; no?: string; day: string; kind: string; party: string; refNo: string; title: string; owner: string; needReply: boolean; due: string; route: string; note: string }

// ---------------------------------------------------------------- 공문 접수 진행 창
export function ReceiveWizard({ book, v, kinds, staff, parties, nextNo, back, close }: {
  book: FlowBookKey; v: ReceiveValue; kinds: string[]; staff: { label: string; email: boolean }[]; parties: string[]; nextNo: string; back: string; close: string;
}) {
  const [r, action, pending] = useActionState(receiveDoc, null);
  const [w, setW] = useState(1);
  const [f, setF] = useState(v);
  const [notify, setNotify] = useState(false);
  const [round, setRound] = useState(0); // 파일 칸 비우기용
  const edit = !!v.id;
  // 접수가 되면 빈 칸으로 처음부터 (접수일·받은 방법은 그대로)
  useEffect(() => {
    if (!r?.ok || edit) return;
    setF((o) => ({ ...v, day: o.day, kind: o.kind }));
    setW(1); setNotify(false); setRound((n) => n + 1);
  }, [r, edit, v]);
  const set = (k: keyof ReceiveValue) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const hasMail = staff.find((s) => s.label === f.owner.trim())?.email ?? false;
  const t = FLOW[book];
  const steps = t.steps;
  return (
    <form action={action} className="md-wiz">
      {edit && <input type="hidden" name="id" value={v.id} />}
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="book" value={book} />
      <input type="hidden" name="needReply" value={f.needReply ? "1" : "0"} />
      <input type="hidden" name="notify" value={notify && hasMail ? "1" : "0"} />
      <div className="md-wiz-h">
        <h3>📥 {edit ? `${v.no} 고치기` : t.recvTitle}</h3>
        <div className="md-wsteps">{steps.map((s, i) => <button type="button" key={s} className={w === i + 1 ? "on" : w > i + 1 ? "ok" : ""} onClick={() => setW(i + 1)}>{i + 1}. {s}</button>)}</div>
        <span className="mut">{edit ? "" : `번호 ${nextNo} 으로 붙습니다`}</span>
        <Link className="md-btn sm g" href={close}>닫기 ✕</Link>
      </div>
      {r && <div className={`msg ${r.ok ? "ok" : "err"}`} style={{ margin: "10px 18px 0" }}>{r.ok ?? r.error}</div>}
      <div className="md-wiz-b">
        <div className="row end" hidden={w !== 1}>
          <label className="field">{t.dayIn}<input type="date" name="day" value={f.day} onChange={set("day")} required /></label>
          <label className="field">{t.kindIn}<select name="kind" value={f.kind} onChange={set("kind")}>{kinds.map((k) => <option key={k}>{k}</option>)}</select></label>
          <label className="field" style={{ flex: 1, minWidth: 180 }}>{t.partyIn}<input name="party" value={f.party} onChange={set("party")} list="md-parties" placeholder={t.partyHint} /></label>
          <label className="field" style={{ width: 170 }}>{t.refIn}<input name="refNo" value={f.refNo} onChange={set("refNo")} placeholder={t.refHint} /></label>
          <label className="field" style={{ flex: 2, minWidth: 260 }}>{t.titleIn}<input name="title" value={f.title} onChange={set("title")} placeholder={t.titleHint} /></label>
          <label className="field">{t.fileIn} <span className="muted">(여러 개)</span><input key={round} type="file" name="file" accept={ACCEPT} multiple /></label>
        </div>
        <div className="row end" hidden={w !== 2}>
          <label className="field" style={{ minWidth: 220 }}>{t.owner} (부서 이름)<input name="owner" value={f.owner} onChange={set("owner")} list="md-staff" placeholder={t.ownerHint} /></label>
          {t.reply && <label className="field">회신
            <select value={f.needReply ? "1" : "0"} onChange={(e) => setF({ ...f, needReply: e.target.value === "1" })}><option value="1">회신 필요</option><option value="0">참고만 (회신 없음)</option></select>
          </label>}
          {t.reply && f.needReply && <label className="field">회신 기한<input type="date" name="due" value={f.due} onChange={set("due")} /></label>}
          <label className="field" style={{ flex: 1, minWidth: 200 }}>전달 메모<input name="route" value={f.route} onChange={set("route")} placeholder="예: 현장 안전교육 때 공지" /></label>
          <label className="field" style={{ flex: 1, minWidth: 140 }}>메모<input name="note" value={f.note} onChange={set("note")} /></label>
          <label className="check" title={hasMail ? "" : "직원 명부에서 고른 사람에게만 보낼 수 있습니다"}>
            <input type="checkbox" checked={notify && hasMail} disabled={!hasMail} onChange={(e) => setNotify(e.target.checked)} /> {t.owner}에게 메일 알림
          </label>
        </div>
        {w === 2 && <p className="caption" style={{ margin: "8px 0 0" }}>{t.owner}을(를) 비워 두면 「{t.stage.접수}」 단계로 남고, 목록에서 [{t.assign}]로 나중에 정합니다.</p>}
        {w === 3 && (
          <table className="md-confirm"><tbody>
            <tr><th>번호</th><td className="no">{edit ? v.no : nextNo}</td><th>{t.dayIn}</th><td>{f.day} · {f.kind}</td></tr>
            <tr><th>{t.partyIn}</th><td>{f.party || "-"}{f.refNo ? ` (${f.refNo})` : ""}</td><th>{t.titleIn}</th><td><b>{f.title || "-"}</b></td></tr>
            <tr><th>{t.owner}</th><td>{f.owner || <span className="mut">아직 안 정함 → 「{t.stage.접수}」 단계</span>}{notify && hasMail ? " · 메일 알림" : ""}</td>
              <th>{t.reply ? "회신" : ""}</th><td>{t.reply ? (f.needReply ? `필요${f.due ? ` · 기한 ${f.due}` : ""}` : "참고만") : ""}</td></tr>
            {(f.route || f.note) && <tr><th>전달 메모</th><td>{f.route}</td><th>메모</th><td>{f.note}</td></tr>}
          </tbody></table>
        )}
      </div>
      <div className="md-wiz-f">
        {w > 1 && <button type="button" className="md-btn g" onClick={() => setW(w - 1)}>‹ 이전</button>}
        {w === 2 && !f.owner && <button type="button" className="md-btn g" onClick={() => setW(3)}>건너뛰기</button>}
        {w < 3 ? <button type="button" className="md-btn in" onClick={() => setW(w + 1)}>다음 ›</button>
          : <button className="md-btn in" disabled={pending}>{pending ? "저장 중…" : edit ? "고친 내용 저장" : `📥 ${t.recvDone}`}</button>}
      </div>
      <datalist id="md-staff">{staff.map((s) => <option key={s.label} value={s.label} />)}</datalist>
      <datalist id="md-parties">{parties.map((p) => <option key={p} value={p} />)}</datalist>
    </form>
  );
}

// ---------------------------------------------------------------- 진행 막대
function Flow({ x, t }: { x: InItem; t: FlowText }) {
  const cur = STAGES.indexOf(x.stage);
  const late = x.stage !== "완료" && x.left !== null && x.left < 0;
  const dates = [x.day, x.assignedOn, x.startedOn, x.doneOn];
  return (
    <div className="md-flow">
      {STAGES.map((s, i) => [
        i > 0 && <div key={`l${s}`} className={`ln${i <= cur ? " done" : ""}`} />,
        <div key={s} className={`st${i < cur || x.stage === "완료" ? " done" : i === cur ? ` cur${late ? " late" : ""}` : ""}`} title={dates[i] ? `${t.stage[s]} ${dates[i]}` : ""}>
          <i>{i < cur || x.stage === "완료" ? "✓" : ""}</i>{t.stage[s].replace(" 지정", "")}
        </div>,
      ])}
    </div>
  );
}

function Left({ x, t }: { x: InItem; t: FlowText }) {
  if (x.stage === "완료") return <span className="pill g">{t.stage.완료}</span>;
  if (!t.reply) return x.stage === "접수" ? <span className="pill o">{t.noOwner}</span> : null;
  if (!x.needReply) return <span className="pill n">참고만</span>;
  if (x.left === null) return x.stage === "접수" ? <span className="pill n">{t.noOwner}</span> : null;
  return <span className={`pill ${x.left < 0 ? "r" : x.left <= 3 ? "o" : "n"}`}>{x.left < 0 ? `${-x.left}일 지남` : x.left === 0 ? "오늘까지" : `D-${x.left}`}</span>;
}

/** 담당 정하기 (줄 안에서 펼침) */
function Assign({ x, t, staff, onDone }: { x: InItem; t: FlowText; staff: { label: string; email: boolean }[]; onDone: () => void }) {
  const router = useRouter();
  const [r, action, pending] = useActionState(async (p: { ok?: string; error?: string } | null, f: FormData) => {
    const res = await assignDoc(p, f);
    if (res?.ok) { router.refresh(); onDone(); }
    return res;
  }, null);
  const [owner, setOwner] = useState(x.owner);
  const [need, setNeed] = useState(x.needReply);
  const hasMail = staff.find((s) => s.label === owner.trim())?.email ?? false;
  return (
    <form action={action} className="md-assign" onClick={(e) => e.stopPropagation()}>
      <input type="hidden" name="id" value={x.id} />
      <input type="hidden" name="needReply" value={need ? "1" : "0"} />
      <label className="field" style={{ minWidth: 190 }}>{t.owner}<input name="owner" value={owner} onChange={(e) => setOwner(e.target.value)} list="md-staff" autoFocus placeholder="공사팀 김과장" /></label>
      {t.reply && <label className="field">회신<select value={need ? "1" : "0"} onChange={(e) => setNeed(e.target.value === "1")}><option value="1">필요</option><option value="0">참고만</option></select></label>}
      {t.reply && need && <label className="field">기한<input type="date" name="due" defaultValue={x.due ?? ""} /></label>}
      <label className="check"><input type="checkbox" name="notify" value="1" disabled={!hasMail} /> 메일 알림</label>
      <button className="md-btn sm in" disabled={pending}>{pending ? "…" : "정하기"}</button>
      <button type="button" className="md-btn sm g" onClick={onDone}>취소</button>
      {r?.error && <span className="red" style={{ fontSize: ".8rem" }}>{r.error}</span>}
    </form>
  );
}

function Files({ files }: { files: DocFile[] }) {
  return <>{files.map((a) => (
    <span key={a.id} className="md-file" onClick={(e) => e.stopPropagation()}>
      <a href={`/api/ga/file/${a.id}`} target="_blank" rel="noreferrer">📎 {a.name} <small>{kb(a.size)}</small></a><DeleteFile id={a.id} name={a.name} />
    </span>
  ))}</>;
}

// ---------------------------------------------------------------- 좌우 두 줄
export function DocLists({ book, ins, outs, staff, newOut, highlight }: { book: FlowBookKey; ins: InItem[]; outs: OutItem[]; staff: { label: string; email: boolean }[]; newOut: string; highlight: number }) {
  const router = useRouter();
  const t = FLOW[book];
  const [stage, setStage] = useState<Stage | "">("");
  const [view, setView] = useState<"list" | "board">("list");
  const [hl, setHl] = useState<number>(highlight); // 수신 id (그 회신들과 함께 노랗게)
  const [open, setOpen] = useState<number>(0);     // 담당 정하기 펼친 줄
  const [pending, start] = useTransition();
  const move = (id: number, s: Stage) => start(async () => { await moveDoc(id, s); router.refresh(); });
  const shown = stage ? ins.filter((x) => x.stage === stage) : ins;
  const count = (s: Stage) => ins.filter((x) => x.stage === s).length;
  const byMonth = <T extends { day: string }>(list: T[]) => {
    const g: [string, T[]][] = [];
    for (const x of list) { const k = x.day.slice(0, 7); const last = g[g.length - 1]; if (last && last[0] === k) last[1].push(x); else g.push([k, [x]]); }
    return g;
  };
  const relOut = (o: OutItem) => (o.replyOf ? o.replyOf : -1);
  const inHl = useMemo(() => new Set([hl]), [hl]);

  const inCard = (x: InItem) => (
    <div key={x.id} className={`md-item${inHl.has(x.id) ? " hl" : ""}`} id={`m${x.id}`} onClick={() => setHl(hl === x.id ? 0 : x.id)}>
      <div className="top"><span className="no">{x.no}</span><span className="mut">{md(x.day)} · {x.kind}</span><span className="sp" /><Left x={x} t={t} /></div>
      <div className="t">{x.title || "(제목 없음)"}</div>
      <div className="p">{x.party}{x.refNo ? ` · ${x.refNo}` : ""}{x.stage === "완료" && x.owner ? ` · 👤 ${x.owner}` : ""}{t.reply && !x.needReply && x.stage === "완료" ? " · 참고만" : ""}</div>
      <Flow x={x} t={t} />
      {x.stage !== "완료" && (
        <div className="act" onClick={(e) => e.stopPropagation()}>
          {x.owner ? <span className="who">👤 <b>{x.owner}</b>{x.stage === "담당" && x.assignedOn ? ` · ${md(x.assignedOn)} ${t.reply ? "전달" : "지정"}` : ""}{x.stage === "처리" && x.startedOn ? ` · ${md(x.startedOn)} ${t.reply ? "부터 처리 중" : "전달함"}` : ""}</span>
            : <span className="who">받은 지 {Math.max(0, Math.round((Date.now() - Date.parse(x.day)) / 864e5))}일</span>}
          {x.route && <span className="who">· {x.route}</span>}
          <span className="sp" />
          {x.stage === "접수" && <button type="button" className="md-btn sm in" onClick={() => setOpen(open === x.id ? 0 : x.id)}>{t.assign}</button>}
          {x.stage === "담당" && <button type="button" className="md-btn sm g" disabled={pending} onClick={() => move(x.id, "처리")}>{t.start}</button>}
          {t.reply && (x.stage === "담당" || x.stage === "처리") && x.needReply && <Link className="md-btn sm out" href={x.reply}>↪ 회신 쓰기</Link>}
          {(x.stage === "처리" || !x.needReply) && x.stage !== "접수" && <button type="button" className={`md-btn sm ${t.reply ? "g" : "in"}`} disabled={pending} onClick={() => move(x.id, "완료")}>{t.reply && x.needReply ? "✓ 회신 없이 완료" : t.done}</button>}
        </div>
      )}
      {open === x.id && <Assign x={x} t={t} staff={staff} onDone={() => setOpen(0)} />}
      {x.replies.map((r) => <div key={r.id} className="rel out">↪ 회신함: {r.no} ({md(r.day)})</div>)}
      {x.note && <div className="p">📝 {x.note}</div>}
      <div className="tools" onClick={(e) => e.stopPropagation()}>
        <Files files={x.files} /><AttachBtn id={x.id} />
        <span className="sp" />
        {x.stage !== "접수" && <button type="button" className="md-lnk" disabled={pending} title="한 단계 되돌리기" onClick={() => move(x.id, STAGES[STAGES.indexOf(x.stage) - 1])}>↶ 되돌리기</button>}
        {x.stage !== "접수" && x.stage !== "완료" && <button type="button" className="md-lnk" onClick={() => setOpen(open === x.id ? 0 : x.id)}>{t.owner} 바꾸기</button>}
        <Link className="md-lnk" href={x.edit}>고치기</Link>
        <DeleteMail id={x.id} no={x.no} />
      </div>
    </div>
  );

  return (
    <div className="md-grid">
      <div className="md-col in">
        <h2>{t.inHead} <span className="cnt">{ins.length}</span></h2>
        <div className="md-steps">
          <button type="button" className={!stage ? "on" : ""} onClick={() => setStage("")}>전체<span className="n">{ins.length}</span></button>
          {STAGES.map((s, i) => <button type="button" key={s} className={stage === s ? "on" : ""} onClick={() => setStage(stage === s ? "" : s)}>{i + 1}. {t.stage[s]}<span className="n">{count(s)}</span></button>)}
          <span className="seg2"><button type="button" className={view === "list" ? "on" : ""} onClick={() => setView("list")}>목록</button><button type="button" className={view === "board" ? "on" : ""} onClick={() => setView("board")}>보드</button></span>
        </div>
        {view === "list" ? (
          shown.length ? byMonth(shown).map(([k, list]) => [<div key={k} className="md-month">{+k.slice(5)}월</div>, ...list.map(inCard)])
            : <p className="md-empty">{ins.length ? `이 단계의 ${t.noun}이(가) 없습니다.` : t.emptyIn}</p>
        ) : (
          <div className="md-board">
            {STAGES.map((s, i) => (
              <div key={s} className="lane"><h3>{i + 1}. {t.stage[s]} <span className="n">{count(s)}</span></h3>
                {ins.filter((x) => x.stage === s).map((x) => (
                  <a key={x.id} className={`tk${s === "완료" ? " done" : x.left !== null && x.left < 0 ? " late" : ""}`} href={`#m${x.id}`} onClick={(e) => { e.preventDefault(); setView("list"); setHl(x.id); setTimeout(() => document.getElementById(`m${x.id}`)?.scrollIntoView({ block: "center" }), 50); }}>
                    <b className="no">{x.no.replace(/^\d+-(우편-)?/, "")}</b><span className="t">{x.title || x.party}</span>
                    <span className="f">{x.owner ? `👤 ${x.owner}` : x.party} <Left x={x} t={t} /></span>
                  </a>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="md-col out">
        <h2>{t.outHead} <span className="cnt">{outs.length}</span><Link className="md-btn sm" href={newOut}>＋ 발송</Link></h2>
        {outs.length ? byMonth(outs).map(([k, list]) => [<div key={k} className="md-month">{+k.slice(5)}월</div>, ...list.map((o) => (
          <div key={o.id} className={`md-out${relOut(o) === hl ? " hl" : ""}`} onClick={() => setHl(o.replyOf && hl !== o.replyOf ? o.replyOf : 0)}>
            <div><div className="no">{o.no}</div><div className="mut">{md(o.day)} · {o.kind}</div></div>
            <div><div className="t">{o.title || "(제목 없음)"}</div>
              <div className="p">→ {o.party}{o.route ? ` · ${o.route}` : ""}{o.refNo && !o.track ? ` · ${o.refNo}` : ""}
                {o.track && <> · <a href={o.track} target="_blank" rel="noreferrer" title="우체국 배송 조회" onClick={(e) => e.stopPropagation()}>{o.refNo} 🔎</a></>}
                {o.cost !== null && <> · <b>{o.cost.toLocaleString("ko-KR")}원</b></>}</div>
              {o.replyOf && <div className="rel in">↩ {o.replyNo} 에 대한 회신</div>}
              {o.note && <div className="p">📝 {o.note}</div>}
              <div className="tools" onClick={(e) => e.stopPropagation()}><Files files={o.files} /><AttachBtn id={o.id} /><span className="sp" /><Link className="md-lnk" href={o.edit}>고치기</Link><DeleteMail id={o.id} no={o.no} /></div>
            </div>
          </div>
        ))]) : <p className="md-empty">{t.emptyOut}</p>}
      </div>
    </div>
  );
}
