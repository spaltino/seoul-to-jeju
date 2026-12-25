// 용암 거인: 용암 웅덩이에서 태어나 용암 덩이를 던지고 입으로 불을 뿜는 괴물 로봇
import * as THREE from 'three';

// ball: 용암 덩이(쏘면 공중에서 터진다), spit: 입에서 뿜는 불덩이 하나, burn: 불타는 바닥의 초당 피해
export const MAGMA = { hp: 520, hpEasy: 340, ball: 13, spit: 7, burn: 9, speed: 2.5 };

export function makeMagma(K, W) {
  const { V3, rand, clamp, damp, lerp, player, spark, puff, ring, light, explode, shake, sfx, glow, hurt, isTouch, PACE } = K, { time, std, art, magmaUniforms } = W, G = () => K.G(), D = MAGMA;
  const NOISE = 'float mh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5);}float mn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y),f.z);}';
  // 갈라진 틈으로 용암이 비치는 돌. heat가 0이면 식은 돌
  const crust = heat => { const m = std(0x4a4240, .92, .05, { flatShading: true }); m.onBeforeCompile = s => { s.uniforms.t = time; s.uniforms.heat = heat; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 mp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nmp=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 mp;uniform float t,heat;' + NOISE).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat a=abs(mn(mp*1.5+3.)-.5),b=abs(mn(mp*3.6)-.5),c=smoothstep(.035,.0,a)+smoothstep(.02,.0,b)*.4+smoothstep(.12,.0,a)*.12,pl=.7+.3*sin(t*3.+mp.y*2.);diffuseColor.rgb*=.75+mn(mp*7.)*.6;totalEmissiveRadiance+=vec3(1.7,.3,.03)*c*pl*heat;'); }; return m; };
  const plain = g => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.computeVertexNormals(); return g; };
  const chunk = (r, seed, sx = 1, sy = 1, sz = 1, det = 2) => { const g = new THREE.IcosahedronGeometry(r, det), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / r, y = P.getY(i) / r, z = P.getZ(i) / r, n = 1 + Math.sin(x * 4.1 + seed) * Math.cos(y * 3.7 + seed * 2) * .13 + Math.sin(z * 6.3 + seed * 3 + x * 5) * .09 + Math.sin((x + y + z) * 9 + seed) * .05; P.setXYZ(i, P.getX(i) * n * sx, P.getY(i) * n * sy, P.getZ(i) * n * sz); } return plain(g); };
  // 모델은 +x를 보고 있어 -90도 돌리고, 무릎까지 용암에 담근다
  const SIZE = 7, SINK = .27, bodies = [], body = () => { if (bodies.length) return bodies.pop(); const u = magmaUniforms(), m = art.magma.own(u); m.scale.setScalar(SIZE); m.rotation.y = -Math.PI / 2; m.position.y = SINK * SIZE; return { m, A: u.A.value, C: u.C.value, heat: u.heat }; };
  const lavaM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: time }, vertexShader: 'varying vec2 w,u;void main(){u=uv*2.-1.;vec4 q=modelMatrix*vec4(position,1.);w=q.xz;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: 'uniform float t;varying vec2 w,u;' + NOISE + 'void main(){float r=length(u)+mn(vec3(u*3.,t*.4))*.35-.17,n=mn(vec3(w*1.1,t*.5))*.6+mn(vec3(w*2.7,t*.8))*.4,c=smoothstep(.5,.12,abs(n-.5)*2.);vec3 k=mix(vec3(.12,.015,.01),vec3(1.7,.42,.05),c);k+=vec3(1.4,.3,.03)*smoothstep(.12,.0,abs(r-.82));gl_FragColor=vec4(k,smoothstep(.98,.86,r));}' });
  const disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), ballGeo = chunk(.62, 3, 1, 1, 1, 1), ballHeat = { value: 1.9 }, ballM = crust(ballHeat), markM = new THREE.MeshBasicMaterial({ map: K.ringTex, color: new THREE.Color(3, .5, .08), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });

  // 무대마다 하나씩 붙인다. 달리는 모노레일에서는 T.drift가 땅과 함께 뒤로 흘려보낸다
  return T => {
    const pools = Array.from({ length: isTouch ? 6 : 10 }, () => { const m = new THREE.Mesh(disc, lavaM); m.visible = false; T.group.add(m); return { m, life: 0, r: 1.9 }; });
    const pool = (x, z) => { const q = pools.reduce((a, b) => b.life < a.life ? b : a); q.life = 2.8; q.m.position.set(x, .06, z); q.m.visible = true; };
    const tmp = V3(), head = V3();
    T.lavaBall = (from, time0 = 1.5) => {
      const ride = !!T.drift, to = V3(player.pos.x + (ride ? 0 : player.vel.x * .4 + rand(-1.5, 1.5)), ride ? player.pos.y + .6 : .1, player.pos.z + (ride ? 0 : player.vel.z * .4 + rand(-1.5, 1.5))), g = 13, v = to.clone().sub(from).divideScalar(time0); v.y += g * time0 / 2; const o = new THREE.Group(), m = new THREE.Mesh(ballGeo, ballM), hal = glow(0xff7a20, 2.8, .8); o.add(m, hal); o.position.copy(from); T.group.add(o);
      let mark = null; if (!ride) { mark = new THREE.Mesh(disc, markM); mark.position.set(to.x, .08, to.z); T.group.add(mark); }
      const e = T.add({ type: 'lavaball', o, hp: 10, r: 1.05, counted: true, kids: true, air: true, t: 0, gone: () => mark && T.group.remove(mark) }); e.c.copy(from);
      e.update = dt => { const d = dt * PACE, p = o.position; e.t += d; v.y -= g * d; p.addScaledVector(v, d); m.rotation.x += d * 7; m.rotation.z += d * 5; e.c.copy(p); if (mark) mark.scale.setScalar(2.3 - .6 * Math.min(1, e.t / time0) + Math.sin(time.value * 14) * .08); if (rand() < dt * (isTouch ? 16 : 34)) { puff(p.clone(), 1, .5, 0xff6a20, 1, V3(0, 1, 0), 1.5, .8); spark(p, 1, 0xffa040, 2, .12, .5); }
        if (e.t >= time0) { explode(p.clone(), 2.4, 0xff6a20, false); shake(.3); if (Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 2.2 && player.pos.y - p.y < 1.4) hurt(D.ball, p); if (!ride) pool(p.x, p.z); T.remove(e); } };
      e.die = mine => { explode(p0(), 1.8, 0xff8a30, true); spark(o.position, 20, 0xffb050, 9, .13, .7); sfx('boom', .4, 1.7, o.position); if (T.onKill && mine) T.onKill(e); T.remove(e); }; const p0 = () => o.position.clone(); return e;
    };
    // at: 태어나는 자리 {x, y, z}
    T.magma = at => {
      const q = at || T.spot(13, 22), o = new THREE.Group(), b = new THREE.Group(), B = body(), { A, C, heat } = B; A.set(0, 0, 0, 0); C.set(0, 0, 0, 0); o.position.set(q.x, q.y || 0, q.z); T.group.add(o); o.add(b); b.add(B.m);
      const pud = new THREE.Mesh(disc, lavaM); pud.position.y = .07; o.add(pud); const core = glow(0xff5a14, 3, .45); core.position.set(0, 2.9, 1.7); b.add(core); const held = new THREE.Mesh(ballGeo, ballM); b.add(held); held.visible = false;
      const e = T.add({ type: 'magma', o, king: true, hp: G().mode === 'easy' ? D.hpEasy : D.hp, r: 2, size: 1.7, ground: true, counted: true, climb: 0, cd: 1, stun: 0, st: 'idle', t: 0, n: 0, open: 0, seq: rand() < .5 ? 0 : 1 }), p = o.position; b.position.y = -6.5; o.rotation.y = Math.atan2(player.pos.x - p.x, player.pos.z - p.z);
      sfx('boom', .8, .55, p); shake(.35, p); const at3 = (v, x, y, z) => v.set(x, y, z).applyQuaternion(o.quaternion).add(p).setY(p.y + b.position.y + y);
      e.hit = (ro, rd) => { let t = Infinity, crit = false; for (const [y, z, r, c, x = 0] of [[4.5, .85, .85, 1], [3, .2, 1.65, 0], [1.2, 0, 1.4, 0], [3.7, 0, 1.1, 0, -2.1], [3.7, 0, 1.1, 0, 2.1], [1.9, .2, .95, 0, -2.7], [1.9, .2, .95, 0, 2.7]]) { const h = K.sphereHit(ro, rd, at3(tmp, x, y, z), r); if (h < t) { t = h; crit = !!c || e.open > .4; } } return { t, crit }; };
      const go = s => { e.st = s; e.t = 0; e.n = 0; };
      e.update = dt => {
        const d = dt * PACE, dx = player.pos.x - p.x, dz = player.pos.z - p.z, L = Math.hypot(dx, dz) || 1, T0 = time.value; e.stun -= dt; e.jolt = Math.max(0, (e.jolt || 0) - dt); e.t += d; let ra = -.12 + Math.sin(T0 * 1.7) * .08, la = -.15 - Math.sin(T0 * 1.7 + 1) * .08, rf = -.3, lf = -.34, tilt = Math.sin(T0 * 1.3) * .04, op = .12 + .05 * Math.sin(T0 * 5), nod = 0;
        if (e.climb < 1) { // 웅덩이가 끓다가 두 팔을 치켜들며 솟아오른다
          e.climb += dt / 2.1; const k = clamp((e.climb - .3) / .7, 0, 1), s = 1 - (1 - k) ** 3; b.position.y = -6.5 * (1 - s); ra = la = -2.7 * Math.sin(Math.min(1, k * 1.15) * Math.PI); op = k; if (rand() < dt * (isTouch ? 26 : 50)) { const f = V3(p.x + rand(-2.2, 2.2), p.y + .3, p.z + rand(-2.2, 2.2)); spark(f, 3, 0xff8a30, 11, .17, .9, V3(0, 1, 0)); puff(f, 2.2, .8, rand() < .6 ? 0xff5a18 : 0x2a1b17, rand() < .6 ? 1 : 0, V3(0, 5, 0), 2, .7); } if (e.climb >= 1) { sfx('roar', 1.2, .55, p); shake(.55, p); light(at3(head, 0, 4, 2).clone(), 600, .4, 0xff6a20); ring(p, 7, .6, 0xff6a20); go('idle'); }
        } else if (e.st === 'idle') { e.cd -= d; if (!T.drift && L > 12 && e.stun <= 0) { T.walk(e, dx, dz, D.speed, 1.5, dt); tilt += Math.sin(T0 * 4) * .06; ra += Math.sin(T0 * 4) * .4; la -= Math.sin(T0 * 4) * .4; if (rand() < dt * 9) puff(V3(p.x + rand(-1.5, 1.5), .3, p.z + rand(-1.5, 1.5)), 1.4, .6, 0xff5a18, 1, V3(0, 2, 0), 1.6, .7); } if (e.cd < 0 && !G().over && e.stun <= 0) { go(e.seq++ % 2 ? 'spew' : 'throw'); sfx('roar', .6, .8, p); } }
        else if (e.st === 'throw') { // 뒤로 젖혔다가 용암 덩이를 내던진다
          const w = .85, k = e.t / w, max = T.drift ? 2 : 3; op = .7; held.visible = k < 1 && k > .15; held.scale.setScalar(clamp(k * 1.3, .1, 1.1)); ra = k < 1 ? lerp(-.3, -2.75, Math.min(1, k * 1.5)) : lerp(-2.75, -.5, Math.min(1, (k - 1) * 5)); rf = k < 1 ? -.9 : -.1; tilt = k < 1 ? -.16 * Math.min(1, k * 1.5) : .24;
          if (k >= 1 && !e.hot) { e.hot = true; T.lavaBall(held.getWorldPosition(V3()), T.drift ? 1.45 : clamp(L / 13, 1.15, 1.9)); sfx('launcher', .9, .6, p); } if (e.t > w + .35) { e.hot = false; e.t = 0; if (++e.n >= max) { go('idle'); e.cd = rand(1.6, 2.6); } } }
        else if (e.st === 'spew') { const w = .8; op = e.t < w ? e.t / w : 1; nod = e.t < w ? -.45 : .12; tilt = e.t < w ? -.12 : .12; at3(head, 0, 4.4, 2); if (e.t < w) { if (rand() < dt * 40) { const s = V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).setLength(rand(2, 3.5)).add(head); spark(s, 1, 0xffa040, .4, .16, .35, head.clone().sub(s).normalize().multiplyScalar(9)); } } else if (e.t > w + e.n * .13) { e.n++; const v = V3(player.pos.x + rand(-1.2, 1.2), player.pos.y + 1 + rand(-.3, .3), player.pos.z + rand(-1.2, 1.2)).sub(head).setLength(17); T.orb(head.clone(), v, 0xff6a20, D.spit, .05); puff(head.clone(), .7, .22, 0xff6a18, 1, v.clone().multiplyScalar(.4), 1.5, .45); if (e.n % 2) sfx('launcher', .35, 1.3, p); if (e.n >= (isTouch ? 5 : 7)) { go('idle'); e.cd = rand(1.8, 2.8); } } }
        const k = 1 - Math.exp(-13 * dt); A.y += (-ra - A.y) * k; A.x += (-la - A.x) * k; A.w += (-rf - A.w) * k; A.z += (-lf - A.z) * k; C.x = damp(C.x, tilt, 9, dt); C.y = Math.sin(T0 * 1.1) * .035 + (e.jolt > 0 ? rand(-.03, .03) : 0); C.z = damp(C.z, nod, 9, dt); e.open = damp(e.open, op, 11, dt); C.w = e.open;
        // 던질 용암 덩이는 오른손을 따라간다
        { const s1 = Math.sin(A.y), c1 = Math.cos(A.y), s2 = Math.sin(A.y + A.w), c2 = Math.cos(A.y + A.w); held.position.set(2.9, (.57 - .17 * c1 - .31 * c2) * SIZE, (.17 * s1 + .31 * s2) * SIZE); } if (e.st !== 'throw') held.visible = false;
        heat.value = 1 + e.open * 1.5 + .2 * Math.sin(T0 * 4) + (e.jolt > 0 ? .8 : 0); core.scale.setScalar(2 + e.open * 1.7 + Math.sin(T0 * 6) * .2); const ps = 3.1 * Math.min(1, e.climb * 3.5) + Math.sin(T0 * 2) * .1; pud.scale.set(ps, 1, ps);
        T.face(o, player.pos.x, player.pos.z, Math.min(1, dt * 4)); if (e.climb >= 1 && rand() < dt * (isTouch ? 3 : 7)) { const s = rand() < .5 ? 1 : -1; at3(tmp, s * .75, 5.2, -1.6); puff(tmp.clone(), 1, 1.1, rand() < .3 ? 0xff5a18 : 0x2a201d, 0, V3(0, 3, 0), 2.4, .5); }
        e.c.set(p.x, p.y + b.position.y + 3.2, p.z); if (T.drift) T.drift(e, dt);
      };
      e.die = mine => { const c = e.c.clone(); explode(c, 5, 0xff6a20); for (let i = 0; i < 5; i++) K.after(.12 * i, () => explode(c.clone().add(V3(rand(-1.8, 1.8), rand(-2, 1.8), rand(-1.8, 1.8))), rand(1.8, 3), 0xff7a28, i % 2 === 0)); spark(c, 70, 0xffa040, 13, .18, 1.2); if (T.shards) T.shards(c, 9); else for (let i = 0; i < 6; i++) puff(c.clone().add(V3(rand(-2, 2), rand(-2, 1), rand(-2, 2))), 2.6, 1.4, 0x2a1b17, 0, V3(rand(-4, 4), rand(1, 5), rand(-4, 4)), 2, .7); shake(.6, c); sfx('roar', .9, .45, c); if (!T.drift) { pool(p.x, p.z); K.drop(c); } if (T.onKill && mine) T.onKill(e); T.remove(e); };
      e.gone = () => { b.remove(B.m); bodies.push(B); }; return e;
    };
    return {
      update(dt) { let on = null; for (const q of pools) { if (q.life <= 0) continue; q.life -= dt; if (q.life <= 0) { q.m.visible = false; continue; } const s = q.r * 1.15 * Math.min(1, q.life * 2.5, (2.8 - q.life) * 6 + .3); q.m.scale.set(s, 1, s); if (rand() < dt * 5) puff(V3(q.m.position.x + rand(-1, 1), .4, q.m.position.z + rand(-1, 1)), 1.2, .6, 0xff6a20, 1, V3(0, 3, 0), 1.7, .8); if (Math.hypot(player.pos.x - q.m.position.x, player.pos.z - q.m.position.z) < q.r && player.pos.y < .5) on = q.m.position; } if (on) hurt(D.burn * dt, on); },
      clear() { for (const q of pools) { q.life = 0; q.m.visible = false; } },
    };
  };
}
