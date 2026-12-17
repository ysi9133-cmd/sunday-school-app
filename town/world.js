// 눈 내린 밤 마을 배경: 땅, 숲, 통나무집, 입구 아치, 게시판, 방명록, 별, 눈
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createSnowyCabin, createSnowyPine } from './cabin3d.js';
import { createChurch } from './church.js';
import { PALETTE } from './season.js';
import { cozify } from './cozy.js';
import { mats as natureMats, grassTexture, roundTree, cedarTree, bush, tulip, daisy, logFenceSegment, rock, cloud, skyDome, waterMaterial, waterfallMaterial, tex } from './nature.js';

// 마을 땅: 10 x 10 칸, 한 칸 2
export const GRID = { cols: 10, rows: 10, cell: 2, x0: -10, z0: -6 };
export const cellCenter = (gx, gy) => [GRID.x0 + GRID.cell * (gx + 0.5), GRID.z0 + GRID.cell * (gy + 0.5)];
export const cellAt = (x, z) => {
  const gx = Math.floor((x - GRID.x0) / GRID.cell), gy = Math.floor((z - GRID.z0) / GRID.cell);
  return gx >= 0 && gy >= 0 && gx < GRID.cols && gy < GRID.rows ? [gx, gy] : null;
};
export const BOUNDS = { minX: -16, maxX: 34, minZ: -16, maxZ: 21.5 };
export const SPOTS = {
  spawn: [0, 12.6], guestbook: [3.6, -7.3], owner: [-2.2, -7.4], cabin: [0, -11.6], cabinDoor: [0, -8.1],
  church: [25, 4], churchDoor: [17.6, 4], cake: [-4.8, -7.6], pond: [13, -17.5],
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
    let p = o.parent, live = !!o.userData.live;
    while (!live && p && p !== root) { if (p.userData.live) live = true; p = p.parent; }
    if (live) { if (o.userData.live) keep.push(o); return; }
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

function canvasTex(THREE, w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function buildWorld(THREE, { low = false } = {}) {
  const group = new THREE.Group();
  const updates = [];
  const colliders = { circles: [], boxes: [] };
  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const N = natureMats(THREE);
  const SNOW = N.snow;
  const WOOD = new THREE.MeshStandardMaterial({ color: '#b07a46', roughness: 0.85 });
  const DARK = new THREE.MeshStandardMaterial({ color: '#7a4e2c', roughness: 0.85 });
  const statics = new THREE.Group();

  // 하늘 + 구름
  const sky = skyDome(THREE); group.add(sky);
  const clouds = new THREE.Group(); group.add(clouds);
  for (let i = 0; i < 9; i++) {
    const c = cloud(THREE, 0.8 + rnd() * 0.8, i + 3); const a = (i / 9) * 6.28 + rnd() * 0.4, r = 70 + rnd() * 25;
    c.position.set(Math.cos(a) * r, 26 + rnd() * 14, Math.sin(a) * r); c.lookAt(0, c.position.y, 0); clouds.add(c);
  }
  updates.push((t) => { clouds.rotation.y = t * 0.004; });

  // 땅: 잔디 무늬, 가운데는 평평, 바깥은 낮은 언덕
  const grassTex = { spring: grassTexture(THREE, '#88cc5c', '#a8dc7c'), summer: grassTexture(THREE, '#6dbb4c', '#8fd06a'), autumn: grassTexture(THREE, '#b9b45a', '#d6c46c'), winter: grassTexture(THREE, '#eef4fb', '#ffffff') };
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

  // 뒤쪽 언덕 절벽 + 폭포 + 연못 + 냇물
  const waterMat = waterMaterial(THREE), fallMat = waterfallMaterial(THREE);
  {
    const cliffTop = new THREE.MeshStandardMaterial({ map: grassTex.spring, roughness: 1 });
    cliffTop.userData.grass = true;
    const cz = -21, H = 3.2;
    // 절벽: 둥근 바위 기둥을 이어 붙여요
    const stripe = tex(THREE, 64, 256, (x, w, h) => { const cs = ['#d39a64', '#c48955', '#dcae78', '#b97d4b']; for (let i = 0; i < 8; i++) { x.fillStyle = cs[i % 4]; x.fillRect(0, i * 32, w, 32); } }, [1, 1]);
    const cliffMat = new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.95 });
    for (let x = -60; x <= 60; x += 2.6) {
      if (Math.abs(x - SPOTS.pond[0]) < 2.4) continue;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, H, 14), cliffMat);
      c.position.set(x, H / 2, cz + Math.sin(x * 0.7) * 0.4); c.castShadow = true; c.receiveShadow = true; statics.add(c);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(124, 0.4, 30), cliffTop); top.position.set(0, H - 0.05, cz - 15); top.userData.sharp = true; top.receiveShadow = true; group.add(top);
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 124, 10), cliffTop); lip.rotation.z = Math.PI / 2; lip.position.set(0, H, cz + 0.6); lip.receiveShadow = true; group.add(lip);
    // 폭포
    const [px, pz] = SPOTS.pond;
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(3.2, H + 0.4, 1, 1), fallMat); fall.position.set(px, H / 2, cz + 0.9); group.add(fall);
    const stream = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 8), waterMat); stream.rotation.x = -Math.PI / 2; stream.position.set(px, H + 0.02, cz - 3.4); group.add(stream);
    for (const sx of [-1, 1]) { const rk = rock(THREE, 2.2, 7 + sx); rk.position.set(px + sx * 2.3, H * 0.55, cz + 0.8); rk.scale.y = 1.1; statics.add(rk); }
    // 연못 + 물보라
    const pond = new THREE.Mesh(new THREE.CircleGeometry(3.4, 40), waterMat); pond.rotation.x = -Math.PI / 2; pond.position.set(px, 0.04, pz); pond.scale.y = 0.7; group.add(pond);
    const rim = new THREE.Mesh(new THREE.RingGeometry(3.3, 3.9, 40), N.sand); rim.rotation.x = -Math.PI / 2; rim.position.set(px, 0.03, pz); rim.scale.y = 0.7; group.add(rim);
    const foamMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, transparent: true, opacity: 0.85 });
    const foam = [];
    for (let i = 0; i < 10; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), foamMat); f.userData.k = i / 10; group.add(f); foam.push(f); }
    // 냇물: 연못에서 오른쪽으로
    const riv = new THREE.Mesh(new THREE.PlaneGeometry(60, 2.6), waterMat); riv.rotation.x = -Math.PI / 2; riv.position.set(px + 32, 0.035, pz + 0.3); group.add(riv);
    for (const sz of [-1.5, 1.5]) { const bank = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.6), N.sand); bank.rotation.x = -Math.PI / 2; bank.position.set(px + 32, 0.03, pz + 0.3 + sz); group.add(bank); }
    colliders.circles.push({ x: px, z: pz, r: 3.2 });
    colliders.boxes.push({ minX: px, maxX: px + 62, minZ: pz - 1.3, maxZ: pz + 1.9 });
    updates.push((t) => {
      waterMat.map.offset.x = t * 0.04; fallMat.map.offset.y = t * 0.9;
      for (const f of foam) { const k = (t * 0.6 + f.userData.k) % 1, a = f.userData.k * 6.28; f.position.set(px + Math.cos(a) * (0.6 + k * 1.4), 0.15 + Math.sin(k * 3.14) * 0.4, cz + 1.6 + Math.sin(a) * 0.5 + k * 0.6); f.scale.setScalar(0.6 + (1 - k) * 0.6); }
    });
  }

  // 내 땅: 살짝 밝은 잔디 + 통나무 울타리 (앞·뒤·교회 쪽은 출입구)
  const plotMat = new THREE.MeshStandardMaterial({ map: grassTex.spring, color: '#ffffff', roughness: 1 });
  {
    const W = GRID.cols * GRID.cell, D = GRID.rows * GRID.cell, cx = GRID.x0 + W / 2, cz = GRID.z0 + D / 2;
    const plot = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.6, D + 0.6), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, depthWrite: false }));
    plot.rotation.x = -Math.PI / 2; plot.position.set(cx, 0.012, cz); group.add(plot);
    const x0 = GRID.x0 - 0.4, x1 = GRID.x0 + W + 0.4, z0 = GRID.z0 - 0.4, z1 = GRID.z0 + D + 0.4;
    const line = (ax, az, bx, bz, gaps) => {
      const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 2.2), step = len / n;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        if (gaps.some(([gx, gz]) => Math.hypot(x - gx, z - gz) < 2.2)) continue;
        const s = logFenceSegment(THREE, step); s.position.set(x, 0, z); s.rotation.y = Math.atan2(-(bz - az), bx - ax); statics.add(s);
      }
    };
    line(x0, z1, x1, z1, [[0, z1]]); line(x0, z0, x1, z0, [[0, z0]]);
    line(x0, z0, x0, z1, []); line(x1, z0, x1, z1, [[x1, SPOTS.churchDoor[1]]]);
  }

  // 흙길: 입구 → 내 땅, 내 땅 → 교회
  {
    const pathTex = tex(THREE, 256, 64, (x, w, h) => { x.fillStyle = '#e2c493'; x.fillRect(0, 0, w, h); const r = (() => { let s = 5; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); for (let i = 0; i < 80; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,240,210,.5)' : 'rgba(170,130,80,.25)'; x.beginPath(); x.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); x.fill(); } }, [6, 1]);
    const pm = new THREE.MeshStandardMaterial({ map: pathTex, roughness: 1, transparent: true });
    pm.userData.path = true;
    const strip = (x, z, len, wid, rot) => {
      const sh = new THREE.Shape(); const r = wid / 2;
      sh.moveTo(-len / 2, -r); sh.lineTo(len / 2, -r); sh.absarc(len / 2, 0, r, -Math.PI / 2, Math.PI / 2); sh.lineTo(-len / 2, r); sh.absarc(-len / 2, 0, r, Math.PI / 2, Math.PI * 1.5);
      const geo = new THREE.ShapeGeometry(sh, 12); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / wid);
      const m = new THREE.Mesh(geo, pm); m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.position.set(x, 0.02, z); m.receiveShadow = true; group.add(m);
    };
    strip(0, 17.2, 6.5, 2.4, Math.PI / 2);
    strip((GRID.x0 + GRID.cols * GRID.cell + SPOTS.church[0] - 6.4) / 2, SPOTS.churchDoor[1], SPOTS.church[0] - 6.4 - (GRID.x0 + GRID.cols * GRID.cell) + 1, 2.2, 0);
    strip(0, -7.5, 3.5, 1.8, Math.PI / 2);
  }

  // 통나무집
  const cabin = createSnowyCabin(THREE, { lights: true });
  cabin.group.position.set(SPOTS.cabin[0], 0, SPOTS.cabin[1]);
  cabin.group.scale.setScalar(1.15);
  cozify(THREE, cabin.group);
  group.add(cabin.group);
  updates.push((t) => cabin.update(t));
  colliders.boxes.push({ minX: -2.9, maxX: 2.9, minZ: SPOTS.cabin[1] - 3.1, maxZ: SPOTS.cabin[1] + 2.75 });

  // 숲 (가장자리): 동글 나무, 과일나무, 뾰족 나무
  const trees = new THREE.Group();
  const deco = [];
  const fruits = ['orange', 'apple', 'peach', null, null];
  const addTree = (x, z, h, kind) => {
    const sd = Math.round(Math.abs(x * 31 + z * 17)) + 3;
    const t = kind === 'cedar' ? cedarTree(THREE, { h: h * 1.25, seed: sd }) : roundTree(THREE, { h, seed: sd, fruit: kind === 'fruit' ? fruits[sd % 3] : null });
    t.position.set(x, 0, z); t.rotation.y = rnd() * 6; trees.add(t);
    if (x > -20 && x < 38 && z > -20 && z < 25) colliders.circles.push({ x, z, r: 0.45 });
  };
  for (let i = 0; i < (low ? 40 : 62); i++) {
    const side = i % 4;
    let x, z;
    if (side === 0) { x = -17.5 - rnd() * 16; z = -18 + rnd() * 44; }
    else if (side === 1) { z = -18 + rnd() * 44; x = z > -15 && z < 19 ? 36.5 + rnd() * 12 : 17.5 + rnd() * 26; }
    else if (side === 2) { x = -36 + rnd() * 30; z = -14 - rnd() * 4; if (x > -12) x -= 24; }
    else { x = (rnd() < 0.5 ? -1 : 1) * (5 + rnd() * 26); z = 23 + rnd() * 12; }
    const r = rnd();
    addTree(x, z, 3 + rnd() * 1.8, r < 0.35 ? 'cedar' : r < 0.55 ? 'fruit' : 'round');
  }
  for (const [x, z, h, k] of [[-6.8, -13.2, 3.6, 'fruit'], [6.8, -13.6, 3.8, 'round'], [-13, -9, 3.3, 'cedar'], [13.5, -8, 3.4, 'fruit'], [-13.5, 6, 3.1, 'round'], [13.8, 12, 3.4, 'cedar'], [-12.5, 17, 3, 'fruit'], [16, -4, 3.6, 'round'], [33, -6, 4, 'cedar'], [33.5, 14, 3.8, 'round'], [21, 15.5, 3.3, 'fruit']]) addTree(x, z, h, k);
  // 겨울에만 보이는 크리스마스 나무
  { const t = createSnowyPine(THREE, { height: 2.6, decorated: true, seed: 11 }); t.position.set(-4.2, 0, -9.4); t.userData.seasons = ['winter']; group.add(t); deco.push(t); colliders.circles.push({ x: -4.2, z: -9.4, r: 0.5 }); }
  updates.push((t) => deco.forEach((d) => d.visible && d.userData.update(t)));
  statics.add(trees);

  // 덤불·꽃·돌
  const flowers = new THREE.Group(); group.add(flowers);
  {
    const tcols = ['#ff6b6b', '#fff3c4', '#ffb3c7', '#ffd54f', '#ffffff'];
    const spots = [[-12.5, 15], [-14, 1], [12.4, 15.6], [8.5, 18], [-7, 19], [15, 1.5], [15.2, 8.5], [-15, -5], [9, -12.8], [-9, -12.5], [30, 12], [20, -4.5], [3, 20.5], [-3.2, 20.6]];
    spots.forEach(([x, z], i) => {
      if (i % 3 === 0) { const b = bush(THREE, { s: 0.9 + rnd() * 0.4, seed: i + 2 }); b.position.set(x, 0, z); statics.add(b); colliders.circles.push({ x, z, r: 0.6 }); return; }
      const cl = new THREE.Group(); cl.position.set(x, 0, z); cl.userData.seasons = ['spring', 'summer']; flowers.add(cl);
      for (let k = 0; k < 7; k++) {
        const f = (i + k) % 2 ? tulip(THREE, tcols[(i + k) % tcols.length]) : daisy(THREE, ['#ffffff', '#ffe0ec', '#fff8b0'][k % 3]);
        f.position.set((rnd() - 0.5) * 1.4, 0, (rnd() - 0.5) * 1.1); f.rotation.y = rnd() * 6; f.scale.setScalar(1.1 + rnd() * 0.5); cl.add(f);
      }
    });
    for (const [x, z, s] of [[-15.5, 12, 1.2], [11.5, -10.5, 0.9], [32, 1, 1.4], [-16, -12, 1.6], [18, 18, 1]]) { const r2 = rock(THREE, s, Math.round(x * 3)); r2.position.x = x; r2.position.z = z; statics.add(r2); colliders.circles.push({ x, z, r: 0.45 * s }); }
  }

  // 먼 언덕 (동글)
  const mtMat = new THREE.MeshStandardMaterial({ color: '#8fcf7a', roughness: 1 });
  mtMat.userData.hill = true;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rnd() * 0.2, r = 92 + rnd() * 14, s = 14 + rnd() * 12;
    const h = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12, 0, 6.29, 0, Math.PI / 2), mtMat);
    h.scale.set(s * 1.6, s * (0.55 + rnd() * 0.35), s); h.position.set(Math.cos(a) * r, -1, Math.sin(a) * r); h.rotation.y = -a;
    group.add(h);
    const tc = cedarTree(THREE, { h: 7, seed: i }); tc.position.set(Math.cos(a) * (r - s * 0.6), 0, Math.sin(a) * (r - s * 0.6)); tc.scale.setScalar(1.5); group.add(tc);
  }

  // 입구 아치 + 마을 이름
  const signTex = { t: null };
  const signMat = new THREE.MeshStandardMaterial({ roughness: 0.8, emissive: '#ffffff', emissiveIntensity: 0.3 });
  {
    const z = 19.6, a = new THREE.Group();
    for (const x of [-2.3, 2.3]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 3.6, 10), WOOD); p.position.set(x, 1.8, z); p.castShadow = true; a.add(p);
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8, 0, 6.3, 0, 1.4), SNOW); c.position.set(x, 3.6, z); c.scale.y = 0.6; a.add(c);
      colliders.circles.push({ x, z, r: 0.3 });
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.25, 0.3), DARK); beam.position.set(0, 3.35, z); beam.castShadow = true; a.add(beam);
    const sn = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.12, 0.38), SNOW); sn.position.set(0, 3.53, z); a.add(sn);
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.85, 0.1), DARK); board.position.set(0, 2.75, z + 0.02); a.add(board);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 0.72), signMat); face.position.set(0, 2.75, z + 0.08);
    const back = face.clone(); back.rotation.y = Math.PI; back.position.z = z - 0.04;
    statics.add(a); group.add(face, back);
    // 등불
    const lantern = new THREE.MeshStandardMaterial({ color: '#ffe3a0', emissive: '#ffb648', emissiveIntensity: 2 });
    for (const x of [-2.3, 2.3]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), lantern); l.position.set(x, 2.9, z + 0.3); group.add(l);
      group.add(glowSprite(THREE, '#ffbe6b', 2.2, [x, 2.9, z + 0.35]));
    }
  }
  function setTitle(text) {
    if (signTex.t) signTex.t.dispose();
    signTex.t = canvasTex(THREE, 1024, 214, (x, w, h) => {
      x.fillStyle = '#6b4024'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#3b2415'; x.lineWidth = 10; x.strokeRect(8, 8, w - 16, h - 16);
      x.fillStyle = '#fff4dc'; x.font = '96px Jua, "Noto Sans KR", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(text, w / 2, h / 2 + 6, w - 60);
    });
    signMat.map = signTex.t; signMat.emissiveMap = signTex.t; signMat.needsUpdate = true;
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
    colliders.circles.push({ x: cx - 6.6, z: cz - 3.4, r: 0.35 }, { x: cx - 6.6, z: cz + 2.4, r: 0.35 });
    // 마을에서 교회까지 돌길
    // 교회 안내 표지판
    const sg = new THREE.Group(); sg.position.set(12.2, 0, cz - 2.2); sg.rotation.y = -Math.PI / 2 + 0.3;
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.6, 0.14), WOOD); sp.position.y = 0.8; sp.castShadow = true; sg.add(sp);
    const sb = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.56, 0.1), DARK); sb.position.set(0, 1.4, 0.13); sg.add(sb);
    const sf = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.42), new THREE.MeshStandardMaterial({
      map: canvasTex(THREE, 320, 96, (x, w, h) => { x.fillStyle = '#c98d55'; x.fillRect(0, 0, w, h); x.fillStyle = '#5a3418'; x.font = '62px Jua, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('⛪ 교회 →', w / 2, h / 2 + 3, w - 24); }) }));
    sf.position.set(0, 1.4, 0.19); sg.add(sf);
    group.add(sg); colliders.circles.push({ x: 12.2, z: cz - 2.2, r: 0.25 });
  }

  // 생일 꾸미기 (풍선 + 케이크)
  const bday = new THREE.Group(); bday.visible = false; group.add(bday);
  {
    const [x, z] = SPOTS.cake;
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 20), new THREE.MeshStandardMaterial({ color: '#fff4f4' })); tbl.position.set(x, 0.75, z); tbl.castShadow = true; bday.add(tbl);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.75, 8), WOOD); leg.position.set(x, 0.37, z); bday.add(leg);
    const cream = new THREE.MeshStandardMaterial({ color: '#fff7ec', roughness: 0.6 }), berry = new THREE.MeshStandardMaterial({ color: '#e53950', roughness: 0.4 });
    for (const [r, h, y] of [[0.45, 0.32, 0.95], [0.32, 0.26, 1.24]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), cream); c.position.set(x, y, z); c.castShadow = true; bday.add(c); const band = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 6, 24), new THREE.MeshStandardMaterial({ color: '#f48fb1' })); band.rotation.x = Math.PI / 2; band.position.set(x, y - h / 2 + 0.03, z); bday.add(band); }
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), berry); b.position.set(x + Math.cos(a) * 0.24, 1.4, z + Math.sin(a) * 0.24); bday.add(b); }
    const flame = new THREE.MeshStandardMaterial({ color: '#ffd76a', emissive: '#ffa500', emissiveIntensity: 2 });
    for (let i = 0; i < 3; i++) { const cx2 = x + (i - 1) * 0.14; const cd = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 6), new THREE.MeshStandardMaterial({ color: ['#64b5f6', '#f06292', '#ffd54f'][i] })); cd.position.set(cx2, 1.48, z); bday.add(cd); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), flame); fl.scale.y = 1.6; fl.position.set(cx2, 1.63, z); bday.add(fl); }
    bday.add(glowSprite(THREE, '#ffc46b', 1.2, [x, 1.65, z], 0.6));
    const cols = ['#ef5350', '#ffca28', '#42a5f5', '#ab47bc', '#66bb6a', '#ff7043', '#ec407a'];
    const balloons = [];
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9, bx = x + Math.cos(a) * (0.9 + (i % 2) * 0.3), bz = z + Math.sin(a) * 0.6 - 0.3, by = 2.6 + (i % 3) * 0.35;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), new THREE.MeshStandardMaterial({ color: cols[i], roughness: 0.25, emissive: cols[i], emissiveIntensity: 0.15 })); b.scale.y = 1.2; b.position.set(bx, by, bz); b.castShadow = true; bday.add(b);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, by - 0.8, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' })); str.position.set((bx + x) / 2, (by + 0.8) / 2 - 0.1, (bz + z) / 2); str.lookAt(bx, by, bz); str.rotateX(Math.PI / 2); bday.add(str);
      balloons.push([b, by, i]);
    }
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.55), new THREE.MeshStandardMaterial({ transparent: true, side: THREE.DoubleSide, map: canvasTex(THREE, 512, 118, (c, w, h) => { const cs = ['#ef5350', '#ffca28', '#42a5f5', '#66bb6a', '#ab47bc']; for (let i = 0; i < 9; i++) { c.fillStyle = cs[i % 5]; c.beginPath(); c.moveTo(i * 57, 0); c.lineTo(i * 57 + 57, 0); c.lineTo(i * 57 + 28, h); c.fill(); } c.fillStyle = 'rgba(255,255,255,.92)'; c.beginPath(); c.roundRect(40, 22, w - 80, h - 44, 30); c.fill(); c.fillStyle = '#d6336c'; c.font = '56px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('생일 축하해요! 🎂', w / 2, h / 2 + 3); }) }));
    ban.position.set(x, 2.15, z - 0.4); bday.add(ban);
    updates.push((t) => { if (bday.visible) for (const [b, by, i] of balloons) { b.position.y = by + Math.sin(t * 1.3 + i) * 0.08; } });
    colliders.circles.push({ x, z, r: -1, bday: true });
  }


  cozify(THREE, church.group);
  // 방명록 받침대
  {
    const [gx, gz] = SPOTS.guestbook, g = new THREE.Group();
    g.position.set(gx, 0, gz); g.rotation.y = -0.5;
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.0, 8), WOOD); st.position.y = 0.5; st.castShadow = true; g.add(st);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.6), DARK); top.position.y = 1.05; top.rotation.x = 0.35; top.castShadow = true; g.add(top);
    const pageMat = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.9 });
    for (const s of [-1, 1]) { const pg = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.46), pageMat); pg.position.set(s * 0.18, 1.12, 0.02); pg.rotation.set(0.35, 0, -s * 0.12); g.add(pg); }
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.03, 0.5), new THREE.MeshStandardMaterial({ color: '#8c2f3a' })); cover.position.set(0, 1.09, 0.01); cover.rotation.x = 0.35; g.add(cover);
    const quill = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.4, 6), new THREE.MeshStandardMaterial({ color: '#ffffff' })); quill.position.set(0.3, 1.3, -0.05); quill.rotation.set(0.3, 0, -0.6); g.add(quill);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.22), new THREE.MeshStandardMaterial({
      map: canvasTex(THREE, 256, 80, (x, w, h) => { x.fillStyle = '#6b4024'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff4dc'; x.font = '52px Jua, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('방명록', w / 2, h / 2 + 3); }) }));
    sign.position.set(0, 0.7, 0.2); g.add(sign);
    group.add(g);
    group.add(glowSprite(THREE, '#ffe9b0', 1.2, [gx, 1.3, gz], 0.35));
    colliders.circles.push({ x: gx, z: gz, r: 0.45 });
  }

  group.add(bake(THREE, statics));

  cozify(THREE, statics);
  group.add(bake(THREE, statics));
  // 해
  const sun = glowSprite(THREE, '#fff6cf', 34, [-50, 60, -80], 0.9); sun.material.fog = false; sun.material.blending = THREE.NormalBlending; group.add(sun);
  const sunCore = new THREE.Mesh(new THREE.SphereGeometry(3.6, 24, 16), new THREE.MeshBasicMaterial({ color: '#fffbe8', fog: false })); sunCore.position.set(-50, 60, -80); group.add(sunCore);

  const SKY = {
    spring: ['#5fb4f0', '#e6f5ff', '#8fcf7a'], summer: ['#3f9ff0', '#d8f0ff', '#6fbd62'],
    autumn: ['#6aa8e0', '#ffe9cf', '#d0a85c'], winter: ['#8fb8e0', '#eef5ff', '#e8f0fa'],
  };
  function setSeason(season) {
    const g = grassTex[season] || grassTex.spring;
    groundMat.map = g; groundMat.needsUpdate = true;
    group.traverse((o) => { if (o.isMesh && o.material && o.material.userData && o.material.userData.grass) { o.material.map = g; o.material.needsUpdate = true; } });
    const s = SKY[season] || SKY.spring;
    sky.material.uniforms.top.value.set(s[0]); sky.material.uniforms.bottom.value.set(s[1]);
    mtMat.color.set(s[2]);
    const autumn = season === 'autumn';
    trees.traverse((o) => { if (o.isMesh && o.userData.leaf && !o.userData.cedar) {} });
    N.leafA.color.set(autumn ? '#e8913a' : season === 'winter' ? '#6aa35a' : season === 'summer' ? '#4ea83c' : '#62b648');
    N.leafB.color.set(autumn ? '#d4602e' : season === 'winter' ? '#78ad66' : season === 'summer' ? '#5fb64a' : '#76c459');
    N.leafC.color.set(autumn ? '#f0b648' : season === 'winter' ? '#5a9450' : season === 'summer' ? '#3f9636' : '#4e9e40');
    waterMat.color.set(season === 'winter' ? '#dff2ff' : '#ffffff');
    cabin.setLights(true);
  }
  function setBirthday(on) {
    bday.visible = !!on;
    const c = colliders.circles.find((k) => k.bday); if (c) c.r = on ? 0.75 : -1;
  }
  return { group, cabin, church, colliders, setTitle, setSeason, setBirthday, update: (t) => updates.forEach((f) => f(t)), ground };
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

// 내리는 눈 (플레이어 주변)
export function createSnow(THREE, count) {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#fff'); g.addColorStop(0.5, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  const p = new Float32Array(count * 3), v = new Float32Array(count);
  const S = 36, H = 16;
  for (let i = 0; i < count; i++) { p.set([(Math.random() - 0.5) * S, Math.random() * H, (Math.random() - 0.5) * S], i * 3); v[i] = 0.6 + Math.random() * 0.8; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.16, transparent: true, depthWrite: false, opacity: 0.9 }));
  pts.frustumCulled = false;
  return {
    points: pts,
    update(dt, t, cx, cz) {
      pts.position.set(cx, 0, cz);
      for (let i = 0; i < count; i++) {
        let y = p[i * 3 + 1] - v[i] * dt;
        if (y < 0) y += H;
        p[i * 3 + 1] = y;
        p[i * 3] += Math.sin(t * 0.8 + i) * 0.004;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
