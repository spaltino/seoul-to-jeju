// 건물: 창 안쪽의 깊이와 유리 반사, 비 얼룩, 현무암 벽, 기와를 화면에서 계산한다. 두 지도가 같은 재질을 나눠 쓴다
import * as T from 'three';
import { clamp, rng, whole } from './map.js?v=190';
import { HAZE, ZEN, NOISE, PHOTO } from './sky.js?v=190';
import * as X from './tex.js?v=190';
import { COLS, ROWS } from './names.js?v=190';

// 벽 종류
export const STUCCO = 0, APT = 1, GLASS = 2, STONE = 3, SHOP = 4, BRICK = 5, HALL = 6, GATE = 7, DINER = 8;
const px = (a, n, srgb) => { const t = new T.DataTexture(a, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
// 현무암을 쌓은 벽 한 장(3.2m): 알파에 높이
function* basalt(n) {
  const R = rng(41), gx = 8, gy = 11, C = []; for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) C.push([(i + .5 + (j % 2) * .5 + (R() - .5) * .55) / gx, (j + .5 + (R() - .5) * .5) / gy, 34 + R() * 46, R() * 10 - 4]);
  const H = new Float32Array(n * n), a = new Uint8Array(n * n * 4), b = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (!x) yield; const u = x / n, v = y / n, cj = v * gy | 0; let d1 = 9, d2 = 9, c = null; for (let j = cj - 2; j <= cj + 2; j++) for (let i = 0; i < gx; i++) { const q = C[((j + gy) % gy) * gx + i]; let dx = Math.abs(u - q[0]) % 1, dy = Math.abs(v - q[1]); if (dx > .5) dx = 1 - dx; if (dy > .5) dy = 1 - dy; const d = Math.hypot(dx * gx * .82, dy * gy); if (d < d1) { d2 = d1; d1 = d; c = q; } else if (d < d2) d2 = d; } const e = clamp((d2 - d1) * 3.2, 0, 1), pit = R() < .06 ? -.22 * R() : 0, h = Math.sqrt(e) * .85 + (R() - .5) * .07 + pit, k = y * n + x; H[k] = h; const l = e < .14 ? 20 + e * 90 : c[2] * (.72 + .42 * h) + (R() - .5) * 12 + pit * 90; a[k * 4] = clamp(l + c[3] * .7, 6, 255); a[k * 4 + 1] = clamp(l + c[3] * .2, 6, 255); a[k * 4 + 2] = clamp(l - c[3] * .4, 6, 255); a[k * 4 + 3] = clamp(h * 255, 0, 255); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (!x) yield; const at = (i, j) => H[((j + n) % n) * n + (i + n) % n], k = (y * n + x) * 4, dx = (at(x - 1, y) - at(x + 1, y)) * 1.6, dy = (at(x, y - 1) - at(x, y + 1)) * 1.6, l = Math.hypot(dx, dy, 1); b[k] = 128 + dx / l * 127; b[k + 1] = 128 + dy / l * 127; b[k + 2] = 128 + 127 / l; b[k + 3] = 255; }
  return [px(a, n, 1), px(b, n)];
}
const SA = { value: null }, HEAD = `varying vec3 rp,rn;uniform sampler2D sa;uniform vec3 hz,zn;vec3 bE,bN;float bR;${NOISE}`;
const VTX = (s, a, b) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 rp,rn;${a}`).replace('#include <project_vertex>', `#include <project_vertex>\nrp=(modelMatrix*vec4(transformed,1.)).xyz;rn=mat3(modelMatrix)*normal;${b}`); };
const FRG = (s, head, body) => { s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}${head}`).replace('#include <color_fragment>', `#include <color_fragment>\nbE=bN=vec3(0.);bR=.88;{${body}}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=bR;').replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(bN,0.)).xyz);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=bE;'); };

