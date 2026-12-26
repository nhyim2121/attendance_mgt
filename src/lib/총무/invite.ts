/** 사내 행사 초대장 (2026-12-26 시안 B 모바일 · C 접이 카드 적용). 확정 현수막 디자인(남색 + 금색).
 *  서버(앱스 스크립트 파일 채우기)·화면(미리보기, 인쇄) 같이 쓰는 순수 함수만 둔다.
 *  문구는 settings 'ga_event_invite', 일시·장소·식순은 준비 보드(ga_event_prep)에서. */

export const INVITE_KEY = "ga_event_invite";
export interface InviteText { to: string; title: string; sub: string; greet: string; addr: string; ask: string }
export interface InviteData { text: InviteText; date: string; time: string; place: string; prog: { start: string; title: string }[] }

export const DEFAULT_INVITE: InviteText = {
  to: "에쓰엔 임직원과 가족 여러분",
  title: "함께여서 빛나는 우리",
  sub: "함께한 모든 순간에 감사드립니다.",
  greet: "올 한 해 현장과 사무실에서\n애써 주신 모든 분께 감사드립니다.\n\n한 해를 함께 마무리하는\n저녁 자리를 마련했습니다.\n소중한 가족과 함께 오셔서\n즐거운 시간 보내시기 바랍니다.",
  addr: "충남 서산시 성연면 성연3로 231",
  ask: "관리팀",
};
export const INVITE_MAX: Record<keyof InviteText, number> = { to: 40, title: 30, sub: 60, greet: 400, addr: 80, ask: 40 };

/** 저장값 → 화면 모양. 빈칸은 그대로 두고(일부러 비운 것), 없는 값만 기본으로 */
export function normInvite(v: unknown): InviteText {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_INVITE };
  for (const k of Object.keys(out) as (keyof InviteText)[]) if (typeof o[k] === "string") out[k] = (o[k] as string).replace(/\r\n?/g, "\n").trim().slice(0, INVITE_MAX[k]);
  return out;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** 을/를 */
