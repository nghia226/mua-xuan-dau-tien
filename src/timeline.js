import { clamp, lerpRgb, lerp, smoothstep, hexToRgb } from './utils.js';

export const DURATION = 168.434;

export const SCENES = [
  { id: 1, start: 0.0, title: 'Mở đầu & Trăng ghép mảnh' },
  { id: 2, start: 5.2, title: 'Chu kỳ trăng thâu đêm' },
  { id: 3, start: 8.8, title: 'Cành đào nở & Hoa thắm rơi' },
  { id: 4, start: 13.8, title: 'Nền dát vàng & Mặt trời đỏ' },
  { id: 5, start: 17.2, title: 'Hoàng hôn đỏ & Đàn chim gọi đàn' },
  { id: 6, start: 23.0, title: 'Đồi thông xanh & Sương đêm' },
  { id: 7, start: 34.2, title: 'Sao băng & Dòng thác trắng' },
  { id: 8, start: 39.5, title: 'Bình minh & Đàn chim bay' },
  { id: 9, start: 46.0, title: 'Đôi tình nhân & Dấu chân quen' },
  { id: 10, start: 60.8, title: 'Đóa hoa xuân & Xoắn ốc Fibonacci' },
  { id: 11, start: 74.2, title: 'Cổng hoa mùa xuân' },
  { id: 12, start: 79.8, title: 'Trăng tan trên bến nước' },
  { id: 13, start: 95.0, title: 'Giang tấu Saxophone (Hoa đăng)' },
  { id: 14, start: 114.5, title: 'Cành đào, Bậc thềm & Hai ly rượu' },
  { id: 15, start: 120.5, title: 'Hai nửa trăng sum vầy & Xoắn kép' },
  { id: 16, start: 137.0, title: 'Vườn cà, Lúa vàng, Sóng âm & Trăng cuối' },
];

// Helper to parse env keyframe cleanly
function envStop(t, cfg) {
  return {
    t,
    skyTop: hexToRgb(cfg.skyTop),
    skyBottom: hexToRgb(cfg.skyBottom),
    goldLeafAlpha: cfg.goldLeafAlpha ?? 0,
    starAlpha: cfg.starAlpha ?? 0,
    hillFar: hexToRgb(cfg.hillFar),
    hillMid: hexToRgb(cfg.hillMid),
    hillNear: hexToRgb(cfg.hillNear),
    hillLine: hexToRgb(cfg.hillLine),
    roadAlpha: cfg.roadAlpha ?? 1,
    waterAlpha: cfg.waterAlpha ?? 0,
    roadTop: hexToRgb(cfg.roadTop ?? '#d4aa6a'),
    roadBottom: hexToRgb(cfg.roadBottom ?? '#5d3e1e'),
    roadEdge: hexToRgb(cfg.roadEdge ?? '#f0ca78'),
    horizonGlowAlpha: cfg.horizonGlowAlpha ?? 0.9,
    horizonGlowColor: hexToRgb(cfg.horizonGlowColor ?? '#ffde8a'),
    pineAlpha: cfg.pineAlpha ?? 0,
    mistAlpha: cfg.mistAlpha ?? 0,
    woodGrainAlpha: cfg.woodGrainAlpha ?? 0.52,
    isLightSky: cfg.isLightSky ?? 0,
  };
}

