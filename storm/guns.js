// 코드로 조립한 무기 4종. 총구는 -x, 길이 약 1.9 (rifle.glb, cannon.glb와 같은 규격)
import * as THREE from 'three';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

const scratch = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { const k = 150 + Math.random() * 105 | 0; g.fillStyle = `rgba(${k},${k},${k},.35)`; g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1 + Math.random() * 2); }
  for (let i = 0; i < 160; i++) { g.strokeStyle = `rgba(255,255,255,${Math.random() * .5})`; g.lineWidth = Math.random() * 1.4; const x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * 6.3, l = 8 + Math.random() * 60; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.6, 1.6); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const M = (color, metalness, roughness, extra) => new THREE.MeshStandardMaterial({ color, metalness, roughness, map: scratch, bumpMap: scratch, bumpScale: .6, ...extra });
const mats = {
  metal: M(0x949ca3, .8, .36), dark: M(0x555c63, .55, .46), rubber: M(0x34373a, .1, .85), steel: M(0xb9c0c6, .95, .24),
  orange: M(0xff7a22, .3, .45), blue: M(0x2b7fb3, .45, .4), olive: M(0x66704a, .3, .55), teal: M(0x1f8a86, .45, .4), pink: M(0xd9788e, .3, .45), copper: M(0xd8793f, .95, .28), citrus: M(0xff8a14, .05, .5),
  cyan: new THREE.MeshStandardMaterial({ color: 0x0a3036, emissive: 0x35f2ff, emissiveIntensity: 3.2, roughness: .3 }),
  amber: new THREE.MeshStandardMaterial({ color: 0x301505, emissive: 0xff8a2a, emissiveIntensity: 2.4, roughness: .3 }),
  lens: new THREE.MeshStandardMaterial({ color: 0x15304a, metalness: 1, roughness: .06, emissive: 0x1a4a78, emissiveIntensity: .6 }),
};

function builder() {
  const parts = {};
  const add = (mat, geo) => { const g = geo.index ? geo.toNonIndexed() : geo; (parts[mat] = parts[mat] || []).push(g); return g; };
  return {
    // 옆모습 도형(x,y)을 두께 d로 밀어낸 판
    ext(mat, pts, d, z = 0, bevel = .012, hole) {
      const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); if (hole) s.holes.push(new THREE.Path(hole.map(p => new THREE.Vector2(...p))));
      const w = Math.max(.002, d - bevel * 2); add(mat, new THREE.ExtrudeGeometry(s, { depth: w, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, z - w / 2));
    },
    tube(mat, x0, x1, y, z, r, r1 = r, seg = 22) { add(mat, new THREE.CylinderGeometry(r1, r, x1 - x0, seg).rotateZ(-Math.PI / 2).translate((x0 + x1) / 2, y, z)); },
    pipe(mat, x0, x1, y, z, r, inner) { const s = new THREE.Shape().absarc(0, 0, r, 0, 7), h = new THREE.Path().absarc(0, 0, inner, 0, 7, true); s.holes.push(h); add(mat, new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false, curveSegments: 22 }).rotateY(Math.PI / 2).translate(x0, y, z)); },
    ring(mat, x, y, z, r, t) { add(mat, new THREE.TorusGeometry(r, t, 10, 28).rotateY(Math.PI / 2).translate(x, y, z)); },
    box(mat, x, y, z, w, h, d, rz = 0) { add(mat, new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z)); },
    ball(mat, x, y, z, r) { add(mat, new THREE.SphereGeometry(r, 18, 12).translate(x, y, z)); },
    raw: add,
    done() { const g = new THREE.Group(); for (const k in parts) { const m = new THREE.Mesh(mergeGeometries(parts[k].map(p => { for (const a of Object.keys(p.attributes)) if (!['position', 'normal', 'uv'].includes(a)) p.deleteAttribute(a); return p; })), mats[k]); m.castShadow = true; g.add(m); } return { scene: g }; },
  };
}
const grip = (b, x, mat = 'rubber') => { b.ext(mat, [[x, -.02], [x + .17, -.02], [x + .25, -.33], [x + .08, -.35]], .085); b.raw('metal', new THREE.TorusGeometry(.075, .011, 8, 20, Math.PI).rotateZ(Math.PI).translate(x - .06, -.05, 0)); b.box('metal', x - .05, -.07, 0, .015, .07, .02, .25); };

