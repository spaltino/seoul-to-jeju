// 해발 200m 위쪽 길에 나오는 노루, 토끼, 뱀
import * as T from 'three';
import { clamp, lerp, rng } from './map.js?v=170';
import { beast, gait, vc } from './props.js?v=170';
import { inLot } from './fuel.js?v=170';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';

const HIGH = 200, COST = 5; // 해발 m, 치었을 때 깎이는 점수
const KIND = {
  deer: { n: '노루', o: '노루랑', r: .42, L: .7, sp: 3.7, see: 2.5, slow: .8, hi: '노루다! 먼저 건너가~' },
  hare: { n: '토끼', o: '토끼랑', r: .28, L: .2, sp: 4.6, see: 1.9, slow: .96, hi: '와, 토끼다! 깡충깡충!' },
  snake: { n: '뱀', o: '뱀이랑', r: .12, L: 1.0, sp: 1.05, see: 2.4, slow: .99, hi: '으악, 뱀이야! 천천히 지나가자!' }
};
let FUR; const fur = () => FUR ||= new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), one = L => { const m = new T.Mesh(mergeGeometries(L), fur()); m.castShadow = m.receiveShadow = true; return m; };
const egg = (x, y, z, a, b, c, col, n = 16) => vc(new T.SphereGeometry(1, n, n * .75 | 0).scale(a, b, c).translate(x, y, z), col);
function hare() { // 멧토끼
  const g = new T.Group(), B = (x, y, z) => new T.Color('#8a6a48').lerp(new T.Color(y < .13 ? '#e8dcc6' : '#6d5136'), y < .13 ? .8 : clamp((y - .2) * 2.2)).multiplyScalar(.93 + .07 * Math.sin(x * 71 + z * 57)), b = new T.Group(); g.add(b);
  const L = [egg(0, .23, -.10, .135, .16, .20, B), egg(0, .22, .10, .105, .125, .16, B), egg(0, .345, .235, .078, .082, .105, B), egg(0, .315, .315, .05, .045, .045, '#cdb698'), egg(0, .325, .358, .014, .010, .009, '#3a2620', 8), egg(0, .25, -.30, .052, .055, .045, '#f4efe4', 10)];
  for (const s of [-1, 1]) { L.push(egg(s * .066, .37, .262, .017, .019, .017, '#0c0908', 10), vc(new T.SphereGeometry(1, 12, 10).scale(.030, .135, .017).rotateX(-.35).rotateZ(-s * .16).translate(s * .042, .515, .17), '#8d6c4a'), vc(new T.SphereGeometry(1, 10, 8).scale(.018, .105, .008).rotateX(-.35).rotateZ(-s * .16).translate(s * .043, .512, .183), '#d9a894'), vc(new T.SphereGeometry(1, 8, 6).scale(.024, .03, .014).rotateX(-.35).translate(s * .062, .635, .127), '#2f2722'), egg(s * .098, .17, -.15, .06, .11, .11, B)); }
  b.add(one(L)); const leg = (z, a, y) => { const q = new T.Group(); q.position.set(0, y, z); q.add(one([-1, 1].flatMap(s => a ? [egg(s * .095, -.09, .05, .034, .028, .115, '#a5865f', 10)] : [egg(s * .055, -.08, .01, .026, .095, .03, '#94744f', 10), egg(s * .055, -.155, .03, .026, .02, .045, '#cdb698', 8)]))); b.add(q); return q; };
  g.userData = { b, hind: leg(-.16, 1, .12), fore: leg(.16, 0, .175) }; g.scale.setScalar(1.45); return g;
}
function snake() { // 몸을 물결처럼 움직이는 뱀
  const n = 64, m = 9, LEN = 1.9, FAT = 1.6, V = [], K = [], I = [], c = new T.Color(), R = rng(5), rad = t => t < .035 ? lerp(.018, .052, t / .035) : t < .085 ? lerp(.052, .034, (t - .035) / .05) : t < .3 ? lerp(.034, .052, (t - .085) / .215) : lerp(.052, .006, Math.pow((t - .3) / .7, 1.5));
  for (let i = 0; i <= n; i++) { const t = i / n, r = rad(t) * FAT; for (let j = 0; j < m; j++) { const a = j / m * 6.28319, u = Math.sin(a), band = Math.sin(t * 92) > .25; V.push(Math.cos(a) * r * 1.12, r * .9 + u * r * .9, LEN * (.5 - t)); c.set(u < -.35 ? '#d8c98a' : t < .05 ? '#6d6a35' : band ? '#33301c' : t < .3 && Math.sin(t * 92 + 2) > .5 ? '#a8452a' : '#76743a').multiplyScalar(.92 + R() * .12); K.push(c.r, c.g, c.b); if (i < n) { const p = i * m + j, q = i * m + (j + 1) % m; I.push(p, p + m, q, q, p + m, q + m); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(V, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); const G = new T.Group(), e = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, side: T.DoubleSide })); e.castShadow = e.receiveShadow = true; e.frustumCulled = false; G.add(e);
  const eye = one([-1, 1].map(s => egg(s * .064, .1, .885, .017, .017, .017, '#120d08', 8))); G.add(eye); G.scale.setScalar(1.25); G.userData = { g, x: V.filter((_, i) => i % 3 == 0), z: V.filter((_, i) => i % 3 == 2), eye }; return G;
}
const slither = (o, p, k) => { const { g, x, z, eye } = o.userData, P = g.attributes.position, f = q => Math.sin(q * 7.2 + p * 7.2) * .13 * k * clamp(1.15 - q * .75, .25, 1); for (let i = 0; i < x.length; i++) P.setX(i, x[i] + f(z[i])); P.needsUpdate = true; eye.position.x = f(.885); };

