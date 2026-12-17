// 눈 내린 밤 마을 배경: 땅, 숲, 통나무집, 입구 아치, 게시판, 방명록, 별, 눈
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createSnowyCabin, createSnowyPine } from './cabin3d.js';
import { createChurch } from './church.js';
import { PALETTE } from './season.js';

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
  church: [25, 4], churchDoor: [17.6, 4], cake: [-4.8, -7.6],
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
  const clean = (g) => {
    const n = new THREE.BufferGeometry();
    for (const a of ['position', 'normal', 'uv']) {
      if (g.attributes[a]) n.setAttribute(a, g.attributes[a]);
      else if (a === 'uv') n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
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
          const g = clean(src);
          if (src.index) g.setIndex(new THREE.BufferAttribute(src.index.array.slice(gr.start, gr.start + gr.count), 1));
          else continue;
          g.applyMatrix4(m);
          push(g, o.material[gr.materialIndex], o.castShadow);
        }
      } else {
        const g = clean(o.geometry).applyMatrix4(m);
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
  const SNOW = new THREE.MeshStandardMaterial({ color: '#f3f7ff', roughness: 0.8, emissive: '#2b3a5c', emissiveIntensity: 0.25 });
  SNOW.userData.snow = true;
  const WOOD = new THREE.MeshStandardMaterial({ color: '#7a4a2a', roughness: 0.85 });
  const DARK = new THREE.MeshStandardMaterial({ color: '#4a2d1a', roughness: 0.85 });

  // 땅: 가운데는 평평하게, 바깥은 언덕
  const gg = new THREE.PlaneGeometry(150, 150, 100, 100); gg.rotateX(-Math.PI / 2);
  const pos = gg.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const dx = Math.max(0, x > 0 && z > -16 && z < 20 ? x - 37 : Math.abs(x) - 18), dz = Math.max(0, z > 2 ? z - 24 : -z - 18);
    const k = Math.min(1, Math.hypot(dx, dz) / 10);
    pos.setY(i, k * (Math.sin(x * 0.21) * Math.cos(z * 0.17) * 1.4 + Math.sin(x * 0.07 + z * 0.11) * 2.2 + 1.2));
  }
  gg.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({ color: '#e9f0fb', roughness: 0.9, emissive: '#22335a', emissiveIntensity: 0.3 });
  const ground = new THREE.Mesh(gg, groundMat);
  ground.receiveShadow = true; ground.name = 'ground';
  group.add(ground);

  // 내 땅 표시: 은은한 눈길 테두리 + 낮은 나무 말뚝
  const statics = new THREE.Group();
  const plotMat = new THREE.MeshStandardMaterial({ color: '#f7faff', roughness: 0.95, emissive: '#3a4a70', emissiveIntensity: 0.2 });
  {
    const W = GRID.cols * GRID.cell, D = GRID.rows * GRID.cell, cx = GRID.x0 + W / 2, cz = GRID.z0 + D / 2;
    const plot = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.6, D + 0.6), plotMat);
    plot.rotation.x = -Math.PI / 2; plot.position.set(cx, 0.01, cz); plot.receiveShadow = true;
    group.add(plot);
    const post = new THREE.CylinderGeometry(0.08, 0.1, 0.55, 6);
    const cap = new THREE.SphereGeometry(0.11, 8, 6, 0, 6.3, 0, 1.4);
    const edge = (x1, z1, x2, z2) => {
      const n = Math.round(Math.hypot(x2 - x1, z2 - z1) / 2);
      for (let i = 0; i <= n; i++) {
        const x = x1 + (x2 - x1) * (i / n), z = z1 + (z2 - z1) * (i / n);
        if (Math.abs(x) < 2.2 && (z > GRID.z0 + D - 0.5 || z < GRID.z0 + 0.5)) continue; // 앞뒤 입구
        if (x > GRID.x0 + W && Math.abs(z - SPOTS.churchDoor[1]) < 1.8) continue; // 교회 가는 길
        const p = new THREE.Mesh(post, WOOD); p.position.set(x, 0.27, z); p.castShadow = true; statics.add(p);
        const c = new THREE.Mesh(cap, SNOW); c.position.set(x, 0.55, z); c.scale.y = 0.6; statics.add(c);
      }
    };
    const x0 = GRID.x0 - 0.3, x1 = GRID.x0 + W + 0.3, z0 = GRID.z0 - 0.3, z1 = GRID.z0 + D + 0.3;
    edge(x0, z0, x1, z0); edge(x0, z1, x1, z1); edge(x0, z0, x0, z1); edge(x1, z0, x1, z1);
  }

  // 통나무집
  const cabin = createSnowyCabin(THREE, { lights: true });
  cabin.group.position.set(SPOTS.cabin[0], 0, SPOTS.cabin[1]);
  cabin.group.scale.setScalar(1.15);
  group.add(cabin.group);
  updates.push((t) => cabin.update(t));
  colliders.boxes.push({ minX: -2.9, maxX: 2.9, minZ: SPOTS.cabin[1] - 3.1, maxZ: SPOTS.cabin[1] + 2.75 });

  // 숲 (가장자리)
  const pines = new THREE.Group();
  const deco = [];
  const addPine = (x, z, h, decorated = false) => {
    const t = createSnowyPine(THREE, { height: h, decorated, seed: Math.round(Math.abs(x * 31 + z * 17)) + 3 });
    t.position.set(x, 0, z); t.rotation.y = rnd() * 6;
    if (decorated) { group.add(t); deco.push(t); } else pines.add(t);
    if (x > -20 && x < 38 && z > -20 && z < 25) colliders.circles.push({ x, z, r: 0.25 + h * 0.12 });
  };
  for (let i = 0; i < (low ? 46 : 70); i++) {
    const side = i % 4;
    let x, z;
    if (side === 0) { x = -17.5 - rnd() * 14; z = -22 + rnd() * 48; }
    else if (side === 1) { z = -22 + rnd() * 48; x = z > -15 && z < 19 ? 36.5 + rnd() * 12 : 17.5 + rnd() * 24; }
    else if (side === 2) { x = -30 + rnd() * 60; z = -17.5 - rnd() * 12; }
    else { x = (rnd() < 0.5 ? -1 : 1) * (5 + rnd() * 25); z = 23 + rnd() * 10; }
    addPine(x, z, 2.6 + rnd() * 2.6);
  }
  for (const [x, z, h] of [[-6.5, -12.5, 3.8], [6.8, -13, 4.2], [-13, -9, 3.3], [13.5, -8, 3.6], [-13.5, 6, 3.1], [13.8, 12, 3.4], [-12.5, 17, 3], [16, -4, 3.6], [33, -6, 4.2], [33.5, 14, 3.8], [21, 15.5, 3.3]]) addPine(x, z, h);
  addPine(-4.2, -9.4, 2.6, true);
  updates.push((t) => deco.forEach((d) => d.userData.update(t)));
  statics.add(pines);

  // 먼 산
  const mtMat = new THREE.MeshStandardMaterial({ color: '#c9d6f0', roughness: 1, flatShading: true, emissive: '#1b2850', emissiveIntensity: 0.4 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rnd() * 0.2, r = 62 + rnd() * 8, h = 10 + rnd() * 12;
    const mtn = new THREE.Mesh(new THREE.ConeGeometry(10 + rnd() * 8, h, 6), mtMat);
    mtn.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r); mtn.rotation.y = rnd() * 3;
    group.add(mtn);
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
    const stone = new THREE.MeshStandardMaterial({ color: '#b9b3a8', roughness: 1 });
    for (let x = GRID.x0 + GRID.cols * GRID.cell + 0.8, i = 0; x < cx - 7; x += 0.85, i++) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.06, 9), stone);
      st.position.set(x, 0.03, cz + (i % 2 ? 0.35 : -0.35) + Math.sin(i) * 0.1); st.receiveShadow = true; statics.add(st);
    }
    // 교회 안내 표지판
    const sg = new THREE.Group(); sg.position.set(12.2, 0, cz - 2.2); sg.rotation.y = -Math.PI / 2 + 0.3;
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.6, 0.14), WOOD); sp.position.y = 0.8; sp.castShadow = true; sg.add(sp);
    const sb = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 0.08), DARK); sb.position.y = 1.4; sg.add(sb);
    const sf = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.42), new THREE.MeshStandardMaterial({
      map: canvasTex(THREE, 320, 96, (x, w, h) => { x.fillStyle = '#6b4024'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff4dc'; x.font = '60px Jua, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('⛪ 교회 →', w / 2, h / 2 + 3); }) }));
    sf.position.set(0, 1.4, 0.05); sg.add(sf);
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

  // 계절 꽃·낙엽 흩뿌리기
  const seasonal = new THREE.Group(); group.add(seasonal);
  {
    const r = (() => { let s2 = 99; return () => (s2 = (s2 * 16807) % 2147483647) / 2147483647; })();
    const spots = [];
    for (let i = 0; i < 160; i++) {
      const x = -15 + r() * 48, z = -15 + r() * 36;
      if (x > -10.6 && x < 10.6 && z > -6.6 && z < 14.6) continue; // 내 땅은 비워요
      if (x > 17 && x < 33 && z > -4 && z < 12) continue; // 교회
      spots.push([x, z]);
    }
    const mkInst = (geo, mat, list, seasons, y, sc) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
      list.forEach(([x, z], i) => { o.position.set(x, y, z); o.rotation.set(0, r() * 6, 0); o.scale.setScalar(sc * (0.7 + r() * 0.6)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
      im.userData.seasons = seasons; im.receiveShadow = true; seasonal.add(im); return im;
    };
    const flowerCols = ['#f48fb1', '#fff176', '#ffffff', '#ce93d8'];
    flowerCols.forEach((c, k) => mkInst(new THREE.SphereGeometry(0.1, 6, 5), new THREE.MeshStandardMaterial({ color: c }), spots.filter((_, i) => i % 4 === k), ['spring', 'summer'], 0.12, 1));
    mkInst(new THREE.SphereGeometry(0.22, 6, 4), new THREE.MeshStandardMaterial({ color: '#4f9a45' }), spots, ['spring', 'summer'], 0.02, 1).scale.y = 1;
    mkInst(new THREE.CircleGeometry(0.35, 7).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d9752d', roughness: 1 }), spots.filter((_, i) => i % 2 === 0), ['autumn'], 0.02, 1);
    mkInst(new THREE.CircleGeometry(0.3, 7).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#b8442a', roughness: 1 }), spots.filter((_, i) => i % 2 === 1), ['autumn'], 0.021, 1);
  }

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

  // 하늘: 별, 달
  {
    const n = 700, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, e = 0.12 + rnd() * 1.3, r = 90;
      p.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    var stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 0.35, fog: false, sizeAttenuation: true }));
    group.add(stars);
    var moon = new THREE.Mesh(new THREE.SphereGeometry(3, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff6d8', fog: false }));
    moon.position.set(-38, 42, -60); group.add(moon);
    var mg = glowSprite(THREE, '#cfe0ff', 26, [-38, 42, -60], 0.45); mg.material.fog = false; group.add(mg);
    var sun = glowSprite(THREE, '#fff3c4', 30, [-38, 46, -60], 0.9); sun.material.fog = false; sun.material.blending = THREE.NormalBlending; group.add(sun);
    var sunCore = new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 16), new THREE.MeshBasicMaterial({ color: '#fffbe8', fog: false })); sunCore.position.set(-38, 46, -60); group.add(sunCore);
  }

  function setSeason(season) {
    const P = PALETTE[season] || PALETTE.winter;
    groundMat.color.set(P.ground); groundMat.emissive.set(P.groundEm[0]); groundMat.emissiveIntensity = P.groundEm[1];
    plotMat.color.set(P.plot); plotMat.emissive.set(P.groundEm[0]); plotMat.emissiveIntensity = P.night ? 0.2 : 0;
    mtMat.color.set(P.mtn); mtMat.emissiveIntensity = P.night ? 0.4 : 0;
    stars.visible = moon.visible = mg.visible = P.night;
    sun.visible = sunCore.visible = !P.night;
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
