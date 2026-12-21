"use server";
import { requirePerm } from "@/lib/auth";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import * as mail from "@/lib/총무/mail";
import { readRaw } from "@/lib/excel";
import { parseLedger } from "@/lib/총무/mailImport";
import { type BookKey, FLOW, isBookKey, isFlowBook, MAIL_BOOKS } from "@/lib/총무/mailBooks";
import { isDateStr, nowKst } from "@/lib/time";
import { friendlyError, loadMailConfig, sendMail } from "@/lib/mailer";
import { loadEmployees } from "@/lib/store";

type Res = { ok?: string; error?: string } | null;
const MAX = 20 * 1024 * 1024;
const OK_EXT = /\.(pdf|png|jpe?g|gif|webp|bmp|tiff?|hwpx?|docx?|xlsx?|pptx?|eml|txt|zip)$/i;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const filesOf = (f: FormData) => f.getAll("file").filter((x): x is File => x instanceof File && x.size > 0);

function badFiles(files: File[]): string | null {
  const bad = files.filter((x) => x.size > MAX || !OK_EXT.test(x.name)).map((x) => x.name);
  return bad.length ? `20MB 이하의 PDF·이미지·한글·오피스 파일만 올릴 수 있습니다: ${bad.join(", ")}` : null;
}
async function saveFiles(id: number, files: File[]) {
  for (const x of files) await mail.addFile(mail.mailRef(id), x.name, x.type || "application/octet-stream", new Uint8Array(await x.arrayBuffer()));
}

const bookOf = (f: FormData): BookKey => { const b = str(f, "book"); return isBookKey(b) ? b : "doc"; };

function readInput(f: FormData): mail.MailInput | string {
  const book = bookOf(f), cfg = MAIL_BOOKS[book];
  const dir = str(f, "dir") as mail.Dir;
  if (!mail.DIRS.includes(dir)) return "수신/발신을 골라 주세요.";
  const day = str(f, "day"), due = str(f, "due");
  if (!isDateStr(day)) return "날짜를 확인해 주세요.";
  if (due && !isDateStr(due)) return "기한 날짜를 확인해 주세요.";
  const party = str(f, "party"), title = str(f, "title");
  const cost = cfg.cost ? str(f, "cost").replace(/[^\d]/g, "") : "";
  const pages = cfg.pages ? str(f, "pages").replace(/[^\d]/g, "") : "";
  const kind = cfg.kinds.includes(str(f, "kind")) ? str(f, "kind") : cfg.kinds[0];
  if (!party && !title) return "상대처나 제목 중 하나는 적어 주세요.";
  return {
    book, dir, day, kind, party, title, refNo: str(f, "refNo"), route: str(f, "route"),
    status: str(f, "status") === "처리 중" ? "처리 중" : "완료", due: cfg.reply && due ? due : null, note: str(f, "note"),
    replyOf: cfg.reply ? Number(str(f, "replyOf")) || null : null, cost: cost ? +cost : null, pages: pages ? +pages : null,
  };
}

/** 새로 적기 / 고치기 (id가 있으면 고친 뒤 목록으로) */
export async function saveMail(_prev: Res, f: FormData): Promise<Res> {
  await requirePerm("update");
  await requireAdmin();
  const m = readInput(f);
  if (typeof m === "string") return { error: m };
  const files = filesOf(f);
  const bad = badFiles(files);
  if (bad) return { error: bad };
  const id = Number(f.get("id") || 0);
  const saved = id ? await mail.updateMail(id, m) : await mail.addMail(m);
  await saveFiles(saved.id, files);
  revalidatePath("/ga", "layout");
  if (id) redirect(String(f.get("back") || MAIL_BOOKS[m.book].href));
  return { ok: `${mail.mailNo(saved)} 로 적었습니다.${files.length ? ` (첨부 ${files.length}개)` : ""}` };
}

/** 줄마다 붙이는 첨부 */
export async function attachMail(_prev: Res, f: FormData): Promise<Res> {
  await requirePerm("update");
  await requireAdmin();
  const id = Number(f.get("id"));
  const files = filesOf(f);
  if (!id || !files.length) return { error: "파일을 골라 주세요." };
  const bad = badFiles(files);
  if (bad) return { error: bad };
  await saveFiles(id, files);
  revalidatePath("/ga", "layout");
  return { ok: "첨부했습니다." };
}

export async function toggleMailStatus(id: number, status: string): Promise<void> {
  await requirePerm("update");
  await requireAdmin();
  await mail.setMailStatus(id, status === "처리 중" ? "완료" : "처리 중");
  revalidatePath("/ga", "layout");
}