const WALL_H = `varying vec2 bU;varying vec4 bS;uniform sampler2D bs,bsN,ph;uniform float po;
float bx(vec2 q,vec2 h,vec2 w){vec2 s=smoothstep(-w,w,h-abs(q));return s.x*s.y;}
float ln(float x,float h,float w){return smoothstep(h+w,h-w,abs(x));}
vec3 skyR(vec3 r){vec3 c=mix(hz,zn,pow(smoothstep(0.,.62,max(r.y,0.)),.6));if(po>.5){vec3 P=texture2D(ph,vec2(fract(atan(r.x,-r.z)/6.28319+.3),clamp(asin(clamp(r.y,0.,1.))/1.5708,.004,.996))).rgb;c=mix(c,hz*1.25,smoothstep(.62,.98,P.r/max(P.b,.02))*.8);}
float k=.07+.10*vn(vec2(atan(r.x,-r.z)*7.,3.))+.05*vn(vec2(atan(r.x,-r.z)*31.,9.));return mix(hz*vec3(.13,.145,.12),c,smoothstep(k-.012,k+.012,r.y));}`;
const WALL = `vec3 N=normalize(rn),D=normalize(rp-cameraPosition),Tn=normalize(vec3(N.z,0.,-N.x));float st=floor(bS.z+.5),sd=bS.x,fl=bS.y,sp=0.;if(st>5.5){sp=st;st=4.;}vec2 bm=vec2(bS.w,3.),w=max(fwidth(bU),vec2(1e-4)),wm=w*bm;float fa=smoothstep(.10,.34,max(w.x,w.y));
vec3 V=vec3(dot(D,Tn),D.y,max(-dot(D,N),.06));V.xy+=vec2(1e-4);vec2 id=floor(bU),p=(fract(bU)-.5)*bm;float h=h21(id+sd*37.),h2=h21(id.yx*1.7+sd*11.+5.),h3=h21(vec2(sd*91.,7.));
vec2 wp=vec2(dot(rp,Tn),rp.y);float ga=texture2D(sa,wp*.35).a,sk=vn(vec2(wp.x*1.9,rp.y*.18)),lg=vn(wp*.32+3.),sm2=vn(wp*vec2(5.,.5));vec3 wc=diffuseColor.rgb;
if(st>2.5&&st<3.5){vec4 t=texture2D(bs,wp/2.7);wc=t.rgb*(.75+.5*ga)*(.85+.3*lg)*1.25;vec2 n=texture2D(bsN,wp/2.7).xy*2.-1.;bN=(Tn*n.x+vec3(0.,n.y,0.))*1.1*(1.-fa);bR=.95;}
else if(st>4.5){vec2 b=wp/vec2(.21,.07);b.x+=.5*mod(floor(b.y),2.);vec2 bw=fwidth(b),bf=abs(fract(b)-.5);float bd=1.-smoothstep(.25,.9,max(bw.x,bw.y)),mo=max(smoothstep(.5-.045-bw.x,.5-.02+bw.x,bf.x),smoothstep(.5-.10-bw.y,.5-.05+bw.y,bf.y)),v=h21(floor(b));wc*=mix(1.,.70+.55*v,bd*.8);wc=mix(wc,vec3(.36,.34,.31),mo*bd*.75+(1.-bd)*.18);wc*=.80+.35*ga;bR=.9;}
else if(st>1.5&&st<2.5){wc=mix(vec3(.30,.32,.34),wc*.6,h3);bR=.45;}
else{wc*=(.80+.32*ga)*(.86+.24*lg);if(h3>.62&&fl>1.5){vec2 g=abs(fract(wp/vec2(1.2,.6))-.5)*vec2(1.2,.6);float gw=max(wm.x,wm.y);wc*=1.-.38*(1.-fa)*max(smoothstep(.6-.012-gw,.6,g.x),smoothstep(.3-.012-gw,.3,g.y));}}
float gr=1.;if(st<3.5||st>4.5){gr=mix(.55,1.,smoothstep(-.02,.22,bU.y+lg*.08));float tp=smoothstep(abs(fl)-.35,abs(fl)+.30,bU.y);wc=mix(wc,wc*vec3(.50,.47,.42),smoothstep(.42,.85,sk)*(.30+.45*tp)*step(st,1.5)+smoothstep(.5,.9,sk)*.25*step(4.5,st));wc=mix(wc,wc*vec3(.62,.64,.52),(1.-smoothstep(.0,.30,bU.y))*.5*lg);}
vec2 c=vec2(0.,.1),hs=vec2(.88,.66);float has=step(-.5,id.y)*step(id.y,fl-.5),rc=.14,door=0.;
if(st<.5){if(h<.16){hs=vec2(.38,.30);c.y=.42;}else if(h>.93)has=0.;}
else if(st<1.5){hs=mod(id.x+floor(h3*2.),2.)<.5?vec2(min(1.38,bm.x*.5-.12),1.02):vec2(.72,.62);c.y=hs.y>.9?-.10:.18;}
else if(st<2.5){hs=vec2(bm.x*.5,1.5);c.y=0.;rc=.05;}
else if(st<3.5){hs=vec2(.72,.52);c.y=-.05;rc=.22;if(id.x>.5&&id.x<1.5){hs=vec2(.52,1.04);c.y=-.46;door=1.;}else if(h>.85)has=0.;}
else if(st<4.5){hs=vec2(bm.x*.5-.14,1.24);c.y=-.18;rc=.16;if(sp>5.5){hs=vec2(bm.x*.5-(sp<6.5?.03:.05),sp<6.5?1.36:1.42);c.y=sp<6.5?.04:0.;rc=sp<6.5?.10:.14;}}
else{hs=h<.2?vec2(.40,.32):vec2(.98,.62);c.y=h<.2?.45:.16;if(h>.95)has=0.;}
if((st<.5||st>4.5)&&fl>.5&&id.y>-.5&&id.y<.5&&h21(vec2(id.x+floor(N.x*5.),sd*53.+floor(N.z*5.)))<.22){hs=vec2(.62,1.10);c=vec2(0.,-.38);has=1.;door=1.;}
vec2 pc=p-c,q=pc+V.xy/V.z*rc;float op=bx(pc,hs,wm)*has,in2=bx(q,hs,wm*1.2),gw=max(wm.x,wm.y);
// 창틀
float fw=st>3.5&&st<4.5?.05:st>1.5&&st<2.5?.03:.055,mu=0.;vec2 gh=hs-fw;
if(st<.5||st>4.5)mu=ln(q.x,.032,gw);else if(st<1.5)mu=hs.x>1.?max(ln(abs(q.x)-hs.x*.34,.032,gw),ln(q.y+.32,.022,gw)):ln(q.x,.032,gw);else if(st<2.5)mu=max(ln(abs(q.x)-bm.x*.25+.0,.024,gw),max(ln(q.y+.55,.024,gw),ln(q.x,.024,gw)*0.));else if(st<3.5)mu=door>.5?max(ln(q.x,.03,gw),ln(q.y+.25,.03,gw)):max(ln(q.x,.03,gw),ln(q.y,.018,gw)*step(.5,h3));else mu=sp>5.5&&sp<6.5?max(ln(q.x,.03,gw),ln(q.y+.62,.022,gw)):max(max(ln(abs(q.x)-hs.x*.36,.03,gw),ln(q.y-.72,.025,gw)),sp>6.5&&sp<7.5?ln(q.x,.03,gw)*step(q.y,.72):0.);
float gl=bx(q,gh,wm*1.2)*(1.-mu)*op,pn=0.;if(st>1.5&&st<2.5){pn=smoothstep(-.55+gw,-.55-gw,q.y);}
vec3 fc=st>3.5&&st<4.5||st>1.5&&st<2.5?vec3(.075,.078,.082):st>2.5&&st<3.5?vec3(.16,.085,.045):h3<.5?vec3(.62,.62,.60):vec3(.11,.11,.115);
if(sp>5.5&&sp<7.5)fc=vec3(.46,.48,.49);
// 창 안: 커튼과 방
float sh=step(3.5,st)*step(st,4.5),dp=mix(3.2,5.,sh);vec3 hb=vec3(bm.x*.5,1.42,dp);if(sp>5.5){dp=sp<7.5?9.:6.;hb=vec3(60.,1.42,dp);}vec2 ro=q+c,tt=(sign(V.xy)*hb.xy-ro)/V.xy;float tz=dp/V.z,t=min(min(tt.x,tt.y),tz);vec3 hi=vec3(ro,0.)+V*t,rm;float bk=step(tz-1e-4,t),sd2=step(tt.x-1e-4,t)*(1.-bk);
if(sh<.5){vec3 tn=mix(vec3(.55,.50,.42),vec3(.42,.47,.50),h2);rm=bk>.5?tn*(.55+.45*step(.35,abs(hi.x-(h-.5)*1.4))):sd2>.5?tn*.8:V.y<0.?vec3(.20,.13,.08):vec3(.60);rm*=mix(1.,.28,hi.z/dp)*.30;
if(h>.80)rm=rm*3.2*vec3(1.25,1.,.68);vec2 qc=q+V.xy/V.z*.14;float cu=smoothstep(hs.x*(.18+.75*h2)-.02,hs.x*(.18+.75*h2)+.02,abs(qc.x));if(h2<.22)cu=smoothstep(.0,.04,qc.y+hs.y*(h*2.-.9));vec3 cc=mix(vec3(.62,.59,.53),h3<.4?vec3(.42,.36,.30):vec3(.50,.55,.58),h)*(h2<.22?.75+.25*smoothstep(.2,.5,abs(fract(qc.y*18.)-.5)):.66+.34*sin(qc.x*30.+3.*sin(qc.y*1.5)));if(door<.5)rm=mix(rm,cc*.42,cu*(st>1.5&&st<2.5?.55:.9));}
else if(sp>5.5){float hx=hi.x+(id.x+.5)*bm.x;bool bg=sp>7.5;
if(t==tt.y){if(V.y>0.){float lp=step(abs(fract(hi.z/1.8)-.5),.09)*step(abs(fract(hx/2.4)-.5),.36);rm=(bg?vec3(.20,.14,.10):vec3(.50))+lp*(bg?vec3(1.6,1.2,.7):vec3(2.6,2.6,2.4));}else rm=(bg?vec3(.34,.25,.18):vec3(.44,.43,.41))*(.82+.18*step(.03,fract(hx/1.2))*step(.03,fract(hi.z/1.2)))+.12*step(abs(fract(hx/2.4)-.5),.3);}
else{rm=bg?vec3(.52,.36,.24):vec3(.50,.51,.50);if(bg){if(abs(hi.y-.45)<.36&&fract(hx/2.6)<.88)rm=mix(vec3(.95,.62,.32),vec3(.75,.24,.16),step(.6,h21(floor(vec2(hx*5.,hi.y*7.)))));else if(hi.y<-.35)rm=vec3(.40,.12,.19);}else{if(abs(hi.y-.62)<.2&&fract(hx/7.)<.45)rm=vec3(.05,.17,.38);else if(abs(hi.y-.62)<.2&&fract(hx/7.)<.52)rm=vec3(.80,.60,.08);else if(fract(hx/3.5)>.93)rm*=.6;}}
rm*=mix(.85,.45,hi.z/dp);if(bg){float tq=1.25/V.z;vec3 cq=vec3(ro,0.)+V*tq;if(tq<t){float X=(fract((cq.x+(id.x+.5)*bm.x)/2.1)-.5)*2.1,Y=cq.y+1.42;if(abs(abs(X)-.86)<.11&&Y<1.12)rm=vec3(.46,.13,.21)*(.75+.35*smoothstep(.3,1.1,Y));else if(abs(X)<.52&&abs(Y-.74)<.03)rm=vec3(.50,.34,.20);else if(abs(X)<.04&&Y<.74)rm=vec3(.08);else if(abs(X)<.012&&Y>2.2)rm=vec3(.03);else if(Y>1.98&&Y<2.2&&abs(X)<.05+(2.2-Y)*.75)rm=vec3(.16,.13,.11);else rm+=vec3(1.,.66,.30)*.9*exp(-length(vec2(X,(Y-1.95)*1.4))*7.);}}else{for(int i=1;i>=0;i--){float zz=1.8+float(i)*3.2,tq=zz/V.z;vec3 cq=vec3(ro,0.)+V*tq;if(tq<t&&id.y<.5){float X=cq.x+(id.x+.5)*bm.x,ce=floor(X/1.25),hh=h21(vec2(ce+float(i)*17.,floor(sd*97.)+3.));if(hh<.46){vec2 pp=vec2((fract(X/1.25)-.5)*1.25-(hh-.23)*.7,cq.y+1.42);float HH=1.52+hh*.5,hd=length((pp-vec2(0.,HH-.13))*vec2(1.,.80))-.092,py=pp.y/HH,ax=abs(pp.x),wd=mix(.135,.19,smoothstep(.5,.76,py))*sqrt(clamp((.855-py)/.07,0.,1.)),lg=abs(ax-.072)-mix(.045,.07,py*2.),am=abs(ax-mix(.24,.20,smoothstep(.5,.8,py)))-.036;vec3 cl=mix(vec3(.10,.12,.17),vec3(.42,.38,.34),h21(vec2(ce,5.)));if(h21(vec2(ce,9.))<.3)cl=vec3(.42,.12,.10);float sf=.62+.42*sqrt(clamp(1.-ax*ax/.06,0.,1.));if(hd<0.)rm=(pp.y>HH-.10||ax>.068?vec3(.06,.045,.04):vec3(.46,.33,.26))*sf;else if(ax<.04&&py>.8&&py<.88)rm=vec3(.38,.27,.21);else if(py>.47&&ax<wd)rm=cl*sf;else if(py>.44&&py<.80&&am<0.)rm=(py<.48?vec3(.44,.31,.24):cl*.8)*sf;else if(py<.5&&py>.03&&lg<0.)rm=vec3(.10,.11,.15)*sf;else if(py<=.03&&lg<.02)rm=vec3(.05);else if(hh<.2&&abs(pp.x-.42)<.17&&pp.y<.62)rm=vec3(.13,.22,.30);}}}}rm*=bg?vec3(.95,.86,.72):vec3(.80,.80,.76);}
else{float vr=floor(h3*3.);vec3 wt=vr<.5?vec3(.62,.44,.28):vr<1.5?vec3(.80,.80,.76):vec3(.50,.50,.44);vec2 sc=vec2(hi.x/.17,(hi.y+1.42)/.36);vec2 si=floor(sc),sf=fract(sc);float ih=h21(si+sd*7.);vec3 it=mix(vec3(.42,.17,.10),mix(vec3(.20,.27,.20),vec3(.62,.54,.38),h21(si+3.)),step(.30,ih))*(.35+.7*h21(si+9.));float im=bk*step(.10,sf.x)*step(sf.x,.92)*step(sf.y,.40+.42*ih)*step(si.y,5.5)*step(vr<1.5&&vr>.5?0.:.9,abs(hi.x));
if(t==tt.y){if(V.y>0.){float lp=step(abs(fract(hi.z/1.3)-.5),.10)*step(abs(fract(hi.x/1.7)-.5),.32);rm=wt*.55+lp*vec3(3.4,3.1,2.5);}else rm=mix(vec3(.30,.20,.12),vec3(.40,.39,.37),step(.5,vr))*(.8+.2*step(.06,fract(hi.x*2.)))*.8;}else{rm=wt*.62;if(bk>.5)rm*=mix(1.,.45,step(vr<1.5&&vr>.5?0.:.9,abs(hi.x))*step(si.y,5.5)*step(sf.y,.93));rm=mix(rm,it*.8,im);rm*=.7+.3*smoothstep(-1.4,1.,hi.y);}
float tc=1.7/V.z;vec3 cq=vec3(ro,0.)+V*tc;if(tc<t&&cq.y<-.52&&abs(cq.x-(h-.5)*1.2)<1.05){rm=mix(vec3(.34,.21,.12),vec3(.55,.54,.5),step(1.5,vr))*(cq.y>-.60?1.25:.62+.18*step(.05,fract(cq.x*2.5)));}rm*=vec3(1.05,.92,.74)*mix(.62,.30,hi.z/dp);
if(abs(q.y+.62)<.05&&abs(q.x)<hs.x*.33)rm=mix(rm,vec3(.7),.5);}
if(sp>6.5&&sp<7.5&&abs(q.y+.30)<.045&&fract(q.x*3.2)<.72)rm=mix(rm,vec3(.75),.55);
vec3 Nw=normalize(N+Tn*(h-.5)*.05+vec3(0.,(h2-.5)*.04,0.)+vec3(vn(wp*1.6)-.5,vn(wp*1.6+9.)-.5,0.)*.018),Rr=reflect(D,Nw);float F=mix(st>1.5&&st<2.5?.34:sp>5.5&&sp<6.5?.36:sh>.5?.07:.13,1.,pow(1.-clamp(-dot(D,Nw),0.,1.),4.5));vec3 gc=rm*mix(vec3(dot(hz,vec3(.33))),hz,.5)*vec3(.93,.96,.94)*(1.-F)+skyR(Rr)*F;
// 창턱과 흘러내린 때
float sl=0.;if(st<1.5||st>2.5&&st<3.5||st>4.5){sl=bx(pc+vec2(0.,hs.y+.05),vec2(hs.x+.09,.05),wm)*has*(1.-door);float ud=-pc.y-hs.y-.1;wc*=1.-.42*has*(1.-door)*smoothstep(0.,.02,ud)*exp(-max(ud,0.)*1.9)*smoothstep(hs.x+.12,hs.x-.05,abs(pc.x))*(.25+1.1*sm2);wc*=1.-.45*has*(1.-door)*smoothstep(0.,.01,ud)*smoothstep(.10,.0,ud)*step(abs(pc.x),hs.x+.09);wc=mix(wc,st>2.5&&st<3.5?vec3(.30,.29,.28):vec3(.52,.51,.48),sl);bN*=1.-max(sl,op);}
if(st>.5&&st<1.5){float sb=ln(p.y+1.42,.08,gw);wc*=1.+.10*sb-.25*ln(p.y+1.54,.03,gw);}
vec3 o=wc*gr;vec3 jm=(st>1.5&&st<2.5||st>3.5&&st<4.5?fc:wc*.52);jm*=q.y>hs.y?.55:1.;o=mix(o,jm,op*(1.-in2));o=mix(o,fc,op*in2*(1.-gl));vec3 pf=fc*1.5+vec3(.03);float g2=gl*(1.-pn);o=mix(o,pf,gl*pn);if(door>.5&&q.y<-.25){o=mix(o,fc*1.3,gl);g2=0.;}
o=mix(o,vec3(0.),g2);bE=gc*g2;bR=mix(bR,.07,g2);
// 멀리서는 평균값으로
float cv=clamp(4.*hs.x*hs.y/(bm.x*3.),0.,.85)*step(-.02,bU.y)*step(bU.y,fl);if(st>1.5&&st<2.5)cv=.62;vec3 fg=(sp>5.5&&sp<7.5?vec3(.20,.21,.21):st>3.5&&st<4.5?vec3(.42,.34,.24):vec3(.085,.09,.092))*hz*(1.-F)+skyR(Rr)*F*.9;o=mix(o,wc*gr*(1.-cv)+fc*.0,fa);bE=mix(bE,fg*cv,fa);bR=mix(bR,.6,fa);diffuseColor.rgb=o;`;

