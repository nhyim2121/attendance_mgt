/** 사이트 감시 실행기 (작업 스케줄러가 창 없이 실행).
 *
 * - 이미 8501 포트에서 사이트가 돌고 있으면 아무것도 하지 않고 끝낸다 (중복 실행 방지).
 * - Supabase(Docker)를 켜고, 저장소를 백업하고 PC 보안점검(security-check.mjs)을 한 뒤 사이트를 켠다. 사이트가 멈추면 몇 초 뒤 다시 켠다.
 * - 1분마다 건강 점검: DB(Docker)가 꺼지면 다시 켜고, 사이트가 3분째 응답이 없으면 강제로 다시 켠다.
 *   DB는 켜져 있는데 포트로 연결이 안 되면 원인을 기록하고, 포트를 쓸 수 있으면 DB 컨테이너를 다시 시작한다.
 * - 10분마다 DB 백업(바뀌었을 때만), 1시간마다 업무 자료 폴더 백업.
 * - 08~20시 2시간마다 입찰 공고 자동 불러오기 (/api/bid/fetch, .env.local BID_CRON_KEY).
 * - 매일 18시 주간업무일지 자동 저장 (/api/misc/weekly/auto, 같은 BID_CRON_KEY). 18시에 꺼져 있었으면 그날 켜진 뒤에 한다.
 * - 서버 출력: 데이터/logs/server-YYYYMMDD.log, 재시작 기록: 데이터/logs/watchdog.log
 * 실행: node 자동실행/run-server.mjs   (먼저 npm run build)
 */
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { createConnection, createServer } from "node:net";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const ROOT = join(import.meta.dirname, "..");
const LOGS = join(ROOT, "데이터", "logs");
const PORT = 8501;
mkdirSync(LOGS, { recursive: true });

const stamp = () => new Date().toLocaleString("sv-SE", { timeZone: "Asia/Seoul" });
const log = (msg) => appendFileSync(join(LOGS, "watchdog.log"), `${stamp()} ${msg}\n`, "utf8");

function portInUse(port = PORT) {
  return new Promise((res) => {
    const s = createConnection({ host: "127.0.0.1", port });
    s.setTimeout(1000);
    s.once("connect", () => { s.destroy(); res(true); });
    s.once("error", () => res(false));
    s.once("timeout", () => { s.destroy(); res(false); });
  });
}

/** 이 포트를 새로 열 수 있는지: "ok" 또는 오류 코드 (EACCES = Windows가 예약한 포트) */
function portBindable(port) {
  return new Promise((res) => {
    const s = createServer();
    s.once("error", (e) => res(e.code ?? "ERROR"));
    s.listen(port, "0.0.0.0", () => s.close(() => res("ok")));
  });
}

/** .env.local 의 한 값 (감시기는 Next가 아니라서 직접 읽는다) */
function envValue(name) {
  try {
    const line = readFileSync(join(ROOT, ".env.local"), "utf8").split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
    return line ? line.slice(name.length + 1).trim() : "";
  } catch { return ""; }
}

/** 입찰 공고 자동 불러오기: 한국 시각 08~20시, 2시간마다 */
function scheduleBidFetch() {
  let last = 0;
  setInterval(async () => {
    const hour = Number(stamp().slice(11, 13));
    if (hour < 8 || hour > 20 || Date.now() - last < 2 * 3600e3) return;
    const key = envValue("BID_CRON_KEY");
    if (!key || !envValue("DATA_GO_KR_KEY")) return;
    last = Date.now();
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/api/bid/fetch`, { method: "POST", headers: { "x-cron-key": key }, signal: AbortSignal.timeout(10 * 60e3) });
      const j = await res.json().catch(() => ({}));
      log(`입찰 공고 자동 불러오기: ${j.message ?? res.status}`);
    } catch (e) { log(`입찰 공고 자동 불러오기 실패: ${e.message}`); }
  }, 5 * 60e3);
}

/** 주간업무일지 자동 저장: 매일 18시. 실패하면 10분 뒤 다시 (그날 안에서만). 끝낸 날짜는 파일에 적어 감시기를 다시 켜도 두 번 하지 않는다 */
function scheduleWeeklySave() {
  const mark = join(LOGS, "weekly-auto.txt");
  const doneDay = () => { try { return readFileSync(mark, "utf8").trim(); } catch { return ""; } };
  let tried = 0, busy = false, lastError = "";
  setInterval(async () => {
    const now = stamp(), key = envValue("BID_CRON_KEY");
    if (busy || Number(now.slice(11, 13)) < 18 || doneDay() === now.slice(0, 10) || Date.now() - tried < 10 * 60e3) return;
    if (!key || !envValue("CALENDAR_TASK_EXE") || !(await portInUse())) return;
    busy = true; tried = Date.now();
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/api/misc/weekly/auto`, { method: "POST", headers: { "x-cron-key": key }, signal: AbortSignal.timeout(2 * 60e3) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) throw new Error(j.message ?? `응답 ${res.status}`);
      writeFileSync(mark, now.slice(0, 10), "utf8");
      log(`주간업무일지 자동 저장: ${j.message}`);
      lastError = "";
    } catch (e) {
      if (e.message !== lastError) log(`주간업무일지 자동 저장 실패 (10분마다 다시 시도): ${e.message}`);
      lastError = e.message;
    } finally { busy = false; }
  }, 30e3);
}

