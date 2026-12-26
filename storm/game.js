// 수달 & 해달의 붉은 폭풍(Red Storm) — 1인칭 3D 슈팅
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { EffectComposer } from './vendor/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/postprocessing/RenderPass.js';
import { ShaderPass } from './vendor/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from './vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/postprocessing/OutputPass.js';
import { buildGuns } from './guns.js?v=40';
import { makePort } from './port.js?v=40';
import { makeWild } from './wild.js?v=40';
import { vipOpen, vipHome, vipBoot, vipUnlock } from './vip.js?v=40';

// 오른쪽 위 버전 표시. 지금 실행 중인 이 파일 주소의 v 숫자를 그대로 쓴다 (27 → v.2.7)
document.getElementById('ver').textContent = 'v.' + ((new URL(import.meta.url).searchParams.get('v') || 0) / 10).toFixed(1);

/* ───────── 밸런스: 숫자만 바꾸면 난이도가 달라집니다 ───────── */
const CFG = {
  walk: 7.5, sprint: 11, jump: 8.6, gravity: 22, eye: 1.45,
  half: 26,                       // 플랫폼 절반 크기(m)
  // 재장전은 없습니다. type이 fast면 속사형(누르고 있으면 연사), slow면 강타형(한 발이 강하고 간격이 김). rate는 발사 간격(초)
  // wave는 산탄총의 파도: r은 닿는 거리(m), half는 부채꼴 절반 각도(라디안), dmg는 쓸린 적이 받는 피해, speed는 나아가는 속도
  // 앞의 3개는 수달, 뒤의 3개는 해달 무기. adsY는 정밀 조준할 때 총의 높이, zoom은 작을수록 크게 확대
  weapons: [
    { id: 'rifle', name: '돌격 소총', type: 'fast', kind: 'bullet', rate: 0.095, dmg: 13, spread: 0.011, kick: 0.013, zoom: 48, adsY: -.118, range: 80, desc: '총알을 쉬지 않고 쏟아내는 만능 소총. 드론과 로봇 보병에게 효과적입니다.' },
    { id: 'shotgun', name: '파도 산탄총', type: 'slow', kind: 'pellets', pellets: 10, rate: 0.85, dmg: 15, spread: 0.05, kick: 0.055, zoom: 56, adsY: -.125, range: 18, wave: { r: 13, half: .92, dmg: 70, speed: 25 }, desc: '파도를 일으켜 앞쪽 가까운 적을 한꺼번에 쓸어버립니다.' },
    { id: 'sniper', name: '한라 저격총', type: 'slow', kind: 'pierce', rate: 1.3, dmg: 200, spread: 0.02, kick: 0.06, zoom: 15, adsY: -.2, scope: true, range: 100, desc: '줄지어 선 적을 꿰뚫는 한 발. 강철거신, 지네장로, 용암대왕의 숨통은 이 총으로만 끊을 수 있습니다.' },
    { id: 'harpoon', name: '전기 작살', type: 'fast', kind: 'zap', rate: 0.19, dmg: 20, chain: 2, stun: .12, spread: 0.006, kick: 0.018, zoom: 46, adsY: -.14, range: 60, desc: '전기를 빠르게 쏘아 옆의 적까지 감전시킵니다.' },
    { id: 'cannon', name: '조개 대포', type: 'slow', kind: 'shell', rate: 0.9, dmg: 95, spread: 0.002, kick: 0.05, splash: 5, speed: 75, zoom: 50, adsY: -.16, range: 70, desc: '넓게 터지는 포탄. 뭉쳐 있는 적에게 효과적입니다.' },
    { id: 'citrus', name: '감귤 유탄포', type: 'slow', kind: 'citrus', rate: 1.15, dmg: 85, spread: 0.004, kick: 0.05, splash: 4.5, speed: 36, zoom: 56, adsY: -.17, range: 45, desc: '포물선으로 날아가 터진 뒤 감귤 조각이 또 터집니다.' },
  ],
  // 무기고에서 무기마다 하나씩 고르는 개조
  mods: {
    dmg: { name: '강화탄', text: '피해 +20%', on: w => { w.dmg *= 1.2; } },
    fast: { name: '빠른 발사', text: '발사 속도 +20%', on: w => { w.rate /= 1.2; } },
    ult: { name: '포격 충전', text: '합동 포격 게이지 +60%', on: w => { w.charge = 1.6; } },
  },
  bossHp: 21000, bossHpEasy: 13000, droneHp: 60, ultNeed: 4500,
  ult: { boss: .25, foe: 950, r: 45 },   // 합동 포격: 왕은 최대 체력의 25%, 나머지는 r(m) 안에서 foe만큼 피해
  dmg: { bolt: 9, missile: 22, laser: 42, slam: 28 },
  bossPower: .7,   // PC에서 강철거신 공격(미사일, 광선, 충격파)의 세기. 1이면 원래대로
  // 휴대폰에서만 적용. pace는 적 공격 속도, hurt는 받는 피해, magnet은 조준점이 따라붙는 범위(라디안), fov는 가로 화면 시야각, lookY는 위아래 조준 속도(좌우가 1)
  touch: { pace: .78, hurt: .8, magnet: .24, pull: 1.3, fov: 60, lookY: .6 },
};

const $ = id => document.getElementById(id);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const isTouch = matchMedia('(pointer:coarse)').matches;
const PACE = isTouch ? CFG.touch.pace : 1;
const bossPower = () => !isTouch && boss && boss.active ? CFG.bossPower : 1;
const debug = new URLSearchParams(location.search).has('debug');
const store = { get: (k, d) => { try { return localStorage.getItem('storm.' + k) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('storm.' + k, v); } catch {} } };
const opt = { sens: +store.get('sens', 1), vol: +store.get('vol', .8), shake: +store.get('shake', 1) };

/* ───────── 렌더러 ───────── */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.5;
renderer.shadowMap.enabled = !isTouch;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x3a0f0d, 0.0062);
const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 1500);
camera.rotation.order = 'YXZ';
// 오르막: 계산은 평평한 바닥에서 하고, 그릴 때만 카메라를 기준으로 앞쪽(-z)을 slope만큼 들어 올린다. 카메라의 부모에 반대로 기울인 행렬을 두면 총과 총구 위치까지 함께 맞는다
const rise = new THREE.Group(); rise.matrixAutoUpdate = false; rise.add(camera); scene.add(rise); let slope = 0;
const tiltView = () => { const k = G && G.cine ? 0 : slope; rise.matrix.set(1, 0, 0, 0, 0, 1, k, -k * camera.position.z, 0, 0, 1, 0, 0, 0, 0, 1); rise.matrixWorld.copy(rise.matrix); };
rise.updateMatrixWorld = function (f) { tiltView(); THREE.Object3D.prototype.updateMatrixWorld.call(this, f); };
const camWorld = camera.updateMatrixWorld; camera.updateMatrixWorld = function (f) { tiltView(); camWorld.call(this, f); };
const viewDir = d => { d.applyQuaternion(camera.quaternion); d.y += slope * d.z; return d.normalize(); };   // 화면 방향 → 실제 방향
const pitchTo = v => Math.asin(clamp((v.y - slope * v.z) / Math.hypot(v.x, v.y - slope * v.z, v.z), -1, 1));   // 실제 방향 → 고개 각도

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: isTouch ? 0 : 2 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.55, 0.5, 0.95);
const bloomSize = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => bloomSize(w / 2, h / 2);   // 빛 번짐은 절반 해상도로
composer.addPass(bloom);
composer.addPass(new OutputPass());
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, t: { value: 0 }, ab: { value: 0 }, flash: { value: 0 }, th: { value: 0 } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float t,ab,flash,th;varying vec2 u;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec2 c=u-.5;float d=dot(c,c);vec2 o=c*(d*.012+ab*.012);
  vec3 k=vec3(texture2D(tDiffuse,u+o).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-o).b);
  k*=1.-d*.85;k+=(h(u*900.+fract(t)*40.)-.5)*.035;if(th>0.){float l=dot(k,vec3(.3,.59,.11));k=mix(k,vec3(l*.62+.07+smoothstep(.6,.95,l)*.5)+(h(floor(u*vec2(900.,500.))+fract(t)*9.)-.5)*.09,th);}k=mix(k,vec3(1.,.93,.85),flash);gl_FragColor=vec4(k,1.);}`,
});
composer.addPass(lens);

// 화질: max는 해상도 상한, min은 느릴 때 자동으로 내려가는 한계, aa는 계단 현상 줄이기. PC는 항상 pc, 휴대폰은 멈춤 화면에서 고른다
const QUALITY = { pc: { max: 1.5, min: .65, aa: 2 }, soft: { max: 1, min: .6, aa: 0 }, sharp: { max: 2, min: 1, aa: 2 } };
let quality, pixelRatio = 1;
function setQuality(k) {
  quality = QUALITY[k] || QUALITY.soft; pixelRatio = Math.min(devicePixelRatio, quality.max);
  for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== quality.aa) { t.samples = quality.aa; t.dispose(); }
}
setQuality(isTouch ? store.get('quality', 'soft') : 'pc');
function resize() {
  const { w, h } = VIEW;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setPixelRatio(pixelRatio); renderer.setSize(w, h, false);
  composer.setPixelRatio(pixelRatio); composer.setSize(w, h);
}
addEventListener('resize', resize);

/* ───────── 소리 ───────── */
const audio = { ctx: null, buf: {}, raw: {}, loops: [] };
const SOUNDS = ['bgm', 'storm', 'rifle', 'launcher', 'boom', 'step', 'roar', 'reload', 'clang', 'laser'];
async function initAudio() {
  if (audio.ctx) { audio.ctx.resume(); return; }
  const ctx = audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
  audio.master = ctx.createGain(); audio.master.gain.value = opt.vol;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
  audio.master.connect(comp).connect(ctx.destination);
  audio.duck = ctx.createGain(); audio.duck.connect(audio.master);   // 배경음악, 효과음, 빗소리. 대사가 나오면 이 통로만 줄인다
  audio.voice = ctx.createGain(); audio.voice.gain.value = 1.5; audio.voice.connect(audio.master);
  audio.music = ctx.createGain(); audio.music.gain.value = 0.28; audio.music.connect(audio.duck);
  await Promise.all(SOUNDS.map(async n => { if (audio.raw[n]) try { audio.buf[n] = await ctx.decodeAudioData(audio.raw[n]); } catch (e) { console.warn('sound', n, e); } }));
  // 코드로 만든 소리: 전기, 물보라, 게 울음, 바람
  const make = (n, sec, fn) => { const b = ctx.createBuffer(1, sec * ctx.sampleRate | 0, ctx.sampleRate), d = b.getChannelData(0); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / ctx.sampleRate, k = i / d.length; lp = fn(t, k, lp, Math.random() * 2 - 1); d[i] = clamp(lp, -1, 1); } audio.buf[n] = b; };
  make('zap', .45, (t, k, l, w) => (Math.sign(Math.sin(t * 700 * (1 + Math.sin(t * 190) * .6))) * .35 + w * .5 * (Math.sin(t * 260) > .2 ? 1 : .1)) * (1 - k) ** 2);
  make('splash', 1.1, (t, k, l, w) => l + (w * .9 * Math.min(1, k * 14) * (1 - k) ** 2.2 - l) * (.5 - k * .4));
  make('screech', .5, (t, k) => (Math.sin(t * 5200 + Math.sin(t * 310) * 9) * .4 + Math.sin(t * 2900 + Math.sin(t * 173) * 14) * .4) * Math.sin(k * Math.PI) ** .6 * .7);
  make('whoosh', .7, (t, k, l, w) => l + (w * Math.sin(k * Math.PI) ** 2 * 1.4 - l) * (.05 + k * .2));
  audio.ready = true; for (const n of MUSIC) startLoop(n);
}
// 배경음악과 빗소리는 커서 첫 화면이 뜬 뒤에 받는다. 출격한 뒤에 도착하면 그때부터 튼다
const MUSIC = ['bgm', 'storm'], looping = new Set();
async function startLoop(n) {
  if (!audio.ready || !audio.raw[n] || looping.has(n)) return; looping.add(n);
  if (!audio.buf[n]) try { audio.buf[n] = await audio.ctx.decodeAudioData(audio.raw[n]); } catch (e) { console.warn('sound', n, e); return; }
  if (n === 'storm') { audio.wind = loop('storm', .3, audio.duck); if (envNow) audio.wind && (audio.wind.gain.value = envNow.wind); } else loop('bgm', 1, audio.music);
}
const loadSound = n => fetch(`assets/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).then(b => audio.raw[n] = b).catch(() => {});
function loop(n, g, out) {
  if (!audio.buf[n]) return;
  const s = audio.ctx.createBufferSource(), v = audio.ctx.createGain();
  s.buffer = audio.buf[n]; s.loop = true; s.loopStart = .05; s.loopEnd = s.buffer.duration - .08;
  v.gain.value = g; s.connect(v).connect(out); s.start(0, .05); return v;
}
// 수달과 해달의 목소리. 첫 화면이 뜬 뒤 받아 두고, 늦게 도착한 대사는 틀지 않는다
const VO = { raw: {}, src: null, id: 0, done: Promise.resolve() };
let packSrc = null, packGuns = null; const packHas = k => !!packSrc && (k in packSrc.module.PACK.lines || !!packSrc.module.PACK.voices?.includes(k));
const loadVoice = k => VO.raw[k] ||= Promise.resolve(packHas(k) ? packSrc.url('voice/' + k, 'mp3') : `assets/voice/${k}.mp3?v=40`).then(u => fetch(u)).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).catch(() => { delete VO.raw[k]; return null; });
function hush() { VO.id++; if (VO.src) { try { VO.src.stop(); } catch {} VO.src = null; } if (audio.duck) audio.duck.gain.setTargetAtTime(1, audio.ctx.currentTime, .15); }
async function speak(k, got) {
  hush(); if (!audio.ctx) return; const id = VO.id, t = performance.now(); let buf;
  if (audio.ctx.state !== 'running') audio.ctx.resume().catch(() => {});   // 전화나 앱 전환으로 멈춘 소리를 다시 켠다
  const r = await loadVoice(k); if (!r) return; try { buf = await audio.ctx.decodeAudioData(r.slice(0)); } catch (e) { console.warn('voice', k, e); return; }   // 푼 소리는 쌓아 두지 않는다(휴대폰 메모리)
  if (id !== VO.id || performance.now() - t > 1200 || audio.ctx.state !== 'running') return;
  const s = VO.src = audio.ctx.createBufferSource(); s.buffer = buf; s.connect(audio.voice); audio.duck.gain.setTargetAtTime(.45, audio.ctx.currentTime, .06);
  VO.done = new Promise(r => { s.onended = () => { if (VO.src === s) hush(); r(); }; }); s.start(); if (got) got(s.buffer.duration);
}
function sfx(n, vol = 1, rate = 1, at) {
  const c = audio.ctx, b = audio.buf[n]; if (!c || !b) return;
  const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner();
  s.buffer = b; s.playbackRate.value = rate * rand(.95, 1.05);
  if (at) {
    const d = at.clone().sub(camera.position), len = d.length();
    p.pan.value = clamp(d.dot(V3(1, 0, 0).applyQuaternion(camera.quaternion)) / (len + 1), -.8, .8);
    vol *= 1 / (1 + len * .025);
  }
  g.gain.value = vol; s.connect(g).connect(p).connect(audio.duck); s.start();
}

/* ───────── 캔버스 텍스처 ───────── */
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const glowTex = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,255,255,.75)'); r.addColorStop(.6, 'rgba(255,255,255,.16)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const puffTex = canvasTex(256, 256, (g) => {
  for (let i = 0; i < 70; i++) { const a = rand(6.28), d = Math.sqrt(Math.random()) * 70, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, s = rand(18, 48), k = 170 + rand(85) | 0; const r = g.createRadialGradient(x, y, 0, x, y, s); r.addColorStop(0, `rgba(${k},${k},${k},.3)`); r.addColorStop(1, `rgba(${k},${k},${k},0)`); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }
});
const flashTex = canvasTex(256, 256, (g) => {
  g.translate(128, 128);
  for (let i = 0; i < 11; i++) { g.rotate(rand(.35, .8)); const L = rand(50, 122), w = rand(7, 17); const r = g.createLinearGradient(0, 0, L, 0); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.5, 'rgba(255,215,150,.75)'); r.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = r; g.beginPath(); g.moveTo(0, -w); g.quadraticCurveTo(L * .6, -w * .4, L, 0); g.quadraticCurveTo(L * .6, w * .4, 0, w); g.fill(); }
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 46); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = r; g.fillRect(-128, -128, 256, 256);
});
const ringTex = canvasTex(256, 256, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.stroke(); g.lineWidth = 3; g.globalAlpha = .7; g.beginPath(); g.arc(128, 128, 72, 0, 7); g.stroke(); g.globalAlpha = .16; g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.fill(); });

/* ───────── 무대 ───────── */
let boxes = [];                // 지금 무대의 충돌 상자 {min,max}
const rigBoxes = boxes, rig = new THREE.Group(); scene.add(rig);
let arena = { x0: -CFG.half + .7, x1: CFG.half - .7, z0: -CFG.half + .7, z1: CFG.half - .7 }; const rigArena = arena;
let port = null, wild = null, world = 'rig', envNow = null, act = null; const acts = {};   // act: 지금 무대(제주항, 곶자왈, 한라산). 바다 위 공장이면 null
const onFloor = (x, z) => world === 'port' ? z > -30 : act ? true : Math.abs(x) < CFG.half && Math.abs(z) < CFG.half;
const SEA = -7;
let sunLight, hemi, ocean, rain, skyTex, skyPort, beacons = [];
const addSolid = (x, y, z, w, h, d) => boxes.push(new THREE.Box3(V3(x - w / 2, y, z - d / 2), V3(x + w / 2, y + h, z + d / 2)));

/* 무대마다 다른 하늘·빛·바다 */
const ENV = {
  rig: { bg: .8, env: 1.6, fog: 0x3a0f0d, dens: .0062, hemi: [0xffc4b0, 0x54302a, 1.9], sun: [0xffc6a4, 3.6, -30, 48, 22], sea: SEA, amp: 1, fo: 1, deep: [.028, .012, .016], foam: [.62, .42, .38], rain: true, exp: 1.5, wind: .3, fx: 1, bloom: .55 },
  port: { bg: 1, env: 1.05, fog: 0x7d8785, dens: .0034, hemi: [0xb9d8e6, 0x5e5648, 1.35], sun: [0xffbe82, 4.6, -16, 27, -36], sea: -2.2, amp: .2, fo: 3.1, deep: [.008, .036, .044], foam: [.5, .56, .54], rain: false, exp: 1.12, wind: .1, fx: .42, bloom: .34 },
  jungle: { pal: .42, bg: 1.05, env: 2, fog: 0x3a625a, dens: .017, hemi: [0xbfeee2, 0x5c6e4a, 3.6], sun: [0xdcf7ea, 4.6, 14, 40, 18], sea: null, rain: false, exp: 1.6, wind: .1, fx: .55, bloom: .5 },
  trail: { pal: .42, bg: 1.05, env: 1.9, fog: 0x44695e, dens: .0125, hemi: [0xc6f0e2, 0x5c6e4a, 3.2], sun: [0xe6ffe8, 5, 12, 40, 14], sea: null, rain: false, exp: 1.6, wind: .1, fx: .55, bloom: .5, slope: .17 },   // slope: 오르막 기울기
  rail: { pal: .2, bg: 1, env: 1.25, fog: 0x7a5f5c, dens: .0082, hemi: [0xffd8c8, 0x5a4a48, 1.7], sun: [0xffc498, 3.9, -20, 34, -22], sea: null, rain: false, exp: 1.15, wind: .3, fx: .6, bloom: .42, slope: .16 },
  halla: { pal: .2, bg: .95, env: 1.15, fog: 0x5a3026, dens: .0072, hemi: [0xffc0a0, 0x4a2c22, 1.5], sun: [0xffb27a, 3.8, -20, 34, -30], sea: null, rain: false, exp: 1.2, wind: .26, fx: .6, bloom: .45 },
};
function setWorld(n) {
  if (act) act.thermal(false); if (n !== world) tuneReset(); world = n; act = acts[n] || null; const e = envNow = ENV[n], u = ocean.material.uniforms; rig.visible = n === 'rig'; for (const k in acts) acts[k].group.visible = k === n; boxes = act ? act.boxes : rigBoxes; arena = act ? act.arena : rigArena;
  scene.background = e.sky; scene.environment = e.map; slope = e.slope || 0; FX.wz = FX.wy = 0; scene.backgroundIntensity = e.bg; scene.environmentIntensity = e.env; scene.fog.color.set(e.fog); scene.fog.density = e.dens; renderer.toneMappingExposure = e.exp; bloom.strength = e.bloom;
  for (const m of palMats) m.emissiveIntensity = e.pal || 0;
  hemi.color.set(e.hemi[0]); hemi.groundColor.set(e.hemi[1]); hemi.intensity = e.hemi[2]; sunLight.color.set(e.sun[0]); sunLight.intensity = e.sun[1]; sunLight.position.set(e.sun[2], e.sun[3], e.sun[4]);
  ocean.visible = e.sea !== null; if (ocean.visible) { ocean.position.y = e.sea; u.sky.value = e.sky; u.amp.value = e.amp; u.fo.value = e.fo; u.deep.value.setRGB(...e.deep); u.foam.value.setRGB(...e.foam); } rain.visible = e.rain; if (audio.wind) audio.wind.gain.value = e.wind;
}

