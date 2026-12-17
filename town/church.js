// 마을 교회 (바깥 모습) + 교회 안 (넓은 예배당). 오리지널 디자인.
// createChurch(THREE) → { group, update(t), door:[x,z] (로컬), size }
// buildChurchHall(THREE) → 교회 안 방 정보 (main.js 의 방 형식)

let TEX = null;
export function canvasTex(THREE, w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function rand(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

function textures(THREE) {
  if (TEX) return TEX;
  const r = rand(11);
  TEX = {
    brick: canvasTex(THREE, 256, 256, (x, w, h) => {
      x.fillStyle = '#d9cfbf'; x.fillRect(0, 0, w, h);
      const bh = 32, bw = 64;
      for (let row = 0; row < h / bh; row++) for (let col = -1; col < w / bw + 1; col++) {
        const ox = (row % 2) * bw / 2, l = 236 + r() * 14 | 0;
        x.fillStyle = `rgb(${l},${l - 6 - r() * 8 | 0},${l - 18 - r() * 10 | 0})`;
        x.beginPath(); x.roundRect(col * bw + ox + 3, row * bh + 3, bw - 6, bh - 6, 6); x.fill();
      }
    }),
    tile: canvasTex(THREE, 256, 256, (x, w, h) => {
      x.fillStyle = '#9c4a2c'; x.fillRect(0, 0, w, h);
      const th = 32, tw = 42;
      for (let row = 0; row < h / th; row++) for (let col = -1; col < w / tw + 1; col++) {
        const ox = (row % 2) * tw / 2, cx = col * tw + ox, cy = row * th;
        const g = x.createLinearGradient(0, cy, 0, cy + th);
        const base = r() < 0.15 ? ['#d07a4f', '#a65232'] : ['#c4643c', '#93442a'];
        g.addColorStop(0, base[0]); g.addColorStop(1, base[1]);
        x.fillStyle = g; x.beginPath(); x.moveTo(cx + 2, cy); x.lineTo(cx + tw - 2, cy); x.lineTo(cx + tw - 2, cy + th - 8);
        x.quadraticCurveTo(cx + tw / 2, cy + th + 4, cx + 2, cy + th - 8); x.fill();
      }
      for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(110,${150 + r() * 40 | 0},70,${0.45 + r() * 0.3})`; x.beginPath(); x.arc(r() * w, r() * h, 4 + r() * 9, 0, 7); x.fill(); }
    }),
    planks: canvasTex(THREE, 256, 256, (x, w, h) => {
      for (let i = 0; i < 8; i++) {
        const l = r() * 18 | 0; x.fillStyle = `rgb(${206 - l},${158 - l},${104 - l})`; x.fillRect(0, i * 32, w, 32);
        x.fillStyle = 'rgba(90,55,25,.35)'; x.fillRect(0, i * 32, w, 2);
        const cut = r() * w; x.fillRect(cut, i * 32, 2, 32);
        x.strokeStyle = 'rgba(120,75,35,.18)'; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(0, i * 32 + 8 + k * 7); x.bezierCurveTo(w * .3, i * 32 + 4 + k * 8, w * .7, i * 32 + 12 + k * 6, w, i * 32 + 8 + k * 7); x.stroke(); }
      }
    }),
    wood: canvasTex(THREE, 128, 128, (x, w, h) => {
      x.fillStyle = '#9a6234'; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(60,32,12,.25)'; x.lineWidth = 2;
      for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(0, i * 11 + r() * 4); x.bezierCurveTo(w * .4, i * 11 + r() * 8, w * .6, i * 11 - r() * 6, w, i * 11 + r() * 4); x.stroke(); }
    }),
    plaster: canvasTex(THREE, 128, 128, (x, w, h) => {
      x.fillStyle = '#f6efe2'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '180,160,130'},.08)`; x.fillRect(r() * w, r() * h, 2, 2); }
    }),
  };
  return TEX;
}

const M = {};
function mats(THREE) {
  if (M.ok) return M;
  const T = textures(THREE);
  Object.assign(M, {
    ok: true,
    brick: new THREE.MeshStandardMaterial({ map: T.brick, roughness: 0.95 }),
    tile: new THREE.MeshStandardMaterial({ map: T.tile, roughness: 0.75 }),
    timber: new THREE.MeshStandardMaterial({ map: T.wood, color: '#b27a4a', roughness: 0.85 }),
    darkWood: new THREE.MeshStandardMaterial({ color: '#5a3820', roughness: 0.8 }),
    brickRed: new THREE.MeshStandardMaterial({ color: '#b5694a', roughness: 0.9 }),
    stone: new THREE.MeshStandardMaterial({ color: '#b9b3a8', roughness: 1 }),
    door: new THREE.MeshStandardMaterial({ color: '#a8282e', roughness: 0.6 }),
    gold: new THREE.MeshStandardMaterial({ color: '#e8b64a', metalness: 0.85, roughness: 0.28 }),
    glass: new THREE.MeshStandardMaterial({ color: '#ffe3a6', emissive: '#ffb347', emissiveIntensity: 1.3, roughness: 0.4 }),
    snow: Object.assign(new THREE.MeshStandardMaterial({ color: '#f3f7ff', roughness: 0.8, emissive: '#2b3a5c', emissiveIntensity: 0.25 }), { userData: { snow: true } }),
    leaf: new THREE.MeshStandardMaterial({ color: '#4f9a45', roughness: 0.9 }),
    soil: new THREE.MeshStandardMaterial({ color: '#6b4a2e', roughness: 1 }),
    metal: new THREE.MeshStandardMaterial({ color: '#3a3a40', metalness: 0.6, roughness: 0.4 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#ffe8b0', emissive: '#ffb648', emissiveIntensity: 2 }),
  });
  return M;
}

// 아치 모양 (아래 가운데가 0,0)
function archShape(THREE, w, h) {
  const s = new THREE.Shape(), r = w / 2;
  s.moveTo(-r, 0); s.lineTo(-r, h - r); s.absarc(0, h - r, r, Math.PI, 0, true); s.lineTo(r, 0); s.lineTo(-r, 0);
  return s;
}
function archWindow(THREE, w, h, opts = {}) {
  const m = mats(THREE), g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(archShape(THREE, w, h), 12), opts.glass || m.glass);
  glass.position.z = 0.01; g.add(glass);
  // 테두리 벽돌
  const n = 9, r = w / 2;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI - (i / n) * Math.PI;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.14), m.brickRed);
    b.position.set(Math.cos(a) * (r + 0.1), h - r + Math.sin(a) * (r + 0.1), 0.04); b.rotation.z = a - Math.PI / 2; b.castShadow = true; g.add(b);
  }
  for (const sx of [-1, 1]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.14, h - r, 0.1), m.darkWood); s.position.set(sx * (r + 0.02), (h - r) / 2, 0.04); g.add(s); }
  // 창살
  if (!opts.noBars) {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.06, h - 0.05, 0.06), m.darkWood); v.position.set(0, h / 2, 0.05); g.add(v);
    for (const y of [h * 0.33, h * 0.62]) { const hb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.06), m.darkWood); hb.position.set(0, y, 0.05); g.add(hb); }
  }
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.12, 0.26), m.brickRed); sill.position.set(0, -0.06, 0.1); sill.castShadow = true; g.add(sill);
  return g;
}
// 계절에 따라 바뀌는 꽃상자
function flowerBox(THREE, w, seasonal) {
  const m = mats(THREE), g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, 0.32), m.timber); box.position.y = 0.15; box.castShadow = true; g.add(box);
  const soil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.04, 0.24), m.soil); soil.position.y = 0.3; g.add(soil);
  const cols = ['#f06292', '#ffb74d', '#ffd54f', '#ba68c8', '#ffffff', '#ef5350'];
  const r = rand(Math.round(w * 100) + 3);
  const fl = new THREE.Group(); fl.userData.seasons = ['spring', 'summer']; g.add(fl);
  const n = Math.round(w * 5);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.12 + (i / (n - 1)) * (w - 0.24);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 4), m.leaf); stem.position.set(x, 0.4, (r() - 0.5) * 0.12); fl.add(stem);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.7 }));
    b.position.set(x, 0.52, stem.position.z); fl.add(b);
    const lf = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), m.leaf); lf.scale.set(1.3, 0.5, 1); lf.position.set(x + 0.05, 0.36, stem.position.z); fl.add(lf);
  }
  // 가을: 작은 국화, 겨울: 상록 가지와 빨간 열매
  const au = new THREE.Group(); au.userData.seasons = ['autumn']; g.add(au);
  for (let i = 0; i < n; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshStandardMaterial({ color: ['#e8913a', '#c9502c', '#f0c24b'][i % 3], roughness: 0.8 })); b.position.set(-w / 2 + 0.12 + (i / (n - 1)) * (w - 0.24), 0.42, 0); au.add(b); }
  const wi = new THREE.Group(); wi.userData.seasons = ['winter']; g.add(wi);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.12 + (i / (n - 1)) * (w - 0.24);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 5), new THREE.MeshStandardMaterial({ color: '#2f6b3c', roughness: 0.9 })); c.position.set(x, 0.42, 0); wi.add(c);
    if (i % 2) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshStandardMaterial({ color: '#d42a35' })); b.position.set(x + 0.04, 0.46, 0.07); wi.add(b); }
  }
  return g;
}

