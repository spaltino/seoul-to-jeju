// 기념사진: 이름난 곳 50군데에서 찍고 사진첩에 모은다
import * as T from 'three';
import { clamp, lerp } from './map.js?v=190';
import { vc, ring } from './props.js?v=190';
import { inLot, toA } from './fuel.js?v=190';
import * as X from './tex.js?v=190';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';

// [파일 이름, 이름, 위도, 경도, 같은 곳에 닿는 코스]. 자리는 OpenStreetMap에서 확인했다
export const SPOTS = [['halla', '한라산 백록담', 33.3626, 126.5336], ['yongduam', '용두암', 33.516, 126.512], ['mokgwana', '제주목관아', 33.5139, 126.5222], ['samyang', '삼양 검은모래해변', 33.5265, 126.586], ['dodubong', '도두봉', 33.508, 126.4684], ['iho', '이호테우해변', 33.4977, 126.4519, 'iho'], ['aewol', '애월 한담해변', 33.4612, 126.3125, 'aewol'], ['gwakji', '곽지해수욕장', 33.4512, 126.3051], ['hyeopjae', '협재해수욕장', 33.3951, 126.2403], ['biyang', '비양도', 33.4083, 126.2325, 'biyang'],
  ['geumo', '금오름', 33.3546, 126.3058], ['jeoji', '저지예술인마을', 33.3364, 126.255, 'jeoji'], ['sinchang', '신창 풍차해안', 33.3425, 126.17, 'sinchang'], ['suwol', '수월봉', 33.2946, 126.1632], ['osulloc', '서광 녹차밭', 33.3061, 126.2898], ['songak', '송악산', 33.2066, 126.2894], ['gapado', '가파도 청보리밭', 33.169, 126.2706, 'gapado'], ['yongmeori', '용머리해안', 33.2318, 126.3147], ['sanbang', '산방산', 33.2389, 126.3166, 'sanbang'], ['saebyeol', '새별오름', 33.3642, 126.359, 'saebyeol'],
  ['h1100', '1100고지', 33.3577, 126.4629, 'h1100'], ['saekdal', '중문색달해변', 33.2449, 126.4103], ['cheonje', '천제연폭포', 33.2529, 126.4176], ['jusang', '중문 주상절리', 33.2389, 126.4263, 'jusang'], ['oedol', '외돌개', 33.2396, 126.5455], ['cheonji', '천지연폭포', 33.2467, 126.5546, 'seogwipo'], ['jeongbang', '정방폭포', 33.2449, 126.5718], ['gamgyul', '서귀포 감귤밭', 33.2715, 126.6074], ['soesokkak', '쇠소깍', 33.2526, 126.6235], ['wimi', '위미 동백마을', 33.2728, 126.6766, 'wimi'],
  ['pyoseon', '표선해수욕장', 33.3277, 126.8371, 'pyoseon'], ['seongeup', '성읍민속마을', 33.387, 126.8015], ['gasiri', '가시리 유채꽃길', 33.3672, 126.7607, 'gasiri'], ['boromwat', '바람밭', 33.4129, 126.7526], ['seopji', '섭지코지', 33.424, 126.9307], ['gwangchigi', '광치기해변', 33.4538, 126.9258], ['seongsan', '성산일출봉', 33.4595, 126.9345, 'seongsan'], ['udo', '우도등대', 33.4931, 126.9661], ['geommeolle', '우도 검멀레해변', 33.4979, 126.967, 'udo'], ['sehwa', '세화해변', 33.525, 126.8604],
  ['yongnuni', '용눈이오름', 33.4599, 126.8325], ['darang', '다랑쉬오름', 33.4777, 126.8265, 'darang'], ['bijarim', '비자림', 33.4828, 126.8073], ['woljeong', '월정리해변', 33.5561, 126.7968, 'woljeong'], ['manjang', '만장굴', 33.5283, 126.7701], ['gimnyeong', '김녕해변', 33.5576, 126.7592], ['hamdeok', '함덕해수욕장', 33.5427, 126.6692, 'hamdeok'], ['sangumburi', '산굼부리', 33.4343, 126.6898], ['stone', '제주돌문화공원', 33.4497, 126.6592], ['saryeoni', '사려니숲길', 33.423, 126.6261, 'saryeoni']]
  .map(([id, n, la, lo, c], i) => ({ id, n, la, lo, c, i }));
