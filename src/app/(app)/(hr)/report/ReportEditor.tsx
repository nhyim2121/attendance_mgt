"use client";

import { REPORT_W, reportImage } from "./capture";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  addWorkHours, attValue, isOtRow, isPartialSchedule, joinPlaceWork, leaveUnit, otUntil, parseAttValue, parsePlan, type ReportHome, type ReportRow, returnDays, SCHEDULE_TYPES, splitPlaceWork, splitReportTypes,
  sameSchedule, tidySchedule,
} from "@/lib/인사노무/daily";
import { renderReportHtml } from "@/lib/인사노무/reportPaper";
import { addDays, dayLabel, isDateStr, weekday } from "@/lib/time";
import { FieldTable, type Group, Head, type HGroup, isField, LeaveTable, WorkTable } from "./Rows";
import { carryAction, deleteReportAction, prefillAction, saveReportAction, sendReportMail } from "./actions";

interface Props {
  day: string;
  dateBox: ReactNode; // 보고 일자 고르기
  mailState: string; // 메일 발송 여부
  saved: ReportRow[];
  isSaved: boolean;
  canDelete: boolean;
  hasPrev: boolean;
  names: string[];
  staff: string[]; // 보고일 재직자 (직원 명부 순서) — [+ 인원] 목록
  apprentices: string[]; // 일학습병행(도제) 학생: 직원 관리에서 직급 '도제'(또는 부서 일학습·도제)인 재직자
  deptOf: Record<string, string>;
  ranks: Record<string, string>;
  holidayDates: string[]; // 휴일 근태 표에 기본으로 보일 날짜 (직전 주말·최근 공휴일)
  holidays: string[]; // 공휴일 전체 (출근예정 계산)
  outs: Record<string, { out: string; type: string }>; // 그날 퇴근 기록 (연장근무 확인)
  home: ReportHome | null; // 근태 홈 숫자 (맨 위 한눈에 줄·어제 근무 칸)
  mail: { configured: boolean; sender: string; to: string; cc: string; subject: string; greeting: string };
}

type Res = { ok?: string; error?: string } | null;
const blank = (section: string): ReportRow => ({
  section, ord: 0, dept: "", rank: "", name: "", types: "", title: "", detail: "", value: "", note: "",
});
const KEYS = ["section", "dept", "rank", "name", "types", "title", "detail", "value", "note"] as const;
const norm = (rows: ReportRow[]) => rows.filter((r) => r.name.trim())
  .map((r) => KEYS.map((k) => String(r[k] ?? "")).join("\u0000")).sort().join("\n"); // 순서는 비교하지 않음

let gid = 0;
const newGroup = (g: Partial<Group> = {}): Group => ({ id: ++gid, types: "", title: "", detail: "", note: "", names: [], from: "", to: "", until: "", ...g });
function toGroups(rows: ReportRow[]): Group[] {
  const m = new Map<string, Group>();
  for (const r of rows.filter((x) => x.section === "근태")) {
    const types = splitReportTypes(r.types).join(",");
    const k = [splitReportTypes(r.types).sort().join(","), r.title.trim(), r.detail.trim(), r.value].join("\u0000"); // 비고 칸은 없앰 (2026-11-11)
    const v = parseAttValue(r.value ?? "");
    const g = m.get(k) ?? newGroup({ types, title: r.title, detail: r.detail, note: parsePlan(r.note) ? r.note : "", from: v.from, to: v.to, until: v.until });
    if (r.name && !g.names.includes(r.name)) g.names.push(r.name);
    m.set(k, g);
  }
  return [...m.values()];
}
const newHGroup = (g: Partial<HGroup> = {}): HGroup => ({ id: ++gid, kind: "휴일", types: "", place: "", work: "", note: "", names: [], until: "", ...g });
const hTitle = (g: HGroup) => joinPlaceWork(g.place, g.work);
function toHGroups(rows: ReportRow[]): HGroup[] {
  const m = new Map<string, HGroup>();
  for (const r of rows.filter((x) => x.section === "휴일근무")) {
    const types = splitReportTypes(r.types).sort().join(",");
    const k = [types, r.title.trim(), r.value].join("\u0000"); // 비고 칸은 없앰, value = 연장 구분·신청 시각
    const [place, work] = splitPlaceWork(r.title);
    const g = m.get(k) ?? newHGroup({ kind: isOtRow(r) ? "연장" : "휴일", until: otUntil(r), types, place, work, note: "" });
    if (r.name && !g.names.includes(r.name)) g.names.push(r.name);
    m.set(k, g);
  }
  return [...m.values()];
}
const GROUPED = (s: string) => s === "근태" || s === "휴일근무";
/** 저장된 보고서 → 카드. 근태현황에 있던 예전 연장근무 줄은 휴일·연장 근무 탭(연장 카드)으로 옮긴다 (2026-11-11) */
function loadCards(rows: ReportRow[], day: string): { groups: Group[]; hgroups: HGroup[] } {
  const hgroups = toHGroups(rows);
  const groups: Group[] = [];
  for (const g of toGroups(rows)) {
    const ts = splitReportTypes(g.types);
    if (!ts.includes("연장근무")) { groups.push(g); continue; }
    hgroups.push(newHGroup({ kind: "연장", types: day, place: g.title, work: g.detail, names: [...g.names], until: g.until }));
    const rest = ts.filter((t) => t !== "연장근무");
    if (rest.length) groups.push({ ...g, types: rest.join(","), until: "" });
  }
  return { groups, hgroups };
}