function box(THREE, w, h, d, mat, x, y, z, parent, cast = true) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); b.castShadow = cast; b.receiveShadow = true; parent.add(b); return b;
}
// 박공 지붕: 용마루가 z 방향. (가운데 x=0, 처마 높이 ey, 용마루 높이 ry, 반폭 hw, 앞뒤 z0..z1)
function gableRoof(THREE, parent, hw, ey, ry, z0, z1, { over = 0.45, thick = 0.18, snow = true } = {}) {
  const m = mats(THREE);
  const run = hw + over, rise = (ry - ey) * (run / hw), len = Math.hypot(run, rise), ang = Math.atan2(rise, run);
  const L = z1 - z0 + over * 2;
  const tile = m.tile.clone(); tile.map = m.tile.map.clone(); tile.map.needsUpdate = true; tile.map.repeat.set(len / 1.6, L / 1.6);
  for (const s of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(len, thick, L), tile);
    slab.position.set(s * run / 2, ry - rise / 2 + thick / 2, (z0 + z1) / 2); slab.rotation.z = -s * ang;
    slab.castShadow = true; slab.receiveShadow = true; parent.add(slab);
    if (snow) {
      const sn = new THREE.Mesh(new THREE.BoxGeometry(len * 0.96, 0.12, L * 0.98), m.snow);
      sn.position.set(s * run / 2 * 0.98, ry - rise / 2 + thick + 0.05, (z0 + z1) / 2); sn.rotation.z = -s * ang; parent.add(sn);
    }
  }
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, L, 8), m.brickRed); ridge.rotation.x = Math.PI / 2; ridge.position.set(0, ry + thick, (z0 + z1) / 2); ridge.castShadow = true; parent.add(ridge);
}
// 박공 벽 삼각형 (z 면)
function gableWall(THREE, parent, hw, ey, ry, z, mat, depth = 0.3) {
  const s = new THREE.Shape(); s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(0, ry - ey); s.lineTo(-hw, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2);
  const w = new THREE.Mesh(geo, mat); w.position.set(0, ey, z - depth / 2); w.castShadow = true; w.receiveShadow = true; parent.add(w); return w;
}
function brickMat(THREE, rx, ry) { const m = mats(THREE); const b = m.brick.clone(); b.map = m.brick.map.clone(); b.map.needsUpdate = true; b.map.repeat.set(rx, ry); return b; }