const N = SPOTS.length, src = id => id == 'halla' ? 'assets/selfie.webp' : `assets/album/${id}.webp?v=1`, ASK = ['언니, 여기서 사진 찍자!', '와, 예쁘다! 찰칵 찍자!', '언니, 같이 찍자! 하나, 둘…', '여기도 사진첩에 넣자!'], eul = s => (s.charCodeAt(s.length - 1) - 44032) % 28 ? '을' : '를';

let KIT; function kit() { // 카메라 그림이 달린 나무 표지
  if (KIT) return KIT; const bx = (w, h, d, x, y, z, c) => vc(new T.BoxGeometry(w, h, d).translate(x, y, z), c), t = X.tx(X.cv(256, 256, g => { g.fillStyle = '#e2557b'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(46, 86, 164, 104, 20); g.fill(); g.beginPath(); g.roundRect(98, 64, 60, 34, 9); g.fill(); g.fillStyle = '#e2557b'; g.beginPath(); g.arc(128, 137, 37, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 137, 24, 0, 7); g.fill(); g.fillStyle = '#e2557b'; g.beginPath(); g.arc(186, 108, 8, 0, 7); g.fill(); }));
  return KIT = { a: mergeGeometries([vc(new T.CylinderGeometry(.06, .075, 2.3, 14).translate(0, 1.15, 0), '#8a6a48'), vc(new T.CylinderGeometry(.2, .25, .14, 18).translate(0, .07, 0), '#6f6a63'), vc(new T.CylinderGeometry(.66, .66, .1, 40).rotateX(Math.PI / 2).translate(0, 2.55, 0), '#fff7e8')]), b: mergeGeometries([new T.CircleGeometry(.58, 40).translate(0, 2.55, .054), new T.CircleGeometry(.58, 40).rotateY(Math.PI).translate(0, 2.55, -.054)]), m: new T.MeshStandardMaterial({ vertexColors: true, roughness: .75 }), t: new T.MeshStandardMaterial({ map: t, roughness: .5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .25 }) };
}