function buildWorld(floorTex) {
  const H = CFG.half;
  const pm = new THREE.PMREMGenerator(renderer); ENV.rig.sky = skyTex; ENV.rig.map = pm.fromEquirectangular(skyTex).texture; ENV.port.sky = skyPort; ENV.port.map = pm.fromEquirectangular(skyPort).texture;
  hemi = new THREE.HemisphereLight(0xffc4b0, 0x54302a, 1.9); scene.add(hemi);
  sunLight = new THREE.DirectionalLight(0xffc6a4, 3.6); sunLight.position.set(-30, 48, 22);
  sunLight.castShadow = !isTouch; sunLight.shadow.mapSize.set(4096, 4096); sunLight.shadow.bias = -.0006; sunLight.shadow.normalBias = .05;
  Object.assign(sunLight.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 130 }); scene.add(sunLight);

  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.anisotropy = 8;
  const deckTex = floorTex.clone(); deckTex.repeat.set(9, 9);
  const deckMat = new THREE.MeshStandardMaterial({ map: deckTex, bumpMap: deckTex, bumpScale: 1.6, roughness: .34, metalness: .35, color: 0xb9b2ae });
  const steelTex = floorTex.clone(); steelTex.repeat.set(1, 2);
  const steel = new THREE.MeshStandardMaterial({ map: steelTex, roughness: .5, metalness: .25, color: 0xb5a7a0 });
  const rust = new THREE.MeshStandardMaterial({ map: steelTex, roughness: .6, metalness: .15, color: 0xc8694a });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3a302e, roughness: .6, metalness: .3 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xd98a1f, roughness: .55, metalness: .3 });

  const mesh = (geo, mat, x, y, z, solid) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; rig.add(m); if (solid) { geo.computeBoundingBox(); const s = geo.boundingBox.getSize(V3()); addSolid(x, y - s.y / 2, z, s.x, s.y, s.z); } return m; };
  const box = (w, h, d, mat, x, y, z, solid = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z, solid);
  const cyl = (r, h, mat, x, y, z, solid = true, r2 = r) => mesh(new THREE.CylinderGeometry(r2, r, h, 28), mat, x, y + h / 2, z, solid);

  // 갑판
  const deck = new THREE.Mesh(new THREE.BoxGeometry(H * 2, 1.2, H * 2), [steel, steel, deckMat, dark, steel, steel]);
  deck.position.y = -.6; deck.receiveShadow = true; rig.add(deck);
  for (const x of [-20, 0, 20]) for (const z of [-20, 0, 20]) cyl(1.3, 16, rust, x, -17, z, false);
  // 난간 + 경고선
  const hazard = canvasTex(256, 32, (g) => { g.fillStyle = '#c98516'; g.fillRect(0, 0, 256, 32); g.fillStyle = '#1b1513'; for (let x = -32; x < 256; x += 64) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 32, 32); g.lineTo(x + 64, 0); g.lineTo(x + 32, 0); g.fill(); } });
  hazard.wrapS = THREE.RepeatWrapping; hazard.repeat.set(16, 1);
  for (let s = 0; s < 4; s++) {
    const g = new THREE.Group(); g.rotation.y = s * Math.PI / 2; rig.add(g);
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, .9), new THREE.MeshStandardMaterial({ map: hazard, roughness: .5, metalness: .2 }));
    stripe.rotation.x = -Math.PI / 2; stripe.position.set(0, .012, H - .55); stripe.receiveShadow = true; g.add(stripe);
    for (const y of [.55, 1.05]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, H * 2, 8), yellow); r.rotation.z = Math.PI / 2; r.position.set(0, y, H - .08); g.add(r); }
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .05, 1.1, 8), yellow, 21), M = new THREE.Matrix4();
    for (let i = 0; i < 21; i++) posts.setMatrixAt(i, M.makeTranslation(-H + i * H / 10, .55, H - .08)); g.add(posts);
  }
  // 컨테이너(엄폐물)
  const contTex = (c) => canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = c; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,.32)'; g.fillRect(x, 0, 6, h); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x + 6, 0, 2, h); }
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${60 + rand(50)},${25 + rand(20)},12,${rand(.35)})`; g.fillRect(rand(w), rand(h), rand(3, 16), rand(8, 70)); }
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 9, w, 9);
    g.fillStyle = 'rgba(255,240,225,.75)'; g.font = '900 58px sans-serif'; g.fillText('제주 11', 40, 100);
  });
  const cm = ['#2c5f73', '#8c3426', '#a9681f', '#3e4a46'].map(c => new THREE.MeshStandardMaterial({ map: contTex(c), roughness: .5, metalness: .4 }));
  const cont = (x, z, i, turn, y = 0) => box(turn ? 2.6 : 6.4, 2.7, turn ? 6.4 : 2.6, cm[i], x, y, z);
  cont(-11, -8, 0, 0); cont(-11, -8, 2, 0, 2.7); cont(10, 9, 1, 0); cont(13, -10, 3, 1); cont(-14, 11, 1, 1); cont(-3, 16, 2, 0); cont(3, -17, 0, 0); cont(20, 3, 2, 1);
  for (const [x, z, s] of [[-6.4, -7.3, 1.2], [6.2, 11, 1.2], [6, 12.4, 1.2], [13, -5.6, 1.3], [-14, 6.9, 1.3], [1.4, 0, 1.25], [-1, -.8, 1.25], [-20, -2, 1.3], [17, 17, 1.3], [-19, -17, 1.3], [7.4, -17, 1.3]]) box(s, s, s, rand() < .5 ? rust : steel, x, 0, z);
  // 저장 탱크와 굴뚝
  cyl(3.4, 8, steel, -20.5, 0, -10.5); mesh(new THREE.SphereGeometry(3.4, 28, 12, 0, 7, 0, Math.PI / 2), steel, -20.5, 8, -10.5);
  cyl(2.6, 6.5, rust, 20.4, 0, -18.6); cyl(2.6, 6.5, rust, 20.4, 0, 20.2);
  for (const [x, z, h] of [[-22, 20, 23], [-17.5, 21.4, 17]]) { cyl(1.5, h, rust, x, 0, z, true, 1.05); cyl(1.25, .8, dark, x, h, z, false); beacons.push(V3(x, h + 1, z)); }
  // 배관
  const pipe = (pts, r, mat) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), false, 'catmullrom', .08), 50, r, 12), mat); m.castShadow = m.receiveShadow = true; rig.add(m); };
  pipe([[-20.5, 6, -7], [-20.5, 6, 6], [-20.5, 6, 18], [-21, 6, 19]], .35, rust); pipe([[-17, 7, -10.5], [-4, 7, -14], [10, 7, -20], [20, 7, -19]], .4, steel); pipe([[20.4, 5, -16], [22.6, 5, -6], [22.6, 5, 8], [20.4, 5, 18]], .35, steel);
  // 크레인
  const crane = new THREE.Group(); crane.position.set(24.2, 0, 12.4); rig.add(crane);
  const beam = (a, b, r = .13) => { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.BoxGeometry(r, d.length(), r), yellow); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); m.castShadow = true; crane.add(m); };
  for (const [x, z] of [[-.8, -.8], [.8, -.8], [.8, .8], [-.8, .8]]) beam(V3(x, 0, z), V3(x, 20, z), .2);
  for (let y = 0; y < 20; y += 2) { const s = y % 4 ? 1 : -1; beam(V3(-.8 * s, y, -.8), V3(.8 * s, y + 2, -.8)); beam(V3(-.8 * s, y, .8), V3(.8 * s, y + 2, .8)); beam(V3(-.8, y, -.8 * s), V3(-.8, y + 2, .8 * s)); beam(V3(.8, y, -.8 * s), V3(.8, y + 2, .8 * s)); }
  beam(V3(6, 20, 0), V3(-22, 22, 0), .3); beam(V3(6, 21.2, 0), V3(-22, 23, 0), .3); for (let x = 5; x > -21; x -= 2) beam(V3(x, 20.2, 0), V3(x - 1, 21.8, 0)); beam(V3(-18, 22, 0), V3(-18, 12, 0), .08);
  addSolid(24.2, 0, 12.4, 2, 20, 2); beacons.push(V3(2.4, 23.6, 12.4), V3(24.2, 22, 12.4));
  beacons = beacons.map(p => { const s = glow(0xff2a12, 3); s.position.copy(p); rig.add(s); return s; });
  // 먼 공장 실루엣
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + .5, R = rand(150, 230), g = new THREE.Group(); g.position.set(Math.sin(a) * R, SEA, Math.cos(a) * R); g.lookAt(0, SEA, 0); rig.add(g); const add = (w, h, d, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), dark); m.position.set(x, y, 0); g.add(m); }; add(40, 5, 26, 0, 13); for (const x of [-15, 0, 15]) add(3, 14, 3, x, 5); add(12, 14, 12, -10, 22); add(3, 34, 3, 8, 30); add(3, 26, 3, 14, 26); const f = glow(0xff7a22, 16); f.position.set(8, 49, 0); g.add(f); }

  // 바다
  ocean = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600, 200, 200).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, sky: { value: skyTex }, fl: { value: 0 }, amp: { value: 1 }, fo: { value: 1 }, deep: { value: new THREE.Color() }, foam: { value: new THREE.Color() } },
    vertexShader: `uniform float t,amp,fo;varying vec3 w,n;varying float c;
    void wave(vec2 d,float L,float A,float s,inout vec3 p,inout vec3 g){float k=6.2831/L,f=k*dot(d,p.xz)+t*s;A*=amp;p.y+=A*sin(f);g.x-=d.x*k*A*cos(f);g.z-=d.y*k*A*cos(f);}
    void main(){vec3 p=position,g=vec3(0.,1.,0.);p.xz=p.xz*(.12+.88*pow(length(p.xz)/1131.,1.1));
    float o=p.y;vec3 b=p;wave(normalize(vec2(1.,.35)),46.,1.5,1.3,p,g);wave(normalize(vec2(-.5,1.)),29.,.85,1.7,p,g);wave(normalize(vec2(.9,-.7)),15.,.42,2.3,p,g);wave(normalize(vec2(-.8,-.5)),8.,.18,3.1,p,g);
    c=(p.y-o)*fo;w=(modelMatrix*vec4(p,1.)).xyz;n=g;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `uniform sampler2D sky;uniform float t,fl;uniform vec3 deep,foam;varying vec3 w,n;varying float c;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    vec3 S(vec3 d){return textureLod(sky,vec2(atan(d.z,d.x)/6.28318+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5),2.).rgb;}
    void main(){vec3 v=normalize(w-cameraPosition);float D=distance(w,cameraPosition);
    vec2 q=w.xz*.55+t*.5;vec3 m=normalize(n+vec3(N(q)-.5,0.,N(q+9.)-.5)*.55/(1.+D*.012));
    vec3 r=reflect(v,m);r.y=abs(r.y)+.03;float f=.05+.95*pow(1.-max(dot(-v,m),0.),4.);
    vec3 k=mix(deep,S(normalize(r))*1.05,f);
    float a=smoothstep(1.1,2.5,c+N(w.xz*.7+t*.3)*1.1)*N(w.xz*2.6-t*.6);k+=a*foam*(.55+fl);
    vec3 z=S(normalize(vec3(v.x,.012,v.z)));k=mix(k,z*.8,smoothstep(120.,620.,D));gl_FragColor=vec4(k*(1.+fl*.8),1.);}`,
  }));
  ocean.position.y = SEA; ocean.frustumCulled = false; scene.add(ocean);

  // 비
  const n = isTouch ? 700 : 1800, rp = new Float32Array(n * 6), re = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const x = rand(40), y = rand(26), z = rand(40); rp.set([x, y, z, x, y, z], i * 6); re[i * 2 + 1] = 1; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('e', new THREE.BufferAttribute(re, 1));
  rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: V3() } },
    vertexShader: `uniform float t;uniform vec3 c;attribute float e;varying float a;void main(){vec3 v=vec3(-7.,-30.,3.),p=position+v*t,s=vec3(40.,26.,40.),o=c-s*.5;p=mod(p-o,s)+o;p-=v*.028*e;a=1.-e;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(vec3(1.,.66,.58)*.3*a,1.);}' }));
  rain.frustumCulled = false; scene.add(rain);
}
function glow(color, size, k = 2.5) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(size); return s; }

/* ───────── 이펙트 ───────── */
const FX = { sprites: [], rings: [], tracers: [], lights: [], shake: 0, flash: 0, slow: 1 };
const NP = 1600, pPos = new Float32Array(NP * 3).fill(-999), pCol = new Float32Array(NP * 3), pSize = new Float32Array(NP), pVel = [], pLife = new Float32Array(NP), pMax = new Float32Array(NP), pBase = [];
let pHead = 0, pGeo;
function initFX() {
  for (let i = 0; i < NP; i++) { pVel.push(V3()); pBase.push(new THREE.Color()); }
  pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3)); pGeo.setAttribute('s', new THREE.BufferAttribute(pSize, 1));
  const m = new THREE.Points(pGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: glowTex } },
    vertexShader: 'attribute float s;attribute vec3 color;varying vec3 c;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(s*520./-p.z,64.);gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform sampler2D map;varying vec3 c;void main(){gl_FragColor=vec4(c*texture2D(map,gl_PointCoord).a,1.);}' }));
  m.frustumCulled = false; scene.add(m);
  for (let i = 0; i < 190; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); FX.sprites.push({ s, life: 0, max: 1, v: V3() }); }
  for (let i = 0; i < 14; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); r.visible = false; scene.add(r); FX.rings.push({ r, life: 0, max: 1 }); }
  const tg = new THREE.CylinderGeometry(.5, .5, 1, 6).rotateX(Math.PI / 2);
  for (let i = 0; i < 80; i++) { const t = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); t.visible = false; scene.add(t); FX.tracers.push({ t, life: 0 }); }
  for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xff8a40, 0, 45, 1.6); l.position.y = -500; scene.add(l); FX.lights.push({ l, life: 0, max: 1, k: 0 }); }
}
function spark(p, n, color, speed, size = .09, life = .6, dir) {
  for (let i = 0; i < n; i++) {
    const k = pHead; pHead = (pHead + 1) % NP;
    pPos.set([p.x, p.y, p.z], k * 3); pVel[k].set(rand(-1, 1), rand(-.6, 1.2), rand(-1, 1)).normalize().multiplyScalar(speed * rand(.25, 1)); if (dir) pVel[k].addScaledVector(dir, speed * .7);
    pBase[k].set(color).multiplyScalar(rand(2, 5)); pSize[k] = size * rand(.6, 1.5); pLife[k] = pMax[k] = life * rand(.5, 1.3);
  }
}
const oldest = a => a.reduce((m, e) => e.life < m.life ? e : m, a[0]);
function puff(p, size, life, color, add, v, grow = 1.8, op = .7) {
  const e = oldest(FX.sprites), m = e.s.material; e.s.visible = true; e.s.position.copy(p); e.size = size; e.life = e.max = life; e.grow = grow; e.op = op; e.v.copy(v || V3());
  m.map = add ? (add === 2 ? glowTex : puffTex) : puffTex; m.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending; m.color.set(color); if (add) m.color.multiplyScalar((add === 2 ? 5 : 3.2) * envNow.fx); m.rotation = rand(6.28); e.add = add;
}
function light(p, k, life, color = 0xff8a40) { const e = oldest(FX.lights); e.l.position.copy(p); e.l.color.set(color); e.k = k; e.life = e.max = life; }
function ring(p, size, life, color, speed) { const e = oldest(FX.rings); e.r.visible = true; e.r.position.copy(p); e.size = size; e.life = e.max = life; e.r.material.color.set(color).multiplyScalar(3); return e; }
function tracer(a, b, color, w = .035, life = .06) { const e = oldest(FX.tracers); e.t.visible = true; e.t.position.copy(a).lerp(b, .5); e.t.lookAt(b); e.w = w; e.len = a.distanceTo(b); e.t.scale.set(w, w, e.len); e.t.material.color.set(color).multiplyScalar(4); e.life = e.max = life; }
function arc(a, b, color, w = .04, life = .13) { const n = Math.max(3, Math.min(9, a.distanceTo(b) / 1.4 | 0)); let p = a.clone(); for (let i = 1; i <= n; i++) { const q = a.clone().lerp(b, i / n); if (i < n) q.add(V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(.32)); tracer(p, q, color, w, life); p = q; } }
function shake(k, at) { if (at) k *= 1 / (1 + at.distanceTo(camera.position) * .035); FX.shake = Math.min(1, FX.shake + k); }
function explode(p, r = 3, color = 0xff7a28, quiet) {
  light(p.clone().add(V3(0, 1, 0)), 130 * r * envNow.fx, .4, color);
  puff(p, r * 2.6, .16, 0xffe0b0, 2, null, 1.3, 1);
  for (let i = 0; i < 6; i++) puff(p.clone().add(V3(rand(-1, 1), rand(0, 1), rand(-1, 1)).multiplyScalar(r * .45)), r * rand(.7, 1.3), rand(.3, .6), i % 2 ? color : 0xffb04a, 1, V3(rand(-2, 2), rand(1, 4), rand(-2, 2)), 1.9, .9);
  for (let i = 0; i < 4; i++) puff(p.clone().add(V3(rand(-1, 1), rand(.2, 1.2), rand(-1, 1)).multiplyScalar(r * .5)), r * rand(.9, 1.5), rand(1.2, 2.4), 0x2a1b19, 0, V3(rand(-1, 1) - 1, rand(1.5, 3.5), rand(-1, 1)), 2.4, .55);
  spark(p, 26 + r * 8, 0xff9a3a, 9 + r * 3, .13, .9); ring(p.clone().setY(Math.max(p.y, .08)), r * 2.2, .4, color);
  shake(.16 + r * .09, p); if (!quiet) sfx('boom', .9, 1.25 - r * .06, p);
}
function updateFX(dt) {
  for (let i = 0; i < NP; i++) if (pLife[i] > 0) {
    pLife[i] -= dt; const v = pVel[i], j = i * 3; v.y -= 14 * dt; v.multiplyScalar(1 - 1.2 * dt); pPos[j] += v.x * dt; pPos[j + 1] += (v.y + (FX.wy || 0)) * dt; pPos[j + 2] += (v.z + (FX.wz || 0)) * dt;
    if (pPos[j + 1] < .04 && pPos[j + 1] > -.6 && onFloor(pPos[j], pPos[j + 2])) { pPos[j + 1] = .04; v.y *= -.4; }
    const k = Math.max(0, pLife[i] / pMax[i]); pCol[j] = pBase[i].r * k; pCol[j + 1] = pBase[i].g * k * k; pCol[j + 2] = pBase[i].b * k * k; if (pLife[i] <= 0) pPos[j + 1] = -999;
  }
  for (const a of ['position', 'color', 's']) pGeo.attributes[a].needsUpdate = true;
  for (const e of FX.sprites) if (e.life > 0) { e.life -= dt; const k = 1 - e.life / e.max; e.s.position.addScaledVector(e.v, dt); e.s.position.z += (FX.wz || 0) * dt; e.s.position.y += (FX.wy || 0) * dt; e.s.scale.setScalar(e.size * lerp(.6, e.grow, 1 - (1 - k) * (1 - k))); e.s.material.opacity = e.op * (e.add ? (1 - k) : Math.min(1, k * 6) * (1 - k)) * clamp(e.s.position.distanceTo(camera.position) / e.s.scale.x - .15, 0, 1); if (e.life <= 0) e.s.visible = false; }
  for (const e of FX.rings) if (e.life > 0) { e.life -= dt; const k = 1 - Math.max(0, e.life) / e.max; e.r.scale.setScalar(Math.max(.01, e.size * (1 - (1 - k) ** 2))); e.r.material.opacity = 1 - k; if (e.life <= 0) e.r.visible = false; }
  for (const e of FX.tracers) if (e.life > 0) { e.life -= dt; const k = Math.max(0, e.life / e.max); e.t.scale.set(e.w * k, e.w * k, e.len); if (e.life <= 0) e.t.visible = false; }
  for (const e of FX.lights) { e.life -= dt; e.l.intensity = e.life > 0 ? e.k * (e.life / e.max) ** 2 : 0; }
  FX.shake = Math.max(0, FX.shake - dt * 1.5); FX.flash = Math.max(0, FX.flash - dt * 2.2);
}

/* ───────── 모델 ───────── */
const models = {};
const gunPivot = new THREE.Group(); camera.add(gunPivot);
const views = [];               // 1인칭 무기 [소총, 조개 대포]
const muzzleLight = new THREE.PointLight(0xffb060, 0, 16, 1.8);
const muzzleFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false }));
const FUR = [0x5fb0d8, 0xb8637a];

// 손에 든 총 모델을 끼우거나 바꿔 끼운다
function holdGun(g, n) {
  const gun = models[n].scene.clone(); gun.scale.setScalar(.37); gun.rotation.y = -Math.PI / 2; gun.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
  if (g.userData.gun) g.remove(g.userData.gun); g.userData.gun = gun; g.add(gun);
}
let makeView = null;
function buildViewModels() {
  const fur = canvasTex(128, 128, (g) => { g.fillStyle = '#ddd'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 2600; i++) { const k = 170 + rand(85) | 0; g.strokeStyle = `rgba(${k},${k},${k},.6)`; const x = rand(128), y = rand(128); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-2, 2), y + rand(4, 9)); g.stroke(); } });
  makeView = (w, i) => { const n = w.id, g = new THREE.Group(); holdGun(g, n);
    const mat = new THREE.MeshStandardMaterial({ color: FUR[w.hero ?? (i / 3 | 0)], map: fur, bumpMap: fur, bumpScale: 2, roughness: .95 });
    const paw = (x, y, z, ax, ay, az) => {
      const p = new THREE.Group(); p.position.set(x, y, z);
      const palm = new THREE.Mesh(new THREE.SphereGeometry(.05, 18, 14), mat); palm.scale.set(1.05, .85, 1.2); p.add(palm);
      for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(.015, .028, 4, 10), mat); f.position.set(-.032 * Math.sign(x || 1) , .032, -.036 + k * .024); f.rotation.z = Math.sign(x || 1) * .75; p.add(f); }
      const from = V3(0, 0, .02), to = V3(ax, ay, az), d = to.clone().sub(from), arm = new THREE.Mesh(new THREE.CylinderGeometry(.044, .085, d.length(), 18), mat);
      arm.position.copy(from).addScaledVector(d, .5); arm.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize().negate()); p.add(arm); g.add(p);
    };
    paw(.028, -.085, .1, .16, -.2, .42); paw(-.03, -.045, -.17, -.24, -.24, .4);
    g.userData.muzzle = V3(0, .035, w.id === 'sniper' ? -.5 : -.38); g.visible = i === 0; gunPivot.add(g); views.push(g); return g;
  }; CFG.weapons.forEach(makeView);
  muzzleFlash.material.opacity = 0; muzzleFlash.renderOrder = 10; gunPivot.add(muzzleFlash, muzzleLight);
}

/* ───────── 게임 상태 ───────── */
const keys = {}, touchMove = { x: 0, y: 0 };
let G = null, running = false, fireHeld = false, aimHeld = false;
const player = { pos: V3(0, 0, 14), vel: V3(), yaw: 0, pitch: 0, ground: true, bob: 0, recoil: 0, kick: 0, sway: { x: 0, y: 0 }, ads: 0 };
let mate, boss, drones = [], bolts = [], shells = [], missiles = [], pickups = [], waves = [], timers = [];
const after = (s, fn) => timers.push({ s, fn });

const LINES = {
  start: [0, '해달아, 공장에서 붉은 폐수가 쏟아져! 제주 바다가 물들고 있어.'],
  wave2: [1, '드론이 더 온다! 내 조개 대포가 필요하면 바로 불러 줘.'],
  port: [0, '해달아, 제주항이야! 바다에서 이상한 게들이 기어 올라오고 있어.'],
  jelly: [1, '저 해파리, 하늘을 날아! 터뜨리면 옆의 적까지 감전돼.'],
  sky: [1, '위를 봐! 하늘에서 로봇군단이 내려온다!'],
  ship: [0, '수송선이야! 로봇을 다 내리기 전에 격추하자!'],
  both: [0, '이번엔 양쪽에서 와! 부두의 빨간 기름통을 터뜨려!'],
  kraken: [1, '항구 물이 부글부글 끓어… 거대한 녀석이 올라온다!'],
  slamT: [0, '촉수가 솟는다! 바닥의 붉은 띠에서 비켜!'],
  ink: [1, '먹물 폭탄이야! 보라색 불빛이 떨어지면 피해!'],
  toBoss: [0, '항구는 지켰어! 그런데 저 바다 위 공장… 강철거신이 깨어나고 있어. 가자!'],
  boss: [0, '바다 밑에서… 뭔가 엄청 큰 게 올라오고 있어!'],
  core: [1, '가슴의 주황색 핵이 약점이야. 거기를 노려!'],
  laser: [0, '광선 온다! 컨테이너 뒤로!'],
  slam: [1, '내려친다! 충격파 오면 점프!'],
  missile: [1, '미사일이다! 바닥에 붉은 원이 보이면 벗어나!'],
  rage: [1, '화가 단단히 났네. 조금만 더 버티자!'],
  ult: [0, '합동 포격, 준비됐어!'],
  toJungle: [1, '바다는 되찾았어! 그런데 곶자왈이 로봇 벌레로 뒤덮였대. 얼른 가서 몰아내자!'],
  trail: [0, '저기 나뭇가지에 벌집이 있어! 가까이 가기 전에 내 저격총으로 떨어뜨리자!'],
  trailWake: [1, '앗, 벌들이 깨어났어! 빨리 벌집부터 부숴야 해!'],
  trailHole: [1, '개미 구멍이 두 개나 있어! 내 감귤 유탄포로 콱 막아 버리자!'],
  trailOpen: [1, '가시덤불이 열렸어! 언덕 위 숲으로 올라가자!'],
  jungle: [0, '으스스하다… 발밑 조심해! 땅에서 왕개미가 튀어나와!'],
  bee: [1, '윙윙 소리 들려? 꿀벌 로봇이 떼로 온다!'],
  hive: [1, '꿀벌집을 부수지 않으면 꿀벌이 계속 나와. 저기부터 부숴!'],
  mini: [0, '지네 독을 피하기 위해서는 점프를 해!'],
  nest: [1, '장수말벌집은 오로지 나, 해달의 감귤 유탄포로만 부술 수 있어!'],
  king: [0, '저 커다란 개미부터 잡자. 물리면 한참 날아가!'],
  centi: [1, '땅이 울려… 숲 전체가 흔들리고 있어!'],
  centi2: [0, '지네장로다! 빛나는 머리를 노려!'],
  spit: [1, '독침이야! 바닥의 붉은 원에서 벗어나!'],
  burrow: [0, '땅속으로 숨었어! 붉은 원이 멈추면 바로 뛰어!'],
  nova2: [1, '몸을 세웠어! 독 번개 온다, 나무 뒤로!'],
  novaHit: [0, '나오지 마! 끝날 때까지 숨어 있어!'],
  toHalla: [0, '로봇을 조종하는 신호가 한라산에서 나오고 있어. 저 위에 진짜 대장이 있어!'],
  rail: [1, '귤밭 모노레일 출발! 흔들려도 신나게 쏴!'],
  railLeap: [0, '호랭이가 뛰어올랐어! 공중에 있을 때 맞혀!'],
  magma: [0, '용암이 솟구친다… 으악, 용암 거인이야!'],
  railBreak: [0, '화산이 깨어났어! 선로가 끊겼으니 정상까지 뛰자!'],
  halla: [1, '정상까지 얼마 안 남았어. 잠깐, 바위 뒤에서 뭐가 으르렁거려!'],
  wyvern: [0, '하늘을 봐! 드래곤이 떼로 내려온다!'],
  sangun: [1, '산군이야! 웅크리면 덮치니까 옆으로 피해!'],
  dragon: [0, '백록담이 끓고 있어… 용암이 터진다!'],
  dragon2: [1, '용암대왕이야! 빛나는 머리가 약점이야!'],
  strafe: [0, '주황 길에서 비켜! 옆에서 불을 뿜고 지나간다!'],
  orbit: [1, '우리 둘레를 돌고 있어! 바위 끼고 반대쪽으로 돌아!'],
  swoop: [1, '내려온다! 붉은 길 옆으로 비켜!'],
  nova3: [0, '불을 모은다! 바위 뒤로 숨어!'],
  win: [1, '해냈다! 제주도를 전부 되찾았어. 이제 집에 가서 전복 먹자.'],
};
// 대사는 1판부터 순서대로 하나씩 받는다
async function loadVoices() { for (const n in STORY) for (const [i, [who]] of STORY[n].entries()) if (who) await loadVoice(`intro_${n}${i + 1}`); for (const k of ['port', ...Object.keys(LINES)]) if (!LINES[k][2]) await loadVoice(k); await loadVoice('rush'); }   // 셋째 값이 1이면 아직 목소리가 없는 대사
let radioTimer = 0;
function radio(k) { if (G.said.has(k) || G.fin) return; G.said.add(k); const [h, t] = LINES[k]; $('radioFace').src = h ? '../img/haedal.png' : '../img/sudal.png'; $('radioName').textContent = h ? '해달' : '수달'; $('radio').style.setProperty('--c', h ? 'var(--pink)' : 'var(--blue)'); $('radioText').textContent = t; $('radio').classList.add('on'); radioTimer = 4.6; if (LINES[k][2]) return; speak(k, d => { radioTimer = Math.max(radioTimer, d + .5); }); }
let noticeTimer = 0;
function notice(t, s = 2.2) { $('notice').textContent = t; $('notice').classList.add('on'); noticeTimer = s; }

// 고른 개조를 적용한 무기 목록
const modOf = id => CFG.mods[store.get('mod.' + id, 'dmg')] ? store.get('mod.' + id, 'dmg') : 'dmg';
const armed = () => CFG.weapons.map(w => { const c = { ...w }; CFG.mods[modOf(w.id)].on(c); return c; });
const cw = () => G.arms[G.wi];
// 0~5는 기본 무기, 6과 7은 수달과 해달의 스페셜 무기(추가 꾸러미를 받았을 때만 있다)
const slotAt = (h, s) => s < 3 ? h * 3 + s : 6 + h, slotN = () => G.arms.length > 6 ? 4 : 3, slotList = () => [...Array(slotN()).keys()];
const TYPES = { fast: '속사형', slow: '강타형' };
const ready = () => clamp(1 - (G.cds[G.wi] - G.t) / cw().rate, 0, 1);   // 다음 발사까지 준비된 정도
const PLACES = { port: '제주항', sky: '로봇군단 강하', both: '항만 협공', kraken: '대왕문어', rig: '강철거신', jungle: '곶자왈 숲길', grove: '곶자왈 깊은 숲', jungle2: '거대 왕개미', centi: '지네장로', halla: '한라산 모노레일', summit: '한라산 정상', halla2: '산군 습격', dragon: '용암대왕' };
const WHERE = { rig: 'rig', jungle: 'trail', grove: 'jungle', jungle2: 'jungle', centi: 'jungle', halla: 'rail', summit: 'halla', halla2: 'halla', dragon: 'halla' };   // 이어하기 지점이 속한 무대
const SAY = { jungle: 'toJungle', halla: 'toHalla' }, NEXT = { rig: 'jungle', jungle: 'halla', halla: 'end' }, TIPS = { rail: () => '호랭이가 웅크렸다 뛰어오르거나 드래곤이 내리꽂을 때 쏘면 피해가 3배예요. 날아오는 용암 덩이도 쏘면 터집니다. 선로가 끊기면 용암 틈을 점프로 넘으세요.', trail: () => '벌집에 가까이 가면 벌떼가 깨어나요. 출발한 자리에서 수달의 한라 저격총으로 먼저 부수세요. 개미는 구멍 두 개를 해달의 감귤 유탄포로 막아야 그만 나옵니다.' };   // 다음 판으로 갈 때 대사, 다음 판, 졌을 때 도움말(추가 판)
const STAGES = { port: '1판 제주항', jungle: '2판 곶자왈', halla: '3판 한라산' };
let stagePick = 'port';
// 이어하기 지점이 속한 판. PLACES는 판 순서대로 적혀 있다
const stageOf = ck => { let s = 'port'; for (const k in PLACES) { if (STAGES[k]) s = k; if (k === ck) return s; } return 'port'; };
const checkpoint = k => { G.check = k; store.set('check', k); };
function pick(slot) { if (slot >= slotN() || G.slot[G.cur] === slot || G.over || G.slay || finLock()) return; G.slot[G.cur] = slot; G.wi = slotAt(G.cur, slot); G.cool = .28; player.kick = .15; setView(); sfx('reload', .45, 1.7); }
const cycle = k => pick((G.slot[G.cur] + k + slotN()) % slotN());
const place = () => { const e = act && act.entry || [0, act ? 15 : 9.5]; player.pos.set(e[0], e[2] || 0, e[1]); };   // 무대마다 정해진 출발 자리
function reset(mode, from = 'port') {
  if (G && G.cine) endUlt(); endSlay();
  if (finRetry && !finRetry.on) finRetry = null;
  for (const a of [drones, bolts, shells, missiles, pickups, waves]) { for (const e of a) { if (e.o) scene.remove(e.o); if (e.mark) scene.remove(e.mark); } a.length = 0; }
  timers.length = 0;
  G = { mode, from, hurtK: (mode === 'easy' ? .5 : 1) * (isTouch ? CFG.touch.hurt : 1), stage: 0, t: 0, cur: 0, world: 'port', slot: [0, 0], wi: 0, arms: armed(), heroes: [0, 1].map(() => ({ hp: 100, down: 0, safe: 9, tox: 0 })), cool: 0, cds: [0, 0, 0, 0, 0, 0, 0, 0], ult: 0, ultReady: false, shots: 0, hits: 0, kills: 0, said: new Set(), over: false, lightning: 6, thermal: true };
  G.world = WHERE[from] || 'port'; for (const k in acts) acts[k].reset(); setWorld(G.world);
  Object.assign(player, { yaw: 0, pitch: Math.atan(slope), ground: true, recoil: 0, kick: 0, ads: 0 }); place(); player.vel.set(0, 0, 0);
  for (const x of surfs) x.on = x.m.visible = false; endFinale();
  boss.reset(); FX.shake = FX.flash = 0; FX.slow = 1; fireHeld = aimHeld = false; setView(); mate.setHero(1); mate.o.position.set(player.pos.x + 3.6, 0, player.pos.z - 4.5);
  $('boss').hidden = true; goal(''); G.bar = null;
  if (act) act.start(from); else { checkpoint('rig'); after(1, () => radio('start')); after(2.2, () => spawnDrones(5)); }
  cleanHUD();
}
// 판을 시작하거나 옮길 때 이전 판의 대사와 알림을 지우고, 체력과 목표를 첫 장면부터 지금 상태로 맞춘다
function cleanHUD() { hush(); radioTimer = noticeTimer = 0; for (const n of ['radio', 'notice']) $(n).classList.remove('on'); updateHUD(0); }
// 상단 목표. 첫 줄은 할 일, 둘째 줄은 남은 수. 할 일이 바뀔 때만 잠깐 강조한다
let goalNow = '';
function goal(t) {
  if (t === goalNow) return; const e = $('goal'), [head, left = ''] = t.split('\n'), fresh = head && head !== goalNow.split('\n')[0]; goalNow = t;
  e.hidden = !head; e.firstElementChild.textContent = head; e.lastElementChild.textContent = left; if (fresh) { e.classList.remove('new'); void e.offsetWidth; e.classList.add('new'); }
}
function setAim(v) { aimHeld = v; $('tAim').classList.toggle('on', v); $('tAim').textContent = v ? '해제' : '저격'; }
function setView() { const w = cw(); if (isTouch) { setAim(false); $('tAim').classList.toggle('ready', !!w.scope); if (w.scope && running && !G.fin && !store.get('tipAim', '')) { store.set('tipAim', '1'); notice('저격 버튼을 누르면 확대돼요', 2.6); } $('dots').innerHTML = slotList().map(i => `<i class="${i === G.slot[G.cur] ? 'on' : ''}"></i>`).join(''); } views.forEach((v, i) => v.visible = i === G.wi); $('gunName').textContent = w.name; $('gunType').textContent = TYPES[w.type]; $('gun').classList.toggle('slow', w.type === 'slow'); $('slots').innerHTML = slotList().map(i => `<i class="${i === G.slot[G.cur] ? 'on' : ''}"><b>${i + 1}</b>${CFG.weapons[slotAt(G.cur, i)].name}</i>`).join(''); }
function bossBar(b) { G.bar = b; $('boss').hidden = false; $('bossName').textContent = b.name; $('bossTip').textContent = b.tip; }
// 항만을 지킨 뒤 바다 위 공장으로 이동
function toBoss() {
  radio('toBoss'); goal(''); after(3.6, () => $('fade').classList.add('on'));
  after(4.8, () => { port.reset(); G.world = 'rig'; setWorld('rig'); G.stage = 2; $('boss').hidden = true; G.bar = null; G.heroes.forEach(h => { h.hp = 100; h.down = h.tox = 0; }); for (const a of [bolts, shells, missiles, pickups]) { for (const e of a) { scene.remove(e.o); if (e.mark) scene.remove(e.mark); } a.length = 0; } player.pos.set(0, 0, 9.5); player.vel.set(0, 0, 0); player.yaw = player.pitch = 0; mate.o.position.set(3.6, 0, 5); checkpoint('rig'); });
  after(5.6, () => { $('fade').classList.remove('on'); notice('바다 위 공장', 2.2); }); after(8, () => boss.rise());
}

// 다음 판으로 이동. 화면이 어두운 동안 무대를 준비한다
function travel(n) {
  G.invul = 99; radio(SAY[n]); goal(''); store.set('check', n); introLoad(n); after(4.4, () => $('fade').classList.add('on'));
  after(5.6, async () => {
    const g = G; ahead(n); await Promise.race([VO.done, new Promise(r => setTimeout(r, 4000))]); while (g === G && !running) await new Promise(r => setTimeout(r, 200)); if (g !== G) return; running = false; const film = intro(n); early(n); await film; if (g !== G) return; if (audio.music) audio.music.gain.value = .28; relock();
    if (!acts[n]) $('wait').hidden = false; const play = () => { last = performance.now(); running = true; relock(); }; try { await readyStage(n); if (g === G) play(); } catch (e) { if (g === G) play(); console.error(e); $('wait').hidden = true; $('fade').classList.remove('on'); if (g === G) { G.over = true; finish('다음 판을 불러오지 못했어요', '인터넷 연결을 확인한 뒤 이어서 출격해 주세요.'); } return; }
    $('wait').hidden = true; if (g !== G) return; if (G.cine) endUlt();
    timers.length = 0; for (const a of [drones, bolts, shells, missiles, pickups, waves]) { for (const e of a) { scene.remove(e.o); if (e.mark) scene.remove(e.mark); } a.length = 0; }
    for (const k in acts) acts[k].reset(); boss.reset(); FX.slow = 1; G.world = WHERE[n] || n; G.stage = 0; G.said = new Set(G.ultReady ? ['ult'] : []); setWorld(G.world); $('boss').hidden = true; G.bar = null; G.heroes.forEach(h => { h.hp = 100; h.down = h.tox = 0; });
    place(); player.vel.set(0, 0, 0); player.yaw = 0; player.pitch = Math.atan(slope); mate.o.position.set(player.pos.x + 3.6, 0, player.pos.z - 4.5); act.start(n); cleanHUD(); G.invul = 3; last = performance.now();
    after(.6, () => { $('fade').classList.remove('on'); notice(STAGES[n], 2); });
  });
}
// 같은 판 안에서 다음 무대로 걸어 들어간다(숲길 → 큰 숲). 체력은 조금 채워 준다
function enter(cp) {
  const g = G; G.invul = 9; goal(''); $('fade').classList.add('on');
  after(1.1, () => { if (g !== G || G.over) return; if (G.cine) endUlt(); timers.length = 0; for (const a of [bolts, shells, missiles, pickups, waves]) { for (const e of a) { scene.remove(e.o); if (e.mark) scene.remove(e.mark); } a.length = 0; } act.reset(); G.world = WHERE[cp]; setWorld(G.world); G.heroes.forEach(h => { h.tox = 0; if (!h.down) h.hp = Math.min(100, h.hp + 40); }); place(); player.vel.set(0, 0, 0); player.yaw = 0; player.pitch = Math.atan(slope); mate.o.position.set(player.pos.x + 3.6, 0, player.pos.z - 4.5); act.start(cp); G.invul = 2.5; after(.4, () => { $('fade').classList.remove('on'); notice(PLACES[cp], 2); }); });
}
// 승리 대사가 끝나면 엔딩을 보여 주고 결과 화면으로 간다
function ending(n = 'end') {
  G.over = G.win = true; goal(''); radio('win'); introLoad(n);
  after(4, async () => {
    const g = G; await Promise.race([VO.done, new Promise(r => setTimeout(r, 4000))]); while (g === G && !running) await new Promise(r => setTimeout(r, 200)); if (g !== G) return;
    running = false; await intro(n); if (g !== G) return; win(n);
  });
}

function swap(force) {
  if (!force && (G.cine || G.slay || finLock())) return false; const n = 1 - G.cur; if (G.heroes[n].down > 0) { if (!force) notice('동료가 아직 회복 중이에요', 1.2); return false; }
  G.cur = n; G.wi = slotAt(n, G.slot[n]); G.cool = .28; player.kick = .16; setView();
  const p = mate.o.position.clone(); mate.setHero(1 - n); if (force) mate.o.position.copy(player.pos).add(V3(1.5, 0, 1)); sfx('reload', .5, 1.5); return !!p;
}

function hurt(n, from) {
  if (G.over || G.invul > 0) return; const h = G.heroes[G.cur]; h.hp -= n * G.hurtK; h.safe = 0; const big = n >= 4; G.hurt = Math.min(1, (G.hurt || 0) + (big ? Math.max(.4, n * .025) : n * .025)); shake(n * .011); if (big && isTouch && navigator.userActivation?.hasBeenActive) try { navigator.vibrate(25); } catch {}   // 광선처럼 조금씩 이어지는 피해는 작게 표시
  if (from) { const a = Math.atan2(from.x - player.pos.x, from.z - player.pos.z) - player.yaw; $('threat').style.transform = `rotate(${Math.PI - a}rad)`; G.threat = 1; }
  if (h.hp <= 0) faint(h);
}
function faint(h) {
  const o = G.heroes[1]; if (G.fin && h !== o && !(o.down > 0)) { o.hp = 0; o.down = 14; h.hp = 60; h.tox = 0; G.invul = 2.2; FX.flash = .3; sfx('clang', 1.2, .7); return notice('해달이 몸을 던져 수달을 지켰어요!', 2.4); }   // 저격은 수달만 할 수 있으므로 한 번은 해달이 막아 준다
  if (G.fin) finRetry = { world: G.world, on: false };
  h.hp = h.tox = 0; h.down = 14; if (!G.fin && swap(true)) { G.invul = 1.5; notice(G.cur ? '수달이 쓰러졌어요. 해달 출동!' : '해달이 쓰러졌어요. 수달 출동!'); } else lose();
}
// 폭풍제왕의 초필살기: 피할 수 없다. 조종하던 캐릭터가 쓰러지고 동료가 이어받는다. 이미 혼자라면 쓰러뜨리지 않고 체력만 조금 남긴다(전멸은 없다). 쓰러진 캐릭터 번호, 없으면 -1
function smite(sec) {
  if (G.over || G.fin) return -1; const n = G.cur, h = G.heroes[n]; G.invul = Math.max(G.invul, 2.4); G.hurt = 1; h.safe = 0;
  if (G.heroes[1 - n].down > 0) { h.hp = Math.min(h.hp, 35); return -1; }
  h.hp = h.tox = 0; h.down = sec; swap(true); return n;
}
// 지네 독: 맞은 캐릭터만 sec초 동안 1초에 체력의 pct%씩 닳는다(모두 15%). 다시 맞으면 더 세지지 않고 시간만 처음으로 돌아간다
const TOX = { sec: 5, pct: 3 };
function venom(from) {
  if (G.over || G.invul > 0) return; const h = G.heroes[G.cur], fresh = !(h.tox > 0); h.tox = fresh ? TOX.sec : TOX.sec - 1 + (h.tox % 1 || 1); h.safe = 0; shake(.2); sfx('splash', .8, 1.5); if (fresh) notice('독에 걸렸어요!', 1.2);
  const a = Math.atan2(from.x - player.pos.x, from.z - player.pos.z) - player.yaw; $('threat').style.transform = `rotate(${Math.PI - a}rad)`; G.threat = 1;
}
function toxTick(h, i, dt) {
  const n = Math.ceil(h.tox); h.tox = Math.max(0, h.tox - dt); if (h.down > 0) { h.tox = 0; return; } if (Math.ceil(h.tox) >= n || G.over || G.fin || G.invul > 5) return;
  h.hp -= TOX.pct; h.safe = 0; if (i !== G.cur) { h.hp = Math.max(1, h.hp); return; } sfx('zap', .22, .6); if (h.hp <= 0) faint(h);
}
function gainUlt(n) { if (G.ultReady) return; G.ult += n * (cw().charge || 1); if (G.ult >= CFG.ultNeed) { G.ultReady = true; G.ult = CFG.ultNeed; radio('ult'); } }

/* ───────── 사격 ───────── */
const ray = new THREE.Ray(), tmp = V3(), tmp2 = V3(), tmp3 = V3();
function trace(o, d, max = 300, onlyWorld, skip) {
  ray.origin.copy(o); ray.direction.copy(d); let best = { t: max, type: null };
  for (const b of boxes) { const h = ray.intersectBox(b, tmp); if (h) { const t = h.distanceTo(o); if (t < best.t) best = { t, type: 'wall' }; } }
  if (d.y < 0) { const t = -o.y / d.y; if (t > 0 && t < best.t) { const x = o.x + d.x * t, z = o.z + d.z * t; if (onFloor(x, z)) best = { t, type: 'floor' }; } }
  if (!onlyWorld) {
    for (const e of drones) { if (skip && skip.has(e)) continue; const t = sphereHit(o, d, e.o.position, 1.15); if (t < best.t) best = { t, type: 'drone', e }; }
    if (act) for (const e of act.foes) { if (skip && skip.has(e)) continue; const h = e.hit ? e.hit(o, d) : { t: sphereHit(o, d, e.c, e.r) }; if (h.t < best.t) best = { t: h.t, core: h.crit, type: 'foe', e }; }
    if (boss.alive) { const h = boss.hit(o, d); if (h.t < best.t) best = { ...h, type: 'boss' }; }
  }
  best.p = o.clone().addScaledVector(d, best.t); return best;
}
function sphereHit(o, d, c, r) { tmp3.copy(c).sub(o); const b = tmp3.dot(d), q = tmp3.lengthSq() - b * b; if (b < 0 || q > r * r) return Infinity; return Math.max(0, b - Math.sqrt(r * r - q)); }
function hitMark(crit, kill) { const h = $('hit'); h.style.setProperty('--c', kill ? '#ff4a36' : crit ? '#ffb347' : '#fff'); G.hitT = kill ? .35 : .16; }

const isFoe = h => h.type === 'drone' || h.type === 'boss' || h.type === 'foe';
const COLORS = { bullet: 0xffb060, pellets: 0xffc27a, pierce: 0xffe0a0, shell: 0x6ff0e0, zap: 0x66e8ff, citrus: 0xffa030 };
function fire() {
  const w = cw(), big = w.type === 'slow'; if (G.cool > 0 || G.cds[G.wi] > G.t || G.over || G.cine || G.slay) return;
  G.cds[G.wi] = G.t + w.rate; G.shots++;
  const spread = w.kind === 'pellets' ? .003 : w.spread * lerp(1, w.scope ? 0 : .25, player.ads) * (1 + Math.hypot(player.vel.x, player.vel.z) * .08);
  const d = V3(rand(-1, 1) * spread, rand(-1, 1) * spread, -1).normalize(), o = camera.position.clone(); viewDir(d);
  if (isTouch) assist(o, d);
  const m = views[G.wi].userData.muzzle, mw = gunPivot.localToWorld(m.clone()), col = w.color || COLORS[w.kind];
  player.recoil += w.kick * lerp(1, .6, player.ads); player.kick = Math.min(.2, player.kick + (big ? .16 : .05)); FX.shake = Math.min(1, FX.shake + (big ? .24 : .05));
  muzzleFlash.position.copy(m); muzzleFlash.material.rotation = rand(6.28); muzzleFlash.scale.setScalar(big ? .5 : rand(.3, .46)); G.flashT = .05;
  muzzleFlash.material.color.set(col).multiplyScalar(big ? 1.5 : 2.4); muzzleLight.position.copy(m); muzzleLight.color.set(col);
  spark(mw, big ? 12 : 3, col, 6, .03, .2, d); puff(mw, .16, .5, 0x9a8580, 0, d.clone().multiplyScalar(1.5), 3, .2);
  if (w.shoot) return w.shoot({ o, d, mw, w });
  if (w.kind === 'bullet') { sfx('rifle', .5); const h = trace(o, d); tracer(mw, h.p, 0xffc070); if (isFoe(h)) G.hits++; impact(h, w.dmg, d); }
  else if (w.kind === 'pellets') {
    sfx('rifle', 1, .55); sfx('launcher', .6, 1.5); let any = false;
    for (let i = 0; i < w.pellets; i++) { const a = rand(6.28), k = Math.sqrt(Math.random()) * w.spread * lerp(1, .6, player.ads), e = d.clone().add(V3(Math.cos(a) * k, Math.sin(a) * k, 0).applyQuaternion(camera.quaternion)).normalize(), h = trace(o, e); if (i % 2) tracer(mw, h.p, 0xffd090, .025, .07); if (isFoe(h)) any = true; impact(h, w.dmg * clamp(1.3 - h.t / 32, .2, 1), e, i > 0, true); if (h.type === 'foe' && h.e.ground && !h.e.king && !h.e.fall && h.t < 14 && !(h.e.climb < 1)) h.e.o.position.addScaledVector(tmp.set(e.x, 0, e.z), .16); }
    if (any) G.hits++; surf(w, any);
  } else if (w.kind === 'pierce') {
    sfx('boom', .5, 2.4); sfx('rifle', 1, .5); if (G.fin) return finaleShot(mw, o, d); const skip = new Set(); let any = false, end = null; HIT.sniper = true; for (let i = 0; i < 4; i++) { const h = trace(o, d, 400, false, skip); end = h.p; if (isFoe(h)) any = true; impact(h, w.dmg, d); if (h.type !== 'drone' && h.type !== 'foe') break; skip.add(h.e); } HIT.sniper = false; tracer(mw, end, 0xffe6b0, .07, .22); if (any) G.hits++;
  } else if (w.kind === 'zap') {
    sfx('zap', .45, rand(.95, 1.1)); const h = trace(o, d, 120); arc(mw, h.p, 0x66e8ff, .06, .16); tracer(mw, h.p, 0x9ff4ff, .03, .12); light(h.p, 160, .2, 0x55dfff); if (isFoe(h)) G.hits++; impact(h, w.dmg, d); spark(h.p, 18, 0x66e8ff, 8, .09, .4);
    if (h.e) h.e.stun = Math.max(h.e.stun || 0, w.stun); if (isFoe(h) || h.type) { const done = new Set([h.e]); let from = h.p.clone(); for (let i = 0; i < w.chain; i++) { let best = 8.5, to = null; for (const e of [...drones, ...(act ? act.foes : [])]) { if (done.has(e) || e.dead || e.safe || e.type === 'barrel') continue; const q = (e.c || e.o.position).distanceTo(from); if (q < best) { best = q; to = e; } } if (!to) break; done.add(to); const p = (to.c || to.o.position).clone(); arc(from, p, 0x66e8ff, .05, .2); spark(p, 10, 0x66e8ff, 7, .08, .4); to.stun = Math.max(to.stun || 0, w.stun); if (to.type) act.damage(to, w.dmg * .6, true); else damageDrone(to, w.dmg * .6, true); from = p; } }
  } else {
    sfx('launcher', 1, w.kind === 'citrus' ? .8 : 1); const c = w.kind === 'citrus', s = c ? citrus(.17) : glow(0x3ff0dc, 1.1, 3); s.position.copy(mw); scene.add(s); const at = trace(o, d), v = at.p.clone().sub(mw).normalize().multiplyScalar(w.speed), goal = at.e && at.e.only === w.id ? at.t : isTouch && touch.target && touch.target.e && touch.target.e.only ? touch.target.d : 0; if (c) v.y += Math.max(3.4, 8.5 * goal / w.speed);   // 감귤로만 막는 목표는 멀어도 닿게 포물선을 높인다
    shells.push({ o: s, v, life: 4, dmg: w.dmg, r: w.splash, own: true, g: c ? 17 : 0, split: c ? 6 : 0, color: c ? 0xff9a2a : 0 });
  }
}
const fruitGeo = new THREE.SphereGeometry(1, 16, 12), fruitMat = new THREE.MeshStandardMaterial({ color: 0xff8a14, emissive: 0xff5a00, emissiveIntensity: .6, roughness: .5 });
const citrus = r => { const m = new THREE.Mesh(fruitGeo, fruitMat); m.scale.setScalar(r); return m; };
// 가장 가까운 적의 위치
// 특정 무기로만 부서지는 적(장수말벌집). HIT은 지금 터지는 것이 감귤 유탄인지 알려 준다
const HIT = { citrus: false, sniper: false }, proof = e => !!e.only && cw().id !== e.only;
// 동료가 노릴 적. 벌집은 플레이어 몫이라 다른 적이 없을 때만 쏜다
function nearest(p) { let best = Infinity, to = null; for (const e of drones) { const d = e.o.position.distanceTo(p); if (d < best) { best = d; to = e.o.position; } } if (act) { for (const e of act.foes) if (e.counted && !e.only && !(e.climb < .5)) { const d = e.c.distanceTo(p) + (e.kids ? 500 : 0); if (d < best) { best = d; to = e.c; } } if (!to && act.chief.alive && !act.chief.dying) to = act.chief.core; } return to || (boss.alive && !boss.dying ? boss.core : null); }
// 휴대폰 조준 도우미: 조준점이 가까운 적에게 살짝 따라붙고, 닿으면 자동으로 쏜다
const touch = { auto: store.get('auto', '1') === '1', target: null, hot: false, flick: 0, release: () => {} };
function aimSpots() {
  if (G.fin && !(rushOn() && !aimHeld)) return finOpen() ? G.fin.spots.filter(q => !q.done).map(q => ({ e: q, p: q.p, r: q.r, big: true, free: true })) : [];
  const out = drones.map(e => ({ e, p: e.o.position, r: 1.15 }));
  if (act) {
    for (const e of act.foes) if (!e.dead && !e.safe && !proof(e) && !(e.climb < .5) && (e.counted || e.type === 'ship' || e.type === 'tent')) out.push({ e, p: e.c, r: e.r });
    if (act.chief.alive && !act.chief.dying && !G.fin) out.push({ e: act.chief, p: act.chief.core, r: 2.2, big: true });
  }
  if (boss.alive && !boss.dying && !G.fin) out.push({ e: boss, p: boss.core, r: 3.4, big: true });
  return out;
}
/* 파도 산탄총: 물의 벽이 앞으로 밀려가며 부채꼴 안의 적을 때리고 밀어낸다 */
const surfs = [];
function makeSurf() {
  const A = 96, B = 14, pos = [], uv = [], idx = []; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { pos.push(0, 0, 0); uv.push(i / A * 2 - 1, j / B); }
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  // v는 0~.4가 뒤에 깔리는 물거품, .4~1이 앞으로 말리는 물의 벽
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { R: { value: 1 }, H: { value: 1 }, half_: { value: .9 }, t: { value: 0 }, a: { value: 1 } },
    vertexShader: `uniform float R,H,half_,t;varying vec2 u;varying float e;void main(){u=uv;float an=uv.x*half_;e=1.-smoothstep(.72,1.,abs(uv.x));float w=clamp((uv.y-.4)/.6,0.,1.),h=H*(.35+.65*e)*(1.+.11*sin(an*11.+t*9.)+.05*sin(an*23.-t*13.));
      float r=R-(1.-smoothstep(0.,.4,uv.y))*min(R*.6,4.)+(w*w*.9-sin(w*3.14)*.45)*H*.55;gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(an)*r,.05+sin(w*1.75)*h,-cos(an)*r,1.);}`,
    fragmentShader: `uniform float t,a,R;varying vec2 u;varying float e;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float w=clamp((u.y-.4)/.6,0.,1.);float k=n(vec2(u.x*22.,u.y*7.-t*7.))*.6+n(vec2(u.x*55.,u.y*16.-t*12.))*.4;float foam=smoothstep(.62,.95,w+k*.45-.12)+(1.-smoothstep(.0,.16,abs(u.y-.42)))*smoothstep(.35,.7,k);
      vec3 c=mix(vec3(.01,.16,.3),vec3(.05,.55,.72),w*.8+k*.35);c=mix(c,vec3(.85,1.05,1.12),clamp(foam,0.,1.));float back=1.-step(.4,u.y);float al=mix(.62+.3*foam,smoothstep(.45,.75,k)*u.y*2.2,back);gl_FragColor=vec4(c,clamp(al,0.,1.)*a*e);}` }));
  m.frustumCulled = false; m.visible = false; m.renderOrder = 3; scene.add(m); return { m, on: false, hit: new Set() };
}
function surf(w, hit) {
  const W = w.wave, s = surfs.find(x => !x.on) || surfs[0]; s.on = true; s.w = W; s.t = 0; s.R = .8; s.any = hit; s.hit.clear(); s.yaw = player.yaw; s.m.position.set(player.pos.x, player.pos.y, player.pos.z); s.m.rotation.y = s.yaw; s.m.visible = true; drawSurf(s);
  sfx('splash', 1, .75); after(.06, () => sfx('splash', .6, .5)); shake(.18);
}
function drawSurf(s) { const u = s.m.material.uniforms, k = s.R / s.w.r; u.R.value = s.R; u.half_.value = s.w.half; u.t.value = s.t; u.H.value = .7 + 2.3 * Math.sin(Math.min(1, k * 1.15) * 2.2); u.a.value = 1 - THREE.MathUtils.smoothstep(k, .72, 1); }
function updateSurfs(dt) {
  for (const s of surfs) {
    if (!s.on) continue; const W = s.w, o = s.m.position; s.t += dt; s.R += W.speed * dt; if (s.R >= W.r) { s.on = s.m.visible = false; continue; } drawSurf(s);
    const inside = p => { const x = p.x - o.x, z = p.z - o.z, d = Math.hypot(x, z), a = Math.atan2(-x, -z) - s.yaw; return Math.abs(p.y - o.y) < 6 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < W.half ? d : Infinity; };
    for (const e of [...drones, ...(act ? act.foes : [])]) {
      if (e.dead || e.safe || e.type === 'barrel' || e.type === 'kraken' || (act && e === act.chief.foe)) continue; const p = e.c || e.o.position, r = e.r || 1, d = inside(p); if (d - r > s.R) continue;
      const flat = Math.hypot(p.x - o.x, p.z - o.z) || 1, dx = (p.x - o.x) / flat, dz = (p.z - o.z) / flat;
      if (!s.hit.has(e)) { const eye = V3(o.x, o.y + 1.2, o.z), v = p.clone().sub(eye), l = v.length(); if (trace(eye, v.divideScalar(l || 1), l, true).type !== null) continue; s.hit.add(e); if (!s.any) { s.any = true; G.hits++; }
        spark(p, 12, 0x9fe8ff, 9, .12, .5); puff(p, 1.1, .5, 0xbfeaf5, 0, V3(dx * 5, 2.5, dz * 5), 2.4, .6); if (!e.king) e.stun = Math.max(e.stun || 0, .3); if (e.type) act.damage(e, W.dmg, true); else damageDrone(e, W.dmg, true); }
      // 물마루에 실려 함께 밀려난다
      else if (e.ground && !e.king && !e.dead && !e.fall && !(e.climb < 1) && s.R - d < 3) { const q = e.o.position, x = q.x + dx * W.speed * .55 * dt, z = q.z + dz * W.speed * .55 * dt; if (x > arena.x0 && x < arena.x1 && z > arena.z0 && z < arena.z1) { q.x = x; q.z = z; } }
    }
    for (const b of [...bolts, ...((act && act.orbs) || [])]) if (inside(b.o.position) < s.R) b.life = -1;   // 적의 탄도 쓸어 없앤다
    const n = isTouch ? 1 : 2; for (let i = 0; i < n; i++) { const a = s.yaw + rand(-W.half, W.half) * .9, p = V3(o.x - Math.sin(a) * s.R, o.y + rand(.6, 2.4), o.z - Math.cos(a) * s.R); puff(p, rand(.4, .8), .45, 0xd8f4fa, 0, V3(-Math.sin(a) * 7, 2, -Math.cos(a) * 7), 2, .4); spark(p, 2, 0xbff2ff, 6, .08, .45); }
  }
}
function touchAim(dt) {
  const w = cw(), o = camera.position, f = viewDir(V3(0, 0, -1)), was = touch.target && touch.target.e, near = [];
  touch.target = null; touch.hot = false; touch.flick = damp(touch.flick, 0, 10, dt); if (G.over) return; const zoomed = !!w.scope && player.ads > .5, magnet = zoomed ? G.fin ? .075 : .06 : CFG.touch.magnet, pull = zoomed ? G.fin ? .8 : .3 : CFG.touch.pull;
  for (const s of aimSpots()) { s.v = s.p.clone().sub(o); s.d = s.v.length(); s.v.divideScalar(s.d); s.a = s.v.angleTo(f); if (s.a < magnet && (s.big || s.d < w.range * 1.15)) near.push(s); }
  near.sort((a, b) => a.a - (a.e === was ? .05 : 0) - b.a + (b.e === was ? .05 : 0));
  const t = touch.target = near.find(s => s.free || trace(o, s.v, s.d, true).type === null) || null;
  if (t) {
    const size = Math.atan(t.r / t.d); touch.hot = t.a < size + (zoomed ? 0 : .03);
    if (t.a > size * .4) { const m = pull * (1 - t.a / magnet * .6) / (1 + touch.flick / 250) * dt, dy = Math.atan2(-t.v.x, -t.v.z) - player.yaw; player.yaw += clamp(Math.atan2(Math.sin(dy), Math.cos(dy)), -m, m); player.pitch = clamp(player.pitch + clamp(pitchTo(t.v) - player.pitch, -m, m), -1.35, 1.45); }
  }
  if (!touch.hot) { const h = trace(o, f); touch.hot = (h.type === 'boss' && !G.fin) || ((h.type === 'drone' || h.type === 'foe') && h.t < w.range * 1.15 && !h.e.safe && !proof(h.e) && (h.e.type !== 'barrel' || act.foes.some(e => e.counted && e.c.distanceTo(h.e.c) < 6))); }
  if (touch.auto && touch.hot && (!G.fin || rushOn() && !aimHeld)) { G.autoT = .3; fire(); }
}
function assist(o, d) { const t = touch.target; if (t && t.v.angleTo(d) < Math.atan(t.r / t.d) + .05) d.lerp(t.v, .85).normalize(); }
function impact(h, dmg, d, silent, mine) {
  if (!h.type) return; const back = d.clone().negate();
  if (h.type === 'drone') { spark(h.p, 8, 0xffa040, 8, .07, .4, back); if (!silent) { sfx('clang', .3, 1.4, h.p); } damageDrone(h.e, dmg, mine ?? !silent); }
  else if (h.type === 'foe') { const wet = world === 'port' && h.e.type !== 'trooper' && h.e.type !== 'ship' && h.e.type !== 'barrel'; spark(h.p, h.core ? 14 : 7, wet ? 0x55ffd8 : 0xffb060, 8, h.core ? .13 : .08, .4, back); if (wet) puff(h.p, .5, .4, 0x2f8f86, 0, back.clone().multiplyScalar(2), 2, .5); if (!silent) sfx(wet ? 'splash' : 'clang', .3, wet ? 2.4 : 1.3, h.p); act.damage(h.e, dmg * (h.core ? 2 : 1), mine ?? !silent, h.core, d); }
  else if (h.type === 'boss') { spark(h.p, h.core ? 14 : 7, h.core ? 0xff7a20 : 0xffc890, 11, h.core ? .2 : .13, .5, back); if (!silent && Math.random() < .6) sfx('clang', .5, h.core ? 1.3 : .85); boss.damage(dmg * (h.core ? 2.5 : .8), h.core, mine ?? !silent); }
  else { spark(h.p, 6, 0xffb060, 6, .05, .35, back); puff(h.p, .35, .6, 0x6b5752, 0, V3(0, .6, 0), 2.2, .35); }
}
function damageDrone(e, n, mine) {
  if (e.dead) return; e.hp -= n; e.jolt = .15; if (mine) { hitMark(false, e.hp <= 0); gainUlt(n); }
  if (e.hp <= 0) { e.dead = true; G.kills++; scene.remove(e.o); drones.splice(drones.indexOf(e), 1); explode(e.o.position, 2.2); if (Math.random() < .55) drop(e.o.position); if (world === 'rig' && G.stage < 2 && !drones.length && !G.wait) nextStage(); }
}
function blast(p, r, dmg, mine) { let any = false; if (act) for (const e of [...act.foes]) { if (e.dead) continue; const c = e.type === 'kraken' ? port.kraken.core : e.c, k = 1 - Math.max(0, c.distanceTo(p) - (e.r || 1)) / (r + .5); if (k > 0) { act.damage(e, dmg * Math.min(1, k + .3), mine); any = true; } } for (const e of [...drones]) { const k = 1 - e.o.position.distanceTo(p) / (r + 1); if (k > 0) { damageDrone(e, dmg * Math.min(1, k + .4), mine); any = true; } } return any; }

/* ───────── 합동 포격(초필살기) ─────────
   컷신 그림 → 둘이 등을 맞대고 힘을 모음 → 한 발을 함께 발사 → 명중. 그동안 적은 멈추고 플레이어는 다치지 않는다 */
const CINE = { pose: .95, fire: 2, hit: 2.6, end: 3.35 };
const bigFoe = () => boss.alive && !boss.dying ? boss : act && act.chief.alive && !act.chief.dying ? act.chief : null;
/* ───────── 마무리 저격: 왕의 체력이 바닥나면 저격 모드에서만 보이는 코어를 맞혀야 쓰러진다 ───────── */
// 왕마다 fin = { title, text, spots: [{ r: 판정 반지름(m), at: 위치를 돌려주는 함수 }], wait: 코어가 드러나기까지(초), begin }
const LAST = { tm: V3(), orb: V3(), wait: '마지막은 저격총으로!' };
const isFin = b => !!G && !!G.fin && G.fin.b === b;
function startFinale(b) {
  if (G.over) { b.hp = 1; return; } if (G.fin) return;
  const next = NEXT[G.world]; if (next) introLoad(next);   // 다음 판 인트로나 엔딩을 마무리 저격 때부터 미리 받는다
  b.hp = b.maxHp * .02; G.fin = { b, t: 0, big: 3.2, spots: b.fin.spots.map(f => ({ ...f, p: f.at().clone(), done: false })), armed: false, steer: false }; b.fin.begin();
  FX.flash = .4; shake(.8); sfx('roar', 1.7, .6); sfx('boom', 1.2, .6); $('radio').classList.remove('on'); $('notice').classList.remove('on'); radioTimer = noticeTimer = 0; hush();
  $('finTitle').textContent = b.fin.title; $('finText').textContent = b.fin.text; $('bossTip').textContent = '저격총으로만 쓰러뜨릴 수 있어요'; $('finish').hidden = !!b.fin.rush; $('finish').classList.add('big'); $('hud').classList.add('fin');
}
/* 총공격: 왕이 쓰러지기 직전, 그 판의 일반 적이 종류별로 모두 몰려온다. 시간이 지나면 다 함께 합동포격을 쏜다.
   first와 every는 합동포격까지의 시간(초), dmg는 합동포격 피해(쓰러뜨리지는 않는다), 왕마다 fin.hurt는 총공격 중 다른 공격의 피해 배율 */
const RUSH = { cut: .45, show: 4, first: [11, 16], every: [9, 12], warn: 2.4, dmg: [36, 20], low: 3 };
const easyAt = a => a[G.mode === 'easy' ? 1 : 0], rushOn = () => !!G.fin && !!G.fin.b.fin.rush && G.fin.t > RUSH.show;
const minions = () => [...drones.map(e => ({ e, p: e.o.position, fly: true })), ...(act ? act.foes.filter(e => e.counted && !e.dead).map(e => ({ e, p: e.c })) : [])];
let rushOrb = null, finRetry = null;
// 왕과 플레이어 사이의 자리
const rally = (lo = 10, hi = 16) => { const c = G.fin.b.core, a = Math.atan2(c.x - player.pos.x, c.z - player.pos.z) + rand(-1.1, 1.1), d = rand(lo, hi), p = V3(clamp(player.pos.x + Math.sin(a) * d, arena.x0 + 2, arena.x1 - 2), 0, clamp(player.pos.z + Math.cos(a) * d, arena.z0 + 2, arena.z1 - 2)); collide(p, 1.4, 0); return p; };
function callRush(F, n) { let i = 0; for (let k = 0; k < n; k++) for (const f of F.b.fin.rush) after(i++ * .09, () => { if (G.fin === F) f(rally); }); }
function updateRush(F, dt) {
  if (!F.call) { if (F.t < RUSH.cut) return; F.call = true; F.total = F.b.fin.rush.length * (G.mode === 'easy' ? 2 : 3); if (F.b.fin.host) F.b.fin.host(); callRush(F, F.total / F.b.fin.rush.length); $('rushImg').src = rushArt(G.world); $('rush').hidden = false; $('hud').classList.add('rush'); after(.25, () => speak('rush')); sfx('roar', 1.2, 1.5); sfx('screech', .8, .8); sfx('whoosh', 1.3, .7); after(.5, () => { sfx('step', 1.4, .6); shake(.5); }); }
  if (F.t < RUSH.show) return;
  if (!F.go) { F.go = true; $('rush').hidden = true; $('hud').classList.remove('rush'); $('finish').hidden = false; F.big = 2.2; F.volley = easyAt(RUSH.first); F.span = F.volley; F.refill = F.t + 5; G.hurtK *= F.b.fin.hurt * (isTouch ? 1.7 : 1); $('rushBar').hidden = false; if (!rushOrb) { rushOrb = glow(0xff4a1a, 1, 3); scene.add(rushOrb); } }
  const all = minions(), n = all.length; if (n < RUSH.low && F.t > F.refill) { F.refill = F.t + 7; callRush(F, 1); notice('적이 더 몰려와요! 왕의 코어를 노리세요!', 1.8); }
  F.volley -= dt; const hot = F.volley < RUSH.warn && n > 0, c = F.b.core, at = LAST.orb.set(lerp(player.pos.x, c.x, .4), 12, lerp(player.pos.z, c.z, .4));
  $('rushBar').classList.toggle('hot', hot); setT2($('rushText'), hot ? '지금이에요! 왕의 코어를 쏘세요!' : `적의 합동포격까지 ${Math.max(0, Math.ceil(F.volley))}초`); $('rushFill').style.transform = `scaleX(${clamp(F.volley / F.span, 0, 1)})`;
  rushOrb.visible = hot; if (hot) {
    if (!F.warned) { F.warned = true; sfx('laser', 1, .6); sfx('screech', .7, .7); }
    const k = 1 - F.volley / RUSH.warn; rushOrb.position.copy(at); rushOrb.scale.setScalar(2 + k * 8 + Math.sin(G.t * 40) * .5); for (const m of all) if (rand() < dt * 9) { tracer(m.p, at, 0xff6a28, .05 + k * .07, .16); spark(m.p, 2, 0xff8a40, 4, .1, .3); }
  }
  if (F.volley > 0) return; F.volley = F.span = easyAt(RUSH.every); F.warned = false; if (!n) return;
  // 합동포격 명중. 적이 줄었으면 그만큼 약하고, 이것만으로는 쓰러지지 않는다
  const to = V3(player.pos.x, player.pos.y + .3, player.pos.z), h = G.heroes[G.cur]; for (let i = 0; i < 6; i++) tracer(at, to.clone().add(V3(rand(-3, 3), 0, rand(-3, 3))), i % 2 ? 0xffb050 : 0xff4a1a, rand(.15, .4), .4); for (let i = 0; i < 5; i++) after(i * .06, () => explode(to.clone().add(V3(rand(-5, 5), 0, rand(-5, 5))), rand(2, 4), 0xff6a20, i % 2));
  ring(V3(to.x, .15, to.z), 14, .7, 0xff6a28); shake(1); FX.flash = .25; sfx('boom', 1.8, .6); if (G.invul <= 0) { h.hp = Math.max(Math.min(h.hp, 8), h.hp - easyAt(RUSH.dmg) * clamp(n / F.total, .35, 1)); h.safe = 0; G.hurt = 1; } notice('합동포격을 맞았어요! 어서 왕의 코어를 쏘세요!', 1.8);
}
const rushArt = w => `assets/rush/${w}.jpg?v=40`;
function endFinale() { $('hud').classList.remove('rush'); $('rush').hidden = $('rushBar').hidden = true; if (rushOrb) rushOrb.visible = false; $('finish').hidden = $('cores').hidden = $('corePtr').hidden = true; $('tAim').classList.remove('call'); $('hud').classList.remove('fin'); }
const finOpen = () => { const F = G.fin; return F && F.armed && F.t > Math.max(F.b.fin.wait || 1.2, F.b.fin.rush ? RUSH.show : 0); };
function updateFinale(dt, raw) {
  const F = G.fin; if (!F) return; F.t += dt; F.big -= raw; const rush = F.b.fin.rush; if (!rush || F.t < RUSH.show) G.invul = Math.max(G.invul || 0, .6);
  // 남은 적과 탄을 치우고, 수달에게 저격총을 쥐여 준다
  if (!rush || !F.armed) {
    for (const d of [...drones]) damageDrone(d, 999); if (act) { for (const e of [...act.foes]) if (e.counted && !e.dead) act.damage(e, 9999, false); for (const o of act.orbs) o.life = -1; } for (const o of bolts) o.life = -1;
    for (const a of [missiles, waves]) { for (const e of a) { scene.remove(e.o); if (e.mark) scene.remove(e.mark); } a.length = 0; }
  }
  if (!F.armed) { F.armed = true; const h = G.heroes[0]; if (h.down > 0) { h.down = 0; h.hp = 60; } if (rush) for (const x of G.heroes) if (!x.down) x.hp = Math.max(x.hp, 80); if (G.cur) swap(true); G.slot[0] = 2; G.wi = 2; G.cool = .3; setView(); }
  if (rush) updateRush(F, dt); if (G.fin !== F) return;
  F.spots.forEach(q => q.p.copy(q.at())); const open = finOpen(), left = F.spots.filter(q => !q.done), sc = !!G.scoped && open; FX.slow = sc ? rush ? .5 : .4 : 1;
  // 확대를 시작하면 가장 가까운 코어 쪽으로 시선을 돌려 준다. 마지막 조준은 직접 한다
  const eye = camera.position, off = q => { const v = LAST.tm.copy(q.p).sub(eye).normalize(), y = Math.atan2(-v.x, -v.z) - player.yaw; return [Math.atan2(Math.sin(y), Math.cos(y)), Math.asin(clamp(v.y, -1, 1)) - player.pitch]; };
  const near = left.map(q => ({ q, o: off(q) })).sort((a, b) => Math.hypot(...a.o) - Math.hypot(...b.o))[0];
  if (!aimHeld) { F.steer = true; F.to = null; } else if (F.steer && near && open) { if (!F.to || F.to.done) F.to = near.q; const [y, x] = off(F.to); if (Math.hypot(y, x) < .06) F.steer = false; else { const k = 1 - Math.exp(-9 * raw); player.yaw += y * k; player.pitch = clamp(player.pitch + x * k, -1.35, 1.45); } }
  // 코어 표시: 저격경 안에 있으면 빛나는 코어, 밖이면 가장자리 화살표
  const R = Math.min(VIEW.w, VIEW.h) * .41, marks = $('cores').children; let seen = false; $('cores').hidden = !sc;
  F.spots.forEach((q, i) => { const m = marks[i], v = LAST.tm.copy(q.p).project(camera), x = v.x * VIEW.w / 2, y = -v.y * VIEW.h / 2, ok = sc && !q.done && v.z < 1 && Math.hypot(x, y) < R; m.hidden = !ok; if (ok) { seen = true; const d = q.r * 1.25 * VIEW.h / (2 * Math.tan(camera.fov * Math.PI / 360) * q.p.distanceTo(eye)); m.style.width = m.style.height = d + 'px'; m.style.transform = `translate(${x - d / 2}px,${y - d / 2}px)`; } });
  for (let i = F.spots.length; i < marks.length; i++) marks[i].hidden = true;
  const ptr = $('corePtr'); ptr.hidden = !sc || seen || !near; if (!ptr.hidden) { const a = Math.atan2(-near.o[1], -near.o[0]); ptr.style.transform = `translate(${Math.cos(a) * R * .6}px,${Math.sin(a) * R * .6}px) rotate(${a}rad)`; }
  $('finish').classList.toggle('big', F.big > 0 && !G.scoped); $('tAim').classList.toggle('call', open && !aimHeld);
  setT2($('finHint'), (F.spots.length > 1 && left.length === 1 ? '한 발 남았어요! ' : '') + (!sc ? (isTouch ? '저격 버튼을 누르면 코어가 보여요' : '오른쪽 버튼을 누르고 있으면 코어가 보여요') : isTouch ? '코어를 겨누고 포격 버튼으로 발사!' : '코어를 겨누고 왼쪽 클릭으로 발사!'));
}
// 저격총 한 발이 코어를 맞혔는지. 나무나 바위에 막히지 않는다
function finaleShot(mw, o, d) {
  const F = G.fin, far = o.clone().addScaledVector(d, 120); if (!finOpen()) return tracer(mw, far, 0xffe6b0, .07, .22); G.cds[2] = G.t + .3;
  const small = () => { if (!F.b.fin.rush) return false; const h = trace(o, d, 120), e = h.e; if (!(h.type === 'drone' || h.type === 'foe' && e.counted)) return false; tracer(mw, h.p, 0xffe6b0, .07, .22); G.hits++; spark(h.p, 24, 0xffc060, 10, .13, .6); if (h.type === 'drone') damageDrone(e, 9999, true); else act.damage(e, 9999, true, h.core, d); return true; };
  if (!G.scoped) { if (small()) return; tracer(mw, far, 0xffe6b0, .07, .22); return notice('저격 모드에서만 코어를 맞힐 수 있어요', 1.6); }
  const q = F.spots.filter(x => !x.done).map(x => ({ x, t: sphereHit(o, d, x.p, x.r) })).filter(x => x.t < Infinity).sort((a, b) => a.t - b.t)[0];
  if (!q && small()) return; if (!q) { tracer(mw, far, 0xffe6b0, .07, .22); return notice('빗나갔어요! 침착하게 다시 한 발', 1.3); }
  const p = q.x.p.clone(); q.x.done = true; G.hits++; hitMark(true, true);
  if (F.spots.every(x => x.done)) return startSlay(F, mw, p);
  tracer(mw, p, 0xfff0c0, .16, .4); FX.flash = .6; shake(.9); explode(p, 7, 0xffa030); ring(p, 16, .7, 0xffd070); spark(p, 90, 0xffc050, 22, .3, 1.1); sfx('boom', 1.6, .7); sfx('clang', 1.2, .6); F.steer = true; sfx('roar', 1.4, .8); notice('한 발 명중! 남은 코어도 노리세요', 1.8);
}
/* 격파 장면: 총알을 따라 날아가 코어를 꿰뚫고, 멈칫한 뒤 왕이 터지는 모습을 돌아가며 비춘다 */
// aim은 총알을 옆에서 비추는 시간, hit은 명중, stop은 명중 뒤 멈칫하는 시간(초)
const SLAY = { aim: .65, hit: 1.5, stop: .2 };
let slug = null;
function makeSlug() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xffc860, metalness: .9, roughness: .25, emissive: 0xff8a20, emissiveIntensity: .7 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .34, 14).rotateX(Math.PI / 2), m), tip = new THREE.Mesh(new THREE.ConeGeometry(.09, .3, 14).rotateX(Math.PI / 2), m); tip.position.z = .32; g.add(body, tip);
  g.halo = glow(0xffb040, 1.3, 2); g.halo.position.z = -.2; g.add(g.halo); g.visible = false; scene.add(g); return g;
}
function startSlay(F, mw, to) {
  const d = to.clone().sub(mw), len = d.length(); d.divideScalar(len); const back = trace(to, d.clone().negate(), len, true).t, run = clamp(Math.min(len, back - 1.5), 12, len);
  if (F.go) G.hurtK /= F.b.fin.hurt * (isTouch ? 1.7 : 1); G.fin = null; endFinale(); if (isTouch) setAim(false); else aimHeld = false; fireHeld = false; FX.slow = 1;
  G.slay = { b: F.b, t: 0, step: 0, d, to, from: to.clone().addScaledVector(d, -run), run, all: F.spots.map(x => x.p.clone()), side: rand() < .5 ? -1 : 1, star: glow(0xffffff, 1, 3) }; G.slay.star.visible = false; scene.add(G.slay.star);
  gunPivot.visible = false; setThermal(false); $('hud').classList.remove('scoped'); G.scoped = false; player.ads = 0; document.body.classList.add('cine', 'slay'); $('speed').hidden = false; slug.visible = true; slug.lookAt(slug.position.clone().add(d));
  FX.flash = .5; sfx('boom', 1.1, 1.5); sfx('laser', 1, .5); try { navigator.vibrate && navigator.vibrate(40); } catch {}
}
function endSlay() { if (slug) slug.visible = false; document.body.classList.remove('slay'); $('speed').hidden = $('slain').hidden = true; if (G && G.slay) { scene.remove(G.slay.star); G.slay.star.material.dispose(); G.slay = null; document.body.classList.remove('cine'); gunPivot.visible = true; player.vel.set(0, 0, 0); } }
function slayHit(c) {
  const p = c.to; slug.visible = false; $('speed').hidden = true; c.star.visible = true; c.star.position.copy(p); FX.flash = .3; shake(1); sfx('boom', 2, .45); sfx('clang', 1.6, .45); sfx('zap', 1.3, .5); try { navigator.vibrate && navigator.vibrate([60, 40, 220]); } catch {}
  // 코어에서 사방으로 터져 나가는 빛줄기
  for (let i = 0; i < 18; i++) { const v = V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); tracer(p, p.clone().addScaledVector(v, rand(18, 42)), i % 3 ? 0xffc050 : 0x9fdcff, rand(.12, .4), rand(.5, 1)); }
  tracer(p, p.clone().addScaledVector(c.d, 90), 0xffffff, 1.1, .7); spark(p, 120, 0xffd060, 30, .34, 1.4, c.d); spark(p, 70, 0x9fdcff, 20, .26, 1.2);
  for (let i = 0; i < c.all.length; i++) for (let k = i + 1; k < c.all.length; k++) for (let n = 0; n < 4; n++) arc(c.all[i], c.all[k], 0xffe0a0, .25, .6);
}
function slayBurst(c) {
  const p = c.to; c.b.die(); for (const e of [...drones]) damageDrone(e, 9999); if (act) for (const e of [...act.foes]) if (e.counted && !e.dead) act.damage(e, 9999, false); FX.slow = .3; FX.flash = .5; c.hold = .5; shake(1); sfx('boom', 1.9, .6); sfx('roar', 1.8, .5);
  c.all.forEach((q, i) => after(i * .1, () => explode(q, 11, 0xffa030))); [0xffd070, 0x8fd0ff, 0xff7a30].forEach((col, i) => after(i * .12, () => { ring(p, 34 - i * 6, 1, col); ring(V3(p.x, .2, p.z), 48 - i * 8, 1.3, col); }));
  for (let i = 0; i < 12; i++) after(.1 + i * .06, () => explode(p.clone().add(V3(rand(-7, 7), rand(-5, 6), rand(-4, 4))), rand(3, 6), i % 2 ? 0xff8a28 : 0xffd060, i % 3));
  $('slainName').textContent = c.b.name;
}
function stepSlay(raw) {
  const c = G.slay, S = SLAY, p = slug.position, right = V3(-c.d.z, 0, c.d.x).normalize().multiplyScalar(c.side), eye = V3(), at = V3(); c.t += raw; const t = c.t; let fov = 60, dt = raw;
  G.invul = Math.max(G.invul || 0, 1);
  if (t < S.hit) {
    // 처음엔 총알 옆에 바짝 붙었다가, 뒤로 돌아가 함께 날아간다
    const k = clamp((t - S.aim) / (S.hit - S.aim), 0, 1), slow = Math.min(t, S.aim) / S.aim * .06, u = slow + (1 - slow) * k * k * (3 - 2 * k), was = p.clone(); p.copy(c.from).addScaledVector(c.d, c.run * u); slug.rotateZ(raw * 26); if (c.t > raw * 1.5) { const a = t * 30; for (const s of [0, Math.PI]) tracer(was.clone().addScaledVector(right, Math.cos(a + s) * .16).add(V3(0, Math.sin(a + s) * .16, 0)), p.clone().addScaledVector(right, Math.cos(a + s + .5) * .16).add(V3(0, Math.sin(a + s + .5) * .16, 0)), s ? 0x6fc8ff : 0xffc050, .035 + k * .09, .45); spark(p, 2, 0xffd080, 2.5, .05, .4, c.d.clone().negate()); }
    const q = inOut((t - S.aim * .75) / .45); eye.copy(p).addScaledVector(c.d, lerp(1.5 - t * .5, -2.6, q)).addScaledVector(right, lerp(1.15, .5, q)); eye.y += lerp(.22, .55, q); at.copy(p).addScaledVector(c.d, lerp(0, 7, q)); fov = lerp(40, 88, inOut((t - S.aim * .75) / .7)); $('speed').style.opacity = k; FX.shake = Math.max(FX.shake, k * .3);
    if (c.step === 0 && t > S.aim) { c.step = 1; sfx('whoosh', 1.7, .55); sfx('screech', .5, 1.4); }
  } else {
    if (c.step < 2) { c.step = 2; slayHit(c); }
    const h = t - S.hit; if (h < S.stop) dt = raw * .12; else if (c.step === 2) { c.step = 3; slayBurst(c); }
    const g = h < S.stop ? h / S.stop : Math.max(0, 1 - (h - S.stop) / .7); c.star.scale.setScalar(3 + g * 13); c.star.material.opacity = Math.min(1, g * 1.4);
    const wide = c.b.fin.wide, m = inOut((h - .1) / .9), a = Math.atan2(-c.d.x, -c.d.z) + c.side * lerp(.1, .55, clamp(h / 6, 0, 1)), D = lerp(wide * .42, wide, m) + h * .8; const v = V3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(D); eye.copy(c.to).add(v); eye.y = Math.max(lerp(c.to.y, c.to.y * .55 + 2, m), 1.6);
    const l = eye.distanceTo(c.to), w = trace(c.to, eye.clone().sub(c.to).divideScalar(l), l, true); if (w.type) eye.copy(c.to).lerp(w.p, .92); at.copy(c.to).lerp(c.b.core, m * .7); fov = lerp(74, 62, m);
  }
  if (c.step === 3) { if (c.hold > 0 && (c.hold -= raw) <= 0) $('slain').hidden = false; dt = raw * FX.slow; G.t += dt; runTimers(dt); if (!G.slay) return; if (act) act.update(dt); boss.update(dt); }
  const j = FX.shake ** 2 * opt.shake * (t < S.hit ? .05 : .5); camera.position.copy(eye).add(V3(rand(-j, j), rand(-j, j), rand(-j, j))); camera.up.set(0, 1, 0); camera.lookAt(at); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(true); muzzleFlash.material.opacity = 0; muzzleLight.intensity = 0; updateFX(dt); FX.flash = Math.max(0, FX.flash - Math.max(0, raw - dt) * 2.6);   // 섬광은 슬로모션과 상관없이 바로 걷힌다
  if (c.b.dying > c.b.fin.blast + .7 || t > 14) endSlay();
}
const finLock = () => { if (!G.fin) return false; notice(LAST.wait, 1.2); return true; };
function ult() {
  if (!G.ultReady || G.over || G.cine || G.slay || finLock()) return; const big = bigFoe(), at = big ? big.core : nearest(player.pos); if (!at) return notice('목표가 나타나면 쏠 수 있어요', 1.4);
  G.ultReady = false; G.ult = 0; const base = V3(player.pos.x, act && act.fly ? player.pos.y : groundAt(player.pos.x, player.pos.z, player.pos.y), player.pos.z), to = at.clone(), Y = Math.atan2(to.x - base.x, to.z - base.z), m = mate.o;
  const room = x => trace(V3(base.x, base.y + 1.3, base.z), V3(x * 2, .8, -4.6).normalize().applyAxisAngle(V3(0, 1, 0), Y), 6, true).t;
  const c = G.cine = { t: 0, side: room(-1) > room(1) ? -1 : 1, big, to, base, Y, back: m.position.clone(), step: 0, hid: [], orbs: [glow(0xffffff, 1, 3), glow(0x3fb4ff, 1, 3), glow(0xff5f9a, 1, 3)] }; c.orbs.forEach(o => { o.visible = false; scene.add(o); });
  for (const e of [...(act ? act.foes : []), ...drones]) if (e.o && e.o.visible && !(act && e === act.chief.foe) && e.type !== 'tent' && e.o.position.distanceTo(base) < 7) { e.o.visible = false; c.hid.push(e.o); for (const g of e.segs || []) { g.visible = false; c.hid.push(g); } }
  c.marks = missiles.flatMap(e => [e.mark, e.o]); c.marks.forEach(o => o.visible = false);
  m.position.copy(base); m.rotation.y = Y; m.visible = true; mate.pose(true); gunPivot.visible = false; setThermal(false); $('hud').classList.remove('scoped'); G.scoped = false; document.body.classList.add('cine'); $('threat').style.opacity = 0;
  sfx('laser', 1.1, .75); sfx('whoosh', 1.2, .8); FX.flash = .5;
}
function endUlt() { const c = G.cine; G.cine = null; c.orbs.forEach(o => { scene.remove(o); o.material.dispose(); }); c.hid.concat(c.marks).forEach(o => o.visible = true); mate.pose(false); mate.o.position.copy(c.back); gunPivot.visible = true; document.body.classList.remove('cine'); $('cutin').hidden = true; G.invul = Math.max(G.invul || 0, 1.2); player.vel.set(0, 0, 0); }
const inOut = k => (k = clamp(k, 0, 1)) * k * (3 - 2 * k), cineAt = V3(), cineLook = V3();
function stepUlt(dt) {
  const c = G.cine; c.t += dt; const t = c.t, F = CINE, cut = $('cutin'), local = (v, x, y, z) => v.set(x, y, z).applyAxisAngle(V3(0, 1, 0), c.Y).add(c.base);
  // 1) 컷신 그림이 옆에서 밀려 들어왔다가 빠져나감
  cut.hidden = t > F.pose; if (!cut.hidden) { const i = 1 - (1 - Math.min(1, t / .2)) ** 3, o = Math.max(0, (t - F.pose + .16) / .16) ** 2; cut.style.setProperty('--x', `${(1 - i) * -110 + o * 110}%`); cut.style.setProperty('--s', 1.06 + t * .06); }
  // 2) 자세: 등을 맞대고 총을 치켜든 뒤, 함께 내려 겨눈다
  const up = inOut((t - .5) / .45), aim = inOut((t - F.fire + .28) / .2), kick = t > F.fire ? Math.exp(-(t - F.fire) * 5) : 0, jump = Math.sin(clamp((t - F.fire + .5) / .36, 0, 1) * Math.PI);
  mate.kinds.forEach((k, i) => {
    const s = i ? 1 : -1, turn = lerp(.75, 0, aim), spin = inOut((t - F.pose + .1) / .4) * Math.PI * 2 * s; k.g.position.set(s * lerp(.5, .72, aim), jump * .55, -kick * .45); k.g.rotation.set(lerp(-.1 * up, .12, aim) - kick * .3, s * turn + spin, 0);
    k.raise(lerp(-1.15 * up, 0, aim) - kick * .35, lerp(-.12, .1, aim));
    const q = k.g.localToWorld(V3(0, 1, 1.1)), col = i ? 0xff5f9a : 0x3fb4ff; if (t < F.fire) for (let n = 0; n < 2; n++) if (rand() < dt * 45) { const a = rand(6.28), r = rand(.8, 1.7), y = rand(0, 2.2), v = V3(Math.sin(a) * r, y, Math.cos(a) * r).add(k.g.getWorldPosition(V3())); spark(v, 1, col, .6, .11, .5, q.clone().sub(v).multiplyScalar(2.6)); }
  });
  if (c.step === 0 && t > F.pose) { c.step = 1; sfx('screech', .35, .6); sfx('laser', 1.2, 1.15); ring(c.base.clone().setY(c.base.y + .1), 5, .6, 0x66c8ff); ring(c.base.clone().setY(c.base.y + .15), 3.6, .7, 0xff7fb0); }
  const [core, blue, pink] = c.orbs, from = local(V3(), 0, 1.35, 1.55);
  if (t < F.fire) { const g = inOut((t - F.pose) / (F.fire - F.pose)); c.orbs.forEach(o => o.visible = g > .02); core.position.copy(local(cineAt, 0, lerp(2.75, 1.35, aim), lerp(0, 1.75, aim))); core.scale.setScalar(g * .95 + Math.sin(t * 60) * .06); [blue, pink].forEach((o, i) => { const a = t * 15 + i * Math.PI, r = lerp(1.1, .4, g); o.position.copy(core.position).add(V3(Math.cos(a) * r, Math.sin(a) * r, 0).applyAxisAngle(V3(0, 1, 0), c.Y)); o.scale.setScalar(.4 + g * .4); }); FX.shake = Math.max(FX.shake, g * .32); }
  // 3) 발사: 파랑과 분홍이 꼬인 거대한 포탄 한 발
  if (c.step === 1 && t > F.fire) { c.step = 2; sfx('boom', 1.5, .8); sfx('launcher', 1.6, .55); sfx('roar', .8, 1.7); FX.flash = .45; shake(1); light(from, 500, .4, 0xbfe0ff); spark(from, 60, 0x8fd0ff, 14, .14, .7); spark(from, 50, 0xff8fc0, 12, .14, .7); for (let i = 0; i < 7; i++) puff(c.base.clone().add(V3(rand(-1.6, 1.6), .3, rand(-1.6, 1.6))), 2, .9, 0x9a8f8a, 0, V3(rand(-3, 3), 1, rand(-3, 3)), 2.2, .5); c.hid.forEach(o => o.visible = true); c.hid = []; }
  if (t > F.fire && t < F.hit) { const k = ((t - F.fire) / (F.hit - F.fire)) ** 1.6, d = from.distanceTo(c.to), prev = core.position.clone(); core.position.copy(from).lerp(c.to, k); core.position.y += Math.sin(k * Math.PI) * Math.min(5, d * .1); core.scale.setScalar(4 + k * 3); [blue, pink].forEach((o, i) => { const a = t * 34 + i * Math.PI, w = V3(Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0).applyAxisAngle(V3(0, 1, 0), c.Y), was = o.position.clone(), a2 = a - dt * 17, mid = prev.clone().lerp(core.position, .5).add(V3(Math.cos(a2) * 1.75, Math.sin(a2) * 1.75, 0).applyAxisAngle(V3(0, 1, 0), c.Y)); o.position.copy(core.position).add(w); o.scale.setScalar(4); tracer(was, mid, i ? 0xff5f9a : 0x3fb4ff, .4, .3); tracer(mid, o.position, i ? 0xff5f9a : 0x3fb4ff, .4, .3); }); if (prev.distanceTo(from) > .5) tracer(prev, core.position, 0xffffff, .8, .3); spark(core.position, 5, rand() < .5 ? 0x6fc8ff : 0xff7fb0, 5, .22, .7); }
  // 4) 명중
  if (c.step === 2 && t >= F.hit) { c.step = 3; c.orbs.forEach(o => o.visible = false); ultHit(c); }
  // 카메라: 앞에서 낮게 돌다가, 쏘는 순간 뒤로 넘어가 포탄을 따라 본다
  const eye = V3(); if (t < F.fire - .12) { const k = inOut(t / F.fire), a = lerp(-.75, .55, k), d = lerp(5, 4.1, k); local(eye, Math.sin(a) * d, lerp(.5, 1.15, k), Math.cos(a) * d); local(cineLook, 0, lerp(1.12, 1.5, up) + jump * .2, 0); } else { const k = clamp((t - F.fire + .12) / 1.2, 0, 1); local(eye, c.side * lerp(1.7, 2.1, k), 2 + k * .4, -4.4 - k); const L = t < F.fire ? from : t < F.hit ? core.position : c.to, far = Math.max(1, L.distanceTo(from)); cineLook.copy(from).addScaledVector(L.clone().sub(from).divideScalar(far), 9).lerp(from, .3); }
  const head = local(cineAt, 0, 1.3, 0).clone(), d = eye.clone().sub(head), l = d.length(), h = trace(head, d.normalize(), l + .4, true); if (h.type) eye.copy(head).addScaledVector(d, Math.max(1.2, h.t - .4)); eye.y = Math.max(eye.y, c.base.y + .3);
  const q = FX.shake ** 2 * opt.shake * .35; camera.position.copy(eye).add(V3(rand(-q, q), rand(-q, q), rand(-q, q))); camera.up.set(0, 1, 0); camera.lookAt(cineLook); const fov = t < F.fire - .12 ? 46 : 72; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  muzzleFlash.material.opacity = 0; if (t > F.end) endUlt();
}
function ultHit(c) {
  const p = c.to, C = CFG.ult; FX.flash = 1; shake(1); sfx('boom', 1.8, .5); sfx('boom', 1.4, .8); explode(p.clone(), c.big ? 13 : 9, 0x6fc0ff); const low = V3(p.x, .15, p.z); ring(low, C.r, 1.1, 0x6fc8ff); ring(low.clone().setY(.4), C.r * .7, 1.3, 0xff7fb0); ring(p.clone(), 18, .7, 0xffffff);
  for (let i = 0; i < 10; i++) after(i * .07, () => { const a = rand(6.28), r = rand(2, c.big ? 9 : 14); explode(p.clone().add(V3(Math.sin(a) * r, rand(-2, 4), Math.cos(a) * r)), rand(3, 5), i % 2 ? 0x55b8ff : 0xff6fa8, i % 3); });
  FX.slow = .4; after(.28, () => FX.slow = 1); const b = c.big;
  for (const e of [...drones]) damageDrone(e, C.foe); if (act) for (const e of [...act.foes]) if (e.counted && !e.dead && e.c.distanceTo(player.pos) < C.r + 15) act.damage(e, C.foe, false);
  if (b === boss) boss.damage(boss.maxHp * C.boss, true); else if (b) b.take(b.maxHp * C.boss, true); hitMark(true, true);
}

/* ───────── 드론 ───────── */
function spawnDrones(n) {
  G.wait = false;
  for (let i = 0; i < n; i++) {
    const o = models.drone.scene.clone(); o.scale.setScalar(1.05); const a = rand(6.28); o.position.set(Math.sin(a) * 60, rand(10, 26), Math.cos(a) * 60);
    const g = glow(0xff2a10, .9); g.position.set(0, 0, .95); o.add(g); scene.add(o);
    drones.push({ o, hp: CFG.droneHp, a, r: rand(9, 17), h: rand(3.4, 7.5), sp: rand(.25, .55) * (Math.random() < .5 ? -1 : 1), cd: rand(3, 5.5), v: V3(), jolt: 0, ph: rand(6) });
  }
}
const bolt = (p, v, dmg) => { const o = glow(0xff3a18, .6, 4); o.position.copy(p); scene.add(o); bolts.push({ o, v, life: 3, dmg }); };
function updateDrones(dt) {
  for (const e of drones) {
    if (e.held) continue; e.a += e.sp * dt; const p = e.o.position;
    tmp.set(player.pos.x + Math.sin(e.a) * e.r, e.h + Math.sin(G.t * 1.7 + e.ph) * .6, player.pos.z + Math.cos(e.a) * e.r).sub(p); if (tmp.length() > 14) tmp.setLength(14);
    e.v.lerp(tmp.multiplyScalar(.9), 1 - Math.exp(-2.2 * dt)); p.addScaledVector(e.v, dt);
    for (const b of boxes) { tmp2.copy(p).clamp(b.min, b.max); const d = tmp2.distanceTo(p); if (d < 1.2) p.y += (1.2 - d) + .02; }
    e.o.lookAt(camera.position); e.o.rotateZ(clamp(-e.v.dot(V3(1, 0, 0).applyQuaternion(e.o.quaternion)) * .05, -.5, .5)); if (e.jolt > 0) { e.jolt -= dt; e.o.rotateZ(rand(-.4, .4)); }
    if (e.stun > 0) { e.stun -= dt; e.o.rotateZ(rand(-.3, .3)); continue; } e.cd -= dt * PACE; if (e.cd < 0 && !G.over) { e.cd = rand(2.4, 4.4); const from = p.clone(), to = camera.position.clone().addScaledVector(player.vel, .25).sub(from).normalize(); if (trace(from, to, from.distanceTo(camera.position), true).type === null) { const o = glow(0xff3a18, .85, 4); o.position.copy(from).addScaledVector(to, 1.2); scene.add(o); bolts.push({ o, v: to.multiplyScalar(21), life: 4 }); sfx('rifle', .35, .6, from); light(from, 60, .12, 0xff3010); } }
  }
  for (let i = bolts.length; i--;) { const b = bolts[i]; b.o.position.addScaledVector(b.v, dt * PACE); b.life -= dt * PACE; const p = b.o.position; let dead = b.life < 0 || p.y < 0; if (p.distanceTo(tmp.copy(player.pos).setY(player.pos.y + 1)) < .85) { hurt(b.dmg || CFG.dmg.bolt, p.clone().sub(b.v)); dead = true; } else if (boxes.some(q => q.containsPoint(p))) dead = true; if (dead) { spark(p, 8, 0xff5020, 5, .07, .3); scene.remove(b.o); bolts.splice(i, 1); } }
}
/* 회복 아이템. 전복은 해달이, 고등어는 수달이 먹으면 체력이 가득 찬다. 짝이 아니면 둘 다 30씩만 회복 */
// who는 짝이 맞는 캐릭터(0 수달, 1 해달), len은 게임 속 길이(m). 모델은 loadItems가 채우고, 그전에는 코드로 만든 모양을 쓴다
const ITEMS = {
  abalone: { who: 1, len: .95, glow: 0xff8fc0, spark: 0xff9fd0, full: '해달이 좋아하는 전복! 체력 전부 회복!', less: '전복은 해달이 먹으면 회복 효과가 훨씬 커!' },
  mackerel: { who: 0, len: 1.35, glow: 0x4fb0ff, spark: 0x6fc8ff, full: '수달이 좋아하는 고등어! 체력 전부 회복!', less: '고등어는 수달이 먹으면 회복 효과가 훨씬 커!' },
};
// 고등어는 몸통을 좌우로 휘어 파닥거린다. 길이는 x축이고, bend는 휘는 정도
function flexible(m, bend, half) {
  m.onBeforeCompile = s => { s.uniforms.bend = bend; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float bend;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{ float q = transformed.x / ${half.toFixed(4)}; transformed.z += bend * q * q * ${half.toFixed(4)}; }`); };
  m.customProgramCacheKey = () => 'flex' + half.toFixed(4); return m;
}
const plainItem = {
  abalone: () => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.SphereGeometry(.47, 20, 10, 0, 7, Math.PI / 2, 1.6).scale(1, .42, .74), new THREE.MeshStandardMaterial({ color: 0x6b4636, roughness: .8, side: THREE.DoubleSide })), b = new THREE.Mesh(new THREE.SphereGeometry(.38, 20, 10).scale(1, .34, .72), new THREE.MeshStandardMaterial({ color: 0xd9b98a, roughness: .45 })); g.add(a, b); return g; },
  mackerel: () => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x3f7f98, metalness: .5, roughness: .3 }), t = new THREE.Mesh(new THREE.ConeGeometry(.2, .3, 4).rotateZ(-Math.PI / 2).scale(1, 1, .2), m); t.position.x = .56; g.add(new THREE.Mesh(new THREE.SphereGeometry(.5, 18, 12).scale(1, .3, .2), m), t); return g; },
};
const haloGeo = new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2);   // 아이템 아래 바닥에 깔리는 빛
function drop(p) {
  const kind = Math.random() < .5 ? 'abalone' : 'mackerel', I = ITEMS[kind], o = new THREE.Group(), body = I.make ? I.make() : { o: plainItem[kind]() };
  const halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ map: glowTex, color: I.glow, transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); o.add(body.o, halo); o.position.set(clamp(p.x, arena.x0 + 3, arena.x1 - 3), Math.max(1, p.y), clamp(p.z, arena.z0 + 3, arena.z1 - 3)); o.rotation.y = rand(6.28); scene.add(o);
  pickups.push({ o, kind, body, halo, life: 22, y: o.position.y, hop: 0, vy: 0, wait: rand(.3), turn: 0, t: rand(6) });
}
function updatePickups(dt) {
  for (let i = pickups.length; i--;) {
    const e = pickups[i], p = e.o.position, I = ITEMS[e.kind], b = e.body.o; e.life -= dt; e.t += dt;
    if (e.kind === 'mackerel') {   // 옆으로 누워 있다가 몸을 튕겨 뛰어오르고, 떨어지면 잠깐 쉬었다 다시 뛴다
      e.y = Math.max(groundAt(p.x, p.z, e.y) + .2, e.y - 7 * dt);
      if (e.hop > 0 || e.vy > 0) { e.hop += e.vy * dt; e.vy -= 13 * dt; e.o.rotation.y += e.turn * dt; if (e.hop <= 0) { e.hop = e.vy = 0; e.wait = Math.random() < .7 ? rand(.05, .2) : rand(.45, .8); } }
      else if ((e.wait -= dt) <= 0) { e.vy = rand(2.6, 4.2); e.turn = rand(-5, 5); e.roll = rand(-.5, .5); }
      p.y = e.y + e.hop; const air = Math.min(1, e.hop * 4); b.rotation.x = Math.PI / 2 + Math.sin(e.t * 17) * .22 * air + (e.roll || 0) * air; b.rotation.z = Math.sin(e.t * 13) * .28 * air;
      if (e.body.bend) e.body.bend.value = Math.sin(e.t * 24) * (.12 + .5 * air);
    } else {   // 전복은 살과 자개빛이 보이도록 플레이어 쪽으로 기울여 세우고 천천히 흔든다
      e.y = Math.max(groundAt(p.x, p.z, e.y) + .6, e.y - 7 * dt); p.y = e.y + Math.sin(e.t * 2.2) * .07; e.o.rotation.y = Math.atan2(player.pos.x - p.x, player.pos.z - p.z) + Math.sin(e.t * 1.3) * .45; b.rotation.x = .85;
    }
    e.halo.position.y = groundAt(p.x, p.z, e.y) + .04 - p.y; e.halo.material.opacity = (.6 + Math.sin(e.t * 4) * .15) * Math.min(1, e.life / 3);
    const got = p.distanceTo(tmp.copy(player.pos).setY(player.pos.y + .7)) < 1.8;
    if (got) {
      const right = G.cur === I.who; G.heroes.forEach((h, n) => { if (!h.down) h.hp = right && n === G.cur ? 100 : Math.min(100, h.hp + 30); });
      notice(right ? I.full : I.less, right ? 1.8 : 2.6); spark(p, right ? 34 : 16, I.spark, right ? 7 : 5, .08, right ? .8 : .5); if (right) ring(p, 3, .5, I.glow); sfx('reload', .6, right ? 1.5 : 1.9);
    }
    if (got || e.life < 0) { scene.remove(e.o); pickups.splice(i, 1); }
  }
}