export function createChurch(THREE) {
  const m = mats(THREE);
  const g = new THREE.Group(); g.name = 'church';
  const updates = [];
  // 기단
  box(THREE, 12.4, 0.3, 12.8, m.stone, -1, 0.15, -0.6, g);
  // 본당 x[-3.5,3.5] z[-6,4]
  const NW = 3.5, NH = 3.6, NZ0 = -6, NZ1 = 4;
  box(THREE, NW * 2, NH, NZ1 - NZ0, brickMat(THREE, 3.5, 1.8), 0, 0.3 + NH / 2, (NZ0 + NZ1) / 2, g);
  gableWall(THREE, g, NW, NH + 0.3, 6.6, NZ0 + 0.15, brickMat(THREE, 1, 1));
  gableWall(THREE, g, NW, NH + 0.3, 6.6, NZ1 - 0.15, brickMat(THREE, 1, 1));
  gableRoof(THREE, g, NW, NH + 0.3, 6.6, NZ0, NZ1);
  // 옆 날개 (왼쪽, 낮게) x[-5.8,-3.5] z[-3,2.6]
  box(THREE, 2.3, 2.6, 5.6, brickMat(THREE, 1.2, 1.3), -4.65, 0.3 + 1.3, -0.2, g);
  {
    const run = 2.8, rise = 1.4, len = Math.hypot(run, rise), ang = Math.atan2(rise, run);
    const tile = m.tile.clone(); tile.map = m.tile.map.clone(); tile.map.needsUpdate = true; tile.map.repeat.set(len / 1.6, 4);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, 6.4), tile); slab.position.set(-3.5 - run / 2 + 0.25, 2.9 + rise / 2 + 0.05, -0.2); slab.rotation.z = ang; slab.castShadow = true; g.add(slab);
    const sn = new THREE.Mesh(new THREE.BoxGeometry(len * 0.95, 0.1, 6.2), m.snow); sn.position.set(slab.position.x, slab.position.y + 0.13, -0.2); sn.rotation.z = ang; g.add(sn);
    const w = archWindow(THREE, 0.9, 1.3); w.position.set(-4.65, 1.0, 2.62); g.add(w);
    const fb = flowerBox(THREE, 1.2); fb.position.set(-4.65, 0.75, 2.85); g.add(fb);
    const w2 = archWindow(THREE, 0.8, 1.2); w2.position.set(-5.82, 1.0, -0.2); w2.rotation.y = -Math.PI / 2; g.add(w2);
  }
  // 앞 탑 x[-1.7,1.7] z[3.2,5.4]
  const TW = 1.7, TH = 5.3, TZ0 = 3.0, TZ1 = 5.4;
  box(THREE, TW * 2, TH, TZ1 - TZ0, brickMat(THREE, 1.7, 2.6), 0, 0.3 + TH / 2, (TZ0 + TZ1) / 2, g);
  gableWall(THREE, g, TW, TH + 0.3, 7.3, TZ1 - 0.15, brickMat(THREE, 0.8, 0.6));
  gableWall(THREE, g, TW, TH + 0.3, 7.3, TZ0 + 0.15, brickMat(THREE, 0.8, 0.6));
  gableRoof(THREE, g, TW, TH + 0.3, 7.3, TZ0, TZ1, { over: 0.35 });
  // 나무 기둥과 띠
  for (const [x, z] of [[-TW, TZ1], [TW, TZ1], [-NW, NZ1], [NW, NZ1], [NW, NZ0], [-NW, NZ0], [-5.8, 2.6], [-5.8, -3]]) {
    const h = Math.abs(x) === TW ? TH : (Math.abs(x) > 5 ? 2.6 : NH);
    box(THREE, 0.28, h, 0.28, m.timber, x, 0.3 + h / 2, z, g);
  }
  box(THREE, TW * 2 + 0.3, 0.26, 0.3, m.timber, 0, 3.45, TZ1 + 0.02, g);
  box(THREE, 0.26, 0.26, TZ1 - TZ0, m.timber, TW + 0.02, 3.45, (TZ0 + TZ1) / 2, g);
  box(THREE, 0.26, 0.26, TZ1 - TZ0, m.timber, -TW - 0.02, 3.45, (TZ0 + TZ1) / 2, g);
  box(THREE, NW * 2 + 0.2, 0.24, 0.26, m.timber, 0, NH + 0.3, NZ1 + 0.02, g);
  // 십자가
  {
    const c = new THREE.Group(); c.position.set(0, 7.45, TZ1 - 0.2);
    box(THREE, 0.22, 1.6, 0.22, m.darkWood, 0, 0.8, 0, c);
    box(THREE, 1.0, 0.22, 0.22, m.darkWood, 0, 1.1, 0, c);
    g.add(c);
  }
  // 탑 위 창문
  { const w = archWindow(THREE, 1.0, 1.4); w.position.set(0, 3.85, TZ1 + 0.01); g.add(w); }
  // 문 (빨간 아치 + 금색 고리)
  {
    const dw = 1.35, dh = 2.25, z = TZ1 + 0.02;
    const d = new THREE.Mesh(new THREE.ExtrudeGeometry(archShape(THREE, dw, dh), { depth: 0.1, bevelEnabled: false, curveSegments: 14 }), m.door);
    d.position.set(0, 0.62, z - 0.05); d.castShadow = true; g.add(d);
    for (let i = 1; i < 4; i++) box(THREE, 0.03, dh - 0.3, 0.02, m.darkWood, -dw / 2 + i * dw / 4, 0.62 + (dh - 0.3) / 2, z + 0.06, g, false);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 24), m.gold); ring.position.set(0, 1.55, z + 0.09); g.add(ring);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), m.gold); knob.position.set(0, 1.74, z + 0.08); g.add(knob);
    const n = 11, r = dw / 2;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI - (i / n) * Math.PI;
      const b = box(THREE, 0.3, 0.22, 0.2, m.brickRed, Math.cos(a) * (r + 0.13), 0.62 + dh - r + Math.sin(a) * (r + 0.13), z + 0.03, g);
      b.rotation.z = a - Math.PI / 2;
    }
    for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) box(THREE, 0.24, 0.3, 0.2, m.brickRed, sx * (r + 0.13), 0.78 + k * 0.33, z + 0.03, g);
    // 겨울 화환
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 20), new THREE.MeshStandardMaterial({ color: '#2f6b3c', roughness: 0.9 }));
    wreath.position.set(0, 2.25, z + 0.1); wreath.userData.seasons = ['winter']; g.add(wreath);
    const bow = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: '#d42a35' })); bow.position.set(0, 2.0, z + 0.16); bow.userData.seasons = ['winter']; g.add(bow);
    // 계단
    box(THREE, 2.2, 0.16, 0.6, m.stone, 0, 0.38, TZ1 + 0.4, g);
    box(THREE, 2.6, 0.16, 0.6, m.stone, 0, 0.22, TZ1 + 0.85, g);
    box(THREE, 3.0, 0.14, 0.6, m.stone, 0, 0.07, TZ1 + 1.3, g);
  }
  // 랜턴
  {
    const l = new THREE.Group(); l.position.set(1.05, 2.3, TZ1 + 0.25); g.add(l);
    box(THREE, 0.06, 0.06, 0.3, m.metal, 0, 0.3, -0.1, l);
    box(THREE, 0.22, 0.32, 0.22, m.lamp, 0, 0, 0.02, l, false);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 4), m.metal); cap.position.y = 0.24; cap.rotation.y = Math.PI / 4; l.add(cap);
    const pl = new THREE.PointLight('#ffb35a', 6, 7, 1.6); pl.position.set(0, 0, 0.3); l.add(pl);
    l.add(glowSprite(THREE, '#ffbe6b', 1.6, 0.6));
  }
  // 본당 앞 오른쪽 창 + 꽃상자
  { const w = archWindow(THREE, 1.1, 1.5); w.position.set(2.6, 1.05, NZ1 + 0.01); g.add(w); const fb = flowerBox(THREE, 1.4); fb.position.set(2.6, 0.78, NZ1 + 0.2); g.add(fb); }
  // 오른쪽 옆 창 3개
  for (const z of [1.6, -1.2, -4.0]) { const w = archWindow(THREE, 1.0, 1.7); w.position.set(NW + 0.01, 1.1, z); w.rotation.y = Math.PI / 2; g.add(w); }
  // 뒤 둥근 창
  { const rw = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20), m.glass); rw.position.set(0, 4.6, NZ0 - 0.02); rw.rotation.y = Math.PI; g.add(rw); }
  // 굴뚝 + 연기
  const smoke = [];
  {
    box(THREE, 0.9, 2.2, 0.9, new THREE.MeshStandardMaterial({ color: '#b46a4c', roughness: 0.95 }), 2.0, 5.6, -2.6, g);
    box(THREE, 1.05, 0.2, 1.05, m.brickRed, 2.0, 6.75, -2.6, g);
    const sm = new THREE.SpriteMaterial({ map: glowTexture(THREE), color: '#e6ebf5', transparent: true, opacity: 0.5, depthWrite: false });
    for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(sm.clone()); s.userData.k = i / 7; g.add(s); smoke.push(s); }
    updates.push((t) => {
      for (const s of smoke) {
        const k = (t * 0.18 + s.userData.k) % 1;
        s.position.set(2.0 + Math.sin(k * 5 + s.userData.k * 9) * 0.25 + k * 0.8, 6.9 + k * 3.2, -2.6 - k * 0.3);
        s.scale.setScalar(0.5 + k * 1.6); s.material.opacity = 0.55 * (1 - k);
      }
    });
  }
  // 우체통, 나무통, 벤치, 작은 게시판
  {
    const mb = new THREE.Group(); mb.position.set(-3.4, 0, 6.6); g.add(mb);
    box(THREE, 0.12, 1.0, 0.12, m.timber, 0, 0.5, 0, mb);
    box(THREE, 0.55, 0.42, 0.42, new THREE.MeshStandardMaterial({ color: '#c28a52', roughness: 0.8 }), 0, 1.15, 0, mb);
    const rf = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 3, 1, false), m.darkWood); rf.rotation.set(0, 0, Math.PI / 2); rf.position.set(0, 1.42, 0); rf.scale.set(1, 1, 0.8); mb.add(rf);
    box(THREE, 0.3, 0.05, 0.02, m.darkWood, 0, 1.2, 0.22, mb);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 14), new THREE.MeshStandardMaterial({ map: textures(THREE).wood, color: '#a8703e', roughness: 0.85 }));
    barrel.position.set(-6.1, 0.78, 2.9); barrel.castShadow = true; g.add(barrel);
    for (const y of [0.48, 1.08]) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.025, 6, 20), m.metal); band.rotation.x = Math.PI / 2; band.position.set(-6.1, y, 2.9); g.add(band); }
    const bench = new THREE.Group(); bench.position.set(5.0, 0.3, 1.0); bench.rotation.y = -Math.PI / 2; g.add(bench);
    box(THREE, 1.6, 0.1, 0.45, m.timber, 0, 0.45, 0, bench);
    box(THREE, 1.6, 0.35, 0.08, m.timber, 0, 0.75, -0.2, bench);
    for (const sx of [-0.65, 0.65]) box(THREE, 0.1, 0.45, 0.4, m.darkWood, sx, 0.22, 0, bench);
    const nb = new THREE.Group(); nb.position.set(2.4, 0, 6.6); nb.rotation.y = -0.2; g.add(nb);
    box(THREE, 0.1, 1.2, 0.1, m.timber, 0, 0.6, 0, nb);
    box(THREE, 0.9, 0.7, 0.08, m.timber, 0, 1.45, 0, nb);
    box(THREE, 0.75, 0.55, 0.02, new THREE.MeshStandardMaterial({ color: '#f5ecd8' }), 0, 1.45, 0.05, nb, false);
    const roofb = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.25, 3), m.darkWood); roofb.rotation.z = Math.PI / 2; roofb.rotation.y = Math.PI / 2; roofb.position.set(0, 1.95, 0); roofb.scale.set(0.45, 1, 1); nb.add(roofb);
  }
  // 돌길
  {
    const r = rand(5);
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.32 + r() * 0.12, 0.36 + r() * 0.12, 0.08, 9), m.stone);
      s.position.set((r() - 0.5) * 0.9 + (i % 2 ? 0.35 : -0.35), 0.04, 7.3 + i * 0.75); s.receiveShadow = true; g.add(s);
    }
  }
  // 계절 꾸미기: 가을 호박·낙엽, 봄·여름 꽃밭
  {
    const au = new THREE.Group(); au.userData.seasons = ['autumn']; g.add(au);
    for (const [x, z, s] of [[-1.8, 6.4, 1], [-2.3, 6.0, 0.75], [1.9, 6.1, 0.85]]) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.3 * s, 12, 8), new THREE.MeshStandardMaterial({ color: '#e07b24', roughness: 0.7 })); p.scale.y = 0.75; p.position.set(x, 0.22 * s + 0.02, z); p.castShadow = true; au.add(p);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.12, 5), M.leaf); st.position.set(x, 0.45 * s, z); au.add(st);
    }
    const sp = new THREE.Group(); sp.userData.seasons = ['spring', 'summer']; g.add(sp);
    const r = rand(8), cols = ['#ffd54f', '#f48fb1', '#ffffff', '#ffb74d'];
    for (let i = 0; i < 26; i++) {
      const x = (r() < 0.5 ? -1 : 1) * (2 + r() * 3.6), z = 6.2 + r() * 1.4;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), new THREE.MeshStandardMaterial({ color: cols[i % 4] })); b.position.set(x, 0.12, z); sp.add(b);
      const lf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), M.leaf); lf.scale.y = 0.4; lf.position.set(x, 0.04, z); sp.add(lf);
    }
  }
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return { group: g, update: (t) => updates.forEach((f) => f(t)), door: [0, TZ1 + 1.9], footprint: { minX: -6.6, maxX: 5.6, minZ: -7, maxZ: TZ1 + 0.6 } };
}

