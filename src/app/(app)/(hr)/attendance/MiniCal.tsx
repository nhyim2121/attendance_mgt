"use client";
/** 근태 대시보드의 작은 달력: 날짜마다 출장·교육·휴일·연장·휴가 인원, 누르면 아래에 명단 */
import Link from "next/link";
import { useState } from "react";
import { addDays, dayLabel, weekday } from "@/lib/time";
import type { CalItem } from "../calendar/types";

const KEY: Record<string, [string, string]> = { 출장: ["ct", "출장"], 외근: ["ct", "외근"], 교육: ["ct", "교육"], 휴일근무: ["ch", "휴일"], 연장근무: ["co", "연장"], 휴가: ["cl", "휴가"] };
const col = (d: string) => (weekday(d) + 1) % 7;

export default function MiniCal({ month, start, items, hols }: { month: string; start: string; items: CalItem[]; hols: Record<string, string> }) {
  const [day, setDay] = useState(start);
  const cells: string[] = [];
  for (let d = addDays(`${month}-01`, -col(`${month}-01`)); d.slice(0, 7) <= month || col(d) !== 0; d = addDays(d, 1)) cells.push(d);
  const cur = items.filter((x) => x.day === day);
  return (
    <>
      <div className="ad-cal">
        {["일", "월", "화", "수", "목", "금", "토"].map((w) => <b key={w}>{w}</b>)}
        {cells.map((d) => {
          if (d.slice(0, 7) !== month) return <span key={d} />;
          const on = new Map<string, number>();
          for (const x of items) if (x.day === d) on.set(x.type, (on.get(x.type) ?? 0) + x.people.length);
          return (
            <button key={d} type="button" aria-pressed={d === day} title={hols[d] || undefined} className={`${d === day ? "on" : ""}${hols[d] !== undefined && col(d) !== 6 ? " s" : col(d) === 6 ? " a" : ""}`} onClick={() => setDay(d)}>
              <em>{+d.slice(8)}</em>{[...on].map(([t, n]) => <u key={t} className={KEY[t][0]}>{KEY[t][1]} {n}</u>)}
            </button>
          );
        })}
      </div>
      <div className="ad-day"><b>{dayLabel(day)}</b>
        {!cur.length && <p className="ux-sub">출장·교육·휴일·연장·휴가가 없는 날입니다.</p>}
        {cur.map((x) => (
          <div key={`${x.type}${x.place}`}><u className={KEY[x.type][0]}>{x.type === "휴가" ? x.place : KEY[x.type][1]}</u>
            <span>{x.people.map((p, i) => <span key={p.name}><Link href={`/person?month=${month}&emp=${encodeURIComponent(p.name)}`} className={p.miss ? "miss" : ""} title={p.miss ? "신청서 없음" : undefined}>{p.name}</Link>{i < x.people.length - 1 ? ", " : ""}</span>)}{x.type !== "휴가" && x.place && <small> {x.place}</small>}</span></div>
        ))}
      </div>
    </>
  );
}
