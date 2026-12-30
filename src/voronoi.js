import { mulberry32, clamp, lerpRgb, rgbStr, smoothstep, safeRadius } from './utils.js';

function clipPolygonHalfPlane(poly, px, py, nx, ny) {
  if (poly.length === 0) return [];
  const out = [];
  let prev = poly[poly.length - 1];
  let prevDist = (prev.x - px) * nx + (prev.y - py) * ny;

  for (let i = 0; i < poly.length; i++) {
    const curr = poly[i];
    const currDist = (curr.x - px) * nx + (curr.y - py) * ny;

    if (currDist <= 0) {
      if (prevDist > 0) {
        const t = prevDist / (prevDist - currDist);
        out.push({
          x: prev.x + (curr.x - prev.x) * t,
          y: prev.y + (curr.y - prev.y) * t,
        });
      }
      out.push(curr);
    } else if (prevDist <= 0) {
      const t = prevDist / (prevDist - currDist);
      out.push({
        x: prev.x + (curr.x - prev.x) * t,
        y: prev.y + (curr.y - prev.y) * t,
      });
    }

    prev = curr;
    prevDist = currDist;
  }
  return out;
}

function polygonCentroid(poly) {
  if (poly.length === 0) return { x: 0, y: 0 };
  let area2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const cross = a.x * b.y - b.x * a.y;
    area2 += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  if (Math.abs(area2) < 1e-6) {
    let sx = 0;
    let sy = 0;
    for (let i = 0; i < poly.length; i++) {
      sx += poly[i].x;
      sy += poly[i].y;
    }
    return { x: sx / poly.length, y: sy / poly.length };
  }
  return { x: cx / (3 * area2), y: cy / (3 * area2) };
}

function buildUnitCirclePoly(sides = 20, radius = 0.99) {
  const poly = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    poly.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius });
  }
  return poly;
}

function computeVoronoiCells(seeds, circlePoly) {
  const cells = [];
  const n = seeds.length;
  for (let i = 0; i < n; i++) {
    const si = seeds[i];
    let poly = circlePoly;

    // Sort nearest neighbors to clip tightly and fast
    const neighbors = [];
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const dx = seeds[j].x - si.x;
      const dy = seeds[j].y - si.y;
      neighbors.push({ j, d2: dx * dx + dy * dy, dx, dy });
    }
    neighbors.sort((a, b) => a.d2 - b.d2);

    const limit = Math.min(24, neighbors.length);
    for (let k = 0; k < limit; k++) {
      const nb = neighbors[k];
      const mx = si.x + nb.dx * 0.5;
      const my = si.y + nb.dy * 0.5;
      poly = clipPolygonHalfPlane(poly, mx, my, nb.dx, nb.dy);
      if (poly.length < 3) break;
    }
    cells.push(poly);
  }
  return cells;
}

