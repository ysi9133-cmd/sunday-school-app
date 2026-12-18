// 계절 이벤트: 성탄 트리 꾸미기(12/1~1/6), 부활절 달걀 찾기(부활절 2주 전~1주 뒤)
// 시험용: 주소에 ?event=xmas 또는 ?event=easter
export const ORN_KINDS = [['ball_red', '빨간 공'], ['ball_blue', '파란 공'], ['ball_gold', '금색 공'], ['star', '별'], ['heart', '하트'], ['bell', '종'], ['candy', '사탕 지팡이'], ['angel', '천사']];

function easterOf(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(y, mo - 1, da));
}
export function kstToday() { const n = new Date(Date.now() + 9 * 3600e3); return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate())); }
export function eventNow() {
  const force = new URLSearchParams(location.search).get('event');
  const t = kstToday(), y = t.getUTCFullYear(), m = t.getUTCMonth() + 1, d = t.getUTCDate();
  const xmasSeason = 'xmas' + (m === 1 ? y - 1 : y);
  if (force === 'xmas' || (!force && (m === 12 || (m === 1 && d <= 6)))) return { key: 'xmas', season: xmasSeason, icon: '🎄', name: '성탄 트리 꾸미기' };
  const e = easterOf(y), diff = Math.round((t - e) / 864e5);
  if (force === 'easter' || (diff >= -14 && diff <= 7)) return { key: 'easter', day: t.toISOString().slice(0, 10), icon: '🥚', name: '부활절 달걀 찾기' };
  return null;
}

// ── 큰 성탄 트리 (모두 함께 꾸며요) ──
export function createBigTree(THREE) {
  const g = new THREE.Group();
  const leaf = new THREE.MeshStandardMaterial({ color: '#2f8f4e', roughness: 0.85 }), leaf2 = new THREE.MeshStandardMaterial({ color: '#3aa05a', roughness: 0.85 });
  const H = 6.2, R = 2.6;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 1, 12), new THREE.MeshStandardMaterial({ color: '#7a4a28' })); trunk.position.y = 0.5; g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const r = R * (1 - i * 0.22), h = 2.2 - i * 0.2, y = 1.1 + i * 1.25;
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 28, 1), i % 2 ? leaf2 : leaf); c.position.y = y + h / 2; g.add(c);
  }
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.7, 0.7, 20), new THREE.MeshStandardMaterial({ color: '#c0392b' })); pot.position.y = 0.35; g.add(pot);
  const starShape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.2 : 0.45; i ? starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }), new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb300', emissiveIntensity: 0.9 }));
  star.position.set(0, H + 0.55, -0.06); g.add(star);
  // 반짝이 전구 줄
  const bulbs = [];
  for (let i = 0; i < 60; i++) {
    const h = i / 60, a = h * Math.PI * 9, y = 1.2 + h * (H - 1.3), r = surfR(y) + 0.05;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: ['#ffe066', '#ff6b6b', '#6bc6ff', '#9bff8a'][i % 4], emissive: ['#ffe066', '#ff6b6b', '#6bc6ff', '#9bff8a'][i % 4], emissiveIntensity: 1 }));
    b.position.set(Math.cos(a) * r, y, Math.sin(a) * r); g.add(b); bulbs.push(b);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const orns = new THREE.Group(); g.add(orns);
  function surfR(y) { // 높이 y에서 트리 겉면 반지름 (대략)
    const k = Math.min(1, Math.max(0, (y - 1.1) / (H - 1.0)));
    return R * (1 - k) * 0.92 + 0.15;
  }
  function posOf(a, h) { const y = 1.4 + h * (H - 2.0), r = surfR(y); return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); }
  function setOrnaments(list, myId) {
    while (orns.children.length) orns.remove(orns.children[0]);
    for (const o of list) { const m = ornament(THREE, o.kind); m.position.copy(posOf(o.a, o.h)); m.lookAt(0, m.position.y, 0); m.rotateY(Math.PI); if (o.owner === myId) m.scale.setScalar(1.15); orns.add(m); }
  }
  function update(t) { star.rotation.y = Math.sin(t) * 0.3; bulbs.forEach((b, i) => (b.material.emissiveIntensity = (Math.sin(t * 3 + i * 1.7) > 0 ? 1.4 : 0.25))); }
  return { group: g, setOrnaments, update, posOf };
}

