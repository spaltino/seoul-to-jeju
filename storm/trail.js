// 2판 숲길: 큰 무대로 올라가는 좁은 길. 한 자리에서 막지 않고 앞으로 나아가며 임무 두 개를 푼다
//   1. 멀리 매달린 벌집을 수달의 저격총으로 부수기(가까이 가면 벌떼가 깨어난다)
//   2. 개미 구멍 두 개를 해달의 감귤 유탄포로 막아 가시덤불 문 열기
// 움직임과 충돌은 평평한 바닥에서 계산하고, game.js가 그릴 때 앞쪽을 들어 올려 오르막으로 보이게 한다(ENV.trail의 slope)
import * as THREE from 'three';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

export const TRAIL = {
  start: 44, end: -43.5,
  // wake: 벌집에서 이 거리(m) 안에 들어가면 벌떼가 깨어난다. every초마다 한 마리, 한꺼번에 max마리까지
  hive: { z: 0, hp: 390, hpEasy: 200, wake: 19, every: .75, max: 8, maxTouch: 6, scouts: 2 },
  // 구멍 하나를 막는 데 필요한 감귤 유탄의 양과, 개미가 나오는 간격
  hole: { hp: 330, hpEasy: 190, every: 3, max: 3, maxTouch: 2, from: 4 },
  holes: [[-19, 1], [-33, -1]], gate: -38.5,
};
export const mid = z => 4 * Math.sin((44 - z) * .071), half = z => 4 + 2.4 * Math.exp(-((z - 36) ** 2) / 60) + 2.6 * Math.exp(-((z + 8) ** 2) / 90) + 1.6 * Math.exp(-((z + 30) ** 2) / 70);

