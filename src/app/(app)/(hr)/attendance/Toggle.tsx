"use client";
/** 두 모양을 번갈아 보기 (그림 | 월 집계 표). 인쇄에는 둘째(표)만 나온다 */
import { type ReactNode, useState } from "react";

export default function Toggle({ labels, legend, children }: { labels: [string, string]; legend: ReactNode; children: [ReactNode, ReactNode] }) {
  const [v, setV] = useState(0);
  return (
    <>
      <div className="ad-tg noprint">{v === 0 ? legend : <span />}<span className="ad-seg" role="tablist">{labels.map((l, i) => <button key={l} type="button" role="tab" aria-selected={v === i} className={v === i ? "on" : ""} onClick={() => setV(i)}>{l}</button>)}</span></div>
      <div className={`noprint${v === 0 ? "" : " tg-off"}`}>{children[0]}</div>
      <div className={v === 1 ? "" : "tg-off"}>{children[1]}</div>
    </>
  );
}
