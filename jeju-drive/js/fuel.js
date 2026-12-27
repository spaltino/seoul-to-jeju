// 주유소와 기름(배터리) 게이지
import * as T from 'three';
import { VIP } from './vip.js?v=190';
import { clamp, lerp, sm } from './map.js?v=190';
import { vc, ring } from './props.js?v=190';
import * as X from './tex.js?v=190';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';

// 실제 제주 주유소 자리 (OpenStreetMap). [위도-33, 경도-126] x 10000
const REAL = [2227,2477,2265,2874,2279,2572,2293,2605,2341,4838,2355,2674,2448,5599,2466,3331,2473,5604,2474,5191,2475,5259,2480,5691,2480,5127,2481,5162,2498,4998,2502,4935,2504,2845,2507,4308,2515,5630,2527,4494,2527,4694,2528,5715,2530,5508,2538,5763,2545,5785,2546,5713,2552,4138,2558,4134,2568,5776,2583,4066,2601,6201,2614,5372,2640,5588,2642,3938,2643,3734,2660,5763,2720,5858,2734,1960,2746,6638,2749,5896,2767,7118,2776,3601,2843,6334,2847,7210,2889,7502,2890,3240,2895,3522,2901,5945,3100,3410,3374,8427,3495,1846,3529,2982,3590,8224,3605,2098,3765,8733,3843,8789,3847,2445,4057,2710,4086,2628,4153,2759,4171,2646,4215,2748,4244,2679,4252,6749,4276,9076,4355,7350,4385,8758,4442,3007,4470,9147,4513,9090,4536,9133,4560,5473,4562,4441,4565,3825,4598,5384,4611,3220,4620,4504,4633,4520,4639,9098,4641,3157,4652,3447,4673,4573,4675,3550,4684,4596,4694,4607,4712,4610,4716,6782,4746,3782,4757,6366,4760,4895,4778,4921,4780,4690,4789,6432,4798,4710,4802,4000,4810,5214,4817,4453,4817,5306,4823,4752,4826,5155,4834,5350,4840,4071,4843,5364,4852,4929,4854,4121,4856,6018,4858,4860,4866,5418,4888,4698,4890,4311,4893,5516,4896,5967,4902,4811,4914,5273,4918,5902,4919,5260,4921,5275,4924,5383,4926,4247,4928,5095,4931,5059,4939,4637,4940,4864,4941,5346,4943,4703,4949,4616,4951,4572,4959,4685,4959,5359,4969,5367,4981,4564,4986,5027,4992,5144,4995,5034,4996,5190,5001,5097,5005,5252,5005,5113,5032,4653,5039,5623,5044,5019,5046,5619,5047,4992,5049,5138,5049,5473,5050,4975,5057,9537,5058,5382,5059,5579,5069,5561,5086,5413,5107,5630,5112,5719,5114,5811,5118,5791,5119,5498,5135,5435,5137,5664,5141,5386,5149,5621,5153,5590,5178,5343,5181,8643,5195,5956,5211,8582,5212,5877,5292,8123,5306,8373,5313,6227,5315,6326,5343,6216,5358,6252,5366,6607,5368,6749,5371,6596,5388,6411,5398,6738,5407,8218,5431,6581,5551,7526];
const HC = 64, key = (i, j) => (i + 1000) * 4096 + j + 1000, U0 = 17, V0 = -8.6, V1 = 11.2; // 마당: 길 방향 ±17m, 길 쪽 -8.6m에서 안쪽 11.2m까지
const uv = (p, x, z) => [(x - p.ax) * p.dx + (z - p.az) * p.dz, (x - p.ax) * p.lx + (z - p.az) * p.lz];
export const around = (C, x, z) => C.fh?.get(key(Math.floor(x / HC), Math.floor(z / HC)));
export const inLot = (C, x, z, m = 1.5) => { const l = around(C, x, z); if (l) for (const p of l) { const [u, v] = uv(p, x, z); if (Math.abs(u) < U0 + m && v > V0 - m && v < V1 + m) return p; } return null; };
export const onLot = (C, P) => { for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4) || 1; for (let k = 0; k < n; k++) if (inLot(C, lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n))) return true; } const c = P.reduce((s, q) => [s[0] + q[0] / P.length, s[1] + q[1] / P.length], [0, 0]); return !!inLot(C, c[0], c[1]); };