export const buildGuns = () => {
  const out = {};
  { // 파도 산탄총
    const b = builder();
    b.ext('metal', [[-.18, -.09], [.42, -.09], [.46, 0], [.42, .15], [-.1, .16], [-.18, .1]], .15);
    for (const z of [-.047, .047]) { b.pipe('dark', -.95, -.1, .09, z, .05, .037); b.ring('steel', -.94, .09, z, .047, .008); }
    b.tube('metal', -.82, -.1, -.015, 0, .042); b.box('dark', -.52, .15, 0, .84, .016, .03); b.ball('amber', -.92, .168, 0, .013);
    b.ext('blue', [[-.68, -.09], [-.26, -.09], [-.22, -.03], [-.24, .035], [-.66, .035], [-.72, -.02]], .15); for (let i = 0; i < 6; i++) b.box('rubber', -.63 + i * .07, -.03, 0, .022, .1, .166);
    b.ext('blue', [[-.06, .015], [.34, .015], [.37, .09], [-.02, .1]], .165); b.box('dark', .16, .1, -.08, .2, .05, .02);
    grip(b, .24); b.ext('dark', [[.4, .12], [.93, .06], [.95, -.23], [.86, -.25], [.44, -.06]], .1); b.ext('blue', [[.52, .07], [.82, .035], [.83, -.13], [.6, -.06]], .112); b.ext('rubber', [[.92, .07], [.985, .06], [1, -.24], [.94, -.25]], .11);
    for (let i = 0; i < 5; i++) { b.raw('orange', new THREE.CylinderGeometry(.021, .021, .1, 12).translate(-.03 + i * .055, .07, .1)); b.raw('copper', new THREE.CylinderGeometry(.023, .023, .025, 12).translate(-.03 + i * .055, .015, .1)); }
    out.shotgun = b.done();
  }
  { // 한라 저격총
    const b = builder();
    b.tube('metal', -1.12, -.1, .05, 0, .024, .032); b.pipe('dark', -1.26, -1.1, .05, 0, .042, .02); for (const x of [-1.22, -1.17, -1.12]) b.box('steel', x, .05, 0, .016, .05, .09);
    b.ext('olive', [[-.72, -.045], [-.05, -.08], [.42, -.08], [.44, .05], [-.05, .085], [-.72, .03]], .105); for (let i = 0; i < 7; i++) b.box('dark', -.64 + i * .075, -.005, 0, .04, .026, .118);
    b.ext('metal', [[-.12, .02], [.44, .02], [.46, .1], [.4, .135], [-.1, .135]], .1); b.box('dark', .14, .145, 0, .62, .02, .04);
    b.tube('dark', -.18, .34, .245, 0, .042); b.tube('dark', -.36, -.17, .245, 0, .068, .046); b.tube('dark', .33, .47, .245, 0, .046, .056); b.tube('lens', -.366, -.35, .245, 0, .06); b.tube('lens', .465, .476, .245, 0, .048);
    b.raw('metal', new THREE.CylinderGeometry(.026, .026, .05, 16).translate(.08, .3, 0)); b.raw('metal', new THREE.CylinderGeometry(.026, .026, .05, 16).rotateX(Math.PI / 2).translate(.08, .245, .055)); for (const x of [-.05, .22]) { b.box('metal', x, .185, 0, .045, .08, .05); b.ring('orange', x, .245, 0, .044, .008); }
    b.ext('dark', [[-.02, -.07], [.17, -.07], [.19, -.24], [0, -.23]], .07); grip(b, .28);
    b.raw('steel', new THREE.CylinderGeometry(.011, .011, .12, 10).rotateX(Math.PI / 2.4).translate(.32, .08, .09)); b.ball('dark', .32, .065, .15, .024);
    b.ext('olive', [[.42, .1], [.95, .085], [.98, -.2], [.86, -.22], [.7, -.08], [.44, -.05]], .075, 0, .01, [[.52, .045], [.84, .035], [.85, -.12], [.74, -.03], [.54, -.005]]); b.ext('dark', [[.56, .1], [.84, .09], [.84, .145], [.56, .145]], .08); b.ext('rubber', [[.95, .1], [1, .1], [1.03, -.22], [.97, -.22]], .09);
    for (const z of [-.05, .05]) b.box('metal', -.5, -.075, z, .34, .018, .018, .03);
    out.sniper = b.done();
  }
  { // 전기 작살
    const b = builder();
    b.ext('dark', [[-.3, -.1], [.4, -.1], [.45, 0], [.38, .13], [-.22, .15], [-.32, .06]], .16); b.ext('teal', [[-.2, -.04], [.28, -.04], [.33, .03], [.26, .1], [-.16, .11]], .178); b.box('cyan', .05, .035, 0, .3, .02, .186);
    for (const [y, z] of [[.1, .055], [.1, -.055], [-.02, 0]]) b.tube('metal', -.88, -.25, y, z, .016);
    b.tube('cyan', -.8, -.25, .05, 0, .02); for (let i = 0; i < 7; i++) b.ring('copper', -.32 - i * .08, .05, 0, .078 - i * .003, .014); b.pipe('teal', -.9, -.83, .05, 0, .09, .055);
    b.tube('steel', -1.12, -.8, .05, 0, .014); b.raw('steel', new THREE.ConeGeometry(.045, .19, 4).rotateZ(Math.PI / 2).translate(-1.2, .05, 0)); for (const s of [-1, 1]) b.box('steel', -1.09, .05 + s * .035, 0, .1, .012, .014, s * .55);
    b.raw('copper', new THREE.CylinderGeometry(.085, .085, .06, 24).rotateX(Math.PI / 2).translate(-.05, -.02, .12)); b.raw('dark', new THREE.CylinderGeometry(.1, .1, .014, 24).rotateX(Math.PI / 2).translate(-.05, -.02, .155)); b.ball('cyan', -.05, -.02, .165, .02);
    grip(b, .22); b.ext('dark', [[.4, .1], [.9, .08], [.92, -.18], [.82, -.2], [.44, -.04]], .09); b.ext('rubber', [[.9, .09], [.96, .09], [.98, -.2], [.92, -.2]], .1); b.tube('teal', .46, .84, .115, 0, .045); b.ring('copper', .55, .115, 0, .047, .009); b.ring('copper', .75, .115, 0, .047, .009);
    b.ext('metal', [[-.02, .15], [.2, .15], [.17, .21], [.01, .21]], .03); b.ext('rubber', [[-.44, -.03], [-.36, -.03], [-.34, -.2], [-.42, -.2]], .05);
    out.harpoon = b.done();
  }
  { // 감귤 유탄포
    const b = builder();
    b.pipe('metal', -.82, -.28, .06, 0, .085, .062); b.pipe('dark', -.88, -.78, .06, 0, .102, .062); b.ring('orange', -.72, .06, 0, .088, .012); b.ring('orange', -.4, .06, 0, .088, .012);
    b.pipe('dark', -.26, -.23, -.005, 0, .2, .02); b.tube('pink', -.23, .06, -.005, 0, .19); b.pipe('dark', .06, .09, -.005, 0, .2, .02); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .52, y = -.005 + Math.sin(a) * .125, z = Math.cos(a) * .125; b.tube('dark', -.24, .08, y * 1.32 + .001, z * 1.36, .04); b.ball('citrus', -.262, y, z, .05); }
    b.ext('metal', [[-.34, .19], [.4, .19], [.44, .1], [.4, .24], [-.3, .245]], .07); b.ext('dark', [[.08, -.1], [.42, -.1], [.46, 0], [.42, .18], [.08, .2]], .14); b.ext('pink', [[.13, -.03], [.36, -.03], [.39, .05], [.35, .13], [.13, .14]], .156);
    b.box('metal', -.02, .29, 0, .16, .07, .02); b.ring('amber', -.1, .3, 0, .035, .007); grip(b, .24); b.ext('rubber', [[-.6, -.02], [-.5, -.02], [-.46, -.23], [-.56, -.23]], .06);
    b.ext('dark', [[.4, .13], [.88, .1], [.9, -.16], [.8, -.18], [.44, -.04]], .1); b.ext('pink', [[.52, .08], [.78, .065], [.79, -.07], [.6, -.02]], .112); b.ext('rubber', [[.88, .11], [.94, .11], [.96, -.18], [.9, -.18]], .11);
    out.citrus = b.done();
  }
  return out;
};
