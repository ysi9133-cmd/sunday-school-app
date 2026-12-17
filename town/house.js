// 내 집 안: 침대, 책상+책장(한 몸), 러그. 색 9가지 · 무늬 7가지 (무료로 바꾸기)
import { canvasTex, makeRoomShell, glowAt } from './church.js';

export const COLORS = [
  ['빨강', '#e5484d'], ['주황', '#f5923e'], ['노랑', '#f7c948'], ['연두', '#8bc34a'], ['민트', '#4fc1a6'],
  ['하늘', '#5bb8f0'], ['파랑', '#3f6fd8'], ['보라', '#9b6ad6'], ['분홍', '#f48fb1'],
];
export const PATTERNS = ['민무늬', '줄무늬', '체크', '물방울', '별', '하트', '꽃'];
export const FURNITURE = [['bed', '침대'], ['desk', '책상·책장'], ['rug', '러그']];
export const DEFAULT_HOUSE = { bed: { c: 5, p: 4 }, desk: { c: 2, p: 0 }, rug: { c: 8, p: 3 } };

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function star(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); x.fill(); }
function heart(x, cx, cy, r) { x.beginPath(); x.moveTo(cx, cy + r * 0.8); x.bezierCurveTo(cx - r * 1.4, cy - r * 0.2, cx - r * 0.6, cy - r * 1.2, cx, cy - r * 0.4); x.bezierCurveTo(cx + r * 0.6, cy - r * 1.2, cx + r * 1.4, cy - r * 0.2, cx, cy + r * 0.8); x.fill(); }
function flower(x, cx, cy, r, center) { for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; x.beginPath(); x.arc(cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6, r * 0.45, 0, 7); x.fill(); } const f = x.fillStyle; x.fillStyle = center; x.beginPath(); x.arc(cx, cy, r * 0.35, 0, 7); x.fill(); x.fillStyle = f; }

// 색 + 무늬 그림 (같은 조합은 다시 그리지 않아요)
const cache = new Map();
export function patternTex(THREE, ci, pi, rep = [2, 2]) {
  const key = ci + ':' + pi + ':' + rep.join(',');
  if (cache.has(key)) return cache.get(key);
  const base = COLORS[ci][1];
  const t = canvasTex(THREE, 256, 256, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    const light = ci === 2 ? shade(base, -0.25) : 'rgba(255,255,255,.75)';
    x.fillStyle = light; x.strokeStyle = light;
    switch (pi) {
      case 1: for (let i = 0; i < 8; i++) x.fillRect(0, i * 32, w, 12); break;
      case 2: x.globalAlpha = 0.5; for (let i = 0; i < 4; i++) { x.fillRect(i * 64, 0, 28, h); x.fillRect(0, i * 64, w, 28); } x.globalAlpha = 1; break;
      case 3: for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(32 + i * 64 + (j % 2) * 32, 32 + j * 64, 11, 0, 7); x.fill(); } break;
      case 4: for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) star(x, 32 + i * 64 + (j % 2) * 32, 32 + j * 64, 17); break;
      case 5: for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) heart(x, 32 + i * 64 + (j % 2) * 32, 34 + j * 64, 14); break;
      case 6: for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) flower(x, 32 + i * 64 + (j % 2) * 32, 32 + j * 64, 20, '#ffd54f'); break;
    }
  }, rep);
  cache.set(key, t);
  return t;
}
// 상점 화면용 작은 그림 (CSS)
export function patternCss(ci, pi) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), base = COLORS[ci][1];
  x.fillStyle = base; x.fillRect(0, 0, 64, 64);
  x.fillStyle = ci === 2 ? shade(base, -0.25) : 'rgba(255,255,255,.8)';
  if (pi === 1) for (let i = 0; i < 4; i++) x.fillRect(0, i * 16, 64, 6);
  if (pi === 2) { x.globalAlpha = 0.5; for (let i = 0; i < 2; i++) { x.fillRect(i * 32, 0, 14, 64); x.fillRect(0, i * 32, 64, 14); } x.globalAlpha = 1; }
  if (pi === 3) for (const [a, b] of [[16, 16], [48, 16], [32, 40], [16, 60], [48, 60]]) { x.beginPath(); x.arc(a, b, 5, 0, 7); x.fill(); }
  if (pi === 4) { star(x, 20, 20, 10); star(x, 44, 44, 10); }
  if (pi === 5) { heart(x, 20, 22, 9); heart(x, 44, 46, 9); }
  if (pi === 6) { flower(x, 20, 20, 12, '#ffd54f'); flower(x, 44, 44, 12, '#ffd54f'); }
  return c.toDataURL();
}

