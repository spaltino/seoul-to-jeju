// VIP 후원자 전용 차 4대. 후원 페이지, 감사 코드, 저장 자리는 '붉은 폭풍'과 함께 쓴다 (한쪽에서 열면 양쪽 다 열린다)
const KEEP = 'vipKey', AES = 'AES-CBC', home = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !/[?&]lock\b/.test(location.search); // 맥에서는 바로 열리고, ?lock을 붙이면 잠긴 모습을 시험한다
const FILE = /github\.io$/.test(location.hostname) ? '../storm/assets/vip/key.json' : 'assets/vip/key.json';
const unb = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), b64 = u => btoa(String.fromCharCode(...u));
const tidy = s => s.normalize('NFKC').toUpperCase().replace(/[^\p{L}\p{N}]/gu, ''); // 띄어쓰기, 줄표, 대소문자는 달라도 된다
// 차마다 할 수 있는 것: [PC, 휴대폰에서 다르면 그 문구]
export const VIP = {
  noeul: [['지붕 없이 달리는 시원한 오픈 드라이브'], ['땅에서 가장 빠른 시속 200km'], ['F를 누르면 부스터! 30초간 시속 300km', '부스터 단추로 30초간 시속 300km'], ['급커브에도 착 붙어 돌기'], ['기름도 충전도 필요 없이 달리기']],
  haneul: [['F를 누르면 하늘 100m로 날아오르기', '날기 단추로 하늘 100m까지 날아오르기'], ['하늘길을 시속 300km로 날기'], ['다시 F를 누르면 땅으로 내려앉기', '내리기 단추로 땅에 내려앉기'], ['기름도 충전도 필요 없이 달리기']],
  pado: [['바다로 첨벙! 배처럼 달리기'], ['바다 위에서도 시속 104km'], ['바닷길로 목적지까지 가기'], ['기름도 충전도 필요 없이 달리기']],
  dozer: [['건물도 돌담도 다 밀어버리기'], ['나무와 전봇대도 와르르'], ['길이 없는 곳도 거침없이 달리기'], ['기름도 충전도 필요 없이 달리기']],
};
// 휴대폰의 작은 설명 카드에 쓰는 짧은 말
export const BRIEF = {
  noeul: ['지붕 없는 오픈 드라이브', '부스터로 시속 300km', '기름 걱정 없이 달리기'],
  haneul: ['하늘 100m까지 날기', '하늘에서 시속 300km', '기름 걱정 없이 달리기'],
  pado: ['바다에서 배처럼 달리기', '바다 위 시속 104km', '기름 걱정 없이 달리기'],
  dozer: ['건물도 돌담도 와르르', '길 없는 곳도 거침없이', '기름 걱정 없이 달리기'],
};
let on = home; if (!on) try { on = unb(localStorage.getItem(KEEP) || '').length === 32; } catch { }
export const locked = id => !on && !!VIP[id];
// 맞으면 true, 틀리면 false. 인터넷 문제는 오류로 던진다
export async function unlock(code) {
  const r = await fetch(FILE, { cache: 'no-cache' }); if (!r.ok) throw Error('vip ' + r.status); const j = await r.json(), C = crypto.subtle;
  const base = await C.importKey('raw', new TextEncoder().encode(tidy(code)), 'PBKDF2', false, ['deriveBits']);
  const wrap = await C.importKey('raw', await C.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb(j.salt), iterations: j.iter }, base, 256), AES, false, ['decrypt']);
  for (const k of j.keys) try { const b = unb(k), u = new Uint8Array(await C.decrypt({ name: AES, iv: b.subarray(0, 16) }, wrap, b.subarray(16))); if (u.length === 38 && new TextDecoder().decode(u.subarray(0, 6)) === 'JEJU45') { on = true; try { localStorage.setItem(KEEP, b64(u.subarray(6))); } catch { } return true; } } catch { }
  return false;
}
