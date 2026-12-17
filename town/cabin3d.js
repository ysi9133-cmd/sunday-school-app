// 눈 덮인 통나무집 3D 모델 (Three.js)
// 사용법:
//   import * as THREE from 'three';
//   import { createSnowyCabin } from './cabin3d.js';
//   const cabin = createSnowyCabin(THREE);   // { group, update(t), setLights(on) }
//   scene.add(cabin.group);  매 프레임 cabin.update(초);
// 옵션: { lights: true }  마을에 여러 채 놓을 때는 lights:false 로 가볍게.
// 크기: 가로 약 4.5, 깊이 약 5.2, 높이 약 5 (1 = 1미터 느낌). 바닥이 y=0, 문은 +z 쪽.

const texCache = new WeakMap();

function canvasTex(THREE, w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function textures(THREE) {
  if (texCache.has(THREE)) return texCache.get(THREE);
  let s = 11;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const T = {
    // 통나무 껍질: 길이 방향 결
    bark: canvasTex(THREE, 128, 256, (x, w, h) => {
      x.fillStyle = '#b07c4f'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) {
        const px = r() * w, lw = 1 + r() * 3;
        x.fillStyle = `rgba(${60 + r() * 40},${35 + r() * 25},${15 + r() * 15},${0.25 + r() * 0.4})`;
        x.fillRect(px, 0, lw, h);
      }
      for (let i = 0; i < 25; i++) {
        x.fillStyle = `rgba(230,190,140,${0.15 + r() * 0.2})`;
        x.fillRect(r() * w, r() * h, 1.5, 10 + r() * 40);
      }
    }),
    // 통나무 끝 나이테
    rings: canvasTex(THREE, 128, 128, (x, w) => {
      const c = w / 2;
      x.fillStyle = '#e2b47a'; x.fillRect(0, 0, w, w);
      for (let i = 1; i < 9; i++) {
        x.strokeStyle = `rgba(140,85,40,${0.35 + (i % 2) * 0.2})`;
        x.lineWidth = 2.5;
        x.beginPath(); x.arc(c + r() * 2, c + r() * 2, i * 7 + r() * 2, 0, 7); x.stroke();
      }
      x.strokeStyle = '#6b4024'; x.lineWidth = 9;
      x.beginPath(); x.arc(c, c, w / 2 - 4, 0, 7); x.stroke();
    }),
    // 지붕 널빤지
    planks: canvasTex(THREE, 256, 256, (x, w, h) => {
      x.fillStyle = '#5b3722'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        x.fillStyle = `rgb(${80 + r() * 25},${48 + r() * 15},${28 + r() * 10})`;
        x.fillRect(0, i * 32 + 2, w, 28);
      }
    }),
    // 창문·연기용 부드러운 빛
    glow: canvasTex(THREE, 128, 128, (x, w) => {
      const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, w);
    }),
    // 돌
    stone: canvasTex(THREE, 128, 128, (x, w, h) => {
      x.fillStyle = '#5d626c'; x.fillRect(0, 0, w, h);
      for (let row = 0; row < 6; row++) {
        let px = row % 2 ? -10 : 0;
        while (px < w) {
          const sw = 18 + r() * 18, v = 110 + r() * 50;
          x.fillStyle = `rgb(${v},${v + 3},${v + 10})`;
          x.beginPath();
          x.roundRect(px + 2, row * 21.3 + 2, sw - 3, 18, 6);
          x.fill();
          px += sw;
        }
      }
    }),
  };
  texCache.set(THREE, T);
  return T;
}