// 자리 고르기: 실제 위치에서 가까운 큰길 옆, 다른 길과 겹치지 않고 반듯한 곳
export function lots(C, to, gap) {
  const L = C.fuels = [], H = C.fh = new Map(), big = r => r.t != 'lane' && r.t != 'ap' && r.t != 'gate' && !r.slim && !r.nl && !r.dt && !r.rt && !r.one && r.len > 70, air = C.air || [];
  const ok = (r, s, k) => {
    if (s < 26 || s > r.len - 26) return null; const q = C.at(r, s), a = C.at(r, s - 20), b = C.at(r, s + 20), dx = q.dx * k, dz = q.dz * k, lx = -dz, lz = dx, w = r.w / 2, y = C.road(q.x, q.z); if (a.dx * b.dx + a.dz * b.dz < .97 || Math.abs(C.road(a.x, a.z) - C.road(b.x, b.z)) > 1.9) return null;
    for (let u = -20; u <= 20; u += 5) for (let v = 2; v <= 22; v += 4) { const x = q.x + dx * u + lx * (w + v), z = q.z + dz * u + lz * (w + v); if (!C.inside(x, z, 30)) return null; const h = C.bil(C.raw, x, z); if (h < 2 || Math.abs(h - y) > 5) return null; const n = C.near(x, z, 12); if (n && (n.r != r && n.e < 2.5 || n.r == r && n.e < v - 3)) return null; }
    const ax = q.x + lx * (w + 9), az = q.z + lz * (w + 9); for (const p of L) if (Math.hypot(p.ax - ax, p.az - az) < gap) return null; for (const p of C.pads || []) if (Math.hypot(p.ax - ax, p.az - az) < 95) return null; if (C.dt && Math.hypot(C.dt.lot[0] - ax, C.dt.lot[1] - az) < 70) return null;
    for (const [, p] of air) for (let i = 0; i < p.length; i += 2) if (Math.hypot(p[i] - ax, p[i + 1] - az) < 60) return null; return { id: L.length, r, s, x: q.x, z: q.z, dx, dz, lx, lz, ax, az, y: y - .14 };
  };
  for (let i = 0; i < REAL.length; i += 2) {
    const [x, z] = to(33 + REAL[i] / 1e4, 126 + REAL[i + 1] / 1e4); if (!C.inside(x, z, 40)) continue; const n = C.near(x, z, 90, big); if (!n) continue; const k = (x - n.px) * -n.dz + (z - n.pz) * n.dx < 0 ? -1 : 1; let p = null;
    for (const d of [0, 10, -10, 22, -22, 36, -36, 52, -52]) if (p = ok(n.r, n.s + d, k) || ok(n.r, n.s + d, -k)) break; if (!p) continue; L.push(p);
    for (let a = Math.floor((p.ax - 47) / HC); a <= Math.floor((p.ax + 47) / HC); a++) for (let b = Math.floor((p.az - 47) / HC); b <= Math.floor((p.az + 47) / HC); b++) { const q = key(a, b); (H.get(q) || H.set(q, []).get(q)).push(p); }
  }
  return L;
}
// 공항 지도: 위도와 경도를 지도 자리로 옮긴다 (island.js의 toIho와 같은 셈)
const KA = Math.cos(33.5015 * Math.PI / 180) * 111320; export const toA = (la, lo) => { const dx = (lo - 126.4715) * KA - 2060, dz = -(la - 33.5015) * 110950 + 400, d = Math.hypot(dx, dz) || 1e-6, f = 1 + (.58 / .4 - 1) * 450 * Math.tanh(d / 450) / d; return [(2060 + dx * f) * .4, (dz * f - 400) * .4]; };
export function airLots(C) { lots(C, toA, 260); for (let k = 0; k < C.h.length; k++) if (C.rd[k] < 26) C.h[k] = level(C, C.x0 + (k % C.nx) * C.c, C.z0 + (k / C.nx | 0) * C.c, C.h[k], C.rd[k]); }
// 마당 둘레의 땅을 길 높이로 고른다. e: 길 가장자리에서 잰 거리
export function level(C, x, z, v, e) { const l = around(C, x, z); if (l) for (const p of l) { const d = Math.hypot(x - p.ax, z - p.az); if (d < 46) return lerp(lerp(v, p.y, sm(0, 6, e)), v, sm(23, 46, d)); } return v; }

