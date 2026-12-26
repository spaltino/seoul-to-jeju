// 제주항 방어전: 강철거신을 만나기 전 첫 무대. 무대 만들기 → 적 → 진행 순서로 적혀 있습니다.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from './vendor/utils/SkeletonUtils.js';

/* ───────── 밸런스: 숫자만 바꾸면 난이도가 달라집니다 ───────── */
export const PORT = {
  crab: { hp: 130, speed: 6.4, dmg: 13 }, kingCrab: { hp: 950, speed: 4.2, dmg: 26 },
  jelly: { hp: 150, dmg: 12 }, trooper: { hp: 210, dmg: 7 }, ship: { hp: 1000 },
  kraken: { hp: 9500, hpEasy: 6000, tentacle: 900, slam: 27 },
  barrel: { r: 6.5, dmg: 240 },
};
const EDGE = -30, SEA = -2.2;   // 부두 끝(z)과 바다 높이

export function makePort(K) {
  const { scene, models, V3, rand, clamp, damp, lerp, player, spark, puff, light, ring, explode, shake, sfx, glow, hurt, radio, notice, after, launch, isTouch, PACE, canvasTex, glowTex, ringTex, FX } = K;
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  const boxes = [], foes = [], orbs = [], arena = { x0: -32, x1: 32, z0: EDGE + .6, z1: 24 };
  const time = { value: 0 }, bobbing = [], fires = [], smokes = [], beams = [];
  const tmp = V3(), tmp2 = V3(), tmp3 = V3(), UP = V3(0, 1, 0);

  /* ───────── 무대 ───────── */
  const solid = (x, y, z, w, h, d) => boxes.push(new THREE.Box3(V3(x - w / 2, y, z - d / 2), V3(x + w / 2, y + h, z + d / 2)));
  const std = (color, roughness = .7, metalness = .1, extra) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const put = (geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, hit = true) => { if (hit) solid(x, y, z, w, h, d); return put(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z); };
  const many = (geo, mat, list, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(p[3] || 0, p[4] || 0, p[5] || 0); o.scale.setScalar(p[6] || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; group.add(m); return m; };
  const plain = g => { const n = g.index ? g.toNonIndexed() : g; return n; };
  const FONT = '"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  const sign = (text, w, h, bg, fg, size) => canvasTex(w, h, g => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + size * .05); });

  function buildQuay() {
    const q = K.quayTex; q.wrapS = q.wrapT = THREE.RepeatWrapping; q.anisotropy = 8;
    const t = q.clone(); t.repeat.set(26, 15); const ground = std(0xb4b7b8, .55, .12, { map: t, bumpMap: t, bumpScale: 2.2 });
    const land = put(new THREE.PlaneGeometry(320, 185).rotateX(-Math.PI / 2), ground, 0, 0, EDGE + 92.5, false);
    land.receiveShadow = true;
    const wallT = q.clone(); wallT.repeat.set(40, 1); put(new THREE.BoxGeometry(320, 7, 1.2), std(0x7c8184, .8, .05, { map: wallT }), 0, -3.52, EDGE + .59, false);
    box(320, .34, .5, std(0xd9a520, .6, .1), 0, 0, EDGE + .3, false);
    const line = canvasTex(256, 32, g => { g.fillStyle = '#d8a01c'; g.fillRect(0, 0, 256, 32); g.fillStyle = '#17181a'; for (let x = -32; x < 256; x += 64) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 32, 32); g.lineTo(x + 64, 0); g.lineTo(x + 32, 0); g.fill(); } }); line.wrapS = THREE.RepeatWrapping; line.repeat.set(30, 1);
    const strip = put(new THREE.PlaneGeometry(120, .7).rotateX(-Math.PI / 2), std(0xffffff, .7, 0, { map: line }), 0, .015, EDGE + 1.4, false); strip.receiveShadow = true;
    // 크레인 레일과 바닥 글씨
    for (const z of [-25.5, -17.5]) put(new THREE.BoxGeometry(200, .05, .16), std(0x565b60, .35, .85), 0, .02, z, false);
    const paint = canvasTex(1024, 256, g => { g.clearRect(0, 0, 1024, 256); g.fillStyle = 'rgba(240,240,232,.8)'; g.font = `900 210px ${FONT}`; g.textAlign = 'center'; g.fillText('제주항 3', 512, 205); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${rand(.7)})`; g.fillRect(rand(1024), rand(256), rand(2, 18), rand(1, 7)); } });
    put(new THREE.PlaneGeometry(17, 4.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: paint, transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 }), 0, .02, -11.5, false);
    // 웅덩이
    const pool = canvasTex(256, 256, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.filter = 'blur(7px)'; g.fillStyle = '#fff'; for (const [x, y, r] of [[128, 128, 62], [86, 112, 42], [168, 140, 46], [140, 86, 34], [110, 168, 36], [190, 118, 24]]) { g.beginPath(); g.ellipse(x, y, r, r * .8, 0, 0, 7); g.fill(); } });
    many(new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x20292c, roughness: .05, metalness: .7, transparent: true, opacity: .72, depthWrite: false, alphaMap: pool }), Array.from({ length: 16 }, () => [rand(-30, 30), .018, rand(-26, 22), 0, 0, 0, rand(.6, 2.6)]), false);
    // 계선주와 고무 방충재
    const bol = mergeGeometries([plain(new THREE.CylinderGeometry(.26, .34, .7, 18).translate(0, .35, 0)), plain(new THREE.CylinderGeometry(.42, .36, .2, 18).translate(0, .76, 0))]);
    many(bol, std(0xe0b32a, .5, .4), [-28, -18, -8, 2, 12, 22, 31].map(x => [x, 0, EDGE + 2.3])); for (const x of [-28, -18, -8, 2, 12, 22, 31]) solid(x, 0, EDGE + 2.3, .6, .8, .6);
    many(new THREE.TorusGeometry(.75, .28, 10, 22), std(0x141516, .95, 0), Array.from({ length: 22 }, (_, i) => [-42 + i * 4, -1.2, EDGE - .18]));
  }

  const boxTex = (c, label) => canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = c; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x, 0, 6, h); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 6, 0, 2, h); }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${70 + rand(50)},${35 + rand(20)},18,${rand(.3)})`; g.fillRect(rand(w), rand(h), rand(3, 14), rand(8, 60)); }
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8); g.fillStyle = 'rgba(255,250,240,.85)'; g.font = `900 62px ${FONT}`; g.fillText(label, 36, 104);
  });
  function buildCargo() {
    const C = [['#1f6f8f', '제주항'], ['#c9571f', '감귤 한라'], ['#3f7a52', '삼다 물류'], ['#8d2f2b', '제주항'], ['#c79a2b', '탐라 해운']].map(([c, l]) => std(0xffffff, .55, .3, { map: boxTex(c, l) }));
    const cont = (x, z, i, turn, y = 0) => box(turn ? 2.6 : 6.4, 2.7, turn ? 6.4 : 2.6, C[i], x, y, z);
    cont(-13, -14, 0, 0); cont(-13, -14, 1, 0, 2.7); cont(12, -13.5, 2, 0); cont(-23, -3, 3, 1); cont(-23, -3, 4, 1, 2.7); cont(21.5, -4, 1, 1); cont(5.5, -2.5, 4, 0); cont(-7, 4.5, 2, 0); cont(14, 9, 0, 0); cont(14, 9, 3, 0, 2.7); cont(-18, 13, 1, 0); cont(28, 14, 2, 1); cont(28, 14, 0, 1, 2.7);
    // 노란 감귤 상자: 감귤이 가득
    const crate = canvasTex(256, 128, g => { g.fillStyle = '#f09a16'; g.fillRect(0, 0, 256, 128); g.fillStyle = 'rgba(90,50,0,.55)'; for (let y = 14; y < 118; y += 26) for (let x = 8; x < 250; x += 30) g.fillRect(x, y, 20, 12); g.fillStyle = '#7b3a05'; g.font = `900 40px ${FONT}`; g.textAlign = 'center'; g.fillText('제주 감귤', 128, 78); });
    const stacks = [[-3, -20, 3], [-1.6, -20.3, 2], [17.5, -20, 3], [18.9, -20, 1], [-28.5, 7, 3], [-28.5, 8.2, 2], [-7.5, 11.5, 3], [-6.1, 11.2, 2], [22, 4, 2]], list = [], fruit = [];
    for (const [x, z, n] of stacks) { for (let i = 0; i < n; i++) list.push([x, .32 + i * .62, z, 0, rand(-.08, .08)]); solid(x, 0, z, 1.3, n * .62 + .1, .95); for (let k = 0; k < 14; k++) fruit.push([x + rand(-.5, .5), n * .62 + rand(-.02, .1), z + rand(-.33, .33)]); }
    many(new THREE.BoxGeometry(1.25, .6, .9), std(0xffffff, .6, 0, { map: crate }), list); many(new THREE.SphereGeometry(.12, 12, 9), std(0xff8412, .5, 0), fruit);
    // 돌하르방
    const h = models.harubang.scene; h.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    for (const [x, z, a] of [[-9.5, 19, 0], [9.5, 19, 0], [-30, -24, .5], [30.5, -9, -.6]]) { const o = h.clone(); o.scale.setScalar(3.6); o.position.set(x, 1.95, z); o.rotation.y = a + Math.PI / 2; group.add(o); box(2, .16, 2, std(0x34383b, .95, 0), x, 0, z, false); solid(x, 0, z, 1.5, 3.6, 1.5); }
  }

  function buildCranes() {
    const blue = std(0x2a6fa8, .5, .4), white = std(0xd9dde0, .5, .2);
    for (const cx of [-27.5, 26]) {
      const g = []; const beam = (a, b, r) => { const d = b.clone().sub(a), m = new THREE.BoxGeometry(r, d.length(), r); m.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); m.translate(...a.clone().addScaledVector(d, .5).toArray()); g.push(plain(m)); };
      for (const x of [-4, 4]) for (const z of [-25.5, -17.5]) { beam(V3(x, 0, z), V3(x * .85, 21, z * 1 + (z < -20 ? 1 : -1)), .75); solid(cx + x, 0, z, 1, 12, 1); }
      for (const x of [-4, 4]) { beam(V3(x, 6, -25.5), V3(x, 6, -17.5), .5); beam(V3(x, 6, -25.5), V3(x * .85, 21, -18.5), .3); } for (const z of [-24.5, -18.5]) { beam(V3(-3.6, 21, z), V3(3.6, 21, z), .8); beam(V3(-4, 13, z), V3(4, 13, z), .4); }
      for (const x of [-1.6, 1.6]) { beam(V3(x, 21.6, -6), V3(x, 21.6, -62), .55); beam(V3(x, 23.6, -8), V3(x, 23.6, -60), .3); for (let z = -8; z > -60; z -= 4) { beam(V3(x, 21.6, z), V3(x, 23.6, z - 2), .16); beam(V3(x, 23.6, z - 2), V3(x, 21.6, z - 4), .16); } beam(V3(x, 21, -21), V3(0, 31, -21), .5); beam(V3(0, 31, -21), V3(x, 23.6, -52), .16); beam(V3(0, 31, -21), V3(x, 23.6, -8), .16); }
      put(mergeGeometries(g), blue, cx, 0, 0); put(new THREE.BoxGeometry(2.4, 2.4, 3), white, cx, 19.8, -34); const l = glow(0xff3a1a, 2.4); l.position.set(cx, 31.6, -21); group.add(l); beams.push({ blink: l });
    }
  }

  function buildSea() {
    // 테트라포드 방파제
    const legs = [[0, 1, 0], [.94, -.33, 0], [-.47, -.33, .82], [-.47, -.33, -.82]].map(v => { const d = V3(...v), g = new THREE.CylinderGeometry(.42, .62, 1.7, 7).translate(0, .85, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); return plain(g); });
    const T = []; const rubble = (x, z, w, d, n) => { for (let i = 0; i < n; i++) { const a = rand(-1, 1); T.push([x + a * w, SEA + rand(-.6, 2.4) * (1 - Math.abs(rand(-1, 1)) * .6), z + rand(-1, 1) * d, rand(6), rand(6), rand(6), rand(1.1, 1.7)]); } };
    rubble(-70, -112, 58, 4.5, 190); rubble(74, -112, 56, 4.5, 190); rubble(-58, -34, 16, 3, 60); rubble(60, -34, 16, 3, 60);
    many(mergeGeometries(legs), std(0x7d8488, .95, 0), T, false);
    const wall = std(0x767c80, .9, 0, { map: K.quayTex }); put(new THREE.BoxGeometry(116, 4.4, 5), wall, -70, SEA + 1.6, -116, false); put(new THREE.BoxGeometry(112, 4.4, 5), wall, 74, SEA + 1.6, -116, false);
    // 이호테우 조랑말 등대
    const horse = new THREE.Shape([[0, 0], [1.7, 0], [1.7, 4], [2.2, 4.6], [3.4, 4.6], [3.8, 4], [3.8, 0], [5.5, 0], [5.5, 6], [6, 8.4], [7.4, 8.7], [7.7, 9.8], [6.2, 11.2], [5.7, 12.4], [5.1, 11.5], [3.9, 9.2], [3.3, 7.2], [.7, 7], [-.4, 6.3], [-.7, 3.4], [-.1, 4.4]].map(p => new THREE.Vector2(...p)));
    const hg = new THREE.ExtrudeGeometry(horse, { depth: 3, bevelSize: .14, bevelThickness: .14, bevelSegments: 2 }).translate(-2.7, 0, -1.5);
    for (const [x, c, f] of [[-15, 0xd8301f, 1], [21, 0xf2f2ec, -1]]) {
      const o = new THREE.Group(); o.position.set(x, SEA + 3.7, -116); o.scale.set(f * 1.55, 1.55, 1.55); const m = new THREE.Mesh(hg, std(c, .55, .05, { side: THREE.DoubleSide, emissive: c, emissiveIntensity: .1 })); o.add(m); group.add(o); put(new THREE.CylinderGeometry(9, 10, 3.6, 24), wall, x, SEA + 1.8, -116, false);
      const g = glow(c === 0xd8301f ? 0xff5030 : 0x8affc0, 9); g.position.set(x + f * 6.5, 17.2, -113.5); group.add(g);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(.5, 9, 90, 24, 1, true).translate(0, -45, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(1, .9, .7) } }, vertexShader: 'varying float a;void main(){a=1.-uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;varying float a;void main(){gl_FragColor=vec4(c*pow(1.-a,2.)*.13,1.);}' }));
      cone.position.copy(g.position); group.add(cone); beams.push({ cone, s: f * .5, a: rand(6) });
    }
    // 고깃배
    const b = models.boat.scene; b.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    for (const [x, z, a, s, fire] of [[-15, -35, .06, 13], [7.5, -34.6, 3.2, 12, 1], [44, -37, .2, 13], [-46, -44, 1.2, 12], [58, -78, 2.2, 14, 1], [-34, -92, .5, 14], [2, -168, 1.1, 22, 1]]) { const o = b.clone(); o.scale.setScalar(s); o.position.set(x, SEA + s * .13, z); o.rotation.y = a; group.add(o); bobbing.push({ o, y: SEA + s * .13, p: rand(6), a }); if (fire) { fires.push({ p: V3(x + 1, SEA + s * .2, z), r: s * .16, cd: 0 }); smokes.push({ p: V3(x, SEA + 5, z), cd: 0, s: s * .32 }); } }
  }

  function buildTown() {
    const win = (cols, rows, base, lit) => { const draw = (on) => canvasTex(512, 256, g => { let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; g.fillStyle = on ? '#000' : base; g.fillRect(0, 0, 512, 256); const w = 512 / cols, h = 256 / rows; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const k = r() < lit; g.fillStyle = on ? (k ? `rgb(255,${190 + r() * 40 | 0},${110 + r() * 50 | 0})` : '#000') : (k ? '#cdb58a' : '#24343f'); g.fillRect(x * w + w * .12, y * h + h * .18, w * .76, h * .6); } }); return { map: draw(false), emissiveMap: draw(true), emissive: 0xffffff, emissiveIntensity: .5 }; };
    const glass = std(0xffffff, .25, .35, win(24, 3, '#c5ccd0', .4)), conc = std(0xaeb4b6, .85, 0), roof = std(0x2f5f7a, .5, .3);
    // 여객터미널
    put(new THREE.BoxGeometry(62, 10, 12), [conc, conc, roof, conc, glass, glass], 0, 5, 38); put(new THREE.BoxGeometry(68, .8, 17), roof, 0, 10.4, 36.5); for (const x of [-30, -20, -10, 0, 10, 20, 30]) put(new THREE.CylinderGeometry(.35, .35, 10, 14), conc, x, 5, 29.5);
    const s = put(new THREE.BoxGeometry(34, 3.4, .5), [roof, roof, roof, roof, roof, new THREE.MeshStandardMaterial({ map: sign('제주항 연안여객터미널', 1024, 102, '#0f4f7c', '#fff', 78), emissive: 0xffffff, emissiveMap: sign('제주항 연안여객터미널', 1024, 102, '#04121d', '#fff', 78), emissiveIntensity: .3 })], 0, 12.6, 28.6); s.castShadow = false;
    for (const [x, t, c] of [[-52, '감귤 공판장', '#c9571f'], [53, '제주 수산시장', '#1f6f5f']]) { put(new THREE.BoxGeometry(28, 9, 22), conc, x, 4.5, 34); put(new THREE.CylinderGeometry(11.4, 11.4, 28.6, 28, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, .3, 1), roof, x, 9, 34); const m = put(new THREE.PlaneGeometry(18, 3.4), new THREE.MeshStandardMaterial({ map: sign(t, 768, 145, c, '#fff', 104), roughness: .6, emissive: 0xffffff, emissiveMap: sign(t, 768, 145, '#000', '#8a8a80', 104), emissiveIntensity: .6 }), x, 5.8, 22.9, false); m.rotation.y = Math.PI; }
    // 시내 건물
    for (let k = 0; k < 3; k++) { const mat = std([0x8f959a, 0x8a8378, 0x76848c][k], .7, .1, win(8, 12, ['#9aa3a6', '#b0a594', '#7f8f98'][k], .14)); const L = []; for (let i = 0; i < 13; i++) L.push([rand(-150, 150), 0, rand(66, 130), 0, rand(-.2, .2), 0, rand(.5, 1.05)]); many(new THREE.BoxGeometry(12, 26, 11).translate(0, 11, 0), mat, L, false); }
    // 한라산
    const hg = new THREE.PlaneGeometry(1500, 150, 160, 24), P = hg.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), v = (P.getY(i) + 75) / 150, r = 118 * Math.exp(-((x / 270) ** 2)) + 26 * Math.exp(-(((x - 60) / 52) ** 2)) + Math.sin(x * .05) * 3 + Math.sin(x * .13) * 2 + 8; P.setY(i, v * r); P.setZ(i, Math.sin(x * .07 + v * 9) * 6 * (1 - v)); } hg.computeVertexNormals();
    const halla = put(hg.scale(.8, .86, .5), new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float h;varying vec2 u;void main(){h=position.y;u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;varying vec2 u;void main(){vec3 a=vec3(.10,.155,.17),b=vec3(.045,.085,.105);float n=sin(u.x*190.+sin(u.y*17.)*3.)*.5+.5;vec3 k=mix(a,b,clamp(h/95.,0.,1.)+n*.12);gl_FragColor=vec4(k+smoothstep(108.,142.,h+n*9.)*.28,1.);}' }), 0, -2, 290, false); halla.receiveShadow = false;
    // 야자수와 가로등
    const trunk = std(0x6d5a43, .95, 0), leaf = std(0x3f6b34, .8, 0, { side: THREE.DoubleSide });
    const frond = new THREE.PlaneGeometry(.95, 4.2, 4, 8).translate(0, 2.1, 0), F = frond.attributes.position; for (let i = 0; i < F.count; i++) { const v = F.getY(i) / 4.2, x = F.getX(i); F.setXYZ(i, x * Math.sin(Math.min(1, v * 1.05) * Math.PI) ** .7, 1.4 * Math.sin(v * 2.3) - v * v * 1.5 - Math.abs(x) * .5, v * 3.7); } frond.computeVertexNormals();
    const tk = [], fr = []; for (const x of [-38, -26, -14.5, 14.5, 26, 38]) { const z = 25.8; tk.push([x, 0, z]); for (let i = 0; i < 15; i++) fr.push([x, 8.3 + (i % 3) * .14, z, rand(-.25, .3), i / 15 * 6.283 + rand(.3), 0, rand(.8, 1.05)]); }
    many(new THREE.CylinderGeometry(.17, .32, 8.6, 12).translate(0, 4.3, 0), trunk, tk); many(frond, leaf, fr);
    const pole = mergeGeometries([plain(new THREE.CylinderGeometry(.09, .15, 8, 10).translate(0, 4, 0)), plain(new THREE.BoxGeometry(.12, .12, 2).translate(0, 8, -.9)), plain(new THREE.BoxGeometry(.4, .12, .8).translate(0, 7.95, -1.9))]); const PL = [-31, -10.5, 10.5, 31].map(x => [x, 0, 23.6]); many(pole, std(0x4a5054, .5, .6), PL); for (const [x] of PL) { const g = glow(0xffd9a0, 2.6, 2); g.position.set(x, 7.8, 21.7); group.add(g); }
    fires.push({ p: V3(-42, 1, 12), r: 2.2, cd: 0 }, { p: V3(39, 1, 2), r: 2.4, cd: 0 }); smokes.push({ p: V3(-42, 4, 12), cd: 0, s: 5 }, { p: V3(39, 4, 2), cd: 0, s: 5 }, { p: V3(-90, 8, 90), cd: 0, s: 14 }, { p: V3(95, 8, 70), cd: 0, s: 14 });
    for (const [x, z] of [[-42, 12], [39, 2]]) { const c = put(new THREE.BoxGeometry(6.4, 2.7, 2.6), std(0x2b2420, .95, .1), x, 1.2, z); c.rotation.set(.1, .6, .16); }
  }

  /* ───────── 적 공통 ───────── */
  const S = { pending: 0, wave: -1, phase: 0, on: false, busy: false };
  const G = () => K.G();
  // 강철거신 무대의 총공격 때는 host와 edge를 바꿔 항구의 적을 그쪽에 세운다
  let host = group, edge = EDGE, solids = boxes;
  const add = e => { e.c = e.c || V3(); e.max = e.hp; foes.push(e); return e; };
  const remove = e => { e.dead = true; const i = foes.indexOf(e); if (i >= 0) foes.splice(i, 1); if (e.o) e.o.removeFromParent(); if (e.mark) e.mark.removeFromParent(); };
  const face = (o, x, z, k) => { const a = Math.atan2(x - o.position.x, z - o.position.z); o.rotation.y += Math.atan2(Math.sin(a - o.rotation.y), Math.cos(a - o.rotation.y)) * k; };
  const splashAt = (p, n = 4, s = 2.4) => { for (let i = 0; i < n; i++) puff(V3(p.x + rand(-1, 1) * s * .4, SEA + .6, p.z + rand(-1, 1) * s * .4), s * rand(.6, 1.1), rand(.5, .9), 0xbfd6d8, 0, V3(rand(-1, 1), rand(3, 7) * Math.sqrt(s / 2.4), rand(-1, 1)), 1.8, .55); };
  // 벽에 막히면 옆으로 돌아서 간다
  function walk(e, dx, dz, sp, r, dt) { const p = e.o.position, l = Math.hypot(dx, dz) || 1, a = e.turn > 0 ? e.side * 1.25 : 0, c = Math.cos(a), s = Math.sin(a), ux = dx / l, uz = dz / l, ox = p.x, oz = p.z; e.turn = (e.turn || 0) - dt; p.x += (ux * c - uz * s) * sp * dt; p.z += (ux * s + uz * c) * sp * dt; for (const f of foes) if (f !== e && f.ground) { const x = p.x - f.o.position.x, z = p.z - f.o.position.z, d = Math.hypot(x, z), m = (e.size + f.size) * .8; if (d < m && d > .01) { p.x += x / d * (m - d) * .3; p.z += z / d * (m - d) * .3; } } K.collide(p, r, 0); if (Math.hypot(p.x - ox, p.z - oz) < sp * dt * .35 && e.turn <= 0) { e.turn = rand(.5, 1.1); e.side = rand() < .5 ? -1 : 1; } }
  function damage(e, n, mine, crit, dir) {
    if (e.dead || e.safe) return; e.hp -= n; e.jolt = .14; if (mine) { K.hitMark(crit, e.hp <= 0); K.gainUlt(n); } if (e.onHit) e.onHit(n, mine, dir);
    if (e.hp <= 0) { if (e.counted) G().kills++; e.die(mine); }
  }
  function boom(p, r, dmg, color) { explode(p, r * .75, color); for (const e of [...foes]) { const d = e.c.distanceTo(p) - (e.r || 1); if (d < r) damage(e, dmg * (1 - Math.max(0, d) / r * .6), true); } K.blastDrones(p, r, dmg); const d = p.distanceTo(player.pos); if (d < r) hurt(24 * (1 - d / r), p); }

  /* ───────── 외계 게 ───────── */
  const thermals = [];
  let crabT, robotT;
  function prepare() {
    crabT = models.crab.scene; crabT.traverse(m => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; const x = m.material; x.emissive = new THREE.Color(0xffffff); x.emissiveMap = x.map; x.emissiveIntensity = .35; thermals.push(x); x.onBeforeCompile = s => { s.uniforms.t = time; s.vertexShader = 'uniform float t;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {float ph=t*17.+modelMatrix[3].x*.6+modelMatrix[3].z*.5,sd=sign(position.z),lg=smoothstep(.16,.36,abs(position.z))*smoothstep(.02,-.16,position.y),k=sin(ph+position.x*9.+sd*1.57);
      transformed.y+=lg*max(0.,k)*.09;transformed.x+=lg*cos(ph+position.x*9.+sd*1.57)*.07;float cl=smoothstep(.02,.3,position.y);transformed.x+=cl*sin(ph*.31+sd)*.05;transformed.z+=cl*sd*sin(ph*.23)*.03;}`); }; } });
    robotT = cloneSkinned(models.robot.scene); robotT.traverse(m => { if (m.isSkinnedMesh) { m.material = m.material.clone(); thermals.push(m.material); m.frustumCulled = false; m.castShadow = true; } }); models.drone.scene.traverse(m => m.isMesh && thermals.push(m.material));
  }
  function crab(king, x = rand(-26, 26)) {
    const D = king ? PORT.kingCrab : PORT.crab, s = king ? 5 : rand(2.2, 2.7), E0 = edge, o = new THREE.Group(), m = crabT.clone(); m.scale.setScalar(s); m.rotation.y = -Math.PI / 2; m.position.y = s * .42; o.add(m); o.position.set(x, -5, edge - 2.6); host.add(o);
    const e = add({ type: 'crab', o, king, hp: D.hp, r: s * .44, size: s * .42, ground: true, counted: true, climb: 0, cd: .6, wind: 0, stun: 0 }); e.c.copy(o.position); splashAt(o.position, 6, s); sfx('splash', .7, king ? .6 : 1, o.position);
    e.update = dt => {
      const p = o.position, dx = player.pos.x - p.x, dz = player.pos.z - p.z, d = Math.hypot(dx, dz); e.stun -= dt; e.jolt = Math.max(0, (e.jolt || 0) - dt); m.rotation.z = e.stun > 0 ? Math.sin(time.value * 50) * .12 : 0;
      if (e.climb < 1) { e.climb += dt / (king ? 2 : 1.15); const k = Math.min(1, e.climb); p.y = lerp(-5, .2, 1 - (1 - k) ** 2); p.z = E0 - 2.6 + Math.max(0, k - .55) * 9; m.rotation.x = 0; o.rotation.x = -(1 - k) * 1.1; if (k >= 1) { p.y = 0; o.rotation.x = 0; shake(king ? .5 : .05, p); if (king) sfx('roar', .8, 1.7, p); } }
      else if (e.stun <= 0) {
        const reach = s * .55 + 1.1; if (e.wind > 0) { e.wind -= dt * PACE; o.rotation.x = -.35 * Math.sin(Math.min(1, e.wind * 2.4) * Math.PI); if (e.wind <= 0) { e.cd = king ? 1.5 : 1.1; o.rotation.x = 0; if (d < reach + .8 && player.pos.y < s * .9) { hurt(D.dmg, p); const v = V3(dx, 0, dz).normalize(); player.vel.x += v.x * (king ? 17 : 8); player.vel.z += v.z * (king ? 17 : 8); sfx('clang', .8, .7, p); } } }
        else { e.cd -= dt * PACE; if (d < reach && e.cd < 0) { e.wind = king ? .62 : .42; sfx('screech', .5, king ? .6 : 1.2, p); } else if (d > reach * .8) walk(e, dx, dz, D.speed * (e.jolt > 0 && !king ? .45 : 1), s * .3, dt); }
        face(o, player.pos.x, player.pos.z, Math.min(1, dt * 6)); }
      m.position.y = s * .42 + Math.abs(Math.sin(time.value * 9 + x)) * .05 * s; e.c.set(p.x, p.y + s * .42, p.z);
    };
    e.die = () => { explode(e.c, king ? 5 : 1.5, 0x35e8c8, !king && rand() < .4); spark(e.c, king ? 60 : 22, 0x3fffd0, 9, .13, .9); puff(e.c, s * .9, .7, 0x2f9f8c, 0, V3(0, 1, 0), 2, .7); if (king || rand() < .22) K.drop(e.c); remove(e); };
    return e;
  }

  /* ───────── 외계 해파리 ───────── */
  const jellyMat = (tent) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: time, hot: jellyHot }, vertexShader: `uniform float t;varying vec3 n,v;varying vec2 u;varying float ph;void main(){u=uv;ph=t*3.2+modelMatrix[3].x;vec3 p=position;float b=sin(ph);${tent ? 'float k=-p.y;p.x+=sin(ph*1.3+k*2.2+position.z*4.)*k*.16;p.z+=cos(ph+k*1.9+position.x*4.)*k*.16;p.xz*=1.+b*.08;' : 'p.xz*=1.+b*.1*(1.-p.y*.7);p.y*=1.-b*.1;'}vec4 q=modelViewMatrix*vec4(p,1.);n=normalMatrix*normal;v=-q.xyz;gl_Position=projectionMatrix*q;}`,
    fragmentShader: `uniform float hot;uniform float t;varying vec3 n,v;varying vec2 u;varying float ph;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));${tent ? 'vec3 c=mix(vec3(.9,.25,1.1),vec3(.15,.8,1.2),u.y)*(.25+.55*u.y)*(.6+.4*sin(u.y*24.-ph*4.));' : 'float r=smoothstep(.75,1.,abs(sin(u.x*50.265)));vec3 c=vec3(.18,.62,1.05)*pow(f,1.6)*1.7+vec3(.75,.18,.95)*(.13+r*.3)*(.6+.4*sin(ph));'}gl_FragColor=vec4(mix(c,vec3(1.6),hot),1.);}` });
  const jellyHot = { value: 0 };
  const bellGeo = new THREE.LatheGeometry(Array.from({ length: 18 }, (_, i) => { const a = i / 17 * Math.PI * .56; return new THREE.Vector2(Math.sin(a) * (1 + (i > 14 ? (i - 14) * .03 : 0)), Math.cos(a) * .85); }), 40);
  const tentGeo = mergeGeometries(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 6.283, r = i % 3 ? .75 : .3; return new THREE.PlaneGeometry(i % 3 ? .06 : .22, i % 3 ? 3.4 : 2.4, 1, 18).translate(0, i % 3 ? -1.7 : -1.2, 0).rotateY(a).translate(Math.cos(a) * r, .1, Math.sin(a) * r); }));
  const bellM = jellyMat(false), tentM = jellyMat(true);
  function jelly() {
    const s = rand(1.3, 1.7), o = new THREE.Group(), core = glow(0x9a5cff, 1.6, 1.6); core.position.y = .3; o.add(new THREE.Mesh(bellGeo, bellM), new THREE.Mesh(tentGeo, tentM), core); o.scale.setScalar(s); const a0 = rand(-1, 1); o.position.set(rand(-26, 26), SEA - 3, edge - rand(8, 16)); host.add(o); splashAt(o.position, 5, 3);
    const e = add({ type: 'jelly', o, hp: PORT.jelly.hp, r: s * 1.05, counted: true, cd: rand(2.5, 4.5), v: V3(), stun: 0, h: rand(4, 6.6), ph: rand(6) });
    e.update = dt => {
      e.stun -= dt; const p = o.position, d = tmp.set(player.pos.x + Math.sin(e.ph + time.value * .23) * 13, e.h + Math.sin(time.value * .9 + e.ph) * .8, Math.min(player.pos.z - 7, 8) + Math.cos(e.ph + time.value * .2) * 6).sub(p); d.setLength(Math.min(d.length(), 3.4)); if (e.stun > 0) d.set(0, -1, 0); e.v.lerp(d, 1 - Math.exp(-1.2 * dt)); p.addScaledVector(e.v, dt);
      for (const b of solids) { tmp2.copy(p).clamp(b.min, b.max); if (tmp2.distanceTo(p) < 1.6) p.y += dt * 4; } o.rotation.set(e.v.z * .09, o.rotation.y + dt * .4, -e.v.x * .09); e.c.copy(p).y += .25 * s; e.cd -= dt; core.material.opacity = e.cd < .8 ? 1 : .55; core.scale.setScalar(e.cd < .8 ? 2.6 - e.cd : 1.5);
      if (e.cd < 0 && !G().over && p.y > 1) { e.cd = rand(3.4, 5.4); for (let i = -1; i <= 1; i++) { const b = glow(0xb060ff, 1.1, 3.2), v = V3(player.pos.x - p.x, player.pos.y + 1 - p.y, player.pos.z - p.z).normalize().multiplyScalar(9); v.applyAxisAngle(UP, i * .5); b.position.copy(e.c); host.add(b); orbs.push({ o: b, v, life: 5 }); } sfx('zap', .4, .6, p); }
    };
    e.die = () => { spark(e.c, 40, 0xa070ff, 8, .14, .9); ring(e.c, 4.5, .5, 0x7a9cff); explode(e.c, 1.8, 0x7a6cff); for (const f of [...foes]) if (f !== e && f.counted && f.c.distanceTo(e.c) < 4.5) { damage(f, 60, true); f.stun = .8; } if (rand() < .4) K.drop(e.c); remove(e); };
  }

  /* ───────── 로봇 보병과 수송선 ───────── */
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), ax = V3();
  const twist = (o, b, a) => { b.parent.getWorldQuaternion(q); ax.set(1, 0, 0).applyQuaternion(o.quaternion).applyQuaternion(q.invert()); b.quaternion.premultiply(q2.setFromAxisAngle(ax.normalize(), a)); b.updateMatrixWorld(true); };
  const FALL = 4.8; // 로봇이 내려오는 속도(초당 m). 공중에서 요격할 틈을 준다
  function trooper(x, y, z) {
    const H = 2.75, o = new THREE.Group(), body = cloneSkinned(robotT); body.scale.setScalar(H / 1.7); body.position.set(0, 0, 0); o.add(body); o.position.set(x, y, z); host.add(o); const bone = {}; body.traverse(n => { if (n.isBone) bone[n.name] = n; });
    const mix = new THREE.AnimationMixer(body), act = mix.clipAction(models.robot.animations[0]); act.play(); act.time = rand(1); const eye = glow(0xff5a1a, .55, 3); o.add(eye); const flame = glow(0xffa040, 3.4, 3); flame.position.y = -.5; o.add(flame);
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(5, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringTex, color: new THREE.Color(3, .5, .2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); mark.position.set(x, .05, z); host.add(mark);
    const e = add({ type: 'trooper', o, mark, hp: PORT.trooper.hp, r: 1, size: .8, ground: true, counted: true, fall: true, vy: -FALL, cd: rand(1.2, 2.4), burst: 0, stun: 0, strafe: rand() < .5 ? -1 : 1, st: 0, far: rand(9, 17), arm: 0 });
    e.hit = (ro, rd) => { const p = o.position, h = K.sphereHit(ro, rd, tmp2.set(p.x, p.y + H * .93, p.z), .34); if (h < Infinity) return { t: h, crit: true }; K.ray.origin.copy(ro); K.ray.direction.copy(rd); const d2 = K.ray.distanceSqToSegment(tmp2.set(p.x, p.y + .4, p.z), tmp3.set(p.x, p.y + H * .8, p.z), tmp); return { t: d2 < .5 ? Math.max(0, tmp.distanceTo(ro) - .5) : Infinity }; };
    e.update = dt => {
      const p = o.position; e.stun -= dt;
      if (e.fall) { p.y += e.vy * dt; flame.scale.setScalar(3.4 + Math.sin(time.value * 38 + e.far) * .7); mark.rotation.y += dt * 2; mark.material.opacity = .5 + .5 * Math.sin(time.value * 22); if (rand() < dt * 14) puff(V3(p.x, p.y - .6, p.z), .9, .5, 0xff8a40, 1, V3(0, -7, 0), 1.6, .8); if (p.y <= 0) { p.y = 0; e.fall = false; mark.removeFromParent(); o.remove(flame); K.collide(p, .8, 0); explode(V3(p.x, .2, p.z), 1.5, 0xff8a3a, true); puff(V3(p.x, .5, p.z), 3, 1.1, 0x8d8a84, 0, V3(0, 1, 0), 2, .5); sfx('step', 1, 1.1, p); shake(.32, p); if (p.distanceTo(player.pos) < 2.6) hurt(14, p); } }
      else if (e.stun <= 0) {
        const dx = player.pos.x - p.x, dz = player.pos.z - p.z, d = Math.hypot(dx, dz); face(o, player.pos.x, player.pos.z, Math.min(1, dt * 5)); e.st -= dt; if (e.st < 0) { e.st = rand(1.2, 3); e.strafe = rand() < .25 ? 0 : -e.strafe || 1; const m = tmp3.set(p.x, 2, p.z); e.sees = K.sees(m); } const f = e.sees ? clamp((d - e.far) * .4, -1, 1) : 1; const sp = e.burst > 0 ? .9 : 3.3; walk(e, dx / d * f - dz / d * e.strafe * .7, dz / d * f + dx / d * e.strafe * .7, sp * Math.min(1, Math.abs(f) + Math.abs(e.strafe)), .7, dt); mix.update(dt * (e.burst > 0 ? .5 : 1.9));
        e.cd -= dt * PACE; if (e.cd < 0 && e.burst <= 0 && !G().over) { e.sees = K.sees(tmp3.set(p.x, 2, p.z)); if (e.sees && d < 48) { e.burst = 4; e.cd = .5; } else e.cd = .5; }
        if (e.burst > 0 && e.cd < 0) { e.burst--; e.cd = e.burst ? .15 : rand(1.6, 3.1); const m = V3().setFromMatrixPosition(bone.RightHand.matrixWorld), to = V3(player.pos.x, player.pos.y + 1, player.pos.z).addScaledVector(player.vel, .12).sub(m).normalize(); to.x += rand(-.035, .035); to.y += rand(-.03, .03); K.bolt(m.addScaledVector(to, .5), to.multiplyScalar(30), PORT.trooper.dmg); light(m, 40, .08, 0xff5020); sfx('rifle', .3, .75, p); }
      }
      e.arm = damp(e.arm, e.burst > 0 || (e.cd < .5 && e.sees) ? -1.35 : -.35, 10, dt); o.updateMatrixWorld(true); twist(o, bone.RightArm, e.fall ? -2.4 : e.arm); if (e.fall) twist(o, bone.LeftArm, -2.4); if (e.jolt > 0) { e.jolt -= dt; o.rotation.z = rand(-.05, .05); } else o.rotation.z = e.stun > 0 ? Math.sin(time.value * 60) * .06 : 0;
      e.c.set(p.x, p.y + H * .55, p.z); eye.position.set(0, H * .76, .42);
    };
    e.die = () => { explode(e.c, 2, 0xff8030); spark(e.c, 26, 0xffc060, 10, .1, .8); puff(e.c, 1.8, 1.8, 0x231d1b, 0, V3(0, 2, 0), 2.4, .6); if (rand() < .4) K.drop(e.c); remove(e); };
  }
  function ship(n, x = rand(-9, 9), z = rand(-32, -27), y = 24) { // 두 크레인 사이, 바다 쪽 하늘에 멈춘다
    const o = new THREE.Group(), m = models.ship.scene.clone(); m.scale.setScalar(38); m.rotation.y = -Math.PI / 2; m.traverse(k => { if (k.isMesh) k.castShadow = true; }); o.add(m); const j = [[-10, -6], [10, -6], [-10, 8], [10, 8]].map(([a, b]) => { const g = glow(0x6fc8ff, 6, 2.4); g.position.set(a, -2.8, b); o.add(g); return g; }); o.position.set(x + rand(-30, 30), 50, -210); group.add(o); S.pending += n; sfx('laser', .5, .4);
    const e = add({ type: 'ship', o, hp: PORT.ship.hp, r: 11, cargo: n, cd: 1.1, t: 0, state: 0, v: V3() }), at = V3(x, y, z), away = V3(x + (x > 0 ? 160 : -160), 110, 120);
    e.hit = (ro, rd) => ({ t: Math.min(...[[0, 0, -9, 5.8], [0, 0, 0, 5.8], [0, 0, 9, 5.8], [-9.5, -1, -4, 4.4], [9.5, -1, -4, 4.4]].map(([a, b, k, r]) => K.sphereHit(ro, rd, tmp2.set(a, b, k).applyQuaternion(o.quaternion).add(o.position), r))) });
    e.update = dt => { const p = o.position, to = e.state < 2 ? at : away; tmp.copy(to).sub(p); const d = tmp.length(); e.v.lerp(tmp.setLength(Math.min(e.state === 2 ? 40 : 58, d * 1.1)), 1 - Math.exp(-1.7 * dt)); p.addScaledVector(e.v, dt); if (d > 14) face(o, to.x, to.z, Math.min(1, dt * 2)); o.rotation.x = clamp(e.v.length() * .006, 0, .3) + (e.state === 1 ? Math.sin(time.value * 1.4) * .02 : 0); o.rotation.z = Math.sin(time.value * .9) * .04; j.forEach((g, i) => g.scale.setScalar(6 + Math.sin(time.value * 40 + i)));
      if (e.state === 0 && d < 3) { e.state = 1; if (K.said) radio('ship'); } if (e.state === 1) { if (rand() < dt * 14) puff(V3(p.x + rand(-6, 6), .3, p.z + rand(-6, 6)), 2.4, .9, 0x9a978f, 0, V3(rand(-4, 4), .6, rand(-4, 4)), 2, .3); e.cd -= dt; if (e.cd < 0) { if (e.cargo > 0) { e.cd = .75; e.cargo--; S.pending--; trooper(clamp(p.x + rand(-9, 9), -28, 28), p.y - 7, clamp(p.z + rand(6, 26), -22, 20)); } else e.state = 2; } } if (e.state === 2 && d < 20) remove(e); if (e.hp < e.max * .5 && rand() < dt * 16) puff(p.clone(), 5, 1.6, 0x1e1a1a, 0, V3(0, 3, 0), 2.4, .6); e.c.copy(p); };
    e.die = () => { const lost = e.cargo; S.pending -= lost; e.cargo = 0; notice(lost ? `수송선 격추! 로봇 ${lost}대를 태운 채 폭발했어요` : '수송선 격추!', 2.2); G().kills++; for (let i = 0; i < 6; i++) { const p = e.c.clone().add(V3(rand(-9, 9), rand(-3, 3), rand(-13, 13))); after(i * .12, () => explode(p, rand(5, 8.5), 0xff7a28, i % 2)); } FX.flash = .25; K.drop(e.c); remove(e); };
  }

  /* ───────── 기름통 ───────── */
  const drum = mergeGeometries([plain(new THREE.CylinderGeometry(.42, .42, 1.2, 20).translate(0, .6, 0)), ...[.05, .42, .8, 1.17].map(y => plain(new THREE.TorusGeometry(.425, .03, 6, 22).rotateX(Math.PI / 2).translate(0, y, 0)))]), drumMat = std(0xc22a1c, .45, .4);
  function barrel(x, z) { const o = new THREE.Mesh(drum, drumMat); o.castShadow = o.receiveShadow = true; o.position.set(x, 0, z); group.add(o); const e = add({ type: 'barrel', o, hp: 45, r: .72 }); e.c.set(x, .65, z); e.update = () => {}; e.die = () => { remove(e); after(.06, () => { boom(e.c.clone(), PORT.barrel.r, PORT.barrel.dmg, 0xff7a28); puff(e.c.clone(), 3, 2.4, 0x1c1614, 0, V3(0, 4, 0), 2.6, .7); }); }; }

  /* ───────── 대왕문어 ───────── */
  const skin = canvasTex(256, 1024, (g, w, h) => { const b = g.createLinearGradient(0, 0, w, 0); for (const [k, c] of [[0, '#3a2440'], [.25, '#8d5f72'], [.5, '#3a2440'], [.75, '#1d1426'], [1, '#3a2440']]) b.addColorStop(k, c); g.fillStyle = b; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rand(40, 150) | 0},${rand(20, 90) | 0},${rand(60, 130) | 0},.28)`; g.beginPath(); g.arc(rand(w), rand(h), rand(2, 12), 0, 7); g.fill(); } for (let y = 16; y < h; y += 34) for (const x of [44, 84]) { g.fillStyle = '#2a1020'; g.beginPath(); g.ellipse(x, y, 16, 13, 0, 0, 7); g.fill(); g.fillStyle = '#e3a9a4'; g.beginPath(); g.ellipse(x, y - 1, 13, 10, 0, 0, 7); g.fill(); g.fillStyle = '#5a2234'; g.beginPath(); g.ellipse(x, y, 6, 5, 0, 0, 7); g.fill(); } }); skin.wrapT = THREE.RepeatWrapping; skin.repeat.set(1, 1.4);
  const CURVE = `uniform vec3 b0,b1,b2,b3;uniform float rad;
  void bend(vec3 q,out vec3 P,out vec3 N){float s=q.y,i=1.-s;P=i*i*i*b0+3.*i*i*s*b1+3.*i*s*s*b2+s*s*s*b3;vec3 T=normalize(3.*i*i*(b1-b0)+6.*i*s*(b2-b1)+3.*s*s*(b3-b2)+vec3(0.,1e-4,0.));vec3 pl=cross(b3-b0,vec3(0.,1.,0.));pl=length(pl)<.01?vec3(1.,0.,0.):normalize(pl);vec3 B=normalize(pl-T*dot(pl,T)),U=cross(B,T);float r=rad*(pow(i,.75)*.92+.08)*(s>.995?.05:1.);N=normalize(B*q.x+U*q.z);P+=(B*q.x+U*q.z)*r;}\n`;
  const tentacleGeo = new THREE.CylinderGeometry(1, 1, 1, 16, 56, true).translate(0, .5, 0);
  function tentacle(x) {
    const u = { b0: { value: V3() }, b1: { value: V3() }, b2: { value: V3() }, b3: { value: V3() }, rad: { value: 1.45 } }, B = [u.b0.value, u.b1.value, u.b2.value, u.b3.value];
    const mat = new THREE.MeshStandardMaterial({ map: skin, bumpMap: skin, bumpScale: 3, roughness: .28, metalness: .12 }), dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); thermals.push(mat);
    mat.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = CURVE + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 tP,objectNormal;bend(position,tP,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=tP;'); };
    dep.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = CURVE + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed,tN;bend(position,transformed,tN);'); };
    const o = new THREE.Mesh(tentacleGeo, mat); o.customDepthMaterial = dep; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; group.add(o);
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: time, k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t,k;varying vec2 u;void main(){float e=smoothstep(.36,.5,abs(u.x-.5)),s=step(.5,fract(u.y*9.+t*2.5));gl_FragColor=vec4(vec3(1.,.16,.05)*(e*1.6+s*.28+.12)*k,1.);}' })); mark.visible = false; group.add(mark);
    const e = add({ type: 'tent', o, mark, hp: PORT.kraken.tentacle, r: 1.4, x, state: 'down', t: 0, ph: rand(6), aim: V3(), stun: 0 }); e.max = PORT.kraken.tentacle; e.safe = true; const base = V3(x, SEA - 5, EDGE - 5), goal = [V3(), V3(), V3(), V3()]; B.forEach(b => b.copy(base)); e.pts = Array.from({ length: 13 }, () => V3());
    e.slam = () => { e.state = 'raise'; e.t = 0; e.aim.set(player.pos.x + player.vel.x * .5, 0, player.pos.z + player.vel.z * .5); };
    e.hit = (ro, rd) => { let best = Infinity; if (e.state === 'down') return { t: best }; K.ray.origin.copy(ro); K.ray.direction.copy(rd); for (let i = 0; i < 12; i++) { const r = u.rad.value * ((1 - i / 12) ** .75 * .92 + .08) + .12, d2 = K.ray.distanceSqToSegment(e.pts[i], e.pts[i + 1], tmp); if (d2 < r * r) best = Math.min(best, Math.max(0, tmp.distanceTo(ro) - Math.sqrt(r * r - d2))); } return { t: best }; };
    e.update = dt => {
      e.t += dt * (e.state === 'raise' ? PACE : 1); const T = time.value, sw = Math.sin(T * 1.1 + e.ph), sw2 = Math.cos(T * .8 + e.ph); let k = 2.6; mark.visible = false; const dir = tmp.set(e.aim.x - base.x, 0, Math.max(6, e.aim.z - base.z)).normalize(), L = 34;
      if (e.state === 'down' || e.state === 'cut') { goal[0].copy(base); goal[1].copy(base).y -= 3; goal[2].copy(base).y -= 5; goal[3].copy(base).y -= 8; k = 1.6; if (e.state === 'cut' && e.t > 13 && kraken.alive && !kraken.dying) { e.state = 'idle'; e.hp = e.max; e.safe = false; splashAt(base, 8, 5); sfx('splash', 1, .7, base); } }
      else if (e.state === 'idle') { goal[0].copy(base); goal[1].set(base.x + sw * 1.5, 9, base.z - 2 + sw2); goal[2].set(base.x - sw * 6, 17, base.z + 1 + sw2 * 3); goal[3].set(base.x + sw2 * 7, 13 + sw * 3, base.z + 7 + sw * 3); }
      else if (e.state === 'raise') { goal[0].copy(base); goal[1].copy(base).addScaledVector(dir, -3).y = 12; goal[2].copy(base).addScaledVector(dir, -9).y = 24; goal[3].copy(base).addScaledVector(dir, -1).y = 29; k = 3.4; mark.visible = true; mark.material.uniforms.k.value = Math.min(1, e.t * 1.5) * (.6 + .4 * Math.sin(T * 18)); mark.position.set(base.x, .09, base.z).addScaledVector(dir, 5 / dir.z); mark.rotation.y = Math.atan2(dir.x, dir.z); mark.scale.set(4, 1, L - 6); if (e.t > 1.45) { e.state = 'slam'; e.t = 0; e.done = false; sfx('whoosh', .8, .7, base); } }
      else if (e.state === 'slam') { goal[0].copy(base); goal[1].copy(base).addScaledVector(dir, 5).y = 5; goal[2].copy(base).addScaledVector(dir, 18).y = -.4; goal[3].copy(base).addScaledVector(dir, L).y = .9; k = 15; if (!e.done && e.t > .2) { e.done = true; shake(.75); sfx('step', 1.7, .6); sfx('splash', .8, .8, base); for (let i = 2; i < 9; i++) { const p = base.clone().addScaledVector(dir, i * 4 - 1).setY(.3); if (p.z > EDGE) { puff(p, 3, 1, 0x9ba3a2, 0, V3(rand(-3, 3), 2, rand(-3, 3)), 2, .5); spark(p, 9, 0xc0e8e0, 9, .1, .6); } }
          const px = player.pos.x - base.x, pz = player.pos.z - base.z, al = px * dir.x + pz * dir.z, off = Math.abs(px * dir.z - pz * dir.x); if (al < L + 1 && off < 2.3 && player.pos.y < 1.5) { hurt(PORT.kraken.slam, tmp2.copy(player.pos).addScaledVector(dir, -4)); player.vel.y = 8; player.ground = false; } for (const f of [...foes]) if (f.ground || f.type === 'barrel') { const x2 = f.c.x - base.x, z2 = f.c.z - base.z; if (Math.abs(x2 * dir.z - z2 * dir.x) < 2 && x2 * dir.x + z2 * dir.z < L) damage(f, 160, false); } } if (e.t > (kraken.rage ? 1.2 : 1.9)) { e.state = 'idle'; e.t = 0; } }
      for (let i = 0; i < 4; i++) { const g = goal[i], b = B[i]; b.x = damp(b.x, g.x, k * (1 - i * .08), dt); b.y = damp(b.y, g.y, k * (1 - i * .08), dt); b.z = damp(b.z, g.z, k * (1 - i * .08), dt); }
      for (let i = 0; i < 13; i++) { const s = i / 12, n = 1 - s; e.pts[i].set(0, 0, 0).addScaledVector(B[0], n * n * n).addScaledVector(B[1], 3 * n * n * s).addScaledVector(B[2], 3 * n * s * s).addScaledVector(B[3], s * s * s); } e.c.copy(e.pts[6]);
    };
    e.onHit = n => kraken.take(n * .35, false, false);
    e.die = () => { e.state = 'cut'; e.t = 0; e.safe = true; for (const i of [3, 5, 7, 9]) { explode(e.pts[i].clone(), 2, 0xc060d0, i > 3); spark(e.pts[i], 24, 0xb070ff, 10, .14, .8); } notice('촉수를 잘라냈어요', 1.4); K.drop(tmp.copy(e.pts[8]).setZ(clamp(e.pts[8].z, -26, 20))); if (kraken.arms.filter(a => a.state === 'cut').length >= 2 && kraken.stun <= 0) { kraken.stun = 6.5; notice('문어가 휘청거려요! 눈을 노리세요', 2.4); sfx('roar', 1, 1.4); } };
    return e;
  }
  const kraken = { alive: false, active: false, arms: [], hp: 1, maxHp: 1, lag: 1, core: V3(), stun: 0, name: '심해 대왕문어', tip: '커다란 주황색 눈을 노리세요',
    build() { const o = kraken.o = new THREE.Group(), m = models.kraken.scene; o.scale.setScalar(1.5); m.scale.setScalar(17); m.rotation.y = -Math.PI / 2; m.traverse(k => { if (k.isMesh) { k.castShadow = true; k.frustumCulled = false; k.material.roughness = .45; thermals.push(k.material); } }); o.add(m); kraken.eye = glow(0xff7a1a, 5, 1.7); o.add(kraken.eye); kraken.eye.position.set(0, 2.9, 5.2); o.visible = false; group.add(o); kraken.arms = [-25, -9, 9, 25].map(tentacle); kraken.arms.forEach(a => { a.o.visible = false; }); },
    reset() { Object.assign(kraken, { alive: false, active: false, dying: 0, stun: 0, rage: false, cd: 3, seq: 0, sink: -18, hot: 0, lag: 1 }); kraken.o.visible = false; kraken.arms.forEach(a => { a.o.visible = false; a.state = 'down'; a.safe = true; a.hp = a.max; a.dead = false; if (a.mark) a.mark.visible = false; }); },
    rise() {
      kraken.maxHp = kraken.hp = G().mode === 'easy' ? PORT.kraken.hpEasy : PORT.kraken.hp; kraken.active = true; kraken.o.visible = true; foes.push(kraken.foe, ...kraken.arms); radio('kraken'); sfx('roar', 1.3, .55); for (let i = 0; i < 16; i++) after(i * .2, () => { shake(.14); splashAt(V3(rand(-12, 12), 0, -46), 3, 7); if (i % 4 === 0) sfx('splash', 1, .5); });
      kraken.arms.forEach((a, i) => after(1 + i * .55, () => { a.o.visible = true; a.state = 'idle'; a.safe = false; splashAt(V3(a.x, 0, EDGE - 5), 8, 5); sfx('splash', 1, .7); }));
      after(3.8, () => { kraken.alive = true; kraken.foe.safe = false; K.bossBar(kraken); notice('심해 대왕문어 출현', 2.6); sfx('roar', 1.6, .75); shake(.8); });
    },
    take(n, crit, mine) { if (!kraken.alive || kraken.dying) return; kraken.hp -= n; if (crit) kraken.hot = 1; if (!kraken.rage && kraken.hp < kraken.maxHp * .5) { kraken.rage = true; notice('문어가 먹물을 뿜으며 날뜁니다', 2); sfx('roar', 1.5, 1); shake(.6); } if (kraken.hp <= 0) kraken.die(); },
    die() { kraken.hp = 0; kraken.dying = .001; G().kills++; FX.slow = .3; after(.5, () => FX.slow = 1); sfx('roar', 1.7, .45); kraken.arms.forEach(a => { a.state = 'down'; a.safe = true; }); for (const e of [...foes]) if (e.counted) damage(e, 9999, false); for (let i = 0; i < 14; i++) after(.2 + i * .22, () => { explode(kraken.o.position.clone().add(V3(rand(-6, 6), rand(-2, 8), rand(0, 6))), rand(3, 6), i % 2 ? 0xb060ff : 0xff7a28, i % 2); splashAt(V3(rand(-9, 9), 0, -44), 2, 6); }); after(3.4, () => { FX.flash = .7; explode(kraken.o.position.clone(), 10); sfx('boom', 1.5, .6); }); },
    foe: { type: 'kraken', r: 8, c: V3(), hp: Infinity, safe: true, hit(ro, rd) { const t = K.sphereHit(ro, rd, kraken.core, 3); if (t < Infinity) return { t, crit: true }; return { t: K.sphereHit(ro, rd, tmp2.copy(kraken.o.position).add(tmp3.set(0, 2.2, 0)), 8.8) }; }, update(dt) { kraken.update(dt); }, die() {} },
    update(dt) {
      const o = kraken.o, T = time.value; kraken.stun -= dt; if (kraken.dying) { kraken.dying += dt; kraken.sink -= dt * (kraken.dying > 2.8 ? 7 : .6); } else kraken.sink = damp(kraken.sink, kraken.stun > 0 ? 3.4 : 7, 1.1, dt);
      o.position.set(clamp(player.pos.x * .35, -9, 9) * (kraken.alive ? 1 : 0), kraken.sink + Math.sin(T * 1.1) * .4, -51); face(o, player.pos.x, player.pos.z, Math.min(1, dt * 1.6)); o.rotation.z = kraken.stun > 0 ? Math.sin(T * 5) * .12 : Math.sin(T * .7) * .04; o.rotation.x = kraken.stun > 0 ? .22 : 0; o.updateMatrixWorld(true); kraken.core.set(0, 2.9, 4.2).applyMatrix4(o.matrixWorld); kraken.foe.c.copy(o.position); kraken.hot = Math.max(0, kraken.hot - dt * 5); kraken.eye.scale.setScalar(kraken.dying ? .01 : 4 + Math.sin(T * 4) * .3 + kraken.hot * 2 + (kraken.stun > 0 ? 2 : 0));
      if (!kraken.alive || kraken.dying || kraken.stun > 0 || G().over) return; kraken.cd -= dt * PACE; if (kraken.cd > 0) return; const n = kraken.seq++ % 5;
      if (n === 2) { kraken.cd = kraken.rage ? 2.4 : 3.4; radio('ink'); for (let i = 0; i < (kraken.rage ? 9 : 6); i++) after(i * .13, () => launch(kraken.core.clone().add(V3(rand(-2, 2), 3, 0)), i, 0xb060ff)); sfx('roar', .6, 1.5); } else if (n === 4) { kraken.cd = 2.6; if (foes.filter(f => f.type === 'crab').length < 4) for (let i = 0; i < 3; i++) after(i * .5, () => kraken.alive && !kraken.dying && crab(false)); }
      else { const idle = kraken.arms.filter(a => a.state === 'idle').sort((a, b) => Math.abs(a.x - player.pos.x) - Math.abs(b.x - player.pos.x)); idle.slice(0, kraken.rage ? 2 : 1).forEach((a, i) => after(i * .5, () => a.state === 'idle' && a.slam())); kraken.cd = kraken.rage ? 2.5 : 3.5; if (idle.length) radio('slamT'); }
    } };
  kraken.foe.onHit = n => kraken.take(n * (kraken.stun > 0 ? 1.6 : 1), n > 0);

  /* ───────── 진행 ───────── */
  const few = n => Math.max(1, Math.round(n * (isTouch ? .7 : 1) * (G().mode === 'easy' ? .75 : 1)));
  const soon = (s, fn) => { S.pending++; after(s, () => { S.pending--; fn(); }); };
  const drones = (n, s) => soon(s, () => K.spawnDrones(n));
  const WAVES = [
    { goal: '바다에서 올라오는 외계 생물을 막으세요', title: '바다에서 외계 생물 출현', run() { radio('port'); for (let i = 0; i < few(4); i++) soon(2.6 + i * .7, () => crab(false, rand(-16, 16))); } },
    { goal: '바다에서 올라오는 외계 생물을 막으세요', run() { radio('jelly'); for (let i = 0; i < few(5); i++) soon(1 + i * .8, () => crab()); for (let i = 0; i < few(2); i++) soon(2 + i * 1.4, jelly); } },
    { goal: '하늘에서 내려오는 로봇군단을 막으세요', title: '하늘에서 로봇군단 접근', run() { radio('sky'); drones(few(3), 2.4); soon(1.6, () => ship(few(3))); } },
    { goal: '하늘에서 내려오는 로봇군단을 막으세요', run() { soon(.8, () => ship(few(3), -11, -32)); soon(4, () => ship(few(2), 11, -26, 29)); drones(few(3), 7); } },
    { goal: '바다와 하늘, 양쪽을 모두 막으세요', title: '바다와 하늘, 동시 습격', run() { radio('both'); soon(1.8, () => crab(true, 0)); for (let i = 0; i < few(4); i++) soon(3 + i, () => crab()); soon(4, jelly); soon(6, () => ship(few(3))); } },
    { goal: '', kraken: true, run() { after(1.4, () => kraken.rise()); } },
  ];
  // 이어서 출격할 수 있는 지점(물결 번호)
  const CHECK = { port: 0, sky: 2, both: 4, kraken: 5 };
  const alive = () => foes.filter(e => e.counted).length + K.drones().length + S.pending;
  function next() { S.wave++; S.busy = S.first = false; const w = WAVES[S.wave]; const c = Object.keys(CHECK).find(k => CHECK[k] === S.wave); if (c) K.checkpoint(c); if (w.title) notice(w.title, 2.4); w.run(); }
  function reset() { host = group; edge = EDGE; solids = boxes; for (const e of [...foes]) if (e.type !== 'tent' && e.type !== 'kraken') remove(e); foes.length = 0; for (const b of orbs) b.o.removeFromParent(); orbs.length = 0; S.pending = 0; S.on = false; S.busy = false; kraken.reset(); }
  function start(from) { reset(); for (const [x, z] of [[-9, -11.8], [8, -15.8], [18.8, -7.4], [-19.5, -8.2], [2, -5], [-11.5, 6.6], [17.8, 11.4], [-24, 14], [-5, -22.5], [23, -14.5]]) barrel(x, z); S.wave = (CHECK[from] ?? 0) - 1; S.on = S.busy = S.first = true; after(1.1, next); }
  function live(dt) {
    for (const e of [...foes]) if (!e.dead) e.update(dt);
    for (let i = orbs.length; i--;) { const b = orbs[i], p = b.o.position; b.life -= dt; tmp.set(player.pos.x - p.x, player.pos.y + 1 - p.y, player.pos.z - p.z); const d = tmp.length(); b.v.lerp(tmp.setLength(9.5), 1 - Math.exp(-1.1 * dt)); p.addScaledVector(b.v, dt); if (rand() < dt * 24) spark(p, 1, 0xb060ff, 1, .09, .4); if (d < .95) hurt(PORT.jelly.dmg, p.clone().sub(b.v)); if (d < .95 || b.life < 0 || p.y < .1 || solids.some(q => q.containsPoint(p))) { spark(p, 14, 0xb070ff, 6, .09, .4); b.o.removeFromParent(); b.o.material.dispose(); orbs.splice(i, 1); } }
  }
  function update(dt) {
    live(dt);
    if (!S.on || S.busy || G().over) return; if (WAVES[S.wave].kraken) { if (kraken.dying > 4.4) { S.on = false; K.toBoss(); } return; } if (alive() === 0) { S.busy = true; after(2.6, next); }
  }
  // 멈춘 동안에도 움직이는 배경
  function ambience(dt) {
    time.value += dt; const t = time.value; for (const b of bobbing) { b.o.position.y = b.y + Math.sin(t * .9 + b.p) * .22; b.o.rotation.set(Math.sin(t * .8 + b.p) * .035, b.a, Math.cos(t * .7 + b.p) * .02); } for (const b of beams) { if (b.blink) b.blink.material.opacity = Math.sin(t * 3) > 0 ? 1 : .1; else b.cone.rotation.y = b.a + t * b.s; }
    for (const f of fires) { f.cd -= dt; if (f.cd < 0) { f.cd = .13; puff(f.p.clone().add(V3(rand(-1, 1) * f.r * .5, 0, rand(-1, 1) * f.r * .5)), f.r * rand(.6, 1.1), rand(.4, .8), rand() < .5 ? 0xff7a26 : 0xffb046, 1, V3(rand(-.5, .5), rand(2, 4), rand(-.5, .5)), 1.3, .75); } }
    for (const s of plumes) { s.k += dt / s.life; if (s.k > 1) s.k -= 1; const m = s.s, k = s.k; m.position.set(s.p.x + k * k * s.w * 4, s.p.y + k * s.w * 7, s.p.z + k * s.w); m.scale.setScalar(s.w * (.7 + k * 2.6)); m.material.opacity = Math.min(1, k * 6) * (1 - k) * .9; }
  }
  const plumes = [];
  function buildSmoke() { for (const s of smokes) for (let i = 0; i < (isTouch ? 5 : 9); i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.puffTex, color: 0x1d1f22, transparent: true, depthWrite: false, rotation: rand(6) })); group.add(m); plumes.push({ s: m, p: s.p, w: s.s, k: i / 9, life: 9 + s.s * .4 }); } }

  prepare(); buildQuay(); buildCargo(); buildCranes(); buildSea(); buildTown(); buildSmoke(); kraken.build(); foes.length = 0; kraken.reset();
  const saved = new Map(); let hot = false;
  function thermal(on) { on = !!on; if (on === hot) return; hot = on; jellyHot.value = on ? 1 : 0; for (const m of thermals) { if (on) { saved.set(m, [m.emissive.clone(), m.emissiveIntensity, m.emissiveMap]); m.emissive.set(0xffffff); m.emissiveIntensity = 6; m.emissiveMap = null; } else { const s = saved.get(m); m.emissive.copy(s[0]); m.emissiveIntensity = s[1]; m.emissiveMap = s[2]; } m.needsUpdate = true; } }
  // 다른 무대에 설 때 쓰는 최소한의 판. at은 바다 쪽 끝의 z
  const guest = (to, at, walls) => { reset(); foes.length = 0; host = to; edge = at; solids = walls; return { group: to, boxes: walls, foes, orbs, damage, update: live, ambience: dt => { time.value += dt; }, thermal() {}, reset() {}, alive: () => 0, WAVES: [], S: { wave: 0 }, chief: { alive: false, dying: 0, core: V3() } }; };
  return { guest, group, boxes, foes, orbs, arena, sea: SEA, kraken, S, damage, reset, start, update, ambience, thermal, alive, WAVES, next, spawn: { crab, jelly, trooper, ship } };
}