const ENV_STOPS = [
  // 0.0 - 3.0: Warm dark lacquer intro
  envStop(0.0, {
    skyTop: '#240f09', skyBottom: '#3e1a10', goldLeafAlpha: 0, starAlpha: 0.45,
    hillFar: '#2b130c', hillMid: '#230e09', hillNear: '#1a0a06', hillLine: '#4a2818',
    roadAlpha: 0, waterAlpha: 0, horizonGlowAlpha: 0.05, woodGrainAlpha: 0.55,
  }),
  envStop(3.0, {
    skyTop: '#1f1009', skyBottom: '#331c12', goldLeafAlpha: 0, starAlpha: 0.65,
    hillFar: '#2c1e16', hillMid: '#21150e', hillNear: '#170f09', hillLine: '#503d2a',
    roadAlpha: 0.35, roadTop: '#c49d61', roadBottom: '#4e3920', roadEdge: '#d8b674',
    horizonGlowAlpha: 0.55, woodGrainAlpha: 0.5,
  }),
  // 5.2 - 8.5: Deep charcoal/teal night (moon phases)
  envStop(5.6, {
    skyTop: '#131618', skyBottom: '#222b2b', goldLeafAlpha: 0, starAlpha: 0.95,
    hillFar: '#202624', hillMid: '#181e1c', hillNear: '#121513', hillLine: '#495240',
    roadAlpha: 1, roadTop: '#b99c62', roadBottom: '#3f321e', roadEdge: '#e3c781',
    horizonGlowAlpha: 0.92, woodGrainAlpha: 0.45,
  }),
  envStop(8.3, {
    skyTop: '#182428', skyBottom: '#273a3b', goldLeafAlpha: 0, starAlpha: 0.92,
    hillFar: '#233130', hillMid: '#1a2524', hillNear: '#121918', hillLine: '#4f6250',
    roadAlpha: 1, roadTop: '#c8a767', roadBottom: '#47361e', roadEdge: '#e6c982',
    horizonGlowAlpha: 0.95, woodGrainAlpha: 0.45,
  }),
  // 9.2 - 13.4: Pale cream lacquer morning (peach branch)
  envStop(9.3, {
    skyTop: '#f0dfca', skyBottom: '#ead0b3', goldLeafAlpha: 0, starAlpha: 0,
    hillFar: '#b97a63', hillMid: '#8e4532', hillNear: '#692a1c', hillLine: '#a45742',
    roadAlpha: 1, roadTop: '#dfa964', roadBottom: '#7e4e2a', roadEdge: '#f3d188',
    horizonGlowAlpha: 0.95, horizonGlowColor: '#fff2cc', woodGrainAlpha: 0.65, isLightSky: 1,
  }),
  envStop(13.4, {
    skyTop: '#f2e0c8', skyBottom: '#e8c9a8', goldLeafAlpha: 0, starAlpha: 0,
    hillFar: '#bd7c60', hillMid: '#8c4430', hillNear: '#64281a', hillLine: '#9e533e',
    roadAlpha: 1, roadTop: '#e0aa64', roadBottom: '#7b4c28', roadEdge: '#f4d38c',
    horizonGlowAlpha: 0.95, woodGrainAlpha: 0.62, isLightSky: 1,
  }),
  // 14.0 - 17.0: Gold-leaf sky, golden sand dunes & red sun
  envStop(14.1, {
    skyTop: '#f0bf52', skyBottom: '#d8952a', goldLeafAlpha: 0.94, starAlpha: 0,
    hillFar: '#dca044', hillMid: '#c9892f', hillNear: '#a6681e', hillLine: '#f4cb76',
    roadAlpha: 1, roadTop: '#e0a25a', roadBottom: '#6f321b', roadEdge: '#f5ce7c',
    horizonGlowAlpha: 0.98, horizonGlowColor: '#fff2be', woodGrainAlpha: 0.25, isLightSky: 1,
  }),
  envStop(17.0, {
    skyTop: '#eeb848', skyBottom: '#d08826', goldLeafAlpha: 0.92, starAlpha: 0,
    hillFar: '#d29238', hillMid: '#be7d28', hillNear: '#9a5d19', hillLine: '#ecc068',
    roadAlpha: 1, roadTop: '#d99850', roadBottom: '#692d18', roadEdge: '#f3c874',
    horizonGlowAlpha: 0.98, woodGrainAlpha: 0.25, isLightSky: 1,
  }),
  // 17.8 - 22.6: Fiery crimson dusk (petals vortex -> birds)
  envStop(17.9, {
    skyTop: '#9c2d19', skyBottom: '#c94c24', goldLeafAlpha: 0.08, starAlpha: 0.35,
    hillFar: '#6b2316', hillMid: '#43150e', hillNear: '#260b07', hillLine: '#703122',
    roadAlpha: 1, roadTop: '#bd7c46', roadBottom: '#4a2614', roadEdge: '#e6b262',
    horizonGlowAlpha: 0.95, woodGrainAlpha: 0.48,
  }),
  envStop(21.0, {
    skyTop: '#2f140d', skyBottom: '#5e2416', goldLeafAlpha: 0, starAlpha: 0.78,
    hillFar: '#3d1e14', hillMid: '#28130d', hillNear: '#190b07', hillLine: '#5c3424',
    roadAlpha: 1, roadTop: '#b78d50', roadBottom: '#3e2c19', roadEdge: '#dfc07a',
    horizonGlowAlpha: 0.92, woodGrainAlpha: 0.45,
  }),
  // 23.2 - 34.0: Emerald pine forest night
  envStop(23.5, {
    skyTop: '#162820', skyBottom: '#2d4638', goldLeafAlpha: 0, starAlpha: 0.9,
    hillFar: '#263a2e', hillMid: '#1a2820', hillNear: '#101914', hillLine: '#4a644e',
    roadAlpha: 1, roadTop: '#c2a669', roadBottom: '#3f341f', roadEdge: '#e7cf88',
    horizonGlowAlpha: 0.92, pineAlpha: 0.0, mistAlpha: 0.25, woodGrainAlpha: 0.45,
  }),
  envStop(26.2, {
    skyTop: '#152a22', skyBottom: '#2f4c3d', goldLeafAlpha: 0, starAlpha: 0.88,
    hillFar: '#274032', hillMid: '#1b2d23', hillNear: '#101c15', hillLine: '#4f6d54',
    roadAlpha: 1, roadTop: '#c8ac6d', roadBottom: '#433822', roadEdge: '#e9d28c',
    horizonGlowAlpha: 0.92, pineAlpha: 1.0, mistAlpha: 0.65, woodGrainAlpha: 0.42,
  }),
  envStop(33.8, {
    skyTop: '#131d2d', skyBottom: '#25354c', goldLeafAlpha: 0, starAlpha: 0.95,
    hillFar: '#1f2b3c', hillMid: '#161f2d', hillNear: '#0e141f', hillLine: '#40506a',
    roadAlpha: 1, roadTop: '#bcc1b2', roadBottom: '#393e3e', roadEdge: '#dce0cb',
    horizonGlowAlpha: 0.88, pineAlpha: 0.85, mistAlpha: 0.72, woodGrainAlpha: 0.42,
  }),
  // 34.8 - 39.2: Deep indigo shooting-star cascade
  envStop(35.0, {
    skyTop: '#0d1428', skyBottom: '#223052', goldLeafAlpha: 0, starAlpha: 1.0,
    hillFar: '#1a233b', hillMid: '#13192b', hillNear: '#0b0f1b', hillLine: '#38466a',
    roadAlpha: 1, roadTop: '#9aa4b8', roadBottom: '#283044', roadEdge: '#d0d9ea',
    horizonGlowAlpha: 0.8, horizonGlowColor: '#e8f0ff', pineAlpha: 0.25, mistAlpha: 0.35, woodGrainAlpha: 0.38,
  }),
  envStop(39.0, {
    skyTop: '#17213e', skyBottom: '#3f4264', goldLeafAlpha: 0, starAlpha: 0.85,
    hillFar: '#2c2f48', hillMid: '#1d1e30', hillNear: '#121320', hillLine: '#504f6e',
    roadAlpha: 1, roadTop: '#d2b494', roadBottom: '#42322b', roadEdge: '#f0d8a8',
    horizonGlowAlpha: 0.9, pineAlpha: 0, mistAlpha: 0.2, woodGrainAlpha: 0.42,
  }),
  // 40.0 - 45.6: Warm peach dawn (flock of birds)
  envStop(40.2, {
    skyTop: '#e7b59e', skyBottom: '#f2d3ba', goldLeafAlpha: 0, starAlpha: 0.05,
    hillFar: '#b57b66', hillMid: '#8a4c3b', hillNear: '#5d2d22', hillLine: '#a46450',
    roadAlpha: 1, roadTop: '#e3b06b', roadBottom: '#784c2a', roadEdge: '#f6d692',
    horizonGlowAlpha: 0.98, horizonGlowColor: '#fff5d6', woodGrainAlpha: 0.62, isLightSky: 1,
  }),
  envStop(45.4, {
    skyTop: '#df9d84', skyBottom: '#eec2a4', goldLeafAlpha: 0, starAlpha: 0,
    hillFar: '#a8624d', hillMid: '#7c382a', hillNear: '#502018', hillLine: '#924f3c',
    roadAlpha: 1, roadTop: '#dc9d5a', roadBottom: '#6a3d22', roadEdge: '#f3cb80',
    horizonGlowAlpha: 0.95, woodGrainAlpha: 0.6, isLightSky: 1,
  }),
  // 46.4 - 60.4: Romantic crimson-burgundy lacquer (couple & footsteps)
  envStop(46.6, {
    skyTop: '#641e1c', skyBottom: '#9c362e', goldLeafAlpha: 0, starAlpha: 0.35,
    hillFar: '#4c1918', hillMid: '#31100f', hillNear: '#1d0908', hillLine: '#6b322b',
    roadAlpha: 1, roadTop: '#ce9c5e', roadBottom: '#52341c', roadEdge: '#f0c97a',
    horizonGlowAlpha: 0.95, woodGrainAlpha: 0.5,
  }),
  envStop(60.2, {
    skyTop: '#561b19', skyBottom: '#8c2e28', goldLeafAlpha: 0, starAlpha: 0.28,
    hillFar: '#461716', hillMid: '#2d0f0e', hillNear: '#1b0908', hillLine: '#642f28',
    roadAlpha: 1, roadTop: '#cb9a5c', roadBottom: '#4e311a', roadEdge: '#ecc678',
    horizonGlowAlpha: 0.92, woodGrainAlpha: 0.5,
  }),
  // 61.2 - 67.5: Soft rose-cream sky (blooming dahlia)
  envStop(61.4, {
    skyTop: '#f1dcd0', skyBottom: '#e9c8ba', goldLeafAlpha: 0, starAlpha: 0,
    hillFar: '#b57463', hillMid: '#8a4032', hillNear: '#62261c', hillLine: '#9e5344',
    roadAlpha: 1, roadTop: '#d7a262', roadBottom: '#784826', roadEdge: '#f2ce86',
    horizonGlowAlpha: 0.9, woodGrainAlpha: 0.65, isLightSky: 1,
  }),
  envStop(67.4, {
    skyTop: '#f1d8c6', skyBottom: '#e6bfa8', goldLeafAlpha: 0, starAlpha: 0,
    hillFar: '#b26e56', hillMid: '#853c2c', hillNear: '#5c2218', hillLine: '#964e3d',
    roadAlpha: 1, roadTop: '#d69e5c', roadBottom: '#744524', roadEdge: '#f2cc82',
    horizonGlowAlpha: 0.9, woodGrainAlpha: 0.62, isLightSky: 1,
  }),
  // 68.0 - 74.0: Gold-leaf sky & golden sand dunes (Fibonacci spiral)
  envStop(68.2, {
    skyTop: '#f2c154', skyBottom: '#d89228', goldLeafAlpha: 0.95, starAlpha: 0,
    hillFar: '#d89c40', hillMid: '#c2822c', hillNear: '#9d611c', hillLine: '#f2c872',
    roadAlpha: 1, roadTop: '#cf954d', roadBottom: '#5f371c', roadEdge: '#f0c874',
    horizonGlowAlpha: 0.92, woodGrainAlpha: 0.22, isLightSky: 1,
  }),
  envStop(73.8, {
    skyTop: '#edb847', skyBottom: '#cf8622', goldLeafAlpha: 0.94, starAlpha: 0,
    hillFar: '#ce8e36', hillMid: '#b87826', hillNear: '#925818', hillLine: '#e8bc66',
    roadAlpha: 1, roadTop: '#c98e46', roadBottom: '#593118', roadEdge: '#ecc26c',
    horizonGlowAlpha: 0.92, woodGrainAlpha: 0.22, isLightSky: 1,
  }),
  // 74.5 - 79.4: Warm vermilion lacquer (floral arch)
  envStop(74.8, {
    skyTop: '#9c2d17', skyBottom: '#cf5224', goldLeafAlpha: 0.05, starAlpha: 0.12,
    hillFar: '#702a17', hillMid: '#46180d', hillNear: '#290d06', hillLine: '#6e3422',
    roadAlpha: 1, roadTop: '#c69351', roadBottom: '#4b2f18', roadEdge: '#ebc272',
    horizonGlowAlpha: 0.98, woodGrainAlpha: 0.48,
  }),
  envStop(79.3, {
    skyTop: '#7d261a', skyBottom: '#aa4122', goldLeafAlpha: 0, starAlpha: 0.25,
    hillFar: '#592318', hillMid: '#37140d', hillNear: '#1f0b07', hillLine: '#5c2d21',
    roadAlpha: 1, roadTop: '#ba894a', roadBottom: '#422916', roadEdge: '#e2b86c',
    horizonGlowAlpha: 0.96, woodGrainAlpha: 0.48,
  }),
  // 80.2 - 94.0: Calm navy-indigo water night (dissolving moon -> petals)
  envStop(80.4, {
    skyTop: '#0c1926', skyBottom: '#213a4f', goldLeafAlpha: 0, starAlpha: 0.98,
    hillFar: '#162738', hillMid: '#12202e', hillNear: '#0e1924', hillLine: '#38546e',
    roadAlpha: 0.0, waterAlpha: 1.0, roadTop: '#1f364a', roadBottom: '#0d1a26', roadEdge: '#f0ca78',
    horizonGlowAlpha: 0.96, horizonGlowColor: '#ffe08e', woodGrainAlpha: 0.45,
  }),
  envStop(85.2, {
    skyTop: '#0d1a2a', skyBottom: '#273a4e', goldLeafAlpha: 0, starAlpha: 0.95,
    hillFar: '#1a2738', hillMid: '#131d2c', hillNear: '#0c131e', hillLine: '#3b4f68',
    roadAlpha: 0, waterAlpha: 1.0, roadTop: '#243548', roadBottom: '#0d1622', roadEdge: '#ecc674',
    horizonGlowAlpha: 0.96, woodGrainAlpha: 0.44,
  }),
  // 88.0 - 114.0: Saxophone interlude — dreamy plum dusk -> warm rose -> soft blue-violet
  envStop(92.0, {
    skyTop: '#281d2c', skyBottom: '#6f4844', goldLeafAlpha: 0, starAlpha: 0.72,
    hillFar: '#3d282e', hillMid: '#2a1a1f', hillNear: '#1a1014', hillLine: '#6b4d4c',
    roadAlpha: 0, waterAlpha: 1.0, roadTop: '#563938', roadBottom: '#1c1215', roadEdge: '#f0c878',
    horizonGlowAlpha: 0.98, woodGrainAlpha: 0.46,
  }),
  envStop(101.0, {
    skyTop: '#3e2230', skyBottom: '#8f4f46', goldLeafAlpha: 0, starAlpha: 0.52,
    hillFar: '#4c2c30', hillMid: '#311a1f', hillNear: '#1f1014', hillLine: '#7a5250',
    roadAlpha: 0, waterAlpha: 1.0, roadTop: '#6b3e3d', roadBottom: '#241418', roadEdge: '#f2cb7a',
    horizonGlowAlpha: 0.98, woodGrainAlpha: 0.46,
  }),
  envStop(109.0, {
    skyTop: '#222238', skyBottom: '#5a435a', goldLeafAlpha: 0, starAlpha: 0.75,
    hillFar: '#322940', hillMid: '#211b2c', hillNear: '#14101c', hillLine: '#5c4b68',
    roadAlpha: 0, waterAlpha: 1.0, roadTop: '#45354b', roadBottom: '#17121f', roadEdge: '#f0c87a',
    horizonGlowAlpha: 0.96, woodGrainAlpha: 0.45,
  }),
  // 114.6 - 119.8: Soft pink-cream morning (peach branch & wine goblets)
  envStop(114.7, {
    skyTop: '#f1dcd2', skyBottom: '#eccbc0', goldLeafAlpha: 0, starAlpha: 0,
    hillFar: '#b8766a', hillMid: '#8a403a', hillNear: '#622622', hillLine: '#9e544c',
    roadAlpha: 1, roadTop: '#d7a262', roadBottom: '#784826', roadEdge: '#f2ce86',
    horizonGlowAlpha: 0.94, woodGrainAlpha: 0.62, isLightSky: 1,
  }),
  envStop(119.7, {
    skyTop: '#eed6cb', skyBottom: '#e6bfb4', goldLeafAlpha: 0, starAlpha: 0,
    hillFar: '#b26c62', hillMid: '#823834', hillNear: '#5a221f', hillLine: '#944a44',
    roadAlpha: 1, roadTop: '#d49d5d', roadBottom: '#704222', roadEdge: '#f0cb82',
    horizonGlowAlpha: 0.94, woodGrainAlpha: 0.6, isLightSky: 1,
  }),
  // 120.4 - 127.0: Deep wine-plum night (two half-moons reuniting)
  envStop(120.6, {
    skyTop: '#240f12', skyBottom: '#4e201e', goldLeafAlpha: 0, starAlpha: 0.9,
    hillFar: '#321716', hillMid: '#210e0e', hillNear: '#150908', hillLine: '#5a332a',
    roadAlpha: 1, roadTop: '#c49658', roadBottom: '#482d18', roadEdge: '#ecc678',
    horizonGlowAlpha: 0.96, woodGrainAlpha: 0.45,
  }),
  envStop(126.8, {
    skyTop: '#22121f', skyBottom: '#46222c', goldLeafAlpha: 0, starAlpha: 0.92,
    hillFar: '#2e1925', hillMid: '#1f1019', hillNear: '#130910', hillLine: '#543542',
    roadAlpha: 1, roadTop: '#c49658', roadBottom: '#482d18', roadEdge: '#ecc678',
    horizonGlowAlpha: 0.96, woodGrainAlpha: 0.45,
  }),
  // 127.8 - 131.5: Violet twilight (glowing fireflies)
  envStop(128.2, {
    skyTop: '#25172e', skyBottom: '#552f40', goldLeafAlpha: 0, starAlpha: 0.88,
    hillFar: '#321f33', hillMid: '#201322', hillNear: '#130b15', hillLine: '#5a3b52',
    roadAlpha: 1, roadTop: '#c89b5d', roadBottom: '#4a2f1a', roadEdge: '#f0cc7e',
    horizonGlowAlpha: 0.98, woodGrainAlpha: 0.45,
  }),
  // 131.8 - 136.6: Warm crimson-ochre lacquer (double helix)
  envStop(132.2, {
    skyTop: '#882d18', skyBottom: '#be4f24', goldLeafAlpha: 0.06, starAlpha: 0.4,
    hillFar: '#5e2214', hillMid: '#3a140c', hillNear: '#220b07', hillLine: '#6b3220',
    roadAlpha: 1, roadTop: '#cb9957', roadBottom: '#4d3018', roadEdge: '#f0c97a',
    horizonGlowAlpha: 0.98, woodGrainAlpha: 0.48,
  }),
  envStop(136.5, {
    skyTop: '#8e321a', skyBottom: '#c45628', goldLeafAlpha: 0.06, starAlpha: 0.3,
    hillFar: '#622616', hillMid: '#3d160d', hillNear: '#240c07', hillLine: '#703524',
    roadAlpha: 1, roadTop: '#cb9957', roadBottom: '#4d3018', roadEdge: '#f0c97a',
    horizonGlowAlpha: 0.98, woodGrainAlpha: 0.48,
  }),
  // 137.4 - 142.0: Warm ivory sky + lush green hills (eggplant flowers)
  envStop(137.6, {
    skyTop: '#e7e1b8', skyBottom: '#ebe0a8', goldLeafAlpha: 0.08, starAlpha: 0,
    hillFar: '#6e845c', hillMid: '#486034', hillNear: '#2f4520', hillLine: '#627d46',
    roadAlpha: 1, roadTop: '#d2b666', roadBottom: '#655926', roadEdge: '#f0dc8c',
    horizonGlowAlpha: 0.96, woodGrainAlpha: 0.58, isLightSky: 1,
  }),
  envStop(141.9, {
    skyTop: '#e6e0b6', skyBottom: '#e9dda4', goldLeafAlpha: 0.1, starAlpha: 0,
    hillFar: '#6c8258', hillMid: '#465e32', hillNear: '#2c421e', hillLine: '#607a44',
    roadAlpha: 1, roadTop: '#d0b464', roadBottom: '#625624', roadEdge: '#eed888',
    horizonGlowAlpha: 0.96, woodGrainAlpha: 0.58, isLightSky: 1,
  }),
  // 142.4 - 145.9: Gold-leaf sky + golden rice field
  envStop(142.6, {
    skyTop: '#f2c154', skyBottom: '#d8952a', goldLeafAlpha: 0.95, starAlpha: 0,
    hillFar: '#b88230', hillMid: '#7c4c1c', hillNear: '#502e0f', hillLine: '#966224',
    roadAlpha: 1, roadTop: '#dfb462', roadBottom: '#6c491e', roadEdge: '#f5d68a',
    horizonGlowAlpha: 0.98, woodGrainAlpha: 0.22, isLightSky: 1,
  }),
  envStop(145.8, {
    skyTop: '#f0bd4f', skyBottom: '#d59026', goldLeafAlpha: 0.94, starAlpha: 0,
    hillFar: '#b47e2d', hillMid: '#78481a', hillNear: '#4d2c0e', hillLine: '#925e22',
    roadAlpha: 1, roadTop: '#ddb05e', roadBottom: '#68461c', roadEdge: '#f4d284',
    horizonGlowAlpha: 0.98, woodGrainAlpha: 0.22, isLightSky: 1,
  }),
  // 146.4 - 149.0: Soft silver-gray lacquer (wavy silver hair)
  envStop(146.6, {
    skyTop: '#dad7cf', skyBottom: '#c9c6be', goldLeafAlpha: 0, starAlpha: 0,
    hillFar: '#707072', hillMid: '#4c4b4e', hillNear: '#323134', hillLine: '#6e6d70',
    roadAlpha: 1, roadTop: '#cfbb80', roadBottom: '#5a4d2c', roadEdge: '#f0dca0',
    horizonGlowAlpha: 0.94, woodGrainAlpha: 0.62, isLightSky: 1,
  }),
  envStop(148.9, {
    skyTop: '#d4d1c9', skyBottom: '#c3c0b8', goldLeafAlpha: 0, starAlpha: 0,
    hillFar: '#6b6b6e', hillMid: '#48474a', hillNear: '#2e2d30', hillLine: '#69686b',
    roadAlpha: 1, roadTop: '#ccb87c', roadBottom: '#564a2a', roadEdge: '#edd89a',
    horizonGlowAlpha: 0.94, woodGrainAlpha: 0.62, isLightSky: 1,
  }),
  // 149.5 - 151.6: Deep crimson hearth (glowing flames)
  envStop(149.7, {
    skyTop: '#3e0e0b', skyBottom: '#6e1c14', goldLeafAlpha: 0, starAlpha: 0.6,
    hillFar: '#461610', hillMid: '#2a0c09', hillNear: '#190705', hillLine: '#5e281d',
    roadAlpha: 1, roadTop: '#c49254', roadBottom: '#472c16', roadEdge: '#ecc274',
    horizonGlowAlpha: 0.96, woodGrainAlpha: 0.45,
  }),
  // 152.2 - 157.5: Warm burnt-sienna dusk (beaded sine waves)
  envStop(152.4, {
    skyTop: '#8f341b', skyBottom: '#c45828', goldLeafAlpha: 0.04, starAlpha: 0.45,
    hillFar: '#642818', hillMid: '#3e170e', hillNear: '#240d07', hillLine: '#723826',
    roadAlpha: 1, roadTop: '#cd9b58', roadBottom: '#4e3119', roadEdge: '#f2ca7c',
    horizonGlowAlpha: 0.98, woodGrainAlpha: 0.48,
  }),
  envStop(157.4, {
    skyTop: '#7b2c1a', skyBottom: '#a84724', goldLeafAlpha: 0, starAlpha: 0.6,
    hillFar: '#542216', hillMid: '#34140d', hillNear: '#1e0b07', hillLine: '#663224',
    roadAlpha: 1, roadTop: '#c89654', roadBottom: '#4b2f18', roadEdge: '#eeC678',
    horizonGlowAlpha: 0.96, woodGrainAlpha: 0.48,
  }),
  // 158.4 - 168.434: Final warm mahogany lacquer night (complete mosaic moon)
  envStop(159.0, {
    skyTop: '#331510', skyBottom: '#5e281c', goldLeafAlpha: 0, starAlpha: 0.85,
    hillFar: '#3d1c15', hillMid: '#26110c', hillNear: '#170a07', hillLine: '#5c3326',
    roadAlpha: 1, roadTop: '#c69858', roadBottom: '#4a2f19', roadEdge: '#efd084',
    horizonGlowAlpha: 0.96, woodGrainAlpha: 0.48,
  }),
  envStop(168.434, {
    skyTop: '#2a120d', skyBottom: '#4f2218', goldLeafAlpha: 0, starAlpha: 0.88,
    hillFar: '#361812', hillMid: '#220f0b', hillNear: '#140806', hillLine: '#542e22',
    roadAlpha: 1, roadTop: '#c29454', roadBottom: '#462c17', roadEdge: '#ecc87c',
    horizonGlowAlpha: 0.92, woodGrainAlpha: 0.48,
  }),
];

