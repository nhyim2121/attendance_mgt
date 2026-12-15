/** 환영 화면을 캔버스에 그린다 (2026-12-15): 영상 내려받기(MediaRecorder)·이미지 저장용.
 *  화면(GuestDesk의 .gg-a3, ga-guest.css)과 같은 장면·움직임을 시간 t(ms)로 다시 그린다.
 *  장면 = WELCOME → 기업마다 한 장면 → 마무리, 장면 길이 dur. 크기 단위 u = 너비의 1% (CSS의 cqw). */
import type { GuestForm } from "@/lib/총무/guest";

const WD = "일월화수목금토";
const US = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "long", day: "numeric", year: "numeric" });
const HEAD = "Jalnan2", BODY = "Paperlogy";
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const easeOut = (x: number) => 1 - (1 - x) ** 3;
const easeBack = (x: number) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const ping = (t: number, period: number) => { const p = (t / period) % 2; const x = p < 1 ? p : 2 - p; return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; };

export const loadFonts = () => Promise.all([
  document.fonts.load(`40px ${HEAD}`), document.fonts.load(`600 40px ${BODY}`), document.fonts.load(`800 40px ${BODY}`),
]).catch(() => []);
export const loadLogo = (src = "/logo.png") => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
/** 기업 로고들 (장면 순서 = 이름 있는 기업 순서) */
export const loadCoLogos = (f: GuestForm) => Promise.all(f.cos.filter((c) => c.ko || c.en).map((c) => (c.logo ? loadLogo(c.logo) : Promise.resolve(null))));

export function sceneCount(f: GuestForm) { return f.cos.filter((c) => c.ko || c.en).length + 2; }

type Line = { text: string; font: string; size: number; color: string; gap: number; anim: "rise" | "zoom"; delay: number; pills?: string[]; img?: HTMLImageElement };

