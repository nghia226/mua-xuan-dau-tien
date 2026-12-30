import { mulberry32, clamp } from './utils.js';

function makeOffscreen(w, h) {
  if (typeof document !== 'undefined' && document.createElement) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  return null;
}

export function createWoodGrainCanvas(w = 540, h = 960) {
  const canvas = makeOffscreen(w, h);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(202601);

  ctx.clearRect(0, 0, w, h);

  // Subtle horizontal brushed lacquer / wood-grain bands
  for (let i = 0; i < 420; i++) {
    const y = rng() * h;
    const isLight = rng() > 0.45;
    const alpha = isLight ? 0.03 + rng() * 0.055 : 0.025 + rng() * 0.05;
    const thickness = 0.6 + rng() * 2.2;
    const startX = -20 + rng() * (w * 0.4);
    const len = w * (0.55 + rng() * 0.65);

    ctx.strokeStyle = isLight
      ? `rgba(255,244,224,${alpha.toFixed(3)})`
      : `rgba(30,14,6,${alpha.toFixed(3)})`;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(startX, y);
    const drift = (rng() - 0.5) * 8;
    ctx.quadraticCurveTo(startX + len * 0.5, y + drift, startX + len, y + (rng() - 0.5) * 4);
    ctx.stroke();
  }

  // Fine horizontal hairline striations
  for (let y = 0; y < h; y += 3) {
    const a = 0.015 + rng() * 0.028;
    ctx.fillStyle = rng() > 0.5
      ? `rgba(255,248,232,${a.toFixed(3)})`
      : `rgba(20,10,4,${a.toFixed(3)})`;
    ctx.fillRect(0, y, w, 1);
  }

  // Micro paper/lacquer speckles
  for (let i = 0; i < 950; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 0.5 + rng() * 1.1;
    const a = 0.02 + rng() * 0.05;
    ctx.fillStyle = rng() > 0.5
      ? `rgba(255,242,210,${a.toFixed(3)})`
      : `rgba(40,18,6,${a.toFixed(3)})`;
    ctx.fillRect(x, y, r, r);
  }

  return canvas;
}

export function createGoldLeafCanvas(w = 540, h = 960) {
  const canvas = makeOffscreen(w, h);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(888123);

  ctx.fillStyle = '#d89a30';
  ctx.fillRect(0, 0, w, h);

  const cols = 7;
  const rows = 13;
  const tileW = w / cols;
  const tileH = h / rows;

  const palette = [
    ['#f0bf54', '#d89428'],
    ['#e6ab3c', '#cf8a22'],
    ['#f4cb66', '#e0a238'],
    ['#e2a134', '#c77f1d'],
    ['#ebb548', '#d49027'],
    ['#f2c45d', '#d9982c'],
  ];

  for (let row = -1; row <= rows; row++) {
    const rowShift = (rng() - 0.5) * tileW * 0.28;
    for (let col = -1; col <= cols; col++) {
      const jitterX = (rng() - 0.5) * 4;
      const jitterY = (rng() - 0.5) * 4;
      const x = col * tileW + rowShift + jitterX;
      const y = row * tileH + jitterY;
      const tw = tileW + 2;
      const th = tileH + 2;

      const pair = palette[Math.floor(rng() * palette.length)];
      const angle = rng() > 0.5 ? 0 : 1;
      const grad = angle
        ? ctx.createLinearGradient(x, y, x + tw, y + th)
        : ctx.createLinearGradient(x + tw, y, x, y + th);
      grad.addColorStop(0, pair[0]);
      grad.addColorStop(0.55, pair[1]);
      grad.addColorStop(1, pair[0]);

      ctx.fillStyle = grad;
      ctx.fillRect(x, y, tw, th);

      // Subtle vertical-horizontal leaf fiber texture inside each square
      const streaks = 8 + Math.floor(rng() * 8);
      for (let s = 0; s < streaks; s++) {
        const sy = y + rng() * th;
        const bright = rng() > 0.45;
        ctx.fillStyle = bright
          ? `rgba(255,245,205,${(0.03 + rng() * 0.06).toFixed(3)})`
          : `rgba(110,60,10,${(0.03 + rng() * 0.05).toFixed(3)})`;
        ctx.fillRect(x, sy, tw, 0.8 + rng() * 1.4);
      }

      // Lacquer gold-leaf seam border
      ctx.strokeStyle = 'rgba(130,74,14,0.34)';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(x + 0.5, y + 0.5, tw - 1, th - 1);

      // Delicate highlight edge
      ctx.strokeStyle = 'rgba(255,244,196,0.22)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x + 1, y + th - 1);
      ctx.lineTo(x + 1, y + 1);
      ctx.lineTo(x + tw - 1, y + 1);
      ctx.stroke();
    }
  }

  // Slight warm central vignette so the lower gold stays rich
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.12, w * 0.5, h * 0.5, h * 0.72);
  vig.addColorStop(0, 'rgba(255,235,170,0.08)');
  vig.addColorStop(1, 'rgba(115,62,12,0.22)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  return canvas;
}

export function createStarfield(count = 175) {
  const rng = mulberry32(424242);
  const stars = [];
  for (let i = 0; i < count; i++) {
    const isHero = i < 18;
    stars.push({
      x: rng(),
      y: clamp(Math.pow(rng(), 1.18) * 0.64, 0.01, 0.64),
      r: isHero ? 2.1 + rng() * 2.1 : 0.85 + rng() * 1.65,
      phase: rng() * Math.PI * 2,
      speed: 1.0 + rng() * 2.8,
      warm: rng() > 0.38,
      sparkle: isHero,
    });
  }
  return stars;
}