export function generateMosaicShards(count = 250) {
  const rng = mulberry32(20260415);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const seeds = [];

  for (let i = 0; i < count; i++) {
    const baseR = Math.sqrt((i + 0.5) / count) * 0.96;
    const baseA = i * goldenAngle;
    const jitterR = (rng() - 0.5) * 0.085;
    const jitterA = (rng() - 0.5) * 0.25;
    const r = clamp(baseR + jitterR, 0.01, 0.96);
    const a = baseA + jitterA;
    seeds.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  }

  const circlePoly = buildUnitCirclePoly(28, 1.0);

  // 2 passes of Lloyd relaxation for natural eggshell-lacquer distribution
  let cells = computeVoronoiCells(seeds, circlePoly);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < count; i++) {
      if (cells[i].length >= 3) {
        const c = polygonCentroid(cells[i]);
        const r = Math.hypot(c.x, c.y);
        if (r > 0.96) {
          c.x = (c.x / r) * 0.96;
          c.y = (c.y / r) * 0.96;
        }
        seeds[i].x = c.x;
        seeds[i].y = c.y;
      }
    }
    cells = computeVoronoiCells(seeds, circlePoly);
  }

  const tones = [
    [248, 240, 224], // warm ivory
    [241, 227, 200], // cream
    [232, 209, 174], // soft sand
    [224, 194, 155], // pale ochre
    [251, 246, 236], // off-white
    [236, 217, 185], // eggshell
    [216, 186, 146], // warm beige
  ];

  // Pick the shard closest to slightly below center as the iconic golden shard
  let goldenIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < count; i++) {
    const c = polygonCentroid(cells[i]);
    const d = Math.hypot(c.x - 0.05, c.y - 0.06);
    if (d < bestDist) {
      bestDist = d;
      goldenIdx = i;
    }
  }

  const shards = [];
  for (let i = 0; i < count; i++) {
    const raw = cells[i];
    if (raw.length < 3) continue;
    const c = polygonCentroid(raw);
    const shrink = 0.87 + rng() * 0.05;
    const poly = raw.map((pt) => ({
      x: (pt.x - c.x) * shrink,
      y: (pt.y - c.y) * shrink,
    }));

    const isGolden = i === goldenIdx;
    const tone = isGolden ? [245, 181, 49] : tones[Math.floor(rng() * tones.length)];

    // Deterministic start scatter position for intro/transitions
    const sAngle = rng() * Math.PI * 2;
    const sDist = 0.7 + rng() * 1.4;

    shards.push({
      id: i,
      cx: c.x,
      cy: c.y,
      r: Math.hypot(c.x, c.y),
      angle: Math.atan2(c.y, c.x),
      poly,
      tone,
      isGolden,
      seed: rng(),
      seed2: rng(),
      scatterX: Math.cos(sAngle) * sDist,
      scatterY: Math.sin(sAngle) * sDist,
    });
  }

  return shards;
}