export async function removeMail(id: number): Promise<void> {
  await requirePerm("delete");
  await requireAdmin();
  await mail.deleteMail(id);
  revalidatePath("/ga", "layout");
}

export async function removeFile(id: number): Promise<void> {
  await requirePerm("delete");
  await requireAdmin();
  await mail.deleteFile(id);
  revalidatePath("/ga", "layout");
}

/** 예전 엑셀 대장 가져오기 */
export async function importLedger(_prev: Res, f: FormData): Promise<Res> {
  await requirePerm("create");
  await requireAdmin();
  const file = filesOf(f)[0];
  if (!file) return { error: "엑셀 파일을 골라 주세요." };
  if (!/\.(xlsx?|csv)$/i.test(file.name)) return { error: "엑셀(.xlsx·.xls)이나 CSV 파일만 가져올 수 있습니다." };
  const dir = str(f, "dir") === "발신" ? "발신" : "수신";
  const book = bookOf(f);
  const sheets = readRaw(new Uint8Array(await file.arrayBuffer()), file.name);
  const rows = [], cols = new Set<string>();
  let skipped = 0;
  for (const [, grid] of sheets) {
    const r = parseLedger(grid, dir, book);
    rows.push(...r.rows); skipped += r.skipped; r.columns.forEach((c) => cols.add(c));
  }
  if (!rows.length) return { error: "날짜 칸이 있는 대장 표를 찾지 못했습니다. 첫 줄(머리글)에 '날짜'·'제목'·'발신처' 같은 칸 이름이 있는지 확인해 주세요." };
  const batch = `${nowKst().slice(0, 16)} ${file.name}`;
  const n = await mail.importMails(rows, batch);
  revalidatePath("/ga", "layout");
  return { ok: `${n}건을 가져왔습니다 (읽은 칸: ${[...cols].join(", ")})${skipped ? ` · 날짜를 못 읽어 건너뛴 줄 ${skipped}개` : ""}. 잘못 들어왔으면 아래에서 되돌릴 수 있습니다.` };
}

export async function undoLedger(batch: string): Promise<void> {
  await requirePerm("update");
  await requireAdmin();
  await mail.undoImport(batch);
  revalidatePath("/ga", "layout");
}

// ---------------------------------------------------------------- 공문서 수발대장: 받은 공문 처리 흐름 (E안)
/** 담당자 메일 알림. 담당 칸의 마지막 낱말(이름)로 직원 명부의 메일 주소를 찾는다. 실패해도 접수는 그대로. */
async function notifyOwner(m: mail.Mail, owner: string): Promise<string> {
  const cfg = loadMailConfig();
  if (!cfg) return " (메일 설정이 없어 알림은 못 보냈습니다)";
  const name = owner.trim().split(/\s+/).pop() ?? "";
  const emps = await loadEmployees().catch(() => []);
  const to = emps.filter((e) => e.name === name && e.email && !e.leaveDate).map((e) => e.email);
  if (!to.length) return ` (${name || "담당자"} 메일 주소가 직원 명부에 없어 알림은 못 보냈습니다)`;
  const no = mail.mailNo(m);
  const ft = FLOW[isFlowBook(m.book) ? m.book : "doc"];
  const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const rows: [string, string][] = [["번호", no], [ft.dayIn, m.day], [ft.partyIn, m.party], [ft.refIn, m.refNo], [ft.titleIn, m.title],
    ...(ft.reply ? [["회신", m.needReply ? (m.due ? `필요 · 기한 ${m.due}` : "필요") : "참고만 (회신 없음)"] as [string, string]] : []), ["전달 메모", m.route]];
  const html = `<div style="font-family:'Malgun Gothic',sans-serif;font-size:14px;color:#17213a"><p><b>${esc(owner)}</b>님, ${ft.mailIntro}</p>
    <table style="border-collapse:collapse">${rows.filter(([, v]) => v).map(([k, v]) => `<tr><th style="text-align:left;padding:4px 12px 4px 0;color:#667085">${k}</th><td style="padding:4px 0">${esc(v)}</td></tr>`).join("")}</table>
    <p style="color:#667085">스캔본은 통합관리시스템 › 총무관리 › 문서관리 › ${MAIL_BOOKS[m.book].title}에서 볼 수 있습니다.</p></div>`;
  const text = rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n");
  try {
    await sendMail(cfg, `${ft.mailSubject} ${m.party} · ${m.title}`.slice(0, 120), html, text, to, []);
    return ` · ${name}님께 메일 알림을 보냈습니다`;
  } catch (e) {
    return ` (메일 알림 실패: ${friendlyError(e)})`;
  }
}

