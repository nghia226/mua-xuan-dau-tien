import { LYRICS } from './timeline.js';
import { clamp, easeOutCubic, smoothstep } from './utils.js';

const FONT_FAMILY = '"Playfair Display", Georgia, "Times New Roman", serif';

export function drawLyrics(ctx, W, H, t) {
  for (let i = 0; i < LYRICS.length; i++) {
    const cue = LYRICS[i];
    if (t < cue.start - 0.1 || t > cue.end + 0.35) continue;

    const fadeOut = 1 - smoothstep(cue.end - 0.15, cue.end + 0.32, t);
    if (fadeOut <= 0.01) continue;

    const fontSize = cue.size || 68;
    const lineHeight = fontSize * 1.24;
    const lines = cue.lines;
    const blockH = lines.length * lineHeight;
    const startY = H * cue.yCenter - blockH * 0.5 + lineHeight * 0.5;
    const isLight = cue.mode === 'light';

    ctx.save();
    ctx.font = `700 ${fontSize}px ${FONT_FAMILY}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    const spaceW = ctx.measureText(' ').width * 1.05;

    for (let li = 0; li < lines.length; li++) {
      const words = lines[li];
      const widths = words.map((w) => ctx.measureText(w.text).width);
      const totalW =
        widths.reduce((sum, w) => sum + w, 0) + Math.max(0, words.length - 1) * spaceW;

      let cursorX = (W - totalW) * 0.5;
      const lineY = startY + li * lineHeight;

      for (let wi = 0; wi < words.length; wi++) {
        const word = words[wi];
        const w = widths[wi];
        const p = clamp((t - word.revealAt) / 0.44, 0, 1);
        const eased = easeOutCubic(p);

        if (eased > 0.01) {
          const alpha = eased * fadeOut;
          const slideY = (1 - eased) * 14;
          const fill = word.accent || (isLight ? '#faf2e4' : '#28110a');

          ctx.globalAlpha = clamp(alpha, 0, 1);

          // Crisp soft shadow glow for contrast (decays as word settles)
          if (isLight) {
            ctx.shadowColor = `rgba(18,8,4,${(0.68 * alpha).toFixed(3)})`;
            ctx.shadowBlur = 12 + (1 - eased) * 14;
            ctx.shadowOffsetY = 3;
          } else {
            ctx.shadowColor = `rgba(255,245,225,${(0.45 * alpha).toFixed(3)})`;
            ctx.shadowBlur = 6 + (1 - eased) * 10;
            ctx.shadowOffsetY = 1;
          }

          ctx.fillStyle = fill;
          ctx.fillText(word.text, cursorX, lineY + slideY);
        }

        cursorX += w + spaceW;
      }
    }

    ctx.restore();
  }
}
