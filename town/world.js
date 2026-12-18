// 양 마을 바깥: 밝고 동글동글한 장난감 마을 (Tiny Treats 무료 모델 + 같은 색감으로 직접 만든 것)
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createSnowyPine } from './cabin3d.js';
import { createChurch } from './church.js';
import { grassTexture, tulip, daisy, cloud, skyDome, waterMaterial, waterfallMaterial, tex } from './nature.js';
import { model, ttMesh, ttMaterial, setFoliageSeason } from './assets.js';
import { signBoard, textCanvas, canvasTexture } from './signs.js';

// 마을 땅: 10 x 10 칸, 한 칸 2
export const GRID = { cols: 10, rows: 10, cell: 2, x0: -10, z0: -6 };
export const cellCenter = (gx, gy) => [GRID.x0 + GRID.cell * (gx + 0.5), GRID.z0 + GRID.cell * (gy + 0.5)];
export const cellAt = (x, z) => {
  const gx = Math.floor((x - GRID.x0) / GRID.cell), gy = Math.floor((z - GRID.z0) / GRID.cell);
  return gx >= 0 && gy >= 0 && gx < GRID.cols && gy < GRID.rows ? [gx, gy] : null;
};
export const BOUNDS = { minX: -16, maxX: 34, minZ: -16, maxZ: 21.5 };
export const SPOTS = {
  spawn: [0, 12.6], guestbook: [3.8, -7.3], owner: [-2.0, -7.3], cabin: [0, -12.2], cabinDoor: [0.95, -7.9],
  church: [25, 4], churchDoor: [17.4, 4], cake: [6.6, -8.2], pond: [13, -16.2], stickers: [-4.6, -7.7],
  prayer: [20.5, 13.2], fountain: [11.5, 16.8],
};

