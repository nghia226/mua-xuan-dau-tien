import { createWoodGrainCanvas, createGoldLeafCanvas, createStarfield } from './textures.js';
import { generateMosaicShards, generateImageVoronoiShards } from './voronoi.js';
import { DURATION, SCENES, getEnvironmentState } from './timeline.js';
import { drawSky, drawHorizonAndHills, drawRoadOrWater, drawHorizonCoreDot } from './landscape.js';
import { renderScenes } from './scenes.js';
import { drawLyrics } from './lyrics.js';
import { clamp, formatTime } from './utils.js';

const W = 1080;
const H = 1920;

const appEl = document.getElementById('app');
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const video = document.getElementById('source-video');

const startOverlay = document.getElementById('start-overlay');
const btnStart = document.getElementById('btn-start');
const btnPlay = document.getElementById('btn-play');
const iconPlay = document.getElementById('icon-play');
const iconPause = document.getElementById('icon-pause');
const btnMute = document.getElementById('btn-mute');
const iconVol = document.getElementById('icon-vol');
const iconMuted = document.getElementById('icon-muted');
const volumeSlider = document.getElementById('volume');
const timecodeEl = document.getElementById('timecode');
const timelineEl = document.getElementById('timeline');
const timelineFill = document.getElementById('timeline-fill');
const timelineTicks = document.getElementById('timeline-ticks');
const timelineThumb = document.getElementById('timeline-thumb');
const timelineTooltip = document.getElementById('timeline-tooltip');
const sceneSelect = document.getElementById('scene-select');
const btnCompare = document.getElementById('btn-compare');
const btnRecord = document.getElementById('btn-record');
const recordLabel = document.getElementById('record-label');
const btnFullscreen = document.getElementById('btn-fullscreen');
const hudEl = document.getElementById('hud');

// Pre-render procedural textures & Voronoi shards once
const assets = {
  woodGrain: createWoodGrainCanvas(540, 960),
  goldLeaf: createGoldLeafCanvas(540, 960),
  stars: createStarfield(185),
  shards: generateMosaicShards(252),
  moonPhoto: null,
  personLeft: null,
  personLeftShards: null,
  personRight: null,
  personRightShards: null,
  goldCouple: null,
  flowerCenter: null,
  singingPhoto: null,
};

function loadFlowerCenterPhoto(url) {
  const img = new Image();
  img.onload = () => {
    const size = 512;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');

    const w = img.naturalWidth;
    const h = img.naturalHeight;
    // Tight square crop centered on the yellow banana costume guy (from tip to hands/diamond)
    const side = Math.round(Math.min(w, h) * 0.68);
    const sx = clamp(Math.round(w * 0.445 - side * 0.5), 0, Math.max(0, w - side));
    const sy = clamp(Math.round(h * 0.55 - side * 0.5), 0, Math.max(0, h - side));

    octx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

    // Subtle warm golden-pollen radial edge vignette to melt naturally into the flower heart
    const vig = octx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.36,
      size * 0.5,
      size * 0.5,
      size * 0.52,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(0.84, 'rgba(180,96,18,0.14)');
    vig.addColorStop(1, 'rgba(155,74,12,0.34)');
    octx.fillStyle = vig;
    octx.fillRect(0, 0, size, size);

    assets.flowerCenter = off;
    renderFrame(ctx, currentTime);
  };
  img.src = url;
}

function loadSimpleImage(url, key, maxDim = 640) {
  const img = new Image();
  img.onload = () => {
    const scale = Math.min(1, maxDim / Math.max(1, img.naturalWidth, img.naturalHeight));
    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.round(img.naturalWidth * scale));
    off.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0, off.width, off.height);

    assets[key] = off;
    renderFrame(ctx, currentTime);
  };
  img.src = url;
}

function loadCutoutPerson(url, key, shardKey, seed) {
  const img = new Image();
  img.onload = () => {
    const scale = Math.min(1, 640 / Math.max(1, img.naturalHeight));
    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.round(img.naturalWidth * scale));
    off.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0, off.width, off.height);

    assets[key] = off;
    assets[shardKey] = generateImageVoronoiShards(off, 135, seed);
    renderFrame(ctx, currentTime);
  };
  img.src = url;
}

function loadMoonPhoto(url) {
  const img = new Image();
  img.onload = () => {
    const size = 512;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');

    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const side = Math.min(w, h);
    // Favor left slightly so both the dog (bottom-left) and the person's face fit inside the circle
    const sx = Math.round((w - side) * 0.22);
    const sy = Math.round((h - side) * 0.5);

    octx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

    // Subtle warm lacquer edge vignette for natural blend with the moon halo
    const vig = octx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.32,
      size * 0.5,
      size * 0.5,
      size * 0.52,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(0.82, 'rgba(28,14,6,0.16)');
    vig.addColorStop(1, 'rgba(24,10,4,0.42)');
    octx.fillStyle = vig;
    octx.fillRect(0, 0, size, size);

    assets.moonPhoto = off;
    renderFrame(ctx, currentTime);
  };
  img.src = url;
}

let currentTime = 0;
let isPlaying = false;
let isScrubbing = false;
let lastPerf = performance.now();
let lastSceneIdx = -1;

