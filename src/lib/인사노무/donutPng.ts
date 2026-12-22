/** 메일 본문에 넣을 둥근 그래프 PNG (메일에서는 SVG가 안 보이는 곳이 많다). 서버 전용, 라이브러리 없이 그린다. */
import "server-only";
import { crc32, deflateSync } from "node:zlib";

const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const len = Buffer.alloc(4), crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([len, body, crc]);
};

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** colors: 바탕·채운 둘레·빈 둘레 (#rrggbb). 기본은 연한 바탕에 남색 */
export function donutPng(pct: number, size = 152, colors: { bg?: string; fg?: string; track?: string } = {}): Buffer {
  const BG = hex(colors.bg ?? "#eef3fc"), FG = hex(colors.fg ?? "#0c3994"), TR = hex(colors.track ?? "#e3e8f1");
  const S = 3; // 한 점을 9번 나눠 재서 가장자리를 부드럽게
  const c = size / 2, rOut = size * 0.466, rIn = size * 0.318, end = (Math.max(0, Math.min(100, pct)) / 100) * Math.PI * 2;
  const rows: Buffer[] = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3);
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
        const dx = x + (sx + 0.5) / S - c, dy = y + (sy + 0.5) / S - c, d = Math.hypot(dx, dy);
        const a = (Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2); // 12시부터 시계 방향
        const [cr, cg, cb] = d < rIn || d > rOut ? BG : a < end ? FG : TR;
        r += cr; g += cg; b += cb;
      }
      const n = S * S;
      row[1 + x * 3] = Math.round(r / n); row[2 + x * 3] = Math.round(g / n); row[3 + x * 3] = Math.round(b / n);
    }
    rows.push(row);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
}
