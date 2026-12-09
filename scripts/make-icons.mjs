// Gera o ícone "espeto fitness" em SVG e PNG, sem dependências.
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const DARK = [0x17, 0x18, 0x1a];
const LIME = [0xc6, 0xf2, 0x4e];
// [x, y, largura, altura, raio] numa grade de 100, girados -35 graus
const shapes = [
  [10, 48, 80, 4, 2], [18, 34, 8, 32, 3], [74, 34, 8, 32, 3],
  [32, 41, 10, 18, 3], [45, 41, 10, 18, 3], [58, 41, 10, 18, 3],
];
const ANGLE = -35;

const hex = (c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
writeFileSync(
  'public/icon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${hex(DARK)}"/><g transform="rotate(${ANGLE} 50 50)" fill="${hex(LIME)}">${shapes
    .map(([x, y, w, h, r]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`)
    .join('')}</g></svg>\n`,
);

const rad = (-ANGLE * Math.PI) / 180;
const inside = (px, py) => {
  const x = 50 + (px - 50) * Math.cos(rad) - (py - 50) * Math.sin(rad);
  const y = 50 + (px - 50) * Math.sin(rad) + (py - 50) * Math.cos(rad);
  return shapes.some(([sx, sy, w, h, r]) => {
    const dx = Math.max(sx + r - x, 0, x - (sx + w - r));
    const dy = Math.max(sy + r - y, 0, y - (sy + h - r));
    return x >= sx && x <= sx + w && y >= sy && y <= sy + h && dx * dx + dy * dy <= r * r;
  });
};

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};

// badge: o ícone da barra de status do Android só usa a transparência, então é branco no vazio
function png(size, badge = false) {
  const bytes = badge ? 4 : 3;
  const zoom = badge ? 0.84 : 1; // o badge não tem margem, para ficar legível pequeno
  const at100 = (v) => 50 + ((v / size) * 100 - 50) * zoom;
  const raw = Buffer.alloc((size * bytes + 1) * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let hits = 0;
      for (let i = 0; i < 16; i++) {
        hits += inside(at100(x + ((i % 4) + 0.5) / 4), at100(y + (Math.floor(i / 4) + 0.5) / 4));
      }
      const at = y * (size * bytes + 1) + 1 + x * bytes;
      if (badge) raw.set([255, 255, 255, Math.round((255 * hits) / 16)], at);
      else for (let c = 0; c < 3; c++) raw[at + c] = Math.round(DARK[c] + ((LIME[c] - DARK[c]) * hits) / 16);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, badge ? 6 : 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const [name, size] of [['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512]]) {
  writeFileSync(`public/${name}.png`, png(size));
}
writeFileSync('public/badge.png', png(96, true));