// Recording / WebAudio state (created lazily, only once per <video>)
let audioCtx = null;
let mediaSourceNode = null;
let audioDestNode = null;
let mediaRecorder = null;
let recordedChunks = [];
let isRecording = false;

function getSceneAt(t) {
  let idx = 0;
  for (let i = 0; i < SCENES.length; i++) {
    if (t >= SCENES[i].start) idx = i;
    else break;
  }
  return idx;
}

function buildSceneUI() {
  timelineTicks.innerHTML = '';
  sceneSelect.innerHTML = '';

  SCENES.forEach((sc, i) => {
    const pct = (sc.start / DURATION) * 100;
    const tick = document.createElement('span');
    tick.className = 'timeline-tick';
    tick.style.left = `${pct}%`;
    timelineTicks.appendChild(tick);

    const opt = document.createElement('option');
    opt.value = String(sc.start);
    opt.textContent = `${String(i + 1).padStart(2, '0')}. ${formatTime(sc.start)} — ${sc.title}`;
    sceneSelect.appendChild(opt);
  });
}

function renderFrame(targetCtx, t) {
  const safeT = clamp(t, 0, DURATION);
  const env = getEnvironmentState(safeT);

  drawSky(targetCtx, W, H, safeT, env, assets);
  drawHorizonAndHills(targetCtx, W, H, safeT, env);
  drawRoadOrWater(targetCtx, W, H, safeT, env);
  renderScenes(targetCtx, W, H, safeT, env, assets);
  drawHorizonCoreDot(targetCtx, W, H, safeT, env);
  drawLyrics(targetCtx, W, H, safeT);
}

function updateHUD(t) {
  const pct = clamp((t / DURATION) * 100, 0, 100);
  timelineFill.style.width = `${pct}%`;
  timelineThumb.style.left = `${pct}%`;
  timelineEl.setAttribute('aria-valuenow', t.toFixed(2));
  timecodeEl.textContent = `${formatTime(t)} / ${formatTime(DURATION)}`;

  const sIdx = getSceneAt(t);
  if (sIdx !== lastSceneIdx) {
    lastSceneIdx = sIdx;
    sceneSelect.selectedIndex = sIdx;
  }
}

function syncPlayUI() {
  appEl.classList.toggle('playing', isPlaying);
  iconPlay.hidden = isPlaying;
  iconPause.hidden = !isPlaying;
}

function syncMuteUI() {
  const muted = video.muted || video.volume === 0;
  iconVol.hidden = muted;
  iconMuted.hidden = !muted;
}

async function startPlayback() {
  startOverlay.classList.add('hidden');
  isPlaying = true;
  lastPerf = performance.now();
  syncPlayUI();

  if (audioCtx && audioCtx.state === 'suspended') {
    try {
      await audioCtx.resume();
    } catch {
      // ignore resume error
    }
  }

  try {
    await video.play();
  } catch {
    // Fallback to performance.now() clock silently if video cannot play
  }
}

function pausePlayback() {
  isPlaying = false;
  syncPlayUI();
  video.pause();
}

function togglePlay() {
  if (isPlaying) pausePlayback();
  else startPlayback();
}

function seekTo(t) {
  const target = clamp(t, 0, DURATION);
  currentTime = target;
  if (video.readyState >= 1) {
    try {
      video.currentTime = target;
    } catch {
      // ignore seek failure if metadata unavailable
    }
  }
  updateHUD(currentTime);
  renderFrame(ctx, currentTime);
}

function ensureAudioGraph() {
  if (audioCtx) return true;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return false;
  audioCtx = new AudioCtx();
  mediaSourceNode = audioCtx.createMediaElementSource(video);
  audioDestNode = audioCtx.createMediaStreamDestination();
  mediaSourceNode.connect(audioCtx.destination);
  mediaSourceNode.connect(audioDestNode);
  return true;
}

function pickRecorderMimeType() {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const type of candidates) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

function stopRecording() {
  if (!isRecording) return;
  isRecording = false;
  btnRecord.classList.remove('recording');
  recordLabel.textContent = 'Xuất WebM';
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }
}