export function getEnvironmentState(t) {
  const time = clamp(t, 0, DURATION);
  if (time <= ENV_STOPS[0].t) return { ...ENV_STOPS[0] };
  const last = ENV_STOPS[ENV_STOPS.length - 1];
  if (time >= last.t) return { ...last };

  let a = ENV_STOPS[0];
  let b = last;
  for (let i = 0; i < ENV_STOPS.length - 1; i++) {
    if (time >= ENV_STOPS[i].t && time <= ENV_STOPS[i + 1].t) {
      a = ENV_STOPS[i];
      b = ENV_STOPS[i + 1];
      break;
    }
  }

  const k = smoothstep(a.t, b.t, time);
  return {
    t: time,
    skyTop: lerpRgb(a.skyTop, b.skyTop, k),
    skyBottom: lerpRgb(a.skyBottom, b.skyBottom, k),
    goldLeafAlpha: lerp(a.goldLeafAlpha, b.goldLeafAlpha, k),
    starAlpha: lerp(a.starAlpha, b.starAlpha, k),
    hillFar: lerpRgb(a.hillFar, b.hillFar, k),
    hillMid: lerpRgb(a.hillMid, b.hillMid, k),
    hillNear: lerpRgb(a.hillNear, b.hillNear, k),
    hillLine: lerpRgb(a.hillLine, b.hillLine, k),
    roadAlpha: lerp(a.roadAlpha, b.roadAlpha, k),
    waterAlpha: lerp(a.waterAlpha, b.waterAlpha, k),
    roadTop: lerpRgb(a.roadTop, b.roadTop, k),
    roadBottom: lerpRgb(a.roadBottom, b.roadBottom, k),
    roadEdge: lerpRgb(a.roadEdge, b.roadEdge, k),
    horizonGlowAlpha: lerp(a.horizonGlowAlpha, b.horizonGlowAlpha, k),
    horizonGlowColor: lerpRgb(a.horizonGlowColor, b.horizonGlowColor, k),
    pineAlpha: lerp(a.pineAlpha, b.pineAlpha, k),
    mistAlpha: lerp(a.mistAlpha, b.mistAlpha, k),
    woodGrainAlpha: lerp(a.woodGrainAlpha, b.woodGrainAlpha, k),
    isLightSky: lerp(a.isLightSky, b.isLightSky, k),
  };
}

