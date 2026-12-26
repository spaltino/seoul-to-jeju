// 2판 곶자왈과 3판 한라산. 공통 도구 → 적 → 2판 무대·지네장로 → 3판 무대·레드 드래곤 순서로 적혀 있습니다.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from './vendor/utils/BufferGeometryUtils.js';
import { makeTrail } from './trail.js?v=40';
import { makeRail } from './rail.js?v=40';
import { makeMagma } from './magma.js?v=40';

/* ───────── 밸런스: 숫자만 바꾸면 난이도가 달라집니다 ───────── */
export const WILD = {
  ant: { hp: 150, speed: 6.3, dmg: 12 }, kingAnt: { hp: 1100, speed: 4.6, dmg: 24 },
  bee: { hp: 80, shot: 7, sting: 13 },
  // 벌집: every초마다 벌이 한 마리씩 나오고, 한꺼번에 max마리(휴대폰은 maxTouch)까지만 떠 있다. 부수면 더 나오지 않는다
  hive: { hp: 900, hpEasy: 600, every: 3.2, max: 5, maxTouch: 4 },
  // 작은 지네: 무지개 독 물결은 점프로 넘는다. venom은 물결이 퍼지는 속도, high는 이 높이보다 낮으면 맞는 높이(m)
  mini: { hp: 190, speed: 5.4, venom: 12.5, range: 23, half: .95, high: .5 },
  tiger: { hp: 240, speed: 8.6, dmg: 16 }, kingTiger: { hp: 1500, speed: 7.6, dmg: 26 },
  wyvern: { hp: 180, dmg: 12 },
  hornet: { hp: 160, shot: 9, sting: 18 }, nest: { hp: 1100, hpEasy: 720, every: 3.4, max: 5, maxTouch: 4 },   // 장수말벌집은 해달의 감귤 유탄포로만 부서진다
  // nova는 숨어야 하는 범위공격의 초당 피해, charge는 숨을 수 있는 시간(초)
  centipede: { hp: 13000, hpEasy: 8000, burst: 26, nova: 48, charge: 3 },
  dragon: { hp: 24000, hpEasy: 14500, pc: .5, swoop: 30, nova: 100, charge: 2.8, breath: 46, burn: 15, chase: 6, chaseRage: 7.2 },   // pc: PC에서 체력에 곱하는 값, breath: 불길, burn: 불타는 바닥(초당), chase: 불길이 쫓는 속도
};