/** 자동 백업: 사이트가 켜져 있는 동안 10분마다 DB(바뀌었을 때만 새 파일), 1시간마다 업무 자료 폴더 */
function scheduleBackups() {
  let busy = false, tick = 0;
  setInterval(() => {
    if (busy) return;
    busy = true;
    tick++;
    const jobs = ["node 자동실행/backup-db.mjs", ...(tick % 6 === 0 ? ["node 자동실행/backup-files.mjs"] : [])];
    const next = () => {
      const cmd = jobs.shift();
      if (!cmd) { busy = false; return; }
      const p = spawn(cmd, { cwd: ROOT, windowsHide: true, shell: true, stdio: "ignore" });
      p.on("exit", (code) => { if (code) log(`자동 백업 실패 (${cmd}, 코드 ${code})`); next(); });
      p.on("error", (e) => { log(`자동 백업 실패 (${cmd}): ${e.message}`); next(); });
    };
    next();
  }, 10 * 60e3);
}

/** 지금 돌고 있는 사이트 프로세스 (건강 점검이 멈춘 사이트를 끄는 데 씀) */
let current = null;

/** 건강 점검 (2026-12-10): 1분마다
 * - 데이터베이스(Supabase 컨테이너)가 꺼져 있으면 Docker Desktop·Supabase를 다시 켠다 (절전 복귀·Docker 오류 대비)
 * - 사이트 프로세스는 살아 있는데 3번 연속 응답이 없으면 (멈춤) 강제로 끈다 → 아래 반복문이 다시 켠다 */
function scheduleHealthCheck() {
  let fails = 0, dbBusy = false, dbPortFails = 0, dbPortTried = 0, dbPortReserved = false;
  const dbUp = () => {
    const r = spawnSync('docker ps --filter "name=supabase_db_caps-attendance-app" --format "{{.Status}}"',
      { cwd: ROOT, windowsHide: true, shell: true, encoding: "utf8", timeout: 20_000 });
    return r.status === 0 && /^Up/m.test(r.stdout || "");
  };
  const reviveDb = () => {
    dbBusy = true;
    log("데이터베이스가 꺼져 있어 다시 켭니다.");
    if (spawnSync("docker info", { windowsHide: true, shell: true, timeout: 20_000 }).status !== 0) {
      const exe = "C:\\Program Files\\Docker\\Docker\\Docker Desktop.exe";
      if (existsSync(exe)) spawn(exe, [], { detached: true, stdio: "ignore", windowsHide: true }).unref();
    }
    let tries = 0;
    const attempt = () => {
      const p = spawn("npx supabase start", { cwd: ROOT, windowsHide: true, shell: true, stdio: "ignore" });
      p.on("exit", (code) => {
        if (code === 0) { log("데이터베이스를 다시 켰습니다."); dbBusy = false; }
        else if (++tries < 30) setTimeout(attempt, 10_000);
        else { log("데이터베이스를 다시 켜지 못했습니다 (5분 시도). 다음 점검 때 다시 시도합니다."); dbBusy = false; }
      });
      p.on("error", () => { dbBusy = false; });
    };
    attempt();
  };
  /** DB 컨테이너는 켜져 있는데 PC에서 연결이 안 되는 경우 (2026-12-31: Windows가 54321·54322번을 예약해 생긴 문제) */
  const checkDbPorts = async () => {
    const closed = [];
    for (const port of [54321, 54322]) if (!(await portInUse(port))) closed.push(port);
    if (!closed.length) {
      if (dbPortTried || dbPortReserved) log("데이터베이스 포트 연결이 돌아왔습니다.");
      dbPortFails = dbPortTried = 0; dbPortReserved = false;
      return;
    }
    if (++dbPortFails < 2) return; // 두 번 연속일 때만
    const states = await Promise.all(closed.map(portBindable));
    if (states.includes("EACCES")) {
      if (!dbPortReserved) log(`데이터베이스 포트 ${closed.join("·")}번을 Windows가 예약해 연결할 수 없습니다. 관리자 터미널에서 net stop winnat → netsh int ipv4 add excludedportrange protocol=tcp startport=54320 numberofports=10 → net start winnat 을 실행하세요.`);
      dbPortReserved = true; // 기록은 한 번만, 예약이 풀렸는지는 1분마다 다시 본다
      return;
    }
    if (Date.now() - dbPortTried < 10 * 60e3) return; // 다시 시작은 10분에 한 번
    dbPortTried = Date.now();
    log(`데이터베이스 포트 ${closed.join("·")}번에 연결되지 않아 DB 컨테이너를 다시 시작합니다.`);
    dbBusy = true;
    const p = spawn("docker restart supabase_db_caps-attendance-app supabase_kong_caps-attendance-app", { windowsHide: true, shell: true, stdio: "ignore" });
    p.on("exit", (code) => { if (code) log(`DB 컨테이너를 다시 시작하지 못했습니다 (코드 ${code}).`); dbBusy = false; });
    p.on("error", () => { dbBusy = false; });
  };
  setInterval(async () => {
    if (!dbBusy) { if (dbUp()) await checkDbPorts(); else reviveDb(); }
    const c = current;
    if (!c || c.proc.exitCode !== null || Date.now() - c.started < 120_000) { fails = 0; return; }
    try {
      await fetch(`http://127.0.0.1:${PORT}/`, { redirect: "manual", signal: AbortSignal.timeout(20_000) });
      fails = 0;
    } catch {
      if (++fails >= 3) {
        log("사이트가 3분째 응답이 없어 강제로 끄고 다시 켭니다.");
        fails = 0;
        spawnSync(`taskkill /T /F /PID ${c.proc.pid}`, { windowsHide: true, shell: true });
      }
    }
  }, 60_000);
}

