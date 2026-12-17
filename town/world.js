// 눈 내린 밤 마을 배경: 땅, 숲, 통나무집, 입구 아치, 게시판, 방명록, 별, 눈
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createSnowyCabin, createSnowyPine } from './cabin3d.js';

// 마을 땅: 10 x 10 칸, 한 칸 2
export const GRID = { cols: 10, rows: 10, cell: 2, x0: -10, z0: -6 };
export const cellCenter = (gx, gy) => [GRID.x0 + GRID.cell * (gx + 0.5), GRID.z0 + GRID.cell * (gy + 0.5)];
export const cellAt = (x, z) => {
  const gx = Math.floor((x - GRID.x0) / GRID.cell), gy = Math.floor((z - GRID.z0) / GRID.cell);
  return gx >= 0 && gy >= 0 && gx < GRID.cols && gy < GRID.rows ? [gx, gy] : null;
};
export const BOUNDS = { minX: -16, maxX: 16, minZ: -16, maxZ: 21.5 };
export const SPOTS = {
  spawn: [0, 12.6], board: [-5.2, 16.2], guestbook: [3.6, -7.3], owner: [-2.2, -7.4], cabin: [0, -11.6],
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
  const WOOD = new THREE.MeshStandardMaterial({ color: '#7a4a2a', roughness: 0.85 });
  const DARK = new THREE.MeshStandardMaterial({ color: '#4a2d1a', roughness: 0.85 });

  // 땅: 가운데는 평평하게, 바깥은 언덕
  const gg = new THREE.PlaneGeometry(150, 150, 100, 100); gg.rotateX(-Math.PI / 2);
  const pos = gg.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const dx = Math.max(0, Math.abs(x) - 18), dz = Math.max(0, z > 2 ? z - 24 : -z - 18);
    const k = Math.min(1, Math.hypot(dx, dz) / 10);
    pos.setY(i, k * (Math.sin(x * 0.21) * Math.cos(z * 0.17) * 1.4 + Math.sin(x * 0.07 + z * 0.11) * 2.2 + 1.2));
  }
  gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: '#e9f0fb', roughness: 0.9, emissive: '#22335a', emissiveIntensity: 0.3 }));
  ground.receiveShadow = true; ground.name = 'ground';
  group.add(ground);

  // 내 땅 표시: 은은한 눈길 테두리 + 낮은 나무 말뚝
  const statics = new THREE.Group();
  {
    const W = GRID.cols * GRID.cell, D = GRID.rows * GRID.cell, cx = GRID.x0 + W / 2, cz = GRID.z0 + D / 2;
    const plot = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.6, D + 0.6), new THREE.MeshStandardMaterial({ color: '#f7faff', roughness: 0.95, emissive: '#3a4a70', emissiveIntensity: 0.2 }));
    plot.rotation.x = -Math.PI / 2; plot.position.set(cx, 0.01, cz); plot.receiveShadow = true;
    group.add(plot);
    const post = new THREE.CylinderGeometry(0.08, 0.1, 0.55, 6);
    const cap = new THREE.SphereGeometry(0.11, 8, 6, 0, 6.3, 0, 1.4);
    const edge = (x1, z1, x2, z2) => {
      const n = Math.round(Math.hypot(x2 - x1, z2 - z1) / 2);
      for (let i = 0; i <= n; i++) {
        const x = x1 + (x2 - x1) * (i / n), z = z1 + (z2 - z1) * (i / n);
        if (Math.abs(x) < 2.2 && (z > GRID.z0 + D - 0.5 || z < GRID.z0 + 0.5)) continue; // 앞뒤 입구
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
    if (Math.abs(x) < 20 && z > -20 && z < 25) colliders.circles.push({ x, z, r: 0.25 + h * 0.12 });
  };
  for (let i = 0; i < (low ? 46 : 70); i++) {
    const side = i % 4;
    let x, z;
    if (side === 0) { x = -17.5 - rnd() * 14; z = -22 + rnd() * 48; }
    else if (side === 1) { x = 17.5 + rnd() * 14; z = -22 + rnd() * 48; }
    else if (side === 2) { x = -30 + rnd() * 60; z = -17.5 - rnd() * 12; }
    else { x = (rnd() < 0.5 ? -1 : 1) * (5 + rnd() * 25); z = 23 + rnd() * 10; }
    addPine(x, z, 2.6 + rnd() * 2.6);
  }
  for (const [x, z, h] of [[-6.5, -12.5, 3.8], [6.8, -13, 4.2], [-13, -9, 3.3], [13.5, -8, 3.6], [-13.5, 6, 3.1], [13.8, 9, 3.4], [-12.5, 17, 3]]) addPine(x, z, h);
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

  // 마을 게시판
  const papers = new THREE.Group();
  {
    const [bx, bz] = SPOTS.board, g = new THREE.Group();
    g.position.set(bx, 0, bz); g.rotation.y = 0.35;
    for (const x of [-1.1, 1.1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 0.16), WOOD); p.position.set(x, 1.3, 0); p.castShadow = true; g.add(p); }
    const bd = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 0.12), new THREE.MeshStandardMaterial({ color: '#b98a5a', roughness: 0.9 })); bd.position.set(0, 1.55, 0); bd.castShadow = true; g.add(bd);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.1, 0.18), DARK); fr.position.set(0, 0.85, 0.02); g.add(fr);
    for (const s of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.6), DARK); r.position.set(s * 0.65, 2.62, 0); r.rotation.z = -s * 0.45; r.castShadow = true; g.add(r);
      const rs = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.1, 0.62), SNOW); rs.position.set(s * 0.67, 2.69, 0); rs.rotation.z = -s * 0.45; g.add(rs);
    }
    const title = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.32), new THREE.MeshStandardMaterial({
      map: canvasTex(THREE, 512, 128, (x, w, h) => { x.fillStyle = '#2f5d3a'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '78px Jua, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('마을 게시판', w / 2, h / 2 + 4); }) }));
    title.position.set(0, 2.1, 0.07); g.add(title);
    papers.position.set(0, 1.45, 0.07); g.add(papers);
    group.add(g);
    colliders.circles.push({ x: bx, z: bz, r: 1.0 });
  }
  const paperMats = ['#fffdf3', '#fff2b8', '#ffe1ea', '#e3f1ff'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  function setBoardCount(n) {
    while (papers.children.length) papers.remove(papers.children[0]);
    for (let i = 0; i < Math.min(n, 6); i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.42), paperMats[i % 4]);
      p.position.set(-0.7 + (i % 3) * 0.7, i < 3 ? 0.18 : -0.32, 0.001 * i); p.rotation.z = (rnd() - 0.5) * 0.15;
      papers.add(p);
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshStandardMaterial({ color: '#e0324b' })); pin.position.set(p.position.x, p.position.y + 0.17, 0.02); papers.add(pin);
    }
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
    group.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 0.35, fog: false, sizeAttenuation: true })));
    const moon = new THREE.Mesh(new THREE.SphereGeometry(3, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff6d8', fog: false }));
    moon.position.set(-38, 42, -60); group.add(moon);
    const mg = glowSprite(THREE, '#cfe0ff', 26, [-38, 42, -60], 0.45); mg.material.fog = false; group.add(mg);
  }

  return { group, cabin, colliders, setTitle, setBoardCount, update: (t) => updates.forEach((f) => f(t)), ground };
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
