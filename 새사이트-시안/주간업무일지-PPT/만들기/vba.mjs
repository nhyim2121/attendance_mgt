/** PPT에 넣을 매크로 묶음(vbaProject.bin)을 글자 원본에서 바로 만든다 (MS-OVBA 규격). Office의 보안 설정을 바꾸지 않아도 된다. */
import { createRequire } from "node:module";
const { CFB } = createRequire(import.meta.url)("xlsx");

// ---- 글자 → cp949 (한글 윈도우의 VBA 글자표)
const map = new Map();
const td = new TextDecoder("euc-kr");
for (let a = 0x81; a <= 0xfe; a++) for (let b = 0x41; b <= 0xfe; b++) {
  const ch = td.decode(Uint8Array.of(a, b));
  if (ch.length === 1 && ch !== "\ufffd" && !map.has(ch)) map.set(ch, [a, b]);
}
const mbcs = (s) => Buffer.from([...s].flatMap((c) => {
  if (c.charCodeAt(0) < 128) return [c.charCodeAt(0)];
  const m = map.get(c);
  if (!m) throw new Error(`매크로에 쓸 수 없는 글자: ${c}`);
  return m;
}));

// ---- 압축 (2.4.1)
export function compress(src) {
  const out = [1];
  for (let cs = 0; cs < src.length; cs += 4096) {
    const end = Math.min(cs + 4096, src.length), body = [];
    let p = cs;
    while (p < end) {
      const fi = body.length; body.push(0);
      for (let bit = 0; bit < 8 && p < end; bit++) {
        const diff = p - cs;
        let bc = 4; while ((1 << bc) < diff) bc++;
        const maxLen = Math.min((0xffff >> bc) + 3, end - p);
        let best = 0, off = 0;
        for (let c = p - 1; c >= cs; c--) {
          let l = 0; while (l < maxLen && src[c + l] === src[p + l]) l++;
          if (l > best) { best = l; off = p - c; if (l === maxLen) break; }
        }
        if (best >= 3) {
          const tok = ((off - 1) << (16 - bc)) | (best - 3);
          body.push(tok & 255, tok >> 8); body[fi] |= 1 << bit; p += best;
        } else body.push(src[p++]);
      }
    }
    if (body.length > 4096) throw new Error("압축되지 않는 매크로 조각");
    const h = (body.length + 2 - 3) | 0xb000;
    out.push(h & 255, h >> 8, ...body);
  }
  return Buffer.from(out);
}

// ---- PROJECT 안 보호값 (2.4.3.2)
function encrypt(seed, id, data) {
  const key = [...id].reduce((t, c) => (t + c.charCodeAt(0)) & 255, 0);
  const out = [seed, seed ^ 2, seed ^ key];
  let ub = key, e1 = out[2], e2 = out[1];
  const put = (b) => { const e = b ^ ((e2 + ub) & 255); out.push(e); e2 = e1; e1 = e; ub = b; };
  for (let i = 0; i < (seed & 6) / 2; i++) put(0);
  for (const b of [data.length & 255, data.length >> 8, 0, 0, ...data]) put(b);
  return out.map((b) => b.toString(16).padStart(2, "0").toUpperCase()).join("");
}

const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
const rec = (id, data) => Buffer.concat([u16(id), u32(data.length), data]);
const uni = (s) => Buffer.from(s, "utf16le");