/* ───────── 거대 로봇 ───────── */
function makeBoss() {
  const H = 41, o = new THREE.Group(), body = models.robot.scene, S = H / 1.7; o.add(body); body.scale.setScalar(S); scene.add(o);
  let skin; const bone = {}; body.traverse(n => { if (n.isBone) bone[n.name] = n; if (n.isSkinnedMesh) { skin = n; n.frustumCulled = false; n.castShadow = true; n.material.emissiveIntensity = 1; } });
  const mix = new THREE.AnimationMixer(body), walk = mix.clipAction(models.robot.animations[0]); walk.play();
  // 바인드 자세 기준 위치를 뼈에 고정
  const pin = (b, p) => { const i = skin.skeleton.bones.indexOf(bone[b]); return { b: bone[b], l: p.clone().applyMatrix4(skin.bindMatrix).applyMatrix4(skin.skeleton.boneInverses[i]) }; };
  const P = skin.geometry.attributes.position; let front = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < .05 && Math.abs(P.getY(i) - 1.28) < .06) front = Math.max(front, P.getZ(i));
  const pinned = pin('Spine02', V3(0, 1.28, front)), core = V3(), coreGlow = glow(0xff6a1a, 8, 2); scene.add(coreGlow);
  const caps = [['Hips', 'neck', .14], ['LeftArm', 'RightArm', .13], ['LeftArm', 'LeftForeArm', .12], ['RightArm', 'RightForeArm', .12], ['LeftForeArm', 'LeftHand', .1], ['RightForeArm', 'RightHand', .1], ['LeftUpLeg', 'LeftLeg', .1], ['RightUpLeg', 'RightLeg', .1], ['LeftLeg', 'LeftFoot', .1], ['RightLeg', 'RightFoot', .1], ['neck', 'head_end', .07]].map(([a, b, r]) => ({ a: bone[a], b: bone[b], r: r * S, pa: V3(), pb: V3() }));
  const beamMat = [new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 5, 3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .5, .1), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })];
  const bg = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).rotateX(Math.PI / 2), beams = beamMat.map(m => { const b = new THREE.Mesh(bg, m); b.visible = false; b.frustumCulled = false; scene.add(b); return b; });
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), ax = V3();
  const twist = (b, a) => { if (!a) return; b.parent.getWorldQuaternion(q); ax.set(1, 0, 0).applyQuaternion(o.quaternion).applyQuaternion(q.invert()); b.quaternion.premultiply(q2.setFromAxisAngle(ax.normalize(), a)); b.updateMatrixWorld(true); };
  const B = {
    o, core, bone, alive: false, H, name: '강철거신', tip: '가슴의 주황색 핵을 노리세요',
    fin: { rush: [() => spawnDrones(1), () => port.spawn.crab(false, rand(-20, 20)), () => port.spawn.jelly(), at => { const q = at(10, 17); port.spawn.trooper(q.x, rand(13, 19), q.z); }], hurt: .34, host() { act = port.guest(scene, -CFG.half, rigBoxes); act.arena = rigArena; }, title: '마지막 한 발!', text: '저격총으로 강철거신의 가슴 코어를 맞히세요', spots: [{ r: 3.3, at: () => core }], wide: 36, blast: 5.2, begin() { B.atk = null; beams.forEach(b => b.visible = false); } },
    reset() { Object.assign(B, { alive: false, active: false, hp: B.maxHp = G && G.mode === 'easy' ? CFG.bossHpEasy : CFG.bossHp, lag: 1, a: Math.PI, R: 51, sink: -H - 6, atk: null, cd: 3, armL: 0, armR: 0, lean: 0, stepT: 0, seq: 0, rage: false, called: 0, dying: 0, hot: 0 }); o.visible = coreGlow.visible = false; beams.forEach(b => b.visible = false); },
    rise() {
      o.visible = coreGlow.visible = true; B.active = true; B.a = player.yaw + Math.PI; radio('boss'); sfx('roar', 1.4, .7); goal('');
      for (let i = 0; i < 20; i++) after(i * .22, () => { shake(.17); splash(); });
      after(4.8, () => { B.alive = true; sfx('roar', 1.8, .9); shake(.9); bossBar(B); notice('강철거신 출현', 2.6); FX.flash = .25; }); after(7.6, () => radio('core'));
    },
    hit(ro, rd) {
      let best = { t: sphereHit(ro, rd, core, 3.4), core: true }; if (best.t < Infinity) { best.t = Math.max(0, best.t - .5); return best; }
      ray.origin.copy(ro); ray.direction.copy(rd);
      for (const c of caps) { const d2 = ray.distanceSqToSegment(c.pa, c.pb, tmp, tmp2); if (d2 < c.r * c.r) { const t = tmp.distanceTo(ro) - Math.sqrt(c.r * c.r - d2); if (t < best.t) best = { t, core: false }; } } return best;
    },
    damage(n, crit, mine) {
      if (!B.alive || B.dying || isFin(B)) return; B.hp -= n; if (mine) { hitMark(crit, B.hp <= 0); gainUlt(n); } if (crit) B.hot = 1;
      if (!B.rage && B.hp < B.maxHp * .5) { B.rage = true; radio('rage'); sfx('roar', 1.8, 1.05); shake(.8); FX.flash = .2; notice('로봇이 폭주합니다', 2); explode(core.clone(), 5); }
      if (B.called < 2 && B.hp < B.maxHp * (B.called ? .35 : .72)) { B.called++; spawnDrones(3 + B.called); }
      if (B.hp <= 0) startFinale(B);
    },
    die() {
      B.hp = 0; B.dying = .001; G.kills++; G.invul = 99; beams.forEach(b => b.visible = false); FX.slow = .25; after(.5, () => FX.slow = 1); sfx('roar', 1.8, .55); goal(''); for (const d of [...drones]) damageDrone(d, 999);
      for (let i = 0; i < 24; i++) after(.2 + i * .2, () => explode(core.clone().add(V3(rand(-10, 10), rand(-13, 11), rand(-5, 5))), rand(4, 8), 0xff7a28, i % 2));
      after(5.2, () => { explode(core.clone(), 14); FX.flash = 1; shake(1); sfx('boom', 1.6, .6); splash(); splash(); }); after(6.4, () => travel('jungle'));
    },
    update(dt) {
      if (!B.active) return;
      if (B.dying) { B.dying += dt; if (B.dying > 2.6) B.sink -= dt * (B.dying > 5 ? 14 : 2); B.lean = damp(B.lean, .42, .8, dt); B.armL = damp(B.armL, .3, 1, dt); B.armR = damp(B.armR, .3, 1, dt); }
      else B.sink = damp(B.sink, -13, .85, dt);
      const want = Math.atan2(player.pos.x, player.pos.z); let da = Math.atan2(Math.sin(want - B.a), Math.cos(want - B.a)); if (player.pos.lengthSq() < 16) da = Math.sin(G.t * .2);
      const down = isFin(B), busy = B.atk || B.dying || down, sp = busy ? 0 : clamp(da, -1, 1) * (B.rage ? .2 : .14); B.a += sp * dt; const moving = Math.abs(sp) > .02 || (!B.alive && !B.dying); if (down) { B.lean = damp(B.lean, .1 + Math.sin(G.t * 2.2) * .02, 2, dt); B.armL = damp(B.armL, .18, 2, dt); B.armR = damp(B.armR, .18, 2, dt); if (rand() < dt * 8) { const v = core.clone().add(V3(rand(-6, 6), rand(-4, 8), rand(-2, 3))); spark(v, 8, 0xffb050, 8, .14, .6); puff(v, 3, 1.6, 0x2a1512, 0, V3(-1, 4, 0), 2.4, .5); } }
      const lunge = B.atk && B.atk.type === 'slam' ? 6 * B.atk.reach : 0;
      o.position.set(Math.sin(B.a) * (B.R - lunge), B.sink + Math.sin(G.t * .9) * .25, Math.cos(B.a) * (B.R - lunge));
      const face = Math.atan2(player.pos.x - o.position.x, player.pos.z - o.position.z), cy = o.rotation.y; o.rotation.order = 'YXZ'; o.rotation.y = B.alive || B.dying ? cy + Math.atan2(Math.sin(face - cy), Math.cos(face - cy)) * (1 - Math.exp(-(B.dying ? 0 : 1.6) * dt)) : face; o.rotation.x = B.lean + (lunge ? .035 * lunge : 0);
      mix.update(dt * (B.dying ? .1 : moving ? .75 : .12)); o.updateMatrixWorld(true);
      if (moving && B.alive) { B.stepT -= dt; if (B.stepT < 0) { B.stepT = 1.5; sfx('step', .9, .7, o.position); shake(.3, o.position); splash(); } }
      if (B.alive && !B.dying && !down) B.think(dt * PACE);
      twist(bone.LeftArm, B.armL); twist(bone.RightArm, B.armR);
      core.copy(pinned.l).applyMatrix4(pinned.b.matrixWorld); for (const c of caps) { c.pa.setFromMatrixPosition(c.a.matrixWorld); c.pb.setFromMatrixPosition(c.b.matrixWorld); }
      B.hot = Math.max(0, B.hot - dt * 5); const charge = B.atk && B.atk.type === 'laser' ? Math.min(1, B.atk.t / 1.5) : 0; coreGlow.position.copy(core).addScaledVector(tmp.copy(camera.position).sub(core).normalize(), 1.2); coreGlow.scale.setScalar((7.5 + Math.sin(G.t * 5) * .5 + B.hot * 2 + charge * 9) * (B.dying > 5.2 || down ? 0 : 1));
      if (B.rage && Math.random() < dt * 9) puff(core.clone().add(V3(rand(-6, 6), rand(2, 8), rand(-3, 3))), 3, 2, 0x2a1512, 0, V3(-2, 4, 0), 2.6, .5);
    },
    think(dt) {
      const A = B.atk;
      if (!A) { B.armL = damp(B.armL, 0, 3, dt); B.armR = damp(B.armR, 0, 3, dt); B.cd -= dt; if (B.cd < 0 && !G.over) { const list = ['missile', 'slam', 'laser']; const type = list[B.seq++ % 3]; B.atk = { type, t: 0, n: 0, reach: 0, side: Math.random() < .5 }; radio(type); if (type === 'laser') { sfx('laser', 1.3); B.atk.aim = player.pos.clone().add(V3(rand(-6, 6), .6, rand(-6, 6))); } if (type === 'slam') sfx('roar', .7, 1.3, o.position); } return; }
      A.t += dt; const end = c => { B.atk = null; B.cd = c * (B.rage ? .55 : 1); beams.forEach(b => b.visible = false); };
      if (A.type === 'missile') {
        B.armL = damp(B.armL, -.5, 3, dt); B.armR = damp(B.armR, -.5, 3, dt); const max = B.rage ? 13 : 8;
        if (A.t > .7 + A.n * .16 && A.n < max) { const s = A.n++ % 2 ? bone.LeftArm : bone.RightArm; launch(tmp.setFromMatrixPosition(s.matrixWorld).clone().add(V3(0, 5, 0)), A.n); } if (A.n >= max && A.t > 4) end(2.4);
      } else if (A.type === 'slam') {
        const k = A.t; if (k < 1.25) { const u = -2.7 * Math.min(1, k / .9); B.armL = damp(B.armL, u, 6, dt); B.armR = damp(B.armR, u, 6, dt); A.reach = damp(A.reach, .5, 3, dt); }
        else { B.armL = damp(B.armL, -1.05, 26, dt); B.armR = damp(B.armR, -1.05, 26, dt); A.reach = damp(A.reach, 1, 14, dt); const hits = B.rage ? 2 : 1; if (k > 1.42 && A.n < 1) slam(A); if (hits > 1 && k > 2.05 && A.n < 2) slam(A); }
        if (k > 3.1) end(2.2);
      } else {
        const dur = B.rage ? 3.4 : 2.7, on = A.t > 1.5; tmp3.copy(player.pos).setY(player.pos.y + .7); const spd = on ? (B.rage ? 7.6 : 6.2) : 9; const v = tmp3.clone().sub(A.aim); if (v.length() > spd * dt) v.setLength(spd * dt); A.aim.add(v);
        const d = A.aim.clone().sub(core).normalize(), h = trace(core, d, 160, true), end3 = h.p, len = h.t; const w = on ? .5 + Math.sin(G.t * 60) * .07 : .04 * (Math.sin(A.t * 40) > 0 ? 1 : .3);
        beams.forEach((b, i) => { b.visible = i === 0 || on; b.position.copy(core).lerp(end3, .5); b.lookAt(end3); b.scale.set(w * (i ? 2.2 : 1), w * (i ? 2.2 : 1), len); });
        if (on) { shake(dt * 2.1); if (!A.hit || A.t - A.hit > .07) { A.hit = A.t; spark(end3, 12, 0xff7a30, 11, .13, .5); puff(end3, 2, .3, 0xff6a20, 1, V3(0, 3, 0)); puff(end3, 1.6, 1.4, 0x2a1b19, 0, V3(-1, 3, 0), 2.4, .5); light(end3, 500, .16, 0xff5a20); }
          ray.set(core, d); const pd = ray.distanceSqToSegment(player.pos, tmp.copy(player.pos).setY(player.pos.y + 1.4), tmp2); if (pd < 1.3 && tmp2.distanceTo(core) < len + 1.2) hurt(CFG.dmg.laser * bossPower() * dt, core); }
        if (A.t > 1.5 + dur) end(2.8);
      }
    },
  };
  function slam(A) { A.n++; const L = CFG.half - 1.5, p = V3(clamp(o.position.x, -L, L), .1, clamp(o.position.z, -L, L)); explode(p, 6, 0xff6a30); shake(.9); sfx('step', 1.6, .6); splash(); const r = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 8, 90).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 1.6, .5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); r.position.copy(p); r.position.y = .35; scene.add(r); waves.push({ o: r, r: 1, hit: false }); if (A.n < 2 && B.rage) A.t = 1.42; }
  function splash() { const base = V3(o.position.x, SEA + 1, o.position.z); for (let i = 0; i < 5; i++) puff(base.clone().add(V3(rand(-8, 8), 0, rand(-8, 8))), rand(5, 9), rand(.9, 1.7), 0xb58a84, 0, V3(rand(-3, 3), rand(5, 11), rand(-3, 3)), 1.9, .5); }
  B.reset(); return B;
}
const missileGeo = new THREE.ConeGeometry(.28, 1.4, 10).rotateX(Math.PI / 2), missileMat = new THREE.MeshStandardMaterial({ color: 0x4a3a36, metalness: .7, roughness: .4 });
function launch(from, i, color = 0xff6a28) {
  const near = i % 3 === 0 ? 1 : 7, to = V3(clamp(player.pos.x + player.vel.x * .7 + rand(-near, near), arena.x0, arena.x1), .05, clamp(player.pos.z + player.vel.z * .7 + rand(-near, near), arena.z0, arena.z1)); to.y = groundAt(to.x, to.z, 20) + .06;
  const o = new THREE.Mesh(missileGeo, missileMat); const g = glow(color === 0xff6a28 ? 0xff8a30 : color, color === 0xff6a28 ? 1.6 : 3, 3); g.position.z = -.9; o.add(g); o.position.copy(from); scene.add(o);
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringTex, color: new THREE.Color(3, .35, .15), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); mark.position.copy(to).y += .03; scene.add(mark);
  missiles.push({ o, mark, color, from, to, t: 0, dur: rand(1.9, 2.4), smoke: 0 }); sfx('launcher', .8, .8, from); puff(from, 2.4, .8, 0x8a6a62, 0, V3(0, 2, 0), 2, .5); light(from, 260, .2);
}
function updateHazards(dt) {
  for (let i = missiles.length; i--;) {
    const m = missiles[i]; m.t += dt * PACE; const k = Math.min(1, m.t / m.dur), p = tmp.copy(m.from).lerp(m.to, k); p.y += Math.sin(k * Math.PI) * 17; m.o.lookAt(p); m.o.position.copy(p); m.mark.rotation.y += dt; m.mark.material.opacity = .4 + .6 * k * Math.abs(Math.sin(m.t * 9)); m.smoke -= dt; if (m.smoke < 0) { m.smoke = .06; puff(p, .7, .7, 0x6a524c, 0, V3(), 2.4, .4); }
    if (k >= 1) { scene.remove(m.o, m.mark); m.mark.material.dispose(); missiles.splice(i, 1); explode(m.to, 3.2, m.color, i % 2); const d = m.to.distanceTo(player.pos); if (d < 4) hurt(CFG.dmg.missile * bossPower() * (1 - d / 8), m.to); }
  }
  for (let i = waves.length; i--;) { const w = waves[i]; w.r += 19 * dt * PACE; w.o.scale.set(w.r, Math.min(w.r, 12), w.r); w.o.material.opacity = clamp(1.6 - w.r / 45, 0, 1); const d = Math.hypot(player.pos.x - w.o.position.x, player.pos.z - w.o.position.z); if (!w.hit && Math.abs(d - w.r) < 1 && player.pos.y < .6) { w.hit = true; hurt(CFG.dmg.slam * bossPower(), w.o.position); player.vel.y = 6; player.ground = false; } if (w.r > 72) { scene.remove(w.o); w.o.geometry.dispose(); waves.splice(i, 1); } }
  for (let i = shells.length; i--;) {
    const s = shells[i], p = s.o.position; s.life -= dt; if (s.g) { s.v.y -= s.g * dt; s.o.rotation.x += dt * 9; }
        const step = s.v.length() * dt, d = s.v.clone().normalize(), h = trace(p.clone(), d, step + .3); spark(p, 1, s.color || 0x55ffe8, 1, .1, .35);
    if (h.type || s.life < 0) { if (h.type) { const mine = !s.mate, before = drones.length; HIT.citrus = mine && !!(s.split || s.small); explode(h.p, s.small ? 1.3 : s.mate ? 1.5 : 3, s.color || 0x3fe0d0, s.small); if (s.split) for (let k = 0; k < s.split; k++) { const c = citrus(.1), a = k / s.split * 6.28 + rand(.5); c.position.copy(h.p).addScaledVector(d, -.4); scene.add(c); shells.push({ o: c, v: V3(Math.cos(a) * rand(3, 7), rand(5, 9), Math.sin(a) * rand(3, 7)), life: 3, dmg: s.dmg * .4, r: 2.6, own: true, g: 17, small: true, color: 0xff9a2a }); } let drone = h.type === 'drone' ? h.e : null; if (drone) { damageDrone(drone, s.dmg, mine); } else if (h.type === 'boss') boss.damage(s.dmg * (h.core ? 2.5 : .8), h.core, mine); else if (h.type === 'foe') act.damage(h.e, s.dmg * (h.core ? 2 : 1), mine, h.core); const splash = blast(h.p, s.r, s.dmg * .8, mine); HIT.citrus = false; if (mine && (splash || h.type === 'boss' || drones.length < before)) G.hits++; } scene.remove(s.o); if (s.o.material !== fruitMat) s.o.material.dispose(); shells.splice(i, 1); } else p.addScaledVector(s.v, dt);
  }
}

