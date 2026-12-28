// Dibuja los iconos: un panel de salidas sobre fondo azul.
import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};
for (const size of [192, 512]) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    let c = [15, 42, 67];
    for (const row of [0.3, 0.47, 0.64]) if (v > row && v < row + 0.08) {
      if (u > 0.22 && u < 0.36) c = [196, 18, 47];
      else if (u > 0.4 && u < 0.78) c = [255, 255, 255];
    }
    raw.set(c, y * (size * 3 + 1) + 1 + x * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr.set([8, 2], 8);
  writeFileSync(new URL(`../web/icon-${size}.png`, import.meta.url), Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
  ]));
}