export function drawWelcome(ctx: CanvasRenderingContext2D, W: number, H: number, f: GuestForm, t: number, dur: number, logo: HTMLImageElement | null, coLogos: (HTMLImageElement | null)[] = []) {
  const u = W / 100;
  const th = f.th;
  const ink = th === "t2" ? "#17213a" : "#ffffff";
  // ---- 배경
  const base = th === "t2" ? "#f4f6fb" : th === "t3" ? "#0b1730" : "#0a2f7c";
  ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
  const d = ping(t, 18000);
  const glow = (cx: number, cy: number, r: number, c: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c); g.addColorStop(1, `${c}00`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  };
  const dx = d * 0.04 * W, dy = -d * 0.03 * H;
  if (th === "t1") { glow(0.3 * W + dx, 0.3 * H + dy, 0.5 * W, "#2f63d6"); glow(0.8 * W + dx, 0.7 * H + dy, 0.45 * W, "#1d4fbf"); }
  if (th === "t2") { glow(0.3 * W + dx, 0.3 * H + dy, 0.5 * W, "#ffffff"); glow(0.8 * W + dx, 0.7 * H + dy, 0.45 * W, "#e7edf8"); }
  if (th === "t3") {
    glow(0.75 * W + dx, 0.25 * H + dy, 0.35 * W, "#24345e");
    for (let i = 0; i < 40; i++) {
      ctx.globalAlpha = 0.15 + 0.75 * ping(t + (i % 7) * 400, 3000);
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(((i * 37) % 100) / 100 * W, ((i * 53) % 70) / 100 * H, 0.2 * u, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const o1 = ping(t, 9000), o2 = ping(t, 12000);
  ctx.globalAlpha = 0.5; ctx.fillStyle = th === "t2" ? "#dbe5f7" : "#3b6fd8";
  ctx.beginPath(); ctx.arc(W + 6 * u - 15 * u - 3 * u * o1, -8 * u + 15 * u + 4 * u * o1, 15 * u, 0, 7); ctx.fill();
  ctx.globalAlpha = 0.35; ctx.fillStyle = th === "t2" ? "#fbd5d4" : "#e84340";
  ctx.beginPath(); ctx.arc(-4 * u + 8 * u - 3 * u * o2, H + 5 * u - 8 * u + 4 * u * o2, 8 * u, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
  // 빛 지나감 (7초마다)
  const sp = (t % 7000) / 7000;
  if (sp < 0.6) {
    const x = -40 * u + (160 * u) * easeOut(sp / 0.6);
    ctx.save(); ctx.transform(1, 0, -0.36, 1, 0, 0);
    const g = ctx.createLinearGradient(x, 0, x + 30 * u, 0); g.addColorStop(0, "#ffffff00"); g.addColorStop(0.5, "#ffffff22"); g.addColorStop(1, "#ffffff00");
    ctx.fillStyle = g; ctx.fillRect(x, 0, 30 * u + H * 0.36, H); ctx.restore();
  }
  // 기업 장면은 그 기업 색으로 물들인다 (화면의 .tint와 같게, 장면 처음·끝에 서서히)
  {
    const cs = f.cos.filter((c) => c.ko || c.en), k = Math.floor(t / dur) % (cs.length + 2), lt0 = t % dur;
    const col = k > 0 && k <= cs.length ? cs[k - 1].c : "";
    if (col) {
      ctx.save(); ctx.globalAlpha = (th === "t2" ? 0.3 : 0.75) * Math.min(clamp(lt0 / 600), clamp((dur - lt0) / 400));
      const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, col); g.addColorStop(0.68, `${col}00`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
  }
  // 아래 띠
  const lh = 1.2 * u;
  ctx.fillStyle = "#e84340"; ctx.fillRect(0, H - lh, 0.3 * W, lh);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0.3 * W, H - lh, 0.01 * W, lh);
  ctx.fillStyle = "#0c3994"; ctx.fillRect(0.31 * W, H - lh, 0.69 * W, lh);
  // 로고
  const lgH = 3.2 * u, lgW = logo ? (logo.width / logo.height) * lgH : 14 * u;
  ctx.fillStyle = "#fff"; round(ctx, 7 * u, 5.5 * u, lgW + 3.6 * u, lgH + 2 * u, 1.4 * u); ctx.fill();
  if (logo) ctx.drawImage(logo, 8.8 * u, 6.5 * u, lgW, lgH);
  // 날짜
  const [y, m, dd] = f.d.split("-").map(Number);
  ctx.fillStyle = ink; ctx.globalAlpha = 0.85; ctx.textAlign = "right"; ctx.textBaseline = "top";
  if (y) {
    const dt = new Date(y, m - 1, dd);
    ctx.font = `600 ${1.8 * u}px ${BODY}`;
    ctx.fillText(`${y}년 ${m}월 ${dd}일 (${WD[dt.getDay()]}) ${f.t}`, W - 7 * u, 6 * u);
    ctx.fillText(US.format(dt), W - 7 * u, 6 * u + 2.5 * u);
  }
  // 아래 줄
  const fy = H - 4.5 * u - 1.3 * u - 1.7 * u;
  ctx.globalAlpha = th === "t2" ? 1 : 0.27; ctx.fillStyle = th === "t2" ? "#d0d7e2" : "#ffffff"; ctx.fillRect(7 * u, fy - 1.3 * u, W - 14 * u, 0.15 * u);
  ctx.globalAlpha = 0.85; ctx.fillStyle = ink; ctx.font = `600 ${1.7 * u}px ${BODY}`;
  ctx.textAlign = "left"; ctx.fillText([f.place, f.placeEn].filter(Boolean).join(" · "), 7 * u, fy);
  ctx.textAlign = "right"; ctx.fillText("주식회사 에쓰엔 임직원 일동 · SN Co., Ltd.", W - 7 * u, fy);
  ctx.globalAlpha = 1;

  // ---- 장면
  const cos = f.cos.filter((c) => c.ko || c.en);
  const n = cos.length + 2;
  const si = Math.floor(t / dur) % n, lt = t % dur;
  const many = cos.length > 1;
  const gold = th === "t2" ? "#e84340" : "#ffd66b";
  let lines: Line[]; let center = false;
  if (si === 0) {
    center = true;
    lines = [{ text: "WELCOME", font: HEAD, size: 13, color: ink, gap: 0, anim: "zoom", delay: 0 }, { text: f.msg, font: `600 ${BODY}`, size: 3.2, color: ink, gap: 1.6, anim: "rise", delay: 500 }];
  } else if (si === n - 1) {
    center = true;
    lines = [{ text: many ? cos.map((c) => c.ko || c.en).join(" · ") : "함께 만들어 갈 내일을 기대합니다", font: HEAD, size: 6, color: ink, gap: 0, anim: "rise", delay: 0 },
      { text: many ? "함께해 주셔서 감사합니다 · Thank you for joining us" : "Looking forward to our future together", font: `600 ${BODY}`, size: 2.6, color: ink, gap: 1.4, anim: "rise", delay: 500 }];
  } else {
    const c = cos[si - 1], im = coLogos[si - 1];
    lines = [];
    if (im) lines.push({ text: "", font: BODY, size: 5, color: ink, gap: 0, anim: "rise", delay: 0, img: im });
    lines.push({ text: many ? "Welcome · 환영합니다" : "Welcome to SN Co., Ltd.", font: `600 ${BODY}`, size: 2.4, color: ink, gap: im ? 1.6 : 0, anim: "rise", delay: 0 },
      { text: c.ko || c.en, font: HEAD, size: 7, color: ink, gap: 1.2, anim: "rise", delay: 250 });
    if (c.ko && c.en) lines.push({ text: c.en, font: `800 ${BODY}`, size: 3.2, color: ink, gap: 0.4, anim: "rise", delay: 250 });
    lines.push({ text: c.ko ? f.msg : f.msgEn, font: HEAD, size: 4.2, color: gold, gap: 2.2, anim: "rise", delay: 500 });
    lines.push({ text: c.ko ? f.msgEn : f.msg, font: `600 ${BODY}`, size: 2.2, color: ink, gap: 0, anim: "rise", delay: 800 });
    const pills = c.ppl.filter((p) => p.ko || p.en).map((p) => `${p.ko || p.en} ${p.ko ? `${p.tko || p.ten}님` : p.ten}`.trim());
    if (pills.length) lines.push({ text: "", font: `600 ${BODY}`, size: 2, color: ink, gap: 2.6, anim: "rise", delay: 1100, pills });
  }
  // 세로 비율이 낮으면(16:9 등) 장면을 줄인다
  const s = Math.min(1, (H / W) / 0.707);
  const maxW = (W - 14 * u) / s;
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
  ctx.globalAlpha = clamp(lt / 600);
  // 높이 재기
  const fontOf = (l: Line, size: number) => (l.font === HEAD ? `${size}px ${HEAD}` : `${l.font.split(" ")[0]} ${size}px ${BODY}`);
  const sized = lines.map((l) => {
    let size = l.size * u;
    if (!l.pills && !l.img) { ctx.font = fontOf(l, size); const w = ctx.measureText(l.text).width; if (w > maxW) size *= maxW / w; }
    return { ...l, px: size };
  });
  const pillRows = (l: (typeof sized)[number]) => {
    ctx.font = fontOf(l, l.px);
    const rows: { w: number; text: string }[][] = [[]]; let x = 0;
    for (const p of l.pills ?? []) {
      const w = ctx.measureText(p).width + 4 * u;
      if (x && x + w > maxW) { rows.push([]); x = 0; }
      rows[rows.length - 1].push({ w, text: p }); x += w + 1.1 * u;
    }
    return rows;
  };
  const hOf = (l: (typeof sized)[number]) => (l.img ? l.px + 1.6 * u : l.pills ? pillRows(l).length * (l.px + 1.4 * u) + (pillRows(l).length - 1) * 1.1 * u : l.px * (l.font === HEAD ? 1.2 : 1.35));
  const total = sized.reduce((a, l) => a + l.gap * u + hOf(l), 0);
  let yy = (H - total) / 2;
  const xL = 7 * u;
  for (const l of sized) {
    yy += l.gap * u;
    const p = clamp((lt - l.delay) / (l.anim === "zoom" ? 1400 : 900));
    if (l.img) {
      // 기업 로고: 흰 상자 (화면의 .clg와 같게, 높이 5u + 위아래 0.8u)
      const ih = l.px, iw = Math.min(40 * u, (l.img.width / l.img.height) * ih), x = center ? (W - iw - 2.4 * u) / 2 : xL;
      ctx.save(); ctx.globalAlpha = clamp(lt / 600) * p;
      const dy = 3 * u * (1 - easeOut(p));
      ctx.fillStyle = "#fff"; round(ctx, x, yy + dy, iw + 2.4 * u, ih + 1.6 * u, 1.2 * u); ctx.fill();
      const k = Math.min(iw / l.img.width, ih / l.img.height), dw = l.img.width * k, dh = l.img.height * k;
      ctx.drawImage(l.img, x + 1.2 * u + (iw - dw) / 2, yy + dy + 0.8 * u + (ih - dh) / 2, dw, dh);
      ctx.restore();
    } else if (l.pills) {
      let ry = yy;
      let k = 0;
      for (const row of pillRows(l)) {
        let x = center ? (W - row.reduce((a, r) => a + r.w + 1.1 * u, -1.1 * u)) / 2 : xL;
        for (const r of row) {
          const q = clamp((lt - 1100 - k * 180) / 600), sc = 0.6 + 0.4 * easeBack(q);
          ctx.save(); ctx.globalAlpha = clamp(lt / 600) * q;
          ctx.translate(x + r.w / 2, ry + (l.px + 1.4 * u) / 2); ctx.scale(sc, sc);
          ctx.fillStyle = th === "t2" ? "#e9eef7" : "#ffffff22"; round(ctx, -r.w / 2, -(l.px + 1.4 * u) / 2, r.w, l.px + 1.4 * u, (l.px + 1.4 * u) / 2); ctx.fill();
          ctx.fillStyle = l.color; ctx.font = fontOf(l, l.px); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(r.text, 0, l.px * 0.05);
          ctx.restore();
          x += r.w + 1.1 * u; k++;
        }
        ry += l.px + 1.4 * u + 1.1 * u;
      }
    } else {
      const e = easeOut(p);
      ctx.save();
      ctx.globalAlpha = clamp(lt / 600) * p;
      ctx.fillStyle = l.color; ctx.textBaseline = "top"; ctx.textAlign = center ? "center" : "left";
      const x = center ? W / 2 : xL;
      if (l.anim === "zoom") {
        const sc = 1.25 - 0.25 * e;
        ctx.translate(x, yy + l.px / 2); ctx.scale(sc, sc);
        ctx.font = fontOf(l, l.px); (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${(3 * (1 - e) + 0.2) * u}px`;
        ctx.fillText(l.text, 0, -l.px / 2);
      } else {
        ctx.font = fontOf(l, l.px);
        ctx.fillText(l.text, x, yy + 3 * u * (1 - e));
      }
      ctx.restore();
    }
    yy += hOf(l);
  }
  ctx.restore();
}

function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}

/** 한 바퀴(모든 장면)를 실시간으로 그리며 녹화 → Blob. onTick(지난 초, 전체 초) */
export async function recordWelcome(f: GuestForm, W: number, H: number, dur: number, onTick: (s: number, total: number) => void, stop: { cancel: boolean }) {
  await loadFonts();
  const logo = await loadLogo(), co = await loadCoLogos(f);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d")!;
  const types = ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
  const type = types.find((x) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(x));
  if (!type) throw new Error("이 브라우저는 영상 만들기를 지원하지 않아요 (크롬·엣지 최신판에서 해 주세요)");
  drawWelcome(ctx, W, H, f, 0, dur, logo, co);
  const stream = cv.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 10_000_000 });
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  const done = new Promise<void>((ok) => { rec.onstop = () => ok(); });
  const total = sceneCount(f) * dur;
  rec.start(1000);
  const t0 = performance.now();
  await new Promise<void>((ok) => {
    const step = () => {
      const t = performance.now() - t0;
      if (stop.cancel || t >= total) { ok(); return; }
      drawWelcome(ctx, W, H, f, t, dur, logo, co);
      onTick(t / 1000, total / 1000);
      setTimeout(step, 1000 / 30); // 창이 뒤로 가도 멈추지 않게 rAF 대신
    };
    step();
  });
  rec.stop(); stream.getTracks().forEach((x) => x.stop());
  await done;
  return { blob: new Blob(parts, { type: type.split(";")[0] }), ext: type.startsWith("video/mp4") ? "mp4" : "webm" };
}

/** 지금 장면 한 장을 이미지로 (움직임이 끝난 모습) */
export async function welcomePng(f: GuestForm, W: number, H: number, scene: number, dur: number) {
  await loadFonts();
  const logo = await loadLogo(), co = await loadCoLogos(f);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  drawWelcome(cv.getContext("2d")!, W, H, f, scene * dur + Math.min(dur * 0.8, 4000), dur, logo, co);
  return new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("이미지를 만들지 못했어요"))), "image/png"));
}

/** 빠른 영상 만들기 (2026-12-15): WebCodecs로 프레임을 시간 순서대로 바로 인코딩해 mp4를 만든다.
 *  실제 시간을 기다리지 않아 한 바퀴가 몇 초 만에 끝나고, 창이 뒤로 가도 된다. 지원 안 하는 브라우저면 null → recordWelcome(실시간 녹화)로. */
export async function encodeWelcome(f: GuestForm, W: number, H: number, dur: number, onTick: (s: number, total: number) => void, stop: { cancel: boolean }) {
  if (typeof VideoEncoder === "undefined") return null;
  const FPS = 30;
  let config: VideoEncoderConfig | null = null;
  for (const codec of ["avc1.640028", "avc1.4d0028", "avc1.42002a"]) {
    const c: VideoEncoderConfig = { codec, width: W, height: H, bitrate: 10_000_000, framerate: FPS, avc: { format: "avc" } };
    if ((await VideoEncoder.isConfigSupported(c).catch(() => null))?.supported) { config = c; break; }
  }
  if (!config) return null;
  const { Muxer, ArrayBufferTarget } = await import("mp4-muxer");
  await loadFonts();
  const logo = await loadLogo(), co = await loadCoLogos(f);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d")!;
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, video: { codec: "avc", width: W, height: H, frameRate: FPS }, fastStart: "in-memory" });
  let fail: unknown = null;
  const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { fail = e; } });
  enc.configure(config);
  const total = sceneCount(f) * dur, frames = Math.round((total / 1000) * FPS);
  for (let i = 0; i < frames; i++) {
    if (stop.cancel || fail) break;
    drawWelcome(ctx, W, H, f, (i * 1000) / FPS, dur, logo, co);
    const frame = new VideoFrame(cv, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
    enc.encode(frame, { keyFrame: i % (FPS * 2) === 0 });
    frame.close();
    if (i % 10 === 0) { onTick(i / FPS, total / 1000); await new Promise((r) => setTimeout(r, 0)); }
    while (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 5));
  }
  await enc.flush().catch((e) => { fail = fail ?? e; });
  enc.close();
  if (fail) throw fail instanceof Error ? fail : new Error("영상을 만들지 못했어요");
  if (stop.cancel) return { blob: new Blob([]), ext: "mp4" };
  muxer.finalize();
  return { blob: new Blob([target.buffer], { type: "video/mp4" }), ext: "mp4" };
}

/** 지금 장면을 A3 가로 한 장 PDF로 (인쇄 창 없이 바로 파일 저장). 그림은 300dpi JPEG 한 장을 종이 전체에 */
export async function welcomePdf(f: GuestForm, scene: number, dur: number) {
  const W = 4961, H = 3508; // A3 420×297mm @300dpi
  await loadFonts();
  const logo = await loadLogo(), co = await loadCoLogos(f);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  drawWelcome(cv.getContext("2d")!, W, H, f, scene * dur + Math.min(dur * 0.8, 4000), dur, logo, co);
  const jpg = await new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("PDF를 만들지 못했어요"))), "image/jpeg", 0.92));
  const img = new Uint8Array(await jpg.arrayBuffer());
  const PW = 1190.55, PH = 841.89; // A3 가로 (pt)
  const enc = new TextEncoder();
  const parts: Uint8Array[] = []; const offs: number[] = []; let len = 0;
  const put = (x: string | Uint8Array) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n: number, body: string | (string | Uint8Array)[]) => { offs[n] = len; put(`${n} 0 obj\n`); for (const p of Array.isArray(body) ? body : [body]) put(p); put("\nendobj\n"); };
  const draw = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
  put("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4, [`<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`, img, "\nendstream"]);
  obj(5, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
  const xref = len;
  put(`xref\n0 6\n0000000000 65535 f \n${offs.slice(1).map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}