export function makeWild(K) {
  const { scene, models, V3, rand, clamp, damp, lerp, player, spark, puff, light, ring, explode, shake, sfx, glow, hurt, radio, notice, after, launch, isTouch, PACE, canvasTex, glowTex, ringTex, FX } = K;
  const time = { value: 0 }, flap = { value: 1 }, tmp = V3(), tmp2 = V3(), tmp3 = V3(), UP = V3(0, 1, 0), G = () => K.G();
  const std = (color, roughness = .8, metalness = 0, extra) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const angle = a => Math.atan2(Math.sin(a), Math.cos(a));

  // 모델에 움직임을 넣는다. code는 정점 p와 시간 t, 개체마다 다른 위상 ph를 쓴다
  const thermals = [];
  // 휴대폰: 색 그림 하나만 남겨 메모리를 아끼고, 거울처럼 어둡게 비치지 않게 한다
  const lite = x => { if (!isTouch) return; for (const k of ['normalMap', 'roughnessMap', 'metalnessMap']) { if (x[k]) x[k].dispose(); x[k] = null; } x.metalness = .1; x.roughness = .75; };
  function rig(name, code, glowK = .3, rim = [1, .42, .14], head = '', pose = null, frag = '') {
    // rim: 몸 가장자리를 밝혀서 어두운 배경에서도 적의 윤곽이 보이게 한다
    const wire = (x, own) => { x.customProgramCacheKey = () => 'wild-' + name; x.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(${rim.map(v => v.toFixed(3))})*pow(1.-min(1.,abs(dot(normal,normalize(vViewPosition)))),2.2)*.9;${frag}`); if (frag) q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform float heat;'); if (!code) return; q.uniforms.t = time; q.uniforms.fl = flap; Object.assign(q.uniforms, own); q.vertexShader = 'uniform float t,fl;\n' + head + q.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n{vec3 p=position;float ph=modelMatrix[3].x*.6+modelMatrix[3].z*.5;${code}}`); }; };
    const s = models[name].scene; s.traverse(m => { if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; const x = m.material; x.side = THREE.DoubleSide; x.emissive = new THREE.Color(0xffffff); x.emissiveMap = x.map; x.emissiveIntensity = glowK; thermals.push(x); lite(x); wire(x, pose && pose()); });
    // 혼자만의 자세를 가진 복제본
    const own = u => { const c = s.clone(); c.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); wire(m.material, u); thermals.push(m.material); } }); return c; };
    const b = new THREE.Box3().setFromObject(s); return { s, own, size: b.getSize(V3()), min: b.min.clone(), max: b.max.clone(), mid: b.getCenter(V3()) };
  }

  /* ───────── 무대 공통 ───────── */
  function makeStage(R) {
    const group = new THREE.Group(); group.visible = false; scene.add(group);
    const S = { pending: 0, wave: -1, on: false, busy: false, broke: false }, boxes = [], foes = [], orbs = [], covers = [], arena = { x0: -R, x1: R, z0: -R, z1: R };
    const T = { group, S, boxes, foes, orbs, covers, arena, R, tick: [] };
    T.solid = (x, y, z, w, h, d) => boxes.push(new THREE.Box3(V3(x - w / 2, y, z - d / 2), V3(x + w / 2, y + h, z + d / 2)));
    T.put = (geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; };
    T.many = (geo, mat, list, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(p[3] || 0, p[4] || 0, p[5] || 0); if (Array.isArray(p[6])) o.scale.set(...p[6]); else o.scale.setScalar(p[6] || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; group.add(m); return m; };
    // 숨을 수 있는 엄폐물
    T.cover = (x, z, w, h) => { T.solid(x, 0, z, w, h, w); const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringTex, color: new THREE.Color(.3, 3, 1.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; group.add(m); covers.push({ x, z, r: w / 2, m }); };

    const add = T.add = e => { e.c = e.c || V3(); e.max = e.hp; foes.push(e); return e; };
    const remove = T.remove = e => { e.dead = true; const i = foes.indexOf(e); if (i >= 0) foes.splice(i, 1); if (e.o) group.remove(e.o); if (e.gone) e.gone(); };
    const face = T.face = (o, x, z, k) => { o.rotation.y += angle(Math.atan2(x - o.position.x, z - o.position.z) - o.rotation.y) * k; };
    const walk = T.walk = (e, dx, dz, sp, r, dt) => { const p = e.o.position, l = Math.hypot(dx, dz) || 1, a = e.turn > 0 ? e.side * 1.25 : 0, c = Math.cos(a), s = Math.sin(a), ux = dx / l, uz = dz / l, ox = p.x, oz = p.z; e.turn = (e.turn || 0) - dt; p.x += (ux * c - uz * s) * sp * dt; p.z += (ux * s + uz * c) * sp * dt; for (const f of foes) if (f !== e && f.ground) { const x = p.x - f.o.position.x, z = p.z - f.o.position.z, d = Math.hypot(x, z), m = (e.size + f.size) * .8; if (d < m && d > .01) { p.x += x / d * (m - d) * .3; p.z += z / d * (m - d) * .3; } } K.collide(p, r, 0); if (Math.hypot(p.x - ox, p.z - oz) < sp * dt * .35 && e.turn <= 0) { e.turn = rand(.5, 1.1); e.side = rand() < .5 ? -1 : 1; } };
    const damage = T.damage = (e, n, mine, crit, dir) => { if (e.dead || e.safe) return; if (e.only && n < 9000 && !K.HIT[e.only]) { if (mine) e.deny(); return; } if (e.guard && n < 9000) n *= e.guard(dir, mine, n); e.hp -= n; e.jolt = .14; if (mine) { K.hitMark(crit, e.hp <= 0); K.gainUlt(n); } if (e.onHit) e.onHit(n, crit); if (e.hp <= 0) { if (e.counted) G().kills++; e.die(mine); } };
    // 플레이어 주변에서 엄폐물과 겹치지 않는 자리
    const spot = T.spot = (a, b) => { for (let i = 0; i < 20; i++) { const t = rand(6.28), d = rand(a, b), x = player.pos.x + Math.sin(t) * d, z = player.pos.z + Math.cos(t) * d; if (Math.abs(x) < R - 1 && Math.abs(z) < R - 1 && !boxes.some(q => x > q.min.x - 1.6 && x < q.max.x + 1.6 && z > q.min.z - 1.6 && z < q.max.z + 1.6)) return V3(x, 0, z); } return V3(rand(-4, 4), 0, -R + 3); };
    const dirt = T.dirt = (p, n = 5, s = 2, c = T.dust) => { for (let i = 0; i < n; i++) puff(V3(p.x + rand(-.5, .5) * s, .4, p.z + rand(-.5, .5) * s), s * rand(.5, .9), rand(.6, 1.1), c, 0, V3(rand(-2, 2), rand(2, 5), rand(-2, 2)), 2, .6); };
    const orb = T.orb = (p, v, color, dmg, home = 1) => { const o = glow(color, 1.5, 3.2); o.position.copy(p); group.add(o); orbs.push({ o, v, color, dmg, home, life: 5 }); };
    const steer = (e, to, max, k, dt) => { tmp.copy(to).sub(e.o.position); tmp.setLength(Math.min(tmp.length() * 1.4, max)); e.v.lerp(tmp, 1 - Math.exp(-k * dt)); e.o.position.addScaledVector(e.v, dt); for (const b of boxes) { tmp2.copy(e.o.position).clamp(b.min, b.max); const d = tmp2.distanceTo(e.o.position); if (d < 1.4) { tmp2.subVectors(e.o.position, tmp2).setY(0); if (tmp2.lengthSq() < .001) tmp2.set(rand(-1, 1), 0, rand(-1, 1)); e.o.position.addScaledVector(tmp2.normalize(), (1.4 - d) * .5); } } };
    const sees = p => K.sees(p); T.steer = steer;

    /* 왕개미 로봇: 땅을 뚫고 나와 달려와 문다 */
    T.ant = (king, from) => {
      const D = king ? WILD.kingAnt : WILD.ant, A = art.ant, s = (king ? 5.2 : rand(2.4, 2.8)) / A.size.y, o = new THREE.Group(), m = A.s.clone(), h = A.size.y * s; m.scale.setScalar(s); m.rotation.y = A.yaw; m.position.y = -A.min.y * s; o.add(m); const p = o.position.copy(from || spot(king ? 16 : 11, king ? 22 : 24)); p.y = -h * 1.4; o.rotation.y = Math.atan2(player.pos.x - p.x, player.pos.z - p.z); group.add(o);
      const size = king ? 2.1 : 1, e = add({ type: 'ant', o, king, hp: D.hp, r: king ? 2.2 : 1.15, size, ground: true, counted: true, climb: 0, cd: .6, wind: 0, stun: 0 }); dirt(p, 7, size * 2.2); sfx('step', .7, king ? .7 : 1.4, p);
      e.update = dt => {
        const dx = player.pos.x - p.x, dz = player.pos.z - p.z, d = Math.hypot(dx, dz); e.stun -= dt; e.jolt = Math.max(0, (e.jolt || 0) - dt); m.rotation.z = e.stun > 0 ? Math.sin(time.value * 50) * .1 : 0;
        if (e.climb < 1) { e.climb += dt / (king ? 1.6 : .9); const k = Math.min(1, e.climb); p.y = lerp(-h * 1.4, 0, 1 - (1 - k) ** 2); o.rotation.x = -(1 - k) * .9; if (rand() < dt * 22) dirt(p, 1, size * 2); if (k >= 1 && king) { shake(.5, p); sfx('roar', .8, 1.8, p); } }
        else if (e.stun <= 0) {
          const reach = size * 1.2 + 1.3;
          if (e.wind > 0) { e.wind -= dt * PACE; o.rotation.x = -.35 * Math.sin(Math.min(1, e.wind * 2.4) * Math.PI); if (e.wind <= 0) { e.cd = king ? 1.4 : 1.1; o.rotation.x = 0; if (d < reach + .8 && player.pos.y < h) { hurt(D.dmg, p); const v = V3(dx, 0, dz).normalize(); player.vel.x += v.x * (king ? 17 : 8); player.vel.z += v.z * (king ? 17 : 8); sfx('clang', .8, .8, p); } } }
          else { e.cd -= dt * PACE; if (d < reach && e.cd < 0) { e.wind = king ? .62 : .42; sfx('screech', .4, king ? .7 : 1.5, p); } else if (d > reach * .8) walk(e, dx, dz, D.speed * (e.jolt > 0 && !king ? .45 : 1), size * .75, dt); }
          face(o, player.pos.x, player.pos.z, Math.min(1, dt * 6));
        }
        e.c.set(p.x, p.y + h * .5, p.z);
      };
      e.die = () => { explode(e.c, king ? 5 : 1.7, 0xff7a28, !king && rand() < .4); spark(e.c, king ? 50 : 20, 0xffb050, 9, .12, .8); if (king || rand() < .22) K.drop(e.c); remove(e); }; return e;
    };

    /* 꿀벌 로봇: 떼로 날며 침을 쏘거나 내리꽂힌다. big이면 더 크고 사나운 장수말벌 */
    T.bee = (from, big) => {
      const D = big ? WILD.hornet : WILD.bee, A = big ? art.hornet : art.bee, s = big ? 3.3 / A.size.z : 1.9 / A.size.x, o = new THREE.Group(), m = A.s.clone(); m.scale.setScalar(s); m.rotation.y = A.yaw; o.add(m); const eye = glow(big ? 0xff2a14 : 0xffa020, big ? 1.1 : .8, 2.2); eye.position.set(0, big ? .75 : .1, big ? .95 : .9); o.add(eye); if (from) o.position.copy(from); else { const a = rand(6.28); o.position.set(Math.sin(a) * 36, rand(9, 15), Math.cos(a) * 36); } group.add(o);
      const e = add({ type: big ? 'hornet' : 'bee', o, hp: D.hp, r: big ? 1.5 : 1.05, counted: true, v: V3(), a: rand(6.28), rad: rand(8, 15), h: rand(2.8, 6), sp: rand(.4, .8) * (rand() < .5 ? -1 : 1), cd: rand(1.8, 4), stun: 0, dive: 0, burst: 0, ph: rand(6) });
      e.update = dt => {
        const p = o.position; e.stun -= dt; e.jolt = Math.max(0, (e.jolt || 0) - dt); e.a += e.sp * dt; eye.material.opacity = e.dive ? 1 : .6;
        if (e.stun > 0) { p.y = Math.max(1, p.y - dt * 2); o.rotation.z = rand(-.3, .3); }
        else if (e.dive > 0) { e.dive -= dt * PACE; if (e.dive > 1.1) { e.v.multiplyScalar(1 - 5 * dt); eye.scale.setScalar(1 + (1.6 - e.dive) * 4); e.aim = V3(player.pos.x, player.pos.y + 1, player.pos.z).sub(p).normalize(); } else { p.addScaledVector(e.aim, (big ? 24 : 21) * dt * PACE); if (!e.hitP && p.distanceTo(tmp.copy(player.pos).setY(player.pos.y + 1)) < (big ? 1.7 : 1.4)) { e.hitP = true; hurt(D.sting, p); sfx('zap', .5, big ? .9 : 1.3, p); } if (p.y < .7 || boxes.some(b => b.containsPoint(p))) { e.dive = 0; p.y = Math.max(.8, p.y); spark(p, 10, 0xffc050, 6, .08, .4); } } if (e.dive <= 0) { e.dive = 0; eye.scale.setScalar(big ? 1.1 : .8); e.cd = rand(2.2, 4); } }
        else {
          steer(e, tmp3.set(player.pos.x + Math.sin(e.a) * e.rad, e.h + Math.sin(time.value * 2.3 + e.ph) * .7, player.pos.z + Math.cos(e.a) * e.rad), 11, 2.4, dt); e.cd -= dt * PACE;
          if (e.cd < 0 && !G().over) { if (!sees(p)) e.cd = .5; else if (e.burst > 0 || rand() < .6) { if (!e.burst) e.burst = 3; e.burst--; e.cd = e.burst ? .17 : rand(2.4, 4.2); const to = V3(player.pos.x, player.pos.y + 1, player.pos.z).sub(p).normalize(); to.x += rand(-.03, .03); to.y += rand(-.03, .03); K.bolt(p.clone().addScaledVector(to, 1), to.multiplyScalar(big ? 27 : 24), D.shot); sfx('rifle', .22, big ? 1.1 : 1.6, p); } else { e.dive = 1.6; e.hitP = false; sfx('screech', big ? .6 : .4, big ? .9 : 1.7, p); } }
        }
        o.lookAt(player.pos.x, player.pos.y + 1.2, player.pos.z); o.rotateZ(e.jolt > 0 ? rand(-.3, .3) : clamp(-e.v.x * .03, -.4, .4)); e.c.copy(p);
      };
      e.die = () => { explode(e.c, big ? 2.2 : 1.5, big ? 0xff6a20 : 0xffb030, rand() < .5); spark(e.c, 16, 0xffd060, 8, .1, .6); if (rand() < .16) K.drop(e.c); remove(e); }; return e;
    };

    /* 벌집: 땅에서 솟아 벌을 계속 내보낸다. nest는 큰 바위 옆에 생기고 해달의 감귤 유탄포로만 부서지는 장수말벌집 */
    const site = rocks => {
      let best = null, top = -Infinity; const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
      for (let i = 0; i < 90; i++) {
        let x, z; if (rocks) { const [rx, rz, rr] = rocks[i % rocks.length], a = Math.atan2(player.pos.x - rx, player.pos.z - rz) + rand(-1.2, 1.2), d = (rr * .875 + 2.1) / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))); x = rx + Math.sin(a) * d; z = rz + Math.cos(a) * d; }
        else { const a = rand(6.28), d = rand(13, 20); x = player.pos.x + Math.sin(a) * d; z = player.pos.z + Math.cos(a) * d; }
        if (Math.abs(x) > R - 3 || Math.abs(z) > R - 3 || boxes.some(q => x > q.min.x - 2 && x < q.max.x + 2 && z > q.min.z - 2 && z < q.max.z + 2)) continue;
        const dx = x - player.pos.x, dz = z - player.pos.z, d = Math.hypot(dx, dz); if (d < 9) continue; const k = (sees(tmp3.set(x, 3, z)) ? 14 : 0) + (dx * fx + dz * fz) / d * 6 - Math.abs(d - 17) * .8 + rand(3); if (k > top) { top = k; best = V3(x, 0, z); }
      }
      return best || spot(12, 20);
    };
    T.hive = rocks => {
      const nest = !!rocks, D = nest ? WILD.nest : WILD.hive, A = nest ? art.nest : art.hive, H = nest ? 5.8 : 4.8, s = H / A.size.y, o = new THREE.Group(), m = A.s.clone(), rad = A.size.x * s * .5, p = o.position.copy(site(rocks)); m.scale.setScalar(s); m.rotation.y = A.yaw; m.position.y = -A.min.y * s - .12; o.add(m); p.y = -H; o.rotation.y = Math.atan2(player.pos.x - p.x, player.pos.z - p.z); group.add(o);
      const door = V3(0, H * (nest ? .5 : .36), rad * .95), lamp = glow(nest ? 0xff3010 : 0xffa020, 2.6, nest ? .9 : 1.3); lamp.position.copy(door); o.add(lamp);
      const back = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x140c08, transparent: true, opacity: .75, depthWrite: false })), life = new THREE.Sprite(new THREE.SpriteMaterial({ color: nest ? 0xff5a28 : 0xffc23a, depthWrite: false })); back.scale.set(3.2, .3, 1); back.position.y = life.position.y = H + .7; life.renderOrder = 2; back.renderOrder = 1; o.add(back, life);
      const hp = G().mode === 'easy' ? D.hpEasy : D.hp, e = add({ type: nest ? 'nest' : 'hive', only: nest ? 'citrus' : null, o, king: true, hp, r: rad * .95, size: 2, ground: true, counted: true, climb: 0, cd: .5, out: 0, kids: [], puffT: 0, denyT: 0, stun: 0 }); dirt(p, 9, 4); sfx('step', 1.2, .6, p); shake(.35);
      e.hit = (ro, rd) => ({ t: Math.min(K.sphereHit(ro, rd, tmp.set(p.x, p.y + H * .4, p.z), rad), K.sphereHit(ro, rd, tmp2.set(p.x, p.y + H * .7, p.z), rad * .72)) });
      e.deny = () => { if (e.denyT > 0) return; e.denyT = 2.2; spark(e.c, 10, 0xffe0a0, 8, .07, .35); sfx('clang', .5, 1.7, p); const g = G(); notice(g.cur ? (isTouch ? '무기를 눌러 감귤 유탄포로 바꾸세요' : '감귤 유탄포로 부수세요 (3번 키)') : g.heroes[1].down > 0 ? '해달이 돌아올 때까지 말벌을 막으세요' : (isTouch ? '교대를 눌러 해달의 감귤 유탄포로!' : '해달의 감귤 유탄포로 부수세요 (Q 교대)'), 2); };
      e.update = dt => {
        e.jolt = Math.max(0, (e.jolt || 0) - dt); e.denyT -= dt; e.puffT = Math.max(0, e.puffT - dt * 2.5);
        if (e.climb < 1) { e.climb = Math.min(1, e.climb + dt / 1.5); p.y = -H * (1 - e.climb) ** 2; if (rand() < dt * 26) dirt(p, 1, 4); }
        else if (!G().over) {
          e.cd -= dt * PACE; e.kids = e.kids.filter(k => !k.dead);
          if (e.cd < 0) { if (e.kids.length < (isTouch ? D.maxTouch : D.max)) { const at = door.clone().add(V3(0, .1, .7)).applyMatrix4(o.matrixWorld), kid = T.bee(at, nest); kid.v.set(Math.sin(o.rotation.y) * 9, 4, Math.cos(o.rotation.y) * 9); e.kids.push(kid); e.out++; e.puffT = 1; puff(at, 1.4, .4, nest ? 0xff5a20 : 0xffc040, 1, null, 1.8, .8); sfx('screech', .35, nest ? 1.1 : 1.9, p); } e.cd = e.out < 3 ? .7 : D.every; }
        }
        const q = 1 + Math.sin(e.puffT * Math.PI) * .07; m.scale.set(s * q, s * (2 - q), s * q); o.rotation.z = e.jolt > 0 ? rand(-.02, .02) : 0; lamp.scale.setScalar(1.7 + Math.sin(time.value * 5) * .3 + e.puffT * 2.4);
        const f = clamp(e.hp / e.max, .001, 1); life.scale.set(3.2 * f, .2, 1); life.center.set(.5 / f, .5); if (f < .5 && rand() < dt * 5) puff(V3(p.x + rand(-1, 1), H * rand(.4, .9), p.z + rand(-1, 1)), 1.2, 1.2, 0x2a1b14, 0, V3(0, 2, 0), 2, .5);
        const dx = player.pos.x - p.x, dz = player.pos.z - p.z, d = Math.hypot(dx, dz) || 1, near = rad + .45; if (d < near && player.pos.y < H * .8) { player.pos.x = p.x + dx / d * near; player.pos.z = p.z + dz / d * near; }
        e.c.set(p.x, p.y + H * .48, p.z);
      };
      e.die = () => { S.broke = true; explode(e.c, 5, nest ? 0xff5a1a : 0xffb030); after(.15, () => explode(V3(p.x + rand(-1, 1), H * .8, p.z + rand(-1, 1)), 3, 0xffc050, true)); spark(e.c, 60, nest ? 0xff7a30 : 0xffd040, 11, .15, 1.1); for (let i = 0; i < 6; i++) puff(V3(p.x + rand(-1.5, 1.5), rand(.5, H), p.z + rand(-1.5, 1.5)), 2.4, 1.4, nest ? 0x3a241a : 0x7a5518, 0, V3(rand(-3, 3), 4, rand(-3, 3)), 2, .7); shake(.5, p); K.drop(e.c); notice(nest ? '장수말벌집을 부쉈어요!' : '꿀벌집을 부쉈어요!', 2); remove(e); };
      return e;
    };

    /* 로봇 호랭이: 달려와 주위를 맴돌다가 몸을 웅크린 뒤 덮친다 */
    T.tiger = king => {
      const D = king ? WILD.kingTiger : WILD.tiger, A = art.tiger, s = king ? 5.3 : rand(2.75, 3.05), o = new THREE.Group(), B = tigerBody(), m = B.m, h = A.size.y * s; m.scale.setScalar(s); m.position.set(0, -A.min.y * s, -.13 * s); o.add(m); o.rotation.order = 'YXZ'; const a = rand(-1.5, 1.5) + Math.PI, p = o.position.set(clamp(Math.sin(a) * R * 1.3, -R, R), 0, clamp(Math.cos(a) * R * 1.3, -R, R)); o.rotation.y = Math.atan2(player.pos.x - p.x, player.pos.z - p.z); group.add(o); B.reset();
      const size = king ? 2 : 1.1, e = add({ type: 'tiger', o, king, hp: D.hp, r: king ? 2.4 : 1.35, size, ground: true, counted: true, cd: rand(.4, 1.6), wind: 0, leap: 0, vy: 0, stun: 0, land: 0, run: 0, head: o.rotation.y, spd: 0, strafe: rand() < .5 ? -1 : 1, gone: () => { o.remove(m); B.free(); } }); sfx('roar', king ? 1 : .35, king ? 1.3 : 2.2, p); dirt(p, 4, size * 2);
      // 머리, 가슴, 엉덩이를 따로 맞힐 수 있게 한다. [앞뒤, 높이, 반지름]은 몸 크기에 대한 비율
      const parts = [[.66, .5, .2], [.3, .5, .27], [.03, .45, .25], [-.24, .52, .23]]; e.hit = (ro, rd) => { let t = Infinity; for (const [f, y, r] of parts) t = Math.min(t, K.sphereHit(ro, rd, tmp.set(0, y * s, f * s).applyQuaternion(o.quaternion).add(p), r * s)); return { t }; };
      e.update = dt => {
        const dx = player.pos.x - p.x, dz = player.pos.z - p.z, d = Math.hypot(dx, dz) || 1, x0 = p.x, z0 = p.z, toP = Math.atan2(dx, dz); e.stun -= dt; e.jolt = Math.max(0, (e.jolt || 0) - dt); let crouch = 0, up = 0, down = 0, turn = 0, aim = null; const was = o.rotation.y;
        if (e.leap) {
          e.vy -= 20 * dt; p.y += e.vy * dt; p.x += e.lx * dt; p.z += e.lz * dt; up = e.vy > 0 ? 1 : 0; down = 1 - up; o.rotation.x = damp(o.rotation.x, clamp(-e.vy * .045, -.4, .3), 12, dt);
          if (!e.hitP && d < size + 1.1 && Math.abs(player.pos.y - p.y) < h) { e.hitP = true; hurt(D.dmg, p); player.vel.x += dx / d * 9; player.vel.z += dz / d * 9; sfx('clang', .7, .7, p); }
          if (p.y <= 0) { p.y = 0; e.leap = 0; e.land = 1; K.collide(p, size * .8, 0); dirt(p, 3, size * 2); sfx('step', king ? 1 : .5, king ? .8 : 1.4, p); if (king) shake(.4, p); e.cd = rand(1.3, 2.4) * (king ? .8 : 1); e.run = rand(.6, 1.1); e.head = o.rotation.y; }
        }
        else {
          o.rotation.x = damp(o.rotation.x, 0, 14, dt);
          if (e.land > 0) { e.land = Math.max(0, e.land - dt * PACE * 2.8); const v = D.speed * .75 * e.land * dt; p.x += Math.sin(e.head) * v; p.z += Math.cos(e.head) * v; K.collide(p, size * .8, 0); }
          else if (e.stun <= 0) {
            if (e.wind > 0) { // 웅크리며 노려본다
              e.wind -= dt * PACE; crouch = 1; aim = toP; turn = 9;
              if (e.wind <= 0) { const t = clamp(d / 15, .4, .85); e.leap = 1; e.hitP = false; e.vy = 10 * t; e.lx = dx / t; e.lz = dz / t; const l = Math.hypot(e.lx, e.lz), c = 17 * PACE; if (l > c) { e.lx *= c / l; e.lz *= c / l; } o.rotation.y = e.head = toP; dirt(p, 2, size * 1.6); }
            } else {
              e.cd -= dt * PACE; e.run -= dt;
              if (d < (king ? 14 : 10) && e.cd < 0 && e.run <= 0 && sees(tmp3.set(p.x, 1.2, p.z))) { e.wind = king ? .75 : .6; sfx('roar', .45, king ? 1.5 : 2.4, p); }
              else { // 진행 방향으로 몸을 돌리며 달린다. 가까우면 천천히 맴돈다
                const f = d > 7 ? 1 : d < 4.5 ? -.5 : .1, st = (d < 16 ? .9 : .15) * e.strafe; if (rand() < dt * .3) e.strafe *= -1;
                const go = e.run > 0 ? e.head + e.strafe * .5 * dt : Math.atan2(dx / d * f - dz / d * st, dz / d * f + dx / d * st); e.head += angle(go - e.head) * Math.min(1, dt * 4.5);
                walk(e, Math.sin(e.head), Math.cos(e.head), D.speed * (e.jolt > 0 && !king ? .5 : 1) * (d < 13 && e.run <= 0 ? .62 : 1), size * .8, dt); const mx = p.x - x0, mz = p.z - z0; if (Math.hypot(mx, mz) > dt) { aim = Math.atan2(mx, mz); turn = 8; }
              }
            }
          }
        }
        if (aim !== null) o.rotation.y += angle(aim - o.rotation.y) * Math.min(1, dt * turn);
        const spin = clamp(angle(o.rotation.y - was) / Math.max(dt, .001), -4, 4); e.spd = damp(e.spd, e.leap ? 0 : Math.min(D.speed * 1.2, Math.hypot(p.x - x0, p.z - z0) / Math.max(dt, .001)), 11, dt); o.rotation.z = e.stun > 0 && !e.leap ? Math.sin(time.value * 50) * .05 : damp(o.rotation.z, clamp(-spin * .055, -.16, .16), 7, dt);
        B.pose(dt, { v: e.spd / s, crouch, up, down, land: e.land, yaw: clamp(angle(toP - o.rotation.y), -.85, .85), jolt: e.jolt > 0 ? 1 : 0 }); e.c.set(p.x, p.y + h * .55, p.z);
      };
      e.die = () => { explode(e.c, king ? 5 : 2, 0xff5a1a, !king && rand() < .4); spark(e.c, king ? 60 : 24, 0xff8a30, 9, .13, .9); puff(e.c, size * 2.4, 1.4, 0x2a1a14, 0, V3(0, 2, 0), 2.2, .6); if (king || rand() < .3) K.drop(e.c); remove(e); }; return e;
    };

    /* 드래곤 군단: 하늘에서 불덩이를 뱉고 스치듯 급강하 */
    T.wyvern = () => {
      const A = art.wyvern, s = 5.4 / A.size.z, o = new THREE.Group(), m = A.s.clone(); m.scale.setScalar(s); m.rotation.y = A.yaw; o.add(m); o.position.set(rand(-40, 40), rand(22, 34), -70); group.add(o); const mouth = glow(0xff6a20, 1, 2.6); mouth.position.set(0, .1, A.size.x * s * .45); o.add(mouth);
      const e = add({ type: 'wyvern', o, hp: WILD.wyvern.hp, r: 1.5, counted: true, v: V3(0, 0, 14), a: rand(6.28), rad: rand(13, 21), h: rand(6, 11), sp: rand(.3, .55) * (rand() < .5 ? -1 : 1), cd: rand(2, 4.5), stun: 0, ph: rand(6), low: 0 });
      e.update = dt => {
        const p = o.position; e.stun -= dt; e.jolt = Math.max(0, (e.jolt || 0) - dt); e.a += e.sp * dt; e.low -= dt; if (e.stun > 0) { p.y = Math.max(2, p.y - dt * 3); e.c.copy(p); return; }
        steer(e, tmp3.set(player.pos.x + Math.sin(e.a) * e.rad, (e.low > 0 ? 3.4 : e.h) + Math.sin(time.value * 1.2 + e.ph), player.pos.z + Math.cos(e.a) * e.rad), 13, 1.6, dt); e.cd -= dt * PACE; mouth.scale.setScalar(e.cd < .7 ? 2.8 - e.cd * 2 : .9);
        if (e.cd < 0 && !G().over) { if (sees(p)) { e.cd = rand(3, 5); const v = V3(player.pos.x, player.pos.y + 1, player.pos.z).addScaledVector(player.vel, .3).sub(p).normalize().multiplyScalar(14); orb(p.clone().addScaledVector(v, .12), v, 0xff6a20, WILD.wyvern.dmg, .5); sfx('launcher', .5, .9, p); if (rand() < .4) e.low = 3; } else e.cd = .5; }
        const k = Math.min(1, dt * 4); o.rotation.y += angle(Math.atan2(player.pos.x - p.x, player.pos.z - p.z) - o.rotation.y) * k; o.rotation.x = clamp(Math.atan2(p.y - player.pos.y - 1, 16), 0, .5); o.rotation.z = e.jolt > 0 ? rand(-.2, .2) : damp(o.rotation.z, clamp(-e.v.x * Math.cos(o.rotation.y) * .04, -.5, .5), 4, dt); e.c.copy(p);
      };
      e.die = () => { explode(e.c, 2.4, 0xff7a28); spark(e.c, 26, 0xff9a40, 9, .12, .9); if (rand() < .4) K.drop(e.c); remove(e); }; return e;
    };

    /* 왕의 범위공격: 엄폐물 뒤의 초록 원으로 숨으면 피할 수 있다 */
    T.showCover = (from, k) => { for (const c of covers) { const d = Math.hypot(c.x - from.x, c.z - from.z) || 1, x = c.x + (c.x - from.x) / d * (c.r + 1.5), z = c.z + (c.z - from.z) / d * (c.r + 1.5); c.m.visible = k > 0 && Math.abs(x) < R && Math.abs(z) < R; c.m.position.set(x, .07, z); c.m.material.opacity = k * (.65 + .35 * Math.sin(time.value * 9)); c.m.rotation.y += .02; } };
    T.exposed = from => K.clear(from, tmp3.set(player.pos.x, player.pos.y + .9, player.pos.z));

    T.few = n => Math.max(1, Math.round(n * (isTouch ? .7 : 1) * (G().mode === 'easy' ? .75 : 1)));
    T.soon = (s, fn) => { S.pending++; after(s, () => { S.pending--; fn(); }); };
    T.alive = () => foes.filter(e => e.counted).length + S.pending;
    const next = T.next = () => { S.wave++; S.busy = S.broke = S.first = false; const w = T.WAVES[S.wave], c = Object.keys(T.CHECK).find(k => T.CHECK[k] === S.wave); if (c) K.checkpoint(c); if (w.title) notice(w.title, 2.4); w.run(); };
    T.reset = () => { for (const e of [...foes]) if (e !== T.chief.foe) remove(e); foes.length = 0; for (const b of orbs) group.remove(b.o); orbs.length = 0; if (T.clean) T.clean(); S.pending = 0; S.on = S.busy = S.broke = false; T.showCover(player.pos, 0); T.chief.reset(); };
    T.start = from => { T.reset(); S.wave = (T.CHECK[from] ?? 0) - 1; S.on = S.busy = S.first = true; after(1.4, next); };
    T.update = dt => {
      for (const e of [...foes]) if (!e.dead) e.update(dt); if (T.flow) T.flow(dt);
      for (let i = orbs.length; i--;) { const b = orbs[i], p = b.o.position; b.life -= dt * PACE; tmp.set(player.pos.x - p.x, player.pos.y + 1 - p.y, player.pos.z - p.z); const d = tmp.length(); b.v.lerp(tmp.setLength(b.v.length()), 1 - Math.exp(-b.home * dt)); p.addScaledVector(b.v, dt * PACE); if (rand() < dt * 30) spark(p, 1, b.color, 1.4, .12, .45); if (d < 1) hurt(b.dmg, p.clone().sub(b.v)); if (d < 1 || b.life < 0 || p.y < .1 || boxes.some(q => q.containsPoint(p))) { puff(p, 1.8, .25, b.color, 1, null, 1.6, .9); spark(p, 14, b.color, 7, .1, .45); group.remove(b.o); b.o.material.dispose(); orbs.splice(i, 1); } }
      if (!S.on || S.busy || G().over) return; if (T.WAVES[S.wave].chief) { if (T.chief.dying > T.chief.end) { S.on = false; T.done(); } return; } if (T.alive() === 0) { S.busy = true; after(2.6, next); }
    };
    T.ambience = dt => { time.value += dt; for (const f of T.tick) f(dt, time.value); };
    let hot = false; const saved = new Map();
    T.thermal = on => { on = !!on; if (on === hot) return; hot = on; for (const m of thermals) { if (on) { saved.set(m, [m.emissiveIntensity, m.emissiveMap]); m.emissiveIntensity = 6; m.emissiveMap = null; } else { const s = saved.get(m) || [.3, m.map]; m.emissiveIntensity = s[0]; m.emissiveMap = s[1]; } m.needsUpdate = true; } };
    // 왕 공통: 체력, 폭주, 쓰러짐
    T.boss = (C, D, on) => {
      Object.assign(C, { alive: false, active: false, dying: 0, hp: 1, maxHp: 1, lag: 1, core: V3(), stun: 0, hot: 0, rage: false });
      C.init = () => { C.maxHp = C.hp = (G().mode === 'easy' ? D.hpEasy : D.hp) * (isTouch ? 1 : D.pc || 1); C.active = true; C.rage = false; C.lag = 1; foes.push(C.foe); };
      C.take = (n, crit) => { if (!C.alive || C.dying || K.isFin(C)) return; C.hp -= n; if (crit) C.hot = 1; if (!C.rage && C.hp < C.maxHp * .5) { C.rage = true; notice(on.rage, 2.2); radio('rage'); sfx('roar', 1.6, 1); shake(.7); FX.flash = .15; } if (C.hp <= 0) { T.showCover(player.pos, 0); C.stun = 0; K.startFinale(C); } };
      C.die = () => { K.safe(99); C.hp = 0; C.dying = .001; C.foe.safe = true; G().kills++; FX.slow = .3; after(.5, () => FX.slow = 1); sfx('roar', 1.8, .5); T.showCover(player.pos, 0); for (const e of [...foes]) if (e.counted) damage(e, 9999, false); on.die(); };
      C.foe = { type: 'chief', r: on.r, c: V3(), hp: Infinity, safe: true, die() {}, onHit: (n, crit) => C.take(n * (C.stun > 0 ? 1.5 : 1), crit), hit: on.hit, update: dt => { C.hot = Math.max(0, C.hot - dt * 5); C.stun -= dt; if (C.dying) C.dying += dt; C.move(dt); C.foe.c.copy(C.core); } };
      return C;
    };
    return T;
  }

  /* ───────── 적 모델 ───────── */
  const LEGS = 'float sd=sign(p.z),lg=smoothstep(LW,LW+.14,abs(p.z))*smoothstep(LY,LY-.14,p.y),f=t*17.+ph+p.x*9.+sd*1.57;transformed.y+=lg*max(0.,sin(f))*.09;transformed.x+=lg*cos(f)*.07;';
  const WINGS = (w, a, sp) => `float k=max(0.,abs(p.z)-${w});float f=sin(t*${sp}+ph);transformed.y+=k*f*${a};transformed.z-=sign(p.z)*k*abs(f)*${a}*.3;`;
  const art = {};
  art.ant = rig('ant', LEGS.replaceAll('LW', '.12').replaceAll('LY', '.02')); art.bee = rig('bee', WINGS('.12', '.8', '70.'), .4);
  // 장수말벌은 위쪽 날개만, 꿀벌집은 숨 쉬듯 움직인다
  art.hornet = rig('hornet', 'float k=max(0.,abs(p.z)-.08)*smoothstep(0.,.1,p.y),f=sin(t*62.+ph);transformed.y+=k*f*.7;transformed.z-=sign(p.z)*k*abs(f)*.2;', .42, [1, .3, .08]);
  art.hive = rig('hive', 'float f=sin(t*3.+p.y*7.);transformed.xz*=1.+f*.014;', .45, [1, .62, .16]);
  /* 로봇 호랭이의 뼈대: 관절 위치는 모델 좌표 [앞뒤 z, 높이 y]. 앞다리는 어깨-팔꿈치-손목, 뒷다리는 엉덩이-무릎-발목-발끝.
     발이 디딜 자리를 먼저 정하고 관절 각도를 거꾸로 계산해서, 디딘 발이 미끄러지지 않는다 */
  const CAT = { f: [[.46, .17], [.42, -.06], [.47, -.28], [.47, -.28]], h: [[-.17, .19], [-.167, -.02], [-.3, -.17], [-.2, -.325]], back: [.06, .12], mid: [.1, .1] };
  const vec = a => `vec2(${a[0].toFixed(3)},${a[1].toFixed(3)})`, catUniforms = () => { const S = []; for (const J of [CAT.f, CAT.f, CAT.h, CAT.h]) for (const [z, y] of J) S.push(V3(z, y, 0)); return { S: { value: S }, B: { value: new THREE.Vector4() }, N: { value: new THREE.Vector4() } }; };
  art.tiger = rig('tiger', `vec2 q=p.zy;float ax=abs(p.x);bool fr=q.x>.12;
    float re=1.-smoothstep(-.06,.2,q.x);vec2 w=mix(q,${vec(CAT.back)}+rr(q-${vec(CAT.back)},B.w),re);float x=p.x,k=max(0.,-.34-q.x);w.y+=k*N.z;x+=sin(t*2.4+ph-k*5.)*k*N.w;
    float hd=smoothstep(.57,.69,q.x);if(hd>0.){vec2 h=rr(w-vec2(.56,.12),N.x);float c=cos(N.y),s=sin(N.y);w=mix(w,vec2(h.x*c-x*s+.56,h.y+.12),hd);x=mix(x,x*c+h.x*s,hd);}
    w=${vec(CAT.mid)}+rr(w-${vec(CAT.mid)},B.z)+B.xy;
    int i=(fr?0:8)+(p.x>0.?0:4);vec2 a=fr?${vec(CAT.f[0])}:${vec(CAT.h[0])},b=fr?${vec(CAT.f[1])}:${vec(CAT.h[1])},c=fr?${vec(CAT.f[2])}:${vec(CAT.h[2])},d=fr?${vec(CAT.f[3])}:${vec(CAT.h[3])};
    vec2 g=S[i].xy+rr(q-a,S[i].z);g=mix(S[i+1].xy+rr(q-b,S[i+1].z),g,smoothstep(b.y-.025,b.y+.025,q.y));g=mix(S[i+2].xy+rr(q-c,S[i+2].z),g,smoothstep(c.y-.02,c.y+.02,q.y));if(!fr)g=mix(S[i+3].xy+rr(q-d,S[i+3].z),g,smoothstep(d.y-.012,d.y+.012,q.y));
    float u=smoothstep(-.06,.05,q.y),m=fr?smoothstep(.09+.04*u,.112+.05*u,ax)*smoothstep(.27,.35,q.x)*(1.-smoothstep(.16,.27,q.y)):smoothstep(.05+.015*u,.08+.03*u,ax)*(1.-smoothstep(-.06,-.015,q.x))*(1.-smoothstep(.17,.27,q.y));
    w=mix(w,g,m);transformed=vec3(x,w.y,w.x);`, .34, [1, .36, .1], 'uniform vec3 S[16];uniform vec4 B,N;vec2 rr(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(v.x*c-v.y*s,v.x*s+v.y*c);}\n', catUniforms);
  /* 용암 거인: 모델은 +x를 보고 있고 폭이 z다. A = [오른팔, 왼팔] 어깨 각도, F = 팔꿈치 각도, C = 몸통 [숙이기, 기울이기, 고개, 턱]. 색이 붉은 틈만 heat만큼 달아오른다 */
  const magmaUniforms = () => ({ A: { value: new THREE.Vector4() }, C: { value: new THREE.Vector4() }, heat: { value: 1 } });
  art.magma = rig('magma', `float az=abs(p.z);vec2 q=p.xy;float hd=smoothstep(.29,.34,p.y)*(1.-smoothstep(.09,.125,az));
    q.y-=hd*C.w*.035*smoothstep(.372,.352,p.y)*smoothstep(.07,.12,p.x);q=mix(q,vec2(.05,.33)+rr(q-vec2(.05,.33),-C.z),hd);
    float ed=mix(.2,.3,smoothstep(.07,-.05,p.y)),w=smoothstep(ed-.022,ed+.022,az);vec2 a=p.z>0.?A.xz:A.yw;
    if(w>0.){vec2 e=vec2(-.03,.13),h=vec2(-.03,.3),u=mix(p.xy,e+rr(p.xy-e,a.y),smoothstep(.185,.085,p.y));u=h+rr(u-h,a.x);q=mix(q,u,w);}
    float up=smoothstep(-.12,.1,p.y);up=max(up,w);q=mix(q,vec2(0.,-.03)+rr(q-vec2(0.,-.03),-C.x),up);float y=q.y,z=p.z,c=cos(C.y),s=sin(C.y);q.y=mix(q.y,(y+.03)*c-z*s-.03,up);z=mix(z,(y+.03)*s+z*c,up);
    transformed=vec3(q,z);vec3 nn=normal;nn.xy=rr(nn.xy,(a.x+a.y*smoothstep(.185,.085,p.y))*w-C.z*hd-C.x*up);vNormal=normalize(normalMatrix*nn);`, .1, [.3, .07, .01], 'uniform vec4 A,C;vec2 rr(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(v.x*c-v.y*s,v.x*s+v.y*c);}\n', magmaUniforms, 'float lv=smoothstep(.06,.34,diffuseColor.r-diffuseColor.b*1.6);totalEmissiveRadiance+=diffuseColor.rgb*vec3(4.6,2.2,.8)*lv*heat;');
  art.magma.s.traverse(m => { if (m.isMesh) Object.assign(m.material, { metalness: .35, roughness: 1, envMapIntensity: .22, metalnessMap: null }).color.setScalar(.72); });
  const cats = [];
  function tigerBody() {
    if (cats.length) return cats.pop();
    const U = catUniforms(), S = U.S.value, B = U.B.value, N = U.N.value, m = art.tiger.own(U), st = {}, TAU = Math.PI * 2, rot = (z, y, a) => [z * Math.cos(a) - y * Math.sin(a), z * Math.sin(a) + y * Math.cos(a)], ease = x => x * x * (3 - 2 * x);
    const me = { m, free: () => cats.push(me), reset: () => Object.assign(st, { ph: rand(), g: 0, go: 0, crouch: 0, up: 0, down: 0, land: 0, yaw: 0 }),
      // v는 1초에 몸길이 단위로 움직인 거리, crouch·up·down·land는 웅크림·도약·낙하·착지
      pose(dt, o) {
        const v = o.v; for (const k of ['crouch', 'up', 'down']) st[k] = damp(st[k], o[k], k === 'crouch' ? 9 : 15, dt); st.land = damp(st.land, o.land > 0 ? Math.sin(Math.min(1, o.land) * Math.PI * .5) : 0, 16, dt); st.yaw = damp(st.yaw, o.yaw, 6, dt);
        st.g = damp(st.g, clamp((v - .95) / 1.5, 0, 1), 5, dt); st.go = damp(st.go, clamp(v / .45, 0, 1), 9, dt); const { g, crouch, up, down, land } = st, go = st.go, air = Math.min(1, up + down);
        const beta = lerp(.6, .36, g), A = lerp(.15, .225, g), T0 = time.value; st.ph = (st.ph + v * dt * beta / (2 * A)) % 1; const w = TAU * st.ph, run = g * go * (1 - air);
        B.set(-.05 * crouch + .03 * land, -.014 - lerp(.028, .05, g) * go * (1 - air) + run * .02 * Math.sin(w - .6) + (1 - g) * go * .008 * Math.sin(w * 2) - .135 * crouch - .13 * land, run * .055 * Math.sin(w + .5) - .06 * crouch - .07 * land - o.jolt * .03, run * .17 * Math.cos(w) + .1 * crouch - .1 * up + .2 * down + .06 * land);
        N.set(-B.z * .8 + .05 * Math.sin(T0 * 1.3) * (1 - go) + .1 * crouch - .12 * down, st.yaw * (1 - air * .7), .25 + .35 * crouch + .3 * up - .1 * g * go + .06 * Math.sin(T0 * 1.7), lerp(.22, .1, g * go) + .25 * crouch);
        for (let i = 0; i < 4; i++) {
          const fr = i < 2, J = fr ? CAT.f : CAT.h, f = (st.ph + (i === 0 ? .5 : i === 1 ? lerp(1, .62, g) : i === 2 ? 0 : lerp(.5, .12, g))) % 1; let z, y, a;   // a는 앞발의 손목 또는 뒷발 발목의 각도
          if (f < beta) { const u = f / beta; z = A * (1 - 2 * u); y = 0; a = fr ? -.35 * u ** 5 : -.55 * u * u; } else { const u = (f - beta) / (1 - beta), l = Math.sin(u * Math.PI); z = A * (2 * ease(u) - 1); y = l * lerp(.085, .135, g); a = fr ? lerp(-.35, .12, u) - 1.15 * l : lerp(-.55, .08, u) - .55 * l; }
          const k = go * (1 - crouch) * (1 - land); z *= k; y *= k; a *= k; if (!fr) z += .07 * crouch;
          const P = fr ? [[.2, .2, -.5], [.17, .07, .45]] : [[-.2, .03, -.95], [.13, .15, -.25]]; [z, y, a] = [z, y, a].map((n, q) => lerp(lerp(n, P[0][q], up), P[1][q], down));
          // 엉덩이·어깨는 몸통과 함께 움직인다
          let [hz, hy] = J[0]; if (!fr) { const r = rot(hz - CAT.back[0], hy - CAT.back[1], B.w); hz = CAT.back[0] + r[0]; hy = CAT.back[1] + r[1]; } const r = rot(hz - CAT.mid[0], hy - CAT.mid[1], B.z); hz = CAT.mid[0] + r[0] + B.x; hy = CAT.mid[1] + r[1] + B.y;
          let tz = J[2][0] + z, ty = J[2][1] + y; const foot = rot(J[2][0] - J[3][0], J[2][1] - J[3][1], a); if (!fr) { tz = J[3][0] + z + foot[0]; ty = J[3][1] + y + foot[1]; }
          const l1 = Math.hypot(J[1][0] - J[0][0], J[1][1] - J[0][1]), l2 = Math.hypot(J[2][0] - J[1][0], J[2][1] - J[1][1]), ang = Math.atan2(ty - hy, tz - hz), D = clamp(Math.hypot(tz - hz, ty - hy), Math.abs(l1 - l2) + .03, (l1 + l2) * .998), c = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)) * (fr ? -1 : 1);
          const kz = hz + Math.cos(ang + c) * l1, ky = hy + Math.sin(ang + c) * l1; tz = hz + Math.cos(ang) * D; ty = hy + Math.sin(ang) * D;
          const n = i * 4; S[n].set(hz, hy, angle(ang + c - Math.atan2(J[1][1] - J[0][1], J[1][0] - J[0][0]))); S[n + 1].set(kz, ky, angle(Math.atan2(ty - ky, tz - kz) - Math.atan2(J[2][1] - J[1][1], J[2][0] - J[1][0]))); S[n + 2].set(tz, ty, a); S[n + 3].set(tz - foot[0], ty - foot[1], fr ? a : a * .75 * clamp(y / .05, 0, 1));
        }
      } };
    me.reset(); return me;
  }
  art.wyvern = rig('wyvern', WINGS('.07', '.75', '7.'), .45); art.dragon = rig('dragon', WINGS('.1', '.42*fl', '3.2') + 'transformed.z+=smoothstep(-.18,-.42,p.x)*sin(t*1.5+p.x*6.)*.04;', .34, [.75, .2, .05]);
  art.head = rig('head', null, .35); art.seg = rig('seg', 'float l=smoothstep(.2,.45,abs(p.z)),f=t*9.+ph*2.;transformed.y+=l*sin(f)*.06;transformed.x+=l*cos(f)*.08;', .3);
  for (const k in art) art[k].yaw = K.yaw[k] ?? -Math.PI / 2;

  const lump = (r, seed, sq = 1) => { let g = new THREE.IcosahedronGeometry(r, 5); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / r, y = P.getY(i) / r, z = P.getZ(i) / r, n = Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 + seed * 2) * .16 + Math.sin(z * 5.3 + seed * 3 + x * 4) * .09 + Math.sin(y * 11 + x * 9 + seed) * .035; const k = r * (1 + n); P.setXYZ(i, x * k, y * k * sq, z * k); } g.computeVertexNormals(); const u = new THREE.BufferAttribute(new Float32Array(P.count * 2), 2); g.setAttribute('uv', u); for (let i = 0; i < u.count; i++) u.setXY(i, (P.getX(i) + P.getZ(i) * .6) * .28, (P.getY(i) + P.getZ(i) * .4) * .28); return g; };
  const flat = (g, c) => { const n = g.index ? g.toNonIndexed() : g; return n; };
  const ground = (T, tex, color, hill, rough = .95) => { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8; tex.repeat.set(26, 26); const g = new THREE.PlaneGeometry(220, 220, 110, 110).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, hill(P.getX(i), P.getZ(i))); g.computeVertexNormals(); return T.put(g, std(color, rough, 0, { map: tex, bumpMap: tex, bumpScale: 3 }), 0, 0, 0, false); };
  {
    const skin = canvasTex(512, 512, g => { g.fillStyle = '#4a3222'; g.fillRect(0, 0, 512, 512); const tone = ['#5e3f27', '#2c1d16', '#74522f', '#3b2519', '#8a6338', '#241812']; for (let i = 0; i < 46; i++) { const y0 = 530 - i * 12, a = 7 + i % 5 * 2, n = 3 + i * 5 % 4; g.fillStyle = tone[i * 7 % 6]; g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= 512; x += 6) g.lineTo(x, y0 - Math.abs(Math.sin(x / 512 * Math.PI * n + i * 1.7)) * a * 2.2); g.lineTo(512, 0); g.lineTo(0, 0); g.closePath(); g.fill(); g.strokeStyle = 'rgba(12,7,5,.65)'; g.lineWidth = 2.5; g.stroke(); } });
    skin.wrapS = THREE.RepeatWrapping; const wide = v => .43 * Math.sqrt(Math.max(0, 1 - ((v - .42) / (v > .42 ? .585 : .5)) ** 2)), prof = Array.from({ length: 49 }, (_, i) => new THREE.Vector2(Math.max(.001, wide(i / 48) * (1 + .055 * Math.abs(Math.sin(i / 48 * 26)))), i / 48)), shell = new THREE.LatheGeometry(prof, 44), P = shell.attributes.position;
    for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getX(i), P.getZ(i)), y = P.getY(i), k = 1 + .05 * Math.sin(a * 3 + y * 9) + .035 * Math.sin(a * 5 - y * 14); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } shell.computeVertexNormals();
    const s = new THREE.Group(), add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.frustumCulled = false; s.add(m); return m; }, paper = std(0xffffff, .85, 0, { map: skin, emissive: 0xffffff, emissiveMap: skin, emissiveIntensity: .32, side: THREE.DoubleSide }), steel = std(0x4a4442, .4, .55, { emissive: 0x3a1408, emissiveIntensity: .7 }), holes = [], metal = []; add(shell, paper); thermals.push(paper);
    const on = (geo, a, y, tilt, d) => geo.rotateX(tilt).translate(0, 0, d).rotateY(a).translate(0, y, 0);
    for (const [a, y, r, d] of [[0, .5, .13, .4], [1.05, .7, .085, .36], [-1, .33, .085, .4], [2.5, .55, .1, .4], [-2.3, .68, .08, .37]]) { holes.push(on(new THREE.SphereGeometry(r, 18, 12).scale(1, 1, .5), a, y, 0, d)); metal.push(on(new THREE.TorusGeometry(r * 1.08, r * .24, 8, 22), a, y, 0, d + r * .3)); }
    for (let i = 0; i < 26; i++) { const a = i * 2.4 + .5, y = .16 + (i * .618 % 1) * .74, l = .13 + i % 3 * .04; metal.push(on(new THREE.ConeGeometry(.02, l, 6).translate(0, l / 2, 0), a, y, Math.PI / 2 - .35, wide(y) - .02)); }
    for (let i = 0; i < 9; i++) metal.push(on(new THREE.ConeGeometry(.06, .34, 6).translate(0, .1, 0), i * .7, .02, 1.95, .3));
    add(mergeGeometries(holes), new THREE.MeshBasicMaterial({ color: new THREE.Color(.9, .07, .015) })); add(mergeGeometries(metal.map(flat).map(g => { g.deleteAttribute('uv'); return g; })), steel);
    art.nest = { s, size: V3(.84, 1, .84), min: V3(-.42, 0, -.42), max: V3(.42, 1, .42), mid: V3(0, .5, 0), yaw: 0 };
  }
  // 떠다니는 빛 알갱이(반딧불, 불티)
  const motes = (T, n, color, size, vy, box, soft) => { const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([rand(-box, box), rand(0, 16), rand(-box, box)], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: time, map: { value: glowTex }, c: { value: new THREE.Color(color) } }, vertexShader: `uniform float t;varying float a;void main(){vec3 p=position;float h=fract(sin(p.x*12.9+p.z*7.7)*437.5);p.y=mod(p.y+t*${vy.toFixed(2)}*(.5+h),16.);p.x+=sin(t*(.3+h)+h*40.)*1.6;p.z+=cos(t*(.25+h)+h*60.)*1.6;a=(.35+.65*sin(t*(1.+h*2.)+h*50.))*smoothstep(0.,1.5,p.y)*smoothstep(16.,11.,p.y);vec4 q=viewMatrix*vec4(p,1.);gl_PointSize=min(${size.toFixed(2)}*520./-q.z,26.);gl_Position=projectionMatrix*q;}`, fragmentShader: 'uniform sampler2D map;uniform vec3 c;varying float a;void main(){gl_FragColor=vec4(c*max(a,0.)*texture2D(map,gl_PointCoord).a,1.);}' })); m.frustumCulled = false; T.group.add(m); };
  // 바닥에 깔리는 안개
  const mist = (T, n, color, op, r) => { for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.puffTex, color, transparent: true, depthWrite: false, opacity: op, rotation: rand(6) })), a = rand(6.28), d = rand(r * .5, r * 1.4), w = rand(12, 22); s.position.set(Math.sin(a) * d, rand(.6, 2.6), Math.cos(a) * d); s.scale.set(w, w * .45, 1); T.group.add(s); const x = s.position.x, q = rand(6); T.tick.push((dt, t) => s.position.x = x + Math.sin(t * .12 + q) * 5); } };

  /* ═════════ 2판 곶자왈 ═════════ */
  const shared = {}, J = makeStage(31); J.dust = 0x4a4636;
  J.trees = [[-10, -9], [10.5, -7], [-19, 4], [19, 5], [-11, 15], [11.5, 17], [-22, -17], [22, -17], [-24, 21], [24, 22]];
  {
    ground(J, K.tex.moss, 0xb9c4ae, (x, z) => { const d = Math.max(Math.abs(x), Math.abs(z)); return d < 33 ? 0 : Math.min(1, (d - 33) / 14) * (2.2 + Math.sin(x * .21) * 1.6 + Math.cos(z * .27 + x * .1) * 1.6); });
    // 나무: 아래 줄기는 실제로 몸을 가려 주는 엄폐물
    const src = models.tree.scene, tb = new THREE.Box3().setFromObject(src), th = tb.max.y - tb.min.y; let tg, tm; src.traverse(m => { if (m.isMesh) { m.updateWorldMatrix(true, false); tg = m.geometry.clone().applyMatrix4(m.matrixWorld); tm = m.material; } }); tm.side = THREE.DoubleSide; tm.emissive = new THREE.Color(0xffffff); tm.emissiveMap = tm.map; tm.emissiveIntensity = .3; lite(tm); tg.translate(-(tb.min.x + tb.max.x) / 2, -tb.min.y, -(tb.min.z + tb.max.z) / 2); shared.tree = { g: tg, m: tm, h: th };
    const far = Array.from({ length: isTouch ? 10 : 26 }, (_, i) => { const n = isTouch ? 10 : 26, a = i / n * 6.283 + rand(-.08, .08), d = rand(38, 50); return [Math.sin(a) * d, -.6, Math.cos(a) * d, 0, rand(6), 0, rand(17, 24) / th]; });
    J.many(tg, tm, far, false); J.many(tg, tm, J.trees.map(([x, z], i) => [x, -K.tree.sink, z, 0, i * 1.7, 0, K.tree.height / th]));
    for (const [x, z] of J.trees) J.cover(x, z, 3.1, 9);
    // 이끼 낀 현무암
    const stone = std(0x8b9382, 1, 0, { map: K.tex.moss }), rocks = []; for (let i = 0; i < 46; i++) { const a = rand(6.28), d = rand(33, 46); rocks.push([Math.sin(a) * d, rand(0, .8), Math.cos(a) * d, rand(6), rand(6), 0, rand(.8, 2.6)]); } for (const [x, z, s] of [[-3, -8, .7], [15, -12, .9], [-14, -4, .8], [6, 10, .7], [-5, 20, .9], [25, -4, 1], [-27, 7, 1.1], [13, 24, .8]]) { rocks.push([x, .1, z, 0, rand(6), 0, s]); J.solid(x, 0, z, s * 1.6, s * .8, s * 1.6); } J.many(lump(1, 2, .8), stone, rocks);
    // 고사리와 덩굴
    const leaf = canvasTex(128, 256, g => { g.strokeStyle = '#7fb055'; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 256); g.lineTo(64, 6); g.stroke(); for (let y = 238; y > 8; y -= 9) { const k = Math.sin(Math.min(1, (256 - y) / 256 * 1.05 + .06) * Math.PI) ** .6, L = 60 * k; for (const s of [-1, 1]) { g.fillStyle = `hsl(${92 + rand(16)},${38 + rand(14)}%,${30 + rand(20)}%)`; g.beginPath(); g.moveTo(64, y + 4); g.quadraticCurveTo(64 + s * L * .55, y - 7, 64 + s * L, y - 13 * k); g.quadraticCurveTo(64 + s * L * .5, y + 5, 64, y + 4); g.fill(); } } });
    const frond = new THREE.PlaneGeometry(.52, 1.3, 1, 5).translate(0, .65, 0), F = frond.attributes.position; for (let i = 0; i < F.count; i++) { const v = F.getY(i) / 1.3; F.setY(i, Math.sin(v * 2.1) * .62); F.setZ(i, v * 1.05); } frond.computeVertexNormals(); const fern = mergeGeometries(Array.from({ length: 9 }, (_, i) => frond.clone().rotateY(i / 9 * 6.283 + i * .3))), fernMat = std(0xffffff, .85, 0, { map: leaf, alphaTest: .45, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: leaf, emissiveIntensity: .1 }); Object.assign(shared, { fern, fernMat });
    const ferns = []; for (let i = 0; i < (isTouch ? 110 : 420); i++) { const x = rand(-44, 44), z = rand(-44, 44); if (Math.hypot(x, z - 15) < 3) continue; ferns.push([x, Math.max(Math.abs(x), Math.abs(z)) > 34 ? 1 : 0, z, 0, rand(6), 0, rand(.6, 1.35)]); } J.many(fern, fernMat, ferns, false);
    const vines = []; for (const [x, z] of J.trees) for (let i = 0; i < 6; i++) { const a = rand(6.28), d = rand(2.2, 5); vines.push([x + Math.sin(a) * d, rand(9, 11), z + Math.cos(a) * d, rand(-.1, .1), 0, rand(-.1, .1), [1, rand(.5, 1.3), 1]]); } J.many(new THREE.CylinderGeometry(.035, .05, 5, 5), std(0x4c5a2c, 1), vines, false);
    // 점령당한 흔적: 붉게 빛나는 개미굴
    for (const [x, z] of [[-29, -27], [29, -28], [-37, 6], [38, 12], [3, -38]]) { J.put(lump(3.4, x, .6), std(0x3a2f28, 1), x, .2, z); const g = glow(0xff3a18, 6, 1.6); g.position.set(x * .93, 2.2, z * .93); J.group.add(g); J.tick.push((dt, t) => g.material.opacity = .6 + .3 * Math.sin(t * 2 + x)); }
    const eyes = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + rand(.3), y = rand(1.6, 5), e = [-.35, .35].map(k => { const g = glow(0xff2a10, .55, 2.4); g.position.set(Math.sin(a + k * .02) * 36, y, Math.cos(a + k * .02) * 36); J.group.add(g); return g; }); eyes.push(e); const q = rand(9); J.tick.push((dt, t) => { const v = Math.sin(t * .7 + q) > .1 && Math.sin(t * 3.1 + q) > -.95; e[0].visible = e[1].visible = v; }); }
    motes(J, isTouch ? 90 : 220, 0x9cff70, .09, .25, 34); mist(J, isTouch ? 8 : 16, 0x7fa8a0, .16, 26);
  }

  /* 지네장로 */
  const cent = J.chief = { name: '지네장로', tip: '주황색으로 빛나는 머리를 노리세요', end: 5 };
  {
    const N = isTouch ? 14 : 18, GAP = 3.5, H = art.head, hs = 8 / Math.max(H.size.x, H.size.z), ss = 6.1 / art.seg.size.x, head = new THREE.Group(), hm = H.s.clone(); hm.scale.setScalar(hs); hm.rotation.y = H.yaw; hm.position.copy(H.mid).multiplyScalar(-hs).applyAxisAngle(UP, H.yaw); head.add(hm); const eye = glow(0xff7a1a, 4, 1.7); eye.position.set(0, .7, 2.5); head.add(eye); J.group.add(head);
    const segs = Array.from({ length: N }, (_, i) => { const g = new THREE.Group(), m = art.seg.s.clone(), k = ss * (i > N - 6 ? 1 - (i - N + 6) * .11 : 1); m.scale.setScalar(k); m.rotation.y = art.seg.yaw; g.add(m); J.group.add(g); return g; });
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringTex, color: new THREE.Color(3, .35, .1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); mark.position.y = .08; J.group.add(mark);
    const p = head.position, trail = [], from = V3(), RING = 27.5, STEP = .35, dir = V3(); let st = 'off', t = 0, ang = 0, n = 0, seq = 0, spat = 0, wait = 0;
    const set = (s, fn) => { st = s; t = 0; if (fn) fn(); };
    const push = () => { while (!trail.length || trail[0].distanceTo(p) > STEP) { const q = trail.length ? trail[0].clone().lerp(p, Math.min(1, STEP / trail[0].distanceTo(p))) : p.clone(); trail.unshift(q); if (trail.length > (N + 2) * GAP / STEP + 4) trail.pop(); if (trail.length === 1) break; } };
    J.boss(cent, WILD.centipede, {
      r: 3, rage: '지네장로가 독이 올라 날뜁니다',
      hit(ro, rd) { const a = K.sphereHit(ro, rd, cent.core, 3); let b = Infinity; for (const g of segs) if (g.position.y > -1.5) b = Math.min(b, K.sphereHit(ro, rd, g.position, 2.3)); return a < Infinity && a < b + 2.5 ? { t: a, crit: true } : { t: b }; },
      die() { segs.forEach((g, i) => after(.3 + i * .13, () => { if (g.position.y > -2) explode(g.position.clone(), rand(2.4, 3.6), 0xff7a28, i % 3); g.visible = false; })); after(.35 + N * .13, () => { FX.flash = .7; explode(p.clone(), 9); sfx('boom', 1.5, .6); head.visible = false; shake(1); }); },
    });
    cent.reset = () => { Object.assign(cent, { alive: false, active: false, dying: 0, rage: false, stun: 0 }); cent.foe.safe = true; st = 'off'; head.visible = mark.visible = false; segs.forEach(g => { g.visible = false; }); };
    cent.rise = () => { cent.init(); radio('centi'); trail.length = 0; p.set(0, -14, -RING); n = seq = 0; ang = Math.PI; head.visible = true; segs.forEach(g => { g.visible = true; }); for (let i = 0; i < 14; i++) after(i * .2, () => { shake(.16); J.dirt(V3(rand(-5, 5), 0, -RING), 2, 5); }); after(2.2, () => { set('intro'); sfx('roar', 1.6, 1.15); }); after(4.2, () => { cent.alive = true; cent.foe.safe = false; K.bossBar(cent); notice('지네장로 출현', 2.6); shake(.8); }); after(7, () => radio('centi2')); };
    const spit = c => { for (let i = 0; i < c; i++) after(i * .12, () => cent.alive && !cent.dying && launch(p.clone().add(V3(0, 1.5, 0)), i, 0x4f8a1c)); sfx('screech', .7, .6, p); };
    cent.fin = { hurt: .3, rush: [at => J.ant(false, at()), () => J.bee(), () => J.mini()], title: '마지막 한 발!', text: '저격총으로 지네장로의 머리 코어를 맞히세요', wait: 2.6, spots: [{ r: 2.8, at: () => cent.core }], wide: 19, blast: .35 + N * .13, begin() { ang = Math.atan2(p.x, p.z); if (Math.hypot(Math.sin(ang) * RING - player.pos.x, Math.cos(ang) * RING - player.pos.z) < 24) ang = Math.atan2(-player.pos.x, -player.pos.z); set('fin'); } };
    cent.move = dt => {
      const D = WILD.centipede, q = dt * PACE * (cent.rage ? 1.2 : 1), py = p.y; t += cent.stun > 0 ? 0 : q; mark.visible = false; let look = null;
      if (cent.dying) { p.y = damp(p.y, 1, 2, dt); head.rotation.z += dt * .5; }
      else if (st === 'off') { p.y = -14; }
      else if (st === 'fin') { p.y = damp(p.y, t < 1.1 ? -9 : 7.4 + Math.sin(t * 1.6) * .25, t < 1.1 ? 5 : 3, dt); if (t > .4) { p.x = damp(p.x, Math.sin(ang) * RING, 5, dt); p.z = damp(p.z, Math.cos(ang) * RING, 5, dt); } look = player.pos; if (t < 2 && rand() < dt * 30) J.dirt(p, 2, 3); if (rand() < dt * 6) spark(p, 8, 0xffb050, 7, .12, .6); }
      else if (st === 'intro') { p.set(Math.sin(t * 2) * 1.5, lerp(-14, 7, 1 - (1 - Math.min(1, t / 1.4)) ** 3), -RING); look = player.pos; if (t > 3) set('crawl', () => { spat = 0; }); }
      else if (st === 'crawl') { const dA = q * 13 / RING; ang += dA; const k = Math.min(1, t * 1.2); p.x = damp(p.x, Math.sin(ang) * RING, 5, dt); p.z = damp(p.z, Math.cos(ang) * RING, 5, dt); p.y = damp(p.y, 1.9 + Math.sin(t * 3) * .7, 3, dt); if (t > 1.3 + spat * 1.7 && spat < 2) { spat++; radio('spit'); spit(cent.rage ? 6 : 4); } if (t > 4.6 && k >= 1) { const c = seq++ % 3; if (c === 1) { set('rear'); radio('nova2'); } else { n = cent.rage ? 4 : 3; if (J.foes.filter(e => e.counted).length < 3) for (let i = 0; i < J.few(2); i++) after(i * .4, () => cent.alive && !cent.dying && ((i + seq) % 2 ? J.ant(false) : J.mini())); set('dive'); } } }
      else if (st === 'dive') { ang += q * .35; p.set(Math.sin(ang) * RING, lerp(2, -7, Math.min(1, t / .8)), Math.cos(ang) * RING); if (rand() < dt * 20) J.dirt(p, 1, 3); if (t > 1.1) { set('under'); radio('burrow'); } }
      else if (st === 'under') { if (t < .75) { from.set(clamp(player.pos.x + player.vel.x * .45, -J.R + 3, J.R - 3), 0, clamp(player.pos.z + player.vel.z * .45, -J.R + 3, J.R - 3)); } p.x = damp(p.x, from.x, 6, dt); p.z = damp(p.z, from.z, 6, dt); p.y = -8; mark.visible = true; mark.position.set(from.x, .08, from.z); mark.material.opacity = .5 + .5 * Math.sin(t * 24); mark.rotation.y += dt * 2; shake(dt * .7); if (rand() < dt * 26) J.dirt(tmp.copy(from).add(V3(rand(-2, 2), 0, rand(-2, 2))), 1, 2.4); if (t > 1.45) { dir.set(rand(-1, 1), 0, rand(-1, 1)).normalize(); if (from.clone().addScaledVector(dir, 14).length() > J.R) dir.copy(from).setY(0).normalize().negate(); p.set(from.x, -8, from.z); set('burst'); shake(.7); sfx('step', 1.6, .6); sfx('roar', .8, 1.6, p); J.dirt(from, 9, 5); if (Math.hypot(player.pos.x - from.x, player.pos.z - from.z) < 4 && player.pos.y < 3) { hurt(D.burst, from); player.vel.y = 9; player.ground = false; } } }
      else if (st === 'burst') { const k = t / 1.7; p.copy(from).addScaledVector(dir, 15 * k); p.y = -8 + 19 * Math.sin(Math.min(1, k) * Math.PI) ** .8; if (py > 0 && p.y <= 0) { J.dirt(p, 8, 4); shake(.4, p); sfx('step', 1, .8, p); } if (k >= 1) { n--; if (n > 0) set('under'); else { ang = Math.atan2(p.x, p.z); set('back'); } } }
      else if (st === 'back') { p.x = damp(p.x, Math.sin(ang) * RING, 3.4, dt); p.z = damp(p.z, Math.cos(ang) * RING, 3.4, dt); p.y = t < 1.1 ? -8 : damp(p.y, 2, 4, dt); if (t > .9 && t < 1.6 && rand() < dt * 30) J.dirt(p, 1, 3); if (t > 2) set('crawl', () => { spat = 0; }); }
      else if (st === 'rear') { // 몸을 세우고 힘을 모은 뒤 숲 전체에 독 번개. 나무 뒤만 안전하다
        const c = D.charge, d = cent.rage ? 1.8 : 1.4; p.x = damp(p.x, Math.sin(ang) * (RING - 1), 3, dt); p.z = damp(p.z, Math.cos(ang) * (RING - 1), 3, dt); p.y = damp(p.y, t < c + d ? 6.4 + Math.sin(t * 30) * .06 : 2, 2.4, dt); look = player.pos;
        if (t < c) { if (!wait) { wait = 1; notice('범위공격! 초록 원, 나무 뒤로 숨으세요', c); sfx('laser', 1.2, .8); } J.showCover(cent.core, Math.min(1, t * 3)); if (rand() < dt * 40) { const o = V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).setLength(rand(4, 7)).add(cent.core); spark(o, 1, 0x9aff30, .5, .22, .5, cent.core.clone().sub(o).normalize().multiplyScalar(14)); } }
        else if (t < c + d) { if (wait === 1) { wait = 2; FX.flash = .35; shake(1); sfx('boom', 1.5, .8); sfx('zap', 1.4, .5); radio('novaHit'); } blastTick(J, cent, dt, 0x9aff30, D.nova); }
        else { wait = 0; J.showCover(cent.core, 0); if (t > c + d + 1.4) set('crawl', () => { spat = 0; }); }
        if (t >= c + d) J.showCover(cent.core, 0);
      }
      if (st !== 'rear') wait = 0;
      push(); const want = tmp.copy(look ? tmp2.set(look.x, look.y + 1, look.z) : trail.length > 6 ? tmp2.copy(p).multiplyScalar(2).sub(trail[5]) : player.pos); if (want.distanceTo(p) > .2) { const m = tmpQ.copy(head.quaternion); head.lookAt(want); head.quaternion.slerp(m, Math.exp(-8 * dt)); }
      segs.forEach((g, i) => { const f = (i + 1) * GAP / STEP, a = trail[Math.min(trail.length - 1, f | 0)], b = trail[Math.max(0, Math.min(trail.length - 1, (f | 0) - 3))]; if (!a) return; g.position.copy(a); if (a.distanceTo(b) > .05) g.lookAt(b); });
      cent.core.set(0, .4, 1.1).applyQuaternion(head.quaternion).add(p); eye.scale.setScalar(st === 'fin' ? 0 : 3.4 + Math.sin(time.value * 5) * .3 + cent.hot * 2 + (st === 'rear' && t < D.charge ? t * 2.4 : 0));
    };
  }
  /* 무지개 독 물결: 바닥을 부채꼴로 쓸고 간다. 발이 WILD.mini.high보다 높으면(점프) 맞지 않고, 큰 나무 뒤에도 닿지 않는다 */
  {
    const geo = new THREE.PlaneGeometry(1, 1, 56, 16), pool = Array.from({ length: isTouch ? 4 : 6 }, () => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: time, R: { value: 1 }, ha: { value: 1 }, k: { value: 1 } },
      vertexShader: 'uniform float t,R,ha;varying vec2 u;void main(){u=uv;float a=(uv.x-.5)*2.*ha,v=uv.y,r=max(.1,R-(1.-v)*min(R*.7,3.4)),e=1.-pow(abs(uv.x-.5)*2.,6.),q=(v-.84)/.1;float y=.07+.62*e*exp(-q*q)*(.82+.18*sin(a*26.+t*10.));gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(a)*r,y,cos(a)*r,1.);}',
      fragmentShader: 'uniform float t,k,ha,R;varying vec2 u;void main(){float a=(u.x-.5)*2.*ha,h=a*R*.09+u.y*.55-t*.7;vec3 c=.5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));c=mix(c,c*c*1.2,.8);float front=smoothstep(.62,.84,u.y),bub=.6+.4*sin(a*R*5.+t*6.)*sin(u.y*26.-t*9.);float al=mix(smoothstep(0.,.6,u.y)*.55*bub,.95,front)*smoothstep(1.,.95,u.y)*(1.-smoothstep(.9,1.,abs(u.x-.5)*2.));gl_FragColor=vec4(c*(.62+front*.4),al*k);}' })); m.frustumCulled = false; m.visible = false; m.renderOrder = 2; J.group.add(m); return { m, on: false }; });
    let last = -9, told = 0, cue = false; J.canSpit = () => time.value - last > 1.5 / PACE;   // 물결 사이에 착지하고 다시 뛸 틈을 둔다
    J.venom = (x, z, yaw) => { const w = pool.find(q => !q.on); last = time.value; if (!w) return; Object.assign(w, { on: true, hit: false, near: false, R: 1.4, x, z, yaw }); w.m.visible = true; w.m.position.set(x, 0, z); w.m.rotation.y = yaw; w.m.material.uniforms.ha.value = WILD.mini.half; w.m.material.uniforms.R.value = w.R; sfx('splash', .8, .7, w.m.position); };
    J.hold = () => { last = time.value; if (told++ < 3) notice(told < 2 ? '무지개 독! 점프로 넘으세요' : '무지개 독! 점프!', 1.5); };
    J.flow = dt => {
      let soon = false; for (const w of pool) {
        if (!w.on) continue; const D = WILD.mini, was = w.R; w.R += D.venom * dt * PACE; if (w.R > D.range) { w.on = w.m.visible = false; continue; } const U = w.m.material.uniforms; U.R.value = w.R; U.k.value = 1 - THREE.MathUtils.smoothstep(w.R, D.range * .78, D.range);
        if (rand() < dt * (isTouch ? 14 : 30)) { const a = w.yaw + rand(-D.half, D.half), q = V3(w.x + Math.sin(a) * w.R, .5, w.z + Math.cos(a) * w.R); spark(q, 2, new THREE.Color().setHSL(rand(), 1, .6).getHex(), 3, .1, .5); }
        const dx = player.pos.x - w.x, dz = player.pos.z - w.z, d = Math.hypot(dx, dz); if (w.hit || Math.abs(angle(Math.atan2(dx, dz) - w.yaw)) > D.half * .96 || w.R > D.range * .92) continue;
        if (w.R < d && (d - w.R) / (D.venom * PACE) < .62) soon = true;
        if (was <= d + .45 && w.R >= d - .45 && player.pos.y < D.high && K.clear(tmp.set(w.x, 1.3, w.z).clone(), V3(player.pos.x, 1.3, player.pos.z))) { w.hit = true; K.venom(w.m.position); spark(V3(player.pos.x, .8, player.pos.z), 18, 0xc060ff, 5, .1, .6); }
      }
      if (soon !== cue) K.jumpCue(cue = soon);
    };
    J.clean = () => { for (const w of pool) w.on = w.m.visible = false; last = -9; told = 0; if (cue) K.jumpCue(cue = false); };
  }
  /* 작은 지네 로봇: 구불구불 기어와 몸을 세운 뒤 바닥으로 무지개 독을 던진다 */
  J.mini = () => {
    const D = WILD.mini, H = art.head, Z = .36, N = isTouch ? 4 : 6, GAP = 3.5 * Z, STEP = .14, hs = 8 * Z / Math.max(H.size.x, H.size.z), ss = 6.1 * Z / art.seg.size.x, o = new THREE.Group(), hm = H.s.clone(), low = .72; hm.scale.setScalar(hs); hm.rotation.y = H.yaw; hm.position.copy(H.mid).multiplyScalar(-hs).applyAxisAngle(UP, H.yaw); o.add(hm); const eye = glow(0xff7a1a, 1.4, 1.6), gob = glow(0xffffff, 1, 1.4); eye.position.set(0, .25, .9); gob.position.set(0, -.1, 1.15); gob.visible = false; o.add(eye, gob);
    const p = o.position.copy(J.spot(12, 21)); p.y = -3; o.lookAt(player.pos.x, -3, player.pos.z); J.group.add(o); const segs = Array.from({ length: N }, (_, i) => { const g = new THREE.Group(), m = art.seg.s.clone(); m.scale.setScalar(ss * (i > N - 3 ? 1 - (i - N + 3) * .16 : 1)); m.rotation.y = art.seg.yaw; g.add(m); g.position.copy(p); J.group.add(g); return g; }), trail = [], fwd = V3(), want = V3(), quat = new THREE.Quaternion();
    const e = J.add({ type: 'mini', o, segs, hp: D.hp, r: 1.15, size: 1.1, ground: true, counted: true, climb: 0, cd: rand(1.2, 3), wind: 0, rest: 0, stun: 0, t: rand(9), head: o.rotation.y, strafe: rand() < .5 ? -1 : 1, gone: () => { for (const g of segs) J.group.remove(g); } }); J.dirt(p, 6, 2.4); sfx('screech', .4, 1.2, p);
    e.hit = (ro, rd) => { const a = K.sphereHit(ro, rd, p, 1.15); let b = Infinity; for (const g of segs) if (g.position.y > -.6) b = Math.min(b, K.sphereHit(ro, rd, g.position, .85)); return a <= b ? { t: a, crit: a < Infinity } : { t: b }; };
    e.update = dt => {
      const q = dt * PACE, dx = player.pos.x - p.x, dz = player.pos.z - p.z, d = Math.hypot(dx, dz) || 1, x0 = p.x, z0 = p.z; e.stun -= dt; e.jolt = Math.max(0, (e.jolt || 0) - dt); e.t += q; let look = false; gob.visible = e.wind > 0;
      if (e.climb < 1) { e.climb = Math.min(1, e.climb + dt / 1.1); p.y = lerp(-3, low + .5, 1 - (1 - e.climb) ** 2); if (rand() < dt * 22) J.dirt(p, 1, 2); look = true; }
      else if (e.stun <= 0) {
        if (e.wind > 0) { e.wind -= q; look = true; const k = 1 - e.wind / .85; p.y = damp(p.y, 2.7, 7, dt); gob.material.color.setHSL(time.value * 1.3 % 1, 1, .6).multiplyScalar(2.2); gob.scale.setScalar(.5 + k * 2.6); if (rand() < dt * 30) spark(gob.getWorldPosition(tmp), 1, new THREE.Color().setHSL(rand(), 1, .6).getHex(), 3, .1, .35); if (e.wind <= 0) { e.rest = .55; e.cd = rand(3.2, 4.8); const a = Math.atan2(dx, dz); J.venom(p.x + Math.sin(a) * .6, p.z + Math.cos(a) * .6, a); for (let i = 0; i < 6; i++) puff(V3(p.x + Math.sin(a) * i * .3, 2.4 - i * .4, p.z + Math.cos(a) * i * .3), .9, .4, new THREE.Color().setHSL(i / 6, 1, .55).getHex(), 1, null, 1.6, .9); } }
        else if (e.rest > 0) { e.rest -= q; look = true; p.y = damp(p.y, low, 9, dt); }
        else {
          e.cd -= q; p.y = damp(p.y, low + Math.sin(e.t * 8) * .1, 7, dt); if (rand() < dt * .25) e.strafe *= -1; const f = d > 14 ? 1 : d < 8 ? -.8 : .1, st = (d < 17 ? .9 : .3) * e.strafe, go = Math.atan2(dx / d * f - dz / d * st, dz / d * f + dx / d * st); e.head += angle(go - e.head) * Math.min(1, dt * 2.6); const a = e.head + Math.sin(e.t * 4.2) * .55;
          J.walk(e, Math.sin(a), Math.cos(a), D.speed * PACE * (e.jolt > 0 ? .5 : 1), .9, dt);
          if (e.cd < 0 && d < 19 && d > 3.5 && !G().over && J.canSpit() && K.sees(tmp3.set(p.x, 1.6, p.z))) { e.wind = .85; J.hold(); sfx('screech', .5, .9, p); }
        }
      }
      if (!trail.length) trail.push(p.clone()); while (trail[0].distanceTo(p) > STEP) { trail.unshift(trail[0].clone().lerp(p, STEP / trail[0].distanceTo(p))); if (trail.length > (N + 2) * GAP / STEP) trail.pop(); }
      fwd.set(p.x - x0, 0, p.z - z0); if (look) want.set(player.pos.x, player.pos.y + 1, player.pos.z); else if (fwd.lengthSq() > 1e-6) want.copy(p).addScaledVector(fwd.normalize(), 5); quat.copy(o.quaternion); o.lookAt(want); o.quaternion.slerp(quat, Math.exp(-7 * dt)); if (e.stun > 0) o.rotateZ(rand(-.12, .12));
      segs.forEach((g, i) => { const n = (i + .85) * GAP / STEP | 0, a = trail[Math.min(trail.length - 1, n)], b = trail[Math.max(0, Math.min(trail.length - 1, n - 4))]; g.position.copy(a); if (a.distanceTo(b) > .05) g.lookAt(b); }); e.c.copy(p);
    };
    e.die = () => { explode(p, 2, 0xb060ff, rand() < .4); segs.forEach((g, i) => { const q = g.position.clone(); after(.05 + i * .06, () => { spark(q, 8, 0xffb050, 7, .1, .5); puff(q, 1.2, .6, i % 2 ? 0x60ff90 : 0xff70c0, 1, null, 1.8, .7); }); }); if (rand() < .3) K.drop(p); J.remove(e); }; return e;
  };

  // 범위공격이 퍼지는 동안: 엄폐물 뒤가 아니면 계속 다친다
  function blastTick(T, C, dt, color, dps) {
    C.pulse = (C.pulse || 0) - dt; if (C.pulse < 0) { C.pulse = .16; const r = ring(V3(C.core.x, 1.2, C.core.z), 70, .8, color); r && light(C.core, 700, .2, color); for (let i = 0; i < 7; i++) { const a = rand(6.28), e = V3(C.core.x + Math.sin(a) * 45, rand(0, 3), C.core.z + Math.cos(a) * 45), h = K.trace(C.core, e.sub(C.core).normalize(), 60, true); K.arc(C.core, h.p, color, .12, .2); puff(h.p, 2.4, .4, color, 1, V3(0, 3, 0), 1.8, .8); } shake(.2); }
    const open = T.exposed(C.core); if (open) hurt(dps * dt, C.core); else if (!C.told) { C.told = true; notice('잘 숨었어요!', 1); after(6, () => C.told = false); }
  }
  const tmpQ = new THREE.Quaternion();
  J.WAVES = [
    { goal: '숲을 점령한 왕개미 로봇을 토벌하세요', title: '왕개미 로봇 출현', run() { radio('jungle'); for (let i = 0; i < J.few(5); i++) J.soon(2.4 + i * .7, () => J.ant()); } },
    { goal: '꿀벌이 계속 나와요. 꿀벌집부터 부수세요', goal2: '남은 로봇 벌레를 모두 토벌하세요', title: '꿀벌집 출현', run() { radio('bee'); J.soon(1.2, () => J.hive()); after(4.6, () => radio('hive')); for (let i = 0; i < J.few(4); i++) J.soon(6 + i * 1.2, () => J.ant()); } },
    { goal: '지네 로봇을 토벌하세요. 무지개 독은 점프로!', title: '지네 로봇 출현', run() { radio('mini'); for (let i = 0; i < J.few(4); i++) J.soon(1.6 + i * 1.5, () => J.mini()); for (let i = 0; i < J.few(2); i++) J.soon(7 + i * 1.5, () => J.ant()); } },
    { goal: '여왕을 지키는 거대 왕개미를 쓰러뜨리세요', title: '거대 왕개미 출현', run() { radio('king'); J.soon(1.6, () => J.ant(true)); for (let i = 0; i < J.few(4); i++) J.soon(3 + i, () => J.ant()); J.soon(6.5, () => { J.hive(); notice('꿀벌집이 또 나타났어요', 1.8); }); } },
    { goal: '', chief: true, run() { after(1.2, () => cent.rise()); } },
  ];
  J.CHECK = { grove: 0, jungle2: 3, centi: 4 }; J.done = () => K.travel('halla');

  /* ═════════ 3판 한라산 ═════════ */
  const M = makeStage(32); M.dust = 0x6a5548; const CRATER = V3(0, 0, -76); let erupt = 0;
  const hillM = (x, z) => { const d = Math.max(Math.abs(x), Math.abs(z)); let y = d < 34 ? 0 : Math.min(1, (d - 34) / 20) * (1.6 + Math.sin(x * .17) * 1.8 + Math.cos(z * .21) * 1.8); const r = Math.hypot(x - CRATER.x, z - CRATER.z); if (r < 42) y = Math.max(y, 15 * Math.exp(-(((r - 21) / 9) ** 2))) * (r < 14 ? .3 : 1); return y; };
  {
    ground(M, K.tex.rock, 0xc9b4a6, hillM);
    const rm = K.tex.rock.clone(); rm.repeat.set(1, 1); rm.needsUpdate = true; const stone = std(0xe6d6ca, .95, .02, { map: rm, bumpMap: rm, bumpScale: 5, emissive: 0x5a3324, emissiveMap: rm, emissiveIntensity: .8 });
    M.rocks = [[-9, -8, 2.5], [9, -9, 2.7], [-18, 2, 2.6], [18, 1, 2.5], [0, -19, 2.8], [-8, 13, 2.4], [10, 14, 2.6], [-22, -17, 2.7], [22, -18, 2.6], [-24, 20, 2.5], [24, 21, 2.6], [0, 3, 2.3]];
    const geos = [lump(1, 1, 1.3), lump(1, 5, 1.45), lump(1, 9, 1.35)]; geos.forEach((g, k) => M.many(g, stone, M.rocks.filter((_, i) => i % 3 === k).map(([x, z, r], i) => [x, r * .75, z, 0, i * 2.2 + k, 0, r])));
    for (const [x, z, r] of M.rocks) M.cover(x, z, r * 1.75, r * 1.95);
    const rubble = []; for (let i = 0; i < 90; i++) { const a = rand(6.28), d = rand(34, 60); rubble.push([Math.sin(a) * d, rand(0, 1), Math.cos(a) * d, rand(6), rand(6), rand(6), rand(.7, 3.4)]); } for (let i = 0; i < 60; i++) rubble.push([rand(-32, 32), .03, rand(-32, 32), rand(6), rand(6), rand(6), rand(.12, .34)]); M.many(lump(1, 14, .8), stone, rubble);
    // 방사탑(돌탑)과 죽은 구상나무
    const cairn = mergeGeometries(Array.from({ length: 7 }, (_, i) => lump(.95 - i * .11, i * 3, .42).translate(Math.sin(i * 2) * .06, .35 + i * .5, Math.cos(i * 3) * .06))); const cs = [[-13, -22], [14, 23], [-28, 6], [28, -7]]; M.many(cairn, stone, cs.map(([x, z], i) => [x, 0, z, 0, i, 0, 1.15])); for (const [x, z] of cs) M.solid(x, 0, z, 1.7, 3.6, 1.7);
    const br = [flat(new THREE.CylinderGeometry(.05, .24, 6, 7).translate(0, 3, 0))]; for (let i = 0; i < 12; i++) br.push(flat(new THREE.CylinderGeometry(.015, .06, 1.9 - i * .11, 5).translate(0, (1.9 - i * .11) / 2, 0).rotateZ(1.15).rotateY(i * 2.4).translate(0, 1.4 + i * .36, 0))); M.many(mergeGeometries(br), std(0xa39a90, .9), Array.from({ length: isTouch ? 16 : 30 }, () => { const a = rand(6.28), d = rand(35, 52); return [Math.sin(a) * d, .6, Math.cos(a) * d, rand(-.12, .12), rand(6), rand(-.12, .12), rand(.8, 1.5)]; }), false);
    // 백록담 용암
    const lava = new THREE.ShaderMaterial({ uniforms: { t: time, k: { value: .5 } }, vertexShader: 'varying vec2 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xz;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: `uniform float t,k;varying vec2 w;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){vec2 p=w*.5;float n=N(p+vec2(0.,t*.5))*.6+N(p*2.3-t*.35)*.4;float c=smoothstep(.62-k*.25,.3-k*.1,abs(n-.5)*2.);gl_FragColor=vec4(mix(vec3(.12,.02,.01),vec3(4.,1.1,.15),c),1.);}` });
    const lake = M.put(new THREE.CircleGeometry(19, 40).rotateX(-Math.PI / 2), lava, CRATER.x, 6, CRATER.z, false); lake.receiveShadow = false; const gl = glow(0xff5a1a, 60, .8); gl.position.set(CRATER.x, 15, CRATER.z + 4); M.group.add(gl);
    for (const [x, a, l] of [[-9, .12, 30], [8, -.14, 27]]) { const r = M.put(new THREE.PlaneGeometry(2.6, l, 6, 24).rotateX(-Math.PI / 2), lava, 0, 0, 0, false), P = r.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const z = CRATER.z + 20 + (P.getZ(i) + l / 2), px = x + P.getX(i) + Math.sin(z * .35 + x) * 1.4 + (z + 56) * a, rr = Math.hypot(px - CRATER.x, z - CRATER.z), d = Math.max(Math.abs(px), Math.abs(z)); P.setXYZ(i, px, Math.max(d < 34 ? 0 : Math.min(1, (d - 34) / 20) * (1.6 + Math.sin(px * .17) * 1.8 + Math.cos(z * .21) * 1.8), 15 * Math.exp(-(((rr - 21) / 9) ** 2))) + .35, z); } }
    M.tick.push((dt, t) => { lava.uniforms.k.value = .5 + erupt * .5; gl.scale.setScalar(50 + Math.sin(t * 2) * 5 + erupt * 45); erupt = Math.max(0, erupt - dt * .12); if (rand() < dt * (2 + erupt * 34)) { const p = V3(CRATER.x + rand(-8, 8), 13, CRATER.z + rand(-6, 6)); spark(p, 4 + erupt * 10, 0xff6a20, 9 + erupt * 26, .5, 1.6, V3(0, 1, 0)); puff(p, 7 + erupt * 9, 1.6 + erupt, rand() < .4 + erupt * .3 ? 0xff5a18 : 0x2a1a16, rand() < .5 ? 1 : 0, V3(rand(-3, 3), 9 + erupt * 18, 0), 2.6, .7); } });
    motes(M, isTouch ? 110 : 260, 0xff7a28, .1, 1.1, 36); mist(M, isTouch ? 5 : 10, 0x7a5a4c, .13, 34);
  }

  /* 용암대왕 레드 드래곤 */
  const drag = M.chief = { name: '용암대왕 레드 드래곤', tip: '빛나는 머리를 노리세요', end: 6.4 };
  {
    const A = art.dragon, S = 36 / A.size.z, o = new THREE.Group(), body = A.s.clone(); body.scale.setScalar(S); body.rotation.y = A.yaw; body.position.copy(A.mid).multiplyScalar(-S).applyAxisAngle(UP, A.yaw); o.add(body); M.group.add(o);
    const C = K.dragon, at = (x, y, z) => V3(x * A.size.z * S, y * A.size.y * S, z * A.size.x * S), core = glow(0xff7a1a, 6, 1.6), mouth = glow(0xffa030, 3, 2); core.position.copy(at(...C.core)); mouth.position.copy(at(...C.mouth)); o.add(core, mouth); const parts = C.parts.map(p => [at(p[0], p[1], p[2]), p[3] * S]);
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: time, k: { value: 0 }, c: { value: new THREE.Color(1, .2, .04) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t,k;uniform vec3 c;varying vec2 u;void main(){float e=smoothstep(.4,.5,abs(u.x-.5)),s=step(.5,fract(u.y*12.+t*2.5));gl_FragColor=vec4(c*(e*1.6+s*.28+.12)*k,1.);}' })); lane.position.y = .09; M.group.add(lane);
    // 입에서 나오는 거대한 불길: 입 쪽이 좁고 끝이 넓은 원뿔 두 겹
    const flameMat = hot => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: time, k: { value: 0 }, hot: { value: hot } }, vertexShader: 'varying vec2 u;varying float e,v;void main(){u=uv;vec4 q=modelViewMatrix*vec4(position,1.);e=abs(dot(normalize(normalMatrix*normal),normalize(q.xyz)));v=-q.z;gl_Position=projectionMatrix*q;}', fragmentShader: `uniform float t,k,hot;varying vec2 u;varying float e,v;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,8.),b=mod(i.x+1.,8.);return mix(mix(h(vec2(a,i.y)),h(vec2(b,i.y)),f.x),mix(h(vec2(a,i.y+1.)),h(vec2(b,i.y+1.)),f.x),f.y);}void main(){float z=u.y,n=N(vec2(u.x*8.,z*5.-t*9.))*.6+N(vec2(u.x*16.,z*11.-t*15.))*.4;float a=smoothstep(.2+z*.32,.75,n+.22-hot*.05)*smoothstep(0.,.45,e)*smoothstep(1.,.72,z);vec3 c=mix(vec3(.95,.13,.015),vec3(1.5,.62,.13),clamp(n*1.1-z*.7+hot*.4,0.,1.));gl_FragColor=vec4(c*a*k*smoothstep(1.5,16.,v),1.);}` });
    const coneGeo = new THREE.CylinderGeometry(1, .13, 1, 24, 10, true).translate(0, .5, 0).rotateX(Math.PI / 2), flame = new THREE.Group(), cones = [1, .55].map((s, i) => { const m = new THREE.Mesh(coneGeo, flameMat(i)); m.scale.set(s, s, 1); m.frustumCulled = false; flame.add(m); return m; }); flame.visible = false; M.group.add(flame);
    const burnGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), burns = Array.from({ length: isTouch ? 14 : 24 }, () => { const m = new THREE.Mesh(burnGeo, new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(2.4, .55, .1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; m.position.y = .1; M.group.add(m); return { m, life: 0, r: 2.3 }; });
    const p = o.position, home = V3(), dir = V3(), start = V3(), lips = V3(), aim = V3(), near = V3(), far = V3(), feet = V3(), gaze = V3(); let st = 'off', t = 0, cd = 2, seq = 0, n = 0, lx = 0, side = 1, runs = 0, last = -9, turn = 0;
    const set = s => { st = s; t = 0; n = 0; last = -9; };
    const burn = (x, z, life = 3.2) => { if (Math.abs(x) > M.R || Math.abs(z) > M.R) return; const b = burns.reduce((a, c) => c.life < a.life ? c : a); b.life = life; b.m.position.set(x, .1, z); b.m.visible = true; };
    const cool = () => { for (const b of burns) { b.life = 0; b.m.visible = false; } flame.visible = false; };
    const burning = dt => { let on = false; for (const b of burns) { if (b.life <= 0) continue; b.life -= dt; if (b.life <= 0) { b.m.visible = false; continue; } const k = Math.min(1, b.life * 1.5), x = b.m.position.x, z = b.m.position.z; b.m.scale.setScalar(b.r * 3 * (.9 + .1 * Math.sin(time.value * 13 + x))); b.m.material.opacity = k; if (rand() < dt * (isTouch ? 2.5 : 5)) puff(near.set(x + rand(-1.5, 1.5), .5, z + rand(-1.5, 1.5)).clone(), 1.6, .6, 0xff6a20, 1, V3(0, 3.4, 0), 1.7, .8); if (Math.hypot(player.pos.x - x, player.pos.z - z) < b.r && player.pos.y < .9) on = near.set(x, .4, z).clone(); } if (on) hurt(WILD.dragon.burn * dt, on); };
    // to를 향해 불을 뿜는다. 바위에 막히고, 끝에 가까울수록 굵다. hits가 false면 피해는 부르는 쪽에서 준다
    const blaze = (to, wide, dt, hits = true) => {
      dir.subVectors(to, lips); const reach = dir.length(); dir.normalize(); const h = K.trace(lips, dir, reach, true); far.copy(lips).addScaledVector(dir, Math.min(reach, h.t)); const len = Math.max(1, far.distanceTo(lips)); flame.visible = true; flame.position.copy(lips); flame.lookAt(tmp.copy(lips).add(dir)); const f = 1 + Math.sin(time.value * 37) * .06; flame.scale.set(wide * f, wide * f, len * 1.14); cones.forEach(c => c.material.uniforms.k.value = 1);
      shake(dt * 2.2); const fx = isTouch ? 16 : 34; if (rand() < dt * fx) { puff(far.clone().add(V3(rand(-1, 1), rand(0, .6), rand(-1, 1)).multiplyScalar(wide * .6)), wide * rand(.7, 1.1), rand(.3, .55), rand() < .5 ? 0xff5a18 : 0xffa040, 1, V3(rand(-3, 3), rand(2, 6), rand(-3, 3)), 1.8, .9); spark(far, 5, 0xff9a40, 10, .13, .6); } if (rand() < dt * 5) { light(far, 420, .22, 0xff6a20); puff(far.clone(), wide, 1.3, 0x2a1b17, 0, V3(0, 4, 0), 2.2, .5); }
      if (hits) { feet.set(player.pos.x, player.pos.y + .9, player.pos.z); const k = clamp(feet.clone().sub(lips).dot(dir), 0, len + 1); if (near.copy(lips).addScaledVector(dir, k).distanceTo(feet) < wide * (.2 + .7 * k / len) + .3 && M.exposed(lips)) hurt(WILD.dragon.breath * dt, lips); }
    };
    // 네 발로 땅에 서기. 가까이 오면 내려앉고, 떠나면 다시 날갯짓한다
    const FOOT = (A.mid.y - A.min.y) * S, standY = () => hillM(p.x, p.z) + FOOT - .25; let down = false, rest = 0;
    const stand = (x, z, dt) => { const d = Math.hypot(p.x - x, p.z - z), k = 1 - Math.exp(-2.4 * dt); p.x = lerp(p.x, x, k); p.z = lerp(p.z, z, k); const y = standY(); p.y = damp(p.y, d > 7 ? y + Math.min(9, (d - 7) * .7) : y, d > 7 ? 2.4 : 4, dt); if (!down && d < 7 && p.y - y < .5) { down = true; rest = 0; shake(.55); sfx('step', 1.5, .55, p); for (let i = 0; i < 4; i++) M.dirt(tmp.set(p.x + (i % 2 ? 3.4 : -3.4), 0, p.z + (i < 2 ? 4.5 : -3.5)), 3, 4); } if (down) rest += dt; };
    const track = (x, z, yaw, w, len) => { lane.visible = true; lane.material.uniforms.c.value.setRGB(1.1, .55, .05); lane.position.x = x; lane.position.z = z; lane.rotation.y = yaw; lane.scale.set(w, 1, len); };
    M.boss(drag, WILD.dragon, {
      r: 6, rage: '한라산이 폭발합니다! 떨어지는 용암탄을 피하세요',
      hit(ro, rd) { const a = K.sphereHit(ro, rd, drag.core, 2.8); let b = Infinity; for (const [q, r] of parts) b = Math.min(b, K.sphereHit(ro, rd, tmp2.copy(q).applyQuaternion(o.quaternion).add(p), r)); return a < Infinity && a < b + 4 ? { t: a, crit: true } : { t: b }; },
      die() { for (let i = 0; i < 24; i++) after(.2 + i * .18, () => explode(p.clone().add(V3(rand(-9, 9), rand(-5, 6), rand(-5, 5))), rand(3.5, 7), 0xff6a20, i % 2)); after(4.9, () => { erupt = 1; FX.flash = 1; explode(p.clone(), 14); sfx('boom', 1.7, .5); shake(1); o.visible = false; }); },
    });
    drag.reset = () => { Object.assign(drag, { alive: false, active: false, dying: 0, rage: false, stun: 0 }); drag.foe.safe = true; st = 'off'; o.visible = lane.visible = down = false; erupt = 0; cool(); };
    drag.rise = () => {
      drag.init(); radio('dragon'); seq = 0; cd = 2; for (let i = 0; i < 24; i++) after(i * .17, () => { shake(.2); erupt = Math.min(1, erupt + .09); if (i % 5 === 0) sfx('boom', .8, .5); }); after(2.6, () => { FX.flash = .5; erupt = 1; sfx('boom', 1.7, .45); });
      after(3, () => { o.visible = true; set('rise'); p.set(CRATER.x, 0, CRATER.z); sfx('roar', 1.8, .7); }); after(5.6, () => { drag.alive = true; drag.foe.safe = false; K.bossBar(drag); notice('용암대왕 레드 드래곤 강림', 2.8); sfx('roar', 1.8, .85); shake(.9); set('hover'); }); after(8.4, () => radio('dragon2'));
    };
    const wing = s => { const v = V3(), e = body.matrixWorld.elements, k = Math.max(0, .27 * A.size.z - .1) * .42 * S; return () => { const f = flap.value * Math.sin(time.value * 3.2 + e[12] * .6 + e[14] * .5); return v.copy(at(.27 * s, .22, .17)).add(tmp.set(-s * k * Math.abs(f) * .3, k * f, 0)).applyMatrix4(o.matrixWorld); }; };
    drag.fin = { hurt: .24, rush: [() => M.tiger(), () => M.wyvern(), at => M.bee(at().setY(13), true), at => M.magma(at(14, 21))], title: '마지막 두 발!', text: '저격총으로 드래곤의 양 날개 코어를 한 발씩 맞히세요', wait: 2, spots: [{ r: 2.8, at: wing(-1) }, { r: 2.8, at: wing(1) }], wide: 30, blast: 4.9, begin() { set('fin'); cool(); } };
    // 부채꼴로 퍼지는 불덩이. 바위 뒤로 피하거나 틈으로 빠져나간다
    const volley = c => { sfx('launcher', 1, .6, p); light(lips, 500, .2, 0xff6a20); const y = Math.atan2(player.pos.x - lips.x, player.pos.z - lips.z), d = Math.hypot(player.pos.x - lips.x, player.pos.z - lips.z), dy = player.pos.y + 1 - lips.y; for (let i = 0; i < c; i++) { const a = y + (i - (c - 1) / 2) * .2; M.orb(lips.clone(), V3(Math.sin(a) * d, dy, Math.cos(a) * d).setLength(drag.rage ? 21 : 18), 0xff6a20, 13, .12); } };
    drag.move = dt => {
      const D = WILD.dragon, T0 = time.value, q = dt * PACE; if (drag.stun <= 0) t += q; lane.visible = false; let look = player.pos, pitch = 0, roll = Math.sin(T0 * .8) * .05, quick = false, ground = false; flame.visible = false; burning(dt);
      if (drag.dying) { p.y -= dt * (drag.dying > 2.5 ? 2.4 : .4); roll = Math.sin(drag.dying * 6) * .2; pitch = .3; }
      else if (st === 'rise') { const k = Math.min(1, t / 2.4); p.set(0, lerp(2, 24, 1 - (1 - k) ** 2), lerp(CRATER.z, -48, k * k)); pitch = -.5 * (1 - k); }
      else if (st === 'fin') { ground = true; stand(0, -39, dt); pitch = .04; roll = 0; if (rand() < dt * 9) { const v = tmp3.set(rand(-9, 9), rand(-3, 5), rand(-3, 3)).add(p); spark(v, 8, 0xffb050, 8, .14, .6); puff(v, 2.6, 1.4, 0x2a1b17, 0, V3(0, 4, 0), 2.2, .5); } look = player.pos; }
      else if (st === 'hover') {
ground = true; stand(clamp(player.pos.x * .4, -9, 9), -40, dt); roll = 0; pitch = Math.sin(T0 * 1.1) * .025; cd -= q;
        if (cd < 0 && down && rest > .7 && !G().over) {
          const c = (drag.rage ? ['orbit', 'swoop', 'breath', 'strafe', 'call'] : ['strafe', 'swoop', 'breath', 'orbit', 'call'])[seq++ % 5];
          if (c === 'strafe') { side = p.x > player.pos.x ? 1 : -1; runs = drag.rage ? 2 : 1; set('strafe'); radio('strafe'); sfx('roar', 1, 1.1, p); }
          else if (c === 'orbit') { turn = rand() < .5 ? 1 : -1; start.x = Math.atan2(p.x, p.z); set('orbit'); radio('orbit'); notice('화염 추적! 초록 원을 따라 계속 움직이세요', 2.4); sfx('laser', 1.1, .7); }
          else if (c === 'breath') { side = [Math.PI, Math.PI / 2, -Math.PI / 2][seq === 3 ? 0 : rand(3) | 0]; set('breath'); }
          else if (c === 'swoop') { runs = drag.rage ? 2 : 1; set('aim'); radio('swoop'); sfx('roar', .9, 1.2, p); }
          else { set('volley'); const m = M.foes.filter(e => e.counted).length; if (m < 4) { for (let i = 0; i < M.few(2); i++) after(i * .5, () => drag.alive && !drag.dying && !K.isFin(drag) && M.wyvern()); after(1, () => drag.alive && !drag.dying && !K.isFin(drag) && M.tiger()); } }
        }
      }
      else if (st === 'volley') { ground = true; stand(p.x, -40, dt); roll = 0; const max = drag.rage ? 4 : 3; pitch = -.05 + Math.sin(t * 7) * .04; if (t > .8 + n * .85 && n < max) { n++; volley(drag.rage ? 5 : 3); } if (n >= max && t > .8 + max * .85 + .5) { set('hover'); cd = drag.rage ? 1.1 : 1.9; } }
      else if (st === 'strafe') { // 옆에서 가로지르며 바닥에 불길을 긋는다. 지나간 자리는 한동안 불탄다
        const ready = 1.7, pass = 2.3;
        if (t < ready) { if (t < 1.05) lx = clamp(player.pos.z + player.vel.z * .35, -M.R + 2, M.R - 2); p.lerp(home.set(side * 47, 15, lx), 1 - Math.exp(-3.2 * dt)); track(0, lx, Math.PI / 2, 6.4, 70); lane.material.uniforms.k.value = Math.min(1, t * 1.6) * (.6 + .4 * Math.sin(T0 * 18)); roll = side * .25; look = gaze.set(0, 15, lx); quick = t > .5; if (rand() < dt * 30) spark(lips, 2, 0xff8a30, 4, .2, .4); start.copy(p); }
        else { if (!n) { n = 1; sfx('roar', 1.4, .9, p); sfx('laser', 1.3, .5); } const k = (t - ready) / pass; p.set(lerp(start.x, -side * 47, k), 14 + Math.sin(T0 * 6) * .3, lerp(start.z, lx, Math.min(1, k * 4))); quick = true; pitch = .22; look = gaze.set(p.x - side * 20, p.y, lx); if (k < .4) { track(0, lx, Math.PI / 2, 6.4, 70); lane.material.uniforms.k.value = .6; }
          const x = lips.x - side * 9; if (Math.abs(x) < M.R + 3) { blaze(aim.set(x, 0, lx), 3.6, dt); if (Math.abs(x - last) > 3.4) { last = x; burn(x, lx, drag.rage ? 4.4 : 3.2); } }
          if (k >= 1) { if (--runs > 0) { side = -side; set('strafe'); } else { set('hover'); cd = drag.rage ? 1.2 : 2; } } }
      }
      else if (st === 'orbit') { // 하늘을 돌며 플레이어를 쫓는 불길을 뿜는다. 도는 동안 안전한 쪽이 계속 바뀐다
        const ready = 1.5, dur = drag.rage ? 6.2 : 5, a = start.x + turn * Math.max(0, t - ready * .6) * .55; home.set(Math.sin(a) * 37, 13 + Math.sin(T0 * 1.4), Math.cos(a) * 37); p.lerp(home, 1 - Math.exp(-3 * dt)); roll = -turn * .3; pitch = .12; quick = true; const on = t > ready && t < ready + dur; M.showCover(lips, t < ready + dur ? Math.min(1, t * 2) : 0);
        if (t < ready) { aim.set(player.pos.x * .4 + p.x * .6, 0, player.pos.z * .4 + p.z * .6); if (rand() < dt * 40) { const s = V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).setLength(rand(4, 7)).add(lips); spark(s, 1, 0xff8a30, .5, .28, .45, lips.clone().sub(s).normalize().multiplyScalar(15)); } }
        else if (on) { if (!n) { n = 1; sfx('roar', 1.5, .85, p); sfx('boom', 1.1, .6); } const v = tmp3.set(player.pos.x - aim.x, 0, player.pos.z - aim.z), far0 = v.length(), sp = (far0 > 12 ? 16 : drag.rage ? D.chaseRage : D.chase) * q; aim.addScaledVector(v.normalize(), Math.min(sp, far0)); blaze(aim, 3.4, dt); if (t - last > .55) { last = t; if (far.y < .6) burn(far.x, far.z, 2.4); } }
        else if (t > ready + dur + .3) { M.showCover(lips, 0); set('hover'); cd = drag.rage ? 1.3 : 2.2; }
      }
      else if (st === 'aim') { // 바닥에 붉은 길을 보여 준 뒤 그 길을 따라 급강하
        if (t < .9) lx = player.pos.x + player.vel.x * .3; dir.set((lx - p.x), 0, player.pos.z - p.z); if (t < .9) start.copy(dir.normalize()); lane.visible = true; lane.material.uniforms.c.value.setRGB(1, .2, .04); lane.material.uniforms.k.value = Math.min(1, t * 1.6) * (.6 + .4 * Math.sin(T0 * 18)); lane.scale.set(8.4, 1, 74); lane.position.x = player.pos.x * 0 + p.x + start.x * 37; lane.position.z = p.z + start.z * 37; lane.rotation.y = Math.atan2(start.x, start.z); p.y = damp(p.y, 17, 2, dt); pitch = -.2; if (t > 1.6) { home.copy(p); set('swoop'); n = 0; sfx('whoosh', 1.4, .6); sfx('roar', 1.2, 1.1, p); } look = tmp3.copy(p).addScaledVector(start, 20); }
      else if (st === 'swoop') {
        const k = t / 1.9, d = 78 * k; p.set(home.x + start.x * d, k < .3 ? lerp(17, FOOT + .3, k / .3) : k > .75 ? lerp(FOOT + .3, 21, (k - .75) / .25) : FOOT + .3, home.z + start.z * d); look = tmp3.copy(p).addScaledVector(start, 20); pitch = k > .75 ? -.35 : k < .3 ? .4 : .05; lane.visible = k < .6; lane.scale.set(8.4, 1, 74);
        if (k > .2 && k < .85) { if (Math.abs(d - last) > 5) { last = d; burn(p.x, p.z, 2.6); } shake(dt * 2.4); if (rand() < dt * 50) { const f = V3(p.x + rand(-3, 3), .4, p.z + rand(-3, 3)); puff(f, 3, .7, 0xff6a20, 1, V3(0, 3, 0), 1.7, .9); puff(f, 2.4, 1.2, 0x2a1b17, 0, V3(0, 3, 0), 2, .5); } }
        const ax = player.pos.x - home.x, az = player.pos.z - home.z, al = ax * start.x + az * start.z; if (!n && Math.abs(al - d) < 5 && Math.abs(ax * start.z - az * start.x) < 4.3 && k > .15) { n = 1; hurt(D.swoop, p); player.vel.x += start.x * 12; player.vel.z += start.z * 12; player.vel.y = 6; player.ground = false; }
        if (k >= 1) { set('return'); start.copy(p); }
      }
      else if (st === 'return') { const k = Math.min(1, t / 2.6), a = Math.PI * k, s = start.x > 0 ? 1 : -1; home.set(s * 46 * Math.sin(a) + start.x * (1 - k), 21 + 5 * Math.sin(a), lerp(start.z, -42, (1 - Math.cos(a)) / 2)); look = tmp3.copy(home).sub(p).lengthSq() > .001 ? tmp3.add(p).addScaledVector(tmp2.copy(home).sub(p).normalize(), 20) : player.pos; p.copy(home); roll = s * .4 * Math.sin(a); if (k >= 1) { if (--runs > 0) { set('aim'); sfx('roar', .9, 1.2, p); } else { set('hover'); cd = drag.rage ? 1.1 : 1.9; } } }
      else if (st === 'breath') { // 거대한 불길이 전장 전체를 훑는다. 바위 뒤 초록 원만 안전하다
        const d = drag.rage ? 4 : 2.6; home.set(Math.sin(side) * 41, p.y, Math.cos(side) * 41); ground = true; stand(home.x, home.z, dt); roll = 0; pitch = t < D.charge ? -.12 : .05; quick = t < .6; look = gaze.set(0, 9, 0); if (t < .5 && p.distanceTo(home) > 6) t = Math.min(t, .3);
        if (t > .3 && !n) { n = 1; radio('nova3'); notice('거대 브레스! 바위 뒤 초록 원으로 숨으세요', D.charge); sfx('laser', 1.2, .6); }
        if (t < D.charge) { M.showCover(lips, clamp(t * 3 - .9, 0, 1)); if (rand() < dt * 45) { const s = V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).setLength(rand(5, 9)).add(lips); spark(s, 1, 0xff8a30, .5, .3, .5, lips.clone().sub(s).normalize().multiplyScalar(16)); } }
        else if (t < D.charge + d) {
          if (n < 2) { n = 2; FX.flash = .3; shake(1); sfx('boom', 1.5, .6); sfx('roar', 1.7, .75); radio('novaHit'); after(6, () => drag.told = false); } M.showCover(lips, 1);
          const a = side + Math.PI - 1.2 * Math.cos((t - D.charge) / (drag.rage ? 2 : 2.6) * Math.PI); look = gaze.set(p.x + Math.sin(a) * 20, 9, p.z + Math.cos(a) * 20); quick = true; aim.set(lips.x + Math.sin(a) * 46, 0, lips.z + Math.cos(a) * 46); blaze(aim, 11, dt, false); for (let i = 0; i < (isTouch ? 1 : 2); i++) { const b = a + rand(-.3, .3), v = V3(Math.sin(b), rand(-.34, -.18), Math.cos(b)).multiplyScalar(rand(34, 46)); puff(lips.clone(), 5, rand(.7, 1), i ? 0xff5a18 : 0xffa040, 1, v, 3, 1); }
          if (Math.abs(angle(Math.atan2(player.pos.x - lips.x, player.pos.z - lips.z) - a)) < .4) { if (M.exposed(lips)) hurt(D.nova * dt, lips); else if (!drag.told) { drag.told = true; notice('잘 숨었어요!', 1); } }
        }
        else { M.showCover(lips, 0); if (t > D.charge + d + .9) { set('hover'); cd = drag.rage ? 1.4 : 2.3; } }
      }
      if (drag.rage && !drag.dying && st !== 'fin' && rand() < dt * .9) { erupt = Math.max(erupt, .6); launch(V3(CRATER.x + rand(-5, 5), 18, CRATER.z), 1 + (rand(9) | 0), 0xff5a18); }
      const a = angle(Math.atan2(look.x - p.x, look.z - p.z) - o.rotation.y); o.rotation.order = 'YXZ'; o.rotation.y += a * (1 - Math.exp(-(st === 'swoop' ? 12 : quick ? 7 : 3) * dt)); o.rotation.x = damp(o.rotation.x, pitch, st === 'swoop' ? 7 : 3, dt); o.rotation.z = damp(o.rotation.z, roll, 3, dt); o.updateMatrixWorld(true);
      if (!ground) { if (down) { down = false; sfx('whoosh', 1.3, .55); for (let i = 0; i < 3; i++) M.dirt(p, 3, 6); } } flap.value = damp(flap.value, ground && down ? .16 : 1, 3, dt); drag.core.copy(core.position).applyMatrix4(o.matrixWorld); lips.copy(mouth.position).applyMatrix4(o.matrixWorld); core.scale.setScalar(st === 'fin' ? 0 : 5.4 + Math.sin(T0 * 4) * .5 + drag.hot * 2.5); mouth.scale.setScalar(st === 'breath' ? 3 + Math.min(D.charge, t) * 3 : 2);
    };
  }
  M.WAVES = [
    { goal: '산에서 내려오는 로봇 호랭이 군단을 막으세요', title: '로봇 호랭이 군단 출현', run() { radio('halla'); for (let i = 0; i < M.few(4); i++) M.soon(2.6 + i * 1.1, () => M.tiger()); } },
    { goal: '하늘에서 내려오는 드래곤 군단을 막으세요', title: '하늘에서 드래곤 군단 접근', run() { radio('wyvern'); for (let i = 0; i < M.few(5); i++) M.soon(1 + i * .8, () => M.wyvern()); for (let i = 0; i < M.few(2); i++) M.soon(5 + i * 1.4, () => M.tiger()); } },
    { goal: '용암에서 태어난 용암 거인을 쓰러뜨리세요', title: '용암 거인 출현', run() { radio('magma'); for (let i = 0; i < M.few(2); i++) M.soon(1 + i * 5, () => M.magma()); for (let i = 0; i < M.few(2); i++) M.soon(7 + i * 1.6, () => M.tiger()); } },
    { goal: '해달의 감귤 유탄포로 장수말벌집을 부수세요', goal2: '남은 로봇을 모두 토벌하세요', title: '로봇 장수말벌 군단 출현', run() { M.soon(1, () => M.hive(M.rocks)); after(1.8, () => radio('nest')); for (let i = 0; i < M.few(2); i++) M.soon(11 + i * 2, () => M.tiger()); } },
    { goal: '산과 하늘, 양쪽을 모두 막으세요', title: '로봇 호랭이 산군과 드래곤, 동시 습격', run() { radio('sangun'); M.soon(1.6, () => M.tiger(true)); for (let i = 0; i < M.few(3); i++) M.soon(4 + i * 1.4, () => M.tiger()); for (let i = 0; i < M.few(4); i++) M.soon(6 + i, () => M.wyvern()); M.soon(9, () => M.magma()); } },
    { goal: '', chief: true, run() { after(1, () => drag.rise()); } },
  ];
  M.CHECK = { summit: 0, halla2: 4, dragon: 5 }; M.done = () => K.ending();
  J.spawn = { ant: J.ant, bee: J.bee, hive: J.hive, mini: J.mini }; const magma = makeMagma(K, { time, std, art, magmaUniforms }), lavas = magma(M); M.flow = dt => lavas.update(dt); M.clean = () => lavas.clear();
  M.spawn = { magma: () => M.magma(), tiger: M.tiger, wyvern: M.wyvern, hive: () => M.hive(M.rocks) }; J.reset(); M.reset();
  const trail = makeTrail(K, { makeStage, art, std, lump, ground, motes, mist, time, ...shared });   // 2판 큰 무대로 올라가는 숲길
  const rail = makeRail(K, { makeStage, art, std, lump, tigerBody, motes, time }, magma);   // 3판 정상으로 올라가는 모노레일
  return { jungle: J, trail, rail, halla: M, art, kit: { makeStage, rig, lump, ground, motes, mist, std, angle, time, blastTick, weld: mergeVertices, merge: mergeGeometries, art } };   // kit: 추가 판이 같은 도구를 쓴다
}
