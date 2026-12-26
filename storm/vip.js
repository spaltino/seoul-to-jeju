// VIP 후원자 전용(4·5판, 스페셜 무기, 스페셜 엔딩)을 여는 문.
// OPEN을 false로 바꾸면 공개 링크에서 후원 안내와 코드 입력이 나오지 않는다
const OPEN = true;
const home = /^(localhost|127\.0\.0\.1|10\.[\d.]+|192\.168\.[\d.]+|[\w-]+\.local)$/.test(location.hostname);
// 맥에서는 코드 없이 원본을 바로 연다. 주소에 ?lock을 붙이면 공개된 뒤의 잠긴 모습을 시험할 수 있다
const lock = home && /[?&]lock\b/.test(location.search);
export const vipOpen = OPEN || lock, vipHome = home && !lock;
const touch = matchMedia('(pointer:coarse)').matches, DIR = 'assets/vip/', KEEP = 'vipKey';
const path = (n, ext) => `${touch && ext !== 'mp3' ? 'm/' : ''}${n}.${ext}`;
const unb = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
const get = async f => { const r = await fetch(DIR + f + '?v=37'); if (!r.ok) throw Error('vip ' + r.status); return new Uint8Array(await r.arrayBuffer()); };
const AES = 'AES-CBC', imp = raw => crypto.subtle.importKey('raw', raw, AES, false, ['decrypt']);
const open = (key, buf) => crypto.subtle.decrypt({ name: AES, iv: buf.subarray(0, 16) }, key, buf.subarray(16));
// 띄어쓰기, 줄표, 대소문자는 달라도 된다
const tidy = s => s.normalize('NFKC').toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');

async function unpack(raw) {
  const key = await imp(raw), index = JSON.parse(new TextDecoder().decode(await open(key, await get('index.bin')))), made = {};
  const MIME = { js: 'text/javascript', glb: 'model/gltf-binary', jpg: 'image/jpeg', mp4: 'video/mp4', mp3: 'audio/mpeg' };
  const url = p => made[p] ||= get(index.files[p]).then(b => open(key, b)).then(b => URL.createObjectURL(new Blob([b], { type: MIME[p.split('.').pop()] }))).catch(e => { delete made[p]; throw e; });
  // 서로 불러오는 코드 파일은 안쪽 것부터 풀어서 주소를 바꿔 끼운다
  const js = {}; for (const n of index.code) { let t = new TextDecoder().decode(await open(key, await get(index.files[n]))); for (const k in js) t = t.replaceAll(`'./${k}'`, `'${js[k]}'`); js[n] = URL.createObjectURL(new Blob([t], { type: MIME.js })); }
  return { module: await import(js['vip.js']), url: (n, ext) => url(path(n, ext)) };
}
// 코드가 틀리면 null을 돌려준다. 인터넷 문제는 오류로 던진다
export async function vipUnlock(code) {
  if (!crypto.subtle) throw Error('https only');
  const j = JSON.parse(new TextDecoder().decode(await get('key.json'))), base = await crypto.subtle.importKey('raw', new TextEncoder().encode(tidy(code)), 'PBKDF2', false, ['deriveBits']);
  const wrap = await imp(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb(j.salt), iterations: j.iter }, base, 256));
  // 코드가 여러 개면 열쇠도 여러 개다. 하나라도 맞으면 연다
  let raw = null; for (const k of j.keys) try { const r = new Uint8Array(await open(wrap, unb(k))); if (r.length === 38 && new TextDecoder().decode(r.subarray(0, 6)) === 'JEJU45') { raw = r; break; } } catch {}
  if (!raw) return null;
  const src = await unpack(raw.subarray(6)); try { localStorage.setItem(KEEP, b64(raw.subarray(6))); } catch {} return src;
}
// 맥에서 열었거나 전에 코드를 넣은 기기면 바로 연다
export async function vipBoot() {
  if (vipHome) return { module: await import('./vip-src/vip.js'), url: (n, ext) => 'vip-src/assets/' + path(n, ext) };
  if (!vipOpen) return null; let k = null; try { k = localStorage.getItem(KEEP); } catch {} return k ? unpack(unb(k)) : null;
}
