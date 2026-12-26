// 화면 마무리: 햇살 안개, 빛줄기, 구석 그늘, 배경 흐림, 번짐, 색감을 한 번에 입힌다
import * as T from 'three';
import { FullScreenQuad } from '../vendor/postprocessing/Pass.js';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', HF = T.HalfFloatType;
const quad = (fs, un, o = {}) => new FullScreenQuad(new T.ShaderMaterial({ uniforms: un, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false, ...o }));
const DEP = 'uniform sampler2D dep;uniform vec2 nf;float Z(vec2 p){float z=texture2D(dep,p).r;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}', HASH = 'float h1(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';
export class Post {
  constructor(R, S, cam, o) {
    Object.assign(this, { R, S, cam, lo: o.lo, rays: true });
    const v = x => ({ value: x }), n = this.lo ? 4 : 6; this.rt = new T.WebGLRenderTarget(4, 4, { type: HF, samples: this.lo ? 2 : 4 }); this.rt.depthTexture = new T.DepthTexture(4, 4);
    const mk = () => new T.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false }); this.ha = mk(); this.dn = Array.from({ length: n }, mk); this.up = Array.from({ length: n - 1 }, mk);
    const U = this.U = { col: v(this.rt.texture), dep: v(this.rt.depthTexture), ha: v(this.ha.texture), blo: v(this.up[0].texture), nf: v(new T.Vector2()), sp: v(new T.Vector3()), px: v(new T.Vector2()), pi: v(new T.Matrix4()), vi: v(new T.Matrix4()), sun: v(o.sun), haze: v(o.haze), zen: v(o.zen), sunC: v(new T.Color(1, .72, .42)), fog: v(.00042), ray: v(1), gold: v(0), spd: v(0), foc: v(6), dof: v(1), t: v(0), ex: v(1.1), re: v(0) };
    // 반 크기: 빨강 = 구석 그늘, 초록 = 해에서 뻗는 빛줄기
    this.qHa = quad(`${DEP}${HASH}varying vec2 u;uniform vec3 sp;uniform mat4 pi;uniform vec2 px;vec3 P(vec2 p){p=(floor(p/px)+.5)*px;vec4 c=pi*vec4(p*2.-1.,1.,1.);vec3 d=c.xyz/c.w;return d/-d.z*Z(p);}
void main(){float j=h1(gl_FragCoord.xy),ao=1.,ray=0.;${this.lo ? '' : `float z=Z(u);if(z<140.){vec3 p=P(u),n=normalize(cross(dFdx(p),dFdy(p)));float o=0.,rad=min(.9/z,.16);for(int i=0;i<9;i++){float r=(float(i)+.6)/9.,a=(float(i)+j)*2.39996;vec2 q=u+vec2(cos(a),sin(a)*1.7)*r*rad;vec3 v=P(q)-p;float L=dot(v,v);o+=max(dot(v,n)-.02-.0015*z,0.)/(L+.06)*smoothstep(2.6,.3,L);}ao=1.-clamp(o/9.*1.25,0.,.86);ao=mix(ao,1.,smoothstep(60.,140.,z));}`}
if(sp.z>0.){vec2 v=(sp.xy-u)/${this.lo ? '10.' : '20.'}*.92,p=u+v*j;float k=1.;for(int i=0;i<${this.lo ? 10 : 20};i++){float m=smoothstep(900.,4000.,Z(p))*exp(-length((p-sp.xy)*vec2(1.7,1.))*3.6);ray+=m*k;k*=${this.lo ? '.93' : '.965'};p+=v;}ray*=sp.z/${this.lo ? '6.5' : '13.'};}gl_FragColor=vec4(ao,ray,0.,1.);}`, U);
    this.uD = { s: v(null), px: v(new T.Vector2()), th: v(0) }; this.qD = quad('varying vec2 u;uniform sampler2D s;uniform vec2 px;uniform float th;vec3 f(vec2 o){vec3 c=min(texture2D(s,u+o*px).rgb,vec3(14.));if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th+1.6,l);}return c;}void main(){gl_FragColor=vec4((f(vec2(0.))*4.+f(vec2(-1.,-1.))+f(vec2(1.,-1.))+f(vec2(-1.,1.))+f(vec2(1.,1.)))/8.,1.);}', this.uD);
    this.uU = { s: v(null), a: v(null), px: v(new T.Vector2()) }; this.qU = quad('varying vec2 u;uniform sampler2D s,a;uniform vec2 px;vec3 f(vec2 o){return texture2D(s,u+o*px).rgb;}void main(){vec3 c=f(vec2(-2.,0.))+f(vec2(2.,0.))+f(vec2(0.,2.))+f(vec2(0.,-2.))+(f(vec2(-1.,1.))+f(vec2(1.,1.))+f(vec2(-1.,-1.))+f(vec2(1.,-1.)))*2.;gl_FragColor=vec4(c/12.*.95+texture2D(a,u).rgb,1.);}', this.uU);
    this.qF = quad(`${DEP}${HASH}${o.SKY}varying vec2 u;uniform sampler2D col,ha,blo;uniform vec3 sp,sun,haze,zen,sunC;uniform vec2 px;uniform mat4 pi,vi;uniform float fog,gold,spd,foc,dof,t,ray,re;
vec3 air(vec3 c,vec3 d,float z){if(z>15000.)return c;float g=max(dot(d,sun),0.),L=z*length(d.xz)*.0+z;float f=1.-exp(-pow(L*fog,.92)*(1.+gold*1.2*pow(g,4.)));f*=mix(1.,.55,smoothstep(.02,.35,d.y));vec3 h=normalize(vec3(d.x,.015,d.z));vec3 k=skyCol(h,sun,haze,zen);k=mix(k,k*vec3(.80,.90,1.04),(1.-g)*.35);k+=sunC*pow(g,7.)*.55*gold;return mix(c,k,clamp(f,0.,.94));}
void main(){vec4 q=pi*vec4(u*2.-1.,1.,1.);vec3 d=normalize((vi*vec4(normalize(q.xyz/q.w),0.)).xyz);vec2 c0=u-.5;float z=Z(u),R=dot(c0,c0);vec3 c;
${this.lo ? 'c=air(texture2D(col,u).rgb,d,z);' : `float co=max(smoothstep(foc*4.5,foc*44.,z)*.62*dof,z<foc*.42?clamp(1.-z/(foc*.42),0.,1.)*1.6*dof:0.);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
if(co>.03||spd>.01){float n=0.,a=j*6.28;c=vec3(0.);for(int i=0;i<14;i++){float r=sqrt((float(i)+.5)/14.);a+=2.39996;vec2 p=u+vec2(cos(a),sin(a))*r*co*px*5.6-c0*(float(i)/14.)*spd*R*.075;float y=Z(p),w=(y<z*.72&&z>foc)?.03:1.;c+=min(texture2D(col,p).rgb,vec3(9.))*w;n+=w;}c/=n;}else c=texture2D(col,u).rgb;
vec2 hp=px*2.;float ao=0.,aw=0.;for(int i=0;i<4;i++){vec2 o=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.)*hp*.8;float w=1./(.02+abs(Z(u+o)-z)/z);ao+=texture2D(ha,u+o).r*w;aw+=w;}ao/=aw;c*=mix(vec3(ao),vec3(1.),vec3(.10,.05,.02)*(1.-ao));c=air(c,d,z);`}
c+=sunC*texture2D(ha,u).g*(.10+.30*gold)*ray*(1.-re*.5*smoothstep(.7,1.1,gold));c+=texture2D(blo,u).rgb*.085;gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
vec3 k=gl_FragColor.rgb;float l=dot(k,vec3(.3,.59,.11));k=mix(vec3(l),k,mix(1.2,1.04,re));k=mix(k,k*k*(3.-2.*k),mix(.22,.12,re));k=mix(k,pow(k,vec3(.9)),re*.6);k*=mix(vec3(.965,.985,1.03),vec3(1.03,1.,.95),smoothstep(.1,.8,l));k*=1.-R*mix(.42,.62,gold)*(1.-.45*re);k+=(h1(gl_FragCoord.xy+t)-.5)/160.;gl_FragColor=vec4(k,1.);}`, U, { toneMapped: true });
    this.v = new T.Vector3(); this.f = new T.Vector3();
  }
  size(w, h, pr) { const W = Math.max(8, Math.round(w * pr)), H = Math.max(8, Math.round(h * pr)); this.rt.setSize(W, H); this.ha.setSize(W >> 1, H >> 1); this.dn.forEach((r, i) => r.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1))); this.up.forEach((r, i) => r.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1))); this.U.px.value.set(1 / W, 1 / H); }
  // 마무리 셰이더도 그릴 자리에 맞춰 미리 만든다 (그래픽카드가 없으면 이 넷에만 17초가 걸린다)
  compile() { const { R, cam } = this; for (const [q, t] of [[this.qHa, this.ha], [this.qD, this.dn[0]], [this.qU, this.up[0]], [this.qF, null]]) { R.setRenderTarget(t); R.compile(q._mesh, cam); } R.setRenderTarget(null); }
  render(o) {
    const { R, S, cam, U } = this; cam.updateMatrixWorld(); U.nf.value.set(cam.near, cam.far); U.pi.value.copy(cam.projectionMatrixInverse); U.vi.value.copy(cam.matrixWorld); U.gold.value = o.gold; U.spd.value = o.spd; U.foc.value = o.foc; U.dof.value = o.dof; U.t.value = o.t % 7 * 61;
    this.v.copy(cam.position).addScaledVector(U.sun.value, 4000).project(cam); const fr = cam.getWorldDirection(this.f).dot(U.sun.value); U.sp.value.set(this.v.x * .5 + .5, this.v.y * .5 + .5, Math.min(1, Math.max(0, fr * 2.4 - .7)));
    R.setRenderTarget(this.rt); R.clear(); R.render(S, cam); const auto = R.info.autoReset; R.info.autoReset = false;
    R.setRenderTarget(this.ha); this.qHa.render(R); let s = this.rt; this.dn.forEach((r, i) => { this.uD.s.value = s.texture; this.uD.px.value.set(1 / s.width, 1 / s.height); this.uD.th.value = i ? 0 : .95; R.setRenderTarget(r); this.qD.render(R); s = r; });
    for (let i = this.up.length - 1; i >= 0; i--) { this.uU.s.value = s.texture; this.uU.a.value = this.dn[i].texture; this.uU.px.value.set(.5 / s.width, .5 / s.height); R.setRenderTarget(this.up[i]); this.qU.render(R); s = this.up[i]; }
    R.setRenderTarget(null); this.qF.render(R); R.info.autoReset = auto;
  }
}
