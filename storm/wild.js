// 2판 곶자왈과 3판 한라산. 공통 도구 → 적 → 2판 무대·지네장로 → 3판 무대·레드 드래곤 순서로 적혀 있습니다.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from './vendor/utils/BufferGeometryUtils.js';

/* ───────── 밸런스: 숫자만 바꾸면 난이도가 달라집니다 ───────── */
export const WILD = {
  ant: { hp: 150, speed: 6.3, dmg: 12 }, kingAnt: { hp: 1100, speed: 4.6, dmg: 24 },
  bee: { hp: 80, shot: 7, sting: 13 },
  tiger: { hp: 240, speed: 8.6, dmg: 16 }, kingTiger: { hp: 1500, speed: 7.6, dmg: 26 },
  wyvern: { hp: 180, dmg: 12 },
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
  function rig(name, code, glowK = .3, rim = [1, .42, .14]) {
    const s = models[name].scene; s.traverse(m => { if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; const x = m.material; x.side = THREE.DoubleSide; x.emissive = new THREE.Color(0xffffff); x.emissiveMap = x.map; x.emissiveIntensity = glowK; thermals.push(x); lite(x);
      // rim: 몸 가장자리를 밝혀서 어두운 배경에서도 적의 윤곽이 보이게 한다
      x.customProgramCacheKey = () => 'wild-' + name; x.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(${rim.map(v => v.toFixed(3))})*pow(1.-min(1.,abs(dot(normal,normalize(vViewPosition)))),2.2)*.9;`); if (!code) return; q.uniforms.t = time; q.uniforms.fl = flap; q.vertexShader = 'uniform float t,fl;\n' + q.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n{vec3 p=position;float ph=modelMatrix[3].x*.6+modelMatrix[3].z*.5;${code}}`); }; });
    const b = new THREE.Box3().setFromObject(s); return { s, size: b.getSize(V3()), min: b.min.clone(), max: b.max.clone(), mid: b.getCenter(V3()) };
  }

  /* ───────── 무대 공통 ───────── */
  function makeStage(R) {
    const group = new THREE.Group(); group.visible = false; scene.add(group);
    const S = { pending: 0, wave: -1, on: false, busy: false }, boxes = [], foes = [], orbs = [], covers = [], arena = { x0: -R, x1: R, z0: -R, z1: R };
    const T = { group, S, boxes, foes, orbs, covers, arena, R, tick: [] };
    T.solid = (x, y, z, w, h, d) => boxes.push(new THREE.Box3(V3(x - w / 2, y, z - d / 2), V3(x + w / 2, y + h, z + d / 2)));
    T.put = (geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; };
    T.many = (geo, mat, list, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(p[3] || 0, p[4] || 0, p[5] || 0); if (Array.isArray(p[6])) o.scale.set(...p[6]); else o.scale.setScalar(p[6] || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; group.add(m); return m; };
    // 숨을 수 있는 엄폐물
    T.cover = (x, z, w, h) => { T.solid(x, 0, z, w, h, w); const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringTex, color: new THREE.Color(.3, 3, 1.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; group.add(m); covers.push({ x, z, r: w / 2, m }); };

    const add = T.add = e => { e.c = e.c || V3(); e.max = e.hp; foes.push(e); return e; };
    const remove = T.remove = e => { e.dead = true; const i = foes.indexOf(e); if (i >= 0) foes.splice(i, 1); if (e.o) group.remove(e.o); };
    const face = T.face = (o, x, z, k) => { o.rotation.y += angle(Math.atan2(x - o.position.x, z - o.position.z) - o.rotation.y) * k; };
    const walk = T.walk = (e, dx, dz, sp, r, dt) => { const p = e.o.position, l = Math.hypot(dx, dz) || 1, a = e.turn > 0 ? e.side * 1.25 : 0, c = Math.cos(a), s = Math.sin(a), ux = dx / l, uz = dz / l, ox = p.x, oz = p.z; e.turn = (e.turn || 0) - dt; p.x += (ux * c - uz * s) * sp * dt; p.z += (ux * s + uz * c) * sp * dt; for (const f of foes) if (f !== e && f.ground) { const x = p.x - f.o.position.x, z = p.z - f.o.position.z, d = Math.hypot(x, z), m = (e.size + f.size) * .8; if (d < m && d > .01) { p.x += x / d * (m - d) * .3; p.z += z / d * (m - d) * .3; } } K.collide(p, r, 0); if (Math.hypot(p.x - ox, p.z - oz) < sp * dt * .35 && e.turn <= 0) { e.turn = rand(.5, 1.1); e.side = rand() < .5 ? -1 : 1; } };
    const damage = T.damage = (e, n, mine, crit, dir) => { if (e.dead || e.safe) return; e.hp -= n; e.jolt = .14; if (mine) { K.hitMark(crit, e.hp <= 0); K.gainUlt(n); } if (e.onHit) e.onHit(n, crit); if (e.hp <= 0) { if (e.counted) G().kills++; e.die(mine); } };
    // 플레이어 주변에서 엄폐물과 겹치지 않는 자리
    const spot = T.spot = (a, b) => { for (let i = 0; i < 20; i++) { const t = rand(6.28), d = rand(a, b), x = player.pos.x + Math.sin(t) * d, z = player.pos.z + Math.cos(t) * d; if (Math.abs(x) < R - 1 && Math.abs(z) < R - 1 && !boxes.some(q => x > q.min.x - 1.6 && x < q.max.x + 1.6 && z > q.min.z - 1.6 && z < q.max.z + 1.6)) return V3(x, 0, z); } return V3(rand(-4, 4), 0, -R + 3); };
    const dirt = T.dirt = (p, n = 5, s = 2, c = T.dust) => { for (let i = 0; i < n; i++) puff(V3(p.x + rand(-.5, .5) * s, .4, p.z + rand(-.5, .5) * s), s * rand(.5, .9), rand(.6, 1.1), c, 0, V3(rand(-2, 2), rand(2, 5), rand(-2, 2)), 2, .6); };
    const orb = T.orb = (p, v, color, dmg, home = 1) => { const o = glow(color, 1.5, 3.2); o.position.copy(p); group.add(o); orbs.push({ o, v, color, dmg, home, life: 5 }); };
    const steer = (e, to, max, k, dt) => { tmp.copy(to).sub(e.o.position); tmp.setLength(Math.min(tmp.length() * 1.4, max)); e.v.lerp(tmp, 1 - Math.exp(-k * dt)); e.o.position.addScaledVector(e.v, dt); for (const b of boxes) { tmp2.copy(e.o.position).clamp(b.min, b.max); const d = tmp2.distanceTo(e.o.position); if (d < 1.4) { tmp2.subVectors(e.o.position, tmp2).setY(0); if (tmp2.lengthSq() < .001) tmp2.set(rand(-1, 1), 0, rand(-1, 1)); e.o.position.addScaledVector(tmp2.normalize(), (1.4 - d) * .5); } } };
    const sees = p => K.sees(p);

    /* 왕개미 로봇: 땅을 뚫고 나와 달려와 문다 */
    T.ant = king => {
      const D = king ? WILD.kingAnt : WILD.ant, A = art.ant, s = (king ? 5.2 : rand(2.4, 2.8)) / A.size.y, o = new THREE.Group(), m = A.s.clone(), h = A.size.y * s; m.scale.setScalar(s); m.rotation.y = A.yaw; m.position.y = -A.min.y * s; o.add(m); const p = o.position.copy(spot(king ? 16 : 11, king ? 22 : 24)); p.y = -h * 1.4; o.rotation.y = Math.atan2(player.pos.x - p.x, player.pos.z - p.z); group.add(o);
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

    /* 꿀벌 로봇: 떼로 날며 침을 쏘거나 내리꽂힌다 */
    T.bee = (from) => {
      const A = art.bee, s = 1.9 / A.size.x, o = new THREE.Group(), m = A.s.clone(); m.scale.setScalar(s); m.rotation.y = A.yaw; o.add(m); const eye = glow(0xffa020, .8, 2.2); eye.position.set(0, .1, .9); o.add(eye); if (from) o.position.copy(from); else { const a = rand(6.28); o.position.set(Math.sin(a) * 36, rand(9, 15), Math.cos(a) * 36); } group.add(o);
      const e = add({ type: 'bee', o, hp: WILD.bee.hp, r: 1.05, counted: true, v: V3(), a: rand(6.28), rad: rand(8, 15), h: rand(2.8, 6), sp: rand(.4, .8) * (rand() < .5 ? -1 : 1), cd: rand(1.8, 4), stun: 0, dive: 0, burst: 0, ph: rand(6) });
      e.update = dt => {
        const p = o.position; e.stun -= dt; e.jolt = Math.max(0, (e.jolt || 0) - dt); e.a += e.sp * dt; eye.material.opacity = e.dive ? 1 : .6;
        if (e.stun > 0) { p.y = Math.max(1, p.y - dt * 2); o.rotation.z = rand(-.3, .3); }
        else if (e.dive > 0) { e.dive -= dt * PACE; if (e.dive > 1.1) { e.v.multiplyScalar(1 - 5 * dt); eye.scale.setScalar(1 + (1.6 - e.dive) * 4); e.aim = V3(player.pos.x, player.pos.y + 1, player.pos.z).sub(p).normalize(); } else { p.addScaledVector(e.aim, 21 * dt * PACE); if (!e.hitP && p.distanceTo(tmp.copy(player.pos).setY(player.pos.y + 1)) < 1.4) { e.hitP = true; hurt(WILD.bee.sting, p); sfx('zap', .5, 1.3, p); } if (p.y < .7 || boxes.some(b => b.containsPoint(p))) { e.dive = 0; p.y = Math.max(.8, p.y); spark(p, 10, 0xffc050, 6, .08, .4); } } if (e.dive <= 0) { e.dive = 0; eye.scale.setScalar(.8); e.cd = rand(2.2, 4); } }
        else {
          steer(e, tmp3.set(player.pos.x + Math.sin(e.a) * e.rad, e.h + Math.sin(time.value * 2.3 + e.ph) * .7, player.pos.z + Math.cos(e.a) * e.rad), 11, 2.4, dt); e.cd -= dt * PACE;
          if (e.cd < 0 && !G().over) { if (!sees(p)) e.cd = .5; else if (e.burst > 0 || rand() < .6) { if (!e.burst) e.burst = 3; e.burst--; e.cd = e.burst ? .17 : rand(2.4, 4.2); const to = V3(player.pos.x, player.pos.y + 1, player.pos.z).sub(p).normalize(); to.x += rand(-.03, .03); to.y += rand(-.03, .03); K.bolt(p.clone().addScaledVector(to, 1), to.multiplyScalar(24), WILD.bee.shot); sfx('rifle', .22, 1.6, p); } else { e.dive = 1.6; e.hitP = false; sfx('screech', .4, 1.7, p); } }
        }
        o.lookAt(player.pos.x, player.pos.y + 1.2, player.pos.z); o.rotateZ(e.jolt > 0 ? rand(-.3, .3) : clamp(-e.v.x * .03, -.4, .4)); e.c.copy(p);
      };
      e.die = () => { explode(e.c, 1.5, 0xffb030, rand() < .5); spark(e.c, 16, 0xffd060, 8, .1, .6); if (rand() < .16) K.drop(e.c); remove(e); }; return e;
    };

    /* 화산 호랑이: 바위 뒤에서 달려와 덮친다 */
    T.tiger = king => {
      const D = king ? WILD.kingTiger : WILD.tiger, A = art.tiger, s = (king ? 7.4 : rand(3.6, 4.1)) / A.size.x, o = new THREE.Group(), m = A.s.clone(), h = A.size.y * s; m.scale.setScalar(s); m.rotation.y = A.yaw; m.position.y = -A.min.y * s; o.add(m); const a = rand(-1.5, 1.5) + Math.PI, p = o.position.set(clamp(Math.sin(a) * R * 1.3, -R, R), 0, clamp(Math.cos(a) * R * 1.3, -R, R)); group.add(o);
      const size = king ? 2 : 1.1, e = add({ type: 'tiger', o, king, hp: D.hp, r: king ? 2.4 : 1.35, size, ground: true, counted: true, cd: rand(.4, 1.6), wind: 0, leap: 0, vy: 0, stun: 0, strafe: rand() < .5 ? -1 : 1 }); sfx('roar', king ? 1 : .35, king ? 1.3 : 2.2, p); dirt(p, 4, size * 2);
      e.update = dt => {
        const dx = player.pos.x - p.x, dz = player.pos.z - p.z, d = Math.hypot(dx, dz) || 1; e.stun -= dt; e.jolt = Math.max(0, (e.jolt || 0) - dt); o.rotation.z = e.stun > 0 && !e.leap ? Math.sin(time.value * 50) * .06 : 0;
        if (e.leap) { e.vy -= 20 * dt; p.y += e.vy * dt; p.x += e.lx * dt; p.z += e.lz * dt; o.rotation.x = -e.vy * .05; if (!e.hitP && d < size + 1.1 && Math.abs(player.pos.y - p.y) < h) { e.hitP = true; hurt(D.dmg, p); player.vel.x += dx / d * 9; player.vel.z += dz / d * 9; sfx('clang', .7, .7, p); } if (p.y <= 0) { p.y = 0; e.leap = 0; o.rotation.x = 0; K.collide(p, size * .8, 0); dirt(p, 3, size * 2); if (king) { shake(.4, p); sfx('step', 1, .8, p); } e.cd = rand(1.3, 2.4) * (king ? .8 : 1); e.back = rand(.5, 1); } }
        else if (e.stun <= 0) {
          if (e.wind > 0) { e.wind -= dt * PACE; m.position.y = -A.min.y * s - Math.min(.3, (.6 - e.wind) * .5) * size; if (e.wind <= 0) { m.position.y = -A.min.y * s; const t = clamp(d / 15, .4, .85); e.leap = 1; e.hitP = false; e.vy = 10 * t; e.lx = dx / t; e.lz = dz / t; const l = Math.hypot(e.lx, e.lz), c = 17 * PACE; if (l > c) { e.lx *= c / l; e.lz *= c / l; } } }
          else { e.cd -= dt * PACE; e.back = (e.back || 0) - dt; if (d < (king ? 14 : 10) && e.cd < 0 && sees(tmp3.set(p.x, 1.2, p.z))) { e.wind = king ? .7 : .55; sfx('roar', .45, king ? 1.5 : 2.4, p); } else { const f = e.back > 0 ? -.6 : d > 7 ? 1 : 0, st = d < 16 ? .8 * e.strafe : .15 * e.strafe; if (rand() < dt * .4) e.strafe *= -1; walk(e, dx / d * f - dz / d * st, dz / d * f + dx / d * st, D.speed * (e.jolt > 0 && !king ? .5 : 1), size * .8, dt); } }
          face(o, player.pos.x, player.pos.z, Math.min(1, dt * 7));
        }
        e.c.set(p.x, p.y + h * .52, p.z);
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
    const next = T.next = () => { S.wave++; S.busy = false; const w = T.WAVES[S.wave], c = Object.keys(T.CHECK).find(k => T.CHECK[k] === S.wave); if (c) K.checkpoint(c); if (w.title) notice(w.title, 2.4); w.run(); };
    T.reset = () => { for (const e of [...foes]) if (e !== T.chief.foe) remove(e); foes.length = 0; for (const b of orbs) group.remove(b.o); orbs.length = 0; S.pending = 0; S.on = S.busy = false; T.showCover(player.pos, 0); T.chief.reset(); };
    T.start = from => { T.reset(); S.wave = (T.CHECK[from] ?? 0) - 1; S.on = S.busy = true; after(1.4, next); };
    T.update = dt => {
      for (const e of [...foes]) if (!e.dead) e.update(dt);
      for (let i = orbs.length; i--;) { const b = orbs[i], p = b.o.position; b.life -= dt * PACE; tmp.set(player.pos.x - p.x, player.pos.y + 1 - p.y, player.pos.z - p.z); const d = tmp.length(); b.v.lerp(tmp.setLength(b.v.length()), 1 - Math.exp(-b.home * dt)); p.addScaledVector(b.v, dt * PACE); if (rand() < dt * 30) spark(p, 1, b.color, 1.4, .12, .45); if (d < 1) hurt(b.dmg, p.clone().sub(b.v)); if (d < 1 || b.life < 0 || p.y < .1 || boxes.some(q => q.containsPoint(p))) { puff(p, 1.8, .25, b.color, 1, null, 1.6, .9); spark(p, 14, b.color, 7, .1, .45); group.remove(b.o); b.o.material.dispose(); orbs.splice(i, 1); } }
      if (!S.on || S.busy || G().over) return; if (T.WAVES[S.wave].chief) { if (T.chief.dying > T.chief.end) { S.on = false; T.done(); } return; } if (T.alive() === 0) { S.busy = true; after(2.6, next); }
    };
    T.ambience = dt => { time.value += dt; for (const f of T.tick) f(dt, time.value); };
    let hot = false; const saved = new Map();
    T.thermal = on => { on = !!on; if (on === hot) return; hot = on; for (const m of thermals) { if (on) { saved.set(m, [m.emissiveIntensity, m.emissiveMap]); m.emissiveIntensity = 6; m.emissiveMap = null; } else { const s = saved.get(m); m.emissiveIntensity = s[0]; m.emissiveMap = s[1]; } m.needsUpdate = true; } };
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
  art.tiger = rig('tiger', 'float l=smoothstep(-.04,-.24,p.y),f=t*11.+ph+(p.x>0.?0.:2.6)+(p.z>0.?0.:.8);transformed.x+=l*sin(f)*.11;transformed.y+=l*max(0.,cos(f))*.05+sin(t*11.+ph)*.012;if(p.x<-.37)transformed=vec3(-.2,0.,0.);', .3);
  art.wyvern = rig('wyvern', WINGS('.07', '.75', '7.'), .45); art.dragon = rig('dragon', WINGS('.1', '.42*fl', '3.2') + 'transformed.z+=smoothstep(-.18,-.42,p.x)*sin(t*1.5+p.x*6.)*.04;', .34, [.75, .2, .05]);
  art.head = rig('head', null, .35); art.seg = rig('seg', 'float l=smoothstep(.2,.45,abs(p.z)),f=t*9.+ph*2.;transformed.y+=l*sin(f)*.06;transformed.x+=l*cos(f)*.08;', .3);
  for (const k in art) art[k].yaw = K.yaw[k] ?? -Math.PI / 2;

  const lump = (r, seed, sq = 1) => { let g = new THREE.IcosahedronGeometry(r, 5); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / r, y = P.getY(i) / r, z = P.getZ(i) / r, n = Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 + seed * 2) * .16 + Math.sin(z * 5.3 + seed * 3 + x * 4) * .09 + Math.sin(y * 11 + x * 9 + seed) * .035; const k = r * (1 + n); P.setXYZ(i, x * k, y * k * sq, z * k); } g.computeVertexNormals(); const u = new THREE.BufferAttribute(new Float32Array(P.count * 2), 2); g.setAttribute('uv', u); for (let i = 0; i < u.count; i++) u.setXY(i, (P.getX(i) + P.getZ(i) * .6) * .28, (P.getY(i) + P.getZ(i) * .4) * .28); return g; };
  const flat = (g, c) => { const n = g.index ? g.toNonIndexed() : g; return n; };
  const ground = (T, tex, color, hill, rough = .95) => { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8; tex.repeat.set(26, 26); const g = new THREE.PlaneGeometry(220, 220, 110, 110).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, hill(P.getX(i), P.getZ(i))); g.computeVertexNormals(); return T.put(g, std(color, rough, 0, { map: tex, bumpMap: tex, bumpScale: 3 }), 0, 0, 0, false); };
  // 떠다니는 빛 알갱이(반딧불, 불티)
  const motes = (T, n, color, size, vy, box, soft) => { const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([rand(-box, box), rand(0, 16), rand(-box, box)], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: time, map: { value: glowTex }, c: { value: new THREE.Color(color) } }, vertexShader: `uniform float t;varying float a;void main(){vec3 p=position;float h=fract(sin(p.x*12.9+p.z*7.7)*437.5);p.y=mod(p.y+t*${vy.toFixed(2)}*(.5+h),16.);p.x+=sin(t*(.3+h)+h*40.)*1.6;p.z+=cos(t*(.25+h)+h*60.)*1.6;a=(.35+.65*sin(t*(1.+h*2.)+h*50.))*smoothstep(0.,1.5,p.y)*smoothstep(16.,11.,p.y);vec4 q=viewMatrix*vec4(p,1.);gl_PointSize=min(${size.toFixed(2)}*520./-q.z,26.);gl_Position=projectionMatrix*q;}`, fragmentShader: 'uniform sampler2D map;uniform vec3 c;varying float a;void main(){gl_FragColor=vec4(c*max(a,0.)*texture2D(map,gl_PointCoord).a,1.);}' })); m.frustumCulled = false; T.group.add(m); };
  // 바닥에 깔리는 안개
  const mist = (T, n, color, op, r) => { for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.puffTex, color, transparent: true, depthWrite: false, opacity: op, rotation: rand(6) })), a = rand(6.28), d = rand(r * .5, r * 1.4), w = rand(12, 22); s.position.set(Math.sin(a) * d, rand(.6, 2.6), Math.cos(a) * d); s.scale.set(w, w * .45, 1); T.group.add(s); const x = s.position.x, q = rand(6); T.tick.push((dt, t) => s.position.x = x + Math.sin(t * .12 + q) * 5); } };

  /* ═════════ 2판 곶자왈 ═════════ */
  const J = makeStage(31); J.dust = 0x4a4636;
  J.trees = [[-10, -9], [10.5, -7], [-19, 4], [19, 5], [-11, 15], [11.5, 17], [-22, -17], [22, -17], [-24, 21], [24, 22]];
  {
    ground(J, K.tex.moss, 0xb9c4ae, (x, z) => { const d = Math.max(Math.abs(x), Math.abs(z)); return d < 33 ? 0 : Math.min(1, (d - 33) / 14) * (2.2 + Math.sin(x * .21) * 1.6 + Math.cos(z * .27 + x * .1) * 1.6); });
    // 나무: 아래 줄기는 실제로 몸을 가려 주는 엄폐물
    const src = models.tree.scene, tb = new THREE.Box3().setFromObject(src), th = tb.max.y - tb.min.y; let tg, tm; src.traverse(m => { if (m.isMesh) { m.updateWorldMatrix(true, false); tg = m.geometry.clone().applyMatrix4(m.matrixWorld); tm = m.material; } }); tm.side = THREE.DoubleSide; tm.emissive = new THREE.Color(0xffffff); tm.emissiveMap = tm.map; tm.emissiveIntensity = .3; lite(tm); tg.translate(-(tb.min.x + tb.max.x) / 2, -tb.min.y, -(tb.min.z + tb.max.z) / 2);
    const far = Array.from({ length: isTouch ? 10 : 26 }, (_, i) => { const n = isTouch ? 10 : 26, a = i / n * 6.283 + rand(-.08, .08), d = rand(38, 50); return [Math.sin(a) * d, -.6, Math.cos(a) * d, 0, rand(6), 0, rand(17, 24) / th]; });
    J.many(tg, tm, far, false); J.many(tg, tm, J.trees.map(([x, z], i) => [x, -K.tree.sink, z, 0, i * 1.7, 0, K.tree.height / th]));
    for (const [x, z] of J.trees) J.cover(x, z, 3.1, 9);
    // 이끼 낀 현무암
    const stone = std(0x8b9382, 1, 0, { map: K.tex.moss }), rocks = []; for (let i = 0; i < 46; i++) { const a = rand(6.28), d = rand(33, 46); rocks.push([Math.sin(a) * d, rand(0, .8), Math.cos(a) * d, rand(6), rand(6), 0, rand(.8, 2.6)]); } for (const [x, z, s] of [[-3, -8, .7], [15, -12, .9], [-14, -4, .8], [6, 10, .7], [-5, 20, .9], [25, -4, 1], [-27, 7, 1.1], [13, 24, .8]]) { rocks.push([x, .1, z, 0, rand(6), 0, s]); J.solid(x, 0, z, s * 1.6, s * .8, s * 1.6); } J.many(lump(1, 2, .8), stone, rocks);
    // 고사리와 덩굴
    const leaf = canvasTex(128, 256, g => { g.strokeStyle = '#7fb055'; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 256); g.lineTo(64, 6); g.stroke(); for (let y = 238; y > 8; y -= 9) { const k = Math.sin(Math.min(1, (256 - y) / 256 * 1.05 + .06) * Math.PI) ** .6, L = 60 * k; for (const s of [-1, 1]) { g.fillStyle = `hsl(${92 + rand(16)},${38 + rand(14)}%,${30 + rand(20)}%)`; g.beginPath(); g.moveTo(64, y + 4); g.quadraticCurveTo(64 + s * L * .55, y - 7, 64 + s * L, y - 13 * k); g.quadraticCurveTo(64 + s * L * .5, y + 5, 64, y + 4); g.fill(); } } });
    const frond = new THREE.PlaneGeometry(.52, 1.3, 1, 5).translate(0, .65, 0), F = frond.attributes.position; for (let i = 0; i < F.count; i++) { const v = F.getY(i) / 1.3; F.setY(i, Math.sin(v * 2.1) * .62); F.setZ(i, v * 1.05); } frond.computeVertexNormals(); const fern = mergeGeometries(Array.from({ length: 9 }, (_, i) => frond.clone().rotateY(i / 9 * 6.283 + i * .3)));
    const ferns = []; for (let i = 0; i < (isTouch ? 110 : 420); i++) { const x = rand(-44, 44), z = rand(-44, 44); if (Math.hypot(x, z - 15) < 3) continue; ferns.push([x, Math.max(Math.abs(x), Math.abs(z)) > 34 ? 1 : 0, z, 0, rand(6), 0, rand(.6, 1.35)]); } J.many(fern, std(0xffffff, .85, 0, { map: leaf, alphaTest: .45, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: leaf, emissiveIntensity: .1 }), ferns, false);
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
    cent.fin = { title: '마지막 한 발!', text: '저격총으로 지네장로의 머리 코어를 맞히세요', wait: 2.6, spots: [{ r: 2.8, at: () => cent.core }], wide: 19, blast: .35 + N * .13, begin() { ang = Math.atan2(p.x, p.z); if (Math.hypot(Math.sin(ang) * RING - player.pos.x, Math.cos(ang) * RING - player.pos.z) < 24) ang = Math.atan2(-player.pos.x, -player.pos.z); set('fin'); } };
    cent.move = dt => {
      const D = WILD.centipede, q = dt * PACE * (cent.rage ? 1.2 : 1), py = p.y; t += cent.stun > 0 ? 0 : q; mark.visible = false; let look = null;
      if (cent.dying) { p.y = damp(p.y, 1, 2, dt); head.rotation.z += dt * .5; }
      else if (st === 'off') { p.y = -14; }
      else if (st === 'fin') { p.y = damp(p.y, t < 1.1 ? -9 : 7.4 + Math.sin(t * 1.6) * .25, t < 1.1 ? 5 : 3, dt); if (t > .4) { p.x = damp(p.x, Math.sin(ang) * RING, 5, dt); p.z = damp(p.z, Math.cos(ang) * RING, 5, dt); } look = player.pos; if (t < 2 && rand() < dt * 30) J.dirt(p, 2, 3); if (rand() < dt * 6) spark(p, 8, 0xffb050, 7, .12, .6); }
      else if (st === 'intro') { p.set(Math.sin(t * 2) * 1.5, lerp(-14, 7, 1 - (1 - Math.min(1, t / 1.4)) ** 3), -RING); look = player.pos; if (t > 3) set('crawl', () => { spat = 0; }); }
      else if (st === 'crawl') { const dA = q * 13 / RING; ang += dA; const k = Math.min(1, t * 1.2); p.x = damp(p.x, Math.sin(ang) * RING, 5, dt); p.z = damp(p.z, Math.cos(ang) * RING, 5, dt); p.y = damp(p.y, 1.9 + Math.sin(t * 3) * .7, 3, dt); if (t > 1.3 + spat * 1.7 && spat < 2) { spat++; radio('spit'); spit(cent.rage ? 6 : 4); } if (t > 4.6 && k >= 1) { const c = seq++ % 3; if (c === 1) { set('rear'); radio('nova2'); } else { n = cent.rage ? 4 : 3; if (J.foes.filter(e => e.counted).length < 3) for (let i = 0; i < J.few(2); i++) after(i * .4, () => cent.alive && !cent.dying && (i % 2 ? J.bee() : J.ant(false))); set('dive'); } } }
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
  // 범위공격이 퍼지는 동안: 엄폐물 뒤가 아니면 계속 다친다
  function blastTick(T, C, dt, color, dps) {
    C.pulse = (C.pulse || 0) - dt; if (C.pulse < 0) { C.pulse = .16; const r = ring(V3(C.core.x, 1.2, C.core.z), 70, .8, color); r && light(C.core, 700, .2, color); for (let i = 0; i < 7; i++) { const a = rand(6.28), e = V3(C.core.x + Math.sin(a) * 45, rand(0, 3), C.core.z + Math.cos(a) * 45), h = K.trace(C.core, e.sub(C.core).normalize(), 60, true); K.arc(C.core, h.p, color, .12, .2); puff(h.p, 2.4, .4, color, 1, V3(0, 3, 0), 1.8, .8); } shake(.2); }
    const open = T.exposed(C.core); if (open) hurt(dps * dt, C.core); else if (!C.told) { C.told = true; notice('잘 숨었어요!', 1); after(6, () => C.told = false); }
  }
  const tmpQ = new THREE.Quaternion();
  J.WAVES = [
    { goal: '숲을 점령한 왕개미 로봇을 토벌하세요', title: '왕개미 로봇 출현', run() { radio('jungle'); for (let i = 0; i < J.few(5); i++) J.soon(2.4 + i * .7, () => J.ant()); } },
    { goal: '왕개미와 꿀벌 로봇을 토벌하세요', title: '꿀벌 로봇 편대 접근', run() { radio('bee'); for (let i = 0; i < J.few(6); i++) J.soon(1 + i * .5, () => J.bee()); for (let i = 0; i < J.few(4); i++) J.soon(4 + i, () => J.ant()); } },
    { goal: '여왕을 지키는 거대 왕개미를 쓰러뜨리세요', title: '거대 왕개미 출현', run() { radio('king'); J.soon(1.6, () => J.ant(true)); for (let i = 0; i < J.few(5); i++) J.soon(3 + i, () => J.ant()); for (let i = 0; i < J.few(5); i++) J.soon(5 + i * .6, () => J.bee()); } },
    { goal: '', chief: true, run() { after(1.2, () => cent.rise()); } },
  ];
  J.CHECK = { jungle: 0, jungle2: 2, centi: 3 }; J.done = () => K.travel('halla');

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
    drag.fin = { title: '마지막 두 발!', text: '저격총으로 드래곤의 양 날개 코어를 한 발씩 맞히세요', wait: 2, spots: [{ r: 2.8, at: wing(-1) }, { r: 2.8, at: wing(1) }], wide: 30, blast: 4.9, begin() { set('fin'); cool(); } };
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
    { goal: '산에서 내려오는 호랑이 군단을 막으세요', title: '호랑이 군단 출현', run() { radio('halla'); for (let i = 0; i < M.few(4); i++) M.soon(2.6 + i * 1.1, () => M.tiger()); } },
    { goal: '하늘에서 내려오는 드래곤 군단을 막으세요', title: '하늘에서 드래곤 군단 접근', run() { radio('wyvern'); for (let i = 0; i < M.few(5); i++) M.soon(1 + i * .8, () => M.wyvern()); for (let i = 0; i < M.few(2); i++) M.soon(5 + i * 1.4, () => M.tiger()); } },
    { goal: '산과 하늘, 양쪽을 모두 막으세요', title: '산군과 드래곤, 동시 습격', run() { radio('sangun'); M.soon(1.6, () => M.tiger(true)); for (let i = 0; i < M.few(3); i++) M.soon(4 + i * 1.4, () => M.tiger()); for (let i = 0; i < M.few(4); i++) M.soon(6 + i, () => M.wyvern()); } },
    { goal: '', chief: true, run() { after(1, () => drag.rise()); } },
  ];
  M.CHECK = { halla: 0, halla2: 2, dragon: 3 }; M.done = () => K.ending();
  J.spawn = { ant: J.ant, bee: J.bee }; M.spawn = { tiger: M.tiger, wyvern: M.wyvern }; J.reset(); M.reset();
  return { jungle: J, halla: M, art };
}