export function createSnowyCabin(THREE, opts = {}) {
  const { lights = true, doorColor = '#8c3b24' } = opts;
  const T = textures(THREE);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const group = new THREE.Group();
  group.name = 'snowyCabin';
  const add = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; };

  // 재질
  const M = {
    bark: new THREE.MeshStandardMaterial({ map: T.bark, color: '#c08a5c', roughness: 0.92 }),
    ring: new THREE.MeshStandardMaterial({ map: T.rings, roughness: 0.85 }),
    chink: new THREE.MeshStandardMaterial({ color: '#cdbb9d', roughness: 1 }),
    dark: new THREE.MeshStandardMaterial({ color: '#4a2d1a', roughness: 0.85 }),
    trim: new THREE.MeshStandardMaterial({ color: '#3b2415', roughness: 0.8 }),
    planks: new THREE.MeshStandardMaterial({ map: T.planks, roughness: 0.9 }),
    door: new THREE.MeshStandardMaterial({ color: doorColor, roughness: 0.7 }),
    stone: new THREE.MeshStandardMaterial({ map: T.stone, roughness: 1 }),
    snow: Object.assign(new THREE.MeshStandardMaterial({ color: '#f3f7ff', roughness: 0.78, emissive: '#2b3a5c', emissiveIntensity: 0.25 }), { userData: { snow: true } }),
    ice: Object.assign(new THREE.MeshStandardMaterial({ color: '#d6ecff', roughness: 0.15, transparent: true, opacity: 0.8 }), { userData: { snow: true } }),
    glass: new THREE.MeshStandardMaterial({ color: '#ffd28a', emissive: '#ffa53a', emissiveIntensity: 1.8, roughness: 0.4 }),
    gold: new THREE.MeshStandardMaterial({ color: '#e8b64a', metalness: 0.8, roughness: 0.3 }),
    green: new THREE.MeshStandardMaterial({ color: '#2f6b3c', roughness: 0.8 }),
    red: new THREE.MeshStandardMaterial({ color: '#c8262e', roughness: 0.5 }),
  };
  M.planks.map.wrapS = M.planks.map.wrapT = THREE.RepeatWrapping;

  // 크기
  const W = 3.6, D = 4.2, R = 0.15, STEP = R * 1.85, ROWS = 9, OVER = 0.3;
  const BASE = 0.32, PITCH = 0.7, EAVE = 0.5, ROOF_T = 0.14, ROOF_D = D + 2 * OVER + 0.5;
  const tanP = Math.tan(PITCH);
  const wallTop = BASE + R + (ROWS - 1) * STEP + STEP / 2 + R;
  const ridgeY = wallTop + (W / 2) * tanP;
  const roofAt = (x) => wallTop + (W / 2 - Math.abs(x)) * tanP; // 지붕 아래면 높이
  const FZ = D / 2 + R; // 앞면 통나무 바깥

  // 기초 돌
  add(new THREE.Mesh(new THREE.BoxGeometry(W + 0.35, BASE, D + 0.35), M.stone)).position.set(0, BASE / 2, 0);
  // 통나무 사이 흰 메움(안쪽 벽)
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, wallTop - BASE, D - 0.02), M.chink), false).position.set(0, (wallTop + BASE) / 2, 0);

  // 통나무
  const logGeo = new THREE.CylinderGeometry(R, R, 1, 16, 1);
  function log(len, axis, x, y, z) {
    const m = new THREE.Mesh(logGeo, [M.bark, M.ring, M.ring]);
    const k = 1 + (rnd() - 0.5) * 0.1;
    m.scale.set(k, len, k);
    if (axis === 'x') m.rotation.z = Math.PI / 2; else m.rotation.x = Math.PI / 2;
    m.rotation.y = 0;
    m.position.set(x, y, z);
    return add(m);
  }
  for (let i = 0; i < ROWS; i++) {
    const y = BASE + R + i * STEP;
    for (const s of [-1, 1]) {
      log(W + 2 * OVER + (rnd() - 0.5) * 0.12, 'x', 0, y, s * D / 2);
      log(D + 2 * OVER + (rnd() - 0.5) * 0.12, 'z', s * W / 2, y + STEP / 2, 0);
    }
  }
  // 박공(앞뒤 삼각형) 통나무
  for (let j = 0; ; j++) {
    const y = BASE + R + (ROWS + j) * STEP;
    const half = W / 2 - (y + R * 0.6 - wallTop) / tanP;
    if (half < 0.2) break;
    for (const s of [-1, 1]) log(half * 2, 'x', 0, y, s * D / 2);
  }
  // 박공 메움
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-W / 2, 0); gableShape.lineTo(W / 2, 0); gableShape.lineTo(0, (W / 2) * tanP); gableShape.closePath();
  const gableGeo = new THREE.ShapeGeometry(gableShape);
  for (const s of [-1, 1]) {
    const m = add(new THREE.Mesh(gableGeo, M.chink), false);
    m.position.set(0, wallTop, s * (D / 2 - 0.01));
    if (s < 0) m.rotation.y = Math.PI;
  }

  // 지붕 + 눈
  const glowSprites = [];
  for (const s of [-1, 1]) {
    const run = W / 2 + EAVE;
    const L = run / Math.cos(PITCH) + 0.12;
    const dir = V(s * Math.cos(PITCH), -Math.sin(PITCH), 0); // 용마루에서 처마 방향
    const nrm = V(s * Math.sin(PITCH), Math.cos(PITCH), 0); // 바깥 위쪽
    const top = V(0, ridgeY, 0);
    const mid = top.clone().addScaledVector(dir, L / 2 - 0.08).addScaledVector(nrm, ROOF_T / 2 + R * 0.4);
    const rotZ = -s * PITCH;

    const roof = add(new THREE.Mesh(new THREE.BoxGeometry(L, ROOF_T, ROOF_D), M.planks));
    roof.position.copy(mid); roof.rotation.z = rotZ;
    // 처마 끝 장식판
    const fascia = add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, ROOF_D + 0.04), M.trim));
    fascia.position.copy(mid).addScaledVector(dir, L / 2); fascia.rotation.z = rotZ;

    // 눈 판
    const SN = 0.24;
    const snowMid = mid.clone().addScaledVector(nrm, ROOF_T / 2 + SN / 2 - 0.02);
    const slab = add(new THREE.Mesh(new THREE.BoxGeometry(L - 0.05, SN, ROOF_D - 0.12), M.snow));
    slab.position.copy(snowMid); slab.rotation.z = rotZ;
    // 둥근 눈 가장자리(처마 쪽, 앞뒤 쪽)
    const lipR = SN / 2 + 0.03;
    const eaveLip = add(new THREE.Mesh(new THREE.CapsuleGeometry(lipR, ROOF_D - 0.3, 6, 12), M.snow));
    eaveLip.rotation.x = Math.PI / 2;
    eaveLip.position.copy(snowMid).addScaledVector(dir, L / 2 - 0.05).addScaledVector(nrm, -0.03);
    eaveLip.scale.set(1, 1, 1.25);
    for (const zs of [-1, 1]) {
      const edge = add(new THREE.Mesh(new THREE.CapsuleGeometry(lipR, L - 0.3, 6, 12), M.snow));
      edge.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
      edge.position.copy(snowMid).setZ(zs * (ROOF_D / 2 - 0.08));
    }
    // 고드름
    const eave = mid.clone().addScaledVector(dir, L / 2).addScaledVector(nrm, -ROOF_T / 2);
    for (let z = -ROOF_D / 2 + 0.2; z < ROOF_D / 2 - 0.1; z += 0.16 + rnd() * 0.18) {
      const h = 0.12 + rnd() * 0.32;
      const ic = add(new THREE.Mesh(new THREE.ConeGeometry(0.035, h, 6), M.ice), false);
      ic.rotation.x = Math.PI;
      ic.position.set(eave.x - s * 0.02, eave.y - h / 2 + 0.02, z);
    }
  }
  // 용마루 눈
  const ridge = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.2, ROOF_D - 0.25, 6, 14), M.snow));
  ridge.rotation.x = Math.PI / 2;
  ridge.scale.set(1.25, 1, 0.85);
  ridge.position.set(0, ridgeY + ROOF_T + R * 0.4 + 0.12 / Math.cos(PITCH), 0);
  // 용마루 끝 장식판(박공 테두리)
  for (const zs of [-1, 1]) for (const s of [-1, 1]) {
    const run = W / 2 + EAVE, L = run / Math.cos(PITCH) + 0.1;
    const b = add(new THREE.Mesh(new THREE.BoxGeometry(L, 0.2, 0.07), M.trim));
    b.position.set(s * run / 2, ridgeY - (run / 2) * tanP + 0.1, zs * (ROOF_D / 2 + 0.03));
    b.rotation.z = -s * PITCH;
  }

  // 굴뚝
  {
    const cx = W / 4 + 0.15, cz = -D / 4, cw = 0.6;
    const yBot = roofAt(cx + cw / 2) - 0.1, yTop = ridgeY + 0.55;
    const h = yTop - yBot;
    const ch = add(new THREE.Mesh(new THREE.BoxGeometry(cw, h, cw), M.stone));
    ch.position.set(cx, yBot + h / 2, cz);
    ch.material = M.stone;
    const cap = add(new THREE.Mesh(new THREE.BoxGeometry(cw + 0.14, 0.1, cw + 0.14), M.trim));
    cap.position.set(cx, yTop + 0.05, cz);
    const sc = add(new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.snow));
    sc.scale.set(1, 0.32, 1); sc.position.set(cx, yTop + 0.1, cz);
    // 굴뚝 구멍(어두운)
    const hole = add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 12), new THREE.MeshBasicMaterial({ color: '#1a1410' })), false);
    hole.position.set(cx + 0.05, yTop + 0.16, cz + 0.05);
    group.userData.chimneyTop = V(cx + 0.05, yTop + 0.25, cz + 0.05);
  }

  // 빛 번짐(창문 앞)
  function glow(x, y, z, size, color = '#ffb554', op = 0.55) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.scale.set(size, size, 1); sp.position.set(x, y, z);
    sp.userData.base = op;
    group.add(sp); glowSprites.push(sp);
    return sp;
  }

  // 창문: 바깥 면을 향해 (rotY 0 = +z)
  function windowAt(x, y, z, rotY, w = 0.72, h = 0.82) {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.12), M.trim);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M.glass);
    glass.position.z = 0.065;
    const bars = [
      new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.04), M.trim),
      new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.04), M.trim),
    ];
    bars.forEach((b) => (b.position.z = 0.08));
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.07, 0.24), M.trim);
    sill.position.set(0, -h / 2 - 0.1, 0.08);
    const ss = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, w + 0.12, 4, 8), M.snow);
    ss.rotation.z = Math.PI / 2; ss.scale.set(1, 1, 1.5);
    ss.position.set(0, -h / 2 - 0.03, 0.1);
    // 덧창
    const shut = [-1, 1].map((k) => {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, h + 0.1, 0.05), M.door);
      sh.position.set(k * (w / 2 + w * 0.21 + 0.1), 0, 0.03);
      return sh;
    });
    [frame, glass, ...bars, sill, ss, ...shut].forEach((m) => { m.castShadow = m !== glass; m.receiveShadow = true; g.add(m); });
    g.position.set(x, y, z); g.rotation.y = rotY;
    group.add(g);
    const out = V(Math.sin(rotY), 0, Math.cos(rotY));
    glow(x + out.x * 0.25, y, z + out.z * 0.25, 2.2);
    return g;
  }
  const winY = BASE + 1.35;
  windowAt(-1.2, winY, FZ, 0, 0.6, 0.78);
  windowAt(1.2, winY, FZ, 0, 0.6, 0.78);
  windowAt(W / 2 + R, winY, 0.4, Math.PI / 2);
  windowAt(-W / 2 - R, winY, -0.4, -Math.PI / 2);
  windowAt(0, winY, -FZ, Math.PI);

  // 다락 동그란 창
  {
    const y = wallTop + 0.62, z = D / 2 + R + 0.02;
    const fr = add(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 10, 28), M.trim));
    fr.position.set(0, y, z);
    const gl = add(new THREE.Mesh(new THREE.CircleGeometry(0.27, 28), M.glass), false);
    gl.position.set(0, y, z - 0.01);
    const b1 = add(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.04, 0.04), M.trim)); b1.position.set(0, y, z);
    const b2 = add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.54, 0.04), M.trim)); b2.position.set(0, y, z);
    glow(0, y, z + 0.2, 1.6);
  }

  // 문
  {
    const dw = 0.9, dh = 1.8, z = FZ;
    const fr = add(new THREE.Mesh(new THREE.BoxGeometry(dw + 0.18, dh + 0.12, 0.12), M.trim));
    fr.position.set(0, BASE + dh / 2 + 0.03, z);
    const dr = add(new THREE.Mesh(new THREE.BoxGeometry(dw, dh, 0.1), M.door));
    dr.position.set(0, BASE + dh / 2, z + 0.04);
    for (let i = -1; i <= 1; i += 2) {
      const gv = add(new THREE.Mesh(new THREE.BoxGeometry(0.025, dh - 0.1, 0.02), M.dark), false);
      gv.position.set(i * dw / 6, BASE + dh / 2, z + 0.1);
    }
    for (const yy of [0.35, dh - 0.35]) {
      const br = add(new THREE.Mesh(new THREE.BoxGeometry(dw - 0.08, 0.1, 0.03), M.dark));
      br.position.set(0, BASE + yy, z + 0.1);
    }
    const knob = add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), M.gold));
    knob.position.set(dw / 2 - 0.13, BASE + dh / 2 - 0.05, z + 0.14);
    // 화환
    const wr = add(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 10, 24), M.green));
    wr.position.set(0, BASE + dh - 0.5, z + 0.16);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const b = add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M.red), false);
      b.position.set(Math.cos(a) * 0.2, BASE + dh - 0.5 + Math.sin(a) * 0.2, z + 0.23);
    }
    const bow = add(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 4), M.red));
    bow.rotation.z = Math.PI / 2; bow.position.set(-0.07, BASE + dh - 0.72, z + 0.22);
    const bow2 = bow.clone(); bow2.rotation.z = -Math.PI / 2; bow2.position.x = 0.07; group.add(bow2);
    // 문 위 작은 지붕
    for (const s of [-1, 1]) {
      const p = add(new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.07, 0.75), M.planks));
      p.position.set(s * 0.33, BASE + dh + 0.38, z + 0.36); p.rotation.z = -s * 0.6;
      const ps = add(new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 0.72), M.snow));
      ps.position.set(s * 0.36, BASE + dh + 0.46, z + 0.36); ps.rotation.z = -s * 0.6;
    }
    // 계단
    const st = add(new THREE.Mesh(new THREE.BoxGeometry(1.3, BASE, 0.6), M.stone));
    st.position.set(0, BASE / 2, z + 0.3);
    const sts = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 1.0, 4, 8), M.snow));
    sts.rotation.z = Math.PI / 2; sts.scale.set(1, 1, 3); sts.position.set(-0.05, BASE + 0.02, z + 0.38);
  }

  // 등불(문 옆)
  {
    const lx = 0.78, ly = BASE + 1.55, lz = FZ + 0.2;
    const arm = add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.25), M.trim)); arm.position.set(lx, ly + 0.2, lz - 0.1);
    const box = add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), M.trim)); box.position.set(lx, ly, lz);
    const fl = add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.17), M.glass), false); fl.position.set(lx, ly, lz);
    const fl2 = add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.16, 0.12), M.glass), false); fl2.position.set(lx, ly, lz);
    const tp = add(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.12, 4), M.trim)); tp.position.set(lx, ly + 0.17, lz); tp.rotation.y = Math.PI / 4;
    glow(lx, ly, lz + 0.05, 1.3, '#ffc070', 0.8);
  }

  // 집 둘레 눈 더미
  const lump = new THREE.SphereGeometry(1, 16, 10);
  const piles = [
    [-W / 2 - 0.3, D / 2 + 0.2, 0.75], [W / 2 + 0.35, D / 2 + 0.1, 0.65], [W / 2 + 0.3, -D / 2 + 0.1, 0.8],
    [-W / 2 - 0.25, -D / 2 - 0.2, 0.7], [-W / 2 - 0.35, 0.3, 0.55], [W / 2 + 0.4, -0.9, 0.5], [1.0, -D / 2 - 0.35, 0.55],
  ];
  for (const [x, z, r] of piles) {
    const m = add(new THREE.Mesh(lump, M.snow));
    m.scale.set(r, r * 0.42, r * 0.9); m.position.set(x, 0.02, z);
  }

  // 장작더미(옆면)
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
    const m = add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 10), [M.bark, M.ring, M.ring]));
    m.rotation.x = Math.PI / 2;
    m.position.set(W / 2 + 0.45, 0.1 + row * 0.16, D / 2 - 0.9 - (i + row / 2) * 0.19);
  }
  const woodSnow = add(new THREE.Mesh(lump, M.snow));
  woodSnow.scale.set(0.18, 0.08, 0.42); woodSnow.position.set(W / 2 + 0.45, 0.48, D / 2 - 1.1);

  // 실내 불빛
  const lightList = [];
  if (lights) {
    const front = new THREE.PointLight('#ffad55', 4, 8, 1.6);
    front.position.set(0, BASE + 1.6, FZ + 1.5);
    const lantern = new THREE.PointLight('#ffbe6b', 2.5, 4, 1.8);
    lantern.position.set(0.78, BASE + 1.5, FZ + 0.45);
    const side = new THREE.PointLight('#ffad55', 3, 5, 1.8);
    side.position.set(W / 2 + 1, winY, 0.4);
    const side2 = side.clone(); side2.position.set(-W / 2 - 1, winY, -0.4);
    [front, lantern, side, side2].forEach((l) => { l.userData.base = l.intensity; group.add(l); lightList.push(l); });
  }

  // 굴뚝 연기
  const smoke = [];
  const smokeMat = new THREE.SpriteMaterial({ map: T.glow, color: '#c9d2e6', transparent: true, opacity: 0.35, depthWrite: false });
  for (let i = 0; i < 9; i++) {
    const sp = new THREE.Sprite(smokeMat.clone());
    sp.userData.phase = i / 9;
    group.add(sp); smoke.push(sp);
  }

  let on = true;
  function setLights(v) {
    on = v;
    M.glass.emissiveIntensity = v ? 1.8 : 0.05;
    glowSprites.forEach((s) => (s.visible = v));
    lightList.forEach((l) => (l.visible = v));
  }

  function update(t) {
    const c = group.userData.chimneyTop;
    for (const sp of smoke) {
      const p = (t * 0.12 + sp.userData.phase) % 1;
      sp.position.set(c.x + Math.sin(p * 6 + sp.userData.phase * 9) * 0.15 + p * 0.6, c.y + p * 2.4, c.z + p * 0.2);
      const sc = 0.35 + p * 1.1;
      sp.scale.set(sc, sc, 1);
      sp.material.opacity = 0.42 * Math.sin(Math.PI * Math.min(1, p * 1.3));
    }
    if (!on) return;
    const f = 1 + Math.sin(t * 7.3) * 0.04 + Math.sin(t * 13.1) * 0.03;
    lightList.forEach((l) => (l.intensity = l.userData.base * f));
    glowSprites.forEach((s) => (s.material.opacity = s.userData.base * f));
  }

  return { group, update, setLights, size: { width: W + 2 * EAVE, depth: ROOF_D, height: ridgeY + 0.6 } };
}

