// 레드라인의 부스터: F를 누르면 30초 동안 시속 300km까지. 다 쓰면 30초 쉬어야 다시 쓸 수 있다
import * as T from 'three';
const ON = 30, REST = 30, lerp = (a, b, k) => a + (b - a) * k;
// 불꽃 한 겹: 뒤로 갈수록 가늘어지는 껍질. 가장자리는 옅고 가운데가 밝다
const shell = (len, r, a, b, k) => {
  const P = []; for (let i = 0; i <= 14; i++) { const t = i / 14; P.push(new T.Vector2(Math.max(.001, r * (.62 + .75 * Math.sin(Math.min(1, t * 3.2) * 1.57) * .5) * (1 - t ** 1.7)), t * len)); }
  const g = new T.LatheGeometry(P, 18); g.rotateX(-Math.PI / 2);
  const m = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { t: { value: 0 }, p: { value: 0 }, a: { value: new T.Color(a) }, b: { value: new T.Color(b) }, k: { value: k }, l: { value: len } },
    vertexShader: 'uniform float t,p,l;varying float s;varying vec3 n,e;void main(){vec3 q=position;s=-q.z/l;float w=sin(s*17.-t*46.)*.10+sin(s*31.-t*71.)*.06;q.xy*=(1.+w*s*2.4)*(.55+.45*p);q.z*=p*(1.+.09*sin(t*53.)+.06*sin(t*91.));vec4 v=modelViewMatrix*vec4(q,1.);n=normalize(normalMatrix*normal);e=normalize(-v.xyz);gl_Position=projectionMatrix*v;}',
    fragmentShader: 'uniform vec3 a,b;uniform float t,p,k;varying float s;varying vec3 n,e;void main(){float c=pow(abs(dot(normalize(n),normalize(e))),1.6),d=.78+.22*sin(s*26.-t*60.);vec3 h=mix(a,b,smoothstep(.0,.75,s));gl_FragColor=vec4(h*k,c*d*pow(1.-s,1.5)*smoothstep(.02,.25,p));}'
  })); m.frustumCulled = false; m.renderOrder = 6; return m;
};
export class Boost {
  constructor(o) { this.o = o; this.$ = i => document.getElementById(i); this.on = this.cool = this.p = this.k = 0; }
  build() { // 배기구 두 개와 불꽃, 바닥에 비치는 빛
    const G = this.g = new T.Group(), metal = new T.MeshStandardMaterial({ color: '#b9bdc0', metalness: .9, roughness: .28 }), dark = new T.MeshBasicMaterial({ color: '#0b0b0c' }); this.F = [];
    for (const s of [-1, 1]) { const q = new T.Group(); q.position.set(s * .46, .33, -2.06); const c = new T.Mesh(new T.CylinderGeometry(.085, .075, .2, 18, 1, true).rotateX(Math.PI / 2), metal), d = new T.Mesh(new T.CircleGeometry(.074, 18).rotateY(Math.PI), dark); c.material.side = T.DoubleSide; d.position.z = -.05; q.add(c, d); for (const f of [shell(3.6, .26, '#ffb52e', '#ff4a00', 3.2), shell(2.3, .17, '#ffe9a8', '#ff9a1c', 3.4), shell(1.2, .12, '#dff1ff', '#5aa2ff', 5)]) { f.position.z = -.1; f.visible = false; q.add(f); this.F.push(f); } G.add(q); }
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,150,60,1)'); r.addColorStop(1, 'rgba(255,90,20,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    this.L = new T.Mesh(new T.PlaneGeometry(3.6, 6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); this.L.position.set(0, .07, -3.7); this.L.renderOrder = 5; G.add(this.L);
  }
  reset(me) { this.on = this.cool = this.p = this.k = 0; if (!me.c.boost) return this.ui(); if (!this.g) this.build(); me.g.add(this.g); this.flame(0); this.ui(); }
  press() {
    const { toast, sound, G } = this.o; if (this.on > 0) return toast(`부스터가 켜져 있어요! ${Math.ceil(this.on)}초 뒤에 꺼져요`, 1.6);
    if (this.cool > 0) return toast(`부스터가 쉬는 중이에요. ${Math.ceil(this.cool)}초 뒤에 다시 쓸 수 있어요`, 2); this.on = ON; G.shake = Math.max(G.shake || 0, .5); sound.ignite(); toast('부스터 온! 30초 동안 최고 시속 300km로 달려요', 2.4); this.ui();
  }
  top(c) { return this.on > 0 && c.boost ? c.boost : c.vmax; }
  step(dt, gas) {
    const { me, G, toast, sound } = this.o; if (!me?.c.boost) return; const run = G.mode == 'drive';
    if (run && this.on > 0) { this.on -= dt; if (this.on <= 0) { this.on = 0; this.cool = REST; toast('부스터 끝! 30초 쉬었다가 다시 쓸 수 있어요', 2.4); } } else if (run && this.cool > 0) { this.cool -= dt; if (this.cool <= 0) { this.cool = 0; toast('부스터 준비 완료!', 1.8); sound.pick(3); } }
    const f = run && this.on > 0 && gas > 0 ? 1 : 0; this.p = lerp(this.p, f, 1 - Math.exp(-dt * (f ? 9 : 14))); if (this.p < .01 && !f) this.p = 0; this.k = lerp(this.k, run && this.on > 0 ? 1 : 0, 1 - Math.exp(-dt * 2.5)); this.flame(this.p); sound.jet(this.p); this.ui();
  }
  flame(p) { const t = this.o.G.t || 0; for (const f of this.F) { f.visible = p > 0; f.material.uniforms.t.value = t; f.material.uniforms.p.value = p; } this.L.visible = p > 0; this.L.material.opacity = p * (.5 + .1 * Math.sin(t * 47)); }
  ui() { const s = this.on > 0 ? 'on' : this.cool > 0 ? 'cool' : '', w = this.on > 0 ? `${Math.ceil(this.on)}초 남음` : this.cool > 0 ? `${Math.ceil(this.cool)}초 뒤` : '부스터', v = this.on > 0 ? this.on / ON : this.cool > 0 ? 1 - this.cool / REST : 1, b = this.$('bst'), q = Math.round(v * 100); if (this.us != s) b.dataset.s = this.us = s; if (this.uw != w) this.$('bstT').textContent = this.uw = w; if (this.uq != q) { this.uq = q; b.style.setProperty('--q', q + '%'); } }
}
