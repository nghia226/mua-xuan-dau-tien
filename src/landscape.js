import { cubicBezier, lerp, rgbStr, clamp, safeRadius } from './utils.js';

export const HY_RATIO = 0.662;

/**
 * Evaluate center X and half-width of the iconic winding S-curve road
 * for normalized progress u in [0, 1] from horizon (0) to bottom edge (1).
 */
export function getRoadCrossSection(W, H, u) {
  const hy = H * HY_RATIO;
  const t = clamp(u, 0, 1);

  const leftEdge = cubicBezier(
    { x: W * 0.496, y: hy },
    { x: W * 0.47, y: hy + (H - hy) * 0.26 },
    { x: W * 0.30, y: hy + (H - hy) * 0.56 },
    { x: W * 0.055, y: H + 4 },
    t,
  );
  const rightEdge = cubicBezier(
    { x: W * 0.504, y: hy },
    { x: W * 0.585, y: hy + (H - hy) * 0.26 },
    { x: W * 0.725, y: hy + (H - hy) * 0.58 },
    { x: W * 0.655, y: H + 4 },
    t,
  );

  const y = (leftEdge.y + rightEdge.y) * 0.5;
  const cx = (leftEdge.x + rightEdge.x) * 0.5;
  const halfW = Math.max(1, (rightEdge.x - leftEdge.x) * 0.5);
  return { x: cx, y, lx: leftEdge.x, rx: rightEdge.x, halfW };
}