// Helper to build lyric cue with auto-distributed word reveal times if not overridden
function cue(start, end, mode, lines, accents = {}, size = 68, yCenter = 0.195) {
  const allWords = [];
  for (let li = 0; li < lines.length; li++) {
    const words = lines[li].split(/\s+/).filter(Boolean);
    for (let wi = 0; wi < words.length; wi++) {
      allWords.push({ li, text: words[wi] });
    }
  }
  const span = Math.min(Math.max(0.9, (end - start) * 0.72), Math.max(0.9, allWords.length * 0.28));
  const step = allWords.length > 0 ? span / allWords.length : 0.25;
  const lineObjs = lines.map(() => []);
  allWords.forEach((w, idx) => {
    const clean = w.text.toLowerCase().replace(/[.,!?]/g, '');
    const accent = accents[clean] || accents[w.text.toLowerCase()] || null;
    lineObjs[w.li].push({
      text: w.text,
      revealAt: start + idx * step,
      accent,
    });
  });

  return { start, end, mode, lines: lineObjs, size, yCenter };
}

export const LYRICS = [
  cue(1.0, 3.4, 'light', ['Bao nhiêu', 'thương nhớ', 'gom nhặt đầy'], { 'đầy': '#f2b84b' }, 72, 0.21),
  cue(3.4, 6.2, 'light', ['anh trở về', 'thăm em'], { 'em': '#e8a848' }, 74, 0.21),
  cue(6.5, 8.8, 'light', ['Bao lần ngồi', 'thâu đêm'], { 'thâu': '#e8d8b8', 'đêm': '#e8d8b8' }, 72, 0.21),
  cue(9.0, 11.8, 'dark', ['nghe', 'mùa xuân', 'vừa đến'], { 'xuân': '#b8251e' }, 72, 0.20),
  cue(12.0, 13.8, 'dark', ['Em ơi', 'hoa thắm rơi'], { 'thắm': '#c92a2a', 'rơi': '#b84a3c' }, 72, 0.20),
  cue(14.0, 17.2, 'dark', ['trời nắng xế', 'vương vương'], { 'nắng': '#8c4a18', 'vương': '#9e241b' }, 70, 0.20),
  cue(17.5, 19.6, 'light', ['Lòng nhớ', 'đến em'], { 'em': '#ffd57a' }, 74, 0.20),
  cue(19.8, 22.8, 'light', ['khi chiều tàn', 'chim gọi đàn'], { 'đàn': '#c9883a' }, 70, 0.20),
  cue(23.0, 25.2, 'light', ['Em ơi đôi lúc'], {}, 70, 0.19),
  cue(25.4, 28.8, 'light', ['trên sườn', 'đồi thông xanh'], { 'thông': '#8bc896', 'xanh': '#8bc896' }, 70, 0.20),
  cue(29.0, 32.0, 'light', ['Sương phủ đầy', 'vai anh'], { 'sương': '#dce8ee' }, 70, 0.20),
  cue(32.2, 34.6, 'light', ['trăng mờ ánh', 'trên cao'], { 'trăng': '#b8c4d0', 'mờ': '#b8c4d0' }, 68, 0.20),
  cue(34.8, 39.2, 'light', ['Ngàn sao rơi', 'như dòng thác trắng', 'bao la'], { 'thác': '#e8f4ff', 'trắng': '#e8f4ff' }, 64, 0.20),
  cue(39.6, 45.6, 'dark', ['Chờ sáng', 'cho đường dài', 'cũng không xa'], { 'sáng': '#c94a28' }, 68, 0.20),
  cue(46.2, 50.8, 'light', ['Người yêu ơi', 'biết chăng anh về'], { 'yêu': '#ffd57a', 'ơi': '#ffd57a' }, 68, 0.20),
  cue(51.2, 56.8, 'light', ['Người yêu ơi', 'nhớ chăng lời thề'], { 'lời': '#ffd57a', 'thề': '#ffd57a' }, 68, 0.20),
  cue(57.2, 60.8, 'light', ['Lối xưa', 'in dấu chân quen'], { 'dấu': '#f2c464', 'chân': '#f2c464' }, 68, 0.20),
  cue(61.2, 67.6, 'dark', ['Đôi môi xinh', 'người em nhỏ bé', 'mộng mơ'], { 'xinh': '#c42838', 'mơ': '#c42838' }, 66, 0.20),
  cue(68.0, 74.2, 'dark', ['Mùa xuân ơi', 'biết tôi', 'yêu đời'], { 'xuân': '#a81e18', 'đời': '#8a3a18' }, 72, 0.20),
  cue(74.6, 79.6, 'light', ['Mùa xuân ơi', 'nói sao', 'nên lời'], { 'xuân': '#ffd57a', 'lời': '#f4b860' }, 72, 0.20),
  cue(80.0, 82.8, 'light', ['Em ơi em dù', 'nhớ vơi đầy'], { 'đầy': '#f2b84b' }, 70, 0.21),
  cue(83.0, 85.2, 'light', ['Bao lâu nay', 'đợi chờ'], {}, 70, 0.21),
  cue(85.6, 92.0, 'light', ['Anh đâu ngờ', 'bến bờ hạnh phúc', 'là đây'], { 'hạnh': '#f2b84b', 'phúc': '#f2b84b', 'đây': '#f2b84b' }, 68, 0.21),
  // 92.0 - 114.2: Saxophone instrumental
  cue(114.2, 116.5, 'dark', ['Em ơi ta cùng'], {}, 72, 0.20),
  cue(116.8, 119.8, 'dark', ['nhấp rượu hồng'], { 'rượu': '#c43848', 'hồng': '#c43848' }, 72, 0.20),
  cue(120.0, 122.0, 'light', ['Hết rồi', 'mùa chia ly'], {}, 70, 0.20),
  cue(122.2, 124.8, 'light', ['cho tình mình', 'sum vầy'], { 'sum': '#f2b84b', 'vầy': '#f2b84b' }, 70, 0.20),
  cue(125.0, 127.8, 'light', ['Xin yêu thương', 'mãi bên nhau'], {}, 68, 0.20),
  cue(128.0, 130.8, 'light', ['để xoá hết', 'bao cô đơn'], { 'xoá': '#f2c464', 'hết': '#f2c464' }, 68, 0.20),
  cue(131.0, 133.8, 'light', ['Rồi quyến luyến', 'suốt đời'], { 'quyến': '#f2b84b', 'luyến': '#f2b84b' }, 68, 0.20),
  cue(134.0, 136.8, 'light', ['cho người em', 'yêu thương'], { 'yêu': '#ffd57a', 'thương': '#ffd57a' }, 68, 0.20),
  cue(137.2, 139.6, 'dark', ['Xuân nay ta', 'trở về'], {}, 70, 0.20),
  cue(139.8, 142.0, 'dark', ['vui vườn cà', 'hoa tím'], { 'hoa': '#7848a8', 'tím': '#7848a8' }, 70, 0.20),
  cue(142.2, 144.8, 'dark', ['Vui ruộng đồng', 'lúa vàng'], { 'lúa': '#8c4a14', 'vàng': '#8c4a14' }, 70, 0.20),
  cue(145.0, 147.8, 'dark', ['tóc bạc phơ'], { 'bạc': '#5a5a68', 'phơ': '#5a5a68' }, 72, 0.20),
  cue(148.0, 150.8, 'light', ['Xin yêu thương', 'đến mọi nhà'], { 'nhà': '#ffd57a' }, 68, 0.20),
  cue(151.0, 153.8, 'light', ['để tiếng hát', 'hôm nay'], { 'hát': '#f2b84b' }, 68, 0.20),
  cue(154.0, 156.8, 'light', ['Người chiến sĩ', 'mơ ngày về'], {}, 68, 0.20),
  cue(157.0, 164.0, 'light', ['bên đàn trẻ', 'bé thơ ngây'], { 'trẻ': '#f2b84b', 'thơ': '#f2b84b' }, 68, 0.20),
];