// ---------- 주유소 모형 ----------
let KIT; const NAME = '수달주유소';
function kit() {
  if (KIT) return KIT; const bx = (w, h, d, x, y, z, c) => vc(new T.BoxGeometry(w, h, d).translate(x, y, z), c), cy = (r, h, x, y, z, c, n = 18) => vc(new T.CylinderGeometry(r, r, h, n).translate(x, y, z), c), W = '#f1efe8', T1 = '#1f8f92', O = '#ef8a24', K = '#2b3032', G = '#b9bdbb', L = [];
  // 지붕과 기둥
  L.push(bx(15, .74, 9.4, 0, 5.86, 0, W), bx(15.16, .2, 9.56, 0, 5.62, 0, T1), bx(14.7, .04, 9.1, 0, 5.5, 0, '#ffffff'), bx(15.16, .1, 9.56, 0, 6.22, 0, O)); for (const x of [-6, 6]) L.push(bx(.42, 5.5, .42, x, 2.75, 0, W), bx(.5, .9, .5, x, .45, 0, T1));
  // 주유기 섬
  L.push(bx(10.4, .16, 1.3, 0, .08, 0, G)); for (const x of [-5, 5]) L.push(cy(.09, .9, x, .55, -.5, O), cy(.09, .9, x, .55, .5, O));
  const pump = (x, a, t) => { L.push(bx(1.0, 1.75, .62, x, 1.03, 0, W), bx(1.04, .34, .66, x, 1.8, 0, a), bx(1.02, .2, .64, x, .28, 0, K)); for (const s of [-1, 1]) { L.push(bx(.62, .34, .03, x, 1.42, s * .32, '#16302f'), bx(.5, .1, .035, x, 1.42, s * .325, '#8ff0d0')); for (const [d, c] of t) L.push(bx(.13, .3, .1, x + d, 1.02, s * .36, c), bx(.05, .16, .14, x + d, .86, s * .4, K)); } };
  pump(-2.9, O, [[-.28, '#2c9a4b'], [0, '#e2b93b'], [.28, '#2c9a4b']]); L.push(bx(.9, 2.0, .6, 2.9, 1.16, 0, '#f6f8f7'), bx(.94, .18, .64, 2.9, 2.1, 0, '#2f7fe0'), bx(.92, .2, .62, 2.9, .28, 0, K)); for (const s of [-1, 1]) L.push(bx(.6, .46, .03, 2.9, 1.62, s * .31, '#12233c'), bx(.44, .1, .035, 2.9, 1.66, s * .315, '#69d0ff'), bx(.16, .24, .16, 3.12, 1.0, s * .36, K), cy(.05, .3, 2.66, .98, s * .36, '#2f7fe0'));
  // 사무실: 유리문과 창
  L.push(bx(10, 3.2, 3.2, -1, 1.6, 9.2, W), bx(10.3, .22, 3.5, -1, 3.3, 9.2, T1), bx(10.04, .4, 3.24, -1, .2, 9.2, '#8d9290')); for (const x of [-4.6, -2.2, 2.6]) L.push(bx(2.1, 1.5, .06, x, 1.72, 7.58, '#2b4650'), bx(2.24, .07, .1, x, 2.5, 7.57, G), bx(2.24, .07, .1, x, .95, 7.57, G)); L.push(bx(1.5, 2.3, .06, .2, 1.3, 7.58, '#33525c'), bx(.06, 2.3, .1, .2, 1.3, 7.56, G), bx(1.66, .08, .1, .2, 2.5, 7.56, G));
  // 자판기, 타이어 공기 넣는 곳, 간판 기둥
  L.push(bx(.95, 1.85, .8, 5.0, .95, 8.2, '#c9372c'), bx(.7, 1.0, .03, 5.0, 1.2, 7.79, '#dff1f4'), cy(.34, .22, 6.6, .11, 8.6, K), cy(.34, .22, 6.6, .33, 8.6, K), cy(.34, .22, 6.6, .55, 8.6, K)); L.push(cy(.05, .05, 6.6, .02, 8.6, K));
  const body = mergeGeometries(L), pole = mergeGeometries([bx(.28, 5.6, .28, 0, 2.8, 0, G), bx(.3, 3.0, 2.5, 0, 4.5, 0, T1)]); // 지붕 아래 조명
  const lamp = mergeGeometries([-5, 0, 5].flatMap(x => [-2.6, 2.6].map(z => new T.BoxGeometry(1.5, .05, .7).translate(x, 5.47, z)))), pump2 = (g, x, y, s, c) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = c; g.beginPath(); g.roundRect(-9, -13, 15, 26, 2.5); g.fill(); g.lineWidth = 2.6; g.strokeStyle = c; g.beginPath(); g.moveTo(6, -7); g.lineTo(12, -2); g.lineTo(12, 8); g.stroke(); g.fillStyle = '#12302f'; g.fillRect(-6, -9.5, 9, 7); g.restore(); }, bolt = (g, x, y, s, c) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = c; g.beginPath(); [[2, -14], [-9, 3], [-1, 3], [-3, 14], [9, -4], [1, -4]].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.fill(); g.restore(); };
  const sg = X.tx(X.cv(1024, 512, g => { // 위 절반: 지붕 간판 · 아래 절반: 기둥 간판
    g.fillStyle = '#f1efe8'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#17696c'; g.font = `92px ${X.FB}`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(NAME, 470, 68); pump2(g, 130, 64, 3, '#ef8a24'); bolt(g, 800, 64, 3, '#2f7fe0'); g.font = `52px ${X.FB}`; g.fillText('충전', 890, 68);
    g.fillStyle = '#1f8f92'; g.fillRect(0, 140, 430, 372); g.fillStyle = '#fff'; g.font = `66px ${X.FB}`; g.fillText('수달', 215, 190); g.fillText('주유소', 215, 262); for (const [y, t, c] of [[350, '기름', 0], [446, '충전', 1]]) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(28, y - 40, 374, 80, 14); g.fill(); c ? bolt(g, 100, y, 2.2, '#2f7fe0') : pump2(g, 100, y, 2.2, '#ef8a24'); g.fillStyle = '#17383a'; g.font = `58px ${X.FB}`; g.fillText(t, 252, y + 4); }
  })), face = (w, h, x, y, z, ry, a) => { const g = new T.PlaneGeometry(w, h).rotateY(ry).translate(x, y, z), q = g.attributes.uv; for (let i = 0; i < 4; i++) q.setXY(i, lerp(a[0], a[2], q.getX(i)), lerp(a[1], a[3], q.getY(i))); return g; }, A = [0, .75, 1, 1], B = [0, 0, .42, .727];
  const sign = mergeGeometries([face(4.9, .6, 0, 5.92, -4.79, Math.PI, A), face(4.9, .6, 0, 5.92, 4.79, 0, A), face(4.9, .6, 7.6, 5.92, 0, Math.PI / 2, A), face(4.9, .6, -7.6, 5.92, 0, -Math.PI / 2, A)]), board = mergeGeometries([face(2.4, 2.9, -.16, 4.5, 0, -Math.PI / 2, B), face(2.4, 2.9, .16, 4.5, 0, Math.PI / 2, B)]);
  return KIT = { body, lamp, sign, pole, board, m: new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, envMapIntensity: .8 }), l: new T.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4dc', emissiveIntensity: .9 }), s: new T.MeshStandardMaterial({ map: sg, roughness: .6, emissive: '#ffffff', emissiveMap: sg, emissiveIntensity: .18 }), slab: new T.MeshStandardMaterial({ vertexColors: true, roughness: .93, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }) };
}
// 모서리를 도는 방향: 모형의 x = 길 방향, z = 길에서 멀어지는 쪽
export function station(W, p) {
  const C = W.C, K = kit(), y = C.land(p.ax, p.az), ry = Math.atan2(-p.dz, p.dx), at = (u, v) => [p.ax + p.dx * u + p.lx * v, p.az + p.dz * u + p.lz * v], put = (g, m, cast, x = p.ax, z = p.az, Y = y) => { const e = W.add(g, m, { cast }); e.position.set(x, Y, z); e.rotation.y = ry; return e; };
  if (W.keep) for (const g of [K.body, K.lamp, K.sign, K.pole, K.board]) W.keep.add(g);
  { // 콘크리트 마당: 땅 모양을 그대로 따라간다
    const nu = 17, nv = 11, P = [], Q = [], I = [], a = new T.Color('#8f8e87'), b = new T.Color('#7b7a74'), c = new T.Color(); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = lerp(-U0, U0, i / nu), v = lerp(V0, V1, j / nv), [x, z] = at(u, v); P.push(x, C.ground(x, z) + .035, z); c.copy(a).lerp(b, .5 + .5 * Math.sin(u * 1.7 + v * 2.3) * Math.sin(v * 1.1 - u * .6)); if (Math.abs(v + 3.2) < 1.2 && Math.abs(u) < 7) c.multiplyScalar(.86); Q.push(c.r, c.g, c.b); if (i < nu && j < nv) { const k = j * (nu + 1) + i, w = nu + 1; I.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(Q, 3)); g.setIndex(I); g.computeVertexNormals(); W.add(g, K.slab, { order: .05 });
  }
  const hide = [put(K.body, K.m, 1), put(K.lamp, K.l, 0), put(K.sign, K.s, 0)], box = (u0, v0, u1, v1) => { const q = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]; return q.map((a, i) => [...a, ...q[(i + 1) % 4]]); };
  const S = [...box(-6, 7.6, 4, 10.8), ...box(-5.2, -.62, 5.2, .62), ...box(5, 7.8, 7, 9.1)], [px, pz] = at(14.4, -6.6), post = [px, pz, .3]; const poly = [at(-7.5, -4.7), at(7.5, -4.7), at(7.5, 10.8), at(-7.5, 10.8)], B = { p: poly, y, h: 6.2, ar: 170, key: 'f' + Math.round(p.ax) + ',' + Math.round(p.az), tint: ['#f1efe8', '#1f8f92', '#cfd2cf', '#8d9290', '#ef8a24'], hide };
  for (const [u, v] of [[-6, 0], [6, 0]]) { const [x, z] = at(u, v), q = [x, z, .3]; q.b = B; W.points.push(q); } for (const s of S) { s.b = B; W.solids.push(s); } post.o = [put(K.pole, K.m, 1, px, pz, C.land(px, pz)), put(K.board, K.s, 0, px, pz, C.land(px, pz))]; W.points.push(post); p.B = B;
}

