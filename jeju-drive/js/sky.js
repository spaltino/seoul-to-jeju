// 하늘과 시간대. 공항에서는 오후, 이호테우에 닿을 무렵엔 노을빛이 된다
import * as T from 'three';
export const SUN = new T.Vector3(-.70, .50, .52).normalize(), HAZE = new T.Color('#cfe3ec'), ZEN = new T.Color('#1f6fc0');
export const NOISE = `float h21(vec2 p){p=mod(p,512.);p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.3;a*=.5;}return s;}`;
export const SKY = `vec3 skyCol(vec3 d,vec3 sun,vec3 haze,vec3 zen){float h=max(d.y,0.);float s=max(dot(d,sun),0.),lw=1.-smoothstep(.12,.5,sun.y);vec3 c=mix(haze,zen,pow(smoothstep(0.,.62,h),.62));c=mix(c,c*vec3(.86,.93,1.05),lw*(1.-s)*.5);c+=mix(vec3(1.,.72,.42),vec3(1.,.56,.24),lw)*(pow(s,6.)*(.16+.26*lw)+pow(s,60.)*(.25+.5*lw));return c;}`;
const KEYS = { coast: [ // 해 방위(북=0), 해 높이, 햇빛 색, 햇빛 세기, 안개색, 하늘색, 하늘빛 세기, 땅빛
  { a: 236, e: 34, c: '#ffe7c6', i: 3.5, h: '#cfe1ea', z: '#2470bd', s: .95, g: '#8a8460', o: .10 },
  { a: 264, e: 22, c: '#ffd49a', i: 4.3, h: '#ecd9b8', z: '#2f7cc4', s: .84, g: '#8c7d55', o: .62 },
  { a: 283, e: 13.5, c: '#ffb266', i: 4.9, h: '#f7c98c', z: '#2f72b8', s: .80, g: '#8a7048', o: 1 }],
  // 숲길: 달리는 서쪽 하늘에 해가 걸려 나무 사이로 빛이 들어온다
  wood: [
  { a: 246, e: 33, c: '#ffe9c4', i: 5.2, h: '#dfe8d2', z: '#3f86bd', s: .92, g: '#5d6a3a', o: .55 },
  { a: 255, e: 29, c: '#ffe0ae', i: 5.8, h: '#e8e6c2', z: '#4a8cba', s: .88, g: '#5b6636', o: .80 },
  { a: 263, e: 24, c: '#ffd394', i: 6.2, h: '#f2e2b4', z: '#4b88b2', s: .84, g: '#5c6232', o: 1 }],
  misty: [ // 사려니숲길: 옅은 안개가 낀 아침, 나무 사이로 드는 부드러운 빛
  { a: 246, e: 38, c: '#fff1d8', i: 4.3, h: '#dbe4d9', z: '#86a9b8', s: 1.55, g: '#59613f', o: .42 },
  { a: 255, e: 34, c: '#ffecca', i: 4.6, h: '#dfe6d6', z: '#8aabb4', s: 1.50, g: '#5a6240', o: .55 },
  { a: 263, e: 30, c: '#ffe6bb', i: 4.8, h: '#e4e7d2', z: '#8dabb0', s: 1.45, g: '#5c6340', o: .66 }],
  noon: [ // 애월: 구름 한 점 없는 한낮
  { a: 172, e: 47, c: '#fff6e4', i: 3.9, h: '#cfe9f2', z: '#1463bf', s: 1.05, g: '#8f8a68', o: .04 },
  { a: 206, e: 43, c: '#fff1d6', i: 4.0, h: '#d6ecf0', z: '#1668c2', s: 1.02, g: '#8f8a66', o: .10 }],
  dusk: [ // 신창: 바다로 지는 붉은 해
  { a: 268, e: 15, c: '#ffcb90', i: 4.6, h: '#f3d0a4', z: '#3a76b8', s: .98, g: '#8a7a58', o: .7 },
  { a: 279, e: 11, c: '#ffb070', i: 4.8, h: '#f5bb85', z: '#4172ae', s: .92, g: '#85705a', o: .9 },
  { a: 288, e: 7.5, c: '#ff9a58', i: 4.8, h: '#f3a475', z: '#4668a2', s: .92, g: '#7f6a5c', o: 1.05 }],
  winter: [ // 1100고지: 낮고 희미한 겨울 해
  { a: 150, e: 27, c: '#fff4e6', i: 3.0, h: '#dfe8ef', z: '#5f93c4', s: 1.15, g: '#aeb6be', o: .10 },
  { a: 178, e: 31, c: '#fff6ec', i: 2.8, h: '#e6edf2', z: '#6d9dc8', s: 1.22, g: '#bcc4cc', o: .12 }],
  green: [ // 516로 숲터널: 잎 사이로 드는 빛
  { a: 200, e: 50, c: '#fff3cf', i: 6.6, h: '#d2e6b0', z: '#3b86c4', s: 3.1, g: '#7d8a55', o: .40 },
  { a: 226, e: 38, c: '#ffe9ba', i: 4.6, h: '#d9e8e0', z: '#2c78c2', s: 1.05, g: '#7a7f50', o: .30 }],
  clear: [ // 산방산: 등 뒤에서 드는 늦은 오후 햇빛
  { a: 224, e: 30, c: '#ffeccb', i: 4.1, h: '#cfe4ee', z: '#1c69bd', s: .95, g: '#8c835c', o: .22 },
  { a: 240, e: 23, c: '#ffdca6', i: 4.5, h: '#e4e2cf', z: '#2470bf', s: .88, g: '#8c7d55', o: .5 }],
  spring: [ // 가시리: 연하고 따뜻한 봄빛
  { a: 214, e: 42, c: '#fff0d4', i: 3.8, h: '#e6eaee', z: '#4a90d2', s: 1.08, g: '#a39a58', o: .22 },
  { a: 236, e: 34, c: '#ffe6bd', i: 4.1, h: '#f0e6dc', z: '#5595d0', s: 1.02, g: '#a3954f', o: .45 }],
  dawn: [ // 성산: 달리는 동쪽에서 떠오르는 해
  { a: 101, e: 6, c: '#ffab6c', i: 4.0, h: '#f5bd93', z: '#4b6fab', s: .76, g: '#7d6650', o: 1.15 },
  { a: 105, e: 11, c: '#ffc27e', i: 4.7, h: '#f6d3a2', z: '#3c78b8', s: .82, g: '#8a7450', o: .95 },
  { a: 110, e: 18, c: '#ffd9a0', i: 4.6, h: '#ecdfc4', z: '#2f7cc6', s: .90, g: '#8c7d55', o: .6 }],
  coral: [ // 우도: 산호 모래에 부서지는 오전 빛
  { a: 120, e: 38, c: '#fff6e2', i: 4.0, h: '#d3eef2', z: '#1a78d0', s: 1.08, g: '#aaa480', o: .05 },
  { a: 165, e: 48, c: '#fff8ea', i: 4.1, h: '#d2eff0', z: '#1470cc', s: 1.10, g: '#aaa480', o: .04 }],
  barley: [ // 가파도: 바람 부는 봄날
  { a: 205, e: 44, c: '#fff4d8', i: 3.9, h: '#d9ecf0', z: '#3a90d8', s: 1.05, g: '#7f9450', o: .12 },
  { a: 228, e: 36, c: '#ffeec6', i: 4.1, h: '#e2ecdf', z: '#3f92d4', s: 1.02, g: '#849450', o: .28 }],
  rosy: [ // 비양도: 분홍으로 물드는 저녁
  { a: 262, e: 14, c: '#ffc4a4', i: 4.1, h: '#f2c8c4', z: '#5a78bc', s: 1.02, g: '#83706c', o: .7 },
  { a: 276, e: 9, c: '#ffa596', i: 4.2, h: '#f0adb4', z: '#5f6cb0', s: 1.0, g: '#7d6670', o: .9 }],
  garden: [ // 저지: 녹차밭을 비추는 맑은 오전
  { a: 128, e: 36, c: '#fff2d2', i: 4.1, h: '#d8e9e2', z: '#2a80c8', s: 1.02, g: '#76864a', o: .16 },
  { a: 150, e: 43, c: '#fff5de', i: 4.0, h: '#d8eae8', z: '#2478c6', s: 1.04, g: '#7f8850', o: .10 }],
  lagoon: [ // 함덕: 해변이 가장 환한 때
  { a: 178, e: 50, c: '#fff8ec', i: 4.0, h: '#cdf0f0', z: '#0f6fcf', s: 1.12, g: '#a8a27c', o: .03 },
  { a: 208, e: 44, c: '#fff3da', i: 4.0, h: '#d3f0ec', z: '#1474cc', s: 1.08, g: '#a8a078', o: .08 }],
  mistdawn: [ // 다랑쉬: 안개가 걷히는 새벽
  { a: 96, e: 9, c: '#ffd2b0', i: 3.0, h: '#dcd6dc', z: '#7c9cc4', s: 1.12, g: '#7c7a68', o: .5 },
  { a: 104, e: 17, c: '#ffe2bc', i: 3.8, h: '#e6ddd2', z: '#5f94c8', s: 1.08, g: '#868060', o: .45 }],
  sandy: [ // 표선: 흰 모래에 드는 늦은 오후
  { a: 232, e: 33, c: '#ffeccc', i: 4.0, h: '#dbe9ec', z: '#2c7cc8', s: 1.0, g: '#a89c78', o: .2 },
  { a: 246, e: 25, c: '#ffdcac', i: 4.4, h: '#ebe2cc', z: '#3480c4', s: .94, g: '#a8946c', o: .45 }],
  lowsun: [ // 위미: 낮게 드는 겨울 햇살
  { a: 206, e: 26, c: '#ffe8c6', i: 4.3, h: '#e2e6e6', z: '#3c82c4', s: 1.05, g: '#77724e', o: .34 },
  { a: 222, e: 20, c: '#ffdcae', i: 4.6, h: '#ecdfca', z: '#4484c0', s: 1.0, g: '#7a6e4c', o: .55 }],
  tropic: [ // 중문: 남쪽 바다의 뜨거운 낮
  { a: 190, e: 46, c: '#fff4da', i: 4.2, h: '#cfe8f2', z: '#0f5fc2', s: 1.04, g: '#8c8a60', o: .08 },
  { a: 222, e: 36, c: '#ffe9c0', i: 4.4, h: '#dbe8e6', z: '#1866c0', s: .98, g: '#8c8658', o: .26 }],
  amber: [ // 새별오름: 들판이 황금빛으로 타는 저녁
  { a: 246, e: 19, c: '#ffcf8e', i: 4.6, h: '#f0d6b0', z: '#3f7cbc', s: .92, g: '#8a7450', o: .7 },
  { a: 262, e: 12, c: '#ffb468', i: 4.9, h: '#f4bf8c', z: '#456fae', s: .90, g: '#86694c', o: .95 }],
  emerald: [ // 월정리: 맑은 오전
  { a: 138, e: 40, c: '#fff4de', i: 3.9, h: '#d4eef0', z: '#1a74c8', s: 1.06, g: '#a09a74', o: .06 },
  { a: 160, e: 46, c: '#fff6e6', i: 4.0, h: '#d2f0ee', z: '#1878cc', s: 1.08, g: '#a8a078', o: .04 }] };
