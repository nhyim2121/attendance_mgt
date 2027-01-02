/** 이 PC에서 켜져 있는 Calendar Task(캘린더 목록) 읽기 — 서버 전용, 읽기 전용 (2027-01-02)
 *  프로그램에 든 desktopcal-mcp.exe를 잠깐 띄워 날짜 칸(items_get)만 묻는다. 쓰기 도구는 부르지 않는다.
 *  설정은 .env.local: CALENDAR_TASK_EXE · CALENDAR_TASK_ENV(연결 키, JSON) · CALENDAR_TASK_OWNER(이 달력 주인의 로그인 아이디).
 *  달력은 한 사람 것이므로 주인 계정에서만 쓸 수 있다. */
import "server-only";
import { spawn } from "node:child_process";
import { type CalLine, parseDay, type RawLine } from "./calLines";

export const ownsCalendar = (loginId: string) => !!process.env.CALENDAR_TASK_EXE && !!process.env.CALENDAR_TASK_OWNER && process.env.CALENDAR_TASK_OWNER === loginId;

const LIMIT = 15000;
type Reply = { id?: number; result?: { content?: { text?: string }[]; isError?: boolean }; error?: unknown };

export async function readCalendar(days: string[]): Promise<CalLine[]> {
  const env = JSON.parse(process.env.CALENDAR_TASK_ENV || "{}") as Record<string, string>;
  const child = spawn(process.env.CALENDAR_TASK_EXE!, [], { env: { ...process.env, ...env }, windowsHide: true, stdio: ["pipe", "pipe", "ignore"] });
  const wait = new Map<number, (r: Reply) => void>();
  let id = 0, buf = "";
  let fail: (e: Error) => void = () => {};
  const broken = new Promise<never>((_, no) => { fail = no; });
  const timer = setTimeout(() => fail(new Error("시간 초과")), LIMIT);
  child.on("error", fail);
  child.stdin.on("error", fail);
  child.on("exit", () => fail(new Error("연결 끊김")));
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (d: string) => {
    buf += d;
    for (let i = buf.indexOf("\n"); i >= 0; i = buf.indexOf("\n")) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("{")) continue;
      try { const m = JSON.parse(line) as Reply; if (m.id !== undefined) { wait.get(m.id)?.(m); wait.delete(m.id); } } catch { /* 알 수 없는 줄 */ }
    }
  });
  const send = (o: object) => child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...o })}\n`);
  const call = (method: string, params: object) => new Promise<Reply>((ok) => { const n = ++id; wait.set(n, ok); send({ id: n, method, params }); });
  const work = async () => {
    const hi = await call("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "weekly-log", version: "1" } });
    if (hi.error) throw new Error("연결 거절");
    send({ method: "notifications/initialized" });
    return (await Promise.all(days.map(async (date) => {
      const r = await call("tools/call", { name: "items_get", arguments: { date } });
      if (r.error || r.result?.isError) throw new Error("날짜 칸 읽기 실패");
      const v = JSON.parse(r.result?.content?.map((c) => c.text ?? "").join("") || "{}") as { lines?: RawLine[] };
      if (!Array.isArray(v.lines)) throw new Error("날짜 칸 모양이 다름");
      return parseDay(date, v.lines);
    }))).flat();
  };
  try { return await Promise.race([work(), broken]); }
  finally { clearTimeout(timer); broken.catch(() => {}); child.kill(); }
}