// shell: true에는 명령을 문자열 하나로 넘긴다 (인자 배열을 같이 넘기면 Node가 DEP0190 경고를 띄움)
const run = (cmd) => spawnSync(cmd, { cwd: ROOT, windowsHide: true, shell: true, encoding: "utf8" });

async function main() {
  if (await portInUse()) {
    log(`${PORT} 포트에서 이미 사이트가 실행 중이라 감시기를 끝냅니다.`);
    return;
  }
  // Docker Desktop이 꺼져 있으면 직접 켠다 (로그아웃·절전 뒤 자동 시작이 안 되는 경우 대비)
  if (run("docker info").status !== 0) {
    const exe = "C:\\Program Files\\Docker\\Docker\\Docker Desktop.exe";
    if (existsSync(exe)) {
      log("Docker Desktop이 꺼져 있어 켭니다.");
      spawn(exe, [], { detached: true, stdio: "ignore", windowsHide: true }).unref();
    }
  }
  // Docker Desktop이 막 켜지는 중일 수 있어 최대 5분 기다린다
  for (let i = 0; ; i++) {
    const r = run("npx supabase start");
    if (r.status === 0) break;
    if (i >= 30) throw new Error(`Supabase를 켜지 못했습니다: ${(r.stderr || r.stdout).slice(-300)}`);
    if (i === 0) log("Supabase(Docker)를 기다리는 중...");
    await sleep(10_000);
  }
  run("node 자동실행/backup-db.mjs");
  run("node 자동실행/backup-files.mjs"); // 업무 영역 자료 폴더 백업·작업기록
  run("node 자동실행/security-check.mjs"); // PC 보안점검 (PC를 켤 때마다, 2026-11-12) — 결과는 대시보드·보안 점검 기록 대장
  if (!existsSync(join(ROOT, ".next", "BUILD_ID"))) {
    log("빌드가 없어 npm run build를 실행합니다.");
    run("npm run build");
  }

  scheduleBidFetch();
  scheduleWeeklySave();
  scheduleBackups();
  scheduleHealthCheck();
  let quickFails = 0;
  for (;;) {
    const started = Date.now();
    const day = stamp().slice(0, 10).replaceAll("-", "");
    const out = openSync(join(LOGS, `server-${day}.log`), "a");
    const proc = spawn("npm run start", {
      cwd: ROOT, windowsHide: true, shell: true, stdio: ["ignore", out, out],
      env: { ...process.env, NODE_ENV: "production" },
    });
    current = { proc, started };
    log(`사이트 시작 (PID ${proc.pid})`);
    const code = await new Promise((res) => proc.on("exit", res));
    log(`사이트가 멈춤 (종료 코드 ${code})`);
    // 켜자마자 계속 멈추면 점점 길게 기다린다 (최대 60초)
    quickFails = Date.now() - started < 60_000 ? quickFails + 1 : 0;
    const wait = Math.min(60, 5 * (quickFails + 1));
    log(`${wait}초 뒤 다시 켭니다.`);
    await sleep(wait * 1000);
  }
}

main().catch((exc) => { // 감시기 자체 오류도 기록 (작업 스케줄러가 다시 실행)
  log(`감시기 오류: ${exc.message}`);
  process.exit(1);
});