/* ───────── 동료 ───────── */
const palMats = [];   // 어두운 무대에서 동료가 잘 보이도록 스스로 내는 빛을 무대마다 바꾼다(ENV의 pal)
function makeMate() {
  const o = new THREE.Group(); scene.add(o); const kinds = ['sudal', 'haedal'].map((n, i) => {
    const g = new THREE.Group(), m = models[n].scene; m.scale.setScalar(1.15); g.add(m); m.traverse(x => { if (x.isMesh) { x.castShadow = true; x.frustumCulled = false; const t = x.material; t.emissive = new THREE.Color(0xffffff); t.emissiveMap = t.map; t.emissiveIntensity = 0; palMats.push(t); } });
    const mix = new THREE.AnimationMixer(m), act = mix.clipAction(models[n].animations[0]); act.play(); const gun = models[i ? 'cannon' : 'rifle'].scene.clone(); gun.scale.setScalar(.52); gun.rotation.y = Math.PI / 2; gun.position.set(-.06, .9, .6); g.add(gun); o.add(g);
    // 합동 포격 자세: 두 팔과 총을 어깨를 축으로 함께 들어 올린다
    const bone = {}, rest = {}; m.traverse(b => { if (b.isBone) bone[b.name] = b; }); const pq = new THREE.Quaternion(), rq = new THREE.Quaternion(), gq = new THREE.Quaternion(), ax = V3(), pivot = V3(0, 1, 0), gun0 = gun.position.clone(), turn0 = gun.quaternion.clone(), X = V3(1, 0, 0);
    const twist = (n, a) => { const b = bone[n]; b.parent.getWorldQuaternion(pq); ax.copy(X).applyQuaternion(g.getWorldQuaternion(gq)).applyQuaternion(pq.invert()); b.quaternion.copy(rest[n]).premultiply(rq.setFromAxisAngle(ax.normalize(), a)); b.updateMatrixWorld(true); };
    const parts = ['Spine', 'LeftArm', 'RightArm'], save = () => parts.forEach(n => rest[n] = bone[n].quaternion.clone()), restore = () => { parts.forEach(n => bone[n].quaternion.copy(rest[n])); gun.position.copy(gun0); gun.quaternion.copy(turn0); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); };
    const raise = (a, lean) => { g.updateMatrixWorld(true); twist('Spine', lean); twist('LeftArm', a); twist('RightArm', a); rq.setFromAxisAngle(X, a + lean); gun.position.copy(gun0).sub(pivot).applyQuaternion(rq).add(pivot); gun.quaternion.copy(turn0).premultiply(rq); };
    return { g, mix, gun, raise, save, restore };
  });
  const M = { o, kinds, hero: 1, cd: 1, v: 0, pose(on) { kinds.forEach(k => { if (on) { k.save(); k.g.visible = true; } else k.restore(); }); if (!on) M.setHero(M.hero); }, setHero(i) { M.hero = i; kinds.forEach((k, j) => k.g.visible = j === i); },
    update(dt) {
      const down = G.heroes[M.hero].down > 0; o.visible = !down && Math.hypot(o.position.x - player.pos.x, o.position.z - player.pos.z) > 1.5; if (down) return; const p = o.position, side = V3(Math.cos(player.yaw), 0, -Math.sin(player.yaw)), fwd = V3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      if (act && act.seat) { o.position.copy(act.seat); M.v = 0; }
      const want = act && act.seat ? act.seat.clone() : player.pos.clone().addScaledVector(side, 3.6).addScaledVector(fwd, 5), d = want.sub(p).setY(0), dist = d.length(); if (dist > 18) p.copy(player.pos).addScaledVector(side, 2); const go = dist > .8 ? Math.min(9, dist * 2) : 0; M.v = damp(M.v, go, 8, dt); if (dist > .05) p.addScaledVector(d.normalize(), M.v * dt); if (act && act.seat) p.copy(act.seat); else { collide(p, .55, 0); p.y = groundAt(p.x, p.z, p.y + .5); }
      const target = nearest(p); const look = target ? Math.atan2(target.x - p.x, target.z - p.z) : player.yaw + Math.PI; o.rotation.y += Math.atan2(Math.sin(look - o.rotation.y), Math.cos(look - o.rotation.y)) * Math.min(1, dt * 7);
      const k = kinds[M.hero]; k.mix.update(dt * clamp(M.v / 3, .12, 1.8)); M.cd -= dt; k.gun.position.z = damp(k.gun.position.z, .62, 14, dt);
      if (target && M.cd < 0 && !G.over && !(act && act.seat && trace(V3(p.x, p.y + 1.1, p.z), target.clone().sub(p).setY(target.y - p.y - 1.1).normalize(), target.distanceTo(p), true).type)) { M.cd = M.hero ? 1.5 : .3; const m = o.localToWorld(V3(-.06, .94, 1.15)), dir = target.clone().sub(m).normalize(); dir.x += rand(-.02, .02); dir.y += rand(-.02, .02); k.gun.position.z = .5; puff(m, .7, .07, M.hero ? 0x7af0e0 : 0xffb060, 2, null, 1, 1); if (M.hero) { const s = glow(0x3ff0dc, .9, 3); s.position.copy(m); scene.add(s); shells.push({ o: s, v: dir.multiplyScalar(70), life: 3, dmg: 22, r: 3, mate: true }); sfx('launcher', .3, 1.2, m); } else { const h = trace(m, dir); tracer(m, h.p, 0x8fd8ff, .03); impact(h, 7, dir, true); sfx('rifle', .14, 1.15, m); } }
    } }; return M;
}

