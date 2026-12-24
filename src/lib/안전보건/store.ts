/** 04 산업안전보건 저장 (설정 표 settings): 연간 일정 · 할 일 완료 · 직접 추가한 할 일 · 안전 현황판 · 이행 보고 · 법령 확인.
 *  법령 확인: 국가법령정보센터 Open API(DRF)로 근거 법령의 시행일을 하루 한 번 받아, 처음 본 날짜와 달라지면 '개정 확인'을 띄운다.
 *  인증키(OC = open.law.go.kr에 등록한 아이디)는 업무 구분 화면에서 넣는다 (환경변수 LAW_OC가 있으면 그것). */
import * as store from "../store";
import { todayKst } from "../time";
import { type DoneMap, examplePlan, LAWS, type LawState, type Plan, type Report, type Rule } from "./core";

export interface Board { lastAccident: string; goal: number; slogan: string; sloganNote: string; ex?: boolean }
/** 처음 = 시안 D 예시 (편집에서 저장하면 ex가 빠진다) */
export const DEFAULT_BOARD: Board = { ex: true, lastAccident: "2025-10-31", goal: 500, slogan: "지게차 통로, 사람은 노란 선 밖으로", sloganNote: "이달의 안전 한마디" };
export interface LawCheck { checkedAt: string; items: Record<string, LawState>; error: string; oc: string }
export interface TaskConf { custom: Rule[]; hidden: string[]; since: string }

const K = { plan: "ehs_plan", done: "ehs_done", tasks: "ehs_tasks", board: "ehs_board", law: "ehs_law", report: "ehs_report" };

export const loadPlan = async (): Promise<Plan> => store.getSetting<Plan | null>(K.plan, null).then((p) => p ?? examplePlan());
export const savePlan = (p: Plan) => store.setSetting(K.plan, p);
export const loadDone = () => store.getSetting<DoneMap>(K.done, {});
export const saveDone = (d: DoneMap) => store.setSetting(K.done, d);
export async function loadTasks(): Promise<TaskConf> {
  const t = await store.getSetting<TaskConf | null>(K.tasks, null);
  if (t) return t;
  const first = { custom: [], hidden: [], since: todayKst() }; // 쓰기 시작한 날: 그 전 기간은 '지난 기간 안 함'으로 세지 않는다
  await store.setSetting(K.tasks, first);
  return first;
}
export const saveTasks = (t: TaskConf) => store.setSetting(K.tasks, t);
export const loadBoard = async (): Promise<Board> => { const b = await store.getSetting<Partial<Board> | null>(K.board, null); return b ? { ...DEFAULT_BOARD, ex: undefined, ...b } : DEFAULT_BOARD; };
export const saveBoard = (b: Board) => store.setSetting(K.board, b);
export const loadReports = () => store.getSetting<Record<string, Report>>(K.report, {});
export const saveReports = (r: Record<string, Report>) => store.setSetting(K.report, r);
export const loadLaw = async (): Promise<LawCheck> => ({ checkedAt: "", items: {}, error: "", oc: "", ...(await store.getSetting<Partial<LawCheck>>(K.law, {})) });
export const saveLaw = (l: LawCheck) => store.setSetting(K.law, l);

/** DRF 검색 결과에서 그 이름의 시행일 (YYYYMMDD) */
function pickDate(json: unknown, name: string): string {
  const want = name.replace(/\s+/g, "");
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== "object") return;
    const o = v as Record<string, unknown>;
    const nm = String(o["법령명한글"] ?? o["행정규칙명"] ?? "").replace(/\s+/g, "");
    const d = String(o["시행일자"] ?? o["발령일자"] ?? "");
    if (nm === want && /^\d{8}$/.test(d)) out.push(d);
    Object.values(o).forEach(walk);
  };
  walk(json);
  return out.sort().at(-1) ?? "";
}

/** 법령 시행일 받아 오기. force가 아니면 12시간에 한 번. 인증키가 없으면 하지 않는다 */
export async function checkLaws(force = false): Promise<LawCheck> {
  const cur = await loadLaw();
  const oc = (process.env.LAW_OC || cur.oc || "").trim();
  if (!oc) return cur;
  if (!force && cur.checkedAt && Date.now() - Date.parse(cur.checkedAt) < 12 * 3600e3) return cur;
  const items = { ...cur.items };
  const errs: string[] = [];
  await Promise.all(LAWS.map(async (l) => {
    try {
      const url = `https://www.law.go.kr/DRF/lawSearch.do?OC=${encodeURIComponent(oc)}&target=${l.target}&type=JSON&display=20&query=${encodeURIComponent(l.name)}`;
      const r = await fetch(url, { signal: AbortSignal.timeout(6000), cache: "no-store" });
      const text = await r.text();
      const date = pickDate(JSON.parse(text), l.name);
      if (!date) throw new Error("결과 없음");
      items[l.key] = { date, seen: items[l.key]?.seen || date }; // 처음 받은 날짜 = 확인한 것으로
    } catch (e) {
      errs.push(`${l.name}: ${e instanceof Error ? e.message : e}`);
    }
  }));
  const next = { ...cur, items, checkedAt: new Date().toISOString(), error: errs.length === LAWS.length ? `법령 정보를 받지 못했습니다 (인증키·인터넷 확인). ${errs[0]}` : errs.join(" / ") };
  await saveLaw(next);
  return next;
}