const FLAT = `vec3 N=normalize(rn);vec2 q=mix(vec2(rp.x+rp.z*.8,rp.y),rp.xz,step(.6,abs(N.y)));float a=texture2D(sa,q*.33).a,b=vn(q*.45),d=vn(vec2(q.x*2.1,q.y*.35)),u=step(.6,N.y);diffuseColor.rgb*=(.76+.38*a)*(.80+.34*b);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.52,.49,.43),mix(smoothstep(.45,.85,d)*.55,smoothstep(.55,.80,b)*.55,u));bR=mix(.82,.7,u);`;
const TILE_H = 'varying vec2 bU;';
const TILE = `vec2 u=bU/vec2(.27,.34),w=fwidth(u);float f=1.-smoothstep(.22,.75,max(w.x,w.y)),x=fract(u.x)-.5,y=fract(u.y),v=h21(floor(u)),a=texture2D(sa,bU*.4).a,b=vn(bU*.5+rp.xz*.1),e=smoothstep(.0,.05+w.y,y)*smoothstep(1.,.96-w.y,y);vec3 X1=dFdx(rp),Y1=dFdy(rp);vec2 du=dFdx(bU),dv=dFdy(bU);vec3 Tt=normalize((X1*dv.y-Y1*du.y)*sign(du.x*dv.y-dv.x*du.y)+1e-6),Bt=normalize(cross(normalize(rn),Tt));if(dot(Bt,vec3(0.,1.,0.))<0.)Bt=-Bt;bN=(Tt*sin(x*6.28319)*.75-Bt*smoothstep(.72,1.,y)*.35)*f;
diffuseColor.rgb*=mix(.86,(.72+.36*v)*mix(.45,1.,e)*(.70+.42*cos(x*6.28319)*.5+.21),f)*(.78+.36*a);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.095,.075),smoothstep(.55,.88,b)*.42);bR=.72;`;