/* ───────── 이동과 충돌 ───────── */
function groundAt(x, z, y) { let g = 0; for (const b of boxes) if (x > b.min.x - .2 && x < b.max.x + .2 && z > b.min.z - .2 && z < b.max.z + .2 && b.max.y <= y + .4 && b.max.y > g) g = b.max.y; return g; }
function collide(p, r, y) { for (const b of boxes) { if (y >= b.max.y - .35 || y + 1.5 < b.min.y) continue; const x = clamp(p.x, b.min.x, b.max.x), z = clamp(p.z, b.min.z, b.max.z), dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d >= r) continue; if (d > 1e-5) { p.x = x + dx / d * r; p.z = z + dz / d * r; } else { const s = [[p.x - b.min.x, -1, 0], [b.max.x - p.x, 1, 0], [p.z - b.min.z, 0, -1], [b.max.z - p.z, 0, 1]].sort((a, c) => a[0] - c[0])[0]; p.x += s[1] * (s[0] + r); p.z += s[2] * (s[0] + r); } } p.x = clamp(p.x, arena.x0, arena.x1); p.z = clamp(p.z, arena.z0, arena.z1); if (act && act.fence) act.fence(p, r); }

function setThermal(on) { lens.uniforms.th.value = on ? 1 : 0; bloom.enabled = !on; renderer.toneMappingExposure = envNow.exp * (on ? .34 : 1); if (act) act.thermal(on); }
function updatePlayer(dt) {
  const P = player; let fx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touchMove.x, fz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + touchMove.y; const l = Math.hypot(fx, fz); if (l > 1) { fx /= l; fz /= l; }
  const run = !(act && act.fly) && (keys.ShiftLeft || keys.ShiftRight || (isTouch && l > .95)) && fz < -.2 && !fireHeld && !aimHeld && !(G.autoT > 0), sp = run ? CFG.sprint : CFG.walk * (aimHeld ? .6 : 1), s = Math.sin(P.yaw), c = Math.cos(P.yaw), k = P.ground ? 12 : 3.5;
  if (act && act.fly) act.fly(P, fx, fz, dt);   // 하늘을 나는 무대는 움직임을 스스로 정한다
  else {
  P.vel.x = damp(P.vel.x, (fx * c + fz * s) * sp, k, dt); P.vel.z = damp(P.vel.z, (fz * c - fx * s) * sp, k, dt);
  if (keys.Space && P.ground) { P.vel.y = CFG.jump; P.ground = false; } P.vel.y -= CFG.gravity * dt; const prev = P.pos.y; P.pos.addScaledVector(P.vel, dt); collide(P.pos, .5, prev);
  const g = groundAt(P.pos.x, P.pos.z, prev); if (P.pos.y <= g) { if (P.vel.y < -7) { shake(.12); P.kick += .04; } P.pos.y = g; P.vel.y = 0; P.ground = true; } else if (P.pos.y > g + .05) P.ground = false;
  }
  const v = Math.hypot(P.vel.x, P.vel.z); if (P.ground) P.bob += v * dt * 1.15; P.ads = damp(P.ads, aimHeld ? 1 : 0, 14, dt);
  P.recoil = damp(P.recoil, 0, 9, dt); P.kick = damp(P.kick, 0, 12, dt);
  // 카메라: 반동 + 흔들림
  const T = performance.now() / 1000, q = FX.shake ** 2 * opt.shake, n = (a, b) => Math.sin(T * a + b) * .6 + Math.sin(T * a * 1.73 + b * 2.1) * .4;
  camera.position.set(P.pos.x + n(37, 1) * q * .3, P.pos.y + CFG.eye + Math.sin(P.bob * 2) * .035 * Math.min(1, v / 7) + n(41, 2) * q * .3, P.pos.z + n(33, 3) * q * .3);
  camera.rotation.set(P.pitch + P.recoil + n(39, 4) * q * .075, P.yaw + n(35, 5) * q * .075, n(31, 6) * q * .1 - fx * .012);
  const W = cw(), scoped = !!W.scope && P.ads > .86 && !G.over; const fov = lerp(isTouch && camera.aspect > 1 ? CFG.touch.fov : 75, W.zoom, P.ads) + (run ? 7 : 0) + FX.shake * 3 * opt.shake; if (Math.abs(fov - camera.fov) > .05) { camera.fov = damp(camera.fov, fov, 12, dt); camera.updateProjectionMatrix(); }
  // 무기 자세
  P.sway.x = damp(P.sway.x, 0, 9, dt); P.sway.y = damp(P.sway.y, 0, 9, dt); const w = W, a = 1 - P.ads * .85, sc = clamp(camera.aspect / 1.3, .5, 1);
  gunPivot.position.set(lerp(.23 * sc, 0, P.ads) + Math.sin(P.bob) * .012 * a + P.sway.x * a, lerp(-.215, w.adsY, P.ads) - Math.abs(Math.cos(P.bob)) * .011 * a - P.sway.y * a, lerp(-.5, -.42, P.ads) + P.kick);
  gunPivot.rotation.set(P.kick * .7 + (run ? -.12 : 0), (run ? .5 : .03) * a + P.sway.x * 1.5, -P.sway.x * 1.2);
  gunPivot.visible = !scoped; if (G.scoped !== scoped) { G.scoped = scoped; $('hud').classList.toggle('scoped', scoped); } const hot = scoped && G.thermal && !G.fin; setThermal(hot);
}