export class Wild {
  constructor(o) { this.o = o; this.pool = { deer: [], hare: [], snake: [] }; this.L = []; this.reset(); }
  get high() { const { me, C } = this.o; return me && C.isl && !me.alt && !me.wet && C.road(me.x, me.z) > HIGH * C.kv; }
  reset() { for (const a of this.L) a.g.visible = false; this.L = []; this.wait = 60 + Math.random() * 60; this.told = 0; this.seen = {}; this.hits = 0; this.C = null; this.last = ''; }
  take(k) { let g = this.pool[k].find(g => !g.visible); if (!g) { g = k == 'deer' ? beast('deer', { horn: this.pool.deer.length % 2 == 0, s: 1.5 }) : k == 'hare' ? hare() : snake(); this.pool[k].push(g); this.o.S.add(g); } g.visible = true; g.rotation.set(0, 0, 0); return g; }
  // 앞쪽 길에서 나올 자리를 찾는다
  ahead(d) {
    const { G, me, C } = this.o, fx = Math.sin(me.yaw), fz = Math.cos(me.yaw); let q = null; const p = !G.free && G.gd?.path; if (p) { let s = 0; for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s + l >= d) { const t = (d - s) / l; q = [lerp(p[i - 1][0], p[i][0], t), lerp(p[i - 1][1], p[i][1], t)]; break; } s += l; } }
    if (!q) { const n = C.near(me.x, me.z, 14); if (!n) return null; const s = n.s + (n.dx * fx + n.dz * fz > 0 ? d : -d); if (s < 8 || s > n.r.len - 8) return null; const a = C.at(n.r, s); q = [a.x, a.z]; }
    if ((q[0] - me.x) * fx + (q[1] - me.z) * fz < d * .55) return null; const n = C.near(q[0], q[1], 8); if (!n || n.r.one || C.road(n.px, n.pz) < HIGH * C.kv || C.near(q[0], q[1], 15, r => r != n.r)) return null; return n;
  }
  add(k, d) {
    const { W, C } = this.o, n = this.ahead(d); if (!n) return false; const side = Math.random() < .5 ? 1 : -1, w = n.r.w / 2, e = w + 2.1, K = KIND[k], at = u => [n.px - n.dz * side * u, n.pz + n.dx * side * u]; for (const u of [-e, e]) { const [x, z] = at(u); if (W.collide(x, z, k == 'deer' ? .8 : .4) || inLot(C, x, z) || Math.abs(C.land(x, z) - C.road(n.px, n.pz)) > 2.2) return false; }
    const a = { k, K, g: this.take(k), at, e, w, u: k == 'snake' ? -w * (.35 + Math.random() * .6) : -e - Math.random() * .8, go: Math.atan2(-n.dz * side, n.dx * side), st: 'wait', v: 0, p: Math.random() * 9, t: 0 }; this.L.push(a); this.pose(a, 0); return true;
  }
  pose(a, dt) {
    const { C } = this.o, g = a.g, [x, z] = a.at(a.u); a.x = x; a.z = z; a.p += a.v * dt; let y = C.ground(x, z);
    if (a.k == 'deer') { gait(g, a.p, clamp(a.v * .13, 0, .85)); y += g.userData.bob; const H = g.userData.head; H.rotation.x = a.v > .3 ? .12 : Math.max(0, Math.sin(a.t * .6)) * .4; H.rotation.y = a.v > .3 ? 0 : Math.sin(a.t * .8) * .6; }
    if (a.k == 'hare') { const { b, hind, fore } = g.userData, h = a.p * 2.1 % 3.14159, k = clamp(a.v / 2), s = Math.sin(h); b.position.y = s * .2 * k; b.rotation.x = -Math.cos(h) * .34 * k; hind.rotation.x = (.9 * Math.cos(h) + .3 * s) * k; fore.rotation.x = -.8 * Math.cos(h) * k; if (k < .1) b.rotation.x = Math.sin(a.t * 3) * .02; }
    if (a.k == 'snake') slither(g, a.p, 1);
    g.position.set(x, y, z); g.rotation.y = a.go;
  }
  step(dt) {
    const { G, me, C, toast, say, mis, traffic, rub, sound, lose } = this.o; if (this.C != C) { for (const a of this.L) a.g.visible = false; this.L = []; this.C = C; } if (!me || G.mode != 'drive') return; const V = Math.abs(me.v), hi = this.high;
    if (hi && !this.told && V > 4) { this.told = 1; toast('야생동물이 나오는 길이에요. 천천히 가요', 3.6); }
    if (hi && this.L.length < 2 && (this.wait -= V * dt) < 0) { const R = Math.random(), deer = mis.d?.what == 'deer'; let k = R < .42 ? 'deer' : R < .74 ? 'hare' : 'snake'; if (k == this.last && Math.random() < .6 || k == 'deer' && deer) k = k == 'hare' ? 'snake' : 'hare'; if (this.add(k, clamp(V * 4.2, 62, 120))) { this.last = k; this.wait = 170 + Math.random() * 190; } else this.wait = 12; }
    const s = Math.sin(me.yaw), c = Math.cos(me.yaw);
    for (const a of this.L) {
      a.t += dt; const g = a.g, dx = a.x - me.x, dz = a.z - me.z, f = dx * s + dz * c, b = Math.abs(dx * c - dz * s), D = Math.hypot(dx, dz);
      if (a.st == 'hit') { // 튕겨 나가 옆으로 눕는다
        const o = a.o; o.vy -= 14 * dt; o.y += o.vy * dt; o.x += o.vx * dt; o.z += o.vz * dt; const y = C.ground(o.x, o.z); if (o.y < y) { o.y = y; o.vy = 0; o.vx *= Math.exp(-dt * 7); o.vz *= Math.exp(-dt * 7); } if (a.k != 'snake') g.rotation.z = lerp(g.rotation.z, 1.5, 1 - Math.exp(-dt * 7)); g.position.set(o.x, o.y + (a.k == 'deer' ? .2 : a.k == 'hare' ? .12 : 0) * Math.min(1, g.rotation.z), o.z); if (a.t > 3.2) { rub.dust(o.x, o.y + .3, o.z, 2, .4); a.gone = 1; } continue;
      }
      if (D > 190 || f < -45) { a.gone = 1; continue; }
      if (a.st == 'wait') { a.v = 0; if (D < Math.max(26, V * a.K.see) && me.alt < 3) a.st = 'go'; }
      if (a.st == 'go') { const near = D < 11 && V < 9 || a.u > a.w; const want = a.k == 'snake' ? (near ? 1.9 : a.K.sp) : near ? 7 : a.K.sp * (a.k == 'hare' && Math.sin(a.t * 2.3) < -.55 && D > 16 ? .12 : 1); a.v = lerp(a.v, want, 1 - Math.exp(-dt * 5)); a.u += a.v * dt; if (a.u > a.w + .4 && !a.ok) { a.ok = 1; if (!this.seen[a.k] && D < 60) { this.seen[a.k] = 1; say(1, a.K.hi, 2.2); } } if (a.u > a.e + (a.k == 'snake' ? 2.5 : 13)) a.gone = 1; for (const t of traffic) if (t.g.visible && a.u < a.w && Math.hypot(t.d.x - a.x, t.d.z - a.z) < 24) t.stun = Math.max(t.stun, .4); }
      this.pose(a, dt);
      if (me.alt > 1.4 || me.wet || V < 1.6) continue; const ax = Math.sin(a.go), az = Math.cos(a.go); let hit = 0; for (const o of [-1, 0, 1]) { const X = a.x + ax * a.K.L * o - me.x, Z = a.z + az * a.K.L * o - me.z; if (Math.abs(X * s + Z * c) < me.c.L / 2 + a.K.r && Math.abs(X * c - Z * s) < me.c.hw + a.K.r * .8) hit = 1; } if (!hit) continue;
      a.st = 'hit'; a.t = 0; this.hits++; const k = a.k == 'snake' ? .25 : .75, sd = dx * c - dz * s > 0 ? 1 : -1; a.o = { x: a.x, y: g.position.y, z: a.z, vx: s * me.v * k + c * sd * 3.4, vy: a.k == 'snake' ? 1.2 : 3.2, vz: c * me.v * k - s * sd * 3.4 }; me.v *= a.K.slow; G.shake = Math.max(G.shake || 0, a.k == 'deer' ? .4 : .15); sound.hit(a.k == 'deer' ? 4 : 2); for (let i = 0; i < 3; i++) rub.dust(a.x, g.position.y + .3, a.z, 1.8, .35); lose(COST, `앗! ${a.K.o} 부딪혔어요`); say(this.hits % 2, this.hits % 2 ? '어떡해… 미안해!' : '다음엔 더 천천히 가자', 2.4);
    }
    if (this.L.some(a => a.gone)) this.L = this.L.filter(a => a.gone ? (a.g.visible = false, 0) : 1);
  }
}