let glowTex = null;
function glowTexture(THREE) {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}
export function glowAt(THREE, at, color, size, op) { const s = glowSprite(THREE, color, size, op); s.position.set(...at); return s; }
export function glowSprite(THREE, color, size, op = 0.7) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(THREE), color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.set(size, size, 1); return s;
}

// ───────── 방 공통: 안쪽을 보는 벽 (카메라가 벽 바깥에 있으면 숨겨서 안이 보이게) ─────────
export function makeRoomShell(THREE, { minX, maxX, minZ, maxZ, height, wallMat, floorMat, trimMat, doorZ, doorW = 2.4, doorH = 3 }) {
  const group = new THREE.Group();
  const walls = [];
  const W = maxX - minX, D = maxZ - minZ;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2); floor.receiveShadow = true; group.add(floor);
  // 바닥 테두리 받침 (바깥에서 봐도 예쁘게)
  const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.8, 0.5, D + 0.8), trimMat); base.position.set(floor.position.x, -0.26, floor.position.z); group.add(base);
  const mk = (len, nx, nz, cx, cz, withDoor) => {
    const wg = new THREE.Group(); wg.position.set(cx, 0, cz); wg.rotation.y = Math.atan2(nx, nz);
    // 벽 앞면은 +z (방 안쪽)
    let geo;
    if (withDoor) {
      const s = new THREE.Shape(); s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2, height); s.lineTo(-len / 2, height); s.lineTo(-len / 2, 0);
      const hole = archShape(THREE, doorW, doorH); const h = new THREE.Path(hole.getPoints(12).map((p) => new THREE.Vector2(p.x, p.y + 0.001))); s.holes.push(h);
      geo = new THREE.ShapeGeometry(s, 12);
      const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
    } else { geo = new THREE.PlaneGeometry(len, height); geo.translate(0, height / 2, 0); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 3, uv.getY(i) * height / 3); }
    const wall = new THREE.Mesh(geo, wallMat); wall.receiveShadow = true; wg.add(wall);
    // 걸레받이
    const sk = new THREE.Mesh(new THREE.BoxGeometry(len, 0.35, 0.08), trimMat); sk.position.set(0, 0.17, 0.04); wg.add(sk);
    if (withDoor) { sk.visible = false; for (const sx of [-1, 1]) { const s2 = new THREE.Mesh(new THREE.BoxGeometry((len - doorW) / 2, 0.35, 0.08), trimMat); s2.position.set(sx * (len + doorW) / 4, 0.17, 0.04); wg.add(s2); } }
    const top = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, 0.3), trimMat); top.position.set(0, height - 0.15, 0.1); wg.add(top);
    group.add(wg);
    walls.push({ g: wg, nx, nz, cx, cz });
    return wg;
  };
  const back = mk(W, 0, 1, (minX + maxX) / 2, minZ, false);
  const front = mk(W, 0, -1, (minX + maxX) / 2, maxZ, doorZ != null);
  const left = mk(D, 1, 0, minX, (minZ + maxZ) / 2, false);
  const right = mk(D, -1, 0, maxX, (minZ + maxZ) / 2, false);
  // 카메라가 벽 바깥이면 그 벽 숨기기
  function updateWalls(cam) {
    for (const w of walls) {
      const out = (cam.position.x - w.cx) * w.nx + (cam.position.z - w.cz) * w.nz < 0.2;
      w.g.visible = !out;
    }
  }
  return { group, walls: { back, front, left, right }, updateWalls };
}

