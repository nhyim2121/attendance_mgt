"use client";

/** 근무 확인부 PDF 저장·인쇄: 서버에서 만든 PDF(달력 A4 가로 + 한 달 전체 A4 세로)를 내려받거나 바로 인쇄한다 */
import { useState } from "react";

export default function PdfButtons({ name, count }: { name: string; count: number }) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const run = async (kind: "save" | "print") => {
    setBusy(kind); setErr("");
    try {
      const html = [...document.querySelectorAll(".edit-print")].map((x) => x.outerHTML).join("");
      const css = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map((l) => new URL(l.href).pathname);
      const r = await fetch("/api/print", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ html, css }) });
      if (!r.ok || !r.headers.get("content-type")?.includes("pdf")) throw new Error(r.ok ? "다시 로그인해 주세요." : await r.text());
      const url = URL.createObjectURL(await r.blob());
      if (kind === "save") {
        const a = document.createElement("a");
        a.href = url; a.download = `${name}.pdf`; a.click();
      } else {
        document.getElementById("pdf-frame")?.remove();
        const f = document.createElement("iframe");
        f.id = "pdf-frame"; f.style.cssText = "position:fixed;width:1px;height:1px;right:0;bottom:0;border:0;opacity:0";
        f.onload = () => setTimeout(() => { try { f.contentWindow!.focus(); f.contentWindow!.print(); } catch { window.open(url); } }, 300);
        f.src = url; document.body.append(f);
      }
      setTimeout(() => URL.revokeObjectURL(url), 600_000);
    } catch (e) { setErr(e instanceof Error && e.message ? e.message : "PDF를 만들지 못했습니다."); }
    setBusy("");
  };
  const n = count > 1 ? ` (${count}명)` : "";
  return (
    <>
      <button type="button" className="btn" disabled={!!busy} onClick={() => run("save")}>{busy === "save" ? "PDF 만드는 중…" : `PDF 저장${n}`}</button>
      <button type="button" className="btn" disabled={!!busy} onClick={() => run("print")}>{busy === "print" ? "인쇄 준비 중…" : `인쇄${n}`}</button>
      <span className="ux-sub" role="status">{err ? <b style={{ color: "#d8322f" }}>{err}</b> : busy ? "몇 초 걸립니다." : "달력은 A4 가로, 한 달 전체는 A4 세로"}</span>
    </>
  );
}
