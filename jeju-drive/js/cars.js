// 렌터카 모형. 앞쪽이 +z, 위가 +y. 수치만 고치면 모양과 성능이 바뀐다
import * as T from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { clamp, sm } from './map.js?v=135';
import { plate } from './tex.js?v=135';
import { buildDozer } from './dozer.js?v=135';

// top: 차체 윗선 [앞뒤 위치, 높이] · roof: 지붕선 · wz: 바퀴 위치 · wr: 바퀴 반지름
export const CARS = [
  { id: 'gyul', name: '감귤이', kind: '경차', note: '작고 귀여운 복고풍 경차. 골목과 급커브에 강해요.', plate: '12호 1950', vmax: 112, acc: 6.2, grip: 10.5, off: .55, colors: [['빨강', '#c4161c', '#fff1d8'], ['감귤', '#ee7d1b', '#fff1d8'], ['바다', '#3b8fa6', '#f4efe2']],
    L: 3.5, hw: .79, g: .24, wr: .32, wz: [1.08, -1.06], top: [[-1.75, .72], [-1.6, .86], [-1.2, .9], [.5, .9], [1.05, .86], [1.5, .76], [1.75, .6]], roof: [[-1.52, .88], [-1.3, 1.26], [-1.02, 1.47], [-.4, 1.54], [.22, 1.47], [.86, .9]], rz: [-1.02, .24], bz: -.32, cw: .7, tap: .12, sh: .17, re: .3, lamp: 'round', rack: 1, seat: { x: .33, z: -.2, y: .235, s: .92 } },
  { id: 'ev', name: '바당', kind: '전기차', note: '조용하고 힘이 좋은 전기차. 다루기 쉬워 처음 타기 좋아요.', plate: '37호 2042', vmax: 135, acc: 9.2, grip: 10, off: .4, ev: 1, colors: [['빨강', '#c4161c', '#10171c'], ['바당', '#1f8fb5', '#10171c'], ['하양', '#eef1f0', '#10171c'], ['숲', '#35614c', '#10171c']],
    L: 4.35, hw: .92, g: .2, wr: .365, wz: [1.4, -1.38], top: [[-2.17, .82], [-2.0, .98], [-1.5, 1.0], [.7, .95], [1.4, .87], [1.95, .74], [2.17, .56]], roof: [[-2.02, .98], [-1.6, 1.28], [-1, 1.47], [-.3, 1.54], [.35, 1.45], [1.28, .92]], rz: [-1.15, .34], bz: -.3, cw: .81, tap: .17, sh: .12, re: .17, lamp: 'bar', seat: { x: .37, z: -.14, y: .24, s: .93 } },
  { id: 'oreum', name: '오름', kind: 'SUV', note: '든든한 사륜 SUV. 길을 벗어나도 잘 달려요.', plate: '68호 1947', vmax: 126, acc: 7.2, grip: 9, off: .12, colors: [['빨강', '#c4161c', '#1c1e1f'], ['현무암', '#4a4f50', '#25282a'], ['억새', '#c9b27c', '#2b2a26'], ['오름', '#5d7146', '#24281f']],
    L: 4.5, hw: .95, g: .32, wr: .42, wz: [1.42, -1.36], top: [[-2.25, .98], [-2.12, 1.08], [-1.5, 1.12], [.75, 1.12], [1.35, 1.1], [2.02, 1.02], [2.25, .8]], roof: [[-2.16, 1.1], [-2.02, 1.55], [-1.72, 1.78], [-.6, 1.84], [.3, 1.77], [1.02, 1.12]], rz: [-1.78, .3], bz: -.28, cw: .86, tap: .11, sh: .13, re: .2, lamp: 'box', clad: 1, rack: 2, seat: { x: .4, z: -.1, y: .42, s: 1.05 } },
  { id: 'noeul', name: '노을', kind: '오픈카', note: '바람을 맞으며 달리는 오픈카. 가장 빠르지만 길을 벗어나면 느려요.', plate: '05호 0808', vmax: 156, acc: 8.4, grip: 11, off: .8, colors: [['빨강', '#c4161c', '#c08a55'], ['노을', '#c8432f', '#e9d8bd'], ['크림', '#efe5cf', '#7a3b25'], ['밤바다', '#1e3656', '#d9c4a0']],
    L: 4.15, hw: .88, g: .18, wr: .35, wz: [1.34, -1.24], top: [[-2.07, .7], [-1.9, .87], [-1.3, .92], [.3, .88], [1.1, .82], [1.75, .7], [2.07, .5]], sh: .19, re: .32, cw: .76, lamp: 'round', open: 1, seat: { x: .35, z: -.3, y: .47, s: 1 } },
  // 하늘을 나는 차. sky: 떠 있을 때의 최고 속도 · fly: 떠오르는 높이(m)
  { id: 'haneul', name: '하늘이', kind: '하늘을 나는 차', note: 'F를 누르면 하늘 100m로 날아오르고, 한 번 더 누르면 땅으로 내려와요.', plate: '77호 1004', vmax: 130, sky: 190, fly: 100, acc: 8.8, grip: 9.8, off: .35, ev: 1, colors: [['빨강', '#c4161c', '#c4161c'], ['하늘', '#4fa3d8', '#4fa3d8'], ['구름', '#eef1f0', '#eef1f0'], ['밤하늘', '#27365f', '#27365f']],
    L: 4.2, hw: .9, g: .22, wr: .36, wz: [1.34, -1.32], top: [[-2.1, .8], [-1.9, .94], [-1.4, .97], [.6, .93], [1.3, .84], [1.85, .7], [2.1, .52]], roof: [[-1.75, .95], [-1.35, 1.27], [-.8, 1.5], [-.2, 1.56], [.4, 1.46], [1.24, .9]], rz: [-1.1, .3], bz: -.36, cw: .78, tap: .2, sh: .15, re: .24, lamp: 'bar', seat: { x: .35, z: -.16, y: .235, s: .92 } },
  // 바다도 달리는 차. boat: 물 위의 최고 속도(km/h)
  { id: 'pado', name: '파도', kind: '수륙양용차', note: '바다에 들어가면 배처럼 시속 104km로 달려요. 땅과 바다를 자유롭게 오가요.', plate: '82호 0605', vmax: 118, boat: 104, acc: 7.4, grip: 9.4, off: .3, colors: [['빨강', '#c4161c', '#fff1d8'], ['바다', '#1c86a8', '#fff1d8'], ['유채', '#e8b01e', '#fff6e2'], ['남색', '#22385c', '#f1ede2']],
    L: 4.3, hw: .9, g: .32, wr: .38, wz: [1.3, -1.28], top: [[-2.15, .86], [-1.95, 1.0], [-1.4, 1.04], [.55, 1.04], [1.2, 1.02], [1.8, .96], [2.15, .86]], roof: [[-1.72, 1.02], [-1.45, 1.38], [-1.1, 1.62], [-.45, 1.7], [.2, 1.62], [.86, 1.04]], rz: [-1.16, .24], bz: -.34, cw: .78, tap: .13, sh: .16, re: .34, lamp: 'round', seat: { x: .35, z: -.16, y: .36, s: .95 } },
  // 무엇이든 부수고 지나가는 차
  { id: 'dozer', name: '쿵쾅이', kind: '불도저', note: '건물도 돌담도 와르르! 다른 차와 고가도로만 빼고 다 부수고 지나가요.', plate: '99호 8282', vmax: 86, acc: 7.6, grip: 9.2, off: 0, dozer: 1, colors: [['빨강', '#c4161c', '#c4161c'], ['노랑', '#eeb111', '#2a2c2d'], ['감귤', '#e87716', '#2a2c2d'], ['숲', '#3f6a48', '#e9e2cf']],
    L: 4.3, hw: 1.2, g: .35, wr: .42, wz: [1.18, -1.3], seat: { x: .34, z: -.62, y: .44, s: .92 } },
];
const herm = (K, z) => { // 부드러운 윤곽선
  if (z <= K[0][0]) return K[0][1]; const n = K.length - 1; if (z >= K[n][0]) return K[n][1]; let i = 0; while (K[i + 1][0] < z) i++;
  const [x0, y0] = K[i], [x1, y1] = K[i + 1], h = x1 - x0, s = (y1 - y0) / h, a = i ? (K[i - 1][1] - y0) / (K[i - 1][0] - x0) : s, b = i < n - 1 ? (K[i + 2][1] - y1) / (K[i + 2][0] - x1) : s, m0 = a * s > 0 ? (a + s) / 2 : 0, m1 = b * s > 0 ? (b + s) / 2 : 0, t = (z - x0) / h, u = t * t, v = u * t;
  return (2 * v - 3 * u + 1) * y0 + (v - 2 * u + t) * h * m0 + (3 * u - 2 * v) * y1 + (v - u) * h * m1;
};
// 단면을 이어 붙여 겉면을 만든다. st: [{z, hw, y0, y1, r}], tap(y): 위로 갈수록 좁아지는 양
function loft(st, tap = () => 0, bulge = 0) {
  const P = [], I = []; let m = 0;
  for (const s of st) {
    const H = Math.max(.004, s.y1 - s.y0), r = Math.min(s.r, H * .55, s.hw * .6), a = []; a.push([s.hw - Math.min(.05, H * .3), s.y0], [s.hw - .008, s.y0 + Math.min(.05, H * .3)]);
    for (let i = 1; i <= 5; i++) { const y = s.y0 + (H - r) * (.06 + .94 * i / 5); a.push([s.hw + bulge * Math.sin(Math.PI * clamp((y - s.y0) / H)), Math.max(y, a[a.length - 1][1])]); }
    for (let i = 1; i <= 6; i++) { const t = i / 6 * Math.PI / 2; a.push([s.hw - r + r * Math.cos(t), s.y1 - r + r * Math.sin(t)]); }
    for (let i = 1; i <= 4; i++) { const x = (s.hw - r) * (1 - i / 4); a.push([x, s.y1 + (s.cr ?? .02) * (1 - (x / (s.hw || 1)) ** 2)]); }
    const f = a.map(([x, y]) => [Math.max(0, x - tap(y)), y]), ring = [...f.map(([x, y]) => [-x, y]), ...f.slice(0, -1).reverse()]; m = ring.length; for (const [x, y] of ring) P.push(x, y, s.z);
  }
  for (let j = 0; j < st.length - 1; j++) for (let i = 0; i < m - 1; i++) { const k = j * m + i; I.push(k, k + m, k + 1, k + 1, k + m, k + m + 1); }
  for (const [j, f] of [[0, 1], [st.length - 1, 0]]) { const s = st[j], c = P.length / 3; P.push(0, (s.y0 + s.y1) / 2, s.z); const o = P.length / 3; for (let i = 0; i < m; i++) P.push(P[(j * m + i) * 3], P[(j * m + i) * 3 + 1], s.z); for (let i = 0; i < m; i++) { const a = o + i, b = o + (i + 1) % m; f ? I.push(c, a, b) : I.push(c, b, a); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => new T.BoxGeometry(w, h, d).applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z));
const cyl = (r, h, x, y, z, ax = 'y', n = 16, r2 = r) => { const g = new T.CylinderGeometry(r2, r, h, n); if (ax == 'x') g.rotateZ(Math.PI / 2); if (ax == 'z') g.rotateX(Math.PI / 2); return g.translate(x, y, z); };
const tube = (p, r, n = 14) => new T.TubeGeometry(new T.CatmullRomCurve3(p.map(v => new T.Vector3(...v))), n, r, 6);
const rbox = (w, h, d, r, x, y, z) => { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); return new T.ExtrudeGeometry(s, { depth: d - r, bevelEnabled: true, bevelSize: r * .5, bevelThickness: r * .5, bevelSegments: 2, curveSegments: 4 }).translate(x, y, z - (d - r) / 2); };