export function drawShard(
  ctx,
  shard,
  x,
  y,
  scale,
  rotation,
  fillColor,
  alpha = 1,
  strokeColor = null,
  photoCanvas = null,
  tintOverlay = null,
) {
  if (alpha <= 0.005 || scale <= 0.001) return;
  const poly = shard.poly;
  if (!poly || poly.length < 3) return;

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(x, y);
  if (rotation !== 0) ctx.rotate(rotation);

  const expand = photoCanvas ? 1.045 : 1.0;
  const polyScale = scale * expand;

  ctx.beginPath();
  ctx.moveTo(poly[0].x * polyScale, poly[0].y * polyScale);
  for (let i = 1; i < poly.length; i++) {
    ctx.lineTo(poly[i].x * polyScale, poly[i].y * polyScale);
  }
  ctx.closePath();

  if (photoCanvas) {
    ctx.save();
    ctx.clip();
    ctx.drawImage(
      photoCanvas,
      (-shard.cx - 1) * scale,
      (-shard.cy - 1) * scale,
      scale * 2,
      scale * 2,
    );
    if (tintOverlay) {
      ctx.fillStyle = tintOverlay;
      ctx.fillRect(-scale * 1.2, -scale * 1.2, scale * 2.4, scale * 2.4);
    }
    ctx.restore();
  } else {
    ctx.fillStyle = fillColor;
    ctx.fill();
  }

  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(0.8, scale * (photoCanvas ? 0.0085 : 0.011));
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw the circular moon photo seamlessly with zero internal shard borders or cracks.
 * Uses a smooth Bezier terminator curve for lunar phases so phase=0.5 never degenerates.
 */
export function drawSeamlessPhotoMoon(
  ctx,
  photoCanvas,
  cx,
  cy,
  radius,
  alpha = 1,
  phase = 1,
  phaseSide = 1,
  dimColor = [38, 48, 52],
  rotation = 0,
) {
  if (!photoCanvas || alpha <= 0.005 || radius <= 0.5) return;
  const r = safeRadius(radius);

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(cx, cy);
  if (rotation !== 0) ctx.rotate(rotation);

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  ctx.drawImage(photoCanvas, -r, -r, r * 2, r * 2);

  // Smooth crescent shadow for lunar phases (no internal grid lines)
  if (phase < 0.995) {
    const p = clamp(phase, 0, 1);
    const ctrlX = (1 - 2 * p) * phaseSide * r * 1.333;
    ctx.beginPath();
    if (phaseSide >= 0) {
      // Unlit left side
      ctx.arc(0, 0, r, -Math.PI * 0.5, Math.PI * 0.5, true);
      ctx.bezierCurveTo(ctrlX, r * 0.55, ctrlX, -r * 0.55, 0, -r);
    } else {
      // Unlit right side
      ctx.arc(0, 0, r, -Math.PI * 0.5, Math.PI * 0.5, false);
      ctx.bezierCurveTo(ctrlX, r * 0.55, ctrlX, -r * 0.55, 0, -r);
    }
    ctx.closePath();
    ctx.fillStyle = rgbStr(dimColor, 0.8);
    ctx.fill();
  }
  ctx.restore();

  // Single delicate outer rim around the circle
  ctx.strokeStyle = 'rgba(255,232,185,0.32)';
  ctx.lineWidth = Math.max(1.5, r * 0.01);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draw the mosaic Voronoi moon with optional phase shadow, split halves, bottom-up dissolve,
 * or user photo mapped seamlessly inside each shard (fading out all internal borders when assembled).
 */
export function drawMosaicMoon(ctx, shards, cx, cy, radius, opts = {}) {
  const {
    alpha = 1,
    phase = 1, // 0 = new, 0.5 = half (right lit), 1 = full
    phaseSide = 1, // 1 = lit on right, -1 = lit on left
    splitOffset = 0, // horizontal separation in pixels for half-moons
    rightTint = null, // optional [r,g,b] tint for right half
    glowAlpha = 0.25,
    dimColor = [58, 66, 82],
    showDimSide = true,
    strokeColor = 'rgba(28,16,10,0.68)',
    rotation = 0,
    goldenBoost = 1,
    dissolve = 0, // 0 = intact, 1 = fully dissolved downward
    photoCanvas = null,
    t = 0,
  } = opts;

  if (alpha <= 0.005 || radius <= 1) return;

  // Soft outer halo behind the mosaic moon
  if (glowAlpha > 0.01 && splitOffset < radius * 0.25) {
    const gr = Math.max(1, radius * 1.48);
    const halo = ctx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, gr);
    halo.addColorStop(0, `rgba(255,232,175,${(glowAlpha * alpha * 0.55).toFixed(4)})`);
    halo.addColorStop(0.65, `rgba(245,196,115,${(glowAlpha * alpha * 0.16).toFixed(4)})`);
    halo.addColorStop(1, 'rgba(245,196,115,0)');
    ctx.save();
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, gr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Continuous assembledness for photo moon: 1 = fully assembled & seamless, 0 = fractured
  const splitAssembled = 1 - clamp(splitOffset / 24, 0, 1);
  const dissolveAssembled = 1 - clamp(dissolve / 0.12, 0, 1);
  const assembled = splitAssembled * dissolveAssembled;

  if (photoCanvas && assembled >= 0.995) {
    drawSeamlessPhotoMoon(ctx, photoCanvas, cx, cy, radius, alpha, phase, phaseSide, dimColor, rotation);
    return;
  }

  const seamlessBlend = photoCanvas ? smoothstep(0.35, 1.0, assembled) : 0;
  const seamFactor = 1 - seamlessBlend;

  const cosR = Math.cos(rotation);
  const sinR = Math.sin(rotation);
  // Terminator curve position for lunar phase:
  // phase=1 => all lit, phase=0.5 => straight vertical line at x=0, phase=0 => all dark
  const termX = (1 - 2 * clamp(phase, 0, 1)) * phaseSide;

  const photoStroke = photoCanvas
    ? (seamFactor > 0.01 ? `rgba(28,16,10,${(0.42 * seamFactor).toFixed(4)})` : null)
    : strokeColor;

  for (let i = 0; i < shards.length; i++) {
    const sh = shards[i];

    // Rotate normalized centroid
    const rx = sh.cx * cosR - sh.cy * sinR;
    const ry = sh.cx * sinR + sh.cy * cosR;

    const isRightHalf = sh.cx >= 0;
    const halfShift = isRightHalf ? splitOffset : -splitOffset;

    let sx = cx + rx * radius + halfShift;
    let sy = cy + ry * radius;
    let sScale = radius;
    let sRot = rotation;
    let sAlpha = alpha;

    // Lunar phase masking (elliptical terminator)
    let litFactor = 1;
    if (phase < 0.995) {
      const halfChord = Math.sqrt(Math.max(0.0001, 1 - sh.cy * sh.cy));
      const boundary = termX * halfChord;
      const dist = phaseSide >= 0 ? sh.cx - boundary : boundary - sh.cx;
      litFactor = clamp((dist + 0.08) / 0.16, 0, 1);
    }

    if (litFactor < 0.02 && !showDimSide) continue;

    // Progressive bottom-up dissolve for the moon-over-water scene
    if (dissolve > 0.001) {
      const normalizedFromBottom = (1 - sh.cy) * 0.5; // 0 at bottom, 1 at top
      const threshold = normalizedFromBottom * 0.78 + sh.seed * 0.22;
      const localD = clamp((dissolve * 1.35 - threshold) / 0.42, 0, 1);
      if (localD > 0) {
        const drop = localD * localD;
        sy += drop * radius * (1.25 + sh.seed2 * 0.95);
        sx += Math.sin(t * 2.2 + sh.seed * 12) * localD * 34 + (sh.seed - 0.5) * localD * 140;
        sRot += localD * (sh.seed > 0.5 ? 2.4 : -2.4);
        sScale *= 1 - localD * 0.58;
        sAlpha *= 1 - localD * 0.85;
      }
    }

    if (sAlpha <= 0.005) continue;

    let baseColor = sh.tone;
    if (rightTint && isRightHalf && !sh.isGolden && !photoCanvas) {
      baseColor = lerpRgb(sh.tone, rightTint, 0.78);
    }

    let finalColor = baseColor;
    let tintOverlay = null;

    if (photoCanvas) {
      if (litFactor < 0.99) {
        tintOverlay = rgbStr(dimColor, (1 - litFactor) * 0.82);
        sAlpha *= 0.34 + 0.66 * litFactor;
      } else if (rightTint && isRightHalf && splitOffset > 4) {
        tintOverlay = rgbStr(rightTint, 0.14);
      }
    } else if (litFactor < 0.99) {
      finalColor = lerpRgb(dimColor, baseColor, litFactor);
      sAlpha *= 0.34 + 0.66 * litFactor;
    }

    const activeStroke =
      photoCanvas && sh.isGolden && litFactor > 0.2
        ? (seamFactor > 0.01 ? `rgba(248,196,72,${(0.85 * seamFactor).toFixed(4)})` : null)
        : photoStroke;

    if (sh.isGolden && goldenBoost > 0.5 && litFactor > 0.2) {
      ctx.save();
      ctx.shadowColor = 'rgba(255,190,65,0.85)';
      ctx.shadowBlur = Math.max(4, radius * 0.08 * goldenBoost * (photoCanvas ? seamFactor : 1));
      drawShard(
        ctx,
        sh,
        sx,
        sy,
        sScale,
        sRot,
        rgbStr(finalColor),
        sAlpha,
        activeStroke,
        photoCanvas,
        tintOverlay,
      );
      ctx.restore();
    } else {
      drawShard(
        ctx,
        sh,
        sx,
        sy,
        sScale,
        sRot,
        rgbStr(finalColor),
        sAlpha,
        activeStroke,
        photoCanvas,
        tintOverlay,
      );
    }
  }

  // Crossfade crisp borderless photo on top as halves finish interlocking
  if (photoCanvas && seamlessBlend > 0.01) {
    drawSeamlessPhotoMoon(ctx, photoCanvas, cx, cy, radius, alpha * seamlessBlend, phase, phaseSide, dimColor, rotation);
  }
}

/* ---------- Masked Transparent Image Voronoi (for Cutout People) ---------- */

function buildUnitSquarePoly() {
  return [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];
}

/**
 * Sample deterministic Voronoi shards strictly inside the opaque pixels (alpha > 110)
 * of a transparent PNG cutout canvas. Returns normalized [0, 1] x [0, 1] shard polygons.
 */
export function generateImageVoronoiShards(imageCanvas, count = 135, seed = 20260520) {
  const rng = mulberry32(seed);
  const w = imageCanvas && imageCanvas.width ? imageCanvas.width : 128;
  const h = imageCanvas && imageCanvas.height ? imageCanvas.height : 512;

  let imgData = null;
  if (imageCanvas && typeof imageCanvas.getContext === 'function') {
    const cctx = imageCanvas.getContext('2d');
    if (cctx && typeof cctx.getImageData === 'function') {
      try {
        imgData = cctx.getImageData(0, 0, w, h).data;
      } catch {
        imgData = null;
      }
    }
  }

  const seeds = [];
  if (imgData) {
    let attempts = 0;
    const maxAttempts = count * 80;
    while (seeds.length < count && attempts < maxAttempts) {
      attempts++;
      const px = Math.floor(rng() * w);
      const py = Math.floor(rng() * h);
      const alpha = imgData[(py * w + px) * 4 + 3];
      if (alpha > 110) {
        seeds.push({ x: (px + 0.5) / w, y: (py + 0.5) / h });
      }
    }
  }

  // Fallback if getImageData isn't available (e.g. Node mock tests) or image was too sparse
  while (seeds.length < count) {
    seeds.push({ x: 0.1 + rng() * 0.8, y: 0.04 + rng() * 0.92 });
  }

  const squarePoly = buildUnitSquarePoly();
  let cells = computeVoronoiCells(seeds, squarePoly);

  // 1 pass of Lloyd relaxation for balanced shatter puzzle pieces
  for (let i = 0; i < seeds.length; i++) {
    if (cells[i].length >= 3) {
      const c = polygonCentroid(cells[i]);
      seeds[i].x = clamp(c.x, 0.005, 0.995);
      seeds[i].y = clamp(c.y, 0.005, 0.995);
    }
  }
  cells = computeVoronoiCells(seeds, squarePoly);

  const shards = [];
  for (let i = 0; i < seeds.length; i++) {
    const raw = cells[i];
    if (raw.length < 3) continue;
    const c = polygonCentroid(raw);
    const shrink = 0.94;
    const poly = raw.map((pt) => ({
      x: (pt.x - c.x) * shrink,
      y: (pt.y - c.y) * shrink,
    }));

    shards.push({
      id: i,
      cx: c.x,
      cy: c.y,
      poly,
      seed: rng(),
      seed2: rng(),
      delay: rng() * 0.72,
    });
  }

  return shards;
}

/**
 * Draw a single transparent cutout Voronoi shard. Because imageCanvas has alpha transparency,
 * each polygon carries only the person's pixels inside that shard with zero background box.
 */
export function drawImageShard(
  ctx,
  shard,
  imageCanvas,
  x,
  y,
  drawW,
  drawH,
  scaleMul = 1,
  rotation = 0,
  alpha = 1,
  strokeColor = null,
) {
  if (!imageCanvas || alpha <= 0.005 || scaleMul <= 0.01) return;
  const poly = shard.poly;
  if (!poly || poly.length < 3) return;

  const w = drawW * scaleMul;
  const h = drawH * scaleMul;
  const bleed = 1.04;

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(x, y);
  if (rotation !== 0) ctx.rotate(rotation);

  ctx.beginPath();
  ctx.moveTo(poly[0].x * w * bleed, poly[0].y * h * bleed);
  for (let i = 1; i < poly.length; i++) {
    ctx.lineTo(poly[i].x * w * bleed, poly[i].y * h * bleed);
  }
  ctx.closePath();

  ctx.save();
  ctx.clip();
  ctx.drawImage(imageCanvas, -shard.cx * w, -shard.cy * h, w, h);
  ctx.restore();

  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(0.8, scaleMul * 1.15);
    ctx.stroke();
  }
  ctx.restore();
}