export const eul = (s: string) => { const c = s.trim().charCodeAt(s.trim().length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 === 0 ? "를" : "을"; };
const wd = (d: string) => "일월화수목금토"[new Date(`${d}T00:00:00Z`).getUTCDay()];
export const timeKr = (t: string) => { const [h, m] = t.split(":").map(Number); return `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}시${m ? ` ${m}분` : ""}`; };

const LEAF = [[30, 172, 1], [55, 150, 1], [82, 125, 1], [110, 98, 0.95], [138, 70, 0.85], [165, 44, 0.6]] // x, y, 크기 (끝으로 갈수록 작게)
  .map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0 q-17 -31 -6 -56 q15 25 6 56z"/><path d="M0 0 q29 -11 52 3 q-29 11 -52 -3z"/></g>`).join("");
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c4"/><stop offset=".45" stop-color="#e2b65e"/><stop offset=".75" stop-color="#b8843a"/><stop offset="1" stop-color="#f3d58f"/></linearGradient>
<linearGradient id="gr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8843a"/><stop offset=".5" stop-color="#ffe9ae"/><stop offset="1" stop-color="#c8963f"/></linearGradient>
<symbol id="frond" viewBox="0 0 200 200"><path d="M10 190 Q90 120 190 20" fill="none" stroke="url(#g)" stroke-width="3"/><g fill="url(#g)">${LEAF}</g></symbol>
<symbol id="ribbon" viewBox="0 0 200 200"><path d="M0 40 C60 10 90 90 140 70 S190 120 200 180" fill="none" stroke="url(#gr)" stroke-width="9" stroke-linecap="round"/></symbol>
<symbol id="spark" viewBox="0 0 20 20"><path d="M10 0 L11.6 8.4 L20 10 L11.6 11.6 L10 20 L8.4 11.6 L0 10 L8.4 8.4 Z" fill="#fff3cf"/></symbol></defs></svg>`;

/** 네 귀퉁이 금색 잎·리본, 양옆에만 반짝이 (가운데 글자와 겹치지 않게). 크기는 바탕 너비에 맞춘 % */
function deco(w: number, h: number, seed: number): string {
  let s = seed;
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const L = Math.min(w, h) * 0.31, px = (n: number) => `${((n / w) * 100).toFixed(2)}%`;
  const at = (id: string, side: string, z: number, rot: number) => `<svg style="${side};width:${px(z)};aspect-ratio:1;transform:rotate(${rot}deg)"><use href="#${id}"/></svg>`;
  const out = [
    at("frond", `left:${px(-L * 0.28)};top:0;margin-top:${px(-L * 0.25)}`, L, 95), at("frond", `right:${px(-L * 0.28)};bottom:0;margin-bottom:${px(-L * 0.25)}`, L, -85),
    at("ribbon", `left:${px(-L * 0.2)};bottom:0;margin-bottom:${px(-L * 0.1)}`, L * 0.9, 10), at("ribbon", `right:${px(-L * 0.2)};top:0;margin-top:${px(-L * 0.15)}`, L * 0.9, 190),
    at("frond", `right:${px(-L * 0.18)};top:0;margin-top:${px(-L * 0.32)}`, L * 0.8, 170), at("frond", `left:${px(-L * 0.3)};bottom:0;margin-bottom:${px(-L * 0.25)}`, L * 0.8, 10),
  ];
  for (let i = 0; i < 24; i++) {
    const x = r() < 0.5 ? r() * 13 : 97 - r() * 13;
    out.push(`<svg style="left:${x.toFixed(1)}%;top:${(r() * 96).toFixed(1)}%;width:${(1.2 + r() * 3).toFixed(1)}%;aspect-ratio:1;opacity:${(0.5 + r() * 0.5).toFixed(2)}"><use href="#spark"/></svg>`);
  }
  return `<div class="deco" aria-hidden="true">${out.join("")}</div>`;
}

const css = (fonts: string) => `${fonts}
*{box-sizing:border-box}
body{margin:0;font-family:"InvBody","Malgun Gothic",sans-serif;word-break:keep-all;-webkit-text-size-adjust:100%}
.bg{position:relative;overflow:hidden;color:#fff;background:radial-gradient(ellipse 60% 55% at 50% 50%,#22336b 0%,rgba(34,51,107,0) 70%),radial-gradient(ellipse 45% 60% at 0% 0%,#3a2a7a 0%,rgba(58,42,122,0) 70%),radial-gradient(ellipse 45% 60% at 100% 100%,#3a2a7a 0%,rgba(58,42,122,0) 70%),linear-gradient(160deg,#1b2a5c,#121b45)}
.bg>*:not(.deco){position:relative}
.deco{position:absolute;inset:0;pointer-events:none}.deco svg{position:absolute;height:auto}
.jal{font-family:"InvHead","InvBody",sans-serif;font-weight:400;line-height:1.16;margin:0}
.gold{background:linear-gradient(180deg,#fff8e2 0%,#f6dc9c 35%,#d9a94f 62%,#f3d58f 82%,#b88536 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 .05em 0 #6b4a17)}
.logo{display:block;height:auto}
dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:.55em 1em;align-items:baseline}
dt{color:#8f651a;font-weight:700}dd{margin:0;font-weight:700}dd small{display:block;font-weight:400;font-size:.88em}
.pr{list-style:none;margin:0;padding:0}
.pr li{display:grid;grid-template-columns:4em 1fr;padding:.62em 0;border-bottom:1px solid #eadfc4}
.pr li span{font-weight:700;color:#8f651a;font-variant-numeric:tabular-nums}
.greet{white-space:pre-line;margin:0}`;

/** 금색 로고: 남색 바탕에는 밝은 금색, 밝은 바탕에는 진한 금색 (public/logo-gold*.png) */
export interface Logos { light: string; deep: string }
const SITE_LOGOS: Logos = { light: "/logo-gold.png", deep: "/logo-gold-deep.png" };
const logoImg = (src: string) => `<img class="logo" src="${src}" width="862" height="136" alt="주식회사 에쓰엔">`;
const big = (t: string) => esc(t).replace(/ +/g, "<br>");
function parts(d: InviteData) {
  const [y, m, day] = d.date.split("-").map(Number), t = d.text;
  const md = `${m}월 ${day}일(${wd(d.date)}) ${timeKr(d.time)}`;
  const prog = [...d.prog].sort((a, b) => a.start.localeCompare(b.start));
  return {
    y, m, md, dots: `${y}. ${m}. ${day}. (${wd(d.date)}) ${timeKr(d.time)}`, n: prog.length,
    info: `<dl><dt>일시</dt><dd>${y}년 ${md}</dd><dt>장소</dt><dd>${esc(d.place)}${t.addr ? `<small>${esc(t.addr)}</small>` : ""}</dd></dl>`,
    prog: prog.length ? `<ul class="pr">${prog.map((p) => `<li><span>${esc(p.start)}</span>${esc(p.title)}</li>`).join("")}</ul>` : "",
    map: `https://map.naver.com/p/search/${encodeURIComponent(t.addr || d.place)}`,
  };
}

/** 사이트 안에서 쓰는 글꼴 (미리보기·카드 인쇄) */
export const siteFonts = (base = "/fonts") => `@font-face{font-family:"InvHead";src:url("${base}/Jalnan2.otf")}
@font-face{font-family:"InvBody";src:url("${base}/Paperlogy-400.ttf");font-weight:400}
@font-face{font-family:"InvBody";src:url("${base}/Paperlogy-700.ttf");font-weight:700}`;

/** 접이 카드: A4 가로 2쪽 (바깥면·안쪽 면). 양면·짧은 쪽 넘김으로 인쇄해 반으로 접는다 */
export function cardHtml(d: InviteData, fonts = siteFonts(), logo = SITE_LOGOS): string {
  const p = parts(d), t = d.text, fs = Math.min(4.8, (4.8 * 10) / Math.max(1, p.n));
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>송년회 초대장 카드</title><style>${css(fonts)}
.sheet{width:297mm;height:210mm;display:grid;grid-template-columns:1fr 1fr;color:#1b2347;overflow:hidden}
.paper{background:#fffdf7}
.half{height:210mm;display:flex;flex-direction:column}
.cover{align-items:center;text-align:center;padding:30mm 12mm 22mm}.cover .logo{width:58mm}
.cover .jal{font-size:19mm;margin-top:24mm;white-space:nowrap}.cover .sub{font-size:5.4mm;font-weight:700;margin:9mm 0 0}
.cover .day{margin:auto 0 0;font-size:6.2mm;font-weight:700;color:#f3dfae}
.back{align-items:center;justify-content:flex-end;padding-bottom:24mm}.back .logo{width:52mm}
.in{padding:21mm 17mm 18mm}.in+.in{border-left:.3mm solid #eadfc4}
.in h2{font-size:8mm;margin:0 0 9mm;color:#1b2a5c;line-height:1.35}.greet{font-size:5.1mm;line-height:2}
.sign{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;font-size:4.8mm;font-weight:700}.sign .logo{width:46mm}
.in dl{font-size:5mm}.in h3{font-size:5.6mm;margin:11mm 0 3mm;color:#1b2a5c}.in .pr{font-size:${fs.toFixed(2)}mm}
.ask{margin:auto 0 0;font-size:4.2mm;color:#4d5470}
@page{size:A4 landscape;margin:0}
@media screen{body{background:#e9ebf0;padding:4px}.sheet{zoom:.62;margin:0 0 30px;box-shadow:0 6px 24px #0003}}
@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}.sheet{break-inside:avoid}.sheet+.sheet{break-before:page}}
</style></head><body>${DEFS}
<div class="sheet paper"><div class="half back">${logoImg(logo.deep)}</div><div class="half" style="background:#121b45"><div class="half bg cover">${deco(148.5, 210, 5)}${logoImg(logo.light)}<h1 class="jal gold">${big(t.title)}</h1><p class="sub">${esc(t.sub)}</p><p class="day">${p.dots}</p></div></div></div>
<div class="sheet paper"><div class="half in"><h2 class="jal">${esc(t.to)}${eul(t.to)}<br>초대합니다</h2><p class="greet">${esc(t.greet)}</p><div class="sign"><span>${p.y}년 ${p.m}월</span>${logoImg(logo.deep)}</div></div>
<div class="half in">${p.info}${p.prog ? `<h3>이날 순서</h3>${p.prog}` : ""}<p class="ask">가족 동반 환영${t.ask ? ` · 문의 ${esc(t.ask)}` : ""}</p></div></div>
</body></html>`;
}

/** 모바일 초대장: party-script/Index.html 의 __칸__ 을 채운다. 앱스 스크립트에 올릴 것과 사이트 미리보기가 같은 틀 */
export function fillMobile(tpl: string, d: InviteData, fonts = siteFonts(), logo = SITE_LOGOS): string {
  const p = parts(d), t = d.text;
  const m: Record<string, string> = {
    CSS: css(fonts), DEFS, LOGO: logoImg(logo.light), LOGO_DEEP: logoImg(logo.deep), DECO_ENV: deco(390, 780, 9), DECO_HERO: deco(390, 640, 5),
    TO: esc(t.to), TITLE: big(t.title), SUB: esc(t.sub), GREET: esc(t.greet), WHEN: p.md, PLACE: esc(d.place),
    INFO: p.info, MAP: p.map, PROG: p.prog ? `<section class="blk"><h2 class="jal">이날 순서</h2>${p.prog}</section>` : "", ASK: t.ask ? `문의 ${esc(t.ask)}` : "",
  };
  return tpl.replace(/__([A-Z_]+?)__/g, (all, k: string) => m[k] ?? all);
}
/** 사이트 미리보기용: 앱스 스크립트 틀 글을 마감된 모습으로 */
export const previewMobile = (html: string) => html.replace(/<\?!=[\s\S]*?\?>/g, "true");