// 같은 재질끼리 하나로 합쳐 그리기 횟수를 줄여요 (휴대폰에서 빠르게)
export function bake(THREE, root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const out = new THREE.Group();
  const buckets = new Map();
  const keep = [];
  const rel = (o) => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
  const push = (geo, material, cast) => {
    const key = material.uuid + (cast ? '1' : '0');
    if (!buckets.has(key)) buckets.set(key, { material, cast, geos: [] });
    buckets.get(key).geos.push(geo);
  };
  const clean = (g, material) => {
    const n = new THREE.BufferGeometry();
    for (const a of ['position', 'normal', 'uv']) {
      if (g.attributes[a]) n.setAttribute(a, g.attributes[a].clone());
      else if (a === 'uv') n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    if (material && material.vertexColors) {
      if (g.attributes.color && g.attributes.color.itemSize === 3) n.setAttribute('color', g.attributes.color.clone());
      else n.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    }
    if (g.index) n.setIndex(g.index);
    return n;
  };
  root.traverse((o) => {
    if (o === root) return;
    // 움직이는 것(live)과 계절마다 보이고 숨는 것(seasons)은 따로 둬요
    const own = (x) => !!(x.userData.live || x.userData.seasons);
    let p = o.parent, live = own(o);
    while (!live && p && p !== root) { if (own(p)) live = true; p = p.parent; }
    if (live) { if (own(o)) keep.push(o); return; }
    if (!o.visible) return;
    if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh) {
      const m = rel(o);
      if (Array.isArray(o.material)) {
        const src = o.geometry;
        for (const gr of src.groups) {
          const g = clean(src, o.material[gr.materialIndex]);
          if (src.index) g.setIndex(new THREE.BufferAttribute(src.index.array.slice(gr.start, gr.start + gr.count), 1));
          else continue;
          g.applyMatrix4(m);
          push(g, o.material[gr.materialIndex], o.castShadow);
        }
      } else {
        const g = clean(o.geometry, o.material).applyMatrix4(m);
        push(g, o.material, o.castShadow);
      }
    } else if (o.isSprite || o.isLight || o.isPoints) keep.push(o);
  });
  for (const { material, cast, geos } of buckets.values()) {
    const anyNonIndexed = geos.some((g) => !g.index);
    const list = anyNonIndexed ? geos.map((g) => (g.index ? g.toNonIndexed() : g)) : geos;
    const merged = mergeGeometries(list, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = cast; mesh.receiveShadow = true;
    out.add(mesh);
  }
  for (const o of keep) {
    const m = rel(o);
    o.parent && o.parent.remove(o);
    m.decompose(o.position, o.quaternion, o.scale);
    out.add(o);
  }
  return out;
}

// 넓게 퍼진 것은 구역별로 나눠 합쳐요: 그리기 횟수는 줄이고, 안 보이는 구역은 건너뛰어요
export function bakeChunks(THREE, root, size = 16) {
  const cells = new Map();
  for (const c of [...root.children]) {
    const k = Math.floor(c.position.x / size) + ',' + Math.floor(c.position.z / size);
    if (!cells.has(k)) cells.set(k, new THREE.Group());
    cells.get(k).add(c);
  }
  const out = new THREE.Group();
  for (const cell of cells.values()) out.add(bake(THREE, cell));
  return out;
}

export function buildWorld(THREE, { low = false } = {}) {
  const group = new THREE.Group();
  const updates = [];
  const colliders = { circles: [], boxes: [] };
  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const statics = new THREE.Group();          // 계절과 상관없는 것 (합쳐 그리기)
  const put = (key, x, z, o = {}) => { const m = model(key, { x, z, ...o }); statics.add(m); return m; };
  const snowMat = Object.assign(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }), { userData: { snow: true } });

  // 하늘 + 구름
  const sky = skyDome(THREE); group.add(sky);
  const clouds = new THREE.Group(); group.add(clouds);
  for (let i = 0; i < 10; i++) {
    const c = cloud(THREE, 0.8 + rnd() * 0.8, i + 3); const a = (i / 10) * 6.28 + rnd() * 0.4, r = 70 + rnd() * 25;
    c.position.set(Math.cos(a) * r, 24 + rnd() * 14, Math.sin(a) * r); c.lookAt(0, c.position.y, 0); clouds.add(c);
  }
  updates.push((t) => { clouds.rotation.y = t * 0.004; });

  // 땅: 밝은 연두 잔디, 바깥은 낮은 동글 언덕
  const grassTex = { spring: grassTexture(THREE, '#7dca4f', '#95d966'), summer: grassTexture(THREE, '#62bb45', '#7fcd5a'), autumn: grassTexture(THREE, '#b6c45a', '#cfd170'), winter: grassTexture(THREE, '#f1f6fc', '#ffffff') };
  const gg = new THREE.PlaneGeometry(220, 220, 110, 110); gg.rotateX(-Math.PI / 2);
  const pos = gg.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const dx = Math.max(0, x > 0 && z > -16 && z < 20 ? x - 37 : Math.abs(x) - 18), dz = Math.max(0, z > 2 ? z - 24 : 0);
    const k = Math.min(1, Math.hypot(dx, dz) / 14);
    pos.setY(i, k * (Math.sin(x * 0.11) * Math.cos(z * 0.09) * 1.2 + 1.4));
  }
  gg.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({ map: grassTex.spring, roughness: 1 });
  const ground = new THREE.Mesh(gg, groundMat); ground.receiveShadow = true; ground.name = 'ground'; group.add(ground);

  // 뒤쪽 동글 언덕 둑 + 폭포 + 연못 + 냇물
  const waterMat = waterMaterial(THREE), fallMat = waterfallMaterial(THREE);
  {
    const topMat = new THREE.MeshStandardMaterial({ map: grassTex.spring, roughness: 1 }); topMat.userData.grass = true;
    const cz = -21, H = 2.6;
    for (let x = -60; x <= 60; x += 3.1) {
      if (Math.abs(x - SPOTS.pond[0]) < 2.6) continue;
      const hh = H + Math.sin(x * 0.9) * 0.25;
      const c = ttMesh(new RoundedBoxGeometry(3.3, hh, 3.4, 3, 0.6), 'green', { lo: 0.05, hi: 0.95 });
      c.position.set(x, hh / 2 - 0.05, cz + Math.sin(x * 0.7) * 0.35); statics.add(c);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(124, 0.4, 30), topMat); top.position.set(0, H - 0.25, cz - 16); top.receiveShadow = true; group.add(top);
    const [px, pz] = SPOTS.pond;
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(3.4, H + 0.3, 1, 1), fallMat); fall.position.set(px, H / 2, cz + 1.2); group.add(fall);
    const stream = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 8), waterMat); stream.rotation.x = -Math.PI / 2; stream.position.set(px, H + 0.02, cz - 3.4); group.add(stream);
    for (const sx of [-1, 1]) { const rk = ttMesh(new RoundedBoxGeometry(1.4, H + 0.6, 2.4, 3, 0.55), 'steel', { lo: 0.0, hi: 0.6 }); rk.position.set(px + sx * 2.35, (H + 0.6) / 2, cz + 0.6); rk.rotation.y = sx * 0.2; statics.add(rk); }
    // 큰 연못 (가로 12, 세로 7) + 연잎 + 오리
    const PR = 6, PK = 0.6;
    const pond = new THREE.Mesh(new THREE.CircleGeometry(PR, 64), waterMat); pond.rotation.x = -Math.PI / 2; pond.position.set(px, 0.05, pz); pond.scale.y = PK; group.add(pond);
    // 연못 둘레 돌
    for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2; if (Math.sin(a) < -0.55 && Math.abs(Math.cos(a)) < 0.35) continue; const s = ttMesh(new RoundedBoxGeometry(1.0 + (i % 3) * 0.15, 0.35, 0.7, 2, 0.16), 'steel', { lo: 0, hi: 0.5 }); s.position.set(px + Math.cos(a) * (PR + 0.3), 0.12, pz + Math.sin(a) * (PR * PK + 0.3)); s.rotation.y = -a; statics.add(s); }
    const padMat = new THREE.MeshStandardMaterial({ color: '#5fb85a', roughness: 0.8 }), lotus = new THREE.MeshStandardMaterial({ color: '#ffb3cf', roughness: 0.7 });
    const pads = [];
    for (const [dx, dz, r] of [[-3.2, 0.6, 0.55], [-2.4, 1.6, 0.4], [2.8, 1.2, 0.6], [3.6, -0.4, 0.45], [-0.8, 2.2, 0.5], [1.2, -1.6, 0.4], [-4.1, -0.8, 0.4]]) {
      const pd = new THREE.Mesh(new THREE.CircleGeometry(r, 20, 0.3, Math.PI * 2 - 0.3), padMat); pd.rotation.x = -Math.PI / 2; pd.position.set(px + dx, 0.07, pz + dz); pd.rotation.z = dx; group.add(pd); pads.push(pd);
      if (r > 0.5) { const fl = new THREE.Group(); fl.position.set(px + dx + 0.1, 0.1, pz + dz); for (let k = 0; k < 6; k++) { const pe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), lotus); pe.scale.set(0.6, 1.3, 0.35); const a = k / 6 * 6.28; pe.position.set(Math.cos(a) * 0.08, 0.08, Math.sin(a) * 0.08); pe.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); fl.add(pe); } const c = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshStandardMaterial({ color: '#ffd23f' })); c.position.y = 0.1; fl.add(c); group.add(fl); }
    }
    const ducks = [];
    for (let i = 0; i < 3; i++) { const d = model('tt/bath/ducky', { s: i ? 0.9 : 1.3 }); group.add(d); ducks.push(d); }
    updates.push((t) => ducks.forEach((d, i) => { const a = t * (0.12 + i * 0.03) + i * 2.1, rx = (PR - 1.6 - i * 0.6), rz = rx * PK; d.position.set(px + Math.cos(a) * rx, 0.05 + Math.sin(t * 2 + i) * 0.02, pz + Math.sin(a) * rz); d.rotation.y = -a + Math.PI; }));
    const foamMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, transparent: true, opacity: 0.85 });
    const foam = [];
    for (let i = 0; i < 10; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), foamMat); f.userData.k = i / 10; group.add(f); foam.push(f); }
    const riv = new THREE.Mesh(new THREE.PlaneGeometry(60, 2.6), waterMat); riv.rotation.x = -Math.PI / 2; riv.position.set(px + 32, 0.045, pz + 0.3); group.add(riv);
    for (let x = px + 4; x < px + 62; x += 2.2) for (const sz of [-1.55, 1.95]) { const s = ttMesh(new RoundedBoxGeometry(1.6, 0.3, 0.55, 2, 0.13), 'steel', { lo: 0, hi: 0.5 }); s.position.set(x + rnd() * 0.4, 0.1, pz + sz); statics.add(s); }
    for (const dx of [-3.6, -1.2, 1.2, 3.6]) colliders.circles.push({ x: px + dx, z: pz, r: Math.sqrt(Math.max(0.5, 1 - (dx / PR) ** 2)) * PR * PK + 0.2 });
    colliders.boxes.push({ minX: px, maxX: px + 62, minZ: pz - 1.6, maxZ: pz + 2.1 });
    updates.push((t) => {
      waterMat.map.offset.x = t * 0.04; fallMat.map.offset.y = t * 0.9;
      for (const f of foam) { const k = (t * 0.6 + f.userData.k) % 1, a = f.userData.k * 6.28; f.position.set(px + Math.cos(a) * (0.6 + k * 1.4), 0.15 + Math.sin(k * 3.14) * 0.4, cz + 1.9 + Math.sin(a) * 0.5 + k * 0.6); f.scale.setScalar(0.6 + (1 - k) * 0.6); }
    });
  }

  // 내 땅: 나무 울타리 (앞·뒤·교회 쪽은 출입구)
  {
    const W = GRID.cols * GRID.cell, D = GRID.rows * GRID.cell, cx = GRID.x0 + W / 2, cz = GRID.z0 + D / 2;
    const plot = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.6, D + 0.6), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, depthWrite: false }));
    plot.rotation.x = -Math.PI / 2; plot.position.set(cx, 0.012, cz); group.add(plot);
    const x0 = GRID.x0 - 0.4, x1 = GRID.x0 + W + 0.4, z0 = GRID.z0 - 0.4, z1 = GRID.z0 + D + 0.4;
    const line = (ax, az, bx, bz, gaps) => {
      const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 2.5), step = len / n;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        if (gaps.some(([gx, gz]) => Math.hypot(x - gx, z - gz) < 2.3)) continue;
        const f = put('tt/house/fence_straight_long', x, z, { ry: Math.atan2(-(bz - az), bx - ax) }); f.scale.set(step / 2.5, 0.85, 1);
      }
      // 출입구 양쪽 기둥
      for (const [gx, gz] of gaps) for (const s of [-1, 1]) {
        const dx = (bx - ax) / len, dz = (bz - az) / len;
        const p = put('tt/house/fence_post', gx + dx * s * 1.55, gz + dz * s * 1.55, { s: 0.95 });
        colliders.circles.push({ x: p.position.x, z: p.position.z, r: 0.22 });
      }
    };
    line(x0, z1, x1, z1, [[0, z1]]); line(x0, z0, x1, z0, [[0, z0]]);
    line(x0, z0, x0, z1, []); line(x1, z0, x1, z1, [[x1, SPOTS.churchDoor[1]]]);
  }

  // 돌길: 입구 → 내 땅, 내 땅 뒤 → 우리 집, 내 땅 → 교회
  {
    const stones = (ax, az, bx, bz, wid) => {
      const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 1.15);
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        const k = put(i % 2 ? 'tt/park/cobble_stones_large' : 'tt/park/cobble_stones', x + (rnd() - 0.5) * wid * 0.3, z + (rnd() - 0.5) * 0.3, { ry: rnd() * 6, s: i % 2 ? 0.8 : 1.05 });
        k.position.y = -0.02;
      }
    };
    stones(0, 21, 0, 14.8, 2.2);
    stones(0, -6.8, 0.9, -8.2, 1.6);
    stones(10.8, SPOTS.churchDoor[1], SPOTS.churchDoor[0] - 0.4, SPOTS.churchDoor[1], 2);
    // 교회 → 기도 나무
    stones(SPOTS.churchDoor[0] + 0.6, SPOTS.churchDoor[1] + 1.4, SPOTS.prayer[0] - 0.6, SPOTS.prayer[1] - 2.2, 1.4);
  }

  // 우리 집 (Tiny Treats 집)
  const home = model('tt/house/house', { s: 1.18, x: SPOTS.cabin[0], z: SPOTS.cabin[1] });
  statics.add(home);
  put('tt/house/doormat', SPOTS.cabinDoor[0], SPOTS.cabinDoor[1] - 0.55, { s: 0.9 });
  put('tt/house/boots', SPOTS.cabinDoor[0] + 1.25, SPOTS.cabinDoor[1] - 0.6, { s: 0.55, ry: -0.4 });
  put('tt/house/mailbox', -3.6, -8.0, { s: 0.85, ry: 0.3 });
  colliders.circles.push({ x: -3.6, z: -8.0, r: 0.3 });
  colliders.boxes.push({ minX: -3.6, maxX: 3.6, minZ: SPOTS.cabin[1] - 3.9, maxZ: SPOTS.cabin[1] + 3.35 });
  // 나무 (가장자리) — 동글 나무, 키 큰 나무, 뾰족 나무
  const trees = new THREE.Group();
  const kinds = ['tt/park/tree', 'tt/park/tree_large', 'tt/house/tree', 'tt/house/tree_large'];
  const addTree = (x, z, s, kind) => {
    const t = model(kind, { x, z, s, ry: rnd() * 6, fol: true }); trees.add(t);
    if (kind === 'tt/park/tree' && rnd() < 0.4) for (let i = 0; i < 6; i++) { const a = i * 1.05 + rnd(); const ap = model('tt/picnic/apple', { s: 0.55 * s, x: x + Math.cos(a) * 1.0 * s, z: z + Math.sin(a) * 1.0 * s }); ap.position.y = (1.9 + rnd() * 0.9) * s; trees.add(ap); }
    if (x > -20 && x < 38 && z > -20 && z < 25) colliders.circles.push({ x, z, r: 0.45 * s });
  };
  for (let i = 0; i < (low ? 46 : 70); i++) {
    const side = i % 4;
    let x, z;
    if (side === 0) { x = -17.5 - rnd() * 16; z = -18 + rnd() * 44; }
    else if (side === 1) { z = -18 + rnd() * 44; x = z > -15 && z < 19 ? 36.5 + rnd() * 12 : 17.5 + rnd() * 26; }
    else if (side === 2) { x = -36 + rnd() * 30; z = -14 - rnd() * 4; if (x > -12) x -= 24; }
    else { x = (rnd() < 0.5 ? -1 : 1) * (5 + rnd() * 26); z = 23 + rnd() * 12; }
    const r = rnd();
    addTree(x, z, 1.0 + rnd() * 0.45, kinds[r < 0.38 ? 0 : r < 0.6 ? 1 : r < 0.82 ? 2 : 3]);
  }
  for (const [x, z, s, k] of [[-7.2, -13.6, 1.25, 0], [7.4, -13.8, 1.3, 1], [-13, -9, 1.2, 2], [13.5, -8, 1.15, 0], [-13.5, 6, 1.1, 1], [13.8, 11.5, 1.2, 3], [-12.5, 17, 1.05, 0], [16, -4, 1.2, 1], [33, -6, 1.4, 2], [33.5, 14, 1.3, 0], [23.5, 17.5, 1.15, 2], [16.5, 20, 1, 0]]) addTree(x, z, s, kinds[k]);
  group.add(bakeChunks(THREE, trees)); // 나무는 합쳐서 한 번에 그려요 (버벅임 줄이기)
  // 겨울 크리스마스 나무
  { const t = createSnowyPine(THREE, { height: 2.6, decorated: true, seed: 11 }); t.position.set(-6.2, 0, -9.6); t.userData.seasons = ['winter']; group.add(t); colliders.circles.push({ x: -6.2, z: -9.6, r: 0.5 }); updates.push((tt) => t.visible && t.userData.update && t.userData.update(tt)); }

  // 덤불·풀·꽃
  const greens = new THREE.Group();
  const flowers = new THREE.Group();
  {
    const tcols = ['#ff6b8b', '#fff3c4', '#ffb3c7', '#ffd54f', '#ffffff', '#ff8f6b'];
    const spots = [[-12.5, 15], [-14, 1], [12.6, 14.2], [8.5, 18.4], [-7, 19], [15, 1.2], [15.2, 8.5], [-15, -5], [9.6, -12.8], [-9.6, -12.5], [30, 12], [20, -4.5], [3.4, 20.6], [-3.4, 20.6], [22.5, 9.4], [-12.6, -3]];
    spots.forEach(([x, z], i) => {
      if (i % 3 === 0) { greens.add(model(i % 2 ? 'tt/park/bush_large' : 'tt/park/bush', { x, z, s: 1.1 + rnd() * 0.4, ry: rnd() * 6, fol: true })); colliders.circles.push({ x, z, r: 0.7 }); return; }
      const cl = new THREE.Group(); cl.position.set(x, 0, z); flowers.add(cl);
      for (let k = 0; k < 7; k++) {
        const f = k % 3 === 0 ? model(k % 2 ? 'tt/park/flower_B' : 'tt/park/flower_A', { s: 1.6 }) : (i + k) % 2 ? tulip(THREE, tcols[(i + k) % tcols.length]) : daisy(THREE, ['#ffffff', '#ffe0ec', '#fff8b0'][k % 3]);
        f.position.set((rnd() - 0.5) * 1.5, 0, (rnd() - 0.5) * 1.2); f.rotation.y = rnd() * 6; if (!f.userData.model) f.scale.setScalar(1.2 + rnd() * 0.5); cl.add(f);
      }
    });
    // 풀 포기 여기저기
    for (let i = 0; i < (low ? 50 : 90); i++) {
      let x = -30 + rnd() * 68, z = -18 + rnd() * 40;
      if (x > GRID.x0 - 0.6 && x < GRID.x0 + 20.6 && z > GRID.z0 - 0.6 && z < GRID.z0 + 20.6) continue;
      if (Math.abs(x) < 1.6 && z > 14) continue;
      greens.add(model(rnd() < 0.5 ? 'tt/park/grass_A' : 'tt/park/grass_B', { x, z, s: 1 + rnd() * 0.6, ry: rnd() * 6, fol: true }));
    }
  }

  // 먼 언덕 (동글)
  {
    const hills = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + rnd() * 0.2, r = 92 + rnd() * 14, s = 14 + rnd() * 12;
      const g = new THREE.SphereGeometry(1, 24, 12, 0, 6.29, 0, Math.PI / 2);
      g.scale(s * 1.6, s * (0.55 + rnd() * 0.35), s); g.rotateY(-a); g.translate(Math.cos(a) * r, -1, Math.sin(a) * r);
      hills.push(g);
    }
    const hm = ttMesh(mergeGeometries(hills), 'green', { lo: 0.0, hi: 0.7 }); hm.castShadow = false; hm.material = ttMaterial().clone(); hm.material.userData.hill = true; group.add(hm);
    hm.material.fog = true;
    group.userData.hillMat = hm.material;
  }

  // 입구 아치 + 마을 이름 (글씨판이 기둥 앞)
  const signMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  {
    const z = 19.6, a = new THREE.Group();
    for (const x of [-2.4, 2.4]) {
      const p = ttMesh(new RoundedBoxGeometry(0.42, 3.9, 0.42, 2, 0.12), 'brown'); p.position.set(x, 1.95, z); a.add(p);
      const cap = ttMesh(new THREE.SphereGeometry(0.3, 14, 10), 'peach'); cap.position.set(x, 4.0, z); a.add(cap);
      colliders.circles.push({ x, z, r: 0.32 });
      put('tt/park/bush', x + Math.sign(x) * 1.0, z + 0.2, { s: 1.0, ry: rnd() * 6 });
    }
    const beam = ttMesh(new RoundedBoxGeometry(5.6, 0.36, 0.36, 2, 0.12), 'brown'); beam.position.set(0, 3.55, z); a.add(beam);
    const board = ttMesh(new RoundedBoxGeometry(3.9, 0.95, 0.16, 2, 0.08), 'tan'); board.position.set(0, 2.85, z + 0.27); a.add(board);
    for (const x of [-1.3, 1.3]) { const r = ttMesh(new RoundedBoxGeometry(0.06, 0.4, 0.06, 1, 0.02), 'charcoal'); r.position.set(x, 3.3, z + 0.27); a.add(r); }
    statics.add(a);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 0.8), signMat); face.position.set(0, 2.85, z + 0.36); group.add(face);
  }
  function setTitle(text) {
    if (signMat.map) signMat.map.dispose();
    signMat.map = canvasTexture(textCanvas(text, { w: 1024, h: 222, bg: '#fff6e2', fg: '#6b3d1e', border: '#e7b97a', radius: 60 }));
    signMat.needsUpdate = true;
  }

  // 교회 (모든 마을에 똑같이 있어요)
  const church = createChurch(THREE);
  church.group.position.set(SPOTS.church[0], 0, SPOTS.church[1]);
  church.group.rotation.y = -Math.PI / 2;
  group.add(church.group);
  updates.push((t) => church.update(t));
  {
    const f = church.footprint, [cx, cz] = SPOTS.church;
    colliders.boxes.push({ minX: cx - f.maxZ, maxX: cx - f.minZ, minZ: cz + f.minX, maxZ: cz + f.maxX });
    for (const c of church.circles || []) colliders.circles.push({ x: cx - c.z, z: cz + c.x, r: c.r });
    // 교회 안내 푯말 (길 옆)
    const sg = signBoard('⛪ 교회 →', { w: 1.5, h: 0.5, y: 1.35 }); sg.position.set(11.6, 0, cz - 2.0); sg.rotation.y = -Math.PI / 2 + 0.35; statics.add(sg);
    colliders.circles.push({ x: 11.6, z: cz - 2.0, r: 0.25 });
    // 길가 가로등·벤치
    for (const [x, z] of [[13.2, cz + 1.9], [15.9, cz - 1.9]]) { put('tt/park/street_lantern', x, z, { s: 0.68 }); colliders.circles.push({ x, z, r: 0.25 }); }
    put('tt/park/bench', 14.6, cz + 2.6, { s: 0.9, ry: Math.PI });
    colliders.boxes.push({ minX: 13.7, maxX: 15.5, minZ: cz + 2.2, maxZ: cz + 3.0 });
  }

  // 분수 광장 + 아기 새들
  const birds = [];
  {
    const [fx, fz] = SPOTS.fountain;
    const water = put('tt/park/fountain', fx, fz, { s: 0.9 });
    colliders.circles.push({ x: fx, z: fz, r: 1.8 });
    for (const [x, z, ry] of [[fx - 3, fz + 1.8, 0.6], [fx + 3.1, fz + 1.6, -0.6]]) { put('tt/park/bench', x, z, { s: 0.85, ry: ry + Math.PI }); colliders.circles.push({ x, z, r: 0.75 }); }
    put('tt/park/street_lantern', fx - 2.4, fz - 2.2, { s: 0.68 }); colliders.circles.push({ x: fx - 2.4, z: fz - 2.2, r: 0.25 });
    put('tt/park/trashcan', fx + 2.6, fz - 2.0, { s: 0.55 }); colliders.circles.push({ x: fx + 2.6, z: fz - 2.0, r: 0.3 });
    for (let i = 0; i < 5; i++) {
      const b = model('tt/park/bird', { s: 0.85 }); b.userData.live = true;
      b.userData.home = [fx + (rnd() - 0.5) * 7, fz + (rnd() - 0.5) * 5]; b.userData.k = rnd() * 10;
      group.add(b); birds.push(b);
    }
    // 피크닉 (입구 왼쪽)
    put('tt/picnic/picnic_blanket_red', -13.2, 16.4, { s: 0.6, ry: 0.3 });
    put('tt/picnic/picnic_basket_round', -13.8, 16.0, { s: 0.7, ry: 0.5 });
    put('tt/picnic/teapot', -12.6, 16.8, { s: 0.6 });
    put('tt/picnic/pillow_large_blue', -14.6, 17.6, { s: 0.6, ry: -0.3 });
  }
  updates.push((t) => {
    for (const b of birds) {
      const k = b.userData.k, [hx, hz] = b.userData.home;
      const a = t * 0.35 + k, r = 1.2 + Math.sin(k) * 0.6;
      const x = hx + Math.cos(a) * r, z = hz + Math.sin(a * 1.3) * r * 0.7;
      const hop = Math.abs(Math.sin(t * 7 + k * 3)) * 0.18;
      b.rotation.y = Math.atan2(x - b.position.x, z - b.position.z) || b.rotation.y;
      b.position.set(x, hop, z);
    }
  });

  // 기도 나무 (교회 마당) — 쪽지는 main.js 가 붙여요
  const prayerTree = new THREE.Group();
  {
    const [px, pz] = SPOTS.prayer;
    prayerTree.position.set(px, 0, pz);
    const t = model('tt/park/tree_large', { s: 1.55, fol: true }); prayerTree.add(t);
    // 둥근 화단 + 작은 의자
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; const s = ttMesh(new RoundedBoxGeometry(0.62, 0.3, 0.42, 2, 0.12), 'steel', { lo: 0, hi: 0.5 }); s.position.set(Math.cos(a) * 1.55, 0.12, Math.sin(a) * 1.55); s.rotation.y = -a; prayerTree.add(s); }
    const sign = signBoard('🙏 기도 나무', { w: 1.5, h: 0.48, y: 1.2 }); sign.position.set(-0.8, 0, -2.4); sign.rotation.y = -2.82; prayerTree.add(sign);
    const notes = new THREE.Group(); notes.userData.live = true; prayerTree.add(notes);
    prayerTree.userData.notes = notes;
    group.add(prayerTree);
    colliders.circles.push({ x: px, z: pz, r: 1.75 });
  }
  const noteMats = ['#fff3a8', '#ffd1e0', '#cfe9ff', '#d8f5c8', '#ffe1b8'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, side: THREE.DoubleSide }));
  function setPrayerNotes(n) {
    const notes = prayerTree.userData.notes;
    while (notes.children.length) notes.remove(notes.children[0]);
    let s2 = 9; const r2 = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < Math.min(n, 24); i++) {
      const a = i * 2.39996, h = 3.0 + r2() * 3.6, rr = 1.3 + r2() * 0.9;
      const note = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42), noteMats[i % 5]);
      note.position.set(Math.cos(a) * rr * 1.55, h, Math.sin(a) * rr * 1.55); note.rotation.set(0, -a + Math.PI / 2, (r2() - 0.5) * 0.4);
      note.castShadow = true; notes.add(note);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 4), new THREE.MeshBasicMaterial({ color: '#c0392b' })); str.position.set(note.position.x, h + 0.3, note.position.z); notes.add(str);
    }
  }
  updates.push((t) => { const n = prayerTree.userData.notes; n.children.forEach((c, i) => { if (i % 2 === 0) c.rotation.z = Math.sin(t * 1.6 + i) * 0.12; }); });

  // 칭찬 스티커 판 (집 앞) — 그림은 main.js 가 setStickers 로
  const stickerMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  {
    const [sx, sz] = SPOTS.stickers;
    const g = new THREE.Group(); g.position.set(sx, 0, sz); g.rotation.y = 0.35;
    const board = ttMesh(new RoundedBoxGeometry(1.5, 1.2, 0.12, 2, 0.06), 'tan'); board.position.set(0, 1.25, 0); g.add(board);
    for (const x of [-0.55, 0.55]) { const p = ttMesh(new RoundedBoxGeometry(0.13, 1.3, 0.12, 2, 0.04), 'brown'); p.position.set(x, 0.65, -0.13); g.add(p); }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.06), stickerMat); face.position.set(0, 1.25, 0.066); g.add(face);
    statics.add(g);
    colliders.circles.push({ x: sx, z: sz, r: 0.6 });
  }
  function setStickers(list) {
    if (stickerMat.map) stickerMat.map.dispose();
    const c = document.createElement('canvas'); c.width = 384; c.height = 300;
    const x = c.getContext('2d');
    x.fillStyle = '#fff8e8'; x.beginPath(); x.roundRect(4, 4, 376, 292, 26); x.fill();
    x.fillStyle = '#c0532a'; x.font = '44px Jua, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('칭찬 스티커', 192, 40);
    const n = list.length;
    for (let i = 0; i < Math.min(n, 12); i++) {
      const cx = 52 + (i % 4) * 93, cy = 112 + Math.floor(i / 4) * 66;
      stickerIcon(x, cx, cy, 28, list[i].kind);
    }
    if (!n) { x.fillStyle = '#b39b7a'; x.font = '30px Jua, sans-serif'; x.fillText('아직 없어요', 192, 170); }
    if (n > 12) { x.fillStyle = '#c0532a'; x.font = '28px Jua, sans-serif'; x.fillText('+' + (n - 12), 350, 280); }
    stickerMat.map = canvasTexture(c); stickerMat.needsUpdate = true;
  }

  // 생일 꾸미기 (풍선 + 케이크)
  const bday = new THREE.Group(); bday.visible = false; group.add(bday);
  {
    const [x, z] = SPOTS.cake;
    const tbl = model('kk/table_small', { x, z, s: 0.8 }); bday.add(tbl);
    const cake = model('tt/baked/cake_birthday', { x, z, s: 1.4 }); cake.position.y = 0.82; bday.add(cake);
    const cols = ['#ef5350', '#ffca28', '#42a5f5', '#ab47bc', '#66bb6a', '#ff7043', '#ec407a'];
    const balloons = [];
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9, bx = x + Math.cos(a) * (0.9 + (i % 2) * 0.3), bz = z + Math.sin(a) * 0.6 - 0.3, by = 2.6 + (i % 3) * 0.35;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), new THREE.MeshStandardMaterial({ color: cols[i], roughness: 0.25, emissive: cols[i], emissiveIntensity: 0.15 })); b.scale.y = 1.2; b.position.set(bx, by, bz); b.castShadow = true; bday.add(b);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, by - 0.8, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' })); str.position.set((bx + x) / 2, (by + 0.8) / 2 - 0.1, (bz + z) / 2); str.lookAt(bx, by, bz); str.rotateX(Math.PI / 2); bday.add(str);
      balloons.push([b, by, i]);
    }
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.55), new THREE.MeshStandardMaterial({ transparent: true, side: THREE.DoubleSide, map: canvasTexture(textCanvas('생일 축하해요! 🎂', { w: 512, h: 118, bg: '#ffffff', fg: '#d6336c', border: '#f48fb1' })) }));
    ban.position.set(x, 2.15, z - 0.4); bday.add(ban);
    updates.push((t) => { if (bday.visible) for (const [b, by, i] of balloons) { b.position.y = by + Math.sin(t * 1.3 + i) * 0.08; } });
    colliders.circles.push({ x, z, r: -1, bday: true });
  }

  // 방명록 받침대
  {
    const [gx, gz] = SPOTS.guestbook, g = new THREE.Group();
    g.position.set(gx, 0, gz); g.rotation.y = -0.45;
    const st = ttMesh(new THREE.CylinderGeometry(0.12, 0.2, 1.0, 10), 'brown'); st.position.y = 0.5; g.add(st);
    const top = ttMesh(new RoundedBoxGeometry(0.84, 0.1, 0.64, 2, 0.04), 'brown'); top.position.y = 1.05; top.rotation.x = 0.35; g.add(top);
    const cover = ttMesh(new RoundedBoxGeometry(0.76, 0.05, 0.52, 2, 0.02), 'red'); cover.position.set(0, 1.11, 0.01); cover.rotation.x = 0.35; g.add(cover);
    for (const s of [-1, 1]) { const pg = ttMesh(new RoundedBoxGeometry(0.35, 0.04, 0.46, 1, 0.015), 'white'); pg.position.set(s * 0.18, 1.15, 0.02); pg.rotation.set(0.35, 0, -s * 0.1); g.add(pg); }
    const quill = ttMesh(new THREE.ConeGeometry(0.045, 0.42, 8), 'white'); quill.position.set(0.32, 1.32, -0.05); quill.rotation.set(0.3, 0, -0.6); g.add(quill);
    statics.add(g);
    const sign = signBoard('방명록', { w: 0.9, h: 0.32, y: 0.62, posts: 0 }); sign.position.set(gx, 0, gz); sign.rotation.y = -0.45; sign.translateZ(0.22); statics.add(sign);
    colliders.circles.push({ x: gx, z: gz, r: 0.45 });
  }

  // 정적인 것들 합치기
  group.add(bakeChunks(THREE, statics)); // 구역별로 합쳐서 안 보이는 곳·그림자 밖은 건너뛰어요
  // 작은 풀·꽃은 그림자를 안 만들어요 (그림자 그리기가 제일 무거워요)
  { const tmpS = new THREE.Vector3(); for (const r of [greens, flowers]) { r.updateMatrixWorld(true); r.traverse((o) => { if (o.isMesh && o.geometry.boundingSphere === null) o.geometry.computeBoundingSphere(); if (o.isMesh) { const s = o.geometry.boundingSphere.radius * o.getWorldScale(tmpS).x; if (s < 0.6) o.castShadow = false; } }); } }
  const greensBaked = bakeChunks(THREE, greens); group.add(greensBaked);
  const flowersBaked = bakeChunks(THREE, flowers); flowersBaked.userData.seasons = ['spring', 'summer']; group.add(flowersBaked);

  // 해
  const sun = glowSprite(THREE, '#fff6cf', 34, [-50, 60, -80], 0.9); sun.material.fog = false; sun.material.blending = THREE.NormalBlending; group.add(sun);
  const sunCore = new THREE.Mesh(new THREE.SphereGeometry(3.6, 24, 16), new THREE.MeshBasicMaterial({ color: '#fffbe8', fog: false })); sunCore.position.set(-50, 60, -80); group.add(sunCore);

  const SKY = {
    spring: ['#5fb4f0', '#e6f5ff', '#ffffff'], summer: ['#3f9ff0', '#d8f0ff', '#e8ffe0'],
    autumn: ['#6aa8e0', '#ffe9cf', '#ffd9a0'], winter: ['#8fb8e0', '#eef5ff', '#ffffff'],
  };
  function setSeason(season) {
    const g = grassTex[season] || grassTex.spring;
    groundMat.map = g; groundMat.needsUpdate = true;
    group.traverse((o) => { if (o.isMesh && o.material && o.material.userData && o.material.userData.grass) { o.material.map = g; o.material.needsUpdate = true; } });
    const s = SKY[season] || SKY.spring;
    sky.material.uniforms.top.value.set(s[0]); sky.material.uniforms.bottom.value.set(s[1]);
    group.userData.hillMat.color.set(season === 'winter' ? '#f4f8ff' : season === 'autumn' ? '#ffd9a0' : '#ffffff');
    setFoliageSeason(season);
    waterMat.color.set(season === 'winter' ? '#dff2ff' : '#ffffff');
    group.traverse((o) => { if (o.isMesh && o.material === snowMat) o.visible = season === 'winter'; });
  }
  function setBirthday(on) {
    bday.visible = !!on;
    const c = colliders.circles.find((k) => k.bday); if (c) c.r = on ? 0.75 : -1;
  }
  return { group, church, colliders, setTitle, setSeason, setBirthday, setPrayerNotes, setStickers, prayerTree, update: (t) => updates.forEach((f) => f(t)), ground };
}

// 칭찬 스티커 모양 (화면·마을 공통)
export const STICKERS = [['star', '⭐ 별'], ['heart', '❤️ 하트'], ['pray', '🙏 기도'], ['bible', '📖 말씀'], ['smile', '😊 웃음'], ['crown', '👑 왕관']];
export function stickerIcon(x, cx, cy, r, kind) {
  const col = { star: '#ffc93c', heart: '#ff6b8b', pray: '#9b8cff', bible: '#4fb3ff', smile: '#7ed957', crown: '#ffb03b' }[kind] || '#ffc93c';
  x.save();
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx, cy, r + 5, 0, 7); x.fill();
  x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  x.font = Math.round(r * 1.15) + 'px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const ch = { star: '⭐', heart: '❤️', pray: '🙏', bible: '📖', smile: '😊', crown: '👑' }[kind] || '⭐';
  x.fillText(ch, cx, cy + 2);
  x.restore();
}

let glowTex = null;
export function glowSprite(THREE, color, size, at, op = 0.7) {
  if (!glowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.set(size, size, 1); s.position.set(...at);
  return s;
}
