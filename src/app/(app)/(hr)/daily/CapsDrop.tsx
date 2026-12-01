"use client";
/** 캡스 출퇴근 내역 올리기: 파일을 고르거나 끌어다 놓으면 바로 저장·집계한다 (일일 현황 맨 위, 2026-12-01). 입력 중인 보고서는 그대로 둔다. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { uploadCaps } from "../upload/actions";
import { ResultMsg } from "../upload/forms";
import { dayLabel } from "@/lib/time";

export default function CapsDrop({ day, note }: { day: string; note: string }) {
  const router = useRouter();
  const [r, action, pending] = useActionState(uploadCaps, null);
  const [over, setOver] = useState(false);
  const form = useRef<HTMLFormElement>(null), input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (r?.ok) router.refresh(); }, [r, router]);
  return (
    <div className="cd">
      <form ref={form} action={action} className={`cd-f${over ? " over" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault(); setOver(false);
          if (pending || !input.current || !e.dataTransfer.files.length) return;
          input.current.files = e.dataTransfer.files;
          form.current?.requestSubmit();
        }}>
        <input ref={input} type="file" name="files" accept=".xls,.xlsx,.csv" multiple hidden onChange={(e) => e.target.files?.length && form.current?.requestSubmit()} />
        <button type="button" className="pw-btn" disabled={pending} onClick={() => input.current?.click()}>{pending ? "올리고 집계하는 중…" : "캡스 출퇴근 파일 올리기"}</button>
        <span>{over ? "놓으면 바로 집계합니다" : `파일을 고르거나 여기에 끌어다 놓으면 바로 집계됩니다 · ${note}`}</span>
      </form>
      {r && !pending && <div className="cd-r"><ResultMsg r={r} />{r.lastDay && r.lastDay !== day && <Link href={`/daily?day=${r.lastDay}`}>{dayLabel(r.lastDay)} 현황 보기 ›</Link>}</div>}
    </div>
  );
}