export function ornament(THREE, kind) {
  const g = new THREE.Group();
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.2, ...o });
  const ball = (c) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), M(c, { metalness: 0.5, roughness: 0.2 })); g.add(b); const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 10), M('#d9b45a', { metalness: 0.8 })); cap.position.y = 0.21; g.add(cap); };
  switch (kind) {
    case 'ball_red': ball('#e8384f'); break;
    case 'ball_blue': ball('#3d8bff'); break;
    case 'ball_gold': ball('#f2c04a'); break;
    case 'star': { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.1 : 0.24; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }), M('#ffd23f', { emissive: '#aa7a00', emissiveIntensity: 0.5 }))); break; }
    case 'heart': { const s = new THREE.Shape(); s.moveTo(0, -0.18); s.bezierCurveTo(-0.3, 0.02, -0.14, 0.24, 0, 0.1); s.bezierCurveTo(0.14, 0.24, 0.3, 0.02, 0, -0.18); g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), M('#ff5f8f'))); break; }
    case 'bell': { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.2, 0.26, 16, 1, true), M('#f2c04a', { metalness: 0.8, side: THREE.DoubleSide })); g.add(b); const k = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M('#b8860b')); k.position.y = -0.14; g.add(k); const bow = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 12), M('#e8384f')); bow.position.y = 0.16; g.add(bow); break; }
    case 'candy': { const c = document.createElement('canvas'); c.width = 16; c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#fff' : '#e8384f'; x.fillRect(0, i * 8, 16, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.3 }); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.36, 8), mat); st.position.y = -0.05; g.add(st); const hk = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.035, 8, 14, Math.PI), mat); hk.position.set(0.08, 0.13, 0); g.add(hk); break; }
    case 'angel': { const body = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 14), M('#ffffff')); g.add(body); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), M('#ffe0c2')); hd.position.y = 0.2; g.add(hd); const halo = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 16), M('#ffd23f', { emissive: '#ffb300', emissiveIntensity: 1 })); halo.rotation.x = Math.PI / 2; halo.position.y = 0.3; g.add(halo); for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), M('#e8f2ff')); w.scale.set(0.5, 1, 0.2); w.position.set(s * 0.13, 0.06, -0.03); w.rotation.z = s * 0.5; g.add(w); } break; }
    default: ball('#e8384f');
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ── 부활절 달걀 5개 (오늘 날짜 + 사람마다 다른 자리) ──
export function eggSpots(seedText, bounds, avoid) {
  let s = 0; for (const ch of seedText) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const out = [];
  let guard = 0;
  while (out.length < 5 && guard++ < 400) {
    const x = bounds.minX + 2 + r() * (bounds.maxX - bounds.minX - 4), z = bounds.minZ + 2 + r() * (bounds.maxZ - bounds.minZ - 4);
    if (avoid(x, z) || out.some(([a, b]) => Math.hypot(a - x, b - z) < 6)) continue;
    out.push([x, z]);
  }
  return out;
}
export function easterEgg(THREE, i) {
  const g = new THREE.Group();
  const cols = [['#ff8fb1', '#ffffff'], ['#8fd3ff', '#ffe066'], ['#b9f28c', '#ff8fb1'], ['#ffd23f', '#8fd3ff'], ['#c9a6ff', '#ffffff']][i % 5];
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = cols[0]; x.fillRect(0, 0, 64, 64); x.fillStyle = cols[1]; for (let k = 0; k < 4; k++) { x.beginPath(); for (let j = 0; j <= 64; j += 8) x.lineTo(j, 12 + k * 14 + (j % 16 ? 4 : -4)); x.lineTo(64, 16 + k * 14); x.lineTo(0, 16 + k * 14); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const e = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); e.scale.set(0.85, 1.15, 0.85); e.position.y = 0.34; e.castShadow = true; g.add(e);
  return g;
}
