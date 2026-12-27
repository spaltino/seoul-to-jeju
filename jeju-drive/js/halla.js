// 한라산 꼭대기: 백록담 분화구와 전망대
import * as T from 'three';
import { clamp, lerp, sm, rng } from './map.js?v=190';
import * as X from './tex.js?v=190';
import { Trails, trailD } from './trail.js?v=190';

// 분화구 가운데와 크기, 물 높이, 전망대 자리(동쪽 능선)
export const CR = { x: -637, z: 822, a: 104, b: 80, floor: 1023.2, rim: 1043, lake: 1024 }, DECK = { x: -526, z: 826, y: 1052, r: 20 };
// 높이 자료는 25m 간격이라 분화구가 뭉개져 있다. 능선을 잇고 바닥을 파낸다
export function summit(C) {
  const R = 175, i0 = Math.floor((CR.x - R - C.x0) / C.c), i1 = Math.ceil((CR.x + R + 40 - C.x0) / C.c), j0 = Math.floor((CR.z - R - C.z0) / C.c), j1 = Math.ceil((CR.z + R - C.z0) / C.c);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = j * C.nx + i, x = C.x0 + i * C.c, z = C.z0 + j * C.c, d = Math.hypot((x - CR.x) / CR.a, (z - CR.z) / CR.b), top = Math.max(CR.rim, C.raw[k]); let h = C.raw[k];
    if (d < 1) h = lerp(CR.floor, top, sm(.42, 1, d)); else if (d < 1.75) h = Math.max(h, lerp(top, h, sm(1, 1.75, d)));
    const e = Math.hypot(x - DECK.x, z - DECK.z); if (e < 40) h = lerp(DECK.y - .55, h, sm(17, 40, e)); C.raw[k] = h; if (d < 1.5) C.cv[k] = 3;
  }
  // 데크 위에서는 데크 높이로 달린다
  const g = C.ground; C.ground = function (x, z, n) { return Math.abs(x - DECK.x) < 9.2 && Math.abs(z - DECK.z) < 14.2 ? DECK.y + .04 : g.call(this, x, z, n); };
}
// 전망대 앞은 바위를 세우지 않아 물이 보이게 하고, 탐방로 둘레도 고르게 둔다
export const calm = (x, z) => Math.hypot(x - DECK.x, z - DECK.z) < 75 || trailD(x, z) < 13;
// 물, 나무 데크, 난간, 표석. 가까이 갔을 때만 보인다
export class Halla {
  constructor(W) {
    const C = this.C = W.C, g = this.g = new T.Group(), wood = new T.MeshStandardMaterial({ color: '#9a7650', roughness: .85 }), dark = new T.MeshStandardMaterial({ color: '#6d5238', roughness: .85 }), rock = new T.MeshStandardMaterial({ color: '#77736b', roughness: .95 }); W.G.add(g); g.visible = false;
    const P = [], N = 56, r = rng(19); for (let i = 0; i < N; i++) { const a = i / N * 6.28319, q = 1 + .07 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5); P.push(new T.Vector2(Math.cos(a) * CR.a * .6 * q, Math.sin(a) * CR.b * .6 * q)); }
    const lake = new T.Mesh(new T.ShapeGeometry(new T.Shape(P)).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#2f7f86', roughness: .08, metalness: .1, envMapIntensity: 1.3 })); lake.position.set(CR.x, CR.lake, CR.z); lake.receiveShadow = true; g.add(lake);
    const D = this.d = new T.Group(); D.position.set(DECK.x, DECK.y, DECK.z); g.add(D); const w = 9, l = 14, bx = (a, b, c, x, y, z, m) => { const e = new T.Mesh(new T.BoxGeometry(a, b, c), m); e.position.set(x, y, z); e.castShadow = e.receiveShadow = true; D.add(e); return e; };
    // 널을 한 장씩: 색을 조금씩 달리한다
    const n = 46, pl = new T.InstancedMesh(new T.BoxGeometry(w * 2, .12, l * 2 / n - .03), new T.MeshStandardMaterial({ color: '#ffffff', roughness: .85 }), n), M = new T.Matrix4(), c = new T.Color(); for (let i = 0; i < n; i++) { M.makeTranslation(0, -.02, -l + (i + .5) * l * 2 / n); pl.setMatrixAt(i, M); pl.setColorAt(i, c.set('#a57f56').multiplyScalar(.82 + r() * .3)); } pl.receiveShadow = true; D.add(pl); bx(w * 2, 1.6, l * 2, 0, -.9, 0, dark);
    const seg = this.seg = [[-w, -l, -w, l], [-w, -l, w, -l], [-w, l, w, l]]; for (const [x0, z0, x1, z1] of seg) { const L = Math.hypot(x1 - x0, z1 - z0), k = Math.round(L / 2), al = x1 == x0; for (let i = 0; i <= k; i++) bx(.12, 1.15, .12, lerp(x0, x1, i / k), .6, lerp(z0, z1, i / k), dark); for (const y of [.45, .8, 1.16]) bx(al ? .08 : L, y > 1 ? .1 : .06, al ? L : .08, (x0 + x1) / 2, y, (z0 + z1) / 2, wood); }
    // 표석
    const s = new T.Mesh(W.stone(12, 3, 1, 1, .5), rock); s.scale.set(1.15, 1.75, 1); s.position.set(-w + 2.4, 1.2, -l + 6.4); s.rotation.y = 1.25; s.castShadow = true; D.add(s); const t = new T.Mesh(new T.PlaneGeometry(1.2, 2.1), new T.MeshStandardMaterial({ transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, map: X.tx(X.cv(256, 448, (c, a, b) => { c.clearRect(0, 0, a, b); c.fillStyle = '#17140f'; c.textAlign = 'center'; c.font = `84px ${X.FB}`; [...'백록담'].forEach((q, i) => c.fillText(q, a / 2, 100 + i * 100)); c.font = `44px ${X.FB}`; c.fillText('1,947m', a / 2, 385); })) })); t.position.set(-w + 2.4 + Math.sin(1.25) * .62, 1.35, -l + 6.4 + Math.cos(1.25) * .62); t.rotation.y = 1.25; D.add(t);
    this.tr = new Trails(W);
    // 난간에는 부딪힌다
    for (const [a, b, e, f] of seg) { const m = Math.ceil(Math.hypot(e - a, f - b) / 7); for (let i = 0; i < m; i++) { const v = [DECK.x + lerp(a, e, i / m), DECK.z + lerp(b, f, i / m), DECK.x + lerp(a, e, (i + 1) / m), DECK.z + lerp(b, f, (i + 1) / m)], k = W.hk(Math.floor((v[0] + v[2]) / 20), Math.floor((v[1] + v[3]) / 20)), q = W.H.get(k); q ? q.push(v) : W.H.set(k, [v]); } }
  }
  step(x, z) { this.tr.step(x, z); this.g.visible = Math.hypot(x - CR.x, z - CR.z) < 2600; }
  near(x, z, r) { return Math.hypot(x - DECK.x, z - DECK.z) < r; }
}
