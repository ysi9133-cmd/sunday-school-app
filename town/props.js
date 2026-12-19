// 마을 물건 3D 모델 + 상점 목록 (오리지널 디자인)
// 한 칸 = 2 x 2 (가운데 0,0 / 바닥 y=0). makeProp(THREE, key) → Group
import { createSnowyPine } from './cabin3d.js';
import { model } from './assets.js';
import { THEMES, THEME_ITEMS, THEME_PROPS } from './themes.js';
export { THEMES };

// [key, 이름, 가격(표시용, 실제 가격은 서버 village_shop), 부딪힘 반지름(0=지나갈 수 있음)]
export const VILLAGE_ITEMS = [
  ['flower_red', '빨간 꽃', 1, 0], ['flower_yellow', '노란 꽃', 1, 0], ['grass', '풀숲', 1, 0], ['rock', '돌멩이', 1, 0.5],
  ['path', '돌길', 1, 0], ['fence', '울타리', 1, -1], ['bush', '동글 덤불', 2, 0.7], ['tree', '나무', 2, 0.5],
  ['pine', '전나무', 2, 0.5], ['gift', '선물 상자', 2, 0.5], ['mailbox', '우체통', 2, 0.3], ['snowman', '눈사람', 3, 0.6],
  ['apple_tree', '사과나무', 3, 0.5], ['bench', '벤치', 3, -1], ['lamp', '가로등', 3, 0.25], ['sled', '썰매', 3, 0.6],
  ['candles', '촛불', 3, 0.4], ['pond', '얼음 연못', 4, 0], ['campfire', '모닥불', 4, 0.7], ['star_lamp', '별 등불', 4, 0.25],
  ['tent', '텐트', 5, 0.9], ['xmas_tree', '크리스마스트리', 6, 0.8], ['igloo', '이글루', 7, 0.95], ['house', '작은 집', 8, 0.95],
  ['chapel', '작은 예배당', 12, 0.95],
  ['flower_white', '하얀 꽃', 1, 0], ['hedge', '네모 덤불', 2, -1], ['chick', '아기 새', 3, 0], ['picnic', '소풍 돗자리', 4, 0],
  ['big_tree', '큰 나무', 4, 0.6], ['fountain', '분수', 6, 0.95],
];
VILLAGE_ITEMS.push(...THEME_ITEMS.map(([k, n, p, r]) => [k, n, p, r]));
export const ITEM_THEME = Object.fromEntries(THEME_ITEMS.map((t) => [t[0], t[4]]));
// 점프해서 올라설 수 있는 물건의 윗면 높이
const ITEM_TOP = { rock: 0.6, moon_rocks: 0.45, bench: 0.5, gift: 0.74 };
export const ITEM = Object.fromEntries(VILLAGE_ITEMS.map(([k, n, p, r]) => [k, { name: n, price: p, r, top: ITEM_TOP[k] }]));

const matCache = new Map();
function mat(THREE, color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o }));
  return matCache.get(key);
}
let glowTexture = null;
function glow(THREE, color, size, op = 0.7) {
  if (!glowTexture) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    glowTexture = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.set(size, size, 1); s.userData.base = op;
  return s;
}