const TABS: [string, string][] = [["근태", "휴가·출장"], ["도제", "일학습병행(도제)"], ["휴가일정", "휴가일정"], ["휴일근무", "휴일·연장 근무"]];

export default function ReportEditor(p: Props) {
  const router = useRouter();
  // 근태현황 밖의 탭. 예전 휴가일정 줄은 사람·종류·시간별 한 줄로 정리해서 연다
  const [rows, setRows] = useState<ReportRow[]>(() => normDoje(tidySchedule(p.saved.filter((r) => !GROUPED(r.section)), p.day), p.day));
  const [hgroups, setHGroups] = useState<HGroup[]>(() => loadCards(p.saved, p.day).hgroups);
  const hset = useMemo(() => new Set(p.holidays), [p.holidays]);
  const isWorkday = (d: string) => weekday(d) < 5 && !hset.has(d);
  const [groups, setGroups] = useState<Group[]>(() => loadCards(p.saved, p.day).groups);
  // 저장돼 있던 사람별 부서·직급 (직접 고친 값 유지)
  const info = useMemo(() => new Map(p.saved.filter((r) => r.section === "근태").map((r) => [r.name, r])), [p.saved]);
  const hinfo = useMemo(() => new Map(p.saved.filter((r) => r.section === "휴일근무").map((r) => [r.name, r])), [p.saved]);
  const [tab, setTab] = useState("근태");
  const [msg, setMsg] = useState<Res>(null);
  const [pending, start] = useTransition();
  // 미리보기: 보고서를 늘 REPORT_W 너비로 그리고, 칸에 맞게 통째로 줄여 보인다 (좁아도 배치가 찌그러지지 않게)
  const prev = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(0.55);
  useEffect(() => {
    const el = prev.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { if (el.clientWidth) setFit(Math.min(1, el.clientWidth / REPORT_W)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [shot, setShot] = useState("");
  const [mail, setMail] = useState({ to: p.mail.to, cc: p.mail.cc, subject: p.mail.subject, greeting: p.mail.greeting, ok: false });

  // 부서·직급을 비우면 명단의 부서, 최근 직급으로 채운다
  const final = useMemo(() => {
    const ord: Record<string, number> = {};
    const att: ReportRow[] = groups.flatMap((g) => {
      const today = parsePlan(g.note)?.[p.day]; // 날짜별 일정표: 보고일의 근무장소·목적
      return g.names.map((n) => ({
        ...blank("근태"), name: n, dept: info.get(n)?.dept ?? "", rank: info.get(n)?.rank ?? "",
        types: g.types, title: today ? today[0] : g.title, detail: today ? today[1] : g.detail, note: g.note,
        value: attValue(g.from, g.to, ""),
      }));
    });
    const hw: ReportRow[] = hgroups.flatMap((g) => g.names.map((n) => ({
      ...blank("휴일근무"), name: n, dept: hinfo.get(n)?.dept ?? "", rank: hinfo.get(n)?.rank ?? "",
      types: g.types, title: hTitle(g), note: g.note, value: g.kind === "연장" ? (g.until ? `연장|~${g.until}` : "연장") : "",
    })));
    // 휴가일정: 출근 예정은 날짜에서 자동 계산
    const sch = rows.map((r) => {
      if (r.section === "휴가일정" && r.types)
        return { ...r, value: isPartialSchedule(r.title) ? "" : returnDays(splitReportTypes(r.types), isWorkday).map((d) => dayLabel(d)).join(", ") };
      if (r.section === "도제") { // 예전 비고 '사유(11/11~11/27)'에도 '총 N일'을 붙인다
        const nt = splitDojeNote(r.note, p.day);
        return nt.from ? { ...r, note: joinDojeNote(nt.reason.trim(), nt.from, nt.to) } : r;
      }
      return r;
    });
    return [...att, ...sch, ...hw].filter((r) => r.name.trim()).map((r) => ({
      ...r, dept: r.dept || p.deptOf[r.name] || "", rank: r.rank || p.ranks[r.name] || "",
      ord: (ord[r.section] = (ord[r.section] ?? 0) + 1),
    }));
  }, [rows, groups, hgroups, info, hinfo, p.deptOf, p.ranks]);
  // 자동 저장: 마지막으로 저장한 내용(baseline)과 다르면 입력을 멈추고 1.5초 뒤 저장한다 (화면은 그대로 둔다)
  const [baseline, setBaseline] = useState<string | null>(null);
  // 저장된 도제 줄의 남은 비고를 열면서 비웠으면 그 내용이 저장되도록 기준을 비워 둔다 (자동 저장)
  const dojeFixed = useRef(p.isSaved && p.saved.some((r) => r.section === "도제" && r.value.trim() && r.value.trim() !== "-" && splitDojeNote(r.note, p.day).from));
  useEffect(() => {
    if (dojeFixed.current) { dojeFixed.current = false; setBaseline(""); return; }
    setBaseline((b) => b ?? norm(final));
  }, [final]);
  const [savedOnce, setSavedOnce] = useState(p.isSaved);
  const [autoAt, setAutoAt] = useState("");
  const dirty = baseline !== null && norm(final) !== baseline;
  const isSaved = savedOnce;
  const noType = groups.filter((g) => g.names.length && !g.types).flatMap((g) => g.names);
  const setG = (id: number, patch: Partial<Group>) => setGroups((gs) => gs.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  const setH = (id: number, patch: Partial<HGroup>) => setHGroups((gs) => gs.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  const html = useMemo(() => renderReportHtml(p.day, final, p.home), [p.day, final, p.home]);

  const hol = useMemo(() => {
    const s = new Set(p.holidayDates);
    hgroups.forEach((g) => splitReportTypes(g.types).forEach((t) => t.length === 10 && s.add(t)));
    return [...s].sort();
  }, [hgroups, p.holidayDates]);

  const idx = rows.map((r, i) => [r, i] as const).filter(([r]) => r.section === tab);
  const set = (i: number, patch: Partial<ReportRow>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const remove = (i: number) => setRows((rs) => rs.filter((_, j) => j !== i));
  const saveNow = (manual: boolean) => start(async () => {
    const snap = norm(final);
    const r = await saveReportAction(p.day, final);
    if (r?.ok) {
      setBaseline(snap);
      setSavedOnce(true);
      setAutoAt(new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }));
      if (manual) setMsg(r);
    } else setMsg(r);
  });
  useEffect(() => {
    if (!dirty || noType.length || pending) return;
    const t = setTimeout(() => saveNow(false), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [final, dirty]);
  // 삭제처럼 서버 내용이 바뀌는 버튼 뒤에만 저장된 값으로 다시 채운다. 자동 저장은 화면을 그대로 둔다 (입력 중 커서가 튕기지 않게)
  const reload = useRef(false);
  useEffect(() => {
    if (!reload.current) return;
    reload.current = false;
    setRows(normDoje(tidySchedule(p.saved.filter((r) => !GROUPED(r.section)), p.day), p.day));
    const c = loadCards(p.saved, p.day);
    setGroups(c.groups);
    setHGroups(c.hgroups);
    setBaseline(null);
    setSavedOnce(p.isSaved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.saved]);
  // 근태현황 파일 내용 + 가장 최근 보고서의 도제·휴가일정을 불러온다.
  // 새 보고서는 열 때 자동으로 (불러온 상태를 기준으로 삼아 손대기 전에는 자동 저장하지 않는다)
  const [loadNote, setLoadNote] = useState("");
  const [side, setSide] = useState(true); // 오른쪽 미리보기 열림
  const autoLoad = (first: boolean) => start(async () => {
    const [pre, carry] = await Promise.all([prefillAction(p.day), p.hasPrev ? carryAction(p.day) : Promise.resolve([] as ReportRow[])]);
    const c = loadCards(pre, p.day);
    const keep = carry.filter((r) => r.section === "휴가일정");
    const doje = carryDoje(carry.filter((r) => r.section === "도제"), p.day);
    if (first) {
      setGroups(c.groups);
      setHGroups(c.hgroups);
      setRows((rs) => [...rs.filter((r) => r.section !== "도제" && r.section !== "휴가일정"), ...doje, ...tidySchedule(keep, p.day)]);
      setBaseline(null);
      const n = c.groups.reduce((t, g) => t + g.names.length, 0);
      setLoadNote(`근태현황 파일 ${n}명${carry.length ? `, 최근 보고서의 도제 ${doje.length}명·휴가일정 ${keep.length}건` : ""}을 자동으로 불러왔습니다.`);
      return;
    }
    // 다시 불러오기: 지금 입력한 내용은 그대로 두고, 화면에 아직 없는 사람·일정만 덧붙인다 (2026-11-17)
    const only = <T extends { names: string[] }>(have: T[], add: T[]) => {
      const seen = new Set(have.flatMap((g) => g.names));
      return add.map((g) => ({ ...g, names: g.names.filter((n) => !seen.has(n)) })).filter((g) => g.names.length);
    };
    const addG = only(groups, c.groups), addH = only(hgroups, c.hgroups);
    const schKey = (r: ReportRow) => `${r.name}\u0000${splitReportTypes(r.types).sort().join(",")}`;
    const haveDoje = new Set(rows.filter((r) => r.section === "도제").map((r) => r.name));
    const mine = rows.filter((r) => r.section === "휴가일정");
    const haveSch = new Set(mine.map(schKey));
    const addDoje = doje.filter((r) => !haveDoje.has(r.name));
    // 이미 적힌 날짜는 빼고 남은 날짜만 더한다 (같은 휴가가 두 줄이 되지 않게)
    const addSch = tidySchedule(keep, p.day).filter((r) => !haveSch.has(schKey(r))).flatMap((r) => {
      if (!r.types) return [r];
      const have = new Set(mine.filter((x) => sameSchedule(x, r)).flatMap((x) => splitReportTypes(x.types)));
      const types = splitReportTypes(r.types).filter((d) => !have.has(d)).join(",");
      return types ? [{ ...r, types }] : [];
    });
    setGroups((gs) => [...gs, ...addG]);
    setHGroups((hs) => [...hs, ...addH]);
    setRows((rs) => [...rs, ...addDoje, ...addSch]);
    const n = addG.reduce((t, g) => t + g.names.length, 0) + addH.reduce((t, g) => t + g.names.length, 0);
    setLoadNote(n + addDoje.length + addSch.length
      ? `입력한 내용은 그대로 두고 새로 찾은 것만 더했습니다: 근태 ${n}명, 도제 ${addDoje.length}명, 휴가일정 ${addSch.length}건.`
      : "입력한 내용은 그대로입니다. 근태현황 파일·최근 보고서에서 새로 더할 것이 없습니다.");
  });
  const autoRan = useRef(false);
  useEffect(() => {
    if (autoRan.current || p.isSaved) return;
    autoRan.current = true;
    autoLoad(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const run = (fn: () => Promise<Res>, refresh = true, resync = false) => start(async () => {
    reload.current = resync;
    const r = await fn();
    setMsg(r);
    if (r?.ok && refresh) router.refresh();
    else reload.current = false;
  });

  async function image(kind: "png" | "copy") {
    setShot("이미지를 만드는 중…");
    try {
      if (kind === "png") {
        const url = URL.createObjectURL(await reportImage(html));
        const a = document.createElement("a");
        a.download = `근태현황_${p.day}.png`;
        a.href = url;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        setShot("저장했습니다.");
      } else {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": await reportImage(html) })]);
        setShot("복사했습니다. 메일·메신저에 붙여넣기(Ctrl+V) 하세요.");
      }
    } catch {
      setShot(kind === "png" ? "이미지를 만들지 못했습니다. 새로고침 후 다시 눌러 주세요."
        : "이 브라우저에서는 복사가 막혀 있습니다 (http 접속). 이미지로 저장을 써 주세요.");
    }
  }

  const nameSelect = (i: number, r: ReportRow, list = p.names) => (
    <select value={r.name} style={{ minWidth: 96 }} onChange={(e) => set(i, { name: e.target.value })}>
      <option value="">-</option>
      {(list.includes(r.name) || !r.name ? list : [r.name, ...list]).map((n) => <option key={n}>{n}</option>)}
    </select>
  );
  const text = (i: number, k: keyof ReportRow, ph = "", w = 110) => (
    <input type="text" value={String(rows[i][k] ?? "")} placeholder={ph} style={{ minWidth: w }}
      onChange={(e) => set(i, { [k]: e.target.value })} />
  );

  return (
    <div className="eg pw rpw">
      <div className="pw-head">
        <div className="pw-who"><span>인사노무 › 근태관리 › 일일 현황</span><h2>근태 보고서</h2>
          <small>{dayLabel(p.day, true)} · {isSaved ? "저장됨" : "새 보고서"} · {p.mailState}{loadNote ? ` · ${loadNote}` : ""}</small></div>
        <div className="pw-nav">
          <Link className="pw-btn" href={`/daily?tab=report&day=${addDays(p.day, -1)}`}>‹ 전날</Link>
          {p.dateBox}
          <Link className="pw-btn" href={`/daily?tab=report&day=${addDays(p.day, 1)}`}>다음날 ›</Link>
          <button type="button" className="pw-btn" disabled={pending} title="근태현황 파일의 이 날짜 근태와 가장 최근 보고서의 도제·휴가일정 중 화면에 아직 없는 것만 더합니다 (입력한 내용은 그대로)" onClick={() => autoLoad(false)}>다시 불러오기</button>
          <button type="button" className="pw-btn" disabled={pending || (!dirty && isSaved)} onClick={() => saveNow(true)}>저장</button>
          <button type="button" className="pw-btn pri" onClick={() => document.getElementById("rp-mail")?.scrollIntoView({ behavior: "smooth" })}>메일 보내기</button>
        </div>
      </div>
      {msg?.ok && <div className="msg ok">{msg.ok}</div>}
      {msg?.error && <div className="msg err">{msg.error}</div>}

      {/* 입력(왼쪽) + 보고서 미리보기(오른쪽, 따라 내려옴): 쓰면서 바로 확인 */}
      {!side && <button type="button" className="rp-open" onClick={() => setSide(true)}>‹ 미리보기</button>}
      <div className={`rp-split${side ? "" : " solo"}`}>
        <div className="rp-edit">
        <div className="rg-vert">
          <div className="pw-bar">
            <div className="pw-seg" role="tablist" aria-label="보고서 칸">
              {TABS.map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={k === tab} className={k === tab ? "on" : ""} onClick={() => setTab(k)}>
                  {l} {k === "근태" ? groups.reduce((t, g) => t + g.names.length, 0)
                    : k === "휴일근무" ? hgroups.reduce((t, g) => t + g.names.length, 0)
                    : rows.filter((r) => r.section === k && r.name).length}
                </button>
              ))}
            </div>
            <span className="pw-state" role="status">{pending ? "저장 중…" : dirty ? <em>{noType.length ? "구분을 고르면 자동 저장됩니다." : "잠시 후 자동 저장됩니다…"}</em> : autoAt ? `자동 저장됨 ${autoAt}` : ""}</span>
          </div>
          {tab === "근태" && (() => {
            const props = { day: p.day, staff: p.staff, deptOf: p.deptOf, setG, isWorkday, remove: (id: number) => setGroups((gs) => gs.filter((x) => x.id !== id)) };
            const add = (types: string) => setGroups((gs) => [...gs, newGroup({ types })]);
            return (
              <>
                <Head title="휴가" note="연차·월차·반차·반반차·외출·공가·경조휴가·병가"><button type="button" className="pw-btn" onClick={() => add("연차")}>＋ 한 줄 추가</button></Head>
                <LeaveTable {...props} groups={groups.filter((g) => !isField(g.types))} />
                <Head title="출장·외근·교육" note="근무지를 고르거나 직접 입력"><button type="button" className="pw-btn" onClick={() => add("출장")}>＋ 한 줄 추가</button></Head>
                <FieldTable {...props} groups={groups.filter((g) => isField(g.types))} />
              </>
            );
          })()}
          {tab === "휴가일정" && (
            <div className="rg-list">
              {idx.length === 0 && <p className="caption" style={{ margin: "6px 2px" }}>아직 휴가일정이 없습니다. 아래 [+ 휴가 추가]를 누르세요.</p>}
              {idx.map(([r, i], n) => {
                const legacy = !r.types && !r.title && !!r.note; // 정리하지 못한 예전 줄
                const ds = splitReportTypes(r.types).filter(isDateStr).sort();
                const kind = r.title || "연차";
                const partial = isPartialSchedule(kind);
                const unit = leaveUnit(kind);
                const tm = /^(\d{1,2}:\d{2})?\s*~\s*(\d{1,2}:\d{2})?$/.exec(r.detail.trim());
                const st = tm?.[1] ? tm[1].padStart(5, "0") : "", et = tm?.[2] ? tm[2].padStart(5, "0") : "";
                const back = partial ? "당일 출근" : returnDays(ds, isWorkday).map((d) => dayLabel(d)).join(", ") || "-";
                return (
                  <div key={i} className="rg-card">
                    <div className="rg-head">
                      <span className="rg-no">{n + 1}</span>
                      {nameSelect(i, r)}
                      {!legacy && <span className="rg-sum">{kind}{ds.length ? ` · ${unit === "day" ? `${ds.length}일` : `${ds.length}회`}` : ""}</span>}
                      <span className="spacer" />
                      <button type="button" className="rg-del" onClick={() => remove(i)} title="이 휴가 삭제">삭제</button>
                    </div>
                    {legacy ? (
                      <div className="rg-body">
                        <label className="rg-cell"><span className="rg-lbl">휴가 일정 (예전 형식)</span>{text(i, "note", "예: 10/29(목) 1일 연차", 320)}</label>
                        <label className="rg-cell"><span className="rg-lbl">출근 예정</span>{text(i, "value", "예: 10/30(금)")}</label>
                      </div>
                    ) : (
                      <div className="rg-body">
                        <div className="rg-cell"><span className="rg-lbl">휴가 종류</span>
                          <div className="rg-types">
                            {SCHED_GROUPS.map(([label, ts]) => (
                              <span key={label} className="rg-tgroup"><small>{label}</small>
                                {ts.map((t) => (
                                  <button key={t} type="button" className={`rg-t${kind === t ? " on" : ""}`}
                                    onClick={() => set(i, { title: t, ...(leaveUnit(t) !== unit ? { detail: "" } : {}) })}>{t}</button>
                                ))}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="rg-cell"><span className="rg-lbl">날짜</span>
                          <div className="row" style={{ gap: 4, maxWidth: 380 }}>
                            {ds.map((d) => (
                              <span key={d} className="name-chip">{dayLabel(d)}
                                <button type="button" title="빼기" onClick={() => set(i, { types: ds.filter((x) => x !== d).join(",") })}>×</button></span>
                            ))}
                            <input type="date" value="" title="날짜 추가" style={{ width: 140 }} onChange={(e) => {
                              const v = e.target.value;
                              if (v && !ds.includes(v)) set(i, { types: [...ds, v].sort().join(","), title: kind });
                            }} />
                          </div>
                        </div>
                        {unit !== "day" && (
                          <div className="rg-cell"><span className="rg-lbl">{unit === "free" ? "시간 (30분 단위)" : `시간 (${unit}시간)`}</span>
                            {unit === 4 || unit === 2
                              ? <span className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
                                  {slotSel(st, (x) => set(i, { detail: x ? `${x}~${addWorkHours(x, unit)}` : "" }))}
                                  <span>~ {st ? addWorkHours(st, unit) : "--:--"}</span></span>
                              : <span className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
                                  {slotSel(st, (x) => set(i, { detail: x && et && et > x ? `${x}~${et}` : x ? `${x}~` : "" }))}~
                                  {slotSel(et, (x) => set(i, { detail: st && x ? `${st}~${x}` : "" }), SLOTS.filter((t) => !st || t > st))}</span>}
                          </div>
                        )}
                        <label className="rg-cell"><span className="rg-lbl">사유</span>{text(i, "note", "예: 개인사유, 병원", 150)}</label>
                        <div className="rg-cell"><span className="rg-lbl">출근 예정 (자동)</span><span className="rg-auto">{back}</span></div>
                      </div>
                    )}
                  </div>
                );
              })}
              {rows.some((r) => r.section === "휴가일정" && r.types) && (
                <p className="caption" style={{ margin: "2px" }}>저장하면 오늘 이후 날짜는 <b>휴가 관리</b>에도 휴가로 등록됩니다 (다시 저장하면 최신 내용으로 바뀜).
                  반차·반반차·외출은 그날도 출근하므로 출근 예정을 &lsquo;당일 출근&rsquo;으로 봅니다.</p>
              )}
            </div>
          )}
          {tab === "휴일근무" && <>
            <Head title="휴일·연장 근무" note="작업 한 건에 한 줄"><button type="button" className="pw-btn" onClick={() => setHGroups((gs) => [...gs, newHGroup({ kind: "휴일" })])}>＋ 휴일근무</button>
              <button type="button" className="pw-btn" onClick={() => setHGroups((gs) => [...gs, newHGroup({ kind: "연장", types: p.day })])}>＋ 연장근무</button></Head>
            <WorkTable groups={hgroups} day={p.day} staff={p.staff} deptOf={p.deptOf} setH={setH} remove={(id) => setHGroups((gs) => gs.filter((x) => x.id !== id))} hol={hol} outs={p.outs} />
          </>}
          {tab === "도제" && (
            <div className="rg-list">
              {idx.length === 0 && <p className="caption" style={{ margin: "6px 2px" }}>아직 도제 학생 줄이 없습니다. 아래 [+ 학생 추가]를 누르거나, [전일 보고서에서 도제·휴가일정 가져오기]를 누르세요.</p>}
              {idx.map(([r, i], n) => {
                const apprWeek = apprWeekOf(p.day);
                const absent = r.value.trim() === "-";
                const picked = absent ? [] : r.value.split(",").map((x) => toDate(x, p.day)).filter(Boolean);
                const legacyVal = !absent && !picked.length && r.value.trim();
                // 출근한 날을 고르면 비고(해당 없음 때 적은 사유·기간)는 비운다
                const toggleDay = (d: string) => {
                  const next = (picked.includes(d) ? picked.filter((x) => x !== d) : [...picked, d]).sort();
                  set(i, { value: next.map((x) => dayLabel(x)).join(", "), ...(next.length ? { note: "" } : {}) });
                };
                const nt = splitDojeNote(r.note, p.day);
                const setNote = (x: Partial<typeof nt>) => {
                  const v = { ...nt, ...x };
                  set(i, { note: joinDojeNote(v.reason, v.from, v.to) });
                };
                const days = nt.from && nt.to ? Math.round((Date.parse(nt.to) - Date.parse(nt.from)) / 864e5) + 1 : 0;
                const meta = [r.dept || p.deptOf[r.name], r.rank || p.ranks[r.name]].filter(Boolean);
                return (
                  <div key={i} className="rg-card">
                    <div className="rg-head">
                      <span className="rg-no">{n + 1}</span>
                      {nameSelect(i, r, p.apprentices)}
                      {meta.length > 0 && <span className="rg-meta">{meta.map((x) => <span key={x} className="rg-tag">{x}</span>)}</span>}
                      <span className="spacer" />
                      <button type="button" className="rg-del" onClick={() => remove(i)} title="이 학생 줄 삭제">삭제</button>
                    </div>
                    <div className="rg-body">
                      <div className="rg-cell"><span className="rg-lbl">출근일</span>
                        <span className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
                          {apprWeek.map((d) => (
                            <button key={d} type="button" className={`rg-t${picked.includes(d) ? " on" : ""}`} onClick={() => toggleDay(d)}>{dayLabel(d)}</button>
                          ))}
                          <span className="rg-sep" />
                          <button type="button" className={`rg-t rg-none${absent ? " on" : ""}`} title="이번 주 출근하지 않음 (사유·기간을 적습니다)"
                            onClick={() => set(i, { value: absent ? "" : "-" })}>해당 없음</button>
                        </span>
                        {legacyVal && <span className="rg-hint" style={{ alignSelf: "flex-start" }}>예전 입력: {legacyVal}</span>}
                      </div>
                      {!absent && (
                        <label className="rg-cell" style={{ flex: 1, minWidth: 200 }}><span className="rg-lbl">비고</span>
                          {text(i, "note", "필요할 때만 적으세요", 200)}</label>
                      )}
                    </div>
                    {absent && (
                    <div className="rg-body rg-absent">
                      <label className="rg-cell"><span className="rg-lbl">사유</span>
                        <input type="text" value={nt.reason} placeholder="예: 외부평가 준비기간" style={{ width: 200 }}
                          onChange={(e) => setNote({ reason: e.target.value })} /></label>
                      <div className="rg-cell"><span className="rg-lbl">기간</span>
                        <span className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
                          <input type="date" value={nt.from} style={{ width: 132 }}
                            onChange={(e) => setNote({ from: e.target.value, to: nt.to && nt.to >= e.target.value ? nt.to : e.target.value })} />
                          <span className="muted">~</span>
                          <input type="date" value={nt.to} min={nt.from || undefined} style={{ width: 132 }}
                            onChange={(e) => setNote({ to: e.target.value, from: nt.from || e.target.value })} />
                          {days > 0 && <span className="rg-auto">{days}일</span>}
                        </span>
                      </div>
                      <div className="rg-cell" style={{ flex: 1, minWidth: 180 }}><span className="rg-lbl">보고서 비고</span>
                        <span className="rg-auto" style={{ fontWeight: 600 }}>{r.note.trim() || "-"}</span></div>
                    </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {(tab === "휴가일정" || tab === "도제") && <div className="row" style={{ marginTop: 10 }}>
            <button type="button" className="pw-btn" onClick={() => setRows((rs) => [...rs, tab === "휴가일정" ? { ...blank(tab), title: "연차" } : blank(tab)])}>{tab === "휴가일정" ? "＋ 휴가 추가" : "＋ 학생 추가"}</button>
            <span className="rw-sub">{tab === "휴가일정" ? "한 사람의 휴가 한 건마다 한 칸: 종류를 누르고 날짜를 여러 개 넣으세요. 출근 예정은 자동으로 계산됩니다."
              : "이번 주 수·목·금 중 출근한 날을 모두 누르세요. 출근하지 않았으면 [해당 없음]을 누르고 사유·기간을 넣습니다."}</span>
          </div>}
        </div>

        {noType.length > 0 && <div className="msg warn" style={{ marginTop: 12 }}>구분이 비어 있는 사람: {noType.join(", ")}</div>}
        <div className="row" style={{ margin: "12px 0" }}>
          <button type="button" className="pw-btn" disabled={pending || !dirty} onClick={() => { setRows(p.saved.filter((r) => !GROUPED(r.section))); const c = loadCards(p.saved, p.day); setGroups(c.groups); setHGroups(c.hgroups); }}>편집 취소</button>
          <details className="pop left">
            <summary className="pw-btn" aria-disabled={!p.isSaved}>보고서 삭제</summary>
            {p.isSaved && (
              <div className="pop-body">
                <p>{dayLabel(p.day)} 보고서를 지웁니다. 근태 판정은 근태현황 파일 기준으로 돌아갑니다.</p>
                <button className="btn danger" disabled={pending || !p.canDelete} onClick={() => run(() => deleteReportAction(p.day), true, true)}>
                  삭제</button>
                {!p.canDelete && <p className="caption">작성자나 관리자만 지울 수 있습니다.</p>}
              </div>
            )}
          </details>
        </div>
        </div>
        <aside className={`rp-side${side ? "" : " closed"}`}>
          <div className="rw-prev">
            <div className="rw-prev-h"><b>보고서 미리보기</b><span>{shot}</span>
              <button type="button" className="pw-btn" onClick={() => image("png")}>이미지 저장</button>
              <button type="button" className="pw-btn" onClick={() => image("copy")}>이미지 복사</button>
              <button type="button" className="pw-btn" onClick={() => setSide(false)} title="미리보기 접기">접기 ›</button></div>
            <div className="rp-prev" ref={prev}><div style={{ zoom: fit }}>
              <div style={{ width: REPORT_W }} dangerouslySetInnerHTML={{ __html: html }} />
            </div></div>
          </div>
        </aside>
      </div>


      <div className="rw-mail" id="rp-mail">
        <b className="rw-mail-t">하이웍스 메일로 보내기</b>
        {p.mail.configured
          ? <p className="caption">보내는 사람: {p.mail.sender}</p>
          : <div className="msg info">메일 발송 설정이 아직 없습니다. 서버 PC의 프로젝트 폴더에서 <code>.env.local</code>에 하이웍스 메일 계정(HIWORKS_SMTP_USER, HIWORKS_SMTP_PASSWORD)을 적은 뒤 사이트를 다시 켜 주세요. 그 전에는 위의 <b>이미지 복사</b>로 하이웍스 메일에 붙여 넣어 보낼 수 있습니다.</div>}
        <div className="grid2">
          <label className="field">받는 사람<input type="text" value={mail.to} placeholder="a@회사.co.kr, b@회사.co.kr"
            onChange={(e) => setMail({ ...mail, to: e.target.value })} /></label>
          <label className="field">참조<input type="text" value={mail.cc} onChange={(e) => setMail({ ...mail, cc: e.target.value })} /></label>
        </div>
        <label className="field" style={{ marginTop: 10 }}>제목<input type="text" value={mail.subject}
          onChange={(e) => setMail({ ...mail, subject: e.target.value })} /></label>
        <label className="field" style={{ marginTop: 10 }}>본문 인사말<textarea rows={3} value={mail.greeting}
          onChange={(e) => setMail({ ...mail, greeting: e.target.value })} /></label>
        {(dirty || !isSaved) && <div className="msg warn" style={{ marginTop: 10 }}>저장된 보고서만 보낼 수 있습니다. 먼저 <b>저장</b>해 주세요.</div>}
        <label className="row" style={{ gap: 6, margin: "10px 0" }}>
          <input type="checkbox" checked={mail.ok} onChange={(e) => setMail({ ...mail, ok: e.target.checked })} />
          위 받는 사람·참조에게 저장된 보고서를 보냅니다.
        </label>
        <button type="button" className="pw-btn pri" disabled={pending || !p.mail.configured || !mail.ok || !mail.to.trim() || dirty || !isSaved}
          onClick={() => run(() => sendReportMail(p.day, mail.to, mail.cc, mail.subject, mail.greeting))}>
          {pending ? "보내는 중..." : "메일 보내기"}</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 근태 종류별 입력칸
// 30분 단위 시각 07:00 ~ 22:00
const SLOTS = Array.from({ length: 31 }, (_, i) => `${String(7 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
/** 일학습병행(도제) 근무 기준: 매주 수·목·금 08:30~16:30 (설정 emp_rules와 같게) */
const APPR_DAYS = [2, 3, 4]; // 월=0
/** 출근일이 있는 도제 줄에 남아 있는 '사유(기간)' 비고는 비운다 (해당 없음 때 적은 내용) */
function normDoje(rows: ReportRow[], day: string): ReportRow[] {
  return rows.map((r) => (r.section === "도제" && r.value.trim() && r.value.trim() !== "-" && splitDojeNote(r.note, day).from ? { ...r, note: "" } : r));
}
/** 지난 보고서에서 가져온 도제 줄: 이번 주가 아닌 출근일은 비우고, 이미 끝난 '해당 없음' 기간은 처음 상태로 */
function carryDoje(rows: ReportRow[], day: string): ReportRow[] {
  const week = apprWeekOf(day);
  return rows.map((r) => {
    if (r.value.trim() === "-") {
      const nt = splitDojeNote(r.note, day);
      return nt.to && nt.to < day ? { ...r, value: "", note: "" } : r;
    }
    const ds = r.value.split(",").map((x) => toDate(x, day)).filter((d) => week.includes(d));
    return { ...r, value: ds.map((d) => dayLabel(d)).join(", "), note: ds.length && !splitDojeNote(r.note, day).from ? r.note : "" };
  });
}
/** 보고일이 든 주의 수·목·금 (주말이면 다음 주) */
function apprWeekOf(day: string): string[] {
  const w = weekday(day);
  const mon = addDays(day, w >= 5 ? 7 - w : -w);
  return APPR_DAYS.map((k) => addDays(mon, k));
}

/** 보고일 기준으로 연도를 붙여 'M/D' 글자를 날짜로 (반년 넘게 앞이면 지난해로 본다) */
function mdToDate(m: number, d: number, base: string, after = ""): string {
  const y = Number(base.slice(0, 4));
  const pad = (x: number) => String(x).padStart(2, "0");
  let s = `${y}-${pad(m)}-${pad(d)}`;
  if (after) { if (s < after) s = `${y + 1}-${pad(m)}-${pad(d)}`; }
  else if (Date.parse(s) - Date.parse(base) > 183 * 864e5) s = `${y - 1}-${pad(m)}-${pad(d)}`;
  return isDateStr(s) ? s : "";
}
/** '10/23(금)' 같은 출근 완료 글자 → 날짜 (못 읽으면 빈 값) */
function toDate(v: string, base: string): string {
  const m = /^\s*(\d{1,2})\/(\d{1,2})/.exec(v);
  return m ? mdToDate(+m[1], +m[2], base) : "";
}
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
/** 도제 비고 '사유(11/11~11/27 총 17일)' ↔ 사유·기간 ('총 N일'이 없던 예전 글자도 읽음) */
function splitDojeNote(note: string, base: string): { reason: string; from: string; to: string } {
  const m = /^(.*?)\((\d{1,2})\/(\d{1,2})\s*~\s*(\d{1,2})\/(\d{1,2})(?:\s*총\s*\d+일)?\)\s*$/.exec(note);
  if (!m) return { reason: note, from: "", to: "" };
  const from = mdToDate(+m[2], +m[3], base);
  return { reason: m[1], from, to: from ? mdToDate(+m[4], +m[5], base, from) : "" };
}
function joinDojeNote(reason: string, from: string, to: string): string {
  // 입력 중 띄어쓰기가 사라지지 않게 사유는 다듬지 않는다
  const t = to || from;
  const n = from ? Math.round((Date.parse(t) - Date.parse(from)) / 864e5) + 1 : 0;
  const per = from ? `(${md(from)}~${md(t)} 총 ${n}일)` : "";
  return `${reason}${per}`;
}

const slotSel = (v: string, on: (x: string) => void, opts = SLOTS) => (
  <select value={v} onChange={(e) => on(e.target.value)} style={{ width: 92 }}>
    <option value="">--:--</option>{opts.map((t) => <option key={t}>{t}</option>)}
  </select>
);
/** 휴가일정 종류 버튼 묶음 */
const DAYOFF = ["연차", "월차", "반차", "반반차", "외출"];
const SCHED_GROUPS: [string, string[]][] = [
  ["휴가", SCHEDULE_TYPES.filter((t) => DAYOFF.includes(t))],
  ["특별", SCHEDULE_TYPES.filter((t) => !DAYOFF.includes(t))],
];