/** 공문 접수 진행 창: 새로 접수 / 고치기. 담당을 적으면 '담당' 단계로, 안 적으면 '접수' 단계로 들어간다. */
export async function receiveDoc(_prev: Res, f: FormData): Promise<Res> {
  await requirePerm("update");
  await requireAdmin();
  const day = str(f, "day"), due = str(f, "due");
  const fb = isFlowBook(str(f, "book")) ? (str(f, "book") as "doc" | "post") : "doc";
  if (!isDateStr(day)) return { error: `${FLOW[fb].dayIn}을 확인해 주세요.` };
  if (due && !isDateStr(due)) return { error: "회신 기한 날짜를 확인해 주세요." };
  const party = str(f, "party"), title = str(f, "title");
  if (!party && !title) return { error: `${FLOW[fb].partyIn}이나 ${FLOW[fb].titleIn} 중 하나는 적어 주세요.` };
  const files = filesOf(f);
  const bad = badFiles(files);
  if (bad) return { error: bad };
  const kinds = MAIL_BOOKS[fb].kinds;
  const owner = str(f, "owner"), needReply = FLOW[fb].reply && str(f, "needReply") !== "0";
  const id = Number(f.get("id") || 0);
  const old = id ? await mail.loadMail(id) : null;
  const base = {
    book: fb, dir: "수신" as const, day, kind: kinds.includes(str(f, "kind")) ? str(f, "kind") : kinds[0], party, title,
    refNo: str(f, "refNo"), route: str(f, "route"), due: needReply && due ? due : null, note: str(f, "note"), replyOf: null, cost: null, pages: null,
    owner, needReply,
  };
  let saved: mail.Mail;
  if (old) {
    // 고치기: 단계는 그대로, 다만 접수 단계에서 담당을 적으면 담당으로
    const stage = old.stage === "접수" && owner ? "담당" : old.stage === "담당" && !owner ? "접수" : old.stage;
    saved = await mail.updateMail(id, { ...base, status: stage === "완료" ? "완료" : "처리 중", stage, assignedOn: stage === "접수" ? null : old.assignedOn ?? nowKst().slice(0, 10) });
  } else {
    const stage = owner ? "담당" : "접수";
    saved = await mail.addMail({ ...base, status: "처리 중", stage, assignedOn: owner ? nowKst().slice(0, 10) : null });
  }
  await saveFiles(saved.id, files);
  const notice = owner && str(f, "notify") === "1" && (!old || old.owner !== owner) ? await notifyOwner(saved, owner) : "";
  revalidatePath("/ga", "layout");
  if (old) redirect(String(f.get("back") || MAIL_BOOKS[fb].href));
  return { ok: `${mail.mailNo(saved)} 로 ${fb === "post" ? "적었습니다" : "접수했습니다"}${owner ? ` · ${FLOW[fb].owner} ${owner}` : ` · ${FLOW[fb].owner}은(는) 아직 안 정함`}${files.length ? ` · 첨부 ${files.length}개` : ""}${notice}.` };
}

/** 담당 정하기 (접수 → 담당) */
export async function assignDoc(_prev: Res, f: FormData): Promise<Res> {
  await requirePerm("update");
  await requireAdmin();
  const id = Number(f.get("id")), owner = str(f, "owner"), due = str(f, "due");
  if (!id || !owner) return { error: "사람을 적어 주세요." };
  if (due && !isDateStr(due)) return { error: "회신 기한 날짜를 확인해 주세요." };
  const cur = await mail.loadMail(id);
  const needReply = !!cur && isFlowBook(cur.book) && FLOW[cur.book].reply && str(f, "needReply") !== "0";
  const m = await mail.setStage(id, "담당", nowKst().slice(0, 10), { owner, due: needReply && due ? due : null, needReply, ...(str(f, "route") ? { route: str(f, "route") } : {}) });
  const notice = str(f, "notify") === "1" ? await notifyOwner(m, owner) : "";
  revalidatePath("/ga", "layout");
  return { ok: `${owner}${notice}` };
}

/** 단계 넘기기·되돌리기 (처리 시작 / 회신 없이 완료 / 한 단계 뒤로) */
export async function moveDoc(id: number, stage: mail.Stage): Promise<void> {
  await requirePerm("update");
  await requireAdmin();
  if (!mail.STAGES.includes(stage)) throw new Error("단계가 올바르지 않습니다.");
  await mail.setStage(id, stage, nowKst().slice(0, 10));
  revalidatePath("/ga", "layout");
}