// ───────── 교회 안 ─────────
// 큰 예배당: x -15..15, z -22..20 (앞=+z 문, 뒤=강대상)
export const HALL = { minX: -15, maxX: 15, minZ: -22, maxZ: 20 };
export function buildChurchHall(THREE) {
  const m = mats(THREE), T = textures(THREE);
  const scene = new THREE.Group();
  const updates = [];
  const colliders = { circles: [], boxes: [] };
  const H = 8.5;
  const floorTex = T.planks.clone(); floorTex.needsUpdate = true; floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(10, 14);
  const wallTex = T.plaster.clone(); wallTex.needsUpdate = true; wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  const shell = makeRoomShell(THREE, {
    ...HALL, height: H,
    wallMat: new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 }),
    floorMat: new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8 }),
    trimMat: new THREE.MeshStandardMaterial({ map: T.wood, color: '#a8703e', roughness: 0.85 }),
    doorZ: 0, doorW: 3, doorH: 3.6,
  });
  scene.add(shell.group);
  const { back, front, left, right } = shell.walls;
  // 문 (안쪽에서 보이는 빨간 문 두 짝, 열린 모양)
  {
    const d = new THREE.Mesh(new THREE.ShapeGeometry(archShape(THREE, 3, 3.6), 12), new THREE.MeshStandardMaterial({ color: '#3b2a1a' })); d.position.z = -0.05; front.add(d);
    for (const sx of [-1, 1]) { const dd = box(THREE, 1.45, 3.0, 0.1, m.door, sx * 1.9, 1.5, 0.5, front); dd.rotation.y = sx * 1.2; }
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2), new THREE.MeshStandardMaterial({ color: '#8e2f35', roughness: 1 })); mat.rotation.x = -Math.PI / 2; mat.position.set(0, 0.01, HALL.maxZ - 1.3); scene.add(mat);
  }
  // 천장 서까래 (트러스)
  {
    const tm = new THREE.MeshStandardMaterial({ map: T.wood, color: '#a8703e', roughness: 0.85 });
    for (let z = HALL.minZ + 3; z < HALL.maxZ; z += 6) {
      const tr = new THREE.Group(); tr.position.set(0, H, z); scene.add(tr);
      box(THREE, 30, 0.45, 0.45, tm, 0, 0, 0, tr);
      for (const s of [-1, 1]) { const r = box(THREE, 17, 0.4, 0.4, tm, s * 7.4, 2.1, 0, tr); r.rotation.z = -s * 0.29; const k = box(THREE, 0.35, 4.3, 0.35, tm, s * 5, 1.4, 0, tr); k.rotation.z = s * 0.25; }
      box(THREE, 0.4, 4.3, 0.4, tm, 0, 2.15, 0, tr);
    }
  }
  // 강대상 무대 (뒤쪽)
  const STAGE_Z = HALL.minZ + 6.5;
  {
    box(THREE, 18, 0.6, 6.5, new THREE.MeshStandardMaterial({ map: T.planks, color: '#e0b98a', roughness: 0.8 }), 0, 0.3, HALL.minZ + 3.25, scene);
    box(THREE, 12, 0.3, 0.9, new THREE.MeshStandardMaterial({ color: '#c79a66', roughness: 0.8 }), 0, 0.15, STAGE_Z + 0.45, scene);
    box(THREE, 18.2, 0.12, 0.2, m.darkWood, 0, 0.62, STAGE_Z, scene);
    colliders.boxes.push({ minX: -9, maxX: -6, minZ: HALL.minZ, maxZ: STAGE_Z });
    colliders.boxes.push({ minX: 6, maxX: 9, minZ: HALL.minZ, maxZ: STAGE_Z });
    // 강대상
    const pul = new THREE.Group(); pul.position.set(0, 0.6, HALL.minZ + 4.2); scene.add(pul);
    box(THREE, 1.6, 1.4, 0.9, new THREE.MeshStandardMaterial({ map: T.wood, color: '#b47c48', roughness: 0.8 }), 0, 0.7, 0, pul);
    box(THREE, 1.8, 0.1, 1.0, m.darkWood, 0, 1.45, 0, pul).rotation.x = -0.12;
    box(THREE, 0.12, 0.7, 0.04, m.gold, 0, 0.75, 0.47, pul); box(THREE, 0.45, 0.12, 0.04, m.gold, 0, 0.9, 0.47, pul);
    const bible = box(THREE, 0.55, 0.08, 0.4, new THREE.MeshStandardMaterial({ color: '#6b2b22' }), 0, 1.55, 0, pul); bible.rotation.x = -0.12;
    colliders.boxes.push({ minX: -1, maxX: 1, minZ: HALL.minZ + 3.6, maxZ: HALL.minZ + 4.8 });
    // 출석 도장대 (강대상 앞 아래)
    const st = new THREE.Group(); st.position.set(0, 0, STAGE_Z + 1.6); scene.add(st);
    box(THREE, 1.2, 0.9, 0.7, new THREE.MeshStandardMaterial({ color: '#f3d9a4', roughness: 0.8 }), 0, 0.45, 0, st);
    box(THREE, 1.35, 0.08, 0.85, m.darkWood, 0, 0.92, 0, st);
    const pad = box(THREE, 0.5, 0.05, 0.35, new THREE.MeshStandardMaterial({ color: '#e0464f' }), -0.25, 0.98, 0, st);
    const stamp = new THREE.Group(); stamp.position.set(0.3, 0.97, 0); st.add(stamp);
    box(THREE, 0.22, 0.1, 0.22, new THREE.MeshStandardMaterial({ color: '#e0464f' }), 0, 0.05, 0, stamp);
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), m.timber); handle.position.y = 0.22; stamp.add(handle);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.32), new THREE.MeshStandardMaterial({ map: canvasTex(THREE, 384, 110, (x, w, h) => { x.fillStyle = '#fff6df'; x.fillRect(0, 0, w, h); x.fillStyle = '#b5332e'; x.font = '64px Jua, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('✓ 출석 도장', w / 2, h / 2 + 4); }) }));
    sign.position.set(0, 0.55, 0.36); st.add(sign);
    st.add(glowAt(THREE, [0, 1.2, 0], '#ffe28a', 2.2, 0.35));
    colliders.boxes.push({ minX: -0.75, maxX: 0.75, minZ: STAGE_Z + 1.15, maxZ: STAGE_Z + 2.05 });
    scene.userData.stamp = stamp;
  }
  // 뒤 벽: 큰 십자가 + 스테인드글라스 + 아치 벽감
  {
    const niche = new THREE.Mesh(new THREE.ShapeGeometry(archShape(THREE, 6.5, 7.6), 16), new THREE.MeshStandardMaterial({ color: '#fbf5ea', roughness: 1 })); niche.position.set(0, 0.6, 0.02); back.add(niche);
    const cross = new THREE.Group(); cross.position.set(0, 4.6, 0.15); back.add(cross);
    const cm = new THREE.MeshStandardMaterial({ map: T.wood, color: '#b47c48', roughness: 0.75 });
    box(THREE, 0.55, 3.8, 0.25, cm, 0, 0, 0, cross); box(THREE, 2.4, 0.55, 0.25, cm, 0, 0.75, 0, cross);
    cross.add(glowAt(THREE, [0, 0.3, 0.2], '#fff1c4', 7, 0.28));
    const sg = [['cross', -7], ['dove', 7]];
    for (const [kind, x] of sg) {
      const tex = canvasTex(THREE, 256, 384, (c, w, h) => stainedGlass(c, w, h, kind));
      const gl = new THREE.Mesh(new THREE.ShapeGeometry(archShape(THREE, 2.2, 3.6), 12), new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.9 }));
      const uv = gl.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 1.1) / 2.2, uv.getY(i) / 3.6);
      gl.position.set(x, 3.2, 0.03); back.add(gl);
      const fr = archWindow(THREE, 2.2, 3.6, { glass: new THREE.MeshBasicMaterial({ visible: false }), noBars: true }); fr.position.set(x, 3.2, 0.02); back.add(fr);
      gl.add(glowAt(THREE, [0, 1.8, 0.3], kind === 'cross' ? '#ffd27a' : '#a8d8ff', 4, 0.25));
    }
  }
  // 옆 벽 창문 (아치) + 기둥
  for (const [wall, sx] of [[left, -1], [right, 1]]) {
    for (let i = 0; i < 6; i++) {
      const zLocal = -17.5 + i * 7;
      if (i < 5) { const w = archWindow(THREE, 1.6, 3.0, { glass: new THREE.MeshStandardMaterial({ color: '#cfe8ff', emissive: '#9cc9ff', emissiveIntensity: 0.55 }) });
      w.position.set(zLocal + 3.5, 3.0, 0.02); wall.add(w); }
      const post = box(THREE, 0.45, H, 0.35, new THREE.MeshStandardMaterial({ map: T.wood, color: '#a8703e' }), zLocal, H / 2, 0.18, wall);
    }
  }
  // 긴 의자: 양쪽 두 줄만
  const seats = [];
  {
    const pm = new THREE.MeshStandardMaterial({ map: T.wood, color: '#b07a46', roughness: 0.75 });
    const cushion = new THREE.MeshStandardMaterial({ color: '#c0504d', roughness: 0.95 });
    const L = 8.5;
    for (const sx of [-1, 1]) for (const z of [STAGE_Z + 6, STAGE_Z + 9.5]) {
      const cx = sx * (2.2 + L / 2);
      const p = new THREE.Group(); p.position.set(cx, 0, z); scene.add(p);
      box(THREE, L, 0.14, 0.75, pm, 0, 0.55, 0, p);
      box(THREE, L, 0.06, 0.62, cushion, 0, 0.65, 0.02, p);
      box(THREE, L, 0.75, 0.12, pm, 0, 1.0, 0.4, p);
      box(THREE, L, 0.1, 0.22, pm, 0, 1.4, 0.4, p);
      for (const ex of [-L / 2, L / 2]) { box(THREE, 0.14, 1.25, 0.9, pm, ex, 0.62, 0.05, p); }
      for (let k = 0; k < 5; k++) { const bk = box(THREE, 0.22, 0.3, 0.08, new THREE.MeshStandardMaterial({ color: ['#3f6fd8', '#e57373', '#81c784', '#ffd54f', '#9575cd'][k] }), -L / 2 + 0.9 + k * 1.7, 0.85, 0.48, p); bk.rotation.x = 0.2; }
      colliders.boxes.push({ minX: cx - L / 2 - 0.1, maxX: cx + L / 2 + 0.1, minZ: z - 0.45, maxZ: z + 0.55 });
      for (let k = 0; k < 7; k++) seats.push([cx - L / 2 + 0.7 + k * (L - 1.4) / 6, z - 0.05]);
    }
  }
  // 가운데 둥근 러그 + 방석
  {
    const rugTex = canvasTex(THREE, 256, 256, (x, w, h) => {
      const cols = ['#f6b26b', '#9fc5e8', '#f4cccc', '#b6d7a8', '#ffe599', '#d5a6bd'];
      for (let i = 9; i > 0; i--) { x.fillStyle = cols[i % cols.length]; x.beginPath(); x.arc(w / 2, h / 2, i * 14, 0, 7); x.fill(); }
    });
    const rug = new THREE.Mesh(new THREE.CircleGeometry(4.5, 40), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.02, 6); rug.receiveShadow = true; scene.add(rug);
    const cols = ['#ffd54f', '#f48fb1', '#81d4fa', '#aed581', '#ffab91', '#ce93d8'];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, c = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.2, 14), new THREE.MeshStandardMaterial({ color: cols[i % 6], roughness: 1 }));
      c.position.set(Math.cos(a) * 3.4, 0.12, 6 + Math.sin(a) * 3.4); c.scale.z = 0.85; c.castShadow = true; scene.add(c);
    }
  }
  // 왼쪽 벽: 선생님 게시판 + "주일학교" 현수막
  const papers = new THREE.Group();
  {
    const bd = new THREE.Group(); bd.position.set(0, 0, 0.05); left.add(bd);
    // left 벽 로컬: x = 방의 z 방향(뒤집힘), 벽 길이 42
    const bx = -(2 - (HALL.minZ + HALL.maxZ) / 2);
    bd.position.x = bx;
    box(THREE, 5.2, 3.2, 0.12, new THREE.MeshStandardMaterial({ color: '#c49a6c', roughness: 1 }), 0, 2.9, 0.06, bd);
    for (const [w, h, x, y] of [[5.5, 0.22, 0, 4.6], [5.5, 0.22, 0, 1.2], [0.22, 3.6, -2.7, 2.9], [0.22, 3.6, 2.7, 2.9]]) box(THREE, w, h, 0.2, m.darkWood, x, y, 0.1, bd);
    papers.position.set(0, 2.9, 0.15); bd.add(papers);
    const title = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.6), new THREE.MeshStandardMaterial({ map: canvasTex(THREE, 512, 120, (x, w, h) => { x.fillStyle = '#2f5d3a'; x.beginPath(); x.roundRect(0, 0, w, h, 24); x.fill(); x.fillStyle = '#fff'; x.font = '74px Jua, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('📋 선생님 게시판', w / 2, h / 2 + 4); }), transparent: true }));
    title.position.set(0, 5.15, 0.1); bd.add(title);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 1.3), new THREE.MeshStandardMaterial({ map: canvasTex(THREE, 640, 150, (x, w, h) => {
      x.fillStyle = '#fff7e6'; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 20); x.fill(); x.strokeStyle = '#e7c28a'; x.lineWidth = 6; x.stroke();
      const cols = ['#e53935', '#fb8c00', '#43a047', '#1e88e5'];
      x.font = '96px Jua, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center';
      ['★', '주', '일', '학', '교', '♥'].forEach((ch, i) => { x.fillStyle = cols[i % 4]; x.fillText(ch, 70 + i * 100, h / 2 + 6); });
    }), transparent: true }));
    banner.position.set(9, 6.4, 0.05); left.add(banner);
  }
  const paperMats = ['#fffdf3', '#fff2b8', '#ffe1ea', '#e3f1ff'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  function setBoardCount(n) {
    while (papers.children.length) papers.remove(papers.children[0]);
    const rr = rand(3);
    for (let i = 0; i < Math.min(n, 8); i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.8), paperMats[i % 4]);
      p.position.set(-1.8 + (i % 4) * 1.2, i < 4 ? 0.6 : -0.5, 0.002 * i); p.rotation.z = (rr() - 0.5) * 0.15; papers.add(p);
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshStandardMaterial({ color: '#e0324b' })); pin.position.set(p.position.x, p.position.y + 0.33, 0.03); papers.add(pin);
    }
  }
  const boardSpot = [HALL.minX + 1.6, 2];
  colliders.boxes.push({ minX: HALL.minX, maxX: HALL.minX + 0.5, minZ: -1, maxZ: 5 });
  // 말씀 책장 + 두루마리 받침 (무대 왼쪽 앞)
  const scrollSpot = [-10.5, STAGE_Z + 2.2];
  {
    const bs = new THREE.Group(); bs.position.set(-12.2, 0, STAGE_Z + 1.2); bs.rotation.y = Math.PI / 2; scene.add(bs);
    const wm = new THREE.MeshStandardMaterial({ map: T.wood, color: '#b07a46' });
    box(THREE, 2.6, 2.4, 0.6, wm, 0, 1.2, 0, bs);
    const cols = ['#e57373', '#64b5f6', '#81c784', '#ffd54f', '#ba68c8', '#ff8a65', '#4db6ac'];
    for (let r = 0; r < 3; r++) {
      box(THREE, 2.45, 0.06, 0.5, m.darkWood, 0, 0.3 + r * 0.75, 0.08, bs);
      for (let k = 0; k < 9; k++) { const b = box(THREE, 0.18 + (k % 3) * 0.04, 0.5 + (k % 2) * 0.1, 0.38, new THREE.MeshStandardMaterial({ color: cols[(k + r * 2) % 7] }), -1.05 + k * 0.26, 0.6 + r * 0.75, 0.12, bs); b.rotation.z = k === 6 ? 0.2 : 0; }
    }
    colliders.boxes.push({ minX: -12.6, maxX: -11.8, minZ: STAGE_Z - 0.2, maxZ: STAGE_Z + 2.6 });
    const sc = new THREE.Group(); sc.position.set(scrollSpot[0] + 0.4, 0, scrollSpot[1] - 0.9); scene.add(sc);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 1.0, 10), wm); stand.position.y = 0.5; stand.castShadow = true; sc.add(stand);
    box(THREE, 1.0, 0.08, 0.7, m.darkWood, 0, 1.05, 0, sc).rotation.x = 0.3;
    const paper = box(THREE, 0.8, 0.02, 0.55, new THREE.MeshStandardMaterial({ color: '#f6e7c4' }), 0, 1.11, 0.0, sc); paper.rotation.x = 0.3;
    for (const sx of [-1, 1]) { const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.62, 10), new THREE.MeshStandardMaterial({ color: '#d9b77a' })); rl.rotation.x = Math.PI / 2 - 0.3; rl.position.set(sx * 0.42, 1.13, 0); sc.add(rl); }
    const gl = glowSprite(THREE, '#ffe9a8', 1.6, 0.5); gl.position.set(0, 1.4, 0); sc.add(gl);
    updates.push((t) => { gl.material.opacity = 0.35 + Math.sin(t * 2.5) * 0.15; });
    colliders.circles.push({ x: sc.position.x, z: sc.position.z, r: 0.5 });
  }
  // 피아노 (무대 오른쪽)
  {
    const pi = new THREE.Group(); pi.position.set(7.4, 0.6, HALL.minZ + 2.6); pi.rotation.y = -0.4; scene.add(pi);
    const pm = new THREE.MeshStandardMaterial({ color: '#3a2418', roughness: 0.4 });
    box(THREE, 2.2, 1.5, 0.7, pm, 0, 0.75, 0, pi);
    box(THREE, 2.2, 0.08, 0.45, pm, 0, 0.95, 0.5, pi);
    box(THREE, 2.0, 0.05, 0.3, new THREE.MeshStandardMaterial({ color: '#ffffff' }), 0, 1.0, 0.5, pi);
    for (let k = 0; k < 14; k++) if (k % 7 !== 2 && k % 7 !== 6) box(THREE, 0.06, 0.05, 0.16, new THREE.MeshStandardMaterial({ color: '#111' }), -0.95 + k * 0.142, 1.04, 0.43, pi, false);
    box(THREE, 0.5, 0.5, 0.06, new THREE.MeshStandardMaterial({ color: '#fffbea' }), 0, 1.35, 0.33, pi).rotation.x = -0.2;
    const bench = box(THREE, 1.0, 0.1, 0.4, pm, 0, 0.55, 1.1, pi);
    for (const sx of [-0.4, 0.4]) box(THREE, 0.08, 0.5, 0.3, pm, sx, 0.25, 1.1, pi);
  }
  // 화분과 장난감 상자, 주일학교 아이 그림
  {
    const pot = (x, z, s = 1) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.26, 0.6, 12), new THREE.MeshStandardMaterial({ color: '#c8693e' })); p.position.y = 0.3; p.castShadow = true; g.add(p);
      for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshStandardMaterial({ color: i % 2 ? '#4f9a45' : '#3f8a3a' })); l.scale.set(0.5, 1.4, 0.25); l.position.set(Math.cos(i) * 0.18, 0.95 + (i % 3) * 0.1, Math.sin(i) * 0.18); l.rotation.set(Math.sin(i) * 0.5, i, Math.cos(i) * 0.5); g.add(l); }
      colliders.circles.push({ x, z, r: 0.45 * s });
    };
    pot(-8.2, HALL.minZ + 1.5, 1.2); pot(4.2, HALL.minZ + 1.5, 1.1); pot(-13.8, 18.5, 1.3); pot(13.8, 18.5, 1.3); pot(13.8, -4, 1.2);
    const toy = new THREE.Group(); toy.position.set(-12.5, 0, 10); scene.add(toy);
    box(THREE, 1.6, 0.8, 1.0, new THREE.MeshStandardMaterial({ color: '#f2c14e' }), 0, 0.4, 0, toy);
    for (const [c, x, y] of [['#e57373', -0.4, 0.95], ['#64b5f6', 0.2, 0.98], ['#81c784', 0.5, 0.9]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshStandardMaterial({ color: c })); b.position.set(x, y, 0); toy.add(b); }
    colliders.boxes.push({ minX: -13.3, maxX: -11.7, minZ: 9.5, maxZ: 10.5 });
  }
  // 계절 꾸미기 (안)
  {
    const wi = new THREE.Group(); wi.userData.seasons = ['winter']; scene.add(wi);
    const tree = new THREE.Group(); tree.position.set(11.5, 0.6, HALL.minZ + 2.5); wi.add(tree);
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.4 - i * 0.28, 1.4, 10), new THREE.MeshStandardMaterial({ color: '#2f6b3c' })); c.position.y = 0.9 + i * 0.8; c.castShadow = true; tree.add(c); }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), new THREE.MeshStandardMaterial({ color: '#ffd54f', emissive: '#ffb300', emissiveIntensity: 1.2 })); star.position.y = 4.1; tree.add(star);
    for (let i = 0; i < 18; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshStandardMaterial({ color: ['#e53935', '#ffd54f', '#42a5f5'][i % 3], emissive: ['#e53935', '#ffd54f', '#42a5f5'][i % 3], emissiveIntensity: 0.8 })); const a = i * 2.4, hh = 0.6 + (i / 18) * 2.9, rr = 1.3 * (1 - hh / 4.2); b.position.set(Math.cos(a) * rr, hh, Math.sin(a) * rr); tree.add(b); }
    const sp = new THREE.Group(); sp.userData.seasons = ['spring', 'summer']; scene.add(sp);
    for (const [x, z] of [[-4, STAGE_Z + 0.6], [4, STAGE_Z + 0.6], [-6.5, STAGE_Z - 0.3], [6.5, STAGE_Z - 0.3]]) {
      const v = new THREE.Group(); v.position.set(x, 0.6, z); sp.add(v);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.4, 10), new THREE.MeshStandardMaterial({ color: '#e8d9c0' })); p.position.y = 0.2; v.add(p);
      for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshStandardMaterial({ color: ['#f48fb1', '#fff176', '#ffffff'][i % 3] })); f.position.set(Math.cos(i) * 0.15, 0.6 + (i % 2) * 0.12, Math.sin(i) * 0.15); v.add(f); }
    }
    const au = new THREE.Group(); au.userData.seasons = ['autumn']; scene.add(au);
    const basket = new THREE.Group(); basket.position.set(-3.2, 0.6, STAGE_Z - 1.2); au.add(basket);
    const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.5, 0.5, 14), new THREE.MeshStandardMaterial({ color: '#b8864b' })); bk.position.y = 0.25; basket.add(bk);
    for (let i = 0; i < 8; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshStandardMaterial({ color: ['#e53935', '#fb8c00', '#fdd835', '#7cb342'][i % 4] })); f.position.set(Math.cos(i * 0.8) * 0.35, 0.55 + (i % 2) * 0.15, Math.sin(i * 0.8) * 0.35); basket.add(f); }
    for (const [x, z] of [[3.2, STAGE_Z - 1.2], [9.5, STAGE_Z + 1]]) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), new THREE.MeshStandardMaterial({ color: '#e07b24' })); p.scale.y = 0.75; p.position.set(x, x > 5 ? 0.3 : 0.9, z); au.add(p); }
  }
  // 조명: 천장 등
  const lights = [];
  {
    const lm = new THREE.MeshStandardMaterial({ color: '#fff2cc', emissive: '#ffcf70', emissiveIntensity: 1.6 });
    for (const z of [-12, 0, 12]) for (const x of [-7, 7]) {
      const l = new THREE.Group(); l.position.set(x, H - 0.4, z); scene.add(l);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 4), m.metal); cord.position.y = 0.6; l.add(cord);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.5, 14, 1, true), new THREE.MeshStandardMaterial({ color: '#7a4a2a', side: THREE.DoubleSide })); shade.position.y = -0.2; l.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lm); bulb.position.y = -0.4; l.add(bulb);
      l.add(glowAt(THREE, [0, -0.45, 0], '#ffd98a', 2.4, 0.4));
    }
  }
  // 바깥 벽 (방 경계)
  return {
    group: scene, updateWalls: shell.updateWalls, colliders, seats, setBoardCount,
    bounds: { minX: HALL.minX + 0.5, maxX: HALL.maxX - 0.5, minZ: HALL.minZ + 0.5, maxZ: HALL.maxZ - 0.6 },
    spots: { spawn: [0, HALL.maxZ - 2.5], exit: [0, HALL.maxZ - 1.2], stamp: [0, STAGE_Z + 2.6], board: boardSpot, scroll: scrollSpot, pastor: [4.6, STAGE_Z + 2.4], stageZ: STAGE_Z },
    update: (t, cam) => updates.forEach((f) => f(t, cam)),
  };
}