let BS, once; export const stones = function* (lo) { BS ||= yield* basalt(lo ? 256 : 512); }; // mats보다 먼저 부르면 끊어 가며 만든다
export const mats = lo => once ||= (() => {
  const n = lo ? 256 : 512, [bs, bsN] = BS ||= whole(basalt(n)), g = new Uint8Array(4 * 4 * 4).fill(128), v = x => ({ value: x }), st = X.signs(lo); SA.value ||= px(g, 4);
  const mk = (key, o, uni, vh, vb, fh, fb) => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .88, envMapIntensity: .55, ...o }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { sa: SA, hz: v(HAZE), zn: v(ZEN) }, uni); VTX(s, vh, vb); FRG(s, fh, fb); }; m.customProgramCacheKey = () => key; return m; };
  return { wall: mk('건물벽', {}, { bs: v(bs), bsN: v(bsN), ph: PHOTO.map, po: PHOTO.on }, 'attribute vec2 bu;attribute vec4 bs;varying vec2 bU;varying vec4 bS;', 'bU=bu;bS=bs;', WALL_H, WALL), flat: mk('건물판', {}, {}, '', '', '', FLAT), tile: mk('기와', {}, {}, 'attribute vec2 bu;varying vec2 bU;', 'bU=bu;', TILE_H, TILE),
    sign: new T.MeshStandardMaterial({ map: st, roughness: .42, color: 0xd8d8d8, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: .12, envMapIntensity: .6 }) };
})();
// 실사 소재를 받으면 벽의 결을 사진으로 바꾼다
export const photo = re => { if (re) SA.value = re.sand; };