let shared;
const mats = () => shared ||= { glass: new T.MeshPhysicalMaterial({ color: 0x0b1216, roughness: .06, metalness: 0, clearcoat: 1, envMapIntensity: 1.5 }), dark: new T.MeshStandardMaterial({ color: 0x17191b, roughness: .75 }), chrome: new T.MeshStandardMaterial({ color: 0xd9dcdd, roughness: .2, metalness: 1 }), tire: new T.MeshStandardMaterial({ color: 0x1a1b1c, roughness: .92 }), misc: new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), lampW: new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: .45, roughness: .15 }), amber: new T.MeshStandardMaterial({ color: 0xff9a2a, emissive: 0xff7a00, emissiveIntensity: .4, roughness: .3 }) };

export function buildCar(c, ci = 0, simple = false) {
  if (c.dozer) return buildDozer(c, ci, mats(), { box, cyl, rbox, tube });
  const M = mats(), B = { paint: [], paint2: [], glass: [], dark: [], chrome: [], misc: [], lampW: [], lampR: [], amber: [] }, L2 = c.L / 2, add = (k, ...g) => B[k].push(...g);
  const seat = c.seat, extra = [], clear = simple ? M.glass : (shared.clear ||= new T.MeshPhysicalMaterial({ color: 0x16242a, roughness: .05, clearcoat: 1, envMapIntensity: 1.6, transparent: true, opacity: .3, depthWrite: false }));
  const col = (g, h) => { const k = new T.Color(h), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
  const wy = c.wr, AR = c.wr + .075, top = z => herm(c.top, z), half = z => c.hw * (1 - .1 * sm(L2 * .45, L2, Math.abs(z)) - .05 * sm(L2 * .5, L2, z));
  // ---- 차체: 바퀴 아치를 파낸 단면들 ----
  const bot = z => { let y = c.g + .05 * sm(L2 * .72, L2, Math.abs(z)); for (const w of c.wz) { const d = Math.abs(z - w); if (d < AR) y = Math.max(y, wy + Math.sqrt(AR * AR - d * d)); } return y; };
  const zs = new Set(); for (let i = 0; i <= 26; i++) zs.add(-L2 + c.re + (c.L - 2 * c.re) * i / 26); for (const w of c.wz) for (let i = 0; i <= 14; i++) zs.add(w - AR * Math.cos(Math.PI * i / 14) * (i % 14 ? 1 : 1.0005)); for (const w of c.wz) { zs.add(w - AR - .02); zs.add(w + AR + .02); }
  const z0 = -L2 + c.re, z1 = L2 - c.re, S = [...zs].filter(z => z >= z0 - 1e-6 && z <= z1 + 1e-6).sort((a, b) => a - b).map(z => ({ z, hw: half(z), y0: bot(z), y1: top(z), r: c.sh, cr: .035 })), cap = f => { const o = []; for (let i = 1; i <= 7; i++) { const t = i / 7 * Math.PI / 2, z = f * (L2 - c.re + c.re * Math.sin(t)), e = c.re * (c.lamp == 'round' ? .46 : .30) * (1 - Math.cos(t)); o.push({ z, hw: half(z) - e, y0: bot(z) + e * .25, y1: Math.max(bot(z) + .2, top(z) - e * .42), r: c.sh, cr: .035 }); } return o; };
  add('paint', loft([...cap(-1).reverse(), ...S, ...cap(1)], () => 0, .035));
  add('dark', box(c.hw * 2 - .5, .34, c.L - .5, 0, c.g + .2, 0), box(c.hw * 1.5, .1, .3, 0, c.g + .08, L2 - .27), box(c.hw * 1.5, .1, .3, 0, c.g + .08, -L2 + .27));
  for (const w of c.wz) for (const s of [-1, 1]) { add('dark', new T.CylinderGeometry(AR + .01, AR + .01, .3, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(s * (c.hw - .27), wy, w)); add(c.clad ? 'dark' : 'paint', new T.TorusGeometry(AR + (c.clad ? .03 : .005), c.clad ? .055 : .024, 6, 22, Math.PI).rotateY(Math.PI / 2).translate(s * (half(w) + .012), wy, w)); }
  if (c.clad) for (const s of [-1, 1]) add('dark', box(.05, .16, c.wz[0] - c.wz[1] - AR * 2, s * (c.hw + .012), c.g + .1, (c.wz[0] + c.wz[1]) / 2));
  else for (const s of [-1, 1]) add('chrome', box(.012, .022, c.wz[0] - c.wz[1] - AR * 2.2, s * (c.hw + .03), c.g + .19, (c.wz[0] + c.wz[1]) / 2));
  // ---- 유리, 지붕, 기둥 ----
  if (!c.open) {
    const belt = Math.min(c.roof[0][1], c.roof[c.roof.length - 1][1]) - .03, peak = Math.max(...c.roof.map(r => r[1])), tap = y => c.tap * clamp((y - belt) / (peak - belt), 0, 1.2) ** 1.25, rf = z => herm(c.roof, z), R0 = c.roof[0][0], R1 = c.roof[c.roof.length - 1][0], N = 30, G = [];
    for (let i = 0; i <= N; i++) { const z = R0 + (R1 - R0) * i / N; G.push({ z, hw: c.cw + .03 - .1 * sm(.2, R1, z), y0: belt - .05, y1: rf(z), r: .1, cr: .03 }); } add('glass', loft(G, tap));
    const hw = z => c.cw + .03 - .1 * sm(.2, R1, z), Rf = []; for (let i = 0; i <= 14; i++) { const z = c.rz[0] - .1 + (c.rz[1] - c.rz[0] + .16) * i / 14, y = rf(z); Rf.push({ z, hw: hw(z) + .014, y0: y - .085, y1: y + .018, r: .1, cr: .032 }); } if (!c.fly) add('paint2', loft(Rf, tap));
    for (const s of [-1, 1]) {
      const e = (z, k = .035) => { const y = rf(z) - k; return [s * (hw(z) - tap(y) - .045), y, z]; }, run = (a, b) => Array.from({ length: 7 }, (_, i) => e(a + (b - a) * i / 6));
      add('paint2', tube(run(c.rz[1], R1 - .02), .036), tube(run(c.rz[0], R0 + .03), .055)); const yb = rf(c.bz) - .06; add('dark', tube([[s * (hw(c.bz) + .006), belt, c.bz], [s * (hw(c.bz) - tap(yb * .5 + belt * .5) + .006), (yb + belt) / 2, c.bz], [s * (hw(c.bz) - tap(yb) + .004), yb, c.bz]], .03, 4));
      add('dark', tube([[s * (hw(R0 + .3) + .012), belt + .02, R0 + .22], [s * (hw(0) + .014), belt + .02, 0], [s * (hw(R1 - .3) + .012), belt + .02, R1 - .22]], .016));
    }
    if (c.rack) { const y = peak + .1, a = c.rz[0] + .1, b = c.rz[1] - .12; for (const s of [-1, 1]) { add(c.rack == 1 ? 'chrome' : 'dark', tube([[s * .5, y - .06, a - .02], [s * .5, y, a + .08], [s * .5, y, b - .08], [s * .5, y - .06, b + .02]], .017)); } for (let i = 0; i < 5; i++) add(c.rack == 1 ? 'chrome' : 'dark', box(1.02, .018, .022, 0, y - .01, a + .08 + (b - a - .16) * i / 4));
      if (!simple) { const q = (w, h, d, x, z, k, ry = 0, y2 = y) => { const g = rbox(w, h, d, .035, 0, 0, 0).rotateY(ry).translate(x, y2 + h / 2 + .01, z); add('misc', col(g.toNonIndexed ? g : g, k)); for (const o of [-.28, .28]) add('misc', col(box(.035, h + .035, d + .06, 0, 0, 0).translate(o * w, 0, 0).rotateY(ry).translate(x, y2 + h / 2 + .01, z), '#3a2a1c')); };
        if (c.rack == 1) { q(.78, .22, .5, -.03, -.62, '#8a5a34', .05); q(.5, .19, .36, -.16, -.6, '#2f6f74', -.12, y + .23); q(.36, .26, .32, .27, -.14, '#c7a56a', .1); q(.42, .2, .4, -.2, -.12, '#b04632', 0); }
        else { const s = new T.CapsuleGeometry(.26, 1.7, 4, 12).rotateX(Math.PI / 2).scale(1, .13, 1).translate(-.2, y + .07, -.6); add('misc', col(s, '#f0d9a0')); add('misc', col(box(.05, .012, 1.9, -.2, y + .108, -.6), '#1f8f96')); q(.5, .22, .7, .3, -.5, '#30383a', 0); } } }
  } else {
    const y = top(-.3); add('dark', loft([-1.02, -.98, -.5, 0, .42, .47].map((z, i, a) => ({ z, hw: .7 - (i == 0 || i == a.length - 1 ? .06 : 0), y0: y - .1, y1: y + .045, r: .04, cr: 0 }))));
    for (const s of [-1, 1]) { const k = c.colors[ci][2]; add('misc', col(rbox(.5, .16, .52, .06, s * .35, y + .07, -.3), k), col(rbox(.5, .36, .15, .07, 0, 0, 0).rotateX(-.22).translate(s * .35, y + .2, -.62), k)); add('chrome', new T.TorusGeometry(.19, .02, 6, 18, Math.PI).translate(s * .35, y + .2, -.86)); }
    add('dark', box(1.3, .12, .2, 0, y + .08, .42));
    const w = c.cw - .03, f = [[-w, y - .02, .66], [-w + .1, y + .3, .44], [-w + .17, y + .43, .34], [0, y + .47, .32], [w - .17, y + .43, .34], [w - .1, y + .3, .44], [w, y - .02, .66]]; add('chrome', tube(f, .022, 30));
    const g = new T.PlaneGeometry(1, 1, 8, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + .5; p.setXYZ(i, u * (w - .02 - .14 * v), y - .02 + .47 * v - .02 * u * u * v, .66 - .34 * v - .02 * u * u); } g.computeVertexNormals(); B.wind = g;
  }
  // ---- 실내: 앉는 자리, 핸들, 여닫는 문 (손님이 타는 차에만) ----
  const doors = []; let sw = null;
  if (!simple) {
    const dk = z => top(z) + .035, wz = seat.z + (c.open ? .5 : .43), wh = new T.Group(); sw = new T.Group(); sw.add(new T.Mesh(new T.TorusGeometry(.14, .017, 8, 26), M.dark), new T.Mesh(mergeGeometries([box(.28, .03, .02, 0, 0, 0), box(.03, .15, .02, 0, -.07, 0), cyl(.045, .03, 0, 0, 0, 'z', 14)].map(q => (q.deleteAttribute('uv'), q.toNonIndexed()))), M.dark)); wh.add(sw); wh.position.set(seat.x, dk(wz) + (c.open ? .17 : .1), wz); wh.rotation.x = .45; extra.push(wh);
    if (!c.open) {
      const R0 = c.roof[0][0], R1 = c.roof.at(-1)[0], fl = []; for (let i = 0; i <= 10; i++) { const z = R0 + .1 + (R1 - R0 - .2) * i / 10; fl.push({ z, hw: c.cw - .05 - .1 * sm(.2, R1, z), y0: dk(z) - .03, y1: dk(z) + .018, r: .02, cr: 0 }); } add('dark', loft(fl)); add('dark', box(c.cw * 1.7, .1, .2, 0, dk(wz + .16) + .05, wz + .18));
      for (const s of [-1, 1]) add('misc', col(rbox(.42, .16, .1, .05, 0, 0, 0).rotateX(-.16).translate(s * seat.x, dk(seat.z) + .05, seat.z - .34), '#b99a6c'));
      const za = c.bz, zb = Math.min(c.wz[0] - AR - .06, .75), y0 = c.g + .1, bx = (z, y) => { const b = bot(z), H = top(z) - b; return half(z) + .035 * Math.sin(Math.PI * clamp((y - b) / H)); }, patch = (s, off, flip) => { const P = [], I = [], n = 8, m = 6; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const z = za + (zb - za) * i / n, y = lerpy(y0, top(z) - c.sh * .55, j / m), t = Math.max(0, y - (top(z) - c.sh)) / c.sh; P.push(s * (bx(z, y) + off - c.sh * .3 * t * t), y, z); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = i * (m + 1) + j; I.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }, lerpy = (a, b, t) => a + (b - a) * t;
      for (const s of [1, -1]) { const h = new T.Group(), px = s * half(zb), hole = new T.Mesh(patch(s, .008), new T.MeshStandardMaterial({ color: 0x14110f, roughness: 1, side: T.DoubleSide })), out = patch(s, .02).translate(-px, 0, -zb), inn = patch(s, -.035).translate(-px, 0, -zb); h.position.set(px, 0, zb); doors.push({ h, hole, s, out, inn }); h.visible = hole.visible = false; extra.push(h, hole); }
    }
  }
  // ---- 등, 범퍼, 번호판 ----
  const zf = L2 - .03, zr = -L2 + .03, yl = top(L2 - .25) - .16, yt = top(-L2 + .2) - .17, xl = c.hw * .7;
  for (const s of [-1, 1]) {
    if (c.lamp == 'round') { add('chrome', cyl(.155, .12, s * xl * .94, yl, zf - .09, 'z', 24)); add('lampW', new T.SphereGeometry(.13, 18, 10).scale(1, 1, .5).translate(s * xl * .94, yl, zf - .035)); add('amber', new T.SphereGeometry(.045, 10, 8).translate(s * xl * .98, yl - .2, zf - .07)); add('chrome', cyl(.085, .1, s * xl * .98, yt - .02, zr + .07, 'z', 20)); add('lampR', new T.SphereGeometry(.074, 14, 10).scale(1, 1, .6).translate(s * xl * .98, yt - .02, zr + .02)); }
    else if (c.lamp == 'bar') { add('lampW', box(.42, .05, .1, s * xl * .78, yl + .03, zf - .04, 0, s * .2)); add('dark', box(.5, .13, .1, s * xl * .78, yl, zf - .07, 0, s * .2)); }
    else { add('dark', box(.42, .24, .1, s * xl * .98, yl, zf - .05, 0, s * .12)); add('lampW', box(.3, .15, .1, s * xl * .98, yl, zf - .035, 0, s * .12)); add('amber', box(.06, .15, .1, s * (xl * .98 + .2), yl, zf - .06, 0, s * .3)); add('dark', box(.17, .42, .1, s * xl * 1.12, yt - .1, zr + .06)); add('lampR', box(.13, .36, .1, s * xl * 1.12, yt - .1, zr + .045)); }
    const mz = c.open ? .5 : c.roof[c.roof.length - 1][0] - .28, my = top(mz) + .1; add(c.lamp == 'round' ? 'chrome' : 'paint', rbox(.19, .13, .1, .04, s * (c.hw + .1), my + .02, mz)); add('dark', box(.12, .03, .04, s * (c.hw + .01), my - .03, mz));
    for (const dz of c.open ? [-.12] : [c.bz + .52, c.bz - .62].slice(0, c.L > 3.8 ? 2 : 1)) add('chrome', box(.03, .025, .16, s * (c.hw + .04), top(0) - .2, dz)); // 손잡이
    const dl = z => tube([[s * (half(z) + .022), c.g + .1, z], [s * (half(z) + .037), (top(z) + c.g) / 2, z], [s * (half(z) + .006), top(z) - c.sh * .8, z]], .006, 5); add('dark', dl(c.open ? -.42 : c.bz), dl(c.open ? .56 : Math.min(c.wz[0] - AR - .06, .75))); if (!c.open && c.L > 3.8) add('dark', dl(Math.max(c.wz[1] + AR + .05, -1.1)));
  }
  if (c.lamp == 'bar') { add('lampR', tube([[-xl * 1.08, yt, zr + .1], [-xl * .6, yt + .03, zr + .035], [0, yt + .04, zr + .02], [xl * .6, yt + .03, zr + .035], [xl * 1.08, yt, zr + .1]], .032)); add('dark', box(.9, .16, .08, 0, c.g + .2, zf - .03)); }
  else { const br = (z, f, k) => tube([[-c.hw * .86, c.g + .17, z - f * .16], [-c.hw * .55, c.g + .17, z], [0, c.g + .17, z + f * .03], [c.hw * .55, c.g + .17, z], [c.hw * .86, c.g + .17, z - f * .16]], k); add(c.clad ? 'dark' : 'chrome', br(zf + .02, 1, c.clad ? .085 : .05), br(zr - .02, -1, c.clad ? .085 : .05)); for (let i = 0; i < (c.clad ? 5 : 4); i++) add(c.clad ? 'dark' : 'chrome', box(c.clad ? .9 : .52, .022, .07, 0, yl - .1 + i * .052, zf - .02)); }
  // ---- 뒷모습: 트렁크 선, 범퍼 아랫단, 반사판, 지붕 끝 날개 ----
  if (!c.open) {
    const zb = -L2, w = c.hw * .72, y1 = top(-L2 + c.re) - .015, y0 = c.g + .30, bw = c.hw * .80;
    if (!c.clad) add('dark', rbox(bw * 2, .17, .1, .045, 0, c.g + .11, zb + .035)); for (const s of [-1, 1]) add('lampR', rbox(.17, .032, .03, .012, s * bw * .84, c.g + .225, zb + .012));
    add('dark', tube([[-w, y1 - .04, zb + .05], [-w * .97, y0 + .05, zb + .006], [-w * .86, y0, zb + .002], [0, y0 - .012, zb - .002], [w * .86, y0, zb + .002], [w * .97, y0 + .05, zb + .006], [w, y1 - .04, zb + .05]], .0065, 40));
    if (c.lamp == 'bar') { add('dark', rbox(xl * 2.26, .105, .06, .04, 0, yt + .025, zr + .03)); add('chrome', rbox(.13, .022, .012, .008, 0, yt - .085, zb - .004)); }
    const zs = c.roof[0][0] + (c.rz[0] - c.roof[0][0]) * .62, ys = herm(c.roof, zs); if (!c.fly) { add('paint2', rbox(c.cw * 1.42, .026, .26, .012, 0, ys + .045, zs + .03).rotateX(0)); add('lampR', box(.34, .014, .012, 0, ys + .04, zs - .115)); }
    if (c.fly) for (const s of [-1, 1]) { // 꼬리 날개
      const h = new T.Shape(); h.moveTo(-.42, 0); h.lineTo(.4, 0); h.quadraticCurveTo(.12, .1, -.2, .5); h.quadraticCurveTo(-.3, .6, -.46, .58); h.lineTo(-.42, 0); const q = new T.ExtrudeGeometry(h, { depth: .035, bevelEnabled: true, bevelSize: .014, bevelThickness: .014, bevelSegments: 2, curveSegments: 8 }).rotateY(-Math.PI / 2).rotateZ(-s * .2).translate(s * .66 + .018, top(-1.66) - .03, -1.62); add('paint', q); add('lampR', box(.03, .2, .02, s * .745, top(-1.66) + .34, -2.09, 0, 0, -s * .2)); }
  }
  // ---- 수륙양용차: 뱃머리, 고무 튜브, 구명튜브, 스크루 ----
  let prop = null; if (c.boat) {
    const cr = '#f3e8cf', yb = .66, sq = q => { q.deleteAttribute('uv'); return q; }, bow = []; for (let i = 0; i <= 8; i++) { const t = i / 8, z = L2 - .42 + .80 * t; bow.push({ z, hw: Math.max(.03, c.hw * .84 * Math.pow(1 - t, .62)), y0: c.g + .02 + .34 * t * t, y1: .84 + .10 * t, r: .12, cr: .05 }); } add('paint', loft(bow));
    const e = L2 + .40, pts = s => [[s * .62, yb + .02, -L2 - .02], [s * (c.hw + .05), yb, -L2 + .32], [s * (c.hw + .12), yb, -.6], [s * (c.hw + .12), yb, .7], [s * (c.hw + .02), yb + .03, L2 - .55], [s * .52, yb + .12, L2 - .02], [0, yb + .2, e]]; for (const s of [-1, 1]) { add('misc', col(sq(new T.TubeGeometry(new T.CatmullRomCurve3(pts(s).map(v => new T.Vector3(...v))), 44, .135, 12)), cr), col(sq(new T.SphereGeometry(.135, 14, 10).translate(s * .62, yb + .02, -L2 - .02)), cr)); for (const z of [-1.3, -.3, .7]) add('misc', col(sq(new T.TorusGeometry(.142, .018, 6, 18).translate(s * (c.hw + .115), yb, z)), '#3b3f40')); } add('misc', col(sq(new T.SphereGeometry(.14, 14, 10).translate(0, yb + .2, e)), cr));
    const yr = 1.80; for (const s of [-1, 1]) add('chrome', tube([[s * .5, 1.64, -1.02], [s * .5, yr, -.92], [s * .5, yr, .02], [s * .5, 1.64, .12]], .017)); for (let i = 0; i < 4; i++) add('chrome', box(1.0, .018, .022, 0, yr - .01, -.88 + i * .29));
    for (let i = 0; i < 8; i++) add('misc', col(sq(new T.TorusGeometry(.29, .078, 10, 8, Math.PI / 4 + .004).rotateZ(i * Math.PI / 4).rotateX(-Math.PI / 2).translate(0, yr + .08, -.45)), i % 2 ? '#fbf6ea' : '#ee6a1c'));
    add('chrome', new T.TorusGeometry(.215, .022, 8, 28).translate(0, .36, -L2 - .2), cyl(.03, .34, 0, .36, -L2 - .06, 'z', 10)); for (const s of [-1, 1]) add('chrome', box(.02, .3, .02, s * .2, .5, -L2 - .16)); if (!simple) { prop = new T.Mesh(mergeGeometries([cyl(.045, .1, 0, 0, 0, 'z', 14), ...[0, 1, 2].map(i => box(.09, .17, .014, 0, .1, 0, 0, .5).rotateZ(i * Math.PI * 2 / 3))].map(q => sq(q).toNonIndexed())), new T.MeshStandardMaterial({ color: 0xc79a3c, roughness: .28, metalness: .95 })); prop.position.set(0, .36, -L2 - .2); extra.push(prop); }
  }
  // ---- 재료별로 합치기 ----
  const g = new T.Group(), [, c1, c2] = c.colors[ci], pm = (h) => simple ? new T.MeshStandardMaterial({ color: h, roughness: .32, metalness: .1 }) : new T.MeshPhysicalMaterial({ color: new T.Color(h).multiplyScalar(.82), roughness: .34, metalness: .35, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.35 });
  const m = { ...M, glass: c.fly && !simple ? (shared.dome ||= new T.MeshPhysicalMaterial({ color: 0x4f7f93, roughness: .03, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 2.6, transparent: true, opacity: .36, depthWrite: false })) : clear, paint: pm(c1), paint2: pm(c.open ? c1 : c2), lampR: new T.MeshStandardMaterial({ color: 0xb01412, emissive: 0xff1c10, emissiveIntensity: .5, roughness: .25 }) };
  for (const k of ['paint', 'paint2', 'glass', 'dark', 'chrome', 'misc', 'lampW', 'lampR', 'amber']) if (B[k].length) { const l = B[k].map(q => { q.deleteAttribute('uv'); return q.index ? q.toNonIndexed() : q; }), e = new T.Mesh(mergeGeometries(l), m[k]); e.castShadow = !/lamp|amber/.test(k) && (simple || k != 'glass'); if (k == 'glass' && !simple) e.renderOrder = 3; e.receiveShadow = k != 'glass'; g.add(e); }
  if (B.wind) g.add(new T.Mesh(B.wind, new T.MeshPhysicalMaterial({ color: 0xcfe4ea, transparent: true, opacity: .22, roughness: .03, side: T.DoubleSide, depthWrite: false })));
  if (!simple) { const pt = new T.MeshStandardMaterial({ map: plate(c.plate), roughness: .5 }), pg = new T.PlaneGeometry(.46, .115), a = new T.Mesh(pg, pt), b = new T.Mesh(pg, pt); a.position.set(0, c.g + (c.lamp == 'bar' ? .2 : .17), zf + (c.lamp == 'bar' ? .05 : c.clad ? .15 : .115)); b.position.set(0, c.g + (c.lamp == 'round' ? .34 : c.fly ? .36 : .42), zr - .035); b.rotation.y = Math.PI; g.add(a, b); }
  for (const e of extra) g.add(e); for (const d of doors) { const ds = m.paint.clone(); ds.side = T.DoubleSide; d.mat = ds; const o = new T.Mesh(d.out, ds), i = new T.Mesh(d.inn, new T.MeshStandardMaterial({ color: 0xb99a6c, roughness: .8, side: T.DoubleSide })); o.castShadow = true; d.h.add(o, i); }
  // ---- 바퀴 ----
  const wheels = [], tw = c.clad ? .26 : .2, pr = [[c.wr * .6, -tw / 2], [c.wr * .93, -tw / 2], [c.wr, -tw / 2 + .035], [c.wr, tw / 2 - .035], [c.wr * .93, tw / 2], [c.wr * .6, tw / 2]], tg = new T.LatheGeometry(pr.map(p => new T.Vector2(...p)), 28).rotateZ(-Math.PI / 2), rim = []; tg.deleteAttribute('uv');
  const rr = c.wr * .62; for (const s of [1]) { rim.push(cyl(rr, .05, tw * .28, 0, 0, 'x', 24), cyl(.055, .07, tw * .42, 0, 0, 'x', 12)); if (c.lamp == 'round') rim.push(cyl(rr * .62, .05, tw * .4, 0, 0, 'x', 24)); else for (let i = 0; i < (c.clad ? 6 : 5); i++) rim.push(box(.045, rr * .92, c.clad ? .075 : .06, tw * .42, rr * .5, 0).rotateX(i * Math.PI * 2 / (c.clad ? 6 : 5))); rim.push(new T.TorusGeometry(rr, .02, 6, 26).rotateY(Math.PI / 2).translate(tw * .44, 0, 0)); }
  const rg = mergeGeometries(rim.map(q => { q.deleteAttribute('uv'); return q.toNonIndexed(); }));
  c.wz.forEach((z, i) => { for (const s of [1, -1]) { const o = new T.Group(), w = new T.Group(), t = new T.Mesh(tg, M.tire), r = new T.Mesh(rg, M.chrome); if (s < 0) r.rotation.y = Math.PI; t.castShadow = true; w.add(t, r); o.add(w); o.position.set(s * (c.hw - tw / 2 + .015), wy, z); g.add(o); wheels.push({ o, w, f: i == 0 }); } });
  // ---- 네 모서리의 둥근 날개: 땅에서는 차 옆에 붙어 있고, 뜰 때 바깥으로 펴진다 ----
  const fans = []; if (c.fly) {
    const RR = .4, hoop = new T.LatheGeometry([[RR, -.06], [RR + .05, -.045], [RR + .062, .02], [RR + .03, .065], [RR - .012, .05], [RR, -.06]].map(p => new T.Vector2(...p)), 40), hub = mergeGeometries([cyl(.06, .1, 0, 0, 0, 'y', 16), box(RR * 2, .016, .03, 0, -.035, 0), box(.03, .016, RR * 2, 0, -.035, 0)].map(q => { q.deleteAttribute('uv'); return q.toNonIndexed(); })), bl = mergeGeometries([0, 1, 2, 3, 4].map(i => { const q = box(RR - .07, .008, .085, RR / 2 + .02, .012, 0, .32).rotateY(i * Math.PI * 2 / 5); q.deleteAttribute('uv'); return q.toNonIndexed(); })), blur = new T.CircleGeometry(RR - .02, 32).rotateX(-Math.PI / 2).translate(0, .014, 0);
    const glow = new T.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }), disc = new T.MeshBasicMaterial({ color: 0x20262a, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }), gr = new T.TorusGeometry(RR + .02, .016, 6, 40).rotateX(Math.PI / 2).translate(0, -.062, 0);
    for (const s of [-1, 1]) for (const z of c.wz) { const o = new T.Group(), b = new T.Mesh(bl, M.dark), h = new T.Mesh(hoop, M.chrome), y = top(z) + .13; h.castShadow = b.castShadow = true; o.add(h, new T.Mesh(hub, M.dark), b, new T.Mesh(blur, disc), new T.Mesh(gr, glow)); o.position.y = y; const a = new T.Mesh(cyl(.035, 1, .5, 0, 0, 'x', 10), M.chrome); a.position.set(s * .5, y - .05, z); g.add(o, a); fans.push({ o, b, a, s, z }); }
    fans.set = (k, sp) => { for (const f of fans) { const x = lerp1(c.hw + .06, c.hw + .62, k); f.o.position.x = f.s * x; f.o.position.z = f.z; f.b.rotation.y = sp * f.s; f.a.scale.x = f.s * (x - .5 - RR); f.o.rotation.z = f.s * .06 * k; } disc.opacity = .34 * k; glow.opacity = .9 * k; f0(k); }; const lerp1 = (a, b, t) => a + (b - a) * t, f0 = k => { for (const f of fans) f.b.visible = k < .97; }; fans.set(0, 0);
  }
  return Object.assign(g, { userData: { prop, fans: c.fly ? fans : null, doors, sw, door(k) { for (const d of doors) { d.h.visible = d.hole.visible = k > .01; d.h.rotation.y = -d.s * k * 1.15; d.mat.color.copy(m.paint.color); } }, spec: c, wheels, tail: m.lampR, paint: m.paint, paint2: m.paint2, setColor(i) { const [, a, b] = c.colors[i]; m.paint.color.set(a); m.paint2.color.set(c.open ? a : b); } } });
}
// 버스: 제주 시내버스 느낌의 파란 버스
export function buildBus(hex = '#2c7fc4') {
  const g = new T.Group(), M = mats(), p = new T.MeshStandardMaterial({ color: hex, roughness: .4 }), w = new T.MeshStandardMaterial({ color: 0xf2f3f0, roughness: .45 }), me = (q, m) => { const e = new T.Mesh(q, m); e.castShadow = true; g.add(e); };
  me(rbox(2.4, 1.2, 9, .12, 0, 1, 0), p); me(rbox(2.36, 1.5, 8.94, .16, 0, 2.2, 0), w); me(box(2.42, .85, 8.2, 0, 2.02, -.1), M.glass); me(box(2.1, 1.05, .1, 0, 1.95, 4.5), M.glass); me(box(.4, .16, .1, .85, .8, 4.52), M.lampW); me(box(.4, .16, .1, -.85, .8, 4.52), M.lampW);
  const tail = new T.MeshStandardMaterial({ color: 0xa01010, emissive: 0xff1c10, emissiveIntensity: .5 }), wheels = []; for (const s of [-1, 1]) { me(box(.2, .4, .1, s * .95, 1, -4.52), tail); for (const z of [2.7, -2.6]) { const o = new T.Group(), k = new T.Group(); k.add(new T.Mesh(cyl(.48, .3, 0, 0, 0, 'x', 20), M.tire), new T.Mesh(cyl(.25, .32, 0, 0, 0, 'x', 14), M.chrome)); o.add(k); o.position.set(s * 1.06, .48, z); g.add(o); wheels.push({ o, w: k, f: 0 }); } }
  g.userData = { spec: { L: 9, hw: 1.2, wr: .48 }, wheels, tail }; return g;
}
