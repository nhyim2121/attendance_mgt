"use client";
/** 직원 통상시급 넣기 (관리자만) */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveHourlyAction } from "./actions";

export default function WageForm({ name, wage }: { name: string; wage: number }) {
  const router = useRouter();
  const [v, setV] = useState(wage ? String(wage) : "");
  const [last, setLast] = useState(`${name}|${wage}`);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  if (last !== `${name}|${wage}`) { setLast(`${name}|${wage}`); setV(wage ? String(wage) : ""); setMsg(""); }
  const n = Number(v.replace(/[,\s]/g, ""));
  const bad = v.trim() !== "" && (!Number.isInteger(n) || n < 0 || n > 1_000_000);
  return (
    <form className="otp-wage" onSubmit={(e) => { e.preventDefault(); if (bad) return; start(async () => { const r = await saveHourlyAction(name, v.trim() ? n : null); setMsg(r.error ?? r.ok ?? ""); if (r.ok) router.refresh(); }); }}>
      <label>{name} 시급<input type="text" inputMode="numeric" value={v} placeholder="예: 17230" aria-invalid={bad} onChange={(e) => setV(e.target.value)} /><span>원</span></label>
      <button type="submit" className="btn" disabled={pending || bad || v.replace(/[,\s]/g, "") === (wage ? String(wage) : "")}>{pending ? "저장 중…" : "저장"}</button>
      {msg && <small role="status">{msg}</small>}
    </form>
  );
}