/** mods: [{ name(영문), code, cls }] */
export function vbaProject(mods) {
  const refs = [
    ["VBA", "*\\G{000204EF-0000-0000-C000-000000000046}#4.2#9##Visual Basic For Applications"],
    ["PowerPoint", "*\\G{91493440-5A91-11CF-8700-00AA0060263B}#2.C#0##Microsoft PowerPoint 16.0 Object Library"],
    ["stdole", "*\\G{00020430-0000-0000-C000-000000000046}#2.0#0##OLE Automation"],
    ["Office", "*\\G{2DF8D04C-5BFA-101B-BDE5-00AA0044DE52}#2.8#0##Microsoft Office 16.0 Object Library"],
  ];
  const dir = Buffer.concat([
    rec(0x01, u32(1)), rec(0x02, u32(0x412)), rec(0x14, u32(0x412)), rec(0x03, u16(949)), rec(0x04, mbcs("VBAProject")),
    rec(0x05, Buffer.alloc(0)), rec(0x40, Buffer.alloc(0)), rec(0x06, Buffer.alloc(0)), rec(0x3d, Buffer.alloc(0)),
    rec(0x07, u32(0)), rec(0x08, u32(0)), u16(0x09), u32(4), u32(1), u16(0), rec(0x0c, Buffer.alloc(0)), rec(0x3c, Buffer.alloc(0)),
    ...refs.flatMap(([n, lib]) => [rec(0x16, mbcs(n)), rec(0x3e, uni(n)), rec(0x0d, Buffer.concat([u32(lib.length), mbcs(lib), Buffer.alloc(6)]))]),
    rec(0x0f, u16(mods.length)), rec(0x13, u16(0xffff)),
    ...mods.flatMap((m) => [
      rec(0x19, mbcs(m.name)), rec(0x47, uni(m.name)), rec(0x1a, mbcs(m.name)), rec(0x32, uni(m.name)),
      rec(0x1c, Buffer.alloc(0)), rec(0x48, Buffer.alloc(0)), rec(0x31, u32(0)), rec(0x1e, u32(0)), rec(0x2c, u16(0xffff)),
      rec(m.cls ? 0x22 : 0x21, Buffer.alloc(0)), rec(0x2b, Buffer.alloc(0)),
    ]),
    rec(0x10, Buffer.alloc(0)),
  ]);
  const attr = (m) => `Attribute VB_Name = "${m.name}"\r\n` + (m.cls
    ? 'Attribute VB_Base = "0{FCFB3D2A-A0FA-1068-A738-08002B3371B5}"\r\nAttribute VB_GlobalNameSpace = False\r\nAttribute VB_Creatable = False\r\nAttribute VB_PredeclaredId = False\r\nAttribute VB_Exposed = False\r\nAttribute VB_TemplateDerived = False\r\nAttribute VB_Customizable = False\r\n' : "");
  const id = "{5B1E5C0A-7C2D-4E63-9A41-2D0F6B7A9C11}";
  const project = [`ID="${id}"`, ...mods.map((m) => `${m.cls ? "Class" : "Module"}=${m.name}`), 'Name="VBAProject"', 'HelpContextID="0"', 'VersionCompatible32="393222000"',
    `CMG="${encrypt(0x15, id, [0, 0, 0, 0])}"`, `DPB="${encrypt(0x23, id, [0])}"`, `GC="${encrypt(0x31, id, [255])}"`, "",
    "[Host Extender Info]", "&H00000001={3832D640-CF90-11CF-8E43-00A0C911005A};VBE;&H00000000", "", "[Workspace]", ...mods.map((m) => `${m.name}=0, 0, 0, 0, C`), ""].join("\r\n");
  const wm = Buffer.concat([...mods.flatMap((m) => [mbcs(m.name), Buffer.alloc(1), uni(m.name), Buffer.alloc(2)]), Buffer.alloc(2)]);
  const cfb = CFB.utils.cfb_new();
  const add = (n, b) => CFB.utils.cfb_add(cfb, n, b);
  add("/VBA/dir", compress(dir));
  add("/VBA/_VBA_PROJECT", Buffer.from([0xcc, 0x61, 0xff, 0xff, 0, 0, 0]));
  for (const m of mods) add(`/VBA/${m.name}`, compress(mbcs(attr(m) + m.code.replace(/\r?\n/g, "\r\n"))));
  add("/PROJECT", mbcs(project));
  add("/PROJECTwm", wm);
  CFB.utils.cfb_del(cfb, "/\u0001Sh33tJ5");
  return Buffer.from(CFB.write(cfb, { type: "buffer" }));
}