// 하늘 사진과 안개 섞는 정도
export const PHOTO = { map: { value: null }, on: { value: 0 }, fog: { value: 0 } };
let K = KEYS.coast;
const A = new T.Color(), B = new T.Color(), mix = (o, x, y, t) => o.set(x).lerp(A.set(y), t);
export const DAY = { q: -1, gold: 0, light: new T.Color(), sky: new T.Color(), ground: new T.Color(), i: 3, s: 1, use(n) { K = KEYS[n]; this.n = n; this.wood = n == 'wood' || n == 'green' || n == 'misty'; PHOTO.fog.value = n == 'misty' ? 1 : 0; this.q = -1; },
  set(q) { q = Math.min(1, Math.max(0, q)); if (Math.abs(q - this.q) < 1e-5) return false; this.q = q; const k = q * (K.length - 1), n = Math.min(K.length - 2, k | 0), t = k - n, a = K[n], b = K[n + 1], L = (x, y) => x + (y - x) * t, az = L(a.a, b.a) * Math.PI / 180, el = L(a.e, b.e) * Math.PI / 180; SUN.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); mix(HAZE, a.h, b.h, t); mix(ZEN, a.z, b.z, t); mix(this.light, a.c, b.c, t); mix(this.ground, a.g, b.g, t); this.sky.copy(B.copy(ZEN)).lerp(HAZE, .55); if (this.wood) this.sky.lerp(A.set(this.n == 'misty' ? '#c3cbb4' : this.n == 'green' ? '#bfd57e' : '#c2bd86'), .72); this.i = L(a.i, b.i); this.s = L(a.s, b.s); this.gold = L(a.o, b.o); return true; } };