export function makeTrail(K, W) {
  const { V3, rand, clamp, lerp, player, spark, puff, ring, explode, shake, sfx, glow, radio, notice, after, isTouch, PACE } = K, { time, art, std, lump, ground, motes, mist, tree, fern, fernMat } = W, G = () => K.G(), lo = (a, b) => isTouch ? b : a, D = TRAIL, easy = () => G().mode === 'easy';
  const P = W.makeStage(46), S = P.S; P.dust = 0x4a4636; P.entry = [mid(D.start - 2), D.start - 2]; const tmp = V3();
  Object.assign(P.arena, { x0: -14, x1: 14, z0: -45.5, z1: D.start });

  /* ───────── 숲길 모습 ───────── */
  const L = 0, off = (x, z) => Math.abs(x - mid(z)) - half(z);
  ground(P, K.tex.moss, 0xb9c4ae, (x, z) => { const e = off(x, clamp(z, -46, 46)) - .6; return e < 0 ? 0 : Math.min(1, e / 4) * (1.5 + Math.sin(x * .31 + z * .12) * .5) + Math.min(5, Math.max(0, e - 4) * .22) + Math.sin(z * .3 + x * .2) * .3 * Math.min(1, e / 4); });
  { // 흙길: 가장자리가 이끼에 스며든다
    const n = 120, pos = [], uv = [], ed = [], idx = []; for (let i = 0; i <= n; i++) { const z = 48 - i / n * 98; for (let j = 0; j <= 6; j++) { const u = j / 6 * 2 - 1, w = 2.3 + .5 * Math.sin(z * .7) + .3 * Math.sin(z * 1.9); pos.push(mid(z) + u * w, .025, z); uv.push(u * w * .22, z * .22); ed.push(1 - Math.abs(u) ** 2.4); } } for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const a = i * 7 + j, b = a + 7; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(ed.flatMap(a => [1, 1, 1, a]), 4)); g.setIndex(idx); g.computeVertexNormals(); const tex = K.tex.rock.clone(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.needsUpdate = true;
    const m = P.put(g, std(0xb09474, 1, 0, { map: tex, transparent: true, vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), 0, 0, 0, false); m.frustumCulled = false;
  }
  // 돌: 세 방향에서 바위 무늬를 입혀 늘어나지 않게 하고, 위를 보는 면에는 이끼를 덮는다
  const moss = K.tex.moss.clone(), grit = K.tex.rock.clone(); for (const t of [moss, grit]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1); t.anisotropy = 4; t.needsUpdate = true; }
  const stone = std(0xffffff, 1, 0); stone.onBeforeCompile = s => { s.uniforms.gritT = { value: grit }; s.uniforms.mossT = { value: moss };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wq=vec4(position,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nwp=(modelMatrix*wq).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;uniform sampler2D gritT,mossT;vec3 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}').replace('#include <map_fragment>', 'vec3 fn=normalize(cross(dFdx(wp),dFdy(wp)));fn*=sign(dot(fn,cameraPosition-wp)+1e-5);vec3 tw=pow(abs(fn),vec3(4.));tw/=tw.x+tw.y+tw.z;vec3 rc=tri(gritT,wp*.55,tw)*3.1*vec3(.95,1.03,.96)+.015,mc=tri(mossT,wp*.5,tw)*vec3(1.1,1.25,.85);float mk=smoothstep(.2,.62,fn.y+(rc.g-.22)*.9+sin(wp.x*2.3+wp.z*1.7)*.12);diffuseColor.rgb=mix(rc,mc,mk);'); };
  const slab = lump(1, 4, .22), rock = lump(1, 2, .8), steps = [], rocks = [];
  for (let z = 45; z > -46; z -= rand(1.5, 2.3)) steps.push([mid(z) + rand(-.8, .8), .0, z, 0, rand(6), 0, [rand(.55, 1), rand(.4, .6), rand(.45, .75)]]); P.many(slab, stone, steps, false);
  for (let z = 47; z > -48; z -= lo(2.1, 3.4)) for (const s of [-1, 1]) { const r = rand(.6, 1.7); rocks.push([mid(z) + s * (half(z) + .9 + r * .5 + rand(.5)), rand(.1, .5), z + rand(-.8, .8), rand(6), rand(6), 0, r]); } P.many(rock, stone, rocks);
  // 길을 덮는 나무
  const trees = []; for (let z = 50; z > -54; z -= lo(4.6, 12)) for (const s of [-1, 1]) { const h = rand(19, 25); trees.push([mid(z) + s * (half(z) + rand(4.6, 6.2)), -h * .142 + .3, z + rand(-1.2, 1.2), L, rand(6), 0, h / tree.h]); } if (!isTouch) for (let z = 46; z > -56; z -= 9) for (const s of [-1, 1]) trees.push([mid(z) + s * rand(16, 24), -.6, z + rand(-3, 3), L, rand(6), 0, rand(18, 24) / tree.h]); for (const x of [-9, 3, 11]) trees.push([x + mid(-52), -2.6, -57, L, x, 0, 22 / tree.h], [x, -2.4, 57, L, x, 0, 20 / tree.h]);
  P.many(tree.g, tree.m, trees);
  const ferns = []; for (let i = 0; i < lo(420, 130); i++) { const z = rand(-49, 49), s = rand() < .5 ? -1 : 1, e = rand(-.6, 7); ferns.push([mid(z) + s * (half(z) + e), Math.max(0, Math.min(2.4, (e - .6) * .42)), z, L, rand(6), 0, rand(.6, 1.5)]); } P.many(fern, fernMat, ferns, false);
  const vine = []; for (let i = 0; i < lo(90, 36); i++) { const z = rand(-46, 46), l = rand(.6, 1.6); vine.push([mid(z) + rand(-1, 1) * (half(z) + 2), rand(9, 12) - l, z, L, 0, rand(-.1, .1), [1, l, 1]]); } P.many(new THREE.CylinderGeometry(.03, .05, 5, 5), std(0x4c5a2c, 1), vine, false);
  // 몸을 숨길 바위. 길 한쪽만 막는다
  for (const [z, s, r] of [[27, -1, 1.3], [12, 1, 1.4], [-3, -1, 1.5], [-13, 1, 1.3], [-25, -1, 1.4]]) { const x = mid(z) + s * (half(z) - 1.7); P.many(rock, stone, [[x, .35, z, 0, z, 0, r]]); P.solid(x, 0, z, r * 1.6, r * 1.25, r * 1.6); }
  // 굽은 나무 가지: 길을 가로지르고 벌집이 매달린다
  const bark = std(0x5a4a38, 1, 0, { map: K.tex.moss, bumpMap: K.tex.moss, bumpScale: 2 }), bough = (pts, r0, r1, seg = 40) => { const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, seg, 1, 9), Q = g.attributes.position, v = V3(), q = V3(); for (let i = 0; i < Q.count; i++) { const k = Math.floor(i / 10) / seg, r = lerp(r0, r1, k) * (1 + .13 * Math.sin(i * 2.1 + k * 40)); c.getPointAt(Math.min(1, k), q); v.fromBufferAttribute(Q, i).sub(q).multiplyScalar(r).add(q); Q.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
  const hz = D.hive.z, hx = mid(hz), hw = half(hz) + 2.2; P.put(mergeGeometries([bough([V3(hx - hw, -1, hz), V3(hx - hw + .4, 5, hz - .3), V3(hx - 3, 9.4, hz), V3(hx + 1, 10, hz), V3(hx + hw + 2, 8.2, hz - 1)], 1.15, .45), bough([V3(hx + hw + 1, -1, hz - 1.4), V3(hx + hw - .2, 4.6, hz - 1), V3(hx + 3, 9.9, hz - .5), V3(hx - 2, 10.8, hz - .4)], .95, .3), bough([V3(hx - 3, 9.3, hz), V3(hx - 1, 11.6, hz + .8), V3(hx + 2, 13, hz + 1.4)], .4, .08, 16)]), bark).frustumCulled = false;
  motes(P, lo(240, 90), 0x9cff70, .09, .22, 40); mist(P, lo(14, 7), 0x7fa8a0, .11, 30);

  /* ───────── 길잡이 표시: 다음 목표 위에서 까딱인다 ───────── */
  const pin = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.canvasTex(128, 128, g => { g.lineJoin = 'round'; g.beginPath(); g.moveTo(22, 34); g.lineTo(64, 84); g.lineTo(106, 34); g.lineTo(64, 52); g.closePath(); g.fillStyle = '#ffd34a'; g.strokeStyle = 'rgba(30,18,4,.9)'; g.lineWidth = 9; g.stroke(); g.fill(); }), transparent: true, depthTest: false, depthWrite: false, fog: false })); pin.renderOrder = 6; pin.visible = false; P.group.add(pin);
  const mark = (p, dy) => { const d = p.distanceTo(player.pos), k = clamp(d * .075, .8, 3.4); pin.visible = true; pin.scale.set(k, k, 1); pin.position.set(p.x, p.y + dy + k * .5 + Math.sin(time.value * 4) * .15 * k, p.z); };
  // 정해진 무기가 아니면 튕겨 내고 무엇을 써야 하는지 알려 준다
  const refuse = (e, who, slot, gun) => () => { if (e.denyT > 0) return; e.denyT = 2.2; spark(e.c, 10, 0xffe0a0, 8, .07, .35); sfx('clang', .5, 1.7, e.c); const g = G(), name = who ? '해달' : '수달'; notice(g.cur === who ? (isTouch ? `무기를 눌러 ${gun}로 바꾸세요` : `${gun}로 쏘세요 (${slot}번 키)`) : g.heroes[who].down > 0 ? `${name}이 돌아올 때까지 버티세요` : isTouch ? `교대를 눌러 ${name}의 ${gun}로!` : `${name}의 ${gun}로 쏘세요 (Q 교대)`, 2); };

  /* ───────── 임무 1: 멀리 매달린 벌집 ───────── */
  let hive = null; const nestAt = V3(hx + .3, 4.6, hz);
  function hang() {
    const A = art.hive, H = 4.4, s = H / A.size.y, o = new THREE.Group(), m = A.s.clone(); m.scale.setScalar(s); m.rotation.y = A.yaw; m.position.y = -A.min.y * s; o.add(m); const rope = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, 2, 7).translate(0, H + .6, 0), bark), lamp = glow(0xffa020, 3, 1.2); lamp.position.set(0, H * .36, A.size.x * s * .5); o.add(rope, lamp); o.position.copy(nestAt); P.group.add(o);
    const e = P.add({ type: 'hive', only: 'sniper', o, king: true, hp: easy() ? D.hive.hpEasy : D.hive.hp, r: 1.9, counted: true, kids: [], awake: false, cd: 0, denyT: 0, swing: 0, c: V3(nestAt.x, nestAt.y + H * .5, nestAt.z) });
    e.hit = (ro, rd) => ({ t: Math.min(K.sphereHit(ro, rd, tmp.set(e.c.x, nestAt.y + H * .4, e.c.z), 1.75), K.sphereHit(ro, rd, tmp.set(e.c.x, nestAt.y + H * .72, e.c.z), 1.3)) }); e.deny = refuse(e, 0, 3, '한라 저격총');
    const send = () => { const at = V3(e.c.x, nestAt.y + 1.4, e.c.z + 1.9), b = P.bee(at); b.v.set(rand(-5, 5), 2, 9); b.rad = rand(5, 9); b.cd += 1; e.kids.push(b); puff(at, 1.3, .4, 0xffc040, 1, null, 1.8, .8); sfx('screech', .3, 1.9, at); };
    e.onHit = () => { e.swing = 1; };
    e.wake = () => { e.awake = S.broke = true; e.only = null; e.cd = .3; radio('trailWake'); notice('벌떼가 깨어났어요! 벌집을 부수세요', 2.4); sfx('screech', 1, 1.2, e.c); shake(.3); };
    e.update = dt => { e.denyT -= dt; e.jolt = Math.max(0, (e.jolt || 0) - dt); e.swing = Math.max(0, e.swing - dt * .7); o.rotation.z = Math.sin(time.value * 1.3) * .025 + Math.sin(time.value * 11) * .16 * e.swing; lamp.scale.setScalar(2.4 + Math.sin(time.value * (e.awake ? 14 : 3)) * .5); if (!e.awake || G().over || hz - player.pos.z > 14) return;   // 그냥 지나쳐 멀어지면 더 보내지 않는다
      e.cd -= dt * PACE; e.kids = e.kids.filter(k => !k.dead); if (e.cd < 0) { e.cd = D.hive.every; if (e.kids.length < P.few(lo(D.hive.max, D.hive.maxTouch))) send(); } };
    e.die = () => { explode(e.c, 5, 0xffb030); after(.15, () => explode(V3(e.c.x, nestAt.y + 3.4, e.c.z), 3, 0xffc050, true)); spark(e.c, 60, 0xffd040, 11, .15, 1.1); for (let i = 0; i < 7; i++) puff(V3(e.c.x + rand(-1.4, 1.4), nestAt.y + rand(4), e.c.z + rand(-1.4, 1.4)), 2.2, 1.3, 0x7a5518, 0, V3(rand(-3, 3), -2, rand(-3, 3)), 2, .7); shake(.4, e.c); notice(e.awake ? '벌집을 부쉈어요!' : '저격 성공! 벌떼를 막았어요', 2.2); if (!e.awake) for (let i = 0; i < D.hive.scouts; i++) send(); K.drop(V3(mid(12), 1, 12)); P.remove(e); };
    return e;
  }

  /* ───────── 임무 2: 개미 구멍 ───────── */
  const mound = lump(2.5, 7, .62), soil = std(0x4a3728, 1, 0, { map: K.tex.rock }), pit = new THREE.MeshBasicMaterial({ color: 0x050202 }), peel = new THREE.MeshStandardMaterial({ color: 0xff8a14, emissive: 0xff5a00, emissiveIntensity: .35, roughness: .5, bumpMap: K.tex.rock, bumpScale: .6 }), ball = new THREE.SphereGeometry(1.5, 28, 20), leafG = new THREE.SphereGeometry(.5, 10, 6).scale(1.1, .12, .5).translate(.45, 1.5, 0), leafM = std(0x3f8a34, .8);
  const pits = D.holes.map(([z, s]) => { // 흙더미와 구멍은 늘 있고, 막히면 커다란 감귤이 박힌다
    const x = mid(z) + s * (half(z) - .6), g = new THREE.Group(), a = Math.atan2(mid(z + 9) - x, 9); g.position.set(x, 0, z); g.rotation.y = a; const hill = new THREE.Mesh(mound, soil), hole = new THREE.Mesh(new THREE.CircleGeometry(1.25, 26), pit), rim = new THREE.Mesh(new THREE.TorusGeometry(1.35, .3, 9, 24), soil), lamp = glow(0xff3a18, 5, 1.4), plug = new THREE.Group(), fruit = new THREE.Mesh(ball, peel); hill.position.set(0, .3, -1.2); for (const m of [hole, rim]) { m.position.set(0, 1.15, 1.12); m.rotation.x = -.35; } lamp.position.set(0, 1.3, 1.5); plug.add(fruit, new THREE.Mesh(leafG, leafM)); plug.position.set(0, 1.2, 1.1); hill.castShadow = fruit.castShadow = true; hill.receiveShadow = true; g.add(hill, hole, rim, lamp, plug); P.group.add(g); P.solid(x, 0, z - .6, 2.6, 1.5, 2.6);
    return { g, lamp, plug, x, z, a, foe: null, pop: 0 };
  });
  function dig(q) {
    const e = q.foe = P.add({ type: 'hole', only: 'citrus', king: true, hp: easy() ? D.hole.hpEasy : D.hole.hp, r: 1.7, counted: true, kids: [], cd: .4 + pits.indexOf(q) * 1.4, denyT: 0, c: V3(0, 1.3, 1.2).applyAxisAngle(V3(0, 1, 0), q.a).add(q.g.position) }); e.deny = refuse(e, 1, 3, '감귤 유탄포');
    e.onHit = () => { puff(e.c, 1.6, .5, 0xff9a2a, 1, null, 2, .7); };
    e.update = dt => { e.denyT -= dt; e.jolt = Math.max(0, (e.jolt || 0) - dt); q.lamp.material.opacity = .7 + .3 * Math.sin(time.value * 5 + q.z); if (G().over) return; e.cd -= dt * PACE; e.kids = e.kids.filter(k => !k.dead); if (e.cd < 0) { e.cd = D.hole.every; if (e.kids.length < P.few(lo(D.hole.max, D.hole.maxTouch))) { const n = P.ant(false, V3(e.c.x + Math.sin(q.a) * 1.5, 0, e.c.z + Math.cos(q.a) * 1.5)); e.kids.push(n); } } };
    e.die = () => { P.remove(e); q.foe = null; q.pop = .001; q.plug.visible = true; q.lamp.visible = false; ring(e.c, 5, .5, 0xffa030); spark(e.c, 46, 0xffa030, 10, .14, 1); for (let i = 0; i < 6; i++) puff(e.c.clone().add(V3(rand(-1, 1), rand(1), rand(-1, 1))), 1.8, .8, 0xff9a2a, 1, null, 2, .6); sfx('boom', .7, 1.4, e.c); shake(.35, e.c); K.drop(V3(mid(q.z + 6), 1, q.z + 6)); notice(pits.some(x => x.foe) ? '구멍 하나를 막았어요!' : '개미 구멍을 모두 막았어요!', 2.2); };
  }

  /* ───────── 가시덤불 문 ───────── */
  const thorn = std(0x3a2c22, .95, 0, { emissive: 0x5a0e06, emissiveIntensity: .5 }), gz = D.gate, gx = mid(gz), gw = half(gz) + 1.6, gate = new THREE.Group(), spikes = [], vines = []; for (let i = 0; i < 11; i++) { const s = i % 2 ? 1 : -1, y = .3 + i * .42, a = V3(gx - s * gw, y + rand(-.4, .4), gz + rand(-.4, .4)), b = V3(gx + s * gw, y + rand(-.6, 1), gz + rand(-.4, .4)), pts = [a, a.clone().lerp(b, .33).add(V3(0, rand(-.5, .9), rand(-.5, .5))), a.clone().lerp(b, .66).add(V3(0, rand(-.5, .9), rand(-.5, .5))), b]; vines.push(bough(pts, .24, .14, 24)); const c = new THREE.CatmullRomCurve3(pts); for (let k = 0; k < 14; k++) { const p = c.getPointAt(k / 13); spikes.push(new THREE.ConeGeometry(.07, .5, 5).translate(0, .32, 0).rotateX(rand(6)).rotateZ(rand(6)).translate(p.x, p.y, p.z)); } }
  { const m = new THREE.Mesh(mergeGeometries([...vines, ...spikes]), thorn); m.castShadow = true; m.frustumCulled = false; gate.add(m); P.group.add(gate); } let open = 0;
  // 길 끝: 큰 숲에서 새어 나오는 빛
  const exit = glow(0xc8ffd8, 15, 1.1); exit.position.set(mid(-49), 5, -50); P.group.add(exit);

  // 길 밖으로 나가지 않게 한다. 문이 닫혀 있으면 플레이어와 동료는 그 앞에서 멈춘다
  P.fence = (p, r) => { const m = mid(p.z), w = half(p.z) - r; p.x = clamp(p.x, m - w, m + w); if (open < .6 && p.z < gz + 1.1 + r) p.z = gz + 1.1 + r; };

  /* ───────── 진행 ───────── */
  const far = (x, z) => Math.max(0, Math.round(Math.hypot(player.pos.x - x, player.pos.z - z)));
  P.WAVES = [
    { goal: K.isTouch ? '오른쪽 아래 무기를 눌러 저격총으로 바꾸고 벌집을 부수세요' : '3번 키로 저격총을 들어 멀리서 벌집을 부수세요', goal2: '벌집을 부숴 벌떼를 멈추세요', left: () => hive && !hive.awake ? `벌집까지 ${far(hx, hz)}m` : '' },
    { goal: '숲길을 따라 올라가세요', left: () => '' },
    { goal: '해달의 감귤 유탄포로 개미 구멍을 막으세요', left: () => `남은 구멍 ${pits.filter(q => q.foe).length}` },
    { goal: '열린 가시덤불을 지나 언덕 위 숲으로 올라가세요', left: () => '' },
  ];
  const go = n => { S.wave = n; S.broke = false; };
  P.flow = dt => {
    pin.visible = false; for (const q of pits) if (q.pop > 0) { q.pop = Math.min(1, q.pop + dt * 2.6); const k = q.pop, s = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; q.plug.scale.setScalar(Math.max(.01, s)); }
    if (open > 0 && open < 1) { open = Math.min(1, open + dt * .8); gate.position.y = -5.6 * open * open; gate.rotation.z = Math.sin(open * 40) * .01; if (rand() < dt * 40) P.dirt(V3(gx + rand(-gw, gw), 0, gz), 1, 2); if (open >= 1) gate.visible = false; }
    if (G().over || !S.go) return; const z = player.pos.z;
    if (S.wave === 0) { if (hive.dead) go(1); else { mark(hive.c, 2.6); if (!hive.awake && z - hz < D.hive.wake) hive.wake(); if (hive.awake && z < D.hole.from) wake2(); } }
    else if (S.wave === 1) { mark(tmp.set(mid(D.hole.from), .2, D.hole.from).clone(), 1.2); if (z < D.hole.from + 3) wake2(); }
    else if (S.wave === 2) { const q = pits.find(q => q.foe); if (q) mark(q.foe.c, 1.8); else { go(3); open = .001; sfx('step', 1.2, .6, gate.position); shake(.4); after(.8, () => radio('trailOpen')); } }
    else if (S.wave === 3) { mark(tmp.set(mid(-44), .2, -44).clone(), 1.4); if (z < D.end) { S.go = false; K.enter('grove'); } }
  };
  const wake2 = () => { go(2); radio('trailHole'); notice('개미 구멍 발견', 2.2); pits.forEach(dig); };
  P.alive = () => 0; P.chief = { alive: false, active: false, dying: 0, core: V3(), foe: null, reset() {} };
  P.clean = () => { open = 0; gate.visible = true; gate.position.y = 0; pin.visible = false; S.go = false; hive = null; for (const q of pits) { q.foe = null; q.pop = 0; q.plug.visible = false; q.lamp.visible = true; } };
  P.start = () => { P.reset(); S.wave = 0; hive = hang(); K.checkpoint('jungle'); S.go = true; after(1.6, () => radio('trail')); };
  P.spawn = {}; P.test = { get hive() { return hive; }, pits, get open() { return open; }, mid }; P.reset(); return P;
}