async function toggleRecording() {
  if (isRecording) {
    stopRecording();
    return;
  }
  if (!canvas.captureStream || !window.MediaRecorder) {
    alert('Trình duyệt này không hỗ trợ MediaRecorder để xuất WebM.');
    return;
  }

  recordedChunks = [];
  const canvasStream = canvas.captureStream(60);
  const tracks = [...canvasStream.getVideoTracks()];

  if (ensureAudioGraph() && audioDestNode) {
    if (audioCtx.state === 'suspended') {
      try {
        await audioCtx.resume();
      } catch {
        // ignore
      }
    }
    tracks.push(...audioDestNode.stream.getAudioTracks());
  }

  const combined = new MediaStream(tracks);
  const mimeType = pickRecorderMimeType();
  const options = mimeType ? { mimeType, videoBitsPerSecond: 6_000_000 } : { videoBitsPerSecond: 6_000_000 };

  try {
    mediaRecorder = new MediaRecorder(combined, options);
  } catch (err) {
    alert(`Không thể bắt đầu ghi hình: ${err.message}`);
    return;
  }

  mediaRecorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
  };
  mediaRecorder.onstop = () => {
    const blob = new Blob(recordedChunks, { type: mimeType || 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mua-xuan-dau-tien-canvas.webm';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  isRecording = true;
  btnRecord.classList.add('recording');
  recordLabel.textContent = 'Đang ghi (Dừng)';
  hudEl.classList.add('force-visible');

  seekTo(0);
  mediaRecorder.start(250);
  await startPlayback();
}

function toggleCompare() {
  const active = appEl.classList.toggle('compare');
  btnCompare.classList.toggle('active', active);
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    appEl.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

/* ---------- Events ---------- */

btnStart.addEventListener('click', startPlayback);
btnPlay.addEventListener('click', togglePlay);
canvas.addEventListener('click', () => {
  if (startOverlay.classList.contains('hidden')) togglePlay();
});

btnMute.addEventListener('click', () => {
  video.muted = !video.muted;
  syncMuteUI();
});

volumeSlider.addEventListener('input', () => {
  const v = Number(volumeSlider.value);
  video.volume = clamp(v, 0, 1);
  if (v > 0 && video.muted) video.muted = false;
  syncMuteUI();
});

sceneSelect.addEventListener('change', () => {
  seekTo(Number(sceneSelect.value));
});

btnCompare.addEventListener('click', toggleCompare);
btnRecord.addEventListener('click', toggleRecording);
btnFullscreen.addEventListener('click', toggleFullscreen);

video.addEventListener('ended', () => {
  if (isRecording) stopRecording();
  isPlaying = false;
  syncPlayUI();
  currentTime = DURATION;
  updateHUD(currentTime);
});

// Timeline scrubbing & tooltip
function pointerToTime(clientX) {
  const rect = timelineEl.getBoundingClientRect();
  const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
  return { ratio, t: ratio * DURATION };
}

function updateTooltip(clientX) {
  const { ratio, t } = pointerToTime(clientX);
  const sc = SCENES[getSceneAt(t)];
  timelineTooltip.style.left = `${ratio * 100}%`;
  timelineTooltip.textContent = `${formatTime(t)} — ${sc.title}`;
}

timelineEl.addEventListener('pointerdown', (e) => {
  isScrubbing = true;
  timelineEl.classList.add('scrubbing');
  timelineEl.setPointerCapture(e.pointerId);
  const { t } = pointerToTime(e.clientX);
  seekTo(t);
  updateTooltip(e.clientX);
});

timelineEl.addEventListener('pointermove', (e) => {
  updateTooltip(e.clientX);
  if (isScrubbing) {
    const { t } = pointerToTime(e.clientX);
    seekTo(t);
  }
});

timelineEl.addEventListener('pointerup', (e) => {
  if (!isScrubbing) return;
  isScrubbing = false;
  timelineEl.classList.remove('scrubbing');
  timelineEl.releasePointerCapture(e.pointerId);
});

timelineEl.addEventListener('pointercancel', () => {
  isScrubbing = false;
  timelineEl.classList.remove('scrubbing');
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.code === 'Space') {
    e.preventDefault();
    togglePlay();
  } else if (e.code === 'ArrowLeft') {
    e.preventDefault();
    seekTo(currentTime - 5);
  } else if (e.code === 'ArrowRight') {
    e.preventDefault();
    seekTo(currentTime + 5);
  } else if (e.key === 'c' || e.key === 'C') {
    toggleCompare();
  } else if (e.key === 'f' || e.key === 'F') {
    toggleFullscreen();
  } else if (e.key === 'm' || e.key === 'M') {
    video.muted = !video.muted;
    syncMuteUI();
  }
});

/* ---------- Main Animation Loop ---------- */

function tick(now) {
  const dt = Math.min(0.1, (now - lastPerf) / 1000);
  lastPerf = now;

  if (isPlaying && !isScrubbing) {
    if (!video.paused && !video.ended && Number.isFinite(video.currentTime)) {
      currentTime = video.currentTime;
    } else {
      currentTime = Math.min(DURATION, currentTime + dt);
      if (currentTime >= DURATION) {
        if (isRecording) stopRecording();
        isPlaying = false;
        syncPlayUI();
      }
    }
    updateHUD(currentTime);
  }

  renderFrame(ctx, currentTime);
  requestAnimationFrame(tick);
}

// Init
loadMoonPhoto('./assets/moon-photo.jpg');
loadCutoutPerson('./assets/person-left.png', 'personLeft', 'personLeftShards', 20260521);
loadCutoutPerson('./assets/person-right.png', 'personRight', 'personRightShards', 20260522);
loadSimpleImage('./assets/gold-couple-sitting.png', 'goldCouple', 640);
loadFlowerCenterPhoto('./assets/flower-center.jpg');
loadSimpleImage('./assets/singing-photo.jpg', 'singingPhoto', 960);
video.volume = Number(volumeSlider.value);
buildSceneUI();
syncMuteUI();
updateHUD(0);
renderFrame(ctx, 0);
requestAnimationFrame(tick);
