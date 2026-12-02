"use client";
/** 수당계산서 결재란: 담당 · 팀장 · 대표이사. 화면에서 누르면 결재 날짜가 남고, 인쇄·PDF에도 찍힌다 */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PAY_STEPS, type PayClose } from "@/lib/인사노무/overtimePay";
import { setPayClose } from "./actions";

export default function PaySigns({ emp, month, close }: { emp: string; month: string; close: PayClose }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const go = (k: keyof PayClose, on: boolean) => start(async () => { const r = await setPayClose(emp, month, k, on); setErr(r.error ?? ""); if (!r.error) router.refresh(); });
  return (
    <div className="otp-signs">
      <table className="pw-sign"><tbody>
        <tr>{PAY_STEPS.map(([k, l]) => <th key={k}>{l}</th>)}</tr>
        <tr>{PAY_STEPS.map(([k], i) => {
          const s = close[k], prev = i === 0 || !!close[PAY_STEPS[i - 1][0]];
          return <td key={k}>{s ? <span className="pw-by">{s.by && <b>{s.by}</b>}{s.at.slice(2).replaceAll("-", ".")}
            <button type="button" className="pw-link undo" disabled={pending} onClick={() => go(k, false)}>취소</button></span>
            : prev ? <button type="button" className="pw-link" disabled={pending} onClick={() => go(k, true)}>결재</button> : null}</td>;
        })}</tr>
      </tbody></table>
      {err && <small role="alert">{err}</small>}
    </div>
  );
}