const col = new T.Color(), RGB = new Map(), rgb = h => { let c = RGB.get(h); if (!c) { col.set(h); RGB.set(h, c = [col.r, col.g, col.b]); } return c; };
const WHITE = ['#e9e5da', '#ddd6c8', '#cfccc4', '#e4d9c4', '#c9cdcc', '#d8c6ae', '#b3b1ab', '#e6e6e2'], BRICKS = ['#8c4632', '#9d5a3e', '#6f4136', '#b08a68', '#7a6a5c'], TILES = ['#a4502c', '#3d5a70', '#4a665a', '#55524e', '#8a3d2c', '#6a5648'], CLOTH = ['#a5493a', '#35645f', '#b88a3a', '#3d4a5e', '#6d6a62'], ROOF = ['#5f8069', '#5f8069', '#9c9a93', '#8d8f8e', '#7d6f62'];

// 건물을 모으는 통. 다 모으면 재질마다 한 덩어리로 낸다
export class Bricks {
  constructor(R, lo) { this.R = R; this.lo = lo; this.w = { P: [], N: [], U: [], S: [], K: [], I: [] }; this.f = { P: [], N: [], K: [] }; this.t = { P: [], N: [], U: [], K: [] }; this.s = { P: [], N: [], U: [], I: [] }; }
  // 꼭짓점 목록에서 바깥을 보는 벽 자리들
  edges(p) { let A = 0; const n = p.length; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } const o = []; for (let i = 0; i < n; i++) { let a = p[i], b = p[(i + 1) % n]; if (A > 0) [a, b] = [b, a]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue; const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L; o.push({ a, b, L, tx, tz, nx: -tz, nz: tx, mx: (a[0] + b[0]) / 2, mz: (a[1] + b[1]) / 2 }); } o.ar = Math.abs(A) / 2; return o; }
  // 벽 한 면. 창 줄은 땅(y)에서부터 센다
  wall(e, y, y0, y1, st, tint, fl, seed, z = 0, x0 = 0, x1 = e.L, bay = 3.2) { const { P, N, U, S, K, I } = this.w, q = P.length / 3, L = x1 - x0, u = Math.max(1, Math.round(L / bay)), c = rgb(tint), at = (x, Y) => P.push(e.a[0] + e.tx * x + e.nx * z, Y, e.a[1] + e.tz * x + e.nz * z); at(x0, y0); at(x1, y0); at(x1, y1); at(x0, y1); for (let i = 0; i < 4; i++) { N.push(e.nx, 0, e.nz); K.push(c[0], c[1], c[2]); S.push(seed, fl, st, L / u); } const v0 = (y0 - y) / 3, v1 = (y1 - y) / 3; U.push(0, v0, u, v0, u, v1, 0, v1); I.push(q, q + 1, q + 2, q, q + 2, q + 3); }
  tri(B, a, b, c, n, k) { B.P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { B.N.push(n[0], n[1], n[2]); B.K.push(k[0], k[1], k[2]); } }
  // 벽을 기준으로 놓는 상자: x는 벽 가운데서 옆으로, z는 바깥으로
  box(e, x, y, z, w, h, d, tint, no = '') { const k = rgb(tint), F = this.f, p = (i, j, l) => { const X = x + i * w / 2, Z = z + l * d / 2; return [e.mx + e.tx * X + e.nx * Z, y + j * h / 2, e.mz + e.tz * X + e.nz * Z]; }, q = (a, b, c, g, n) => { this.tri(F, a, b, c, n, k); this.tri(F, a, c, g, n, k); }, t = [e.tx, 0, e.tz], n = [e.nx, 0, e.nz], m = v => v.map(a => -a); q(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), n); if (!no.includes('b')) q(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), m(n)); q(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), t); q(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), m(t)); q(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), [0, 1, 0]); if (!no.includes('d')) q(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), [0, -1, 0]); }
  drum(e, x, y, z, r, h, tint) { const k = rgb(tint), n = this.lo ? 8 : 12, c = (i, Y) => { const a = i / n * 6.28319; return [e.mx + e.tx * x + e.nx * z + Math.cos(a) * r, Y, e.mz + e.tz * x + e.nz * z + Math.sin(a) * r]; }; for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.28319, N = [Math.cos(a), 0, Math.sin(a)], A = c(i, y), B = c(i + 1, y), C = c(i + 1, y + h), D = c(i, y + h), O = [e.mx + e.tx * x + e.nx * z, y + h + r * .22, e.mz + e.tz * x + e.nz * z]; this.tri(this.f, A, C, B, N, k); this.tri(this.f, A, D, C, N, k); this.tri(this.f, D, O, C, [N[0] * .25, .97, N[2] * .25], k); } }
  sign(e, x, y, z, w, h, i) { const { P, N, U, I } = this.s, q = P.length / 3, at = (a, b) => { const X = x + a * w / 2; P.push(e.mx + e.tx * X + e.nx * z, y + b * h / 2, e.mz + e.tz * X + e.nz * z); N.push(e.nx, 0, e.nz); U.push(((a + 1) / 2 * .996 + .002 + i % COLS) / COLS, 1 - ((i / COLS | 0) + 1 - (b + 1) / 2 * .98 - .01) / ROWS); }; at(-1, -1); at(1, -1); at(1, 1); at(-1, 1); I.push(q, q + 1, q + 2, q, q + 2, q + 3); }
  // 기와나 강판을 얹은 낮은 집
  house(p, y) {
    const R = this.R, E = this.edges(p), sd = R(), st = R() < .55 ? STONE : STUCCO, t = st == STONE ? '#ffffff' : WHITE[R() * 5 | 0]; for (const e of E) this.wall(e, y, y - 1, y + 2.7, st, t, 1, sd);
    const w = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), d = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]), l = w > d, i = l ? 0 : 1, L = Math.max(w, d), ax = [(p[i + 1][0] - p[i][0]) / L, (p[i + 1][1] - p[i][1]) / L], bx = [-ax[1], ax[0]], cx = (p[0][0] + p[2][0]) / 2, cz = (p[0][1] + p[2][1]) / 2, a = L / 2 + .55, b = Math.min(w, d) / 2 + .55, h = Math.min(1.9, b * .42), r = Math.max(.1, a - b * .9), Y = y + 2.62, k = rgb(TILES[R() * TILES.length | 0]), at = (u, v, s) => [cx + ax[0] * u + bx[0] * s, Y + v, cz + ax[1] * u + bx[1] * s];
    const V = [at(-a, 0, b), at(a, 0, b), at(r, h, 0), at(-r, h, 0), at(a, 0, -b), at(-a, 0, -b)], sl = Math.hypot(b, h), s2 = Math.hypot(a - r, h), f = (I, U) => { let [q, m, o] = I.map(i => V[i]); const n = new T.Vector3(m[0] - q[0], m[1] - q[1], m[2] - q[2]).cross(new T.Vector3(o[0] - q[0], o[1] - q[1], o[2] - q[2])).normalize(); if (n.y < 0) { n.negate(); [m, o] = [o, m]; U = [U[0], U[2], U[1]]; } this.tri(this.t, q, m, o, [n.x, n.y, n.z], k); for (const u of U) this.t.U.push(u[0], u[1]); };
    f([0, 1, 2], [[-a, 0], [a, 0], [r, sl]]); f([0, 2, 3], [[-a, 0], [r, sl], [-r, sl]]); f([4, 5, 3], [[-a, 0], [a, 0], [r, sl]]); f([4, 3, 2], [[-a, 0], [r, sl], [-r, sl]]); f([1, 4, 2], [[-b, 0], [b, 0], [0, s2]]); f([5, 0, 3], [[-b, 0], [b, 0], [0, s2]]);
    // 처마와 용마루
    const eq = this.edges([at(-a, 0, b), at(a, 0, b), at(a, 0, -b), at(-a, 0, -b)].map(v => [v[0], v[2]])); for (const e of eq) this.box(e, 0, Y - .05, -.06, e.L, .16, .12, '#d5d0c4'); this.tri(this.f, V[0], V[4], V[1], [0, -1, 0], rgb('#8f877a')); this.tri(this.f, V[0], V[5], V[4], [0, -1, 0], rgb('#8f877a')); const m = { mx: cx, mz: cz, tx: ax[0], tz: ax[1], nx: bx[0], nz: bx[1] }; this.box(m, 0, Y + h + .02, 0, r * 2 + .3, .16, .26, '#4b4642');
    if (R() < .5) { const e = E[R() * E.length | 0]; this.box(e, e.L * .32, y + .42, .28, .8, .62, .34, '#c9c8c2'); }
  }
  // 평지붕 건물. front: 길을 보는 벽, town: 가게가 들어설 수 있는 시내
  block(p, y, f, front, shop) {
    const R = this.R, E = this.edges(p), sd = R(), v = R(), st = f > 4 ? (v < .76 ? APT : GLASS) : v < .56 ? STUCCO : v < .86 ? BRICK : GLASS, t = st == BRICK ? BRICKS[R() * BRICKS.length | 0] : WHITE[R() * WHITE.length | 0], H = y + f * 3, top = H + .85, cap = '#a8a59c', lo = this.lo;
    let ax = E[0]; for (const e of E) { this.wall(e, y, y - 1.5, top, st, t, f, sd); if (e.L > ax.L) ax = e; const i = { ...e, a: [e.b[0] - e.nx * .2, e.b[1] - e.nz * .2], tx: -e.tx, tz: -e.tz, nx: -e.nx, nz: -e.nz }; this.box(e, 0, top + .04, -.10, e.L + .12, .10, .30, cap, 'd'); this.wall(i, y - 90, H, top, STUCCO, '#b5b1a7', 0, sd); }
    // 지붕 바닥
    this.cap(p, H, ROOF[R() * ROOF.length | 0]);
    const c = { ...ax, mx: p.reduce((s, q) => s + q[0], 0) / p.length, mz: p.reduce((s, q) => s + q[1], 0) / p.length }, D = E.ar / ax.L;
    if (E.ar > 60 && D > 5) { const x = (R() - .5) * ax.L * .4; if (f > 1) { this.box(c, x, H + 1.25, 0, 3, 2.5, 2.8, t); this.box(c, x, H + 2.55, 0, 3.3, .14, 3.1, cap); this.box(c, x, H + 1, 1.42, .9, 1.9, .06, '#5a605f'); } if (R() < .7) { const tx = x + (x > 0 ? -3 : 3); this.box(c, tx, H + .3, 0, 1.7, .6, 1.7, '#8b8983'); this.drum(c, tx, H + .6, 0, .72, 1.35, ['#b9932f', '#34608c', '#aeb2b3'][R() * 3 | 0]); } if (!lo) for (let i = R() * 3 | 0; i > 0; i--) this.box(c, (R() - .5) * ax.L * .7, H + .4, (R() < .5 ? -1 : 1) * D * .3, .9, .75, .4, '#c4c4bf'); }
    const fr = front || ax, bal = st == APT || (st == STUCCO && f > 1 && R() < .35);
    // 발코니: 바닥판과 난간
    if (bal && fr.L > 5 && (!lo || f < 6)) { const n = Math.max(1, Math.round(fr.L / 6.4)), W = fr.L / n; for (let l = shop ? 2 : 1; l < Math.min(f, 14); l++) for (let i = 0; i < n; i++) { const x = (i + .5) * W - fr.L / 2, bw = W * .78, Y = y + l * 3; this.box(fr, x, Y + .0, .55, bw, .16, 1.1, '#c2beb4', 'b'); if (sd < .5) this.box(fr, x, Y + .58, 1.06, bw, 1.0, .06, t); else { this.box(fr, x, Y + 1.08, 1.06, bw, .06, .06, '#4c4f50'); if (!lo) for (let g = 0, G = Math.round(bw / .32); g <= G; g++) this.box(fr, -bw / 2 + x + bw * g / G, Y + .56, 1.06, .03, .98, .03, '#4c4f50', 'bd'); } } }
    // 실외기와 빗물관
    if (st != GLASS) for (const e of E) { if (e.L < 4) continue; if (!lo) this.box(e, -e.L / 2 + .25, y + f * 1.5 + .3, .07, .10, f * 3 + .6, .10, '#8f8d86', 'bd'); if (e == fr) continue; for (let l = 0; l < Math.min(f, 6); l++) if (R() < (lo ? .2 : .45)) { const u = Math.max(1, Math.round(e.L / 3.2)), x = ((R() * u | 0) + 1) * e.L / u - e.L / 2 - .1; if (Math.abs(x) > e.L / 2 - .5) continue; this.box(e, x, y + l * 3 + .75, .26, .78, .58, .32, '#cfcec8'); this.box(e, x - .1, y + l * 3 + .75, .43, .42, .42, .02, '#3a3d3e', 'bd'); this.box(e, x, y + l * 3 + .43, .24, .9, .05, .44, '#6b6d6c'); } }
    if (shop && fr.L > 4) this.shop(fr, y, sd);
  }
  cap(p, H, tint) { const k = rgb(tint), V = p.map(q => new T.Vector2(q[0], q[1])); for (const [a, b, c] of p.length == 4 ? [[0, 1, 2], [0, 2, 3]] : T.ShapeUtils.triangulateShape(V, [])) { const A = [p[a][0], H, p[a][1]], B = [p[b][0], H, p[b][1]], C = [p[c][0], H, p[c][1]], up = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]) > 0; this.tri(this.f, A, up ? B : C, up ? C : B, [0, 1, 0], k); } }
  // 한 점에서 (nx, nz)를 바라보는 너비 L의 벽 자리
  spot(x, z, nx, nz, L = 1) { return { mx: x, mz: z, nx, nz, tx: nz, tz: -nx, L, a: [x - nz * L / 2, z + nx * L / 2] }; }
  // 옥상 기계: 냉각기와 환풍기
  plant(e, x, y, z, w, h, d) { this.box(e, x, y + h / 2 + .15, z, w, h, d, '#aeb0ad'); this.box(e, x, y + .08, z, w + .2, .16, d + .2, '#77756f'); for (let i = 0, n = Math.max(1, Math.round(w / 1.3)); i < n; i++) this.drum(e, x + (i + .5) * w / n - w / 2, y + h + .15, z, Math.min(d, w / n) * .36, .16, '#3f4446'); for (let i = 0; i < 4; i++) this.box(e, x, y + .35 + i * h / 4.4, z + d / 2 + .02, w * .9, h / 11, .04, '#6f7371', 'bd'); }
  shop(e, y, sd) {
    const R = this.R, s = Math.min(e.L * .96, 16), n = Math.max(1, Math.round(s / 5)), W = s / n, x0 = (e.L - s) / 2, dk = ['#2e2c2a', '#4a3a2c', '#5b5d5c', '#26343a'][R() * 4 | 0];
    this.wall(e, y, y - .02, y + 2.8, SHOP, '#ffffff', 1, sd, .14, x0, x0 + s, W); this.box(e, 0, y + 2.98, .12, s + .1, .4, .32, dk); this.box(e, 0, y + .06, .16, s, .16, .2, '#6d6b66');
    for (let i = 0; i <= n; i++) this.box(e, -s / 2 + i * W, y + 1.4, .12, .22, 2.85, .30, dk, 'bd');
    for (let i = 0; i < n; i++) { const x = (i + .5) * W - s / 2, w = Math.min(W * .9, 5.4), k0 = R() * 16 | 0, k = this.pick ? this.pick(e.mx + e.tx * x, e.mz + e.tz * x, k0) : k0; this.box(e, x, y + 3.72, .14, w + .12, w / 4 + .02, .22, '#39393a'); this.sign(e, x, y + 3.72, .262, w, w / 4 - .08, k); if (R() < .42) { const c = CLOTH[R() * 5 | 0]; this.box(e, x, y + 2.74, .82, W * .94, .06, 1.3, c); this.box(e, x, y + 2.62, 1.46, W * .94, .26, .03, c); } }
  }
  // 재질마다 한 덩어리: [모양, 재질 이름]
  out() {
    const F = (a, n) => new T.Float32BufferAttribute(a, n), mk = (B, o) => { const g = new T.BufferGeometry(); g.setAttribute('position', F(B.P, 3)); g.setAttribute('normal', F(B.N, 3)); for (const [k, a, n] of o) g.setAttribute(k, F(a, n)); if (B.I) g.setIndex(B.I); return g; }, o = []; const { w, f, t, s } = this;
    if (w.P.length) o.push([mk(w, [['color', w.K, 3], ['bu', w.U, 2], ['bs', w.S, 4]]), 'wall']); if (f.P.length) o.push([mk(f, [['color', f.K, 3]]), 'flat']); if (t.P.length) o.push([mk(t, [['color', t.K, 3], ['bu', t.U, 2]]), 'tile']); if (s.P.length) o.push([mk(s, [['uv', s.U, 2]]), 'sign']); return o;
  }
}