export class Album {
  constructor(o) {
    this.o = o; this.$ = i => document.getElementById(i); this.S = new Set((o.store.get('album') || []).filter(id => SPOTS.some(s => s.id == id))); this.at = new Map(); this.u = { value: 0 }; this.pool = []; this.im = {}; this.reset(); this.count();
    const g = this.$('albG'); g.onclick = e => { const b = e.target.closest('button'); if (b) this.view(+b.dataset.i); }; this.$('albX').onclick = () => this.close(); this.$('album').onclick = e => { if (e.target == this.$('album')) this.close(); }; this.$('albV').onclick = e => { if (!e.target.closest('button')) this.view(-1); }; this.$('albP').onclick = () => this.turn(-1); this.$('albN').onclick = () => this.turn(1);
  }
  get n() { return this.S.size; }
  reset() { this.told = 0; this.near = null; this.hold = 0; this.t = 0; this.cur = null; this.done = null; this.$('self').className = ''; for (const p of this.pool) p.g.visible = p.r.visible = false; }
  count() { for (const e of document.querySelectorAll('.albC')) e.textContent = `${this.n}/${N}`; }
  // 지금 지도에서 사진 찍는 자리: 그곳에서 가장 가까운 길가
  list(C = this.o.C) {
    const { IM } = this.o; let L = this.at.get(C); if (L) return L; L = []; for (const s of SPOTS) {
      if (s.id == 'halla') continue; const [x, z] = C.isl ? IM.isl(s.la, s.lo) : toA(s.la, s.lo); if (!C.inside(x, z, 20)) continue; const n = C.near(x, z, C.isl ? 420 : 150, r => (C.isl || r.t != 'gate' && r.t != 'ap') && !r.nl && !r.dt && !r.rt); if (!n) continue; let b = null;
      for (const d of [0, 8, -8, 16, -16, 26, -26, 38, -38]) { const v = n.s + d; if (v < 6 || v > n.r.len - 6) continue; const q = C.at(n.r, v), k = (x - q.x) * -q.dz + (z - q.z) * q.dx < 0 ? -1 : 1, w = n.r.w / 2, px = q.x - q.dz * k * (w + 1.5), pz = q.z + q.dx * k * (w + 1.5), o = C.near(q.x, q.z, 13, r => r != n.r), h = C.land(px, pz); if (o || h < .3 || Math.abs(h - C.road(q.x, q.z)) > 1.6 || inLot(C, px, pz, 3)) { b ||= null; continue; } b = { s, px, pz, y: h, rx: q.x - q.dz * k * Math.max(0, w - 1.7), rz: q.z + q.dx * k * Math.max(0, w - 1.7), ry: Math.atan2(q.dx, q.dz) }; break; }
      if (!b) { const q = C.at(n.r, clamp(n.s, 4, n.r.len - 4)), k = 1, w = n.r.w / 2; b = { s, px: q.x - q.dz * k * (w + 1.2), pz: q.z + q.dx * k * (w + 1.2), rx: q.x - q.dz * k * Math.max(0, w - 1.7), rz: q.z + q.dx * k * Math.max(0, w - 1.7), ry: Math.atan2(q.dx, q.dz) }; b.y = C.ground(b.px, b.pz); } L.push(b);
    } this.at.set(C, L); return L;
  }
  pic(id) { return this.im[id] ||= Object.assign(new Image(), { src: src(id) }); }
  // 사진을 찍는다. left: 도착 카드에 가리지 않게 왼쪽에 보인다
  keep(s) { if (this.S.has(s.id)) return false; this.S.add(s.id); this.o.store.set('album', [...this.S]); this.count(); return true; }
  snap(s, left, nw = this.keep(s)) {
    const { sound, toast } = this.o; sound.camera(); this.$('flash').animate?.([{ opacity: .9 }, { opacity: 0 }], 420); this.$('selfI').src = this.pic(s.id).src; this.$('selfI').alt = `${s.n}에서 찍은 수달과 해달의 사진`; this.$('selfT').textContent = `${s.n}에서`; this.$('selfN').textContent = nw ? `새 사진 ${this.n}/${N}` : `사진첩 ${this.n}/${N}`; this.$('self').className = 'on' + (left ? ' left' : ''); this.t = left ? 7 : 4.6;
    if (nw && this.n == N) { sound.win(); toast('와! 제주 사진 50장을 다 모았어요! 수달·해달은 최고의 여행가예요', 6); } else if (nw) for (const [f, w] of [[784, .25], [1047, .37]]) sound.note(f, .3, w, 'triangle', .14);
  }
  // 코스 끝에서는 도착한 곳의 사진을 찍는다
  finish(id) { const s = SPOTS.find(s => s.c == id); if (s) { this.pic(s.id); this.done = { s, t: 4.2, nw: this.keep(s) }; } for (const p of this.pool) p.g.visible = p.r.visible = false; }
  step(dt) {
    const { G, me, C, say, toast, S } = this.o; this.u.value = G.t; if (this.t > 0 && (this.t -= dt) <= 0) this.$('self').className = ''; if (this.done && (this.done.t -= dt) <= 0) { const d = this.done; this.done = null; if (G.mode == 'done') this.snap(d.s, 1, d.nw); }
    if (!me || G.mode != 'drive') { for (const p of this.pool) p.g.visible = p.r.visible = false; return; } if (C.isl && !this.o.IM) return; const L = this.list(), end = this.o.end; let B = null, D = 1e9, i = 0; for (const p of L) { if (end && p.s.c == end) continue; const d = Math.hypot(p.rx - me.x, p.rz - me.z); if (d < D) { D = d; B = p; } if (d < 260 && i < 4) { const q = this.pool[i++] ||= this.make(); if (q.p != p || !q.g.visible) { q.p = p; q.g.visible = q.r.visible = true; q.g.position.set(p.px, p.y - .03, p.pz); q.g.rotation.y = p.ry; q.r.position.set(p.rx, C.ground(p.rx, p.rz) + .75, p.rz); } q.r.visible = !this.S.has(p.s.id); } } for (; i < this.pool.length; i++) this.pool[i].g.visible = this.pool[i].r.visible = false;
    if (!B || me.alt || me.wet) { this.hold = 0; return; } if (D < 140) this.pic(B.s.id); if (D < 90 && !this.told && !this.S.has(B.s.id)) { this.told = 1; toast('찰칵! 분홍 카메라 옆에 잠깐 멈추면 사진이 찍혀요', 3.6); } if (D > 24 && this.cur == B) this.cur = null; const V = Math.abs(me.v) * 3.6;
    if (D < 5.6 && V < 4 && this.cur != B) { const t = this.hold; this.hold += dt; if (t == 0) say(1, ASK[B.s.i % ASK.length], 1.5); if (this.hold > 1.5) { this.cur = B; this.hold = 0; this.snap(B.s); } } else this.hold = 0;
  }
  make() { const K = kit(), g = new T.Group(), a = new T.Mesh(K.a, K.m); a.castShadow = true; g.add(a, new T.Mesh(K.b, K.t)); const r = ring(this.u, 2.7); this.o.S.add(g, r); return { g, r }; }
  map(g, f, w, h, r = 6.5, C = this.o.C) { const L = this.list(C); for (const p of L) { const [x, y] = f(p.rx, p.rz); if (x < 3 || y < 3 || x > w - 3 || y > h - 3) continue; const ok = this.S.has(p.s.id); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r + 1.8, 0, 7); g.fill(); g.fillStyle = ok ? '#8e9a96' : '#e2557b'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (r < 5) continue; g.fillStyle = '#fff'; g.fillRect(x - 3.8, y - 2.2, 7.6, 5.2); g.fillRect(x - 1.6, y - 3.6, 3.2, 1.6); g.fillStyle = ok ? '#8e9a96' : '#e2557b'; g.beginPath(); g.arc(x, y + .4, 1.5, 0, 7); g.fill(); } }
  // ---------- 사진첩 ----------
  open() { const { G, sound } = this.o; if (!this.$('album').hidden) return; this.was = G.pause; G.pause = true; sound.quiet(); this.back = document.activeElement; this.$('albG').innerHTML = SPOTS.map(s => { const ok = this.S.has(s.id); return `<button type="button" data-i="${s.i}" class="${ok ? 'ok' : ''}" aria-label="${s.i + 1}번 ${s.n}${ok ? '' : ', 아직 못 찍음'}">${ok ? `<img src="${src(s.id)}" alt="" loading="lazy">` : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5h7l1.4 2.4H21V20H3V7.4h4.1zM12 17.4a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4z"/></svg>'}<span><i>${s.i + 1}</i>${s.n}</span></button>`; }).join(''); this.count(); this.$('albB').style.width = this.n / N * 100 + '%'; this.view(-1); this.$('album').hidden = false; this.$('albG').scrollTop = 0; this.$('albX').focus(); }
  close() { this.$('album').hidden = true; this.o.G.pause = this.was; this.back?.focus?.(); }
  view(i) { const v = this.$('albV'), s = SPOTS[i]; this.vi = i; v.hidden = !s; if (!s) return; const ok = this.S.has(s.id); v.classList.toggle('no', !ok); if (ok) { this.$('albI').src = src(s.id); this.$('albI').alt = `${s.n}에서 찍은 수달과 해달의 사진`; } this.$('albT').textContent = `${s.i + 1}/${N} ${s.n}`; this.$('albW').textContent = ok ? '' : s.id == 'halla' ? '아직 비어 있어요! 플라밍호퍼를 타고 백록담 전망대에 내려 보세요' : s.c ? `아직 비어 있어요! ${s.n} 코스에 도착하면 찍혀요. 자유 주행으로 찾아가도 돼요` : '아직 비어 있어요! 자유 주행에서 지도의 분홍 카메라를 찾아가 보세요'; }
  turn(d) { this.view((this.vi + d + N) % N); }
  key(e) { if (this.$('album').hidden) return false; if (e.code == 'Escape') this.vi >= 0 ? this.view(-1) : this.close(); if (this.vi >= 0 && e.code == 'ArrowLeft') this.turn(-1); if (this.vi >= 0 && e.code == 'ArrowRight') this.turn(1); if (e.code == 'KeyP') this.close(); return true; }
}