// ---------- 게이지와 넣기 ----------
const KMH = 3.6, RANGE = 12000, LOW = .3; // 가득 채우면 게임 거리로 12km쯤 간다
export class Fuel {
  constructor(o) { this.o = o; this.v = new T.Vector3(); this.u = { value: 0 }; this.$ = i => document.getElementById(i); this.f = 1; const e = this.e = document.createElement('div'); e.className = 'far gas'; this.$('bubs').append(e); this.R = ring(this.u, 2.9); this.R.visible = false; o.S.add(this.R); this.S = o.store.get('fuel') || {}; this.k = 0; }
  get ev() { return !!this.o.me?.c.ev; }
  get free() { return !!VIP[this.o.me?.c.id]; } // VIP 차는 기름도 배터리도 닳지 않는다
  get dry() { return this.f <= 0; }
  save() { const { me, store } = this.o; if (!me || this.free) return; this.S[me.c.id] = +this.f.toFixed(3); store.set('fuel', this.S); }
  // 새로 출발할 때: 지난번에 남긴 만큼. 렌터카라 적어도 반은 채워 준다
  start(me) { this.me = me; for (const p of this.o.C.fuels || []) if (p.B?.off) p.B = null; this.f = this.free ? 1 : Math.max(.5, this.S[me.c.id] ?? 1); this.warn = this.f < LOW ? 1 : 0; this.out = 0; this.on = 0; this.full = 0; this.hold = 0; this.fit = 0; this.gauge(1); }
  // 차에 전해지는 힘: 다 떨어지면 천천히만 간다
  limit(i) { const { me } = this.o; if (!this.dry || !me) return i; const top = (me.alt ? 60 : 28) / KMH; return { ...i, gas: me.v > top ? 0 : i.gas * .55 }; }
  spot(p, w = this.ev) { const u = w ? 2.9 : -2.9; let v = -3.1; return [p.ax + p.dx * u + p.lx * v, p.az + p.dz * u + p.lz * v]; }
  nearest() { const { me, C } = this.o; let B = null, D = 1e9; for (const p of C.fuels || []) { if (p.B?.off) continue; const d = Math.hypot(p.ax - me.x, p.az - me.z); if (d < D) { D = d; B = p; } } return B && { p: B, d: D }; }
  far(d) { return d > 950 ? (d / 1000).toFixed(1) + 'km' : Math.max(10, Math.round(d / 10) * 10) + 'm'; }
  step(dt) {
    const { G, C, me, toast } = this.o; if (me && this.me != me) this.start(me); this.u.value = G.t; if (!me || G.mode != 'drive') { if (this.on) { this.on = 0; this.save(); } if (this.H) this.cable(null); this.show(0); this.R.visible = false; return; } if (this.C != C) { this.C = C; this.n = null; this.nt = 0; }
    if (!this.fit) { this.fit = 1; if (!G.free && G.left) { this.f = Math.max(this.f, Math.min(1, (G.left + (G.via ? G.rest || 0 : 0)) * 1.3 / RANGE)); this.warn = 0; } } // 긴 코스는 끝까지 갈 만큼 채워서 출발한다
    const ev = this.ev, v = Math.abs(me.v), n = this.n = (this.nt = (this.nt || 0) - dt) < 0 || !this.n ? (this.nt = .25, this.nearest()) : this.n && { p: this.n.p, d: Math.hypot(this.n.p.ax - me.x, this.n.p.az - me.z) };
    if (!this.on && !this.free) { this.f = Math.max(0, this.f - v * dt / RANGE); if ((this.sv = (this.sv || 0) - dt) < 0) { this.sv = 4; this.save(); } }
    if (this.f < LOW && !this.warn) { this.warn = 1; toast(`${ev ? '배터리가' : '기름이'} 얼마 안 남았어요!${n ? ` 가까운 주유소 ${this.far(n.d)}` : ''}`, 4.5); this.o.sound.note(880, .16); this.o.sound.note(660, .24, .18); }
    if (this.dry && !this.out) { this.out = 1; toast(`${ev ? '배터리가' : '기름이'} 다 떨어졌어요. 주유소까지 천천히 가요`, 5); }
    this.fill(dt, n, v); this.mark(n); this.gauge();
  }
  fill(dt, n, v) {
    const { me, toast, sound, W } = this.o, ev = this.ev, q = n && n.d < 20 && !n.p.B?.off ? uv(n.p, me.x, me.z) : null, yes = q && Math.abs(q[0]) < 8.5 && q[1] > -6.6 && q[1] < 6.4 && v * KMH < 3 && !me.alt && !me.wet;
    if (!yes) { if (this.on) { this.on = 0; this.cable(null); this.save(); } this.hold = 0; if (!q) this.full = 0; return; } if (this.full) return; this.hold += dt; if (this.hold < .4) return;
    if (this.f > .985 && !this.on) { this.full = 1; toast(this.free ? 'VIP 차는 기름을 넣지 않아도 돼요!' : ev ? '배터리가 이미 가득해요!' : '기름이 이미 가득해요!', 2); return; }
    if (!this.on) { this.on = 1; this.k = 0; this.cable(n.p, q); toast(ev ? '충전하는 중이에요. 잠깐만 기다려요' : '기름을 넣는 중이에요. 잠깐만 기다려요', 6); sound.hop(0); }
    this.f = Math.min(1, this.f + dt / 6); if ((this.k -= dt) < 0) { this.k = .3; sound.note(ev ? 520 + this.f * 420 : 300 + this.f * 260, .1, 0, ev ? 'sine' : 'triangle', .09); }
    if (this.f >= .999) { this.f = 1; this.on = 0; this.full = 1; this.warn = this.out = 0; this.cable(null); this.save(); toast(ev ? '충전 끝! 배터리가 가득 찼어요' : '가득 찼어요! 이제 출발해요', 3); for (const [f, w] of [[784, 0], [988, .1], [1318, .2]]) sound.note(f, .35, w, 'triangle', .15); } else if (this.f > LOW) this.warn = this.out = 0;
  }
  // 주유기에서 차까지 이어지는 호스
  cable(p, q) {
    const { S, me } = this.o; if (this.H) { S.remove(this.H); this.H.geometry.dispose(); this.H = null; } if (!p) return; const u = this.ev ? 3.1 : -2.9, s = Math.sign(q[1]) || -1, a = [p.ax + p.dx * u + p.lx * s * .42, me.y + 1.0, p.az + p.dz * u + p.lz * s * .42], c = Math.cos(me.yaw), n = Math.sin(me.yaw), side = (a[0] - me.x) * c - (a[2] - me.z) * n > 0 ? 1 : -1, b = [me.x + c * side * me.c.hw * .98 - n * me.c.L * .28, me.y + .82, me.z - n * side * me.c.hw * .98 - c * me.c.L * .28];
    const V = (A, k = 0) => new T.Vector3(A[0], A[1] + k, A[2]), m = V(a).lerp(V(b), .5); m.y = me.y + .22; this.H = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(a), V(a).lerp(m, .45).setY(me.y + .45), m, V(b).lerp(m, .35).setY(me.y + .5), V(b)]), 28, .035, 8), this.HM ||= new T.MeshStandardMaterial({ color: '#1d2022', roughness: .6 })); this.H.castShadow = true; S.add(this.H);
  }
  // 얼마 없을 때는 가까운 주유소를 화면에 알려 준다. 노란 원은 세울 자리
  mark(n) {
    const { me, C, cam, V } = this.o, r = this.R, near = n && !this.free && n.d < 130 && !n.p.B?.off && this.f < .985 && !me.alt && !me.wet; r.visible = !!near; if (near) { const [x, z] = this.spot(n.p); r.position.set(x, C.land(x, z) + .75, z); }
    let s = 0; if (n && this.f < LOW + .03 && !this.on && n.d > 14 && n.d < 9000) { const k = Math.min(1, 500 / n.d), c = cam.position, p = this.v.set(lerp(c.x, n.p.ax, k), lerp(c.y, n.p.y + 9, k), lerp(c.z, n.p.az, k)).project(cam); let x = p.x, b = p.z >= 1; if (b) x = x > 0 ? -1.2 : 1.2; const t = `${this.ev ? '충전' : '주유소'} ${this.far(n.d)}`; if (this.e.textContent != t) this.e.textContent = t; s = 1; this.e.style.transform = `translate(${clamp((x + 1) / 2 * V.w, V.w * .3, V.w * .7)}px,${clamp((1 - (b ? .3 : p.y)) / 2 * V.h, 150, V.h * .5)}px) translate(-50%,-100%)`; this.e.dataset.d = x < -.42 ? 'l' : x > .42 ? 'r' : ''; } this.show(s);
  }
  show(s) { if (s != this.sh) { this.sh = s; this.e.classList.toggle('on', !!s); } }
  gauge(all) { const g = this.$('fuel'), p = Math.ceil(this.f * 100), c = (this.ev ? 'ev' : '') + (this.free ? ' free' : this.on ? ' in' : this.f < .1 ? ' low out' : this.f < LOW ? ' low' : ''); if (all || p != this.gp) { this.gp = p; this.$('fuelB').style.width = p + '%'; g.setAttribute('aria-label', this.free ? '기름 걱정 없음' : `${this.ev ? '배터리' : '기름'} ${p}%`); } if (all || c != this.gc) { this.gc = c; g.className = c.trim(); } }
  // 작은 지도의 주유소
  map(g, f, w, h, r = 6.5, L = this.o.C.fuels) { for (const p of L || []) { if (p.B?.off) continue; const [x, y] = f(p.ax, p.az); if (x < 3 || y < 3 || x > w - 3 || y > h - 3) continue; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r + 1.6, 0, 7); g.fill(); g.fillStyle = '#1f8f92'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (r < 5) continue; g.fillStyle = '#fff'; g.fillRect(x - 3, y - 3.6, 4.4, 7.2); g.fillRect(x + 1.4, y - 1.8, 2, 1.2); g.fillRect(x + 2.6, y - 1.8, 1, 4.4); } }
}