// 눈 덮인 전나무 (decorated: true 면 크리스마스 장식)
export function createSnowyPine(THREE, opts = {}) {
  const { height = 3.2, decorated = false, seed = 3 } = opts;
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const g = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: '#1f4d36', roughness: 0.9 });
  const snow = new THREE.MeshStandardMaterial({ color: '#f3f7ff', roughness: 0.8, emissive: '#2b3a5c', emissiveIntensity: 0.25 });
  snow.userData.snow = true;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, height * 0.25, 8), new THREE.MeshStandardMaterial({ color: '#4a2d1a' }));
  trunk.position.y = height * 0.12; trunk.castShadow = true; g.add(trunk);
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const k = 1 - i / tiers;
    const r = height * 0.34 * k + 0.15, h = height * 0.38;
    const y = height * 0.2 + i * height * 0.19 + h / 2;
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), green);
    c.position.y = y; c.rotation.y = rnd() * 3; c.castShadow = c.receiveShadow = true; g.add(c);
    const sn = new THREE.Mesh(new THREE.ConeGeometry(r * 0.78, h * 0.5, 9), snow);
    sn.position.y = y + h * 0.22; sn.rotation.y = c.rotation.y; sn.castShadow = true; g.add(sn);
  }
  g.userData.bulbs = [];
  if (decorated) {
    const cols = ['#ff4d4d', '#ffd84a', '#5ad1ff', '#ff8ad8', '#8dff8a'];
    for (let i = 0; i < 26; i++) {
      const t = rnd(), a = rnd() * Math.PI * 2;
      const y = height * 0.25 + t * height * 0.7;
      const r = (height * 0.34 * (1 - t * 0.95) + 0.1) * 0.9;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6),
        new THREE.MeshStandardMaterial({ color: cols[i % 5], emissive: cols[i % 5], emissiveIntensity: 1.4 }));
      m.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      g.add(m); g.userData.bulbs.push(m);
    }
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.1 : 0.24;
      i ? starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape, { depth: 0.06, bevelEnabled: false }),
      new THREE.MeshStandardMaterial({ color: '#ffe066', emissive: '#ffc400', emissiveIntensity: 1.5 }));
    star.position.set(0, height * 1.02 + 0.2, -0.03); g.add(star);
  }
  g.userData.update = (t) => g.userData.bulbs.forEach((b, i) => (b.material.emissiveIntensity = 0.6 + Math.max(0, Math.sin(t * 2 + i * 1.7)) * 1.4));
  return g;
}