DAY.set(0);
// 실사 하늘 사진(Poly Haven, CC0). 사진 속 해를 게임의 해 자리에 맞춘다
export function sky() {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, haze: { value: HAZE }, zen: { value: ZEN }, t: { value: 0 }, ph: PHOTO.map, po: PHOTO.on, pf: PHOTO.fog }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 d;uniform vec3 sun,haze,zen;uniform float t,po,pf;uniform sampler2D ph;${NOISE}${SKY}void main(){vec3 v=normalize(d);vec3 c=skyCol(v,sun,haze,zen);float s=max(dot(v,sun),0.),lw=1.-smoothstep(.12,.5,sun.y);if(po>.5){float lk=1.-smoothstep(.30,.41,sun.y);vec3 ca=c,cb=c;if(lk>0.){vec3 c=ca;float e=asin(clamp(v.y,0.,1.)),az=atan(v.x,-v.z)-atan(sun.x,-sun.z);vec3 P=texture2D(ph,vec2(fract(.596+.42+az/6.28319),clamp(e/1.5708,.004,.996))).rgb;float l=dot(P,vec3(.3,.59,.11)),m=smoothstep(.42,.92,P.r/max(P.b,.02)),near=pow(s,5.);vec3 sh=mix(vec3(.50,.47,.56),vec3(.74,.50,.40),near),hi=mix(vec3(1.02,.84,.74),vec3(1.75,1.16,.66),near);c=mix(c,mix(sh,hi,smoothstep(.25,.95,l)),m*.82*(1.-exp(-v.y*13.)));cb=c;}if(lk<1.){vec3 c=ca;float se=asin(sun.y),e=asin(clamp(v.y,0.,1.)),q=e<se?e*.831/se:.831+(e-se)*.74/(1.5708-se),az=atan(v.x,-v.z)-atan(sun.x,-sun.z);vec3 P=texture2D(ph,vec2(fract(.596+az/6.28319),clamp(q/1.5708,.004,.996))).rgb;float l=dot(P,vec3(.3,.59,.11));P=P*1.18/(1.10-.80*l);P=mix(P,P*vec3(1.22,1.03,.78),lw*.8+(1.-smoothstep(.45,.62,sun.y))*.55);c=mix(P,c,max(.80*exp(-v.y*15.),pf*(.45+.5*exp(-v.y*3.))));c+=vec3(1.,.85,.6)*pow(s,40.)*.22;ca=c;}c=mix(ca,cb,lk);}else if(v.y>.012){vec2 p=v.xz/(v.y+.13)*1.05+t*.0025;float n=fbm(p*1.1+fbm(p*2.2)*.42);float k=smoothstep(.53,.80,n)*smoothstep(.012,.16,v.y);vec2 so=normalize(sun.xz)*.17;float l=fbm((p+so)*1.1+fbm((p+so)*2.2)*.42);float li=clamp((n-l)*3.6+.52,0.,1.);vec3 sh=mix(vec3(.66,.73,.82),vec3(.66,.56,.60),lw),hi=mix(vec3(1.16,1.09,.98),vec3(1.7,1.16,.72),lw);vec3 cc=mix(sh,hi,li)+vec3(1.,.62,.3)*pow(s,8.)*(.35+.7*lw)*(1.-k*.45);c=mix(c,cc,k*.9);float ci=fbm(v.xz/(v.y+.3)*vec2(1.2,4.6)+7.);c+=mix(vec3(.9,.95,1.),vec3(1.,.66,.42),lw)*smoothstep(.5,.85,ci)*.16*smoothstep(.1,.4,v.y)*(1.-k);}c+=mix(vec3(1.,.93,.8),vec3(1.,.74,.44),lw)*(smoothstep(.99935,.99975,s)*9.+pow(s,700.)*1.6);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const o = new T.Mesh(new T.SphereGeometry(1, 40, 24), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}
