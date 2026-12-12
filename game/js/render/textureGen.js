// Procedural stone textures generated once on an offscreen canvas: cracked obsidian
// floor tiles and slate wall tops with ancient circuit etchings. No image files at all.

/** Deterministic 0..1 hash per tile, so cracks and sparkles never swim between frames. */
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function makeCanvas(size) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(size, size);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

/** One 128px floor tile: dark blue stone, bevel light, hairline cracks, dust speckle. */
export function makeFloorTexture() {
  const c = makeCanvas(128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#121b2c';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i += 1) {
    const x = tileHash(i, 7, 1) * 128;
    const y = tileHash(i, 13, 2) * 128;
    ctx.fillStyle = tileHash(i, 3, 3) > 0.5 ? 'rgba(56,189,248,0.05)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = 'rgba(2,6,16,0.55)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i += 1) {
    let x = tileHash(i, 21, 4) * 128;
    let y = tileHash(i, 29, 5) * 128;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s += 1) {
      x += (tileHash(i, s, 6) - 0.5) * 44;
      y += (tileHash(i, s, 7) - 0.5) * 44;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(125,211,252,0.10)';
  ctx.strokeRect(1, 1, 126, 126);
  return c;
}

/** One 128px wall top: slate slab, etched circuit runes, cyan crystal glints. */
export function makeWallTexture() {
  const c = makeCanvas(128);
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, '#2b3d5c');
  grad.addColorStop(0.55, '#22334f');
  grad.addColorStop(1, '#1a2942');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(56,189,248,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const y = 24 + i * 40;
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(52, y);
    ctx.lineTo(52, y + 18);
    ctx.lineTo(96, y + 18);
    ctx.stroke();
    ctx.fillStyle = 'rgba(56,189,248,0.35)';
    ctx.beginPath();
    ctx.arc(96, y + 18, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 90; i += 1) {
    ctx.fillStyle = tileHash(i, 41, 8) > 0.82 ? 'rgba(165,243,252,0.5)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(tileHash(i, 43, 9) * 128, tileHash(i, 47, 10) * 128, 2, 2);
  }
  ctx.strokeStyle = 'rgba(186,230,253,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 126, 126);
  return c;
}