/* ───────── 진행 ───────── */
function nextStage() { G.stage++; if (G.stage === 1) { G.wait = true; notice('두 번째 편대 접근', 2); after(1.2, () => radio('wave2')); after(2.8, () => spawnDrones(8)); } else if (G.stage === 2) { goal(''); after(2.2, () => boss.rise()); } }
const WIN = { end: ['제주도를 되찾았어요', '용암대왕이 쓰러지고 백록담의 용암이 식었습니다. 바다와 숲과 산에 다시 바람이 붑니다.'] };
function win(n) { store.set('check', ''); finish(...WIN[n]); const b = +store.get('best3.' + G.mode, 0); if (G.from === 'port' && (!b || G.t < b)) store.set('best3.' + G.mode, G.t.toFixed(1)); }
function lose() { G.over = true; if (G.fin) { G.fin = null; endFinale(); } FX.slow = .3; goal(''); after(.7, () => { FX.slow = 1; finish('작전 실패', TIPS[G.world] ? TIPS[G.world](act.chief.active) : G.world === 'jungle' ? (act.chief.active ? '지네장로가 몸을 세우면 초록 원이 보이는 나무 뒤로 숨으세요. 땅속으로 들어가면 붉은 원이 멈춘 순간 옆으로 뛰면 됩니다.' : '꿀벌은 벌집을 부숴야 그만 나옵니다. 지네가 몸을 세우면 무지개 독이 오니 점프로 넘으세요. 개미는 물기 전에 몸을 젖히니 그때 뒤로 물러나세요.') : G.world === 'halla' ? (act.chief.active ? '용암대왕이 불을 모으면 초록 원이 보이는 바위 뒤로 숨고, 바닥에 붉은 길이나 주황 길이 보이면 옆으로 비키세요. 주위를 돌며 불을 뿜을 때는 안전한 쪽이 계속 바뀌니 함께 움직이세요. 약점은 빛나는 머리입니다.' : '장수말벌집은 해달의 감귤 유탄포로만 부서집니다. 로봇 호랭이가 웅크리면 옆으로 피하고, 하늘의 드래곤은 돌격 소총이나 저격총으로 잡으세요.') : G.world === 'port' ? (port.kraken.active ? '촉수가 솟으면 바닥의 붉은 띠에서 벗어나세요. 촉수를 둘 자르면 문어가 휘청거려 눈을 노리기 쉽습니다.' : '게는 산탄총, 뭉친 적은 조개 대포나 전기 작살, 먼 적은 저격총이 잘 듣습니다. 기름통을 쏘면 주변이 함께 터져요.' + (isTouch ? ' 무기는 오른쪽 아래를 눌러 바꿉니다.' : '')) : boss.active ? '오늘은 물러나지만 바다를 되찾으러 다시 옵니다. 광선은 컨테이너 뒤에서 피하고, 바닥 충격파는 점프로 넘어 보세요.' : '아직 포기하긴 일러요. 드론의 붉은 탄은 옆으로 움직이면 피할 수 있어요. 체력이 줄면 ' + (isTouch ? '교대 버튼을 눌러' : 'Q로 교대해') + ' 보세요.'); }); }
const clock = s => `${s / 60 | 0}분 ${String(s % 60 | 0).padStart(2, '0')}초`;
function finish(t, s) { const best = +store.get('best3.' + G.mode, 0); $('overTitle').textContent = t; $('overText').textContent = s; const rows = [['시간', clock(G.t)], ['명중률', Math.min(100, Math.round(G.hits / Math.max(1, G.shots) * 100)) + '%'], ['쓰러뜨린 적', G.kills]]; if (G.win && (best || G.from === 'port')) rows.push(['최고 기록', clock(!best ? G.t : G.from === 'port' ? Math.min(best, G.t) : best)]); $('stats').innerHTML = rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join(''); const top = !!G.win || G.check === stageOf(G.check); $('cont').hidden = top; $('cont').textContent = `${PLACES[G.check]}부터 이어서`; $('again').classList.toggle('go', top); $('again').textContent = G.win ? '다시 출격' : '판 처음부터 다시'; show('over'); }
function resumeBtn() { const ck = store.get('check', ''), can = PLACES[ck] && ck !== 'port'; $('resumeRun').hidden = !can; if (can) $('resumeRun').textContent = `${PLACES[ck]}부터 이어서`; }
function show(p) { if (!(p === 'over' && G && G.win)) hush(); $('toast').hidden = true; pickMode(false); armMode(false); $('hud').classList.remove('scoped'); if (G) G.scoped = false; if (port) setThermal(false); armory.open = p === 'armory'; $('menu').classList.toggle('arm', p === 'armory'); resumeBtn(); running = false; touch.release(); fireHeld = aimHeld = false; if (isTouch) setAim(false); for (const k in keys) keys[k] = false; if (document.pointerLockElement) document.exitPointerLock(); shutVip(); for (const n of ['title', 'paused', 'over', 'armory', 'fork']) $(n).hidden = n !== p; $('menu').hidden = false; $('menu').classList.toggle('clear', p !== 'title' && p !== 'armory'); $('hud').hidden = true; $('touch').hidden = true; if (audio.music) audio.music.gain.value = .14; }
// 마우스를 게임 화면에 잠근다. 클릭한 지 오래돼 브라우저가 거절하면 클릭하라고 알려 준다
function relock() {
  if (isTouch || locked()) return; try { const r = $('view').requestPointerLock(); r && r.catch && r.catch(() => {}); } catch {}
  setTimeout(() => { if (running && !locked()) notice('화면을 클릭하면 조준할 수 있어요', 2.4); }, 700);
}
function play() { $('menu').hidden = true; $('hud').hidden = false; $('touch').hidden = !isTouch; running = true; last = performance.now(); if (audio.music) audio.music.gain.value = .28; relock(); }
/* ───────── 판마다 나오는 인트로와 엔딩(end) ───────── */
// 자막은 영상 길이를 장면 길이의 비율로 나눠 맞추므로 영상 길이가 바뀌어도 어긋나지 않는다. 소리는 따로 틀어야 아이폰에서도 막히지 않는다. [말하는 이, 자막, 길이(초). 없으면 4.24]
const STORY = {
  port: [['', '제주 바다는 오늘도 맑고 푸르렀습니다.'], ['', '그런데 갑자기, 바다가 붉게 물들기 시작했습니다.'], ['', '붉은 파도를 헤치고 로봇군단이 쳐들어왔습니다.'], ['', '섬의 동물들은 집을 잃고 달아났습니다.'], ['수달', '더는 물러설 수 없어. 우리가 지키자!'], ['해달', '제주항에서 꼭 막아 내자!']],
  jungle: [['', '섬 안쪽 곶자왈에서 수상한 기운이 피어오릅니다.'], ['해달', '쉿, 저기 봐. 거대한 로봇 지네야!'], ['수달', '숲을 되찾으러 가자. 내 옆에 꼭 붙어!']],
  halla: [['', '숲은 되찾았지만, 둘은 지칠 대로 지쳤습니다.'], ['할아버지와 할머니', '일어나라, 용사여!', 3.3], ['해달', '봐봐, 할아버지와 할머니가 우리에게 힘을 보내 주고 있어!<br>다시 힘내 보자!', 3.82], ['수달', '조금만 더 가자. 내 손 꼭 잡아!'], ['', '불을 뿜는 한라산. 마지막 싸움이 시작됩니다.']],
  end: [['', '용암대왕이 백록담 아래로 사라지자, 하늘이 환하게 개었습니다.', 6], ['수달', '많이 지쳤지? 나한테 기대.', 3], ['', '둘이 내려오는 길에 꽃과 풀이 다시 피어났습니다.', 4], ['엄마와 아빠', '어서 와, 우리 용사들! 정말 고생 많았어.', 6], ['수달', '우와, 고등어다!', 2.6], ['해달', '내 전복도 있어! 엄마 아빠, 고마워요!', 4.4]],
};
// 예전 영상과 섞이지 않게 파일에도 버전을 붙인다. 받는 동안에는 까만 화면 대신 첫 장면을 보여 준다
const sceneLen = s => s[2] || 4.24, sceneAt = (S, k) => { let t = k * S.reduce((a, s) => a + sceneLen(s), 0), i = 0; while (i < S.length - 1 && (t -= sceneLen(S[i])) >= 0) i++; return i; };
const introFile = (n, ext) => packSrc?.module.PACK.story[n] ? packSrc.url('intro/' + n, ext) : `assets/intro/${ext === 'mp4' && isTouch ? 'm/' : ''}${n}.${ext}?v=40`;
const introLoad = n => { const v = $('introV'); if (v.dataset.n !== n) {
  v.dataset.n = n; v.ready = null; const a = introFile(n, 'jpg'), b = introFile(n, 'mp4'), put = (p, s) => { if (v.dataset.n !== n) return; v.poster = p; v.src = s; v.preload = 'auto'; };
  if (typeof b === 'string') put(a, b); else { v.removeAttribute('src'); v.removeAttribute('poster'); v.ready = Promise.all([a, b]).then(x => put(...x)).catch(e => { console.warn('intro', n, e); if (v.dataset.n === n) v.dataset.n = ''; }).then(() => { v.ready = null; }); }
} return v; };
let introOn = false;
// 끝나거나 건너뛰면 풀린다. 영상을 못 틀면 바로 게임으로 넘어간다
async function intro(n) {
  const p = introLoad(n).ready; if (p) { $('wait').hidden = false; await p; $('wait').hidden = true; if (!$('introV').dataset.n) return; }
  return new Promise(done => {
    const v = introLoad(n), box = $('intro'), T = $('introT'), ac = new AbortController(), on = (t, k, f) => t.addEventListener(k, f, { signal: ac.signal }); let src = null, buf = null, shown = -1, stall = 0;
    const quiet = () => { try { src && src.stop(); } catch {} src = null; };
    const sound = () => { quiet(); if (!introOn || !buf || !audio.ctx || v.paused) return; src = audio.ctx.createBufferSource(); src.buffer = buf; src.connect(audio.duck); src.start(0, Math.min(v.currentTime, buf.duration)); };
    const wait = () => { clearTimeout(stall); stall = setTimeout(end, 9000); };
    const end = () => { if (!introOn) return; introOn = false; ac.abort(); clearTimeout(stall); clearInterval(tick); quiet(); hush(); v.pause(); box.hidden = true; done(); };
    const caption = () => { const i = sceneAt(STORY[n], v.currentTime / (v.duration || 1e9)); if (i === shown) return; shown = i; const [who, text] = STORY[n][i]; T.className = who === '수달' ? 'blue' : who === '해달' ? 'pink' : who ? 'gold' : ''; T.innerHTML = (who ? `<b>${who}</b> ` : '') + text; if (who) speak(`intro_${n}${i + 1}`); else hush(); };
    const go = tap => { $('introGo').hidden = true; wait(); const r = v.play(); if (r) r.catch(e => { if (!introOn || e.name === 'AbortError') return; if (e.name === 'NotAllowedError' && !(tap && tap.type)) {   // 눌렀는데도 막히면 기다리지 않고 게임으로 넘어간다
      clearTimeout(stall); $('introGo').hidden = false; } else end(); }); };
    introOn = true; if (document.pointerLockElement) document.exitPointerLock(); T.textContent = ''; box.hidden = false; $('introSkip').textContent = isTouch ? '건너뛰기' : '건너뛰기 (Enter)'; if (audio.music) audio.music.gain.value = .12; const tick = setInterval(caption, 100);
    on(v, 'playing', () => { clearTimeout(stall); caption(); sound(); }); on(v, 'waiting', () => { quiet(); wait(); }); on(v, 'ended', end); on(v, 'error', end);
    on($('introSkip'), 'click', end); on($('introGo'), 'click', go); on(window, 'keydown', e => { if (['Enter', 'NumpadEnter', 'Space'].includes(e.code)) { e.preventDefault(); if (!e.repeat) end(); } });
    on(document, 'visibilitychange', () => { if (document.hidden) { v.pause(); quiet(); hush(); clearTimeout(stall); } else go(); });
    Promise.resolve(introFile(n, 'mp3')).then(u => fetch(u)).then(r => r.arrayBuffer()).then(b => audio.ctx.decodeAudioData(b)).then(b => { buf = b; sound(); }).catch(() => {});
    if (v.error) return end(); try { v.currentTime = 0; } catch {} go();
  });
}
let starting = false;
const start = async (mode, from = 'port', story = false) => {
  if (starting) return; initAudio();
  if (story) { starting = true; armory.open = false; fetchWild().catch(() => {}); const film = intro(from); early(from); await film; starting = false; }
  if (WHERE[from] && WHERE[from] !== 'rig' && !acts[WHERE[from]]) { starting = true; $('wait').hidden = false; await new Promise(r => setTimeout(r, 60)); try { await readyStage(WHERE[from]); } catch (e) { console.error(e); $('waitText').textContent = '불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'; setTimeout(() => { $('wait').hidden = true; $('waitText').textContent = '다음 무대를 불러오는 중'; }, 2600); return; } finally { starting = false; } $('wait').hidden = true; }
  armory.open = false; $('menu').classList.remove('arm'); $('fade').classList.remove('on'); store.set('mode', mode); reset(mode, from); play();
};