export function makeProp(THREE, key) {
  const g = new THREE.Group();
  const SNOW = mat(THREE, '#f3f7ff', { emissive: '#2b3a5c', emissiveIntensity: 0.25 });
  const WOOD = mat(THREE, '#9a6232'), DARKWOOD = mat(THREE, '#5b3a22');
  const m = (geo, material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, material); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  const sph = (r, ws = 14, hs = 10, ...rest) => new THREE.SphereGeometry(r, ws, hs, ...rest);
  const anim = [];
  const flowers = (petal, center) => {
    for (const [x, z, h] of [[-0.35, -0.2, 0.55], [0.3, -0.3, 0.45], [0, 0.3, 0.62], [-0.3, 0.45, 0.4], [0.45, 0.35, 0.5]]) {
      m(new THREE.CylinderGeometry(0.025, 0.025, h, 6), mat(THREE, '#3f9a3a'), x, h / 2, z);
      const leaf = m(sph(0.08, 8, 6), mat(THREE, '#4fb048'), x + 0.07, h * 0.45, z); leaf.scale.set(1, 0.35, 0.6);
      for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.28; const p = m(sph(0.07, 8, 6), mat(THREE, petal), x + Math.cos(a) * 0.08, h, z + Math.sin(a) * 0.08); p.scale.y = 0.5; }
      m(sph(0.055, 8, 6), mat(THREE, center), x, h + 0.02, z);
    }
    const base = m(sph(0.5, 14, 8), mat(THREE, '#6cc04a'), 0, -0.36, 0); base.scale.set(1.3, 0.8, 1.3);
  };
  const roundTree = (apples) => {
    m(new THREE.CylinderGeometry(0.13, 0.18, 1.3, 8), WOOD, 0, 0.65, 0);
    const leaf = mat(THREE, '#2f8f3e');
    for (const [x, y, z, r] of [[0, 1.7, 0, 0.75], [-0.45, 1.45, 0.15, 0.5], [0.45, 1.5, -0.1, 0.55], [0.1, 1.55, 0.45, 0.5]]) {
      m(sph(r, 16, 12), leaf, x, y, z);
      const cap = m(sph(r * 0.85, 16, 8, 0, 6.3, 0, 1.2), SNOW, x, y + r * 0.25, z); cap.scale.y = 0.7;
    }
    if (apples) for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1.3 + (i % 3) * 0.25; m(sph(0.09, 10, 8), mat(THREE, '#e0302f', { roughness: 0.4 }), Math.cos(a) * 0.72, y, Math.sin(a) * 0.72); }
  };
  const tt = (k, o = {}) => { const t = model(k, o); g.add(t); return t; };
  switch (key) {
    case 'tree': tt('tt/park/tree', { s: 0.78, fol: true }); g.userData.key = key; return g;
    case 'big_tree': tt('tt/park/tree_large', { s: 0.85, fol: true }); return g;
    case 'apple_tree': { tt('tt/park/tree', { s: 0.8, fol: true }); for (let i = 0; i < 7; i++) { const a = i * 0.9; const ap = tt('tt/picnic/apple', { s: 0.5, x: Math.cos(a) * 0.82, z: Math.sin(a) * 0.82 }); ap.position.y = 1.5 + (i % 3) * 0.32; } return g; }
    case 'pine': tt('tt/house/tree', { s: 0.82, fol: true }); return g;
    case 'bush': tt('tt/park/bush_large', { s: 0.95, fol: true }); return g;
    case 'grass': for (const [x, z, k] of [[-0.4, -0.3, 'A'], [0.35, -0.2, 'B'], [0, 0.35, 'A'], [-0.35, 0.45, 'B'], [0.45, 0.4, 'A']]) tt('tt/park/grass_' + k, { s: 1.1, x, z, ry: x * 7, fol: true }); return g;
    case 'path': tt('tt/park/cobble_stones_large', { s: 0.95, ry: 0.3 }); return g;
    case 'fence': tt('tt/house/fence_straight_long', { s: 0.8 }).scale.x = 0.8; return g;
    case 'bench': tt('tt/park/bench', { s: 0.9 }); return g;
    case 'lamp': tt('tt/park/street_lantern', { s: 0.62 }); return g;
    case 'mailbox': tt('tt/house/mailbox', { s: 0.95 }); return g;
    case 'fountain': tt('tt/park/fountain', { s: 0.47 }); return g;
    case 'hedge': tt('tt/park/hedge_straight', { s: 0.95, fol: true }); return g;
    case 'flower_white': for (const [x, z, k] of [[-0.35, -0.25, 'A'], [0.3, -0.3, 'B'], [0, 0.3, 'A'], [-0.4, 0.4, 'A'], [0.45, 0.35, 'B'], [0.05, -0.05, 'A']]) tt('tt/park/flower_' + k, { s: 1.6, x, z, ry: x * 9 }); tt('tt/park/grass_A', { s: 0.8, x: 0.2, z: 0.1, fol: true }); return g;
    case 'chick': { const birds = [tt('tt/park/bird', { s: 0.9, x: -0.3, z: 0.1 }), tt('tt/park/bird', { s: 0.75, x: 0.35, z: -0.2, ry: 1 }), tt('tt/park/bird', { s: 0.65, x: 0.2, z: 0.45, ry: -0.8 })];
      birds.forEach((b) => (b.userData.live = true)); anim.push((t) => birds.forEach((b, i) => { b.position.y = Math.abs(Math.sin(t * 6 + i * 2)) * 0.12; b.rotation.y = Math.sin(t * 0.8 + i) * 1.2; }));
      g.userData.update = (t) => anim.forEach((f) => f(t)); g.userData.key = key; return g; }
    case 'picnic': tt('tt/picnic/picnic_blanket_red', { s: 0.42 }); tt('tt/picnic/picnic_basket_round', { s: 0.55, x: -0.4, z: -0.2 }); tt('tt/picnic/teapot', { s: 0.45, x: 0.4, z: 0.25 }); tt('tt/picnic/apple', { s: 0.6, x: 0.1, z: -0.4 }); return g;
    case 'flower_red': flowers('#ff5a5f', '#ffd23f'); break;
    case 'flower_yellow': flowers('#ffcc33', '#e8890c'); break;
    case 'grass': {
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4, r = 0.15 + (i % 5) * 0.1, h = 0.35 + (i % 4) * 0.12;
        const c = m(new THREE.ConeGeometry(0.06, h, 5), mat(THREE, i % 2 ? '#3e9e3a' : '#5cc152'), Math.cos(a) * r, h / 2, Math.sin(a) * r);
        c.rotation.z = Math.cos(a) * 0.25; c.rotation.x = Math.sin(a) * 0.25;
      }
      const s = m(sph(0.55, 14, 8), SNOW, 0, -0.38, 0); s.scale.set(1.2, 0.75, 1.2); break;
    }
    case 'rock': {
      const r1 = m(new THREE.DodecahedronGeometry(0.5, 0), mat(THREE, '#8e97a2', { flatShading: true }), 0, 0.3, 0); r1.scale.set(1, 0.7, 0.85);
      const r2 = m(new THREE.DodecahedronGeometry(0.28, 0), mat(THREE, '#a3abb5', { flatShading: true }), 0.45, 0.15, 0.3); r2.rotation.y = 1;
      const cap = m(sph(0.4, 14, 8, 0, 6.3, 0, 0.9), SNOW, 0, 0.36, 0); cap.scale.set(1, 0.5, 0.85); break;
    }
    case 'path': {
      const st = mat(THREE, '#b9b0a0', { roughness: 0.95 });
      for (const [x, z, r] of [[-0.5, -0.5, 0.42], [0.5, -0.45, 0.38], [-0.45, 0.5, 0.4], [0.5, 0.5, 0.42], [0, 0, 0.3]]) {
        const s = m(new THREE.CylinderGeometry(r, r * 1.05, 0.08, 9), st, x, 0.03, z); s.rotation.y = x * 3; s.castShadow = false;
      }
      break;
    }
    case 'fence': {
      const w = mat(THREE, '#e7b77a');
      for (const x of [-0.8, 0, 0.8]) { m(new THREE.BoxGeometry(0.14, 0.9, 0.14), w, x, 0.45, 0); m(new THREE.ConeGeometry(0.11, 0.16, 4), w, x, 0.98, 0).rotation.y = Math.PI / 4; m(sph(0.09, 8, 6), SNOW, x, 1.05, 0).scale.y = 0.5; }
      for (const y of [0.35, 0.68]) m(new THREE.BoxGeometry(2, 0.1, 0.06), w, 0, y, 0.08);
      m(new THREE.BoxGeometry(2, 0.05, 0.12), SNOW, 0, 0.75, 0.08); break;
    }
    case 'bush': {
      const l = mat(THREE, '#3c9a45');
      for (const [x, y, z, r] of [[-0.35, 0.35, 0, 0.42], [0.35, 0.35, 0.05, 0.42], [0, 0.55, 0, 0.5], [0, 0.3, 0.3, 0.35]]) { m(sph(r), l, x, y, z); m(sph(r * 0.8, 14, 8, 0, 6.3, 0, 1.1), SNOW, x, y + r * 0.3, z).scale.y = 0.6; }
      for (let i = 0; i < 6; i++) m(sph(0.05, 8, 6), mat(THREE, '#d8263a', { roughness: 0.3 }), Math.cos(i * 2) * 0.5, 0.4 + (i % 3) * 0.12, Math.sin(i * 2) * 0.45);
      break;
    }
    case 'tree': roundTree(false); break;
    case 'apple_tree': roundTree(true); break;
    case 'pine': g.add(createSnowyPine(THREE, { height: 2.6, seed: 17 })); break;
    case 'xmas_tree': {
      const t = createSnowyPine(THREE, { height: 3.4, decorated: true, seed: 29 });
      g.add(t); anim.push(t.userData.update);
      for (const [x, z, c] of [[0.6, 0.5, '#e8384f'], [-0.55, 0.55, '#3d8bff'], [0.1, 0.8, '#ffd23f']]) {
        const b = m(new THREE.BoxGeometry(0.32, 0.26, 0.32), mat(THREE, c), x, 0.13, z); b.rotation.y = x;
        m(new THREE.BoxGeometry(0.34, 0.27, 0.06), mat(THREE, '#ffffff'), x, 0.135, z).rotation.y = x;
      }
      const gl = glow(THREE, '#ffd36a', 3, 0.35); gl.position.y = 2; g.add(gl);
      break;
    }
    case 'gift': {
      for (const [x, z, s, c, rc] of [[-0.3, -0.1, 0.55, '#e8384f', '#ffd23f'], [0.35, 0.2, 0.42, '#3fae5e', '#ffffff'], [-0.05, 0.45, 0.32, '#4a7bd8', '#ff8fb1']]) {
        const bx = m(new THREE.BoxGeometry(s, s, s), mat(THREE, c), x, s / 2, z); bx.rotation.y = x * 2;
        const r1 = m(new THREE.BoxGeometry(s + 0.02, s + 0.02, s * 0.18), mat(THREE, rc), x, s / 2, z); r1.rotation.y = x * 2;
        const r2 = m(new THREE.BoxGeometry(s * 0.18, s + 0.02, s + 0.02), mat(THREE, rc), x, s / 2, z); r2.rotation.y = x * 2;
        for (const sx of [-1, 1]) { const b = m(new THREE.TorusGeometry(s * 0.14, s * 0.05, 6, 12), mat(THREE, rc), x + sx * s * 0.1, s + s * 0.1, z); b.rotation.set(0, x * 2, sx * 0.5); }
      }
      break;
    }
    case 'mailbox': {
      m(new THREE.BoxGeometry(0.12, 1.0, 0.12), DARKWOOD, 0, 0.5, 0);
      m(new THREE.CylinderGeometry(0.25, 0.25, 0.6, 16), mat(THREE, '#d8423f'), 0, 1.1, 0).rotation.x = Math.PI / 2;
      m(new THREE.BoxGeometry(0.5, 0.25, 0.6), mat(THREE, '#d8423f'), 0, 0.98, 0);
      m(new THREE.BoxGeometry(0.03, 0.3, 0.12), mat(THREE, '#ffd23f'), 0.27, 1.25, -0.1);
      m(new THREE.BoxGeometry(0.52, 0.06, 0.62), SNOW, 0, 1.36, 0);
      m(new THREE.BoxGeometry(0.2, 0.03, 0.01), mat(THREE, '#222'), 0, 1.0, 0.305);
      break;
    }
    case 'snowman': {
      m(sph(0.55, 20, 16), SNOW, 0, 0.5, 0);
      m(sph(0.4, 20, 16), SNOW, 0, 1.2, 0);
      m(sph(0.3, 20, 16), SNOW, 0, 1.75, 0);
      const coal = mat(THREE, '#222', { roughness: 0.5 });
      for (const x of [-0.1, 0.1]) m(sph(0.04, 8, 6), coal, x, 1.82, 0.26);
      for (let i = 0; i < 5; i++) m(sph(0.025, 6, 5), coal, (i - 2) * 0.06, 1.66 - Math.abs(i - 2) * -0.015 - 0.03, 0.27);
      const n = m(new THREE.ConeGeometry(0.05, 0.25, 8), mat(THREE, '#ff8a2a'), 0, 1.74, 0.38); n.rotation.x = Math.PI / 2;
      for (const y of [1.0, 1.25]) m(sph(0.035, 8, 6), coal, 0, y, 0.39);
      const sc = m(new THREE.TorusGeometry(0.3, 0.07, 8, 20), mat(THREE, '#e0324b'), 0, 1.5, 0); sc.rotation.x = Math.PI / 2;
      m(new THREE.BoxGeometry(0.12, 0.35, 0.05), mat(THREE, '#e0324b'), 0.15, 1.33, 0.3).rotation.z = 0.2;
      m(new THREE.CylinderGeometry(0.25, 0.25, 0.04, 16), coal, 0, 2.0, 0);
      m(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 16), coal, 0, 2.17, 0);
      for (const s of [-1, 1]) { const a = m(new THREE.CylinderGeometry(0.02, 0.025, 0.7, 5), DARKWOOD, s * 0.6, 1.35, 0); a.rotation.z = s * 1.0; }
      break;
    }
    case 'bench': {
      const w = mat(THREE, '#c98a4b'), iron = mat(THREE, '#4a505c', { metalness: 0.5 });
      for (const z of [-0.12, 0.06, 0.24]) m(new THREE.BoxGeometry(1.7, 0.06, 0.15), w, 0, 0.5, z);
      for (const y of [0.75, 0.95]) m(new THREE.BoxGeometry(1.7, 0.13, 0.05), w, 0, y, -0.28);
      for (const x of [-0.7, 0.7]) { m(new THREE.BoxGeometry(0.07, 0.5, 0.5), iron, x, 0.25, 0); m(new THREE.BoxGeometry(0.06, 0.7, 0.06), iron, x, 0.75, -0.3); }
      m(new THREE.BoxGeometry(1.6, 0.05, 0.4), SNOW, 0, 0.55, 0.05);
      break;
    }
    case 'lamp': case 'star_lamp': {
      const iron = mat(THREE, '#3b4250', { metalness: 0.5, roughness: 0.5 });
      m(new THREE.CylinderGeometry(0.16, 0.22, 0.25, 10), iron, 0, 0.12, 0);
      m(new THREE.CylinderGeometry(0.05, 0.07, 2.4, 8), iron, 0, 1.3, 0);
      const light = new THREE.MeshStandardMaterial({ color: '#ffe3a0', emissive: '#ffb648', emissiveIntensity: 2 });
      if (key === 'lamp') {
        m(new THREE.CylinderGeometry(0.17, 0.12, 0.35, 6), light, 0, 2.65, 0);
        m(new THREE.ConeGeometry(0.3, 0.25, 6), iron, 0, 2.95, 0);
        m(sph(0.17, 10, 6), SNOW, 0, 3.07, 0).scale.y = 0.4;
        const gl = glow(THREE, '#ffbe6b', 2.6, 0.7); gl.position.y = 2.65; g.add(gl); anim.push((t) => gl.material.opacity = 0.62 + Math.sin(t * 5) * 0.05);
      } else {
        const sh = new THREE.Shape();
        for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.16 : 0.38; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
        const star = m(new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }), new THREE.MeshStandardMaterial({ color: '#ffe066', emissive: '#ffc400', emissiveIntensity: 2 }), 0, 2.85, -0.05);
        star.userData.live = true;
        const gl = glow(THREE, '#ffd84a', 3, 0.75); gl.position.y = 2.85; g.add(gl);
        anim.push((t) => { star.rotation.y = Math.sin(t * 0.8) * 0.5; gl.material.opacity = 0.6 + Math.sin(t * 3) * 0.15; });
      }
      break;
    }
    case 'sled': {
      const red = mat(THREE, '#c8323c'), gold = mat(THREE, '#e5b547', { metalness: 0.8, roughness: 0.3 });
      for (const z of [-0.35, 0.35]) {
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.8, 0.05, z), new THREE.Vector3(0.6, 0.05, z), new THREE.Vector3(0.85, 0.2, z), new THREE.Vector3(0.75, 0.45, z)]);
        m(new THREE.TubeGeometry(curve, 24, 0.035, 6), gold);
        for (const x of [-0.5, 0.3]) m(new THREE.BoxGeometry(0.05, 0.3, 0.05), gold, x, 0.2, z);
      }
      for (let i = 0; i < 5; i++) m(new THREE.BoxGeometry(0.22, 0.05, 0.9), red, -0.6 + i * 0.26, 0.37, 0);
      m(new THREE.BoxGeometry(1.2, 0.05, 0.75), SNOW, -0.1, 0.42, 0);
      break;
    }
    case 'candles': {
      m(new THREE.CylinderGeometry(0.5, 0.55, 0.12, 20), mat(THREE, '#c9a46a', { metalness: 0.6, roughness: 0.35 }), 0, 0.06, 0);
      const flames = [];
      for (const [x, z, h] of [[-0.22, 0.05, 0.6], [0.2, -0.08, 0.85], [0.02, 0.25, 0.45]]) {
        m(new THREE.CylinderGeometry(0.09, 0.09, h, 14), mat(THREE, '#fff6e6'), x, 0.12 + h / 2, z);
        const f = m(new THREE.ConeGeometry(0.05, 0.16, 8), new THREE.MeshBasicMaterial({ color: '#ffcf5a' }), x, 0.12 + h + 0.1, z); f.castShadow = false; f.userData.live = true;
        flames.push(f);
        const gl = glow(THREE, '#ffb648', 0.9, 0.8); gl.position.set(x, 0.12 + h + 0.1, z); g.add(gl);
      }
      anim.push((t) => flames.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * 13 + i * 2) * 0.2; f.rotation.z = Math.sin(t * 7 + i) * 0.1; }));
      break;
    }
    case 'pond': {
      const rim = mat(THREE, '#8e97a2', { flatShading: true });
      const ice = m(new THREE.CylinderGeometry(0.9, 0.9, 0.04, 28), mat(THREE, '#6fb2e8', { roughness: 0.05, metalness: 0.2, emissive: '#1d4f86', emissiveIntensity: 0.35 }), 0, 0.03, 0); ice.scale.z = 0.8; ice.castShadow = false;
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28; const r = m(new THREE.DodecahedronGeometry(0.15, 0), rim, Math.cos(a) * 0.92, 0.06, Math.sin(a) * 0.75); r.scale.y = 0.6; r.rotation.y = i; }
      for (const [x, z] of [[-0.3, 0.1], [0.25, -0.2]]) { const l = m(new THREE.BoxGeometry(0.4, 0.005, 0.02), mat(THREE, '#ffffff'), x, 0.055, z); l.rotation.y = x * 4; l.castShadow = false; }
      break;
    }
    case 'campfire': {
      const st = mat(THREE, '#7d838d', { flatShading: true });
      for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; const r = m(new THREE.DodecahedronGeometry(0.16, 0), st, Math.cos(a) * 0.5, 0.1, Math.sin(a) * 0.5); r.rotation.y = i; }
      for (let i = 0; i < 4; i++) { const l = m(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 8), DARKWOOD, 0, 0.12, 0); l.rotation.set(Math.PI / 2 - 0.5, (i / 4) * Math.PI, 0); }
      const fm = [new THREE.MeshBasicMaterial({ color: '#ff7a1a' }), new THREE.MeshBasicMaterial({ color: '#ffc23a' })];
      const flames = [];
      for (let i = 0; i < 5; i++) {
        const f = m(new THREE.ConeGeometry(0.16 - i * 0.02, 0.5 + (i % 2) * 0.2, 7), fm[i % 2], Math.cos(i * 2.3) * 0.08, 0.38, Math.sin(i * 2.3) * 0.08);
        f.castShadow = false; f.userData.live = true; flames.push(f);
      }
      const gl = glow(THREE, '#ff9a3a', 3.5, 0.8); gl.position.y = 0.6; g.add(gl);
      anim.push((t) => { flames.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * 11 + i * 1.7) * 0.25; f.scale.x = f.scale.z = 1 + Math.sin(t * 9 + i) * 0.1; }); gl.material.opacity = 0.7 + Math.sin(t * 13) * 0.1; });
      g.userData.warm = true;
      break;
    }
    case 'tent': {
      const cloth = mat(THREE, '#ff8a3d'), cloth2 = mat(THREE, '#f07a2d');
      for (const sx of [-1, 1]) {
        const p = m(new THREE.BoxGeometry(1.7, 0.05, 1.7), sx < 0 ? cloth : cloth2, sx * 0.45, 0.7, 0); p.rotation.z = -sx * 1.0;
        const sn = m(new THREE.BoxGeometry(0.9, 0.06, 1.66), SNOW, sx * 0.22, 1.08, 0); sn.rotation.z = -sx * 1.0;
      }
      const tri = new THREE.Shape(); tri.moveTo(-0.88, 0); tri.lineTo(0.88, 0); tri.lineTo(0, 1.37); tri.closePath();
      const back = m(new THREE.ShapeGeometry(tri), mat(THREE, '#e86f22', { side: THREE.DoubleSide }), 0, 0, -0.8);
      const door = new THREE.Shape(); door.moveTo(-0.4, 0); door.lineTo(0.4, 0); door.lineTo(0, 0.9); door.closePath();
      m(new THREE.ShapeGeometry(door), mat(THREE, '#4a2410', { side: THREE.DoubleSide }), 0, 0.01, 0.8);
      m(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 5), DARKWOOD, 0, 1.65, 0.8);
      m(new THREE.BoxGeometry(0.3, 0.18, 0.01), mat(THREE, '#ffd23f'), 0.15, 1.85, 0.8);
      break;
    }
    case 'igloo': {
      const ice = new THREE.MeshStandardMaterial({ color: '#eef6ff', roughness: 0.6, emissive: '#2b3a5c', emissiveIntensity: 0.25, map: brickTex(THREE) });
      m(new THREE.SphereGeometry(0.95, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), ice, 0, 0, 0);
      const tun = m(new THREE.CylinderGeometry(0.42, 0.42, 0.6, 16, 1, false, 0, Math.PI), ice, 0, 0, 0.85); tun.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
      const hole = m(new THREE.CircleGeometry(0.32, 16, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#4a3a2a' }), 0, 0.0, 1.16); hole.castShadow = false;
      const gl = glow(THREE, '#ffb554', 1.2, 0.6); gl.position.set(0, 0.2, 1.2); g.add(gl);
      break;
    }
    case 'house': {
      const wall = mat(THREE, '#fff2d8'), roof = mat(THREE, '#c94a3c');
      m(new THREE.BoxGeometry(1.5, 1.1, 1.3), wall, 0, 0.55, 0);
      for (const s of [-1, 1]) { const r = m(new THREE.BoxGeometry(1.15, 0.08, 1.55), roof, s * 0.42, 1.4, 0); r.rotation.z = -s * 0.7; const sn = m(new THREE.BoxGeometry(1.1, 0.1, 1.5), SNOW, s * 0.45, 1.47, 0); sn.rotation.z = -s * 0.7; }
      const gable = new THREE.Shape(); gable.moveTo(-0.75, 0); gable.lineTo(0.75, 0); gable.lineTo(0, 0.62); gable.closePath();
      for (const z of [0.651, -0.651]) { const gm = m(new THREE.ShapeGeometry(gable), wall, 0, 1.1, z); if (z < 0) gm.rotation.y = Math.PI; }
      m(new THREE.BoxGeometry(0.36, 0.65, 0.05), mat(THREE, '#8a5530'), 0, 0.33, 0.66);
      const win = new THREE.MeshStandardMaterial({ color: '#ffd28a', emissive: '#ffa53a', emissiveIntensity: 1.5 });
      for (const x of [-0.45, 0.45]) m(new THREE.BoxGeometry(0.28, 0.28, 0.05), win, x, 0.65, 0.66);
      m(new THREE.BoxGeometry(0.2, 0.45, 0.2), mat(THREE, '#7a7f88'), 0.4, 1.6, -0.2);
      const gl = glow(THREE, '#ffb554', 1.6, 0.45); gl.position.set(0, 0.6, 0.9); g.add(gl);
      break;
    }
    case 'chapel': {
      const wall = mat(THREE, '#fbfbf7'), roof = mat(THREE, '#3f6fcf'), gold = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#c89400', emissiveIntensity: 0.8, metalness: 0.5, roughness: 0.3 });
      m(new THREE.BoxGeometry(1.4, 1.2, 1.7), wall, 0, 0.6, -0.1);
      for (const s of [-1, 1]) { const r = m(new THREE.BoxGeometry(1.0, 0.08, 1.9), roof, s * 0.38, 1.5, -0.1); r.rotation.z = -s * 0.85; const sn = m(new THREE.BoxGeometry(0.95, 0.09, 1.85), SNOW, s * 0.4, 1.56, -0.1); sn.rotation.z = -s * 0.85; }
      const gable = new THREE.Shape(); gable.moveTo(-0.7, 0); gable.lineTo(0.7, 0); gable.lineTo(0, 0.8); gable.closePath();
      for (const z of [0.751, -0.951]) { const gm = m(new THREE.ShapeGeometry(gable), wall, 0, 1.2, z); if (z < 0) gm.rotation.y = Math.PI; }
      m(new THREE.BoxGeometry(0.5, 0.9, 0.5), wall, 0, 2.1, 0.45);
      m(new THREE.ConeGeometry(0.42, 0.7, 4), roof, 0, 2.9, 0.45).rotation.y = Math.PI / 4;
      m(new THREE.BoxGeometry(0.06, 0.45, 0.06), gold, 0, 3.45, 0.45);
      m(new THREE.BoxGeometry(0.26, 0.06, 0.06), gold, 0, 3.5, 0.45);
      const win = new THREE.MeshStandardMaterial({ color: '#ffe0a0', emissive: '#ffaf3a', emissiveIntensity: 1.6 });
      const arch = new THREE.Shape(); arch.moveTo(-0.17, 0); arch.lineTo(0.17, 0); arch.lineTo(0.17, 0.45); arch.absarc(0, 0.45, 0.17, 0, Math.PI, false); arch.closePath();
      m(new THREE.ShapeGeometry(arch), mat(THREE, '#8a5530'), 0, 0, 0.752);
      for (const x of [-0.71, 0.71]) for (const z of [-0.5, 0.25]) { const w = m(new THREE.BoxGeometry(0.04, 0.42, 0.22), win, x, 0.75, z); }
      m(new THREE.CircleGeometry(0.13, 16), win, 0, 1.55, 0.755);
      const gl = glow(THREE, '#ffcf70', 2.2, 0.4); gl.position.set(0, 0.8, 1); g.add(gl);
      break;
    }
    default: {
      if (THEME_PROPS[key]) THEME_PROPS[key](THREE, { g, m, mat: (c, o) => mat(THREE, c, o), glow: (c, s, op) => glow(THREE, c, s, op), anim });
      else m(new THREE.BoxGeometry(0.6, 0.6, 0.6), mat(THREE, '#cccccc'), 0, 0.3, 0);
    }
  }
  g.userData.update = anim.length ? (t) => anim.forEach(f => f(t)) : null;
  g.userData.key = key;
  return g;
}

let brick = null;
function brickTex(THREE) {
  if (brick) return brick;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128);
  x.strokeStyle = '#c5d6ea'; x.lineWidth = 3;
  for (let r = 0; r < 6; r++) { x.beginPath(); x.moveTo(0, r * 21.3); x.lineTo(128, r * 21.3); x.stroke(); for (let k = 0; k < 4; k++) { const px = k * 32 + (r % 2) * 16; x.beginPath(); x.moveTo(px, r * 21.3); x.lineTo(px, r * 21.3 + 21.3); x.stroke(); } }
  brick = new THREE.CanvasTexture(c); brick.colorSpace = THREE.SRGBColorSpace; brick.wrapS = brick.wrapT = THREE.RepeatWrapping; brick.repeat.set(4, 2);
  return brick;
}
