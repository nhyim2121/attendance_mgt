/** 업무 체크리스트 (2026-12-13): 출근 체크 → 지시 체크 → 요청 체크 → 퇴근 체크 → 다음 날 출근 체크. 사람마다 따로.
 *  ?day=YYYY-MM-DD (없으면 오늘) · ?tab=start|order|req|end */
import PageHead from "@/components/대시/PageHead";
import { requireUser } from "@/lib/auth";
import { prevWorkday, startOf } from "@/lib/기타/checks";
import { loadChecks } from "@/lib/기타/checksStore";
import { addDays, isDateStr, todayKst, weekday } from "@/lib/time";
import ChecksClient from "./ChecksClient";

export const metadata = { title: "업무 체크리스트 · 통합관리시스템" };
type Sp = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const TABS = ["start", "order", "req", "end"] as const;

export default async function Page({ searchParams }: { searchParams: Promise<Sp> }) {
  const [me, sp] = await Promise.all([requireUser(), searchParams]);
  const today = todayKst();
  const day = isDateStr(one(sp.day)) ? one(sp.day) : today;
  const tab0 = (TABS as readonly string[]).includes(one(sp.tab)) ? (one(sp.tab) as (typeof TABS)[number]) : (new Date().getHours() >= 16 && day === today ? "end" : "start");
  const data = await loadChecks(me.id);
  let next = addDays(day, 1);
  while (weekday(next) > 4) next = addDays(next, 1);
  return (
    <div className="home">
      <div className="noprint">
        <PageHead href="/misc/checks" title="업무 체크리스트" mark="출근 · 지시 · 요청 · 퇴근"
          desc="그 순간에 딱 필요한 체크만. 어제 퇴근 때 적은 '내일 제일 먼저'와 못 끝낸 일은 오늘 출근 체크로, 지시는 요청 체크로, 답을 기다리는 요청은 퇴근 체크로 자동으로 이어집니다" />
      </div>
      <ChecksClient key={day} init={data} day={day} today={today} start0={startOf(data, day)} prevDay={prevWorkday(day)} nextDay={next} tab0={tab0} wd={weekday(day)} />
    </div>
  );
}