/* ───────── HUD ───────── */
const cache = {}; const setT = (id, v) => { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } };
function updateHUD(dt) {
  const h = G.heroes[G.cur]; $('cool').style.transform = `scaleX(${cw().type === 'slow' ? ready() : 1})`;
  G.heroes.forEach((x, i) => { const e = $('h' + i); e.classList.toggle('on', i === G.cur); e.classList.toggle('down', x.down > 0); e.classList.toggle('tox', x.tox > 0); setT2(e.querySelector('em'), x.tox > 0 ? `중독 ${Math.ceil(x.tox)}` : ''); e.querySelector('i').style.transform = `scaleX(${x.down > 0 ? 1 - x.down / 14 : x.hp / 100})`; });
  $('ult').firstElementChild.style.transform = `scaleX(${G.ult / CFG.ultNeed})`; $('ult').classList.toggle('ready', G.ultReady); setT2($('ult').lastElementChild, G.ultReady ? 'F 합동 포격' : '합동 포격'); if (isTouch) $('tUlt').classList.toggle('ready', G.ultReady && !G.fin);
  G.hurt = Math.max(0, (G.hurt || 0) - dt * 1.1); $('hurt').style.opacity = Math.max(G.hurt, h.hp < 30 ? .35 + Math.sin(G.t * 6) * .12 : 0); $('tox').style.opacity = h.tox > 0 ? .7 + Math.sin(G.t * 7) * .2 : 0; G.threat = Math.max(0, (G.threat || 0) - dt); $('threat').style.opacity = G.threat;
  G.hitT = Math.max(0, (G.hitT || 0) - dt); $('hit').style.opacity = G.hitT > 0 ? 1 : 0;
  $('cross').style.setProperty('--g', (5 + Math.hypot(player.vel.x, player.vel.z) * .8 + player.recoil * 190) * (1 - player.ads * .6) + 'px');
  const bb = G.bar; if (bb) { const k = Math.max(0, bb.hp / bb.maxHp); bb.lag = damp(bb.lag, k, 3, dt); $('bossHp').style.transform = `scaleX(${k})`; $('bossLag').style.transform = `scaleX(${bb.lag})`; }
  if (act) { const w = act.S.first ? null : act.WAVES[act.S.wave], n = act.alive();   // 첫 물결이 시작되기 전에는 이전 물결의 목표를 보여 주지 않는다
    goal(!w || !w.goal ? '' : (act.S.broke && w.goal2 || w.goal) + (w && w.left ? '\n' + w.left() : n ? `\n남은 적 ${n}` : '')); } else if (G.stage < 2) goal('드론을 모두 격추하세요' + (drones.length ? `\n남은 드론 ${drones.length}` : ''));
  if (radioTimer > 0 && (radioTimer -= dt) <= 0) $('radio').classList.remove('on'); if (noticeTimer > 0 && (noticeTimer -= dt) <= 0) $('notice').classList.remove('on');
}
const setT2 = (e, v) => { if (e.textContent !== v) e.textContent = v; };

/* ───────── 메인 루프 ───────── */
let last = 0, skyFlash = 0, wt = 0;
function runTimers(dt) { for (let i = timers.length; i--;) { const t = timers[i]; if (!t) continue; t.s -= dt; if (t.s <= 0) { timers.splice(i, 1); t.fn(); } } }
function step(raw) {
  if (running && G.slay) return stepSlay(raw);
  if (running && G.cine) { G.t += raw; stepUlt(raw); if (G.cine && G.cine.step === 3) runTimers(raw * FX.slow); camera.updateMatrixWorld(true); updateFX(raw * (G.cine && G.cine.step === 3 ? .6 : 1)); return; }
  const dt = raw * FX.slow; G.t += dt; runTimers(dt); if (!running) return;
  G.cool -= dt; G.invul = Math.max(0, (G.invul || 0) - dt); G.flashT = (G.flashT || 0) - dt; muzzleFlash.material.opacity = G.flashT > 0 ? 1 : 0; muzzleLight.intensity = G.flashT > 0 ? 22 : 0;
  G.heroes.forEach((h, i) => { h.safe += dt; if (h.tox > 0) toxTick(h, i, dt); if (h.down > 0) { h.down -= dt; if (h.down <= 0) { h.down = 0; h.hp = 60; notice((i ? '해달' : '수달') + '이 돌아왔어요', 1.4); } } else if (!(h.tox > 0) && (i !== G.cur || h.safe > 6)) h.hp = Math.min(100, h.hp + dt * (i !== G.cur ? 5 : 4)); });
  updatePlayer(dt); camera.updateMatrixWorld(true); if (isTouch) { G.autoT = (G.autoT || 0) - dt; touchAim(dt); } if (fireHeld) fire(); updateDrones(dt); if (act) act.update(dt); boss.update(dt); updateHazards(dt); updateSurfs(dt); if (packGuns) packGuns.update(dt); mate.update(dt); updatePickups(dt); updateFX(dt);
  if (world === 'rig') G.lightning -= dt; if (G.lightning < 0) { G.lightning = rand(4, 11) * (boss.rage ? .5 : 1); skyFlash = 1; after(rand(.3, 1), () => sfx('boom', .35, .45)); }
  if (finRetry && finRetry.on) { const b = bigFoe(); if (b && b.alive) { if (G.world === finRetry.world) { b.hp = Math.min(b.hp, b.maxHp * .3); b.lag = .3; notice('조금만 더! 거의 다 이겼어요!', 2.4); } finRetry = null; } }
  updateFinale(dt, raw); updateHUD(raw);
}
function ambience(dt) {
  wt += dt; ocean.material.uniforms.t.value = wt; rain.material.uniforms.t.value = wt; rain.material.uniforms.c.value.copy(camera.position); skyFlash = Math.max(0, skyFlash - dt * 2.4); const f = skyFlash * (Math.sin(wt * 55) > -.3 ? 1 : .3);
  ocean.material.uniforms.fl.value = f; hemi.intensity = envNow.hemi[2] + f * 3; scene.backgroundIntensity = envNow.bg + f * .9; if (act) act.ambience(dt); beacons.forEach((b, i) => b.material.opacity = Math.sin(wt * 3 + i) > .2 ? 1 : .08);
  lens.uniforms.t.value = wt % 10; lens.uniforms.ab.value = FX.shake * opt.shake * .5; lens.uniforms.flash.value = FX.flash;
}
// 느린 기기에서는 해상도를 자동으로 낮춘다. 단, 저전력 모드처럼 기기가 30프레임으로 묶어 둔 때는 낮춰도 빨라지지 않으므로,
// 먼저 최저 해상도로 잠깐 재 보고 효과가 있을 때만 낮춘다
const auto = { n: 0, sum: 0, slow: 0, probe: null, sure: false, off: false };
const tuneReset = () => Object.assign(auto, { n: 0, sum: 0, slow: 0, probe: null, sure: false, off: false });
const setRatio = r => { pixelRatio = r; resize(); auto.n = auto.sum = auto.slow = 0; };
function tune(raw) {
  if (auto.off || G.cine) return; auto.n++; if (auto.n < 4) return; auto.sum += raw; if (raw > .021) auto.slow++; const ms = auto.sum / (auto.n - 3);
  if (auto.probe) { if (auto.n < 40) return; const p = auto.probe; auto.probe = null; if (ms > p.ms * .88) { auto.off = true; setRatio(p.ratio); } else { auto.sure = true; setRatio(Math.max(quality.min, p.ratio * .82)); } return; }
  if (auto.n < 90) return;
  if (auto.slow > 40 && pixelRatio > quality.min) { if (auto.sure) setRatio(Math.max(quality.min, pixelRatio * .82)); else { auto.probe = { ms, ratio: pixelRatio }; setRatio(quality.min); } } else auto.n = auto.sum = auto.slow = 0;
}
function frame(now) {
  requestAnimationFrame(frame); if (!running) { if (armory.open) armory.render(now); return; } const raw = Math.min(.05, (now - last) / 1000); last = now; if (raw <= 0) return; tune(raw); step(raw); ambience(raw); composer.render();   // 해상도를 바꾸면 화면이 지워지므로 tune은 그리기 전에
}

/* ───────── VIP 후원자 전용 ───────── */
// 후원 페이지와 감사 코드는 '제주 신화 대모험'과 함께 쓴다. 공개 여부는 vip.js의 OPEN으로 정한다
const VIP = [{ name: '숨겨진 궁극의 무기', desc: '바람의 여신이 수달에게만 남긴 힘. 보스와 중간 대장만 빼고, 주변의 적을 단 한 발에 모두 하늘로 날려 보냅니다.' }, { name: '숨겨진 궁극의 무기', desc: '백록담의 불꽃이 해달에게만 깃든 힘. 보스와 중간 대장만 빼고, 주변의 적을 단 한 발에 모두 용암으로 쓸어 담습니다.' }];
// 3판을 깨면 여기서 끝낼지, 4판으로 이어 갈지 고른다
function fork() { G.invul = 99; goal(''); const g = G; after(3.4, () => { if (g !== G || G.over) return; forkBtn(); show('fork'); }); }
const forkBtn = () => { $('forkGo').classList.toggle('give', !packSrc); $('forkGo').textContent = packSrc ? '스페셜 엔딩을 향해 계속하기' : '🍊 응원하고 스페셜 엔딩 열기'; };
const openVip = () => { $('vipMsg').textContent = ''; $('vipCode').value = ''; $('vipBox').hidden = false; }, shutVip = () => $('vipBox').hidden = true;
// 추가판을 게임에 붙이고 잠금 표시를 푼다
let vipWait = false, vipLost = false; const vipKept = () => { try { return vipOpen && !!localStorage.getItem('vipKey'); } catch { return false; } };
// 전에 코드를 넣은 기기는 확인이 끝날 때까지 자물쇠 대신 '확인 중'으로 보여 준다
function vipCheck(on) {
  vipWait = on; document.querySelectorAll('[data-vip]').forEach(b => { if (b.dataset.stage) return; b.classList.toggle('check', on); b.innerHTML = `<b>${b.dataset.vip}판</b>${on ? '확인 중…' : '???'}<small>VIP 후원자${on ? '' : ' 전용'}</small>`; });
  $('gunKeys').textContent = on || packGuns ? '1 2 3 4' : '1 2 3';   // 전에 연 기기는 첫 화면부터 4번 무기까지 안내하고, 확인에 실패하면 되돌린다
  if (vipOpen) $('armLock').textContent = on ? 'VIP 후원자인지 확인하는 중…' : '🍊 응원하고 열기'; if (armory.open && !running) armory.draw();
}
// 확인에 실패하면 4·5판을 다시 눌렀을 때 한 번 더 확인한다. 그래도 안 되면 코드를 다시 넣을 수 있게 한다
const vipLoad = (p, again) => p.then(s => { if (s) return vipReady(s); vipCheck(false); loadUltra(); }).catch(e => { console.warn('vip', e); const kept = vipKept(); vipLost = kept && !again; vipCheck(false); loadUltra(); if (kept) toast('VIP 확인에 실패했어요. 연결 상태를 확인하고 다시 눌러 주세요.'); });
const vipAgain = () => { vipLost = false; vipCheck(true); toast(CHECKING); vipLoad(packSrc ? Promise.resolve(packSrc) : vipBoot(), true); };
async function vipReady(src) {
  if (!packSrc) addPack(src); document.querySelectorAll('[data-vip]').forEach(b => { const n = VIP_STAGE[b.dataset.vip]; b.dataset.stage = n; b.classList.remove('check'); b.classList.add('open'); b.innerHTML = `<b>${b.dataset.vip}판</b>${STAGES[n].slice(3)}`; });
  resumeBtn(); loadVoices(); await readyGuns(); vipCheck(false);
}
const CHECKING = 'VIP 후원자인지 확인하고 있어요. 잠시만 기다려 주세요!';
const VIP_STAGE = { 4: 'cave', 5: 'ieodo' };
let toastT = 0; const toast = s => { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 2600); };
// 정비 화면에 세워 둘 그림자. 몸은 검고 테두리와 금장식, 에너지만 빛난다. 진짜 무기에서 형태만 뽑은 모델(ultra0, ultra1)을 받기 전이나 못 받았을 때는 간단한 모양을 쓴다
const ultraT = { value: 1.3 }, ultraMat = [0, 1].map(h => new THREE.ShaderMaterial({ defaultAttributeValues: { color: [0, 0, 0, 1] }, uniforms: { t: ultraT, A: { value: new THREE.Color(h ? 0xff5a1e : 0x2fb4ff) }, B: { value: new THREE.Color(h ? 0xffd36a : 0xc9f6ff) } },
  vertexShader: 'attribute vec4 color;varying vec3 n,v,p;varying vec2 c;void main(){c=color.xy;p=(modelMatrix*vec4(position,1.)).xyz;n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);v=-q.xyz;gl_Position=projectionMatrix*q;}',
  fragmentShader: `uniform float t;uniform vec3 A,B;varying vec3 n,v,p;varying vec2 c;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),4.),w=sin(p.x*3.4-t*1.7)*.5+.5,s=fract(p.x*.32+p.y*.2-t*.28),b=smoothstep(.0,.05,s)*smoothstep(.13,.05,s);
    vec3 g=vec3(1.,.66,.2),o=vec3(.008,.009,.014)+mix(A,B,w)*f*1.25+c.x*mix(A,B,.25)*(.8+.5*sin(t*2.6+p.x*5.))+c.y*g*(.5+.3*sin(t*3.1+p.x*9.))+b*(mix(B,g,.4)*(f*1.6+.09)+c.y*g*2.2);gl_FragColor=vec4(o,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }));
function shadowGun(h) {
  const g = new THREE.Group(), m = ultraMat[h], put = (geo, x, y, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, 0); o.rotation.z = rz; g.add(o); }, C = (a, b, l) => new THREE.CylinderGeometry(a, b, l, 28), B = (x, y, z) => new THREE.BoxGeometry(x, y, z), q = Math.PI / 2;
  put(B(1.1, .34, .3), 0, 0); put(B(.18, .5, .2), .3, -.36, .25); put(B(.6, .2, .2), .8, -.06, .12); put(B(.12, .42, .22), 1.08, -.1);
  if (h) { put(C(.24, .24, 1.1), -.95, .02, q); put(C(.31, .31, .16), -1.45, .02, q); put(C(.31, .31, .12), -.7, .02, q); put(new THREE.SphereGeometry(.3, 24, 16), -.1, -.3); put(C(.1, .1, .7), -.1, .28, q); }
  else { put(C(.15, .15, .9), -.8, .02, q); put(C(.16, .4, .5), -1.4, .02, -q); for (const x of [-.55, -.75, -.95]) put(new THREE.TorusGeometry(.24, .05, 10, 28).rotateY(q), x, .02); put(B(.5, .14, .1), 0, .28); }
  return g;
}

const loadUltra = () => [0, 1].forEach(h => new GLTFLoader().loadAsync(`assets/ultra${h}.glb?v=40`).then(g => { if (packGuns) return; g.scene.traverse(o => { if (o.isMesh) o.material = ultraMat[h]; }); models['vip' + h] = { scene: g.scene }; armory.renew('vip' + h); }).catch(() => {}));
// 그림자 뒤로 퍼지는 빛살과 반짝이는 별
function ultraGlow() {
  const o = new THREE.Group(), pal = [[0x0f7dff, 0x7fdcff], [0xff5a1e, 0xffd36a]].map(a => a.map(c => new THREE.Color(c))), N = isTouch ? 34 : 60, pos = new Float32Array(N * 3), k = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { const a = rand(6.28), r = Math.sqrt(rand(.05, 1)); pos.set([Math.cos(a) * r * 1.65, Math.sin(a) * r * .85, rand(-.5, .7)], i * 3); k.set([rand(6.28), rand(.5, 1)], i * 2); }
  const u = { t: ultraT, A: { value: pal[0][0] }, B: { value: pal[0][1] }, px: { value: 1 } }, add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u };
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), new THREE.ShaderMaterial({ ...add, vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float t;uniform vec3 A,B;varying vec2 q;void main(){float r=length(q),a=atan(q.y,q.x),s=sin(a*7.+t*.35)*.5+.5,z=sin(a*11.-t*.5+1.7)*.5+.5,y=pow(s*.55+z*.45,3.),f=smoothstep(1.,.05,r);gl_FragColor=vec4(mix(A,B,y*.6),f*f*(.16+.5*y));}' }));
  rays.position.z = -1.3; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('k', new THREE.BufferAttribute(k, 2));
  const stars = new THREE.Points(geo, new THREE.ShaderMaterial({ ...add, vertexShader: 'attribute vec2 k;uniform float t,px;varying float a;void main(){a=pow(max(0.,sin(t*(.9+k.y)+k.x)),5.);vec3 p=position;p.y+=sin(t*.4+k.x)*.08;vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=px*k.y*(.35+.65*a)/-q.z;}',
    fragmentShader: 'uniform vec3 B;varying float a;void main(){vec2 q=abs(gl_PointCoord*2.-1.);float s=max(0.,1.-q.x*q.y*60.-max(q.x,q.y))+max(0.,1.-length(q)*3.5);gl_FragColor=vec4(mix(B,vec3(1.),.5),min(1.,s)*a);}' }));
  stars.frustumCulled = false; o.add(rays, stars); o.tint = h => { u.A.value = pal[h][0]; u.B.value = pal[h][1]; }; o.size = v => u.px.value = v; return o;
}

/* ───────── 무기고 ───────── */
const armory = {
  open: false, sel: 0, thumbs: null, spin: 0,
  item(k, tag = '') { const x = CFG.weapons[k], on = k === armory.sel; return `<button data-w="${k}" class="${on ? 'on' : ''}" aria-pressed="${on}"><span>${x.name}<small>${TYPES[x.type]}${tag}</small></span><img src="${armory.thumbs[k]}" alt=""></button>`; },
  stand(n) { const g = new THREE.Group(), m = models[n].scene.clone(), c = new THREE.Box3().setFromObject(m), s = c.getSize(V3()); m.position.sub(c.getCenter(V3())); g.add(m); g.scale.setScalar(2 / s.x); armory.scene.add(g); return g; },
  // 늦게 받은 총 모델로 바꾼다
  renew(n) { const a = armory; if (!a.scene) return; const i = /^vip\d$/.test(n) ? 6 + +n[3] : CFG.weapons.findIndex(w => w.id === n); a.scene.remove(a.guns[i]); a.guns[i] = a.stand(n); a.thumbs = null; if (a.open) a.show(); },
  init() { const a = armory; a.scene = new THREE.Scene(); a.scene.background = skyPort; a.scene.backgroundBlurriness = .55; a.scene.backgroundIntensity = .16; a.scene.environment = ENV.port.map; a.scene.environmentIntensity = 1.5; a.cam = new THREE.PerspectiveCamera(30, 1, .1, 60); const k = new THREE.DirectionalLight(0xffd9b0, 4); k.position.set(-3, 4, 4); const b = new THREE.DirectionalLight(0x5fb8ff, 5); b.position.set(4, 1, -4); a.scene.add(k, b); VIP.forEach((v, h) => models['vip' + h] ||= { scene: shadowGun(h) }); a.scene.add(a.glow = ultraGlow()); a.guns = [...Array(8).keys()].map(i => a.stand(CFG.weapons[i] ? CFG.weapons[i].id : 'vip' + (i - 6))); },
  shoot() { const a = armory; a.thumbs = []; a.glow.visible = false; ultraT.value = 1.3; a.scene.background = null; renderer.setPixelRatio(1); renderer.setSize(300, 120, false); a.cam.aspect = 2.5; a.cam.position.set(0, 0, 1.75); a.cam.lookAt(0, 0, 0); a.cam.updateProjectionMatrix(); renderer.setClearColor(0x000000, 0); a.guns.forEach((g, i) => { a.guns.forEach((x, j) => x.visible = i === j); g.rotation.set(0, 0, 0); renderer.render(a.scene, a.cam); a.thumbs.push(renderer.domElement.toDataURL('image/png')); }); a.scene.background = skyPort; resize(); },
  show() { const a = armory; if (!a.scene) a.init(); if (!a.thumbs) a.shoot(); a.draw(); },
  draw() {
    const a = armory, lock = CFG.weapons[a.sel] ? null : VIP[a.sel - 6]; $('armory').classList.toggle('vip', !!lock);
    $('armList').innerHTML = [0, 1].map(h => `<h3 style="--c:var(--${h ? 'pink' : 'blue'})">${h ? '해달' : '수달'}</h3>` + [0, 1, 2].map(i => a.item(h * 3 + i)).join('') + (CFG.weapons[6 + h] ? armory.item(6 + h, ' <em class="tagVip">VIP</em>') : `<button data-w="${6 + h}" class="vip ${6 + h === a.sel ? 'on' : ''} ${vipWait ? 'check' : ''}" aria-pressed="${6 + h === a.sel}"><span>${VIP[h].name}<small>${vipWait ? 'VIP 확인 중…' : 'VIP 후원자 전용'}</small></span><img src="${a.thumbs[6 + h]}" alt=""></button>`)).join('');
    $('armList').querySelectorAll('button').forEach(b => b.onclick = () => { a.sel = +b.dataset.w; a.spin = 0; armMode(false); a.draw(); }); a.guns.forEach((g, i) => g.visible = i === a.sel); a.glow.visible = !!lock; if (lock) a.glow.tint(a.sel - 6);
    if (lock) { $('armName').textContent = lock.name; $('armDesc').textContent = lock.desc; $('armStats').innerHTML = $('armMods').innerHTML = ''; return; }
    const w = CFG.weapons[a.sel], id = modOf(w.id), c = armed()[a.sel];
    $('armName').textContent = w.name; $('armDesc').textContent = w.desc; const n = w.pellets || 1, rows = [['종류', TYPES[w.type], null], ['피해', Math.round(c.dmg * n), c.dmg * n / 280], ['연사', Math.round(60 / c.rate) + '발/분', Math.min(1, .12 + .88 * 60 / c.rate / 640)], ['사거리', w.range < 40 ? '짧음' : w.range < 65 ? '보통' : w.range < 90 ? '김' : '아주 김', w.range / 100]];
    $('armStats').innerHTML = rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd>${r[2] === null ? '' : `<span><i style="transform:scaleX(${clamp(r[2], .04, 1)})"></i></span>`}</div>`).join('');
    $('armStage').textContent = STAGES[stagePick]; $('armMods').innerHTML = `<p>개조는 무기마다 따로 골라요. 지금은 ${w.name}에만 적용돼요.</p>` + Object.entries(CFG.mods).map(([k, m]) => `<button data-m="${k}" class="${k === id ? 'on' : ''}" aria-pressed="${k === id}"><b>${m.name}</b><small>${m.text}</small></button>`).join('');
    $('armMods').querySelectorAll('button').forEach(b => b.onclick = () => { store.set('mod.' + w.id, b.dataset.m); sfx('reload', .6, 1.4); a.draw(); });
  },
  render(now) { const a = armory, g = a.guns[a.sel], t = now / 1000, asp = VIEW.w / VIEW.h; a.spin = damp(a.spin, 1, 3, .016); g.rotation.set(Math.sin(t * .5) * .07, Math.sin(t * .45) * .55 + (1 - a.spin) * 1.6, 0); g.position.y = Math.sin(t * 1.1) * .02 + (asp < 1 ? .55 : .16); a.cam.aspect = asp; a.cam.position.set(0, .1, asp < 1 ? 6.4 / Math.max(.6, asp * 1.5) : 5.4 / Math.min(1, asp / 1.7)); a.cam.lookAt(0, .1, 0); a.cam.updateProjectionMatrix(); if (a.glow.visible) { ultraT.value = t % 3600; a.glow.position.y = g.position.y; a.glow.size(renderer.domElement.height * .42); } renderer.toneMappingExposure = 1.2; renderer.setRenderTarget(null); renderer.render(a.scene, a.cam); renderer.toneMappingExposure = envNow.exp; },
};

/* ───────── 입력 ───────── */
const locked = () => document.pointerLockElement === $('view');
// 휴대폰은 위아래를 천천히 움직인다. 좌우와 같은 빠르기면 조금만 밀어도 하늘이나 바닥을 보게 된다
function look(dx, dy, k = 1) { if (isTouch) dy *= CFG.touch.lookY; const s = .0021 * opt.sens * k * lerp(1, cw().zoom / 85, player.ads); player.yaw -= dx * s; player.pitch = clamp(player.pitch - dy * s, -1.35, 1.45); player.sway.x = clamp(player.sway.x - dx * .00022, -.04, .04); player.sway.y = clamp(player.sway.y - dy * .00022, -.04, .04); }
addEventListener('keydown', e => { if (!running) return; if (['Space', 'Tab'].includes(e.code) || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; if (e.code === 'KeyQ') swap(); if (e.code === 'KeyF') ult(); if (/^Digit[1234]$/.test(e.code)) pick(+e.code[5] - 1); if (e.code === 'KeyT') { G.thermal = !G.thermal; if (G.scoped) sfx('reload', .3, 2.2); } if (e.code === 'Escape' || e.code === 'KeyP') show('paused'); });
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('mousemove', e => { if (running && !isTouch) look(e.movementX, e.movementY); });
// 격파 장면은 2초쯤 지나면 눌러서 넘길 수 있다
$('view').addEventListener('pointerdown', () => { if (running && G.slay && G.slay.t > SLAY.hit + 2) endSlay(); });
$('view').addEventListener('mousedown', e => { if (!running || isTouch || G.slay) return; if (!locked()) try { const r = $('view').requestPointerLock(); r && r.catch && r.catch(() => {}); } catch {} if (e.button === 0) { fireHeld = true; fire(); } if (e.button === 2) aimHeld = true; });
addEventListener('mouseup', e => { if (e.button === 0) fireHeld = false; if (e.button === 2) aimHeld = false; });
addEventListener('contextmenu', e => e.preventDefault());
let wheelAt = 0; addEventListener('wheel', e => { if (!running || Math.abs(e.deltaY) < 4 || performance.now() - wheelAt < 180) return; wheelAt = performance.now(); cycle(e.deltaY > 0 ? 1 : -1); }, { passive: true });
let wasLocked = false; document.addEventListener('pointerlockchange', () => { if (locked()) wasLocked = true; else if (wasLocked) { wasLocked = false; if (running) show('paused'); } });
addEventListener('blur', () => { if (running && !debug) show('paused'); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (running && !debug) show('paused'); audio.ctx && audio.ctx.suspend(); } else audio.ctx && audio.ctx.resume(); });