export function drawSky(ctx, W, H, t, env, assets) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  grad.addColorStop(0, rgbStr(env.skyTop));
  grad.addColorStop(1, rgbStr(env.skyBottom));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Authentic Vietnamese gold-leaf lacquer tiles
  if (env.goldLeafAlpha > 0.01 && assets && assets.goldLeaf) {
    ctx.save();
    ctx.globalAlpha = clamp(env.goldLeafAlpha, 0, 1);
    ctx.drawImage(assets.goldLeaf, 0, 0, W, H);
    ctx.restore();
  }

  // Horizontal brushed lacquer / wood-grain overlay
  if (env.woodGrainAlpha > 0.01 && assets && assets.woodGrain) {
    ctx.save();
    ctx.globalAlpha = clamp(env.woodGrainAlpha, 0, 1);
    ctx.drawImage(assets.woodGrain, 0, 0, W, H);
    ctx.restore();
  }

  // Twinkling starfield
  if (env.starAlpha > 0.01 && assets && assets.stars) {
    ctx.save();
    for (let i = 0; i < assets.stars.length; i++) {
      const s = assets.stars[i];
      const twinkle = 0.42 + 0.58 * Math.sin(t * s.speed + s.phase);
      const a = env.starAlpha * twinkle * (s.sparkle ? 0.95 : 0.72);
      if (a <= 0.01) continue;

      const x = s.x * W;
      const y = s.y * H;
      const r = safeRadius(s.r * (0.85 + 0.3 * twinkle));

      ctx.globalAlpha = clamp(a, 0, 1);
      ctx.fillStyle = s.warm ? '#fff1d2' : '#e6efff';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      if (s.sparkle && twinkle > 0.72) {
        const len = r * 4.2;
        ctx.strokeStyle = s.warm ? 'rgba(255,238,195,0.65)' : 'rgba(225,240,255,0.6)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x - len, y);
        ctx.lineTo(x + len, y);
        ctx.moveTo(x, y - len);
        ctx.lineTo(x, y + len);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawPineTree(ctx, baseX, baseY, height, color, alpha) {
  if (alpha <= 0.01 || height <= 10) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.fillStyle = color;

  // Trunk
  const trunkW = Math.max(3, height * 0.036);
  ctx.fillRect(baseX - trunkW * 0.5, baseY - height * 0.16, trunkW, height * 0.18);

  // Layered conifer tiers
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1);
    const tierY = baseY - height * (0.14 + f * 0.78);
    const tierH = height * (0.28 - f * 0.06);
    const halfW = height * (0.27 - f * 0.18);

    ctx.beginPath();
    ctx.moveTo(baseX, tierY - tierH);
    ctx.quadraticCurveTo(baseX + halfW * 0.45, tierY - tierH * 0.25, baseX + halfW, tierY + tierH * 0.1);
    ctx.quadraticCurveTo(baseX + halfW * 0.35, tierY - tierH * 0.06, baseX, tierY);
    ctx.quadraticCurveTo(baseX - halfW * 0.35, tierY - tierH * 0.06, baseX - halfW, tierY + tierH * 0.1);
    ctx.quadraticCurveTo(baseX - halfW * 0.45, tierY - tierH * 0.25, baseX, tierY - tierH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawHorizonAndHills(ctx, W, H, t, env) {
  const hy = H * HY_RATIO;

  // 1. Far distant mountain ridge
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, hy + 20);
  ctx.bezierCurveTo(W * 0.16, hy - 34, W * 0.32, hy - 14, W * 0.45, hy - 48);
  ctx.bezierCurveTo(W * 0.56, hy - 86, W * 0.67, hy - 22, W * 0.84, hy - 30);
  ctx.bezierCurveTo(W * 0.93, hy - 35, W * 0.98, hy - 18, W, hy - 14);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fillStyle = rgbStr(env.hillFar);
  ctx.fill();

  // Delicate golden rim along far mountain ridge
  ctx.strokeStyle = rgbStr(env.hillLine, 0.55);
  ctx.lineWidth = 2;
  ctx.stroke();

  // 2. Mid mountain silhouette
  ctx.beginPath();
  ctx.moveTo(0, hy + 24);
  ctx.bezierCurveTo(W * 0.14, hy - 12, W * 0.29, hy - 28, W * 0.44, hy - 10);
  ctx.bezierCurveTo(W * 0.53, hy - 36, W * 0.68, hy - 42, W * 0.86, hy - 12);
  ctx.bezierCurveTo(W * 0.94, hy - 4, W * 0.98, hy - 12, W, hy - 8);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fillStyle = rgbStr(env.hillMid);
  ctx.fill();
  ctx.strokeStyle = rgbStr(env.hillLine, 0.42);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // 3. Horizon vanishing beacon glow
  if (env.horizonGlowAlpha > 0.01) {
    const pulse = 1 + 0.08 * Math.sin(t * 2.1);
    const outerR = safeRadius(135 * pulse);
    const gx = W * 0.5;
    const gy = hy;

    ctx.save();
    const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, outerR);
    g.addColorStop(0, `rgba(255,252,235,${clamp(env.horizonGlowAlpha, 0, 1).toFixed(4)})`);
    g.addColorStop(0.18, rgbStr(env.horizonGlowColor, env.horizonGlowAlpha * 0.72));
    g.addColorStop(0.55, rgbStr(env.horizonGlowColor, env.horizonGlowAlpha * 0.18));
    g.addColorStop(1, rgbStr(env.horizonGlowColor, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, outerR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Foreground rolling hill mass
  const hillGrad = ctx.createLinearGradient(0, hy, 0, H);
  hillGrad.addColorStop(0, rgbStr(env.hillMid));
  hillGrad.addColorStop(0.42, rgbStr(env.hillNear));
  hillGrad.addColorStop(1, rgbStr(env.hillNear));

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, hy + 18);
  ctx.bezierCurveTo(W * 0.22, hy - 6, W * 0.36, hy + 22, W * 0.5, hy + 2);
  ctx.bezierCurveTo(W * 0.65, hy - 14, W * 0.82, hy + 14, W, hy - 4);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fillStyle = hillGrad;
  ctx.fill();

  // Horizontal wavy lacquer contour lines across the hills
  if (env.roadAlpha > 0.05) {
    ctx.strokeStyle = rgbStr(env.hillLine, 0.38 * env.roadAlpha);
    ctx.lineWidth = 1.6;
    const rows = 9;
    for (let i = 0; i < rows; i++) {
      const f = (i + 0.6) / rows;
      const yBase = lerp(hy + 26, H - 40, Math.pow(f, 1.08));
      const amp = 8 + f * 18;
      ctx.beginPath();
      for (let x = -10; x <= W + 10; x += 48) {
        const wave = Math.sin((x / W) * Math.PI * 2.4 + i * 1.15) * amp;
        if (x === -10) ctx.moveTo(x, yBase + wave);
        else ctx.lineTo(x, yBase + wave);
      }
      ctx.stroke();
    }
  }
  ctx.restore();

  // 5. Flanking pine forest silhouettes (Act 4)
  if (env.pineAlpha > 0.01) {
    const a = env.pineAlpha;
    const farColor = rgbStr(env.hillMid, 0.72);
    const nearColor = rgbStr(env.hillNear, 0.94);

    // Distant pines
    drawPineTree(ctx, W * 0.16, hy + 68, 220, farColor, a * 0.65);
    drawPineTree(ctx, W * 0.28, hy + 52, 165, farColor, a * 0.55);
    drawPineTree(ctx, W * 0.71, hy + 55, 175, farColor, a * 0.55);
    drawPineTree(ctx, W * 0.85, hy + 72, 240, farColor, a * 0.65);

    // Foreground hero pines framing the winding road
    drawPineTree(ctx, W * 0.08, hy + 290, 440, nearColor, a * 0.95);
    drawPineTree(ctx, W * 0.20, hy + 215, 290, nearColor, a * 0.85);
    drawPineTree(ctx, W * 0.92, hy + 305, 455, nearColor, a * 0.95);
    drawPineTree(ctx, W * 0.81, hy + 205, 265, nearColor, a * 0.82);
  }

  // 6. Low drifting mist bands
  if (env.mistAlpha > 0.01) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const drift = Math.sin(t * (0.28 + i * 0.08) + i * 2.1) * 65;
      const my = hy + 35 + i * 70;
      const mh = 56 + i * 24;
      const g = ctx.createRadialGradient(
        W * (0.3 + i * 0.2) + drift,
        my,
        20,
        W * (0.3 + i * 0.2) + drift,
        my,
        W * 0.68,
      );
      g.addColorStop(0, `rgba(218,232,226,${(env.mistAlpha * 0.2).toFixed(4)})`);
      g.addColorStop(1, 'rgba(218,232,226,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, my - mh, W, mh * 2);
    }
    ctx.restore();
  }
}

export function drawRoadOrWater(ctx, W, H, t, env) {
  const hy = H * HY_RATIO;

  // Reflective calm water layer (Act 7 & Saxophone interlude)
  if (env.waterAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = clamp(env.waterAlpha, 0, 1);

    const wGrad = ctx.createLinearGradient(0, hy, 0, H);
    wGrad.addColorStop(0, rgbStr(env.roadTop));
    wGrad.addColorStop(0.55, rgbStr(env.hillMid));
    wGrad.addColorStop(1, rgbStr(env.roadBottom));
    ctx.fillStyle = wGrad;
    ctx.fillRect(0, hy, W, H - hy);

    // Subtle waterline sheen
    ctx.strokeStyle = rgbStr(env.roadEdge, 0.35);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, hy + 1);
    ctx.lineTo(W, hy + 1);
    ctx.stroke();

    // Shimmering golden horizon light reflection streaks across water
    const streaks = 26;
    for (let i = 0; i < streaks; i++) {
      const f = i / (streaks - 1);
      const y = hy + 12 + Math.pow(f, 1.48) * (H - hy - 28);
      const baseW = 24 + f * 240;
      const shimmer = 0.5 + 0.5 * Math.sin(t * (2.0 + (i % 5) * 0.45) + i * 1.9);
      const w = baseW * (0.65 + 0.45 * shimmer);
      const xShift = Math.sin(t * 1.15 + i * 2.4) * (10 + f * 35);
      const cx = W * 0.5 + xShift;
      const a = (1 - f * 0.65) * (0.14 + 0.24 * shimmer);

      ctx.fillStyle = rgbStr(env.horizonGlowColor, a);
      ctx.fillRect(cx - w * 0.5, y, w, 1.6 + f * 3.2);
    }

    // Subtle horizontal water ripples
    ctx.strokeStyle = 'rgba(255,235,205,0.06)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 12; i++) {
      const f = (i + 0.5) / 12;
      const y = hy + 28 + Math.pow(f, 1.28) * (H - hy - 40);
      const drift = Math.sin(t * 0.9 + i * 1.4) * 30;
      ctx.beginPath();
      ctx.moveTo(W * 0.08 + drift, y);
      ctx.lineTo(W * 0.92 + drift, y);
      ctx.stroke();
    }

    // Faint mirrored S-curve reflection channel guiding the eye
    ctx.strokeStyle = rgbStr(env.roadEdge, 0.14);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W * 0.496, hy);
    ctx.bezierCurveTo(W * 0.47, hy + (H - hy) * 0.26, W * 0.30, hy + (H - hy) * 0.56, W * 0.055, H);
    ctx.moveTo(W * 0.504, hy);
    ctx.bezierCurveTo(W * 0.585, hy + (H - hy) * 0.26, W * 0.725, hy + (H - hy) * 0.58, W * 0.655, H);
    ctx.stroke();

    ctx.restore();
  }

  // Iconic winding S-curve road
  if (env.roadAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = clamp(env.roadAlpha, 0, 1);

    const rGrad = ctx.createLinearGradient(0, hy, 0, H);
    rGrad.addColorStop(0, rgbStr(env.roadTop));
    rGrad.addColorStop(0.55, rgbStr(env.roadBottom, 0.95));
    rGrad.addColorStop(1, rgbStr(env.roadBottom));

    ctx.beginPath();
    ctx.moveTo(W * 0.496, hy);
    ctx.bezierCurveTo(W * 0.47, hy + (H - hy) * 0.26, W * 0.30, hy + (H - hy) * 0.56, W * 0.055, H + 4);
    ctx.lineTo(W * 0.655, H + 4);
    ctx.bezierCurveTo(W * 0.725, hy + (H - hy) * 0.58, W * 0.585, hy + (H - hy) * 0.26, W * 0.504, hy);
    ctx.closePath();
    ctx.fillStyle = rGrad;
    ctx.fill();

    // Luminous golden borders
    ctx.strokeStyle = rgbStr(env.roadEdge, 0.9);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(W * 0.496, hy);
    ctx.bezierCurveTo(W * 0.47, hy + (H - hy) * 0.26, W * 0.30, hy + (H - hy) * 0.56, W * 0.055, H + 4);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(W * 0.504, hy);
    ctx.bezierCurveTo(W * 0.585, hy + (H - hy) * 0.26, W * 0.725, hy + (H - hy) * 0.58, W * 0.655, H + 4);
    ctx.stroke();

    ctx.restore();
  }
}

export function drawHorizonCoreDot(ctx, W, H, t, env) {
  if (env.horizonGlowAlpha <= 0.05) return;
  const hy = H * HY_RATIO;
  const r = safeRadius(10 + 2 * Math.sin(t * 2.8));
  ctx.save();
  ctx.globalAlpha = clamp(env.horizonGlowAlpha, 0, 1);
  ctx.fillStyle = '#fff9e6';
  ctx.beginPath();
  ctx.arc(W * 0.5, hy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