function stainedGlass(x, w, h, kind) {
  const cols = ['#f9d56e', '#f3a6c8', '#9ad0f5', '#b8e0a3', '#c7a6f2', '#ffb37a'];
  const cs = 42;
  for (let i = 0; i * cs < w + cs; i++) for (let j = 0; j * cs < h + cs; j++) {
    x.fillStyle = cols[(i * 3 + j * 5) % cols.length]; x.beginPath();
    x.moveTo(i * cs + (j % 2) * 10, j * cs); x.lineTo((i + 1) * cs, j * cs + 8); x.lineTo((i + 1) * cs - 6, (j + 1) * cs); x.lineTo(i * cs, (j + 1) * cs - 4); x.fill();
  }
  x.strokeStyle = '#5a3a24'; x.lineWidth = 5;
  for (let i = 0; i * cs < w + cs; i++) for (let j = 0; j * cs < h + cs; j++) { x.beginPath(); x.moveTo(i * cs + (j % 2) * 10, j * cs); x.lineTo((i + 1) * cs, j * cs + 8); x.lineTo((i + 1) * cs - 6, (j + 1) * cs); x.stroke(); }
  if (kind === 'cross') {
    x.fillStyle = '#fff3c2'; x.strokeStyle = '#5a3a24'; x.lineWidth = 6;
    x.beginPath(); x.rect(w / 2 - 20, h * 0.22, 40, h * 0.6); x.rect(w / 2 - 70, h * 0.36, 140, 40); x.fill(); x.stroke();
  } else {
    x.fillStyle = '#ffffff'; x.strokeStyle = '#5a3a24'; x.lineWidth = 5;
    x.beginPath(); x.ellipse(w / 2, h * 0.5, 60, 34, -0.3, 0, 7); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(w / 2 - 10, h * 0.48); x.quadraticCurveTo(w / 2 - 90, h * 0.25, w / 2 - 40, h * 0.3); x.quadraticCurveTo(w / 2, h * 0.38, w / 2 + 5, h * 0.46); x.fill(); x.stroke();
    x.beginPath(); x.arc(w / 2 + 62, h * 0.43, 20, 0, 7); x.fill(); x.stroke();
  }
}
