import {
  clamp,
  lerp,
  invLerp,
  smoothstep,
  easeInOutCubic,
  easeOutCubic,
  easeInCubic,
  easeOutQuart,
  easeOutBack,
  mulberry32,
  rgbStr,
  lerpRgb,
  safeRadius,
  cubicBezier,
} from './utils.js';
import { drawShard, drawMosaicMoon, drawSeamlessPhotoMoon, drawImageShard } from './voronoi.js';
import { HY_RATIO, getRoadCrossSection } from './landscape.js';

/* ---------- Shared Motif Helpers ---------- */

function drawPetal(ctx, x, y, size, rot, color, alpha = 1) {
  if (alpha <= 0.005 || size <= 0.4) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(size * 0.92, -size * 0.35, size * 0.72, size * 0.82, 0, size);
  ctx.bezierCurveTo(-size * 0.72, size * 0.82, -size * 0.92, -size * 0.35, 0, -size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHeartPetal(ctx, x, y, size, rot, color, alpha = 1) {
  if (alpha <= 0.005 || size <= 0.4) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.72);
  ctx.bezierCurveTo(-size * 1.15, size * 0.1, -size * 0.95, -size * 0.85, 0, -size * 0.25);
  ctx.bezierCurveTo(size * 0.95, -size * 0.85, size * 1.15, size * 0.1, 0, size * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFivePetalFlower(ctx, x, y, radius, rot, petalColor, centerColor, alpha = 1) {
  if (alpha <= 0.005 || radius <= 0.8) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(x, y);
  ctx.rotate(rot);

  ctx.fillStyle = petalColor;
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -radius * 0.56, safeRadius(radius * 0.42), safeRadius(radius * 0.54), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = centerColor;
  ctx.beginPath();
  ctx.arc(0, 0, safeRadius(radius * 0.28), 0, Math.PI * 2);
  ctx.fill();

  // Tiny stamen dots
  ctx.fillStyle = '#fff5cf';
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 + 0.3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * radius * 0.36, Math.sin(a) * radius * 0.36, safeRadius(radius * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBird(ctx, x, y, size, flapPhase, angle, color, alpha = 1) {
  if (alpha <= 0.005 || size <= 0.5) return;
  const wing = Math.sin(flapPhase) * 0.72;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;

  // Stylized swallow/V silhouette
  ctx.beginPath();
  ctx.moveTo(size * 0.65, 0);
  ctx.quadraticCurveTo(size * 0.1, -size * (0.28 + wing * 0.55), -size * 0.75, -size * (0.22 + wing * 0.92));
  ctx.quadraticCurveTo(-size * 0.18, -size * 0.04, -size * 0.42, size * 0.08);
  ctx.quadraticCurveTo(-size * 0.18, size * 0.12, -size * 0.72, size * (0.26 - wing * 0.85));
  ctx.quadraticCurveTo(size * 0.12, size * (0.26 - wing * 0.45), size * 0.65, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* ---------- Deterministic Precomputed Data ---------- */

let CACHED_DATA = null;

function getSceneData() {
  if (CACHED_DATA) return CACHED_DATA;

  // Act 2: Falling peach petals
  const rng2 = mulberry32(202602);
  const fallingPetals = [];
  const petalPalette = ['#d83b36', '#e65a4f', '#f08270', '#c42b2e', '#f5a38e', '#b82529'];
  for (let i = 0; i < 185; i++) {
    fallingPetals.push({
      startX: 0.25 + rng2() * 0.78,
      startY: 0.34 + rng2() * 0.24,
      delay: rng2() * 2.1,
      speed: 0.28 + rng2() * 0.35,
      size: 6 + rng2() * 14,
      rot: rng2() * Math.PI * 2,
      spin: (rng2() - 0.5) * 4.2,
      swayAmp: 28 + rng2() * 75,
      swayFreq: 1.2 + rng2() * 2.4,
      phase: rng2() * Math.PI * 2,
      color: petalPalette[Math.floor(rng2() * petalPalette.length)],
      roadU: 0.04 + Math.pow(rng2(), 0.72) * 0.96,
      roadSpread: (rng2() - 0.5) * 0.96,
    });
  }

  // Act 2 & Act 8: Branch blossoms
  const rngBr = mulberry32(202603);
  const branchBlossoms = [];
  for (let i = 0; i < 68; i++) {
    const u = 0.08 + rngBr() * 0.92;
    const isSub = rngBr() > 0.58;
    branchBlossoms.push({
      u,
      isSub,
      subIdx: Math.floor(rngBr() * 4),
      offsetX: (rngBr() - 0.5) * 48,
      offsetY: (rngBr() - 0.5) * 42,
      r: 10 + rngBr() * 19,
      rot: rngBr() * Math.PI * 2,
      color: rngBr() > 0.35 ? (rngBr() > 0.5 ? '#eb6c6a' : '#f2958c') : '#d63e44',
      softColor: rngBr() > 0.4 ? '#f5a5b0' : '#f8c8cd',
      delay: rngBr() * 0.55,
    });
  }

  // Act 3: Bird flock (170 birds, 1 golden)
  const rng3 = mulberry32(202604);
  const vortexBirds = [];
  for (let i = 0; i < 168; i++) {
    const a = rng3() * Math.PI * 2;
    const rad = Math.sqrt(rng3()) * 245;
    vortexBirds.push({
      angle: a,
      rad,
      orbitSpeed: (0.45 + rng3() * 0.75) * (rng3() > 0.5 ? 1 : -1),
      flapSpeed: 6 + rng3() * 6,
      phase: rng3() * Math.PI * 2,
      size: 11 + rng3() * 13,
      isGolden: i === 24,
      depth: rng3(),
      color: petalPalette[Math.floor(rng3() * petalPalette.length)],
    });
  }

  // Act 4: Shooting stars + Dawn birds
  const rng4 = mulberry32(202605);
  const meteors = [];
  for (let i = 0; i < 32; i++) {
    meteors.push({
      startX: 0.12 + rng4() * 1.12,
      startY: -0.08 + rng4() * 0.48,
      speed: 0.42 + rng4() * 0.48,
      len: 120 + rng4() * 210,
      phase: rng4() * 5.0,
      angle: Math.PI * 0.72 + (rng4() - 0.5) * 0.12,
      width: 1.6 + rng4() * 2.4,
      warm: rng4() > 0.72,
    });
  }

  const dawnBirds = [];
  for (let i = 0; i < 38; i++) {
    dawnBirds.push({
      offsetX: -0.15 - rng4() * 0.85,
      baseY: 0.34 + rng4() * 0.24,
      speed: 0.18 + rng4() * 0.14,
      size: 12 + rng4() * 14,
      flapSpeed: 5.5 + rng4() * 4.5,
      phase: rng4() * Math.PI * 2,
      waveAmp: 8 + rng4() * 20,
      isGolden: i === 9,
    });
  }

  // Act 5: Couple mosaic silhouettes
  const coupleParticles = buildCoupleParticles();

  // Act 6: Fibonacci spiral petals & floral arch
  const rng6 = mulberry32(202606);
  const spiralCount = 265;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const spiralPalette = ['#fff4de', '#f7c95c', '#e66c32', '#c82b22', '#f2a154', '#a81e18'];
  const spiralPetals = [];
  for (let i = 0; i < spiralCount; i++) {
    const f = i / spiralCount;
    const archAngle = Math.PI + (i / (spiralCount - 1)) * Math.PI; // semicircle PI -> 2PI
    const archJitterR = (rng6() - 0.5) * 115;
    spiralPetals.push({
      i,
      f,
      rNorm: Math.sqrt((i + 1) / spiralCount),
      theta: i * goldenAngle,
      size: 10 + f * 15,
      color: spiralPalette[Math.floor(rng6() * spiralPalette.length)],
      archAngle,
      archJitterR,
      archSize: 18 + rng6() * 30,
      archColor: rng6() > 0.65 ? '#fff3d6' : rng6() > 0.5 ? '#ffd46b' : rng6() > 0.5 ? '#f59f96' : '#f2c1b6',
      seed: rng6(),
      isGolden: i === 120,
    });
  }

  // Act 7: Floating heart/petal stream over water (Saxophone)
  const rng7 = mulberry32(202607);
  const waterPetals = [];
  const waterColors = ['#f8d0b8', '#f2a498', '#fce5cb', '#eab28c', '#f5b8c2'];
  for (let i = 0; i < 115; i++) {
    waterPetals.push({
      phase: rng7(),
      speed: 0.065 + rng7() * 0.075,
      spread: (rng7() - 0.5) * 1.65,
      size: 6 + rng7() * 8,
      rot: rng7() * Math.PI * 2,
      sway: rng7() * Math.PI * 2,
      color: waterColors[Math.floor(rng7() * waterColors.length)],
      isGolden: i === 18,
    });
  }

  // Act 8: Fireflies / Lantern shards
  const rng8 = mulberry32(202608);
  const fireflies = [];
  for (let i = 0; i < 140; i++) {
    fireflies.push({
      xNorm: rng8(),
      yNorm: 0.42 + Math.pow(rng8(), 0.7) * 0.54,
      size: 5 + rng8() * 11,
      phase: rng8() * Math.PI * 2,
      speed: 0.6 + rng8() * 1.4,
      driftX: (rng8() - 0.5) * 60,
      driftY: (rng8() - 0.5) * 50,
    });
  }

  // Act 9: Eggplant flowers, Rice stalks, Silver hair streaks
  const rng9 = mulberry32(202609);
  const purpleFlowers = [];
  for (let i = 0; i < 62; i++) {
    const side = rng9() > 0.5 ? 1 : -1;
    const u = 0.08 + Math.pow(rng9(), 0.76) * 0.92;
    purpleFlowers.push({
      side,
      u,
      distFromRoad: 0.08 + rng9() * 0.46,
      r: 8 + u * 28 + rng9() * 10,
      rot: rng9() * Math.PI * 2,
      delay: rng9() * 1.1,
      color: rng9() > 0.5 ? '#8f61bd' : '#a97cd6',
      inner: rng9() > 0.5 ? '#f2d36b' : '#d8b4f8',
    });
  }

  const riceStalks = [];
  for (let i = 0; i < 260; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const u = 0.05 + Math.pow(rng9(), 0.78) * 0.95;
    riceStalks.push({
      side,
      u,
      edgeOffset: rng9() * 0.52,
      height: 40 + u * 155 + rng9() * 55,
      bend: side * (18 + u * 45 + rng9() * 35),
      phase: rng9() * Math.PI * 2,
      color: rng9() > 0.35 ? '#e8b648' : rng9() > 0.5 ? '#f7e4b2' : '#c98828',
      thickness: 1.6 + u * 3.8,
    });
  }

  const hairShards = [];
  for (let i = 0; i < 160; i++) {
    hairShards.push({
      lane: rng9(),
      phase: rng9(),
      speed: 0.14 + rng9() * 0.22,
      w: 14 + rng9() * 28,
      h: 4 + rng9() * 7,
      rot: (rng9() - 0.5) * 0.35,
      color: rng9() > 0.5 ? '#fbf9f4' : rng9() > 0.4 ? '#e0ded8' : '#c9c6be',
      isGolden: i === 7,
    });
  }

  CACHED_DATA = {
    fallingPetals,
    branchBlossoms,
    vortexBirds,
    meteors,
    dawnBirds,
    coupleParticles,
    spiralPetals,
    waterPetals,
    fireflies,
    purpleFlowers,
    riceStalks,
    hairShards,
  };
  return CACHED_DATA;
}

/* ---------- Act 5: Couple Mosaic Builder ---------- */

function buildCoupleParticles() {
  const rng = mulberry32(20260515);
  const particles = [];

  function addBlob(isGirl, cx, cy, rx, ry, count, palette, specialGold = false) {
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng());
      const x = cx + Math.cos(a) * rx * r;
      const y = cy + Math.sin(a) * ry * r;
      const isGold = specialGold && i === 0;
      particles.push({
        isGirl,
        x, // normalized relative to figure origin (cx=0, feet at y=0, head at y=-1)
        y,
        size: 10 + rng() * 11,
        rot: rng() * Math.PI * 2,
        color: isGold ? '#f5b832' : palette[Math.floor(rng() * palette.length)],
        isGold,
        seed: rng(),
        delay: rng() * 0.65,
      });
    }
  }

  function addTrapezoid(isGirl, topY, botY, topHalfW, botHalfW, count, palette) {
    for (let i = 0; i < count; i++) {
      const f = rng();
      const hw = lerp(topHalfW, botHalfW, f);
      const x = (rng() * 2 - 1) * hw;
      const y = lerp(topY, botY, f);
      particles.push({
        isGirl,
        x,
        y,
        size: 11 + rng() * 12,
        rot: rng() * Math.PI * 2,
        color: palette[Math.floor(rng() * palette.length)],
        isGold: false,
        seed: rng(),
        delay: rng() * 0.7,
      });
    }
  }

  // GIRL silhouette (left)
  const hairBrown = ['#4f2a1d', '#633422', '#3d1e14', '#75412b'];
  const skin = ['#f3cbb0', '#ecc0a2', '#f7d6be'];
  const dress = ['#e8788a', '#dc5f74', '#f29aa8', '#d24c64'];
  const bow = ['#f48ca4', '#f8b2c2'];
  const shoe = ['#f5ede4', '#e8dfd5'];

  // Head + wavy hair
  addBlob(true, 0.0, -0.88, 0.095, 0.11, 24, hairBrown);
  addBlob(true, 0.055, -0.88, 0.055, 0.075, 10, skin);
  addBlob(true, -0.05, -0.76, 0.085, 0.13, 24, hairBrown);
  // Pink hair bow
  addBlob(true, -0.06, -0.94, 0.045, 0.028, 7, bow);
  // Torso & flared dress
  addTrapezoid(true, -0.76, -0.24, 0.09, 0.24, 78, dress);
  // Arms reaching lightly forward
  addTrapezoid(true, -0.70, -0.52, 0.032, 0.025, 12, skin);
  // Legs & white shoes
  addTrapezoid(true, -0.24, -0.04, 0.05, 0.035, 14, skin);
  addBlob(true, -0.03, -0.02, 0.05, 0.024, 7, shoe);
  addBlob(true, 0.055, -0.02, 0.05, 0.024, 7, shoe);

  // BOY silhouette (right)
  const boyHair = ['#1e1a1a', '#2c2524', '#161313'];
  const sweater = ['#2c8f88', '#3da69d', '#247570', '#50bbb1'];
  const jeans = ['#34507a', '#283f62', '#446494'];

  addBlob(false, 0.0, -0.90, 0.09, 0.10, 18, boyHair);
  addBlob(false, -0.05, -0.88, 0.05, 0.07, 9, skin);
  // Teal sweater with 1 iconic golden shard on his back!
  addTrapezoid(false, -0.78, -0.44, 0.13, 0.11, 56, sweater);
  addBlob(false, 0.04, -0.64, 0.015, 0.015, 1, ['#f5b832'], true);
  // Blue jeans
  addTrapezoid(false, -0.44, -0.05, 0.11, 0.09, 44, jeans);
  // White sneakers
  addBlob(false, -0.05, -0.02, 0.055, 0.025, 7, shoe);
  addBlob(false, 0.05, -0.02, 0.055, 0.025, 7, shoe);

  return particles;
}

/* ---------- Individual Act Renderers ---------- */

// Act 1 (0.0 - 9.4s): Intro "Full" scatter -> Moon -> 5-phase lunar arc -> ripple rings
function drawAct1IntroAndMoon(ctx, W, H, t, assets) {
  if (t > 9.7) return;
  const shards = assets.shards;
  const hy = H * HY_RATIO;

  // Phase 1A: 0.0 - 3.3s — Scatter -> Assemble centered Voronoi Moon
  if (t < 3.4) {
    const cx = W * 0.5;
    const cy = H * 0.52;
    const R = 248;

    // Subtle "Full" watermark shimmering during the first 1.0s
    if (t < 1.3) {
      const a = smoothstep(0.0, 0.35, t) * (1 - smoothstep(0.65, 1.25, t));
      ctx.save();
      ctx.globalAlpha = a * 0.88;
      ctx.font = '800 138px "Playfair Display", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f5dfb8';
      ctx.fillText('Full', cx, cy);
      ctx.restore();
    }

    const lockBlend = assets.moonPhoto ? smoothstep(2.55, 3.15, t) : 0;
    const seamFade = 1 - lockBlend;

    for (let i = 0; i < shards.length; i++) {
      const sh = shards[i];
      const stagger = sh.seed * 0.38;
      const p = easeInOutCubic(invLerp(0.15 + stagger, 2.35 + stagger, t));

      const startX = cx + sh.scatterX * W * 0.42;
      const startY = cy + sh.scatterY * H * 0.34;
      const targetX = cx + sh.cx * R;
      const targetY = cy + sh.cy * R;

      const arcLift = Math.sin(p * Math.PI) * (sh.seed - 0.5) * 180;
      const x = lerp(startX, targetX, p);
      const y = lerp(startY, targetY, p) + arcLift;
      const rot = (1 - p) * (sh.seed > 0.5 ? 1 : -1) * Math.PI * 1.4;
      const scale = R * lerp(0.75, 1.0, p);
      const alpha = smoothstep(0.0, 0.25, t) * lerp(0.65, 1.0, p);
      const stroke = assets.moonPhoto
        ? (seamFade > 0.01
            ? sh.isGolden
              ? `rgba(248,196,72,${(0.85 * seamFade).toFixed(4)})`
              : `rgba(28,16,10,${(0.42 * seamFade).toFixed(4)})`
            : null)
        : 'rgba(28,16,10,0.65)';

      drawShard(ctx, sh, x, y, scale, rot, rgbStr(sh.tone), alpha, stroke, assets.moonPhoto);
    }

    if (assets.moonPhoto && lockBlend > 0.01) {
      drawSeamlessPhotoMoon(ctx, assets.moonPhoto, cx, cy, R, lockBlend, 1, 1, [38, 48, 52], 0);
    }
    return;
  }

  // Phase 1B: 3.3 - 5.6s — Full moon shrinks and arcs to the left side
  if (t < 5.6) {
    const p = easeInOutCubic(invLerp(3.3, 5.2, t));
    const cx = lerp(W * 0.5, W * 0.13, p);
    const cy = lerp(H * 0.52, H * 0.555, p) - Math.sin(p * Math.PI) * 58;
    const R = lerp(248, 86, p);
    drawMosaicMoon(ctx, shards, cx, cy, R, { alpha: 1, glowAlpha: 0.32, photoCanvas: assets.moonPhoto, t });
    return;
  }

  // Phase 1C: 5.6 - 9.6s — 5-phase lunar arc gliding left -> right-center + ripple rings
  const fadeOut = 1 - smoothstep(8.9, 9.65, t);
  const arcFade = smoothstep(5.5, 6.2, t) * fadeOut;

  const moons = [
    { x: W * 0.08, y: H * 0.59, r: 62, phase: 0.22, delay: 0.0 },
    { x: W * 0.19, y: H * 0.54, r: 68, phase: 0.42, delay: 0.22 },
    { x: W * 0.31, y: H * 0.50, r: 74, phase: 0.60, delay: 0.44 },
    { x: W * 0.43, y: H * 0.465, r: 80, phase: 0.79, delay: 0.66 },
    { x: W * 0.57, y: H * 0.45, r: 92, phase: 1.0, delay: 0.88 },
  ];

  // After 8.0s, moons 0..3 fade gracefully while full moon drifts right into the peach scene
  const trailFade = 1 - smoothstep(7.9, 8.8, t);

  for (let i = 0; i < moons.length; i++) {
    const m = moons[i];
    const appear = easeOutCubic(invLerp(5.5 + m.delay, 6.15 + m.delay, t));
    if (appear <= 0.01) continue;
    const isHero = i === moons.length - 1;

    let mx = m.x;
    let my = m.y;
    let mr = m.r;
    if (isHero && t > 8.1) {
      const slide = easeInOutCubic(invLerp(8.1, 9.2, t));
      mx = lerp(m.x, W * 0.74, slide);
      my = lerp(m.y, H * 0.47, slide);
      mr = lerp(m.r, 118, slide);
    }

    drawMosaicMoon(ctx, shards, mx, my, mr, {
      alpha: appear * (isHero ? arcFade : arcFade * trailFade * 0.9),
      phase: m.phase,
      phaseSide: 1,
      showDimSide: i < 4,
      dimColor: [38, 48, 52],
      glowAlpha: isHero ? 0.38 : 0.1,
      photoCanvas: assets.moonPhoto,
      t,
    });
  }

  // Concentric lacquer ripple rings radiating from the right moon at 8.5 - 9.6s
  if (t > 8.4) {
    const rp = invLerp(8.4, 9.6, t);
    const rx = W * 0.74;
    const ry = H * 0.47;
    ctx.save();
    for (let k = 0; k < 3; k++) {
      const ringP = clamp(rp * 1.4 - k * 0.25, 0, 1);
      if (ringP <= 0.01) continue;
      const rad = safeRadius(118 + ringP * 240);
      ctx.globalAlpha = (1 - ringP) * 0.48;
      ctx.strokeStyle = '#9c5a34';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  void hy;
}

// Helper: Draw a curved peach branch sweeping in from the right edge
function drawPeachBranch(ctx, W, H, progress, softMode, data) {
  if (progress <= 0.01) return;
  const mainP0 = { x: W * 1.04, y: H * 0.56 };
  const mainP1 = { x: W * 0.76, y: H * 0.44 };
  const mainP2 = { x: W * 0.48, y: H * 0.48 };
  const mainP3 = { x: W * 0.19, y: H * 0.41 };

  const branchColor = softMode ? '#4a2626' : '#33140e';
  const steps = Math.max(2, Math.floor(32 * progress));

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Main bough with tapered thickness
  for (let i = 0; i < steps; i++) {
    const u0 = i / 32;
    const u1 = (i + 1) / 32;
    const a = cubicBezier(mainP0, mainP1, mainP2, mainP3, u0);
    const b = cubicBezier(mainP0, mainP1, mainP2, mainP3, u1);
    ctx.strokeStyle = branchColor;
    ctx.lineWidth = Math.max(2.2, lerp(22, 4.5, u0));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Secondary twigs
  const twigs = [
    { startU: 0.25, dx: -120, dy: -115 },
    { startU: 0.42, dx: -95, dy: 90 },
    { startU: 0.62, dx: -145, dy: -105 },
    { startU: 0.78, dx: -85, dy: 72 },
  ];

  const twigPts = [];
  for (let i = 0; i < twigs.length; i++) {
    const tw = twigs[i];
    const tp = clamp((progress - tw.startU * 0.7) / 0.35, 0, 1);
    if (tp <= 0.01) {
      twigPts.push(null);
      continue;
    }
    const base = cubicBezier(mainP0, mainP1, mainP2, mainP3, tw.startU);
    const tip = {
      x: base.x + tw.dx * tp,
      y: base.y + tw.dy * tp,
    };
    const ctrl = {
      x: base.x + tw.dx * 0.48 * tp,
      y: base.y + tw.dy * 0.25 * tp - 18 * tp,
    };
    ctx.strokeStyle = branchColor;
    ctx.lineWidth = Math.max(1.8, 7.5 * (1 - tw.startU * 0.45));
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
    ctx.stroke();
    twigPts.push({ base, tip });
  }

  // Blossoms blooming along main bough & twigs
  for (let i = 0; i < data.branchBlossoms.length; i++) {
    const bl = data.branchBlossoms[i];
    const bP = easeOutBack(clamp((progress - bl.u * 0.62 - bl.delay * 0.35) / 0.34, 0, 1), 1.4);
    if (bP <= 0.02) continue;

    let bx;
    let by;
    if (bl.isSub && twigPts[bl.subIdx]) {
      const tw = twigPts[bl.subIdx];
      bx = lerp(tw.base.x, tw.tip.x, bl.u * 0.9) + bl.offsetX * 0.55;
      by = lerp(tw.base.y, tw.tip.y, bl.u * 0.9) + bl.offsetY * 0.55;
    } else {
      const pt = cubicBezier(mainP0, mainP1, mainP2, mainP3, bl.u);
      bx = pt.x + bl.offsetX;
      by = pt.y + bl.offsetY;
    }

    drawFivePetalFlower(
      ctx,
      bx,
      by,
      bl.r * bP,
      bl.rot,
      softMode ? bl.softColor : bl.color,
      softMode ? '#d84a62' : '#ffd573',
      clamp(bP, 0, 1),
    );
  }
  ctx.restore();
}

// Act 2 (8.8 - 14.2s): Peach blossom branch & falling petals onto the road
function drawAct2PeachBlossom(ctx, W, H, t, data) {
  if (t < 8.8 || t > 14.4) return;
  const fadeOut = 1 - smoothstep(13.6, 14.2, t);
  const grow = easeOutCubic(invLerp(8.9, 10.6, t));

  ctx.save();
  ctx.globalAlpha = fadeOut;
  drawPeachBranch(ctx, W, H, grow, false, data);

  // Petals falling and accumulating along the winding road
  if (t > 10.8) {
    const rainT = t - 10.8;
    for (let i = 0; i < data.fallingPetals.length; i++) {
      const p = data.fallingPetals[i];
      const local = (rainT - p.delay * 0.65) * p.speed;
      if (local <= 0) continue;

      if (local < 1) {
        const x =
          p.startX * W +
          Math.sin(t * p.swayFreq + p.phase) * p.swayAmp +
          (p.roadSpread * 160 * local);
        const y = lerp(p.startY * H, H * (HY_RATIO + p.roadU * (1 - HY_RATIO)), local * local);
        drawPetal(ctx, x, y, p.size, p.rot + t * p.spin, p.color, clamp(local * 4, 0, 0.94));
      } else {
        // Resting on road
        const cs = getRoadCrossSection(W, H, p.roadU);
        const rx = cs.x + p.roadSpread * cs.halfW * 0.9;
        drawPetal(ctx, rx, cs.y, p.size * (0.45 + p.roadU * 0.68), p.rot, p.color, 0.9);
      }
    }
  }
  ctx.restore();
}

// Helper: Draw warm golden sand ripples + the two boys nestled into a curved golden sand dune beside the winding road
function drawSeatedCoupleOnGoldSand(ctx, W, H, t, alpha, assets) {
  if (!assets || !assets.goldCouple || alpha <= 0.01) return;
  const img = assets.goldCouple;
  const hy = H * HY_RATIO;

  // Subtle sunlit golden sand ripples across foreground dunes
  ctx.save();
  ctx.globalAlpha = clamp(alpha * 0.42, 0, 1);
  ctx.strokeStyle = '#ffdfa0';
  ctx.lineWidth = 2.0;
  for (let i = 0; i < 6; i++) {
    const f = (i + 0.5) / 6;
    const ry = lerp(hy + 44, H - 56, f);
    const amp = 10 + f * 12;
    ctx.beginPath();
    for (let x = W * 0.58; x <= W + 10; x += 44) {
      const wave = Math.sin(x * 0.014 + i * 1.7 + t * 0.15) * amp;
      if (x === W * 0.58) ctx.moveTo(x, ry + wave);
      else ctx.lineTo(x, ry + wave);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Compute natural placement beside the winding road on the right golden sand bank
  // Keeps heads cleanly below the crimson sun (y > 1220) and right of the road edge (~710px)
  const ratio = img.width > 0 ? img.height / img.width : 1.2;
  let drawW = 330;
  let drawH = drawW * ratio;
  const maxAllowedH = Math.min(410, H * 0.915 - (hy + 22));
  if (drawH > maxAllowedH) {
    drawH = Math.max(180, maxAllowedH);
    drawW = drawH / Math.max(0.1, ratio);
  }
  const baseX = Math.min(W - drawW * 0.5 - 14, W * 0.805);
  const seatY = H * 0.915;
  const swayY = Math.sin(t * 1.55) * 1.8;
  const x = baseX - drawW * 0.5;
  const y = seatY - drawH + swayY;

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Soft warm golden-hour halo behind their shoulders
  const glowR = safeRadius(Math.max(drawW, drawH) * 0.64);
  const glow = ctx.createRadialGradient(baseX, seatY - drawH * 0.48, 12, baseX, seatY - drawH * 0.48, glowR);
  glow.addColorStop(0, 'rgba(255,232,160,0.34)');
  glow.addColorStop(0.6, 'rgba(245,192,86,0.12)');
  glow.addColorStop(1, 'rgba(255,204,96,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(baseX, seatY - drawH * 0.48, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Soft warm dune shadow behind & beneath the couple
  ctx.fillStyle = 'rgba(92,48,10,0.34)';
  ctx.beginPath();
  ctx.ellipse(baseX + 8, seatY - 14, safeRadius(drawW * 0.52), safeRadius(26), -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Render the authentic cutout of the two boys
  ctx.drawImage(img, x, y, drawW, drawH);

  // Foreground curved golden sand dune mound sweeping seamlessly across their lower base
  const duneLeftX = Math.max(W * 0.61, baseX - drawW * 0.72);
  const duneGrad = ctx.createLinearGradient(0, seatY - 40, 0, H);
  duneGrad.addColorStop(0, '#df9f42');
  duneGrad.addColorStop(0.35, '#b87624');
  duneGrad.addColorStop(1, '#935818');

  ctx.beginPath();
  ctx.moveTo(duneLeftX, H);
  ctx.bezierCurveTo(
    duneLeftX + 35,
    seatY - 12,
    baseX - drawW * 0.36,
    seatY - 44,
    baseX + drawW * 0.06,
    seatY - 26,
  );
  ctx.bezierCurveTo(
    baseX + drawW * 0.38,
    seatY - 10,
    W - 40,
    seatY - 34,
    W + 6,
    seatY - 18,
  );
  ctx.lineTo(W + 6, H);
  ctx.closePath();
  ctx.fillStyle = duneGrad;
  ctx.fill();

  // Delicate sunlit golden sand-crest highlight stroke along the dune ridge
  ctx.strokeStyle = 'rgba(250,224,156,0.72)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(duneLeftX + 18, seatY + 26);
  ctx.bezierCurveTo(
    duneLeftX + 46,
    seatY - 12,
    baseX - drawW * 0.36,
    seatY - 44,
    baseX + drawW * 0.06,
    seatY - 26,
  );
  ctx.bezierCurveTo(
    baseX + drawW * 0.38,
    seatY - 10,
    W - 40,
    seatY - 34,
    W + 6,
    seatY - 18,
  );
  ctx.stroke();

  // Subtle sunlit golden sand-grain sparkles near the crest
  ctx.fillStyle = 'rgba(255,244,205,0.68)';
  for (let i = 0; i < 16; i++) {
    const f = i / 15;
    const gx = lerp(duneLeftX + 45, W - 20, f);
    const gy = seatY - 14 + Math.sin(i * 2.7) * 18 + (i % 3) * 16;
    const gr = safeRadius(1.4 + (i % 3) * 0.8);
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// Act 3 (13.8 - 23.4s): Petal carpet + Red Sun -> Gold-leaf Sun Vortex -> Bird Flock -> Moon
function drawAct3SunAndBirds(ctx, W, H, t, assets, data) {
  if (t < 13.7 || t > 23.6) return;

  // 3A: Carpeted road petals fading out as they rise into vortex
  const carpetAlpha = smoothstep(13.7, 14.3, t) * (1 - smoothstep(18.6, 20.6, t));
  if (carpetAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = carpetAlpha;
    for (let i = 0; i < data.fallingPetals.length; i++) {
      const p = data.fallingPetals[i];
      const cs = getRoadCrossSection(W, H, p.roadU);
      const x = cs.x + p.roadSpread * cs.halfW * 0.92;
      const sz = p.size * (0.55 + p.roadU * 0.92);
      drawPetal(ctx, x, cs.y, sz, p.rot, p.color, 0.92);
    }
    ctx.restore();
  }

  // 3B: Giant red sun on right hill (13.8 - 17.6s)
  if (t < 17.8) {
    const a = smoothstep(13.8, 14.5, t) * (1 - smoothstep(17.1, 17.7, t));
    const sx = W * 0.835;
    const sy = H * lerp(0.515, 0.565, invLerp(14.0, 17.6, t));
    const sr = safeRadius(162);

    ctx.save();
    ctx.globalAlpha = a;
    const sg = ctx.createRadialGradient(sx - 28, sy - 38, 12, sx, sy, sr);
    sg.addColorStop(0, '#f26234');
    sg.addColorStop(0.55, '#dc3c22');
    sg.addColorStop(1, '#b62418');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Two boys sitting on the golden sand bank beside the winding road
    const sitAlpha = smoothstep(13.9, 14.6, t) * (1 - smoothstep(17.0, 17.7, t));
    drawSeatedCoupleOnGoldSand(ctx, W, H, t, sitAlpha, assets);

    // Stray drifting petals in front of gold sky
    for (let i = 0; i < 18; i++) {
      const p = data.fallingPetals[i];
      const px = ((p.startX + t * 0.04) % 1.0) * W;
      const py = H * (0.28 + ((p.startY + t * 0.06) % 0.4));
      drawPetal(ctx, px, py, p.size * 0.9, p.rot + t * 1.4, p.color, a * 0.85);
    }
  }

  // 3C: Gold-leaf tiled sun sinking center + swirling petal vortex -> bird flock (17.2 - 23.4s)
  if (t >= 17.2) {
    const sunAlpha = smoothstep(17.2, 17.9, t) * (1 - smoothstep(20.3, 21.1, t));
    const sunDrop = easeInOutCubic(invLerp(17.5, 20.8, t));
    const sunX = W * 0.5;
    const sunY = lerp(H * 0.50, H * 0.655, sunDrop);
    const sunR = safeRadius(lerp(154, 128, sunDrop));

    if (sunAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = sunAlpha;
      const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, sunR * 1.5);
      halo.addColorStop(0, 'rgba(255,225,120,0.48)');
      halo.addColorStop(1, 'rgba(255,180,60,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      if (assets && assets.goldLeaf) {
        ctx.drawImage(assets.goldLeaf, sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
      } else {
        ctx.fillStyle = '#efc054';
        ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
      }
      ctx.restore();
    }

    // Morph petals -> birds around center (0.5*W, 0.49*H)
    const cx = W * 0.5;
    const cy = H * 0.495;
    const morphToBird = smoothstep(19.6, 20.8, t);
    const fadeToMoon = 1 - smoothstep(22.4, 23.3, t);
    const flockAlpha = smoothstep(17.3, 18.0, t) * fadeToMoon;

    if (flockAlpha > 0.01) {
      for (let i = 0; i < data.vortexBirds.length; i++) {
        const b = data.vortexBirds[i];
        const a = b.angle + t * b.orbitSpeed * lerp(1.0, 0.42, morphToBird);
        const rad = b.rad * lerp(1.18, 0.94, morphToBird) + Math.sin(t * 2.1 + b.phase) * 14;
        const x = cx + Math.cos(a) * rad;
        const y = cy + Math.sin(a) * rad;
        const tangent = a + (b.orbitSpeed >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5);

        if (morphToBird < 0.85) {
          drawPetal(ctx, x, y, b.size * 0.85, tangent, b.color, flockAlpha * (1 - morphToBird));
        }
        if (morphToBird > 0.15) {
          const col = b.isGolden ? '#f5b832' : rgbStr(lerpRgb([245, 226, 204], [255, 250, 240], b.depth));
          drawBird(
            ctx,
            x,
            y,
            b.size * (b.isGolden ? 1.25 : 1.0),
            t * b.flapSpeed + b.phase,
            tangent,
            col,
            flockAlpha * morphToBird,
          );
        }
      }
    }
  }
}

// Act 4 (23.0 - 46.2s): Emerald Pine Moon -> Cascading Shooting Stars -> Dawn Bird Flock
function drawAct4PineStarsDawn(ctx, W, H, t, assets, data) {
  if (t < 22.8 || t > 46.4) return;

  // 4A: Voronoi mosaic moon gliding right above pine forest (22.8 - 35.0s)
  if (t < 35.2) {
    const appear = smoothstep(22.8, 23.5, t);
    const fadeOut = 1 - smoothstep(32.8, 34.8, t);
    const glide = easeInOutCubic(invLerp(23.5, 26.5, t));
    const mx = lerp(W * 0.5, W * 0.70, glide);
    const my = lerp(H * 0.495, H * 0.455, glide);
    const mr = lerp(215, 148, glide);
    const dimPhase = lerp(1.0, 0.35, smoothstep(32.0, 34.4, t));

    drawMosaicMoon(ctx, assets.shards, mx, my, mr, {
      alpha: appear * fadeOut * dimPhase,
      glowAlpha: 0.28 * dimPhase,
      photoCanvas: assets.moonPhoto,
      t,
    });
  }

  // 4B: Cascading shooting stars / waterfall of stars (34.0 - 40.0s)
  if (t >= 34.0 && t <= 40.4) {
    const a = smoothstep(34.0, 34.9, t) * (1 - smoothstep(39.0, 40.2, t));
    ctx.save();
    for (let i = 0; i < data.meteors.length; i++) {
      const m = data.meteors[i];
      const cycle = ((t - 34.0) * m.speed + m.phase) % 1.45;
      if (cycle > 1.0) continue;

      const hx = m.startX * W + Math.cos(m.angle) * cycle * 720;
      const hy = m.startY * H + Math.sin(m.angle) * cycle * 720;
      const tx = hx - Math.cos(m.angle) * m.len;
      const ty = hy - Math.sin(m.angle) * m.len;

      const mAlpha = a * Math.sin(cycle * Math.PI);
      const grad = ctx.createLinearGradient(tx, ty, hx, hy);
      const rgb = m.warm ? '255,228,165' : '232,244,255';
      grad.addColorStop(0, `rgba(${rgb},0)`);
      grad.addColorStop(0.75, `rgba(${rgb},${(mAlpha * 0.55).toFixed(4)})`);
      grad.addColorStop(1, `rgba(255,255,255,${mAlpha.toFixed(4)})`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = m.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(hx, hy);
      ctx.stroke();

      // Luminous head dot
      ctx.fillStyle = `rgba(255,255,255,${mAlpha.toFixed(4)})`;
      ctx.beginPath();
      ctx.arc(hx, hy, safeRadius(m.width * 1.15), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4C: Peach dawn bird flock gliding left -> right (39.5 - 46.2s)
  if (t >= 39.5 && t <= 46.3) {
    const a = smoothstep(39.5, 40.3, t) * (1 - smoothstep(45.2, 46.2, t));
    const local = t - 39.5;
    for (let i = 0; i < data.dawnBirds.length; i++) {
      const b = data.dawnBirds[i];
      const bx = ((b.offsetX + local * b.speed) * W);
      if (bx < -80 || bx > W + 80) continue;
      const by = b.baseY * H + Math.sin(t * 1.6 + b.phase) * b.waveAmp;
      const col = b.isGolden ? '#e59d28' : '#3a1f1b';
      drawBird(ctx, bx, by, b.size, t * b.flapSpeed + b.phase, -0.08, col, a * 0.9);
    }
  }
}

// Act 5 (46.0 - 61.2s): Cutout People (Voronoi Shatter -> Borderless Reassemble) & Alternating Footsteps
function renderCutoutPerson(ctx, W, t, personCanvas, shards, originX, feetY, drawH, enterStart, sideSign) {
  const aspect = personCanvas.height > 0 ? personCanvas.width / personCanvas.height : 0.24;
  const drawW = drawH * aspect;
  const topLeftX = originX - drawW * 0.5;
  const topLeftY = feetY - drawH;

  const lockBlend = smoothstep(enterStart + 2.45, enterStart + 3.15, t);
  const dissolve = easeInCubic(invLerp(57.2, 60.8, t));
  const dissolveCrack = smoothstep(57.15, 57.5, t);
  const seamlessAlpha = clamp(lockBlend * (1 - dissolveCrack), 0, 1);

  const drawGroundedShadow = (a) => {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = clamp(a * 0.42, 0, 1);
    ctx.fillStyle = '#100605';
    ctx.beginPath();
    ctx.ellipse(originX, feetY - 8, safeRadius(drawW * 0.44), safeRadius(14), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Fully assembled & crisp: zero shard polygons, zero cracks, zero borders
  if (seamlessAlpha >= 0.995 && dissolve < 0.005) {
    drawGroundedShadow(1);
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.drawImage(personCanvas, topLeftX, topLeftY, drawW, drawH);
    ctx.restore();
    return;
  }

  // Assembling / Cracking / Dissolving Voronoi shards
  const seamAlpha = 1 - seamlessAlpha;
  const stroke = seamAlpha > 0.01 ? `rgba(28,16,10,${(0.34 * seamAlpha).toFixed(4)})` : null;

  for (let i = 0; i < shards.length; i++) {
    const sh = shards[i];
    const startT = enterStart + sh.delay;
    const arrive = easeOutCubic(invLerp(startT, startT + 2.0, t));
    if (arrive <= 0.01) continue;

    const targetX = topLeftX + sh.cx * drawW;
    const targetY = topLeftY + sh.cy * drawH;

    const entryX = sideSign < 0 ? -120 - sh.seed * 260 : W + 120 + sh.seed * 260;
    const entryY = targetY + (sh.seed - 0.5) * 300;
    let x = lerp(entryX, targetX, arrive);
    let y = lerp(entryY, targetY, arrive) - Math.sin(arrive * Math.PI) * (sh.seed * 58);
    let rot = (1 - arrive) * (sh.seed > 0.5 ? 1 : -1) * 1.65;
    let scaleMul = lerp(0.68, 1.0, arrive);
    let alpha = arrive;

    if (dissolve > 0.001) {
      y -= dissolve * (260 + sh.seed * 480);
      x += Math.sin(t * 2.5 + sh.seed * 10) * dissolve * 72 + sideSign * dissolve * 48;
      rot += dissolve * (sh.seed > 0.5 ? 2.2 : -2.2);
      scaleMul *= 1 - dissolve * 0.45;
      alpha *= 1 - dissolve;
    }

    if (alpha <= 0.01) continue;
    drawImageShard(ctx, sh, personCanvas, x, y, drawW, drawH, scaleMul, rot, alpha, stroke);
  }

  // Smooth crossfade to crystal-clear borderless PNG as pieces finish locking in
  if (seamlessAlpha > 0.01) {
    drawGroundedShadow(seamlessAlpha);
    ctx.save();
    ctx.globalAlpha = seamlessAlpha;
    ctx.drawImage(personCanvas, topLeftX, topLeftY, drawW, drawH);
    ctx.restore();
  }
}

function drawAct5CoupleAndFootsteps(ctx, W, H, t, assets, data) {
  if (t < 45.8 || t > 61.4) return;
  const hy = H * HY_RATIO;

  const hasLeftCutout = assets && assets.personLeft && assets.personLeftShards;
  const hasRightCutout = assets && assets.personRight && assets.personRightShards;

  if (hasLeftCutout || hasRightCutout) {
    if (hasLeftCutout) {
      renderCutoutPerson(ctx, W, t, assets.personLeft, assets.personLeftShards, W * 0.335, hy + 66, 585, 46.2, -1);
    }
    if (hasRightCutout) {
      renderCutoutPerson(ctx, W, t, assets.personRight, assets.personRightShards, W * 0.675, hy + 66, 550, 51.0, 1);
    }
  } else {
    // Fallback mosaic particles while cutouts load
    const girlOriginX = W * 0.34;
    const boyOriginX = W * 0.67;
    const feetY = hy + 36;
    const figH = 520;
    const dissolve = easeInCubic(invLerp(57.2, 60.8, t));

    for (let i = 0; i < data.coupleParticles.length; i++) {
      const p = data.coupleParticles[i];
      const startT = p.isGirl ? 46.3 + p.delay : 51.3 + p.delay;
      const arrive = easeOutCubic(invLerp(startT, startT + 2.1, t));
      if (arrive <= 0.01) continue;

      const originX = p.isGirl ? girlOriginX : boyOriginX;
      const targetX = originX + p.x * figH;
      const targetY = feetY + p.y * figH;

      const entryX = p.isGirl ? -120 - p.seed * 260 : W + 120 + p.seed * 260;
      const entryY = targetY + (p.seed - 0.5) * 320;
      let x = lerp(entryX, targetX, arrive);
      let y = lerp(entryY, targetY, arrive) - Math.sin(arrive * Math.PI) * (p.seed * 60);
      let alpha = arrive * 0.96;
      let size = p.size * lerp(0.55, 1.0, arrive);

      if (dissolve > 0.001) {
        y -= dissolve * (260 + p.seed * 480);
        x += Math.sin(t * 2.5 + p.seed * 10) * dissolve * 70 + (p.isGirl ? -1 : 1) * dissolve * 45;
        alpha *= 1 - dissolve;
        size *= 1 - dissolve * 0.45;
      }

      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(x, y);
      ctx.rotate(p.rot + (1 - arrive) * 2.0 + dissolve * 2.2);
      if (p.isGold) {
        ctx.shadowColor = 'rgba(255,205,72,0.95)';
        ctx.shadowBlur = 16;
      }
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-size * 0.55, -size * 0.35);
      ctx.lineTo(size * 0.55, -size * 0.42);
      ctx.lineTo(size * 0.42, size * 0.5);
      ctx.lineTo(-size * 0.46, size * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Alternating footsteps walking up the S-curve road (56.8 - 61.0s)
  if (t > 56.6) {
    const stepAlpha = smoothstep(56.6, 57.3, t) * (1 - smoothstep(60.3, 61.2, t));
    const walkProg = invLerp(56.8, 60.4, t);
    const totalSteps = 12;

    for (let s = 0; s < totalSteps; s++) {
      const f = s / (totalSteps - 1);
      const u = lerp(0.92, 0.08, f); // bottom to horizon
      const appear = smoothstep(f * 0.72, f * 0.72 + 0.14, walkProg);
      if (appear <= 0.01) continue;

      const cs = getRoadCrossSection(W, H, u);
      const isLeft = s % 2 === 0;
      const fx = cs.x + (isLeft ? -1 : 1) * cs.halfW * 0.24;
      const scale = lerp(0.32, 1.0, u);

      ctx.save();
      ctx.globalAlpha = stepAlpha * appear * (0.45 + 0.55 * (1 - Math.abs(walkProg - f) * 0.6));
      ctx.translate(fx, cs.y);
      ctx.rotate(isLeft ? -0.18 : 0.18);
      ctx.fillStyle = '#f2cc7c';
      // Shoe sole
      ctx.beginPath();
      ctx.ellipse(0, -6 * scale, safeRadius(9 * scale), safeRadius(16 * scale), 0, 0, Math.PI * 2);
      ctx.fill();
      // Heel
      ctx.beginPath();
      ctx.ellipse(0, 14 * scale, safeRadius(7.5 * scale), safeRadius(8 * scale), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

// Act 6 (60.8 - 80.2s): Blooming Dahlia -> Fibonacci Spiral -> Floral Arch
function drawAct6FlowerSpiralArch(ctx, W, H, t, assets, data) {
  if (t < 60.6 || t > 80.4) return;
  const hy = H * HY_RATIO;

  // 6A: Stem + Leaves + Blooming Dahlia (60.8 - 68.0s)
  if (t < 68.2) {
    const stemGrow = easeOutCubic(invLerp(60.9, 62.6, t));
    const fadeOut = 1 - smoothstep(67.2, 68.1, t);
    const baseX = W * 0.50;
    const baseY = hy + 210;
    const topX = W * 0.50;
    const topY = lerp(baseY, H * 0.505, stemGrow);

    ctx.save();
    ctx.globalAlpha = fadeOut;

    // Curved green stem
    ctx.strokeStyle = '#6c9248';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(W * 0.535, lerp(baseY, topY, 0.5), topX, topY);
    ctx.stroke();

    // Two pointed leaves
    const leafP = easeOutCubic(invLerp(61.8, 63.0, t));
    if (leafP > 0.02) {
      const ly = H * 0.72;
      ctx.save();
      ctx.translate(W * 0.515, ly);
      ctx.rotate(-0.68);
      ctx.fillStyle = '#648a42';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-55 * leafP, -36 * leafP, -110 * leafP, -12 * leafP);
      ctx.quadraticCurveTo(-48 * leafP, 26 * leafP, 0, 0);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(W * 0.518, ly + 42);
      ctx.rotate(0.58);
      ctx.fillStyle = '#749c4e';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(48 * leafP, -34 * leafP, 102 * leafP, -10 * leafP);
      ctx.quadraticCurveTo(46 * leafP, 24 * leafP, 0, 0);
      ctx.fill();
      ctx.restore();
    }

    // Layered concentric dahlia petals framing the glowing pistil photo
    const bloom = easeOutBack(invLerp(61.4, 65.2, t), 1.2);
    const breath = 1 + 0.04 * Math.sin(t * 2.2);
    const hasFlowerPhoto = Boolean(assets && assets.flowerCenter);
    const rings = hasFlowerPhoto
      ? [
          { count: 24, dist: 196, size: 56, color: '#a82a3e', rotOffset: 0.0 },
          { count: 22, dist: 164, size: 49, color: '#c43e52', rotOffset: 0.16 },
          { count: 18, dist: 132, size: 42, color: '#d8586a', rotOffset: 0.08 },
          { count: 16, dist: 102, size: 34, color: '#e98a7c', rotOffset: 0.25 },
          { count: 14, dist: 98, size: 18, color: '#f4c56e', rotOffset: 0.12 },
        ]
      : [
          { count: 22, dist: 162, size: 52, color: '#a82a3e', rotOffset: 0.0 },
          { count: 20, dist: 132, size: 46, color: '#c43e52', rotOffset: 0.16 },
          { count: 16, dist: 96, size: 39, color: '#d8586a', rotOffset: 0.08 },
          { count: 13, dist: 62, size: 30, color: '#e98a7c', rotOffset: 0.25 },
          { count: 10, dist: 32, size: 22, color: '#f4c56e', rotOffset: 0.12 },
        ];

    for (let r = 0; r < rings.length; r++) {
      const rg = rings[r];
      const rp = clamp((bloom - r * 0.06) / 0.85, 0, 1);
      if (rp <= 0.01) continue;
      for (let k = 0; k < rg.count; k++) {
        const a = (k / rg.count) * Math.PI * 2 + rg.rotOffset + (t - 61) * 0.06 * (r % 2 === 0 ? 1 : -1);
        const px = topX + Math.cos(a) * rg.dist * rp * breath;
        const py = topY + Math.sin(a) * rg.dist * rp * breath;
        drawPetal(ctx, px, py, rg.size * rp * breath, a + Math.PI * 0.5, rg.color, 0.92);
      }
    }

    // User photo blooming smoothly inside the flower's golden pistil (nhụy hoa)
    if (hasFlowerPhoto) {
      const centerBloom = easeOutCubic(invLerp(61.55, 65.2, t));
      const centerAlpha = smoothstep(61.5, 62.2, t);
      const centerScale = clamp(centerBloom, 0, 1.0);
      const centerR = safeRadius(112 * centerScale * breath);

      if (centerScale > 0.01 && centerAlpha > 0.01) {
        const finalA = clamp(fadeOut * centerAlpha, 0, 1);

        // Soft warm golden glow radiating behind the pistil portrait
        const glowR = safeRadius(centerR * 1.32);
        const halo = ctx.createRadialGradient(topX, topY, centerR * 0.45, topX, topY, glowR);
        halo.addColorStop(0, `rgba(255,222,120,${(0.45 * finalA).toFixed(4)})`);
        halo.addColorStop(1, 'rgba(255,190,72,0)');
        ctx.save();
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(topX, topY, glowR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Circular clipped portrait rotating gently open as the flower blooms
        ctx.save();
        ctx.globalAlpha = finalA;
        ctx.translate(topX, topY);
        ctx.rotate((1 - clamp(centerBloom, 0, 1)) * -0.28);

        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, centerR, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(assets.flowerCenter, -centerR, -centerR, centerR * 2, centerR * 2);
        ctx.restore();

        // Delicate glowing golden rim around pistil portrait
        ctx.strokeStyle = 'rgba(255,214,102,0.85)';
        ctx.lineWidth = Math.max(1.8, 3.5 * Math.min(1, centerScale));
        ctx.beginPath();
        ctx.arc(0, 0, centerR, 0, Math.PI * 2);
        ctx.stroke();

        // Ring of 18 tiny golden pollen / stamen dots around the pistil rim
        ctx.fillStyle = '#fff0b8';
        const dotR = safeRadius(4.2 * Math.min(1.1, centerScale) * breath);
        const orbitR = centerR + 5 * Math.min(1.1, centerScale);
        for (let d = 0; d < 18; d++) {
          const da = (d / 18) * Math.PI * 2 + (t - 61) * 0.14;
          ctx.beginPath();
          ctx.arc(Math.cos(da) * orbitR, Math.sin(da) * orbitR, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // 6B: Fibonacci phyllotaxis spiral (67.4 - 74.6s) morphing into Semicircular Floral Arch (74.2 - 80.2s)
  if (t >= 67.4) {
    const appear = smoothstep(67.4, 68.3, t);
    const toArch = easeInOutCubic(invLerp(73.8, 75.5, t));
    const fadeOut = 1 - smoothstep(79.4, 80.2, t);
    const alpha = appear * fadeOut;

    const spiralCX = W * 0.5;
    const spiralCY = H * 0.525;
    const maxR = 268;
    const spin = (t - 68.0) * 0.42;

    const archCX = W * 0.5;
    const archCY = hy + 34;
    const archR = W * 0.455;

    for (let i = 0; i < data.spiralPetals.length; i++) {
      const sp = data.spiralPetals[i];
      const sAngle = sp.theta + spin;
      const sx = spiralCX + Math.cos(sAngle) * sp.rNorm * maxR;
      const sy = spiralCY + Math.sin(sAngle) * sp.rNorm * maxR;

      const ax = archCX + Math.cos(sp.archAngle) * (archR + sp.archJitterR * 0.65);
      const ay = archCY + Math.sin(sp.archAngle) * (archR * 0.88 + sp.archJitterR * 0.65);

      const x = lerp(sx, ax, toArch);
      const y = lerp(sy, ay, toArch);

      if (toArch < 0.72) {
        drawPetal(
          ctx,
          x,
          y,
          sp.size * (0.9 + 0.1 * Math.sin(t * 2 + sp.seed * 6)),
          sAngle + Math.PI * 0.5,
          sp.isGolden ? '#ffcb42' : sp.color,
          alpha * (1 - toArch * 0.6),
        );
      }
      if (toArch > 0.3 && i % 2 === 0) {
        const fAlpha = alpha * smoothstep(0.3, 0.85, toArch);
        drawFivePetalFlower(
          ctx,
          x,
          y,
          sp.archSize * 0.72,
          sp.seed * Math.PI * 2 + t * 0.15,
          sp.isGolden ? '#ffd454' : sp.archColor,
          '#f2a644',
          fAlpha,
        );
      }
    }

    // Two boys sitting on the golden sand during the gold-leaf Fibonacci spiral act
    const sitAlpha = smoothstep(68.0, 68.7, t) * (1 - smoothstep(73.6, 74.3, t));
    drawSeatedCoupleOnGoldSand(ctx, W, H, t, sitAlpha, assets);
  }
}

// Act 7 (79.8 - 114.8s): Dissolving Moon over Reflective Water + Saxophone Interlude
function drawAct7WaterMoonAndSaxophone(ctx, W, H, t, assets, data) {
  if (t < 79.6 || t > 115.0) return;
  const hy = H * HY_RATIO;

  // 7A: Half-shadowed -> full Voronoi moon dissolving downward into water (79.8 - 88.2s)
  if (t < 88.6) {
    const appear = smoothstep(79.6, 80.5, t);
    const phase = lerp(0.45, 1.0, smoothstep(80.6, 82.6, t));
    const dissolve = easeInCubic(invLerp(83.2, 87.8, t));
    const moonAlpha = appear * (1 - smoothstep(87.4, 88.5, t));

    drawMosaicMoon(ctx, assets.shards, W * 0.5, H * 0.495, 240, {
      alpha: moonAlpha,
      phase,
      phaseSide: 1,
      showDimSide: true,
      dimColor: [34, 46, 62],
      dissolve,
      glowAlpha: 0.3 * (1 - dissolve * 0.7),
      photoCanvas: assets.moonPhoto,
      t,
    });
  }

  // 7B: Floating heart/petal stream drifting across calm shimmering water (82.8 - 114.8s)
  const streamAlpha = smoothstep(82.8, 84.5, t) * (1 - smoothstep(113.8, 114.8, t));
  if (streamAlpha > 0.01) {
    for (let i = 0; i < data.waterPetals.length; i++) {
      const wp = data.waterPetals[i];
      const u = (wp.phase + (t - 82.8) * wp.speed) % 1.0; // 0 at horizon -> 1 at bottom edge
      const pDepth = Math.pow(u, 1.38);
      const cs = getRoadCrossSection(W, H, pDepth);
      const x = cs.x + wp.spread * (cs.halfW * 1.15 + 16) + Math.sin(t * 1.4 + wp.sway) * 14;
      const y = lerp(hy + 12, H - 10, pDepth);
      const size = wp.size * (0.35 + pDepth * 1.9);
      const a = streamAlpha * smoothstep(0.0, 0.08, u) * (1 - smoothstep(0.92, 1.0, u));

      // Gentle concentric ripple ring around larger foreground floating petals
      if (wp.isGolden || (i % 7 === 0 && pDepth > 0.25)) {
        const ripR = safeRadius(size * (1.8 + 0.65 * Math.sin(t * 2.2 + wp.sway)));
        ctx.save();
        ctx.globalAlpha = a * 0.28;
        ctx.strokeStyle = wp.isGolden ? '#ffd670' : '#f4cfba';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(x, y + size * 0.25, ripR, safeRadius(ripR * 0.32), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      drawHeartPetal(
        ctx,
        x,
        y,
        size,
        Math.sin(t * 1.2 + wp.sway) * 0.25 + wp.rot * 0.2,
        wp.isGolden ? '#f6bd3c' : wp.color,
        a * 0.92,
      );
    }
  }
}

// Act 8 (114.5 - 137.4s): Peach Branch + Steps & Wine Goblets -> Half-Moons -> Fireflies -> Double Helix
function drawAct8WineGlassesHalfMoonsHelix(ctx, W, H, t, assets, data) {
  if (t < 114.3 || t > 137.6) return;

  // 8A: Soft pink peach branch + terraced lacquer steps + two wine goblets (114.5 - 120.3s)
  if (t < 120.6) {
    const fadeOut = 1 - smoothstep(119.5, 120.4, t);
    const branchP = easeOutCubic(invLerp(114.5, 116.4, t));
    ctx.save();
    ctx.globalAlpha = fadeOut;
    drawPeachBranch(ctx, W, H, branchP, true, data);

    // 4 warm terraced lacquer steps rising at the bottom
    if (t > 116.2) {
      const sp = easeOutCubic(invLerp(116.2, 117.4, t));
      const steps = 4;
      for (let s = 0; s < steps; s++) {
        const sy = H - (steps - s) * 68 * sp + 18;
        const inset = (steps - s - 1) * 62;
        ctx.fillStyle = s % 2 === 0 ? '#743c32' : '#9c5c4e';
        ctx.fillRect(inset, sy, W - inset * 2, 72);
        ctx.fillStyle = '#c8927c';
        ctx.fillRect(inset, sy, W - inset * 2, 12);
      }

      // Two translucent wine goblets tilting inward slightly
      const gp = easeOutCubic(invLerp(116.5, 117.5, t));
      const tilt = smoothstep(117.4, 119.2, t) * 0.14;
      const glasses = [
        { x: W * 0.25, y: H * 0.56, angle: tilt },
        { x: W * 0.75, y: H * 0.56, angle: -tilt },
      ];

      for (let gIdx = 0; gIdx < glasses.length; gIdx++) {
        const g = glasses[gIdx];
        ctx.save();
        ctx.globalAlpha = fadeOut * gp;
        ctx.translate(g.x, g.y);
        ctx.rotate(g.angle);

        // Soft bowl silhouette
        ctx.fillStyle = 'rgba(255,244,242,0.28)';
        ctx.strokeStyle = 'rgba(255,248,246,0.88)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-104, -55);
        ctx.quadraticCurveTo(-110, 72, 0, 76);
        ctx.quadraticCurveTo(110, 72, 104, -55);
        ctx.ellipse(0, -55, 104, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Swirling rose-crimson petals inside goblet (plus 1 golden petal on right)
        for (let k = 0; k < 22; k++) {
          const pk = data.fallingPetals[(k + gIdx * 30) % data.fallingPetals.length];
          const pa = k * 0.65 + t * 1.1;
          const px = Math.cos(pa) * (20 + (k % 5) * 14);
          const py = Math.sin(pa * 1.3) * 24 + 16;
          drawPetal(
            ctx,
            px,
            py,
            12 + (k % 4) * 3,
            pa,
            gIdx === 1 && k === 0 ? '#f5b832' : pk.color,
            0.85,
          );
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // 8B: Two separate Voronoi half-moons gliding together into one full moon (120.2 - 127.6s)
  if (t >= 120.2 && t <= 128.0) {
    const appear = smoothstep(120.2, 121.2, t);
    const fadeOut = 1 - smoothstep(126.9, 127.9, t);
    const join = easeInOutCubic(invLerp(122.0, 125.0, t));
    const splitOffset = lerp(128, 0, join);

    drawMosaicMoon(ctx, assets.shards, W * 0.5, H * 0.50, 238, {
      alpha: appear * fadeOut,
      splitOffset,
      rightTint: lerpRgb([240, 198, 174], [242, 224, 196], join),
      glowAlpha: lerp(0.14, 0.36, join),
      photoCanvas: assets.moonPhoto,
      t,
    });
  }

  // 8C: Burst into glowing fireflies/lantern shards (126.8 - 132.4s)
  if (t >= 126.8 && t <= 132.6) {
    const a = smoothstep(126.8, 127.8, t) * (1 - smoothstep(131.4, 132.5, t));
    ctx.save();
    for (let i = 0; i < data.fireflies.length; i++) {
      const f = data.fireflies[i];
      const pulse = 0.45 + 0.55 * Math.sin(t * 3.2 * f.speed + f.phase);
      const x = f.xNorm * W + Math.sin(t * 0.8 + f.phase) * f.driftX;
      const y = f.yNorm * H + Math.cos(t * 0.65 + f.phase) * f.driftY;
      const r = safeRadius(f.size * (0.85 + 0.35 * pulse));

      ctx.globalAlpha = a * pulse;
      ctx.shadowColor = 'rgba(255,204,96,0.9)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = i % 3 === 0 ? '#fff2c2' : '#f5b84b';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 8D: Tall rotating double-helix DNA spiral rising from the horizon (131.6 - 137.4s)
  if (t >= 131.6 && t <= 137.5) {
    const appear = smoothstep(131.6, 132.5, t);
    const fadeOut = 1 - smoothstep(136.5, 137.4, t);
    const alpha = appear * fadeOut;
    const cx = W * 0.5;
    const botY = H * HY_RATIO + 6;
    const topY = H * 0.34;
    const pairs = 46;
    const phase = (t - 131.6) * 2.15;

    for (let i = 0; i < pairs; i++) {
      const f = i / (pairs - 1);
      const y = lerp(botY, topY, f);
      const amp = 108 * Math.sin(f * Math.PI * 0.92 + 0.25);
      const theta = f * Math.PI * 3.6 - phase;

      const x1 = cx + Math.sin(theta) * amp;
      const x2 = cx - Math.sin(theta) * amp;
      const z1 = Math.cos(theta);
      const z2 = -z1;

      const s1 = 10 + (z1 + 1) * 7.5;
      const s2 = 10 + (z2 + 1) * 7.5;

      // Strand 1 (ivory/cream)
      drawPetal(ctx, x1, y, s1, theta, '#f7ecd6', alpha * (0.55 + 0.45 * (z1 * 0.5 + 0.5)));
      // Strand 2 (warm amber gold)
      drawPetal(ctx, x2, y, s2, -theta, '#f4b63c', alpha * (0.55 + 0.45 * (z2 * 0.5 + 0.5)));
    }
  }
}

// Act 9 (137.0 - 168.434s): Eggplant Flowers -> Golden Rice -> Silver Hair -> Flames -> Sine Waves -> Final Moon
function drawAct9FieldsHairWavesFinalMoon(ctx, W, H, t, assets, data) {
  if (t < 136.8) return;
  const hy = H * HY_RATIO;

  // 9A: Golden mosaic petal sun with 1 crimson center shard + purple eggplant flowers (137.0 - 142.3s)
  if (t < 142.5) {
    const a = smoothstep(137.0, 137.7, t) * (1 - smoothstep(141.7, 142.4, t));
    const cx = W * 0.5;
    const cy = H * 0.50;

    for (let i = 0; i < 120; i++) {
      const sp = data.spiralPetals[i];
      const ang = sp.theta + (t - 137) * 0.25;
      const rad = sp.rNorm * 168;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      const isCenter = i === 0;
      drawPetal(
        ctx,
        px,
        py,
        isCenter ? 22 : sp.size * 0.95,
        ang,
        isCenter ? '#c82b22' : i % 3 === 0 ? '#f4c84c' : '#e6a02c',
        a * 0.92,
      );
    }

    // Blooming purple eggplant flowers (hoa tím) on green hills
    if (t > 138.6) {
      const flT = t - 138.6;
      for (let i = 0; i < data.purpleFlowers.length; i++) {
        const pf = data.purpleFlowers[i];
        const bloom = easeOutBack(clamp((flT - pf.delay) / 0.7, 0, 1), 1.35);
        if (bloom <= 0.02) continue;
        const cs = getRoadCrossSection(W, H, pf.u);
        const fx = pf.side < 0 ? cs.lx - pf.distFromRoad * W * 0.95 : cs.rx + pf.distFromRoad * W * 0.95;
        if (fx < -40 || fx > W + 40) continue;
        drawFivePetalFlower(ctx, fx, cs.y, pf.r * bloom, pf.rot, pf.color, pf.inner, a * 0.95);
      }
    }
  }

  // 9B: Swaying golden & cream rice field (142.1 - 146.3s)
  if (t >= 142.1 && t <= 146.4) {
    const a = smoothstep(142.1, 142.7, t) * (1 - smoothstep(145.6, 146.3, t));
    ctx.save();
    ctx.globalAlpha = a;
    for (let i = 0; i < data.riceStalks.length; i++) {
      const rs = data.riceStalks[i];
      const cs = getRoadCrossSection(W, H, rs.u);
      const bx = rs.side < 0 ? cs.lx - rs.edgeOffset * W * 0.95 : cs.rx + rs.edgeOffset * W * 0.95;
      if (bx < -40 || bx > W + 40) continue;
      const sway = Math.sin(t * 2.2 + rs.phase) * (10 + rs.u * 22);
      const tx = bx + rs.bend + sway;
      const ty = cs.y - rs.height;

      ctx.strokeStyle = rs.color;
      ctx.lineWidth = rs.thickness;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, cs.y + 8);
      ctx.quadraticCurveTo(bx + (rs.bend + sway) * 0.35, cs.y - rs.height * 0.6, tx, ty);
      ctx.stroke();

      // Golden rice grain tip
      ctx.fillStyle = '#fff0b8';
      ctx.beginPath();
      ctx.ellipse(tx, ty, safeRadius(rs.thickness * 0.9), safeRadius(rs.thickness * 2.2), rs.side * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 9C: Sweeping silver-white wavy hair ribbons + floating shards (146.1 - 149.4s)
  if (t >= 146.1 && t <= 149.5) {
    const a = smoothstep(146.1, 146.7, t) * (1 - smoothstep(148.7, 149.4, t));
    ctx.save();
    ctx.globalAlpha = a;

    // Translucent wavy ribbons
    for (let r = 0; r < 14; r++) {
      const baseY = H * (0.31 + r * 0.025);
      ctx.strokeStyle = r % 2 === 0 ? 'rgba(255,253,248,0.42)' : 'rgba(218,215,210,0.34)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 36) {
        const wave = Math.sin(x * 0.0055 - t * 1.8 + r * 0.32) * 34;
        if (x === -20) ctx.moveTo(x, baseY + wave);
        else ctx.lineTo(x, baseY + wave);
      }
      ctx.stroke();
    }

    // Floating silver/ivory shards (+ 1 golden shard top-right)
    for (let i = 0; i < data.hairShards.length; i++) {
      const hs = data.hairShards[i];
      const u = (hs.phase + (t - 146.1) * hs.speed) % 1.0;
      const x = u * (W + 120) - 60;
      const baseY = H * (0.30 + hs.lane * 0.34);
      const y = baseY + Math.sin(x * 0.0055 - t * 1.8 + hs.lane * 4.5) * 34;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(hs.rot + Math.cos(x * 0.0055) * 0.16);
      ctx.fillStyle = hs.isGolden ? '#f5b832' : hs.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, safeRadius(hs.w * 0.5), safeRadius(hs.h * 0.5), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 9D: Deep crimson glowing blossom flames (149.2 - 152.2s)
  if (t >= 149.2 && t <= 152.3) {
    const a = smoothstep(149.2, 149.8, t) * (1 - smoothstep(151.4, 152.2, t));
    for (let i = 0; i < 110; i++) {
      const f = i / 110;
      const bx = f * W;
      const lift = Math.sin(t * 3.8 + i * 1.7) * 28 + Math.sin(f * Math.PI) * 90;
      const by = hy - 18 - (i % 5) * 36 - lift;
      drawPetal(
        ctx,
        bx,
        by,
        14 + (i % 4) * 6,
        Math.sin(t * 2.4 + i) * 0.5,
        i % 3 === 0 ? '#e64d28' : '#c4241c',
        a * 0.85,
      );
    }
  }

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0.01, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

  // 9E: Three luminous beaded sine-wave ribbons + Karaoke singing photo zooming out at 2:30 ("để tiếng hát hôm nay")
  if (t >= 150.8 && t <= 158.8) {
    const hasSingingPhoto = Boolean(assets && assets.singingPhoto);
    const photoAlpha = hasSingingPhoto
      ? smoothstep(150.8, 151.6, t) * (1 - smoothstep(156.8, 157.8, t))
      : 0;

    if (hasSingingPhoto && photoAlpha > 0.01) {
      const img = assets.singingPhoto;
      const zoomMain = easeOutCubic(invLerp(150.8, 155.4, t));
      const zoomDrift = invLerp(150.8, 157.8, t) * 0.08;
      const scale = lerp(0.24, 0.96, zoomMain) + zoomDrift;

      const ratio = img.width > 0 ? img.height / img.width : 0.72;
      const baseW = 860;
      const baseH = Math.min(610, baseW * ratio);
      const drawW = baseW * scale;
      const drawH = baseH * scale;
      const cx = W * 0.5;
      const cy = H * 0.445;
      const x = cx - drawW * 0.5;
      const y = cy - drawH * 0.5;
      const cornerR = Math.max(4, 28 * scale);

      ctx.save();
      ctx.globalAlpha = clamp(photoAlpha, 0, 1);

      // Soft warm amber halo behind the expanding karaoke card
      const glowR = safeRadius(Math.max(drawW, drawH) * 0.68);
      const halo = ctx.createRadialGradient(cx, cy, Math.min(drawW, drawH) * 0.18, cx, cy, glowR);
      halo.addColorStop(0, 'rgba(255,216,132,0.42)');
      halo.addColorStop(0.6, 'rgba(235,148,72,0.16)');
      halo.addColorStop(1, 'rgba(235,148,72,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Clipped rounded portrait card
      ctx.save();
      drawRoundedRectPath(ctx, x, y, drawW, drawH, cornerR);
      ctx.clip();
      ctx.drawImage(img, x, y, drawW, drawH);

      // Subtle warm edge vignette to blend smoothly into burnt-sienna dusk sky
      const vigR = safeRadius(Math.max(drawW, drawH) * 0.72);
      const vig = ctx.createRadialGradient(cx, cy, Math.min(drawW, drawH) * 0.34, cx, cy, vigR);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(54,18,8,0.28)');
      ctx.fillStyle = vig;
      ctx.fillRect(x, y, drawW, drawH);
      ctx.restore();

      // Delicate double golden lacquer frame
      ctx.strokeStyle = 'rgba(255,224,150,0.88)';
      ctx.lineWidth = Math.max(1.8, 3.5 * Math.min(1, scale));
      drawRoundedRectPath(ctx, x, y, drawW, drawH, cornerR);
      ctx.stroke();

      const inset = Math.max(4, 9 * Math.min(1, scale));
      if (drawW > inset * 4 && drawH > inset * 4) {
        ctx.strokeStyle = 'rgba(255,246,224,0.42)';
        ctx.lineWidth = 1.5;
        drawRoundedRectPath(ctx, x + inset, y + inset, drawW - inset * 2, drawH - inset * 2, Math.max(2, cornerR - inset));
        ctx.stroke();
      }

      // Gentle floating golden sparkles around the frame corners
      for (let k = 0; k < 8; k++) {
        const sideX = k % 2 === 0 ? -1 : 1;
        const sideY = k < 4 ? -1 : 1;
        const sx = cx + sideX * (drawW * 0.5 + 14 + (k % 3) * 10) + Math.sin(t * 2.2 + k * 1.6) * 8;
        const sy = cy + sideY * (drawH * 0.44 - (k % 3) * 18) + Math.cos(t * 1.9 + k * 1.4) * 10;
        const sr = safeRadius(2.4 + 1.8 * Math.abs(Math.sin(t * 3.1 + k)));
        ctx.fillStyle = k % 2 === 0 ? '#fff0b8' : '#f5b83c';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    const waveAlpha = smoothstep(151.8, 152.5, t) * (1 - smoothstep(157.8, 158.7, t));
    if (waveAlpha > 0.01) {
      const harmonize = easeInOutCubic(invLerp(153.6, 155.8, t));
      const rightLimit = lerp(W + 30, W * 0.56, smoothstep(156.8, 158.5, t));
      const waveCenterY = lerp(H * 0.515, H * 0.628, photoAlpha);
      const waveAmp = lerp(68, 32, photoAlpha);

      const strands = [
        { color: '#fff3de', offset: -22, phase: 0.0 },
        { color: '#f5b83c', offset: 0, phase: 2.1 },
        { color: '#f29c78', offset: 22, phase: 4.2 },
      ];

      for (let s = 0; s < strands.length; s++) {
        const st = strands[s];
        const beads = 58;
        for (let b = 0; b < beads; b++) {
          const bx = (b / (beads - 1)) * rightLimit;
          const ph = lerp(st.phase, 0.0, harmonize);
          const yOff = lerp(0, st.offset, harmonize);
          const wave = Math.sin(bx * 0.0085 - t * 3.1 + ph) * waveAmp;
          const by = waveCenterY + wave + yOff;

          ctx.save();
          ctx.globalAlpha = waveAlpha * 0.92;
          ctx.fillStyle = st.color;
          ctx.beginPath();
          ctx.arc(bx, by, safeRadius(9 + 2 * Math.sin(b * 0.4 + t * 4)), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }

  // 9F: Final complete Voronoi Mosaic Moon floating peacefully over golden road (157.8 - 168.434s)
  if (t >= 157.8) {
    const assemble = easeOutCubic(invLerp(157.8, 160.2, t));
    const cx = W * 0.5;
    const cy = H * 0.505;
    const R = 242;
    const endFade = 1 - smoothstep(166.8, 168.4, t);

    if (assemble < 0.99) {
      const lockBlend = assets.moonPhoto ? smoothstep(159.5, 160.05, t) : 0;
      const seamFade = 1 - lockBlend;

      for (let i = 0; i < assets.shards.length; i++) {
        const sh = assets.shards[i];
        const stagger = sh.seed * 0.35;
        const p = easeOutCubic(invLerp(157.8 + stagger, 159.8 + stagger, t));
        const sx = lerp(W * 0.95, cx + sh.cx * R, p);
        const sy = lerp(H * 0.52 + (sh.seed - 0.5) * 260, cy + sh.cy * R, p);
        const stroke = assets.moonPhoto
          ? (seamFade > 0.01
              ? sh.isGolden
                ? `rgba(248,196,72,${(0.85 * seamFade).toFixed(4)})`
                : `rgba(28,16,10,${(0.42 * seamFade).toFixed(4)})`
              : null)
          : 'rgba(28,16,10,0.65)';
        drawShard(
          ctx,
          sh,
          sx,
          sy,
          R * lerp(0.55, 1.0, p),
          (1 - p) * 2.0,
          rgbStr(sh.tone),
          p * endFade,
          stroke,
          assets.moonPhoto,
        );
      }

      if (assets.moonPhoto && lockBlend > 0.01) {
        drawSeamlessPhotoMoon(ctx, assets.moonPhoto, cx, cy, R, lockBlend * endFade, 1, 1, [38, 48, 52], 0);
      }
    } else {
      drawMosaicMoon(ctx, assets.shards, cx, cy, R, {
        alpha: endFade,
        glowAlpha: 0.36,
        goldenBoost: 1.25,
        photoCanvas: assets.moonPhoto,
        t,
      });
    }
  }
}

export function renderScenes(ctx, W, H, t, env, assets) {
  const data = getSceneData();
  void env;

  drawAct1IntroAndMoon(ctx, W, H, t, assets);
  drawAct2PeachBlossom(ctx, W, H, t, data);
  drawAct3SunAndBirds(ctx, W, H, t, assets, data);
  drawAct4PineStarsDawn(ctx, W, H, t, assets, data);
  drawAct5CoupleAndFootsteps(ctx, W, H, t, assets, data);
  drawAct6FlowerSpiralArch(ctx, W, H, t, assets, data);
  drawAct7WaterMoonAndSaxophone(ctx, W, H, t, assets, data);
  drawAct8WineGlassesHalfMoonsHelix(ctx, W, H, t, assets, data);
  drawAct9FieldsHairWavesFinalMoon(ctx, W, H, t, assets, data);
}