export const ROOM = { minX: -6.5, maxX: 6.5, minZ: -5, maxZ: 5 };
export function buildHouse(THREE) {
  const g = new THREE.Group();
  const colliders = { circles: [], boxes: [] };
  const logTex = canvasTex(THREE, 256, 256, (x, w, h) => {
    for (let i = 0; i < 8; i++) {
      const y = i * 32, gr = x.createLinearGradient(0, y, 0, y + 32);
      gr.addColorStop(0, '#c9935f'); gr.addColorStop(0.5, '#b47d4b'); gr.addColorStop(1, '#8c5a32');
      x.fillStyle = gr; x.fillRect(0, y, w, 32);
      x.fillStyle = 'rgba(70,40,20,.5)'; x.fillRect(0, y + 30, w, 2);
    }
  }, [1, 1]);
  const floorTex = canvasTex(THREE, 256, 256, (x, w, h) => {
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#d8b083' : '#cfa477'; x.fillRect(i * 32, 0, 32, h); x.fillStyle = 'rgba(90,55,25,.3)'; x.fillRect(i * 32, 0, 2, h); x.fillRect(i * 32, (i * 97) % h, 32, 2); }
  }, [4, 3]);
  const H = 4.2;
  const shell = makeRoomShell(THREE, {
    ...ROOM, height: H,
    wallMat: new THREE.MeshStandardMaterial({ map: logTex, roughness: 0.9 }),
    floorMat: new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 }),
    trimMat: new THREE.MeshStandardMaterial({ color: '#6b4024', roughness: 0.85 }),
    doorZ: 0, doorW: 1.6, doorH: 2.6,
  });
  g.add(shell.group);
  const { back, left, right, front } = shell.walls;
  const wood = new THREE.MeshStandardMaterial({ color: '#9a6234', roughness: 0.8 });
  const darkWood = new THREE.MeshStandardMaterial({ color: '#5b3a22', roughness: 0.8 });
  const white = new THREE.MeshStandardMaterial({ color: '#fbf7ef', roughness: 0.9 });
  const box = (w, h, d, mat, x, y, z, p) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; (p || g).add(b); return b; };
  // 문 (열린 모양) + 밖이 보이는 어두운 문틈
  { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), new THREE.MeshBasicMaterial({ color: '#1d2a4a' })); d.position.set(0, 1.3, -0.05); front.add(d); const dr = box(0.9, 2.3, 0.08, new THREE.MeshStandardMaterial({ color: '#8c3b24' }), 1.2, 1.15, 0.45, front); dr.rotation.y = 1.1; }
  // 창문 (뒤 벽 가운데) + 커튼
  const winMat = new THREE.MeshStandardMaterial({ color: '#bfe0ff', emissive: '#8fbfff', emissiveIntensity: 0.6 });
  const win = new THREE.Group(); win.position.set(0, 2.3, 0.03); back.add(win);
  box(1.8, 1.3, 0.02, winMat, 0, 0, 0, win);
  for (const [w, h, x, y] of [[2.0, 0.12, 0, 0.7], [2.0, 0.12, 0, -0.7], [0.12, 1.5, -0.95, 0], [0.12, 1.5, 0.95, 0], [0.07, 1.3, 0, 0], [1.8, 0.07, 0, 0]]) box(w, h, 0.1, darkWood, x, y, 0.04, win);
  box(2.2, 0.1, 0.3, darkWood, 0, -0.78, 0.12, win);
  const curtain = new THREE.MeshStandardMaterial({ color: '#f6e3c4', roughness: 1 });
  for (const sx of [-1, 1]) box(0.45, 1.6, 0.06, curtain, sx * 1.25, 0.05, 0.12, win);
  // 벽 등
  for (const [wall, x] of [[left, 0], [right, 0]]) {
    const l = new THREE.Group(); l.position.set(x, 2.8, 0.1); wall.add(l);
    box(0.12, 0.3, 0.12, darkWood, 0, 0, 0, l);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff1c8', emissive: '#ffc46b', emissiveIntensity: 1.6 })); b.position.set(0, 0.2, 0.18); l.add(b);
    l.add(glowAt(THREE, [0, 0.2, 0.25], '#ffcf80', 1.4, 0.5));
  }
  // 액자 (십자가 그림)
  { const f = box(0.8, 1.0, 0.06, darkWood, -3.2, 2.6, 0.05, back); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.85), new THREE.MeshStandardMaterial({ map: canvasTex(THREE, 128, 160, (x, w, h) => { x.fillStyle = '#fff5dd'; x.fillRect(0, 0, w, h); x.fillStyle = '#c9935f'; x.fillRect(56, 30, 16, 100); x.fillRect(30, 58, 68, 16); }) })); p.position.set(-3.2, 2.6, 0.09); back.add(p); }
  // 화분
  { const p = new THREE.Group(); p.position.set(5.6, 0, 4.1); g.add(p); box(0.5, 0.5, 0.5, new THREE.MeshStandardMaterial({ color: '#c8693e' }), 0, 0.25, 0, p); for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshStandardMaterial({ color: '#4f9a45' })); l.scale.set(0.5, 1.3, 0.25); l.position.set(Math.cos(i) * 0.12, 0.8, Math.sin(i) * 0.12); l.rotation.set(Math.sin(i) * 0.5, i, 0); p.add(l); } colliders.circles.push({ x: 5.6, z: 4.1, r: 0.4 }); }

  // ── 가구 ──
  const fabric = { bed: new THREE.MeshStandardMaterial({ roughness: 0.95 }), desk: new THREE.MeshStandardMaterial({ roughness: 0.7 }), rug: new THREE.MeshStandardMaterial({ roughness: 1 }) };
  const plain = { bed: new THREE.MeshStandardMaterial({ roughness: 0.95 }), desk: new THREE.MeshStandardMaterial({ roughness: 0.7 }) };
  // 침대 (왼쪽 뒤)
  {
    const b = new THREE.Group(); b.position.set(-4.3, 0, -2.6); g.add(b);
    box(2.1, 0.45, 3.3, wood, 0, 0.3, 0, b);
    box(2.3, 1.5, 0.2, wood, 0, 0.75, -1.7, b);
    box(2.3, 0.85, 0.16, wood, 0, 0.45, 1.68, b);
    const hb = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.2, 24, 1, false, -Math.PI / 2, Math.PI), wood); hb.rotation.x = Math.PI / 2; hb.position.set(0, 1.5, -1.7); hb.scale.set(1, 1, 0.5); hb.castShadow = true; b.add(hb);
    box(1.95, 0.3, 3.1, white, 0, 0.66, 0, b);
    const pil = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.9, 6, 12), plain.bed); pil.rotation.z = Math.PI / 2; pil.position.set(0, 0.95, -1.15); pil.scale.z = 0.6; pil.castShadow = true; b.add(pil);
    const blanket = box(2.05, 0.14, 2.1, fabric.bed, 0, 0.86, 0.45, b);
    box(0.06, 0.55, 2.1, fabric.bed, -1.02, 0.62, 0.45, b); box(0.06, 0.55, 2.1, fabric.bed, 1.02, 0.62, 0.45, b);
    const fold = box(2.05, 0.1, 0.35, white, 0, 0.95, -0.55, b);
    const teddy = new THREE.Group(); teddy.position.set(0.55, 1.0, -1.1); b.add(teddy);
    const tm = new THREE.MeshStandardMaterial({ color: '#c08a5c' });
    for (const [r, y] of [[0.2, 0.1], [0.15, 0.38]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), tm); s.position.y = y; teddy.add(s); }
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), tm); e.position.set(sx * 0.11, 0.5, 0); teddy.add(e); }
    colliders.boxes.push({ minX: -5.4, maxX: -3.2, minZ: -4.4, maxZ: -0.8 });
  }
  // 책상 + 책장 일체형 (오른쪽 뒤, 뒤 벽에 붙임)
  {
    const d = new THREE.Group(); d.position.set(3.7, 0, -4.35); g.add(d);
    const top = new THREE.MeshStandardMaterial({ color: '#e7c9a0', roughness: 0.7 });
    box(3.2, 0.12, 1.1, top, 0, 1.15, 0.2, d);
    box(0.12, 1.1, 1.0, fabric.desk, -1.5, 0.55, 0.2, d);
    box(1.0, 1.1, 1.0, fabric.desk, 1.05, 0.55, 0.2, d);
    for (const y of [0.3, 0.75]) { box(0.85, 0.36, 0.04, plain.desk, 1.05, y, 0.72, d); box(0.25, 0.05, 0.05, darkWood, 1.05, y + 0.05, 0.75, d); }
    // 위쪽 책장
    box(3.2, 2.3, 0.45, fabric.desk, 0, 2.35, -0.12, d);
    box(3.0, 2.1, 0.05, new THREE.MeshStandardMaterial({ color: '#f4ead8' }), 0, 2.35, 0.11, d);
    const cols = ['#e57373', '#64b5f6', '#81c784', '#ffd54f', '#ba68c8', '#ff8a65', '#4db6ac', '#90a4ae'];
    for (let r = 0; r < 3; r++) {
      box(3.0, 0.06, 0.4, plain.desk, 0, 1.55 + r * 0.7, 0.0, d);
      if (r < 2) for (let k = 0; k < 11; k++) { if (r === 1 && k > 6) break; const bk = box(0.16 + (k % 3) * 0.03, 0.42 + (k % 2) * 0.08, 0.3, new THREE.MeshStandardMaterial({ color: cols[(k + r * 3) % 8] }), -1.35 + k * 0.24, 1.82 + r * 0.7, 0.05, d); if (k === 10) bk.rotation.z = 0.25; }
    }
    // 작은 지구본·화분 (책장 2층 오른쪽)
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshStandardMaterial({ color: '#5bb8f0' })); gl.position.set(1.1, 2.6, 0.05); d.add(gl);
    // 책상 위: 스탠드, 성경, 연필꽂이
    const lamp = new THREE.Group(); lamp.position.set(-1.1, 1.21, 0.3); d.add(lamp);
    box(0.3, 0.05, 0.3, darkWood, 0, 0, 0, lamp); box(0.04, 0.55, 0.04, darkWood, 0, 0.28, 0, lamp);
    const sh = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.22, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffcc77', emissiveIntensity: 0.8, side: THREE.DoubleSide })); sh.position.y = 0.6; lamp.add(sh);
    box(0.4, 0.07, 0.3, new THREE.MeshStandardMaterial({ color: '#6b2f22' }), 0.1, 1.25, 0.35, d);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 10), new THREE.MeshStandardMaterial({ color: '#ffb74d' })); cup.position.set(0.55, 1.31, 0.2); d.add(cup);
    // 의자
    const ch = new THREE.Group(); ch.position.set(3.4, 0, -2.9); g.add(ch);
    box(0.65, 0.08, 0.6, wood, 0, 0.62, 0, ch); box(0.65, 0.7, 0.07, wood, 0, 1.0, 0.3, ch);
    for (const [x, z] of [[-0.28, -0.25], [0.28, -0.25], [-0.28, 0.25], [0.28, 0.25]]) box(0.07, 0.62, 0.07, wood, x, 0.31, z, ch);
    colliders.boxes.push({ minX: 2.0, maxX: 5.4, minZ: -5, maxZ: -3.4 });
    colliders.circles.push({ x: 3.4, z: -2.9, r: 0.4 });
  }
  // 러그 (가운데)
  {
    const rug = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), fabric.rug); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.015, 0.6); rug.scale.y = 0.75; rug.receiveShadow = true; g.add(rug);
    const rim = new THREE.Mesh(new THREE.RingGeometry(2.35, 2.5, 48), new THREE.MeshStandardMaterial({ color: '#fff8ea', roughness: 1 })); rim.rotation.x = -Math.PI / 2; rim.position.set(0, 0.016, 0.6); rim.scale.y = 0.75; g.add(rim);
  }
  function setDeco(deco) {
    const d = { ...DEFAULT_HOUSE, ...(deco || {}) };
    for (const k of ['bed', 'desk', 'rug']) {
      const { c = 0, p = 0 } = d[k] || {};
      const tex = patternTex(THREE, c, p, k === 'rug' ? [3, 3] : k === 'bed' ? [2, 2] : [1.5, 1.5]);
      fabric[k].map = tex; fabric[k].color.set('#ffffff'); fabric[k].needsUpdate = true;
      if (plain[k]) { plain[k].color.set(COLORS[c][1]).lerp(new THREE.Color('#ffffff'), k === 'bed' ? 0.75 : 0.35); }
    }
  }
  setDeco(DEFAULT_HOUSE);
  return {
    group: g, updateWalls: shell.updateWalls, colliders, setDeco,
    bounds: { minX: ROOM.minX + 0.45, maxX: ROOM.maxX - 0.45, minZ: ROOM.minZ + 0.45, maxZ: ROOM.maxZ - 0.5 },
    spots: { spawn: [0, ROOM.maxZ - 1.3], exit: [0, ROOM.maxZ - 0.7], bed: [-4.3, -0.4], desk: [3.4, -2.2] },
    update: () => {},
  };
}
