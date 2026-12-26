// 지도 데이터를 읽고, 땅 높이 · 가까운 도로 · 길 안내를 계산한다
import * as T from 'three';
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
export const sm = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// 오래 걸리는 준비를 잘게 나눈다: function* 안의 yield가 끊어도 되는 자리이고, 25ms쯤 일하면 한 번 쉬어 화면이 멈추지 않는다.
// 창이 가려져 있으면 브라우저가 쉬는 시간을 1초로 늘리므로 쉬지 않고 끝낸다
export const rest = () => document.hidden ? null : new Promise(r => setTimeout(r, 0));
export const paced = async g => { if (!g?.next) return g; let t = performance.now(), s; while (!(s = g.next()).done) if (performance.now() - t > 24) { await rest(); t = performance.now(); } return s.value; };
export const whole = g => { if (!g?.next) return g; let s; while (!(s = g.next()).done); return s.value; }; // 한 번에 끝까지
const i16 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer); };
const HC = 12, hk = (i, j) => (i + 2000) * 4096 + j + 2000;

export class Course {
  constructor(d) {
    Object.assign(this, { k: d.k, nx: d.nx, nz: d.nz, c: d.cell, x0: d.x0, z0: d.z0, beach: d.beach, bld: d.bld, air: d.air, light: d.light, far: d.far, deck: d.deck || [], gates: d.gates || [], park: d.park || [], dt: d.dt, lane: null, open: d.open || [], trail: d.trail || [], goalI: d.goal, goalReal: d.goalReal, wood: !!d.goal });
    this.x1 = this.x0 + (this.nx - 1) * this.c; this.z1 = this.z0 + (this.nz - 1) * this.c;
    this.raw = Float32Array.from(i16(d.h), v => v / 100); this.far.h = i16(this.far.h);
    this.roads = d.roads.map((r, id) => ({ ...r, id, ...this.path(r.p), name: r.n }));
    this.nm = this.wood ? 1 : 3; [this.main, this.sea, this.mid, this.gate, this.south] = this.wood ? [this.roads[0]] : this.roads; this.lane = this.roads.find(r => r.dt); [this.ramp, this.dory, this.ilju] = this.roads.filter(r => r.rt); // gate = 공항 순환로, south = 공항로
    this.field(); this.hash = new Map();
    for (const r of this.roads) for (let i = 0; i < r.n - 1; i++) { const k = hk(Math.floor(r.p[i * 2] / HC), Math.floor(r.p[i * 2 + 1] / HC)); (this.hash.get(k) || this.hash.set(k, []).get(k)).push(r, i); }
    this.carve(); this.graph(); if (this.wood) { this.s0 = 30; this.goalS = this.main.cum[this.goalI]; }
  }
  path(a) { const n = a.length / 2, cum = new Float32Array(n), p = Float32Array.from(a); for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]); return { n, p, cum, len: cum[n - 1] }; }
  // 도로가 놓일 부드러운 높이
  field() {
    const { nx, nz } = this; let a = Float32Array.from(this.raw, v => Math.max(1.7, v)), b = new Float32Array(a.length); const R = 5;
    for (let q = 0; q < 2; q++) {
      for (let j = 0; j < nz; j++) { let s = 0; for (let i = -R; i <= R; i++) s += a[j * nx + clamp(i, 0, nx - 1)]; for (let i = 0; i < nx; i++) { b[j * nx + i] = s / (2 * R + 1); s += a[j * nx + Math.min(nx - 1, i + R + 1)] - a[j * nx + Math.max(0, i - R)]; } }
      for (let i = 0; i < nx; i++) { let s = 0; for (let j = -R; j <= R; j++) s += b[clamp(j, 0, nz - 1) * nx + i]; for (let j = 0; j < nz; j++) { a[j * nx + i] = s / (2 * R + 1); s += b[Math.min(nz - 1, j + R + 1) * nx + i] - b[Math.max(0, j - R) * nx + i]; } }
    }
    this.rf = a;
  }
  bil(g, x, z) {
    const u = clamp((x - this.x0) / this.c, 0, this.nx - 1.001), v = clamp((z - this.z0) / this.c, 0, this.nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * this.nx + i;
    return a + b < 1 ? g[k] + (g[k + 1] - g[k]) * a + (g[k + this.nx] - g[k]) * b : g[k + this.nx + 1] + (g[k + this.nx] - g[k + this.nx + 1]) * (1 - a) + (g[k + 1] - g[k + this.nx + 1]) * (1 - b);
  }
  // 도로 둘레의 땅을 도로 높이에 맞춘다
  carve() {
    const { nx, nz, c } = this, D = new Float32Array(nx * nz).fill(99);
    for (const r of this.roads) for (let i = 0; i < r.n - 1; i++) {
      const ax = r.p[i * 2], az = r.p[i * 2 + 1], dx = r.p[i * 2 + 2] - ax, dz = r.p[i * 2 + 3] - az, L = dx * dx + dz * dz || 1, R = r.w / 2 + 22;
      for (let j = Math.max(0, Math.ceil((az - R - this.z0) / c)); j <= Math.min(nz - 1, (az + R - this.z0) / c); j++) for (let q = Math.max(0, Math.ceil((ax - R - this.x0) / c)); q <= Math.min(nx - 1, (ax + R - this.x0) / c); q++) {
        const x = this.x0 + q * c, z = this.z0 + j * c, t = clamp(((x - ax) * dx + (z - az) * dz) / L), d = Math.hypot(x - ax - dx * t, z - az - dz * t) - r.w / 2, k = j * nx + q; if (d < D[k]) D[k] = d;
      }
    }
    this.h = this.raw.slice(); this.rd = D;
    for (let k = 0; k < D.length; k++) if (D[k] < 21) { const t = sm(4.6, 20, D[k]); if (this.raw[k] < 0 && D[k] > 6) continue; this.h[k] = (this.rf[k] - .14) * (1 - t) + this.raw[k] * t; }
  }
  near(x, z, R = 12, ok) {
    let B = null, bd = 1e9; const i1 = Math.floor((x + R) / HC), j1 = Math.floor((z + R) / HC);
    for (let i = Math.floor((x - R) / HC); i <= i1; i++) for (let j = Math.floor((z - R) / HC); j <= j1; j++) {
      const l = this.hash.get(hk(i, j)); if (!l) continue;
      for (let q = 0; q < l.length; q += 2) {
        const r = l[q], n = l[q + 1]; if (ok && !ok(r)) continue; const p = r.p, ax = p[n * 2], az = p[n * 2 + 1], dx = p[n * 2 + 2] - ax, dz = p[n * 2 + 3] - az, L = dx * dx + dz * dz || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / L), d = Math.hypot(x - ax - dx * t, z - az - dz * t), e = d - r.w / 2;
        if (e < bd) { bd = e; const m = Math.sqrt(L); B = { r, i: n, t, d, e, s: r.cum[n] + m * t, dx: dx / m, dz: dz / m, px: ax + dx * t, pz: az + dz * t }; }
      }
    }
    return B;
  }
  land(x, z) { return this.bil(this.h, x, z); }
  road(x, z) { return this.bil(this.rf, x, z); }
  ground(x, z, n = this.near(x, z)) { return !n || n.e > 1 ? this.land(x, z) : n.e < 0 ? this.road(x, z) : lerp(this.road(x, z), this.land(x, z), n.e); }
  at(r, s) { s = clamp(s, 0, r.len - .01); let a = 0, b = r.n - 1; while (b - a > 1) { const m = a + b >> 1; r.cum[m] <= s ? a = m : b = m; } const t = (s - r.cum[a]) / (r.cum[b] - r.cum[a] || 1), p = r.p, dx = p[b * 2] - p[a * 2], dz = p[b * 2 + 1] - p[a * 2 + 1], L = Math.hypot(dx, dz) || 1; return { x: p[a * 2] + dx * t, z: p[a * 2 + 1] + dz * t, dx: dx / L, dz: dz / L }; }
  inside(x, z, m = 0) { return x > this.x0 + m && x < this.x1 - m && z > this.z0 + m && z < this.z1 - m; }
  // ---- 길 안내 ----
  graph() {
    let n = 0; for (const r of this.roads) { r.o = n; n += r.n; } this.N = n; this.adj = Array.from({ length: n }, () => []); // adj[b] = b로 들어올 수 있는 점들
    const link = (a, b, c, one) => { this.adj[b].push(a, c); if (!one) this.adj[a].push(b, c); };
    for (const r of this.roads) {
      for (let i = 1; i < r.n; i++) link(r.o + i - 1, r.o + i, r.cum[i] - r.cum[i - 1], r.one);
      if (!r.nl) for (const i of [0, r.n - 1]) for (const o of [0, r.id < 5 ? 1 : 0]) { const q = this.near(r.p[i * 2], r.p[i * 2 + 1], 12, t => t != r && !t.nl && (!o || t == this.gate)); if (q && q.d < 11) link(r.o + i, q.r.o + (q.t > .5 ? q.i + 1 : q.i), q.d + .1); }
    }
    this.own = new Int32Array(n); for (const r of this.roads) this.own.fill(r.id, r.o, r.o + r.n);
    this.fork = this.sea ? this.near(this.sea.p[0], this.sea.p[1], 12, r => r == this.main).s : this.main.len;
  }
  pos(k) { const r = this.roads[this.own[k]], i = k - r.o; return [r.p[i * 2], r.p[i * 2 + 1]]; }
  plan(sea, goal = this.goalI ?? this.main.o + this.main.n - 1) { // 도착점부터 거꾸로 거리를 채운다. sea = 바다 길 우선
    const D = this.D = new Float64Array(this.N).fill(1e9), C = new Float64Array(this.N).fill(1e9), nx = this.nxt = new Int32Array(this.N).fill(-1), q = Array.isArray(goal) ? [...goal].sort((a, b) => a[0] - b[0]) : [[0, goal]]; for (const [d, k] of q) C[k] = D[k] = d; // 도착점이 여럿이면 [그 뒤로 남은 거리, 점]
    const slow = Array.isArray(goal) ? k => this.roads[this.own[k]].t == 'lane' ? 1.5 : 1.03 : k => { const r = this.roads[this.own[k]]; const x = r == this.gate || r == this.south || r.rt || r.mg || r.id < this.nm ? 1 : 1.8; return sea ? (r == this.main && r.cum[k - r.o] > this.fork + 4 || r == this.mid) ? 4 : x : r == this.sea && this.sea ? 3 : x; };
    while (q.length) { // 작은 지도라 간단한 이진 힙으로 충분하다
      const [d, u] = q[0], e = q.pop(); if (q.length) { q[0] = e; for (let i = 0; ;) { let c = i * 2 + 1; if (c >= q.length) break; if (c + 1 < q.length && q[c + 1][0] < q[c][0]) c++; if (q[c][0] >= q[i][0]) break;[q[c], q[i]] = [q[i], q[c]]; i = c; } }
      if (d > C[u]) continue; const a = this.adj[u];
      for (let i = 0; i < a.length; i += 2) { const v = a[i], w = d + a[i + 1] * slow(v); if (w < C[v]) { C[v] = w; D[v] = D[u] + a[i + 1]; nx[v] = u; q.push([w, v]); for (let c = q.length - 1; c;) { const p = c - 1 >> 1; if (q[p][0] <= q[c][0]) break;[q[p], q[c]] = [q[c], q[p]]; c = p; } } }
    }
  }
  guide(n, L = 200) { // 지금 위치에서 앞으로 갈 길
    let k = n.r.o + n.i; const b = k + 1; if (n.i + 1 < n.r.n && (n.r.one || this.D[b] < this.D[k])) k = b; const o = [[n.px, n.pz]]; let s = 0, left = this.D[k];
    const ids = [n.r.id]; for (; k >= 0 && s < L; k = this.nxt[k]) { const p = this.pos(k), q = o[o.length - 1], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < .4) continue; s += d; o.push(p); ids.push(this.own[k]); }
    return { path: o, ids, left: left + Math.hypot(o[1]?.[0] - n.px || 0, o[1]?.[1] - n.pz || 0) };
  }
}