if (isTouch) {
  document.body.classList.add('touch'); const stick = $('stick'), nub = stick.firstElementChild, drag = new Map(), R = 56; let mover = null, ox = 0, oy = 0;
  // 왼쪽 아래는 어디를 눌러도 그 자리가 이동 스틱이 되고, 나머지는 밀어서 조준
  const move = e => { const p = VIEW.at(e); let x = (p[0] - ox) / R, y = (p[1] - oy) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } touchMove.x = x; touchMove.y = y; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; };
  const stop = () => { mover = null; touchMove.x = touchMove.y = 0; nub.style.transform = stick.style.transform = ''; };
  touch.release = () => { stop(); drag.clear(); };
  const drags = el => {
    el.addEventListener('pointerdown', e => {
      if (!running) return; try { el.setPointerCapture(e.pointerId); } catch {}
      const p = VIEW.at(e); if (el === $('view') && mover === null && p[0] < VIEW.w * .42 && p[1] > VIEW.h * .3) { mover = e.pointerId; [ox, oy] = p; stick.style.transform = `translate(${ox - stick.offsetLeft - stick.offsetWidth / 2}px,${oy - stick.offsetTop - stick.offsetHeight / 2}px)`; move(e); }
      else drag.set(e.pointerId, p);
    });
    el.addEventListener('pointermove', e => { if (e.pointerId === mover) return move(e); const d = drag.get(e.pointerId); if (!d || !running) return; const p = VIEW.at(e), x = p[0] - d[0], y = p[1] - d[1]; touch.flick += Math.hypot(x, y) * 10; look(x, y, touch.target && touch.target.a < .08 ? 1.8 : 2.6); drag.set(e.pointerId, p); });
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, e => { if (e.pointerId === mover) stop(); drag.delete(e.pointerId); });
  };
  const hold = (id, on, off) => { $(id).addEventListener('pointerdown', () => running && on()); for (const t of ['pointerup', 'pointercancel']) $(id).addEventListener(t, off); };
  for (const id of ['view', 'tFire', 'tJump']) drags($(id));
  hold('tFire', () => { fireHeld = true; fire(); }, () => fireHeld = false); hold('tJump', () => keys.Space = true, () => keys.Space = false);
  $('tSwap').addEventListener('pointerdown', () => running && swap()); $('tUlt').addEventListener('pointerdown', () => running && ult()); $('gun').addEventListener('pointerdown', () => { if (!running || G.over || G.cine) return; cycle(1); store.set('tipGun', '1'); $('gunTip').hidden = true; }); $('tAim').addEventListener('pointerdown', () => { if (!running || G.over || G.cine) return; setAim(!aimHeld); sfx('reload', .3, 2.2); });
  $('gunTip').hidden = !!store.get('tipGun', ''); $('tPause').addEventListener('click', () => show('paused'));
  const setAuto = v => { touch.auto = v; store.set('auto', v ? '1' : '0'); fireHeld = false; };
  $('autoFire').checked = touch.auto; $('autoFire').onchange = e => setAuto(e.target.checked); setAuto(touch.auto);
  const showQ = () => document.querySelectorAll('[data-q]').forEach(b => b.setAttribute('aria-pressed', (QUALITY[b.dataset.q] === quality)));
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { store.set('quality', b.dataset.q); setQuality(b.dataset.q); tuneReset(); resize(); composer.render(); showQ(); }); showQ();
  addEventListener('resize', () => { touch.release(); keys.Space = fireHeld = false; });
}
// 출격을 누르면 난이도(쉬움, 어려움)를 고른다
const armMode = on => { $('armGo').hidden = on; $('armModes').hidden = !on; };
const pickMode = on => { $('mainBtns').hidden = on; $('modeBtns').hidden = !on; };
$('sortie').onclick = () => { pickMode(true); introLoad(stagePick); ahead(stagePick); }; $('modeBack').onclick = () => pickMode(false);
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => start(b.dataset.mode, stagePick, true));
const pickStage = b => { stagePick = b.dataset.stage; document.querySelectorAll('[data-stage]').forEach(x => x.setAttribute('aria-pressed', x === b)); };
document.querySelectorAll('[data-stage]').forEach(b => b.onclick = () => pickStage(b));
document.querySelectorAll('[data-vip]').forEach(b => b.onclick = () => b.dataset.stage ? pickStage(b) : vipWait ? toast(CHECKING) : vipLost ? vipAgain() : vipOpen ? openVip() : toast(`${b.dataset.vip}판은 VIP 후원자 전용이에요. 열심히 준비 중이에요!`));
$('armLock').onclick = () => { if (vipWait) toast(CHECKING); else if (vipLost) vipAgain(); else if (vipOpen) openVip(); }; if (vipOpen) { $('armLock').textContent = '🍊 응원하고 열기'; $('armLock').classList.add('live'); }
$('vipClose').onclick = shutVip; if (isTouch) { $('vipCode').readOnly = true; $('vipCode').onclick = () => { const s = prompt('감사 코드를 입력해 주세요', $('vipCode').value); if (s !== null) $('vipCode').value = s; }; }   // 화면을 돌려 그리는 휴대폰에서는 기본 입력창이 더 편하다
$('vipForm').onsubmit = async e => {
  e.preventDefault(); const code = $('vipCode').value.trim(), msg = s => $('vipMsg').textContent = s; if (!code) return msg('코드를 입력해 주세요.'); if ($('vipGo').disabled) return; $('vipGo').disabled = true; msg('확인하는 중이에요.');
  try { const src = await vipUnlock(code); if (!src) return msg('코드가 맞지 않아요. 다시 확인해 주세요.'); msg('열고 있어요.'); await vipReady(src); shutVip(); toast('VIP 후원자가 되었어요! 4·5판과 숨겨진 궁극의 무기 2개가 열렸어요.'); forkBtn(); if (armory.open) armory.show(); }
  catch (x) { console.error(x); msg('열지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'); } finally { $('vipGo').disabled = false; }
};
$('forkEnd').onclick = () => { play(); introLoad('end'); ending('end'); }; $('forkGo').onclick = () => { if (!packSrc) return openVip(); play(); travel('cave'); };
$('resume').onclick = () => { initAudio(); play(); }; $('again').onclick = () => start(G.mode, G.win ? stagePick : stageOf(G.check)); $('restart').onclick = () => start(G.mode, stageOf(G.check)); $('cont').onclick = () => { if (finRetry) finRetry.on = true; start(G.mode, G.check); }; $('resumeRun').onclick = () => start(store.get('mode', 'normal'), store.get('check', 'port')); $('openArm').onclick = () => { armory.show(); show('armory'); }; $('armBack').onclick = () => show('title'); $('armGo').onclick = () => { armMode(true); introLoad(stagePick); ahead(stagePick); }; $('armModeBack').onclick = () => armMode(false); $('quit').onclick = $('home').onclick = () => show('title');
$('sens').value = opt.sens; $('vol').value = opt.vol; $('shakeAmt').value = opt.shake;
for (const n of ['sens', 'vol', 'shakeAmt']) { const f = () => $(n + 'V').textContent = Math.round($(n).value * 100) + '%'; $(n).addEventListener('input', f); f(); }
$('sens').oninput = e => store.set('sens', opt.sens = +e.target.value); $('vol').oninput = e => { store.set('vol', opt.vol = +e.target.value); if (audio.master) audio.master.gain.value = opt.vol; }; $('shakeAmt').oninput = e => store.set('shake', opt.shake = +e.target.value);

/* ───────── 불러오기 ───────── */
// 휴대폰은 그래픽 메모리가 작아서 큰 그림을 다 올리면 모델이 까맣게 나온다. 줄인 파일을 assets/m에서 받는다
const LITE = new Set(['hornet', 'hive', 'ant', 'bee', 'head', 'seg', 'tree', 'tiger', 'wyvern', 'dragon', 'magma', 'crab', 'kraken', 'ship', 'boat', 'rifle', 'cannon', 'shotgun', 'sniper', 'harpoon', 'citrus', 'abalone', 'mackerel', 'robot', 'sky', 'sky_port']);
const asset = (n, ext) => `assets/${isTouch && LITE.has(n) ? 'm/' : ''}${n}.${ext}?v=40`;
// 진행률 계산에 쓰는 파일 크기(KB). 어림값이면 충분하다
const KB = { robot: 5000, sudal: 1200, haedal: 1250, cannon: 1250, rifle: 1060, drone: 450, kraken: 1045, crab: 710, ship: 745, boat: 750, harubang: 317 };
let KIT = null;
async function load() {
  const keep = store.get('check', '');
  // VIP 확인은 파일을 받는 동안 미리 해 둔다. 그래야 첫 화면이 뜰 때 다시 잠긴 것처럼 보이지 않는다. 인터넷이 잠깐 끊기면 한 번 더 해 본다
  vipCheck(vipKept()); const vip = vipBoot().catch(() => new Promise(r => setTimeout(r, 1500)).then(vipBoot)); vip.catch(() => {});
  // 진행률은 파일 수가 아니라 받은 용량으로 계산한다. 파일 수로 세면 큰 로봇 파일을 받는 동안 숫자가 멈춘다
  const gl = new GLTFLoader(), tl = new THREE.TextureLoader(), jobs = [], parts = [];
  const bar = () => { let a = 0, b = 0; for (const x of parts) { a += x.kb * x.k; b += x.kb; } $('loadBar').style.transform = `scaleX(${a / b})`; $('loadText').textContent = `불러오는 중 ${Math.floor(a / b * 100)}%`; };
  const track = (p, x = { kb: 60, k: 0 }) => { parts.push(x); jobs.push(p.then(v => { x.k = 1; bar(); return v; })); };
  const model = n => { const x = { kb: KB[n] * (isTouch && LITE.has(n) ? .65 : 1), k: 0 }; track(gl.loadAsync(asset(n, 'glb'), e => { x.k = Math.min(.98, e.loaded / 1024 / x.kb); bar(); }).then(g => models[n] = g), x); };
  for (const n of ['robot', 'sudal', 'haedal', 'drone', 'rifle', 'cannon', 'crab', 'kraken', 'ship', 'boat', 'harubang']) model(n);
  let floor; track(tl.loadAsync(asset('sky', 'jpg')).then(t => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; skyTex = t; }), { kb: 430, k: 0 }); track(tl.loadAsync('assets/floor.jpg').then(t => { t.colorSpace = THREE.SRGBColorSpace; floor = t; }), { kb: 270, k: 0 });
  let quay; track(tl.loadAsync(asset('sky_port', 'jpg')).then(t => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; skyPort = t; }), { kb: 310, k: 0 }); track(tl.loadAsync('assets/quay.jpg').then(t => { t.colorSpace = THREE.SRGBColorSpace; quay = t; }), { kb: 360, k: 0 });
  for (const n of SOUNDS) if (!MUSIC.includes(n)) track(loadSound(n));
  await Promise.all(jobs); $('loadText').textContent = '전장을 준비하는 중'; await new Promise(r => setTimeout(r, 60));   // 글자가 바뀐 화면을 한 번 그린 뒤 무거운 준비를 시작
  Object.assign(models, buildGuns()); resize(); buildWorld(floor); await breath(); initFX(); buildViewModels(); surfs.push(makeSurf(), makeSurf()); slug = makeSlug();
  const kit = KIT = { scene, camera, keys, mate: () => mate, models, V3, rand, clamp, damp, lerp, player, spark, puff, light, ring, explode, shake, sfx, glow, hurt, radio, notice, after, launch, isTouch, PACE, canvasTex, glowTex, puffTex, ringTex, FX, HIT, venom, smite, jumpCue: on => $('tJump').classList.toggle('call', on), ray, sphereHit, collide, hitMark, gainUlt, drop, spawnDrones, bolt, bossBar, toBoss, checkpoint, quayTex: quay, said: true, G: () => G, drones: () => drones, killDrone: e => damageDrone(e, Math.max(1, e.hp) + 1, true), blastDrones: (p, r, d) => { for (const e of [...drones]) if (e.o.position.distanceTo(p) < r) damageDrone(e, d, true); }, sees: m => { const v = tmp3.copy(camera.position).sub(m).clone(), l = v.length(); return trace(m, v.normalize(), l, true).type === null; },
    puffTex, trace, arc, travel, enter, ending: n => n || !(packSrc || vipOpen) ? ending(n) : fork(), clear: (a, b) => { const v = b.clone().sub(a), l = v.length(); return trace(a, v.normalize(), l, true).type === null; }, safe: s => G.invul = s, isFin, startFinale };
  port = acts.port = makePort(kit); port.chief = port.kraken;
  boss = makeBoss(); mate = makeMate(); reset('normal', 'port'); for (const k of port.kraken.arms) k.o.visible = true; port.kraken.o.visible = true; camera.position.set(0, 2, 15); await warm0(); reset('normal', 'rig'); store.set('check', keep);
  boss.o.visible = true; camera.position.set(0, 2, 10); boss.o.position.set(0, -10, -44); await warm0(); boss.reset(); $('loading').hidden = true; $('start').hidden = false; show('title'); requestAnimationFrame(frame);
  for (const n in STORY) new Image().src = introFile(n, 'jpg');
  for (const n of ['rig', 'jungle', 'halla']) new Image().src = rushArt(n);
  for (const n of MUSIC) loadSound(n).then(() => startLoop(n));
  loadVoices(); loadGuns(); loadItems();
  vipLoad(vip);
  fetchWild().catch(() => {});   // 2판과 3판은 첫 화면이 뜬 뒤에 조용히 받아 둔다
}
// 무기 4종은 첫 화면이 뜬 뒤에 받는다. 그전에는(못 받아도) guns.js가 코드로 만든 총을 쓴다.
// 총구는 -x, 전체 길이는 len. yaw는 받은 모델을 돌리는 각도, tip은 총구 불꽃 자리[위, 앞], ads는 조준할 때 총 높이
const GUN_FIT = { shotgun: { len: 1.9, yaw: Math.PI / 2, tip: [.035, .36] }, sniper: { len: 2.25, yaw: Math.PI / 2, tip: [.021, .42] }, harpoon: { len: 2.1, yaw: Math.PI / 2, tip: [.056, .39] }, citrus: { len: 1.8, yaw: Math.PI / 2, tip: [.034, .33], ads: -.125 } };
function fitGun(m, F) {
  const g = new THREE.Group(), hold = new THREE.Group(); m.rotation.y = F.yaw; hold.add(m); const box = new THREE.Box3().setFromObject(hold), k = F.len / (box.max.x - box.min.x), c = box.getCenter(V3()); hold.scale.setScalar(k); hold.position.copy(c).multiplyScalar(-k); g.add(hold);
  m.traverse(o => { if (o.isMesh) { o.material.side = THREE.DoubleSide; for (const t of ['map', 'normalMap', 'roughnessMap']) if (o.material[t]) renderer.initTexture(o.material[t]); } });   // 처음 꺼내 들 때 멈칫하지 않게: 그림은 미리 올리고, 셰이더는 소총과 같은 것을 쓴다
  return g;
}
function loadGuns() {
  const gl = new GLTFLoader();
  return Promise.all(Object.entries(GUN_FIT).map(([n, F]) => gl.loadAsync(asset(n, 'glb')).then(({ scene: m }) => {
    const g = fitGun(m, F);
    const i = CFG.weapons.findIndex(w => w.id === n), v = views[i], put = () => {
      if (running && v.visible) return setTimeout(put, 500);   // 쏘는 도중에 손에 든 총이 바뀌지 않게, 다른 총을 들 때까지 기다린다
      models[n] = { scene: g }; holdGun(v, n); v.userData.muzzle.set(0, F.tip[0], -F.tip[1]); if (F.ads) CFG.weapons[i].adsY = F.ads; armory.renew(n);
    };
    put();
  }).catch(() => {})));
}
// 전복과 고등어도 첫 화면 뒤에 받는다. 못 받으면 코드로 만든 모양이 나온다. 가장 긴 쪽을 x축으로 눕혀 길이를 맞춘다
const ITEM_FIT = { abalone: { yaw: Math.PI / 2, tilt: 0 }, mackerel: { yaw: Math.PI / 2, tilt: 0 } };
function loadItems() {
  const gl = new GLTFLoader();
  return Promise.all(Object.entries(ITEM_FIT).map(([n, F]) => gl.loadAsync(asset(n, 'glb')).then(({ scene: s }) => {
    s.rotation.set(F.tilt, F.yaw, 0, 'YXZ'); s.updateMatrixWorld(true); const src = []; s.traverse(o => { if (o.isMesh) { const q = o.geometry.clone(); for (const k of ['position', 'normal']) { const a = q.attributes[k]; if (a && a.normalized) { const f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) f.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3); q.setAttribute(k, new THREE.BufferAttribute(f, 3)); } } q.applyMatrix4(o.matrixWorld); src.push([q, o.material]); } });
    const box = new THREE.Box3(); for (const [q] of src) { q.computeBoundingBox(); box.union(q.boundingBox); } const c = box.getCenter(V3()), k = ITEMS[n].len / (box.max.x - box.min.x);
    for (const [q, m] of src) { q.translate(-c.x, -c.y, -c.z).scale(k, k, k); for (const t of ['map', 'normalMap', 'roughnessMap']) if (m[t]) renderer.initTexture(m[t]); }
    const bend = { value: 0 }, mats = src.map(([, m]) => { m.emissive = new THREE.Color(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = .22; return n === 'mackerel' ? flexible(m, bend, ITEMS[n].len / 2) : m; });
    ITEMS[n].make = () => { const g = new THREE.Group(); src.forEach(([q], i) => { const m = new THREE.Mesh(q, mats[i]); m.frustumCulled = false; g.add(m); }); return { o: g, bend: n === 'mackerel' ? bend : null }; };
  }).catch(e => console.warn(n, e))));
}
// 모델 파일은 한꺼번에 받고, 푸는 일은 하나씩 쉬어 가며 한다
async function glbs(names, url) {
  const gl = new GLTFLoader(), files = names.map(async n => { const r = await fetch(await url(n)); if (!r.ok) throw Error(`${n} ${r.status}`); return r.arrayBuffer(); }); files.forEach(f => f.catch(() => {}));
  for (const [i, n] of names.entries()) { models[n] = await gl.parseAsync(await files[i], ''); await rest(); }
}
let wildFiles = null, wildBuild = null; const wildTex = {};
const fetchWild = () => wildFiles ||= (async () => {
  const tl = new THREE.TextureLoader(), all = [glbs(['ant', 'bee', 'hive', 'hornet', 'head', 'seg', 'tree', 'tiger', 'wyvern', 'dragon', 'magma'], n => asset(n, 'glb'))];
  for (const n of ['moss', 'rock', 'sky_forest', 'sky_halla']) all.push(tl.loadAsync(`assets/${n}.jpg`).then(t => { t.colorSpace = THREE.SRGBColorSpace; if (n.startsWith('sky')) { t.mapping = THREE.EquirectangularReflectionMapping; t.wrapS = THREE.RepeatWrapping; } wildTex[n] = t; }));
  await Promise.all(all);
})().catch(e => { wildFiles = null; throw e; });
// 무대 준비. 한꺼번에 하면 화면이 멈추므로 잘게 나누고, 사이마다 화면이 한 번 그려질 때까지 쉰다. 인트로가 나오는 동안에는 일한 시간(busy)만큼 더 쉬어서 영상에 양보한다. 탭이 가려지면 화면을 그리지 않으므로 0.1초 뒤에 이어 간다
const WAIT = '다음 무대를 불러오는 중', rest = (busy = 0) => new Promise(r => { const go = () => { clearTimeout(t); cancelAnimationFrame(f); setTimeout(r, introOn ? clamp(busy, 16, 150) : 0); }, t = setTimeout(go, 100), f = requestAnimationFrame(go); }), stage = async s => { $('waitText').textContent = s; await rest(); };
const wildBase = text => wildBuild ||= (async () => {
  await stage(text || WAIT); await fetchWild(); await stage(text || '적과 지형을 만드는 중');
  wild = makeWild({ ...KIT, tex: wildTex, ...WILD_ART });
})().catch(e => { wildBuild = null; throw e; });
// 판마다 쓰는 하늘, 무대, 적 모델. 준비가 끝난 무대만 acts에 올린다
const WILD_PART = {
  jungle: { name: '곶자왈', sky: 'sky_forest', acts: ['trail', 'jungle'], art: ['ant', 'bee', 'hive', 'head', 'seg', 'tree', 'nest'] },
  halla: { name: '한라산', sky: 'sky_halla', acts: ['rail', 'halla'], art: ['tiger', 'wyvern', 'dragon', 'hornet', 'magma', 'nest', 'bee'] },
}, wildParts = {};
const readyPart = k => wildParts[k] ||= (async () => {
  const P = WILD_PART[k]; if (P.text) { await stage(P.text); await packBase(P.text); } else await wildBase(); await stage(`${P.name}의 하늘을 그리는 중`);
  const pm = new THREE.PMREMGenerator(renderer), map = pm.fromEquirectangular(wildTex[P.sky]).texture; pm.dispose(); for (const n of P.acts) Object.assign(ENV[n], { sky: wildTex[P.sky], map });
  const art = P.art.map(n => wild.art[n]?.s).filter(Boolean); await stage(`${P.name}의 적을 준비하는 중`);
  for (const m of art) for (const t of texturesOf(m)) { renderer.initTexture(t); await rest(); }
  for (const n of P.acts) { await stage(`${P.name}의 무대를 준비하는 중`); await warmStage(n, art); }
  for (const n of P.acts) acts[n] = wild[n]; $('waitText').textContent = WAIT;
})().catch(e => { delete wildParts[k]; $('waitText').textContent = WAIT; throw e; });
// 무대를 만드는 일은 쪼갤 수 없어 잠깐 멈춘다. 인트로 영상에 걸리지 않게 난이도를 고르는 동안이나 화면이 어두운 동안 먼저 해 둔다
const ahead = n => { const w = WHERE[n] || n, P = Object.values(WILD_PART).find(P => P.acts.includes(w)); if (P) (P.text ? packBase(P.text) : wildBase()).catch(() => {}); };
// 인트로가 나오는 동안 그 판의 무대를 미리 준비한다. 실패하면 인트로가 끝난 뒤 다시 한다
const early = n => { const w = WHERE[n] || n; if (Object.values(WILD_PART).some(P => P.acts.includes(w))) readyStage(w).catch(() => {}); };
const texturesOf = s => { const T = new Set(); s.traverse(o => { if (o.isMesh) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) { const t = o.material[k]; if (t) { if (!isTouch) t.anisotropy = 8; T.add(t); } } }); return T; };
// 잠깐 그 무대로 바꿔서 f를 하고 곧바로 되돌린다. 쉬는 사이에 다른 화면이 그려져도 섞이지 않는다
function inStage(n, art, f) {
  const was = world, had = acts[n], p = camera.position.clone(), q = camera.quaternion.clone(); acts[n] = wild[n]; scene.add(...art); art.forEach(m => m.position.set(0, 1, 5)); setWorld(n); camera.position.set(0, 2, 15); camera.rotation.set(0, 0, 0);
  const others = Object.keys(wild).filter(k => k !== n && wild[k].group).map(k => wild[k].group); scene.remove(...others);   // 다른 판의 재료까지 만들지 않게 잠깐 뺀다
  try { return f(); } finally { scene.add(...others); setWorld(was); if (!had) delete acts[n]; art.forEach(m => { scene.remove(m); m.position.set(0, 0, 0); }); camera.position.copy(p); camera.quaternion.copy(q); }
}
async function warmStage(n, art) {
  await inStage(n, art, () => inBuffer(() => renderer.compileAsync(scene, camera))); await rest();
  // 처음 그릴 때가 가장 오래 걸린다. 하늘부터 그리고 물체를 하나씩 그려 두며, 한 번에 12ms쯤 일하면 쉰다. 빛은 끄면 셰이더가 달라지므로 그대로 두고, 빛이 달린 묶음과 부품이 많은 묶음은 속을 나눈다
  const all = [], cut = o => { if (o.isLight) return; let l = false, m = 0; o.traverse(x => { l ||= x.isLight; m += !!x.isMesh; }); if (!l && (m < 7 || o.isMesh)) all.push(o); else o.children.forEach(cut); };
  inStage(n, art, () => scene.children.forEach(o => o === wild[n].group ? o.children.forEach(cut) : o.visible && cut(o)));   // 손에 든 총과 짝꿍처럼 무대 밖에 있는 것도 이 판의 빛으로 다시 준비한다
  for (let i = -1; i < all.length;) {
    const from = performance.now();
    inStage(n, art, () => { const seen = all.map(o => o.visible); all.forEach(o => o.visible = false); const t = performance.now(); try { do { if (all[i]) all[i].visible = true; inBuffer(() => renderer.render(scene, camera)); if (all[i]) all[i].visible = false; } while (++i < all.length && performance.now() - t < 12); } finally { all.forEach((o, k) => o.visible = seen[k]); } });
    await rest(performance.now() - from);
  }
  inStage(n, art, () => { ambience(.016); composer.render(); }); await rest();
}
const readyWild = async () => { await readyPart('jungle'); await readyPart('halla'); };
/* ───────── 추가 판 꾸러미: 판의 이름·대사·빛은 PACK에, 만드는 법은 build에 들어 있다 ─────────
   src = { module, url(이름, 확장자) }. 목록만 먼저 등록하고, 모델은 그 판에 처음 갈 때 받는다 */
let packBuild = null; const PACK_ART = { cave: ['bat', 'spider', 'chead', 'cseg'], ieodo: ['shark', 'knight', 'emperor'] };   // 판마다 나오는 적 모델
function addPack(src) {
  packSrc = src; const P = src.module.PACK; Object.assign(ENV, P.env); Object.assign(PLACES, P.places); Object.assign(WHERE, P.where); Object.assign(STAGES, P.stages); Object.assign(LINES, P.lines); Object.assign(TIPS, P.lose); Object.assign(NEXT, P.next); Object.assign(SAY, P.say); Object.assign(STORY, P.story); Object.assign(WIN, P.win);
  for (const k in PACK_ART) { const name = STAGES[k].slice(3), sky = P.env[k].sky; WILD_PART[k] ||= { name, text: `${name}${(name.charCodeAt(name.length - 1) - 0xAC00) % 28 ? '을' : '를'} 준비하는 중`, sky, acts: Object.keys(P.env).filter(n => P.env[n].sky === sky), art: PACK_ART[k] }; }
}
// 추가 무기: 모델을 받아 무기 목록 끝에 붙인다. 다음 출격부터 쓸 수 있다
const readyGuns = async () => {
  const { module: M, url } = packSrc, gl = new GLTFLoader(), got = await Promise.all(M.GUNS.map(async w => gl.loadAsync(await url(w.id, 'glb')))); if (packGuns) return;
  packGuns = M.makeGuns({ ...KIT, act: () => act, boss: () => boss, port: () => port, trace, isFoe, blast, damageDrone });
  M.GUNS.forEach((w, k) => { const F = w.fit; models[w.id] = { scene: fitGun(got[k].scene, F) }; CFG.weapons.push(w); makeView(w, 6 + k).userData.muzzle.set(0, F.tip[0], -F.tip[1]); armory.renew(w.id); });
  packGuns.warm.forEach(o => o.visible = true); const done = inBuffer(() => renderer.compileAsync(scene, camera)); packGuns.warm.forEach(o => o.visible = false); await done;
};
// 추가 판의 모델과 하늘을 받아 무대를 만든다. 데우는 일은 2판, 3판과 똑같이 readyPart가 그 판 것만 나눠서 한다
const packBase = text => packBuild ||= (async () => {
  await wildBase(text); const { module: M, url } = packSrc, tl = new THREE.TextureLoader();
  await Promise.all([glbs(M.PACK.models, n => url(n, 'glb')), ...M.PACK.tex.map(async n => tl.loadAsync(await url(n, 'jpg')).then(t => { t.colorSpace = THREE.SRGBColorSpace; if (n.startsWith('sky')) t.mapping = THREE.EquirectangularReflectionMapping; t.wrapS = THREE.RepeatWrapping; wildTex[n] = t; }))]);
  await stage(text); const w = M.build({ ...KIT, tex: wildTex }, wild.kit); Object.assign(wild, w.acts); Object.assign(wild.art, w.art); await rest();
})().catch(e => { packBuild = null; throw e; });
const readyStage = n => readyPart(Object.keys(WILD_PART).find(k => WILD_PART[k].acts.includes(n)) || 'jungle');
// 모델마다 다른 앞 방향과 약점 위치. 위치는 [옆, 위, 앞]을 모델 크기에 대한 비율로 적는다
const WILD_ART = { yaw: { tiger: 0 }, tree: { height: 27, sink: 2.9 }, dragon: { core: [0, .29, .36], mouth: [0, .2, .47], parts: [[0, -.08, .2, .12], [0, -.1, -.06, .11], [0, .1, .27, .08], [.1, -.35, .24, .07], [-.1, -.35, .24, .07], [.1, -.34, -.12, .07], [-.1, -.34, -.12, .07], [0, -.12, -.3, .06], [.25, .22, .16, .11], [-.25, .22, .16, .11], [.4, .25, .17, .09], [-.4, .25, .17, .09]] } };
// 첫 프레임 끊김 방지. 셰이더는 그릴 대상에 따라 달라지므로 후처리용 버퍼에 맞춰 만든다(화면용으로 만들면 버려지고 다시 만든다)
const inBuffer = f => { renderer.setRenderTarget(composer.readBuffer); try { return f(); } finally { renderer.setRenderTarget(null); } };
function upload() { for (const m of Object.values(models)) m.scene.traverse(o => { if (o.isMesh) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) if (o.material[k]) { if (!isTouch) o.material[k].anisotropy = 8; renderer.initTexture(o.material[k]); } }); for (const t of [glowTex, puffTex, flashTex, ringTex]) renderer.initTexture(t); }
function step0() { upload(); ambience(.016); inBuffer(() => renderer.compile(scene, camera)); composer.render(); }
// 첫 로딩용. 셰이더를 뒤에서 만드는 동안 화면이 멈추지 않게 기다린다
async function warm0() { upload(); await breath(); ambience(.016); await inBuffer(() => renderer.compileAsync(scene, camera)); composer.render(); await breath(); }
const breath = () => new Promise(r => setTimeout(r, 0));
load().catch(e => { console.error(e); $('loadText').textContent = '게임을 불러오지 못했어요. 새로고침해 주세요. 계속 안 되면 크롬이나 사파리 최신 버전으로 열어 주세요.'; });
if (debug) window.D = { get slope() { return slope; }, addPack, readyGuns, get packGuns() { return packGuns; }, THREE, CFG, player, FX, keys, scene, camera, start, step, swap, fire, ult, radio, hurt, get G() { return G; }, get boss() { return boss; }, get mate() { return mate; }, get drones() { return drones; }, get port() { return port; }, setWorld, pick, armory, acts, readyWild, travel, auto, QUALITY, setQuality, resize, composer, bloom, stepUlt, endUlt, art: WILD_ART, get world() { return world; }, get sun() { return sunLight; }, nearest, surfs, setAim, drop, get pickups() { return pickups; }, ITEMS, startFinale, isFin, minions, RUSH, reset, toBoss, gunPivot, show, store, nextStage, touch, render: () => { ambience(.016); composer.render(); }, hold: v => fireHeld = v, aim: v => aimHeld = v, run: v => running = v, trace, damageDrone, renderer };
