// 때와 얼룩: 물건 수는 그대로 두고 겉면만 바꾼다. 방호벽은 콘크리트, 버스는 흙먼지와 문 틈
import { NOISE } from './sky.js?v=190';
const patch = (m, key, body, rough = '') => {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 gW,gL,gN;varying float gI;').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 a=vec4(transformed,1.);gI=0.;\n#ifdef USE_INSTANCING\na=instanceMatrix*a;gI=fract(sin(dot(floor(instanceMatrix[3].xz*4.),vec2(12.9898,78.233)))*4375.85);\n#endif\ngW=(modelMatrix*a).xyz;gL=position;gN=normal;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 gW,gL,gN;varying float gI;float gR;${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\ngR=0.;{${body}}`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+gR,.05,1.);');
  }; m.customProgramCacheKey = () => key; return m;
};
// 방호벽(1.7 × .72 × .4, 바닥이 y = -.06): 빗물 줄기, 이끼, 바퀴에 긁힌 자국, 깨진 모서리
export const concrete = m => patch(m, '때-방호벽', `
float y=clamp((gL.y+.06)/.72,0.,1.),far=smoothstep(.012,.05,fwidth(gL.x)+fwidth(gL.z)+fwidth(gL.y)),u=abs(gN.z)>.5?gL.x:gL.z+3.,s=gI*61.;
float big=vn(vec2(u*1.7+s,y*1.6+s)),mid=vn(vec2(u*6.+s,y*4.5)),fine=mix(vn(gL.xy*46.+gL.z*37.+s),.5,far),up=step(.5,gN.y);
vec3 c=diffuseColor.rgb*mix(vec3(.56,.55,.52),vec3(1.,.99,.95),smoothstep(.2,.8,big))*(.80+.36*fine)*(.80+.32*gI);
float run=vn(vec2(u*9.+s,y*.9+s))*vn(vec2(u*3.1+s,2.));c*=1.-(1.-up)*smoothstep(.12,.42,run)*mix(.35,.78,y);
c=mix(c,vec3(.075,.080,.036)*(.7+.7*mid),smoothstep(.62,.10,y-(mid-.5)*.5)*.86*(1.-up));c=mix(c,vec3(.13,.13,.075),up*smoothstep(.38,.7,big*.6+mid*.5)*.75);
float rub=smoothstep(.13,.02,abs(y-.52-.12*(big-.5)))*step(.62,gI)*smoothstep(.35,.7,vn(vec2(u*2.2+s,9.)))*step(.5,abs(gN.z));c=mix(c,vec3(.05),rub*.72);
float e=max(smoothstep(.80,.85,abs(gL.x)),smoothstep(.93,1.,y));c=mix(c,vec3(.30,.28,.25)*(.8+.5*fine),e*smoothstep(.55,.7,mid)*.8);
diffuseColor.rgb=c;gR=.24;`);
// 버스(길이 9, 폭 2.4). lo 쪽은 색칠한 아랫몸, 위는 흰 몸
export const bus = m => patch(m, '때-버스', `
float w=fwidth(gL.z)+fwidth(gL.y)+.004,side=smoothstep(.6,.9,abs(gN.x)),bk=smoothstep(.6,.9,abs(gN.z)),y=gL.y;vec3 c=diffuseColor.rgb;
float d1=vn(gL.zy*vec2(1.3,2.2)+gL.x*3.),d2=vn(gL.zy*vec2(5.5,3.)+gL.x*7.),st=vn(vec2((gL.z+gL.x)*8.,y*.7));
float seam=0.;for(int i=0;i<6;i++){float z=-3.9+float(i)*1.52;seam=max(seam,1.-smoothstep(.006,.006+w,abs(gL.z-z)));}seam*=side*step(y,1.55);
float rs=step(gL.x,0.)*side,dz=max(1.-smoothstep(.012,.012+w,abs(abs(gL.z-3.55)-.5)),max(1.-smoothstep(.012,.012+w,abs(gL.z-3.55)),1.-smoothstep(.012,.012+w,abs(abs(gL.z-.35)-.62))));seam=max(seam,rs*dz*step(y,2.75));
seam=max(seam,side*(1.-smoothstep(.008,.008+w,abs(y-.72))));c*=1.-.72*seam;
float hatch=side*step(abs(gL.z+3.2),.62)*step(abs(y-1.08),.20);c*=1.-hatch*.5*step(.5,fract(y*16.))*(1.-smoothstep(.02,.06,w));
c*=mix(1.,.80+.24*d1,.8);c=mix(c,c*vec3(.58,.54,.48),smoothstep(.50,.78,st)*(side+bk)*.5*smoothstep(3.0,1.4,y));
float dirt=smoothstep(1.35,.42,y+(d2-.5)*.7)*(side+bk);c=mix(c,vec3(.235,.195,.140)*(.75+.5*d1),clamp(dirt,0.,1.)*.74);c=mix(c,vec3(.36,.34,.30),smoothstep(.5,.9,gN.y)*(.25+.45*d2));
float ar=min(length(vec2(gL.z-2.7,y-.48)),length(vec2(gL.z+2.6,y-.48)));c=mix(c,vec3(.035),side*(1.-smoothstep(.60,.66,ar)));
diffuseColor.rgb=c;gR=clamp(dirt,0.,1.)*.5+.06;`);
