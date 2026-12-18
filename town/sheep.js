// 양 캐릭터 (Three.js). 하얀 곱슬 양털 펠트 인형 느낌의 오리지널 캐릭터.
// const sheep = createSheep(THREE, { gender: 'girl', look: { wool: 'wool_pink', hat: 'hat_crown' } });
// scene.add(sheep.group); 매 프레임 sheep.update(dt, t, speed)
// sheep.emote('happy' | 'cry' | 'pray' | 'wave'), sheep.say('말풍선'), sheep.sit(true), sheep.setLook(gender, look), sheep.setName('이름')

import { OUTFITS, OUTFIT_INFO } from './outfits.js';
import { createPet, PET_INFO } from './pets.js';

export const WOOL_COLORS = {
  '': '#fffaf2', wool_pink: '#f7c6d4', wool_sky: '#bcd9f4', wool_mint: '#bfe8d3', wool_lemon: '#f6e7a1',
  wool_lavender: '#d8c8f0', wool_cocoa: '#b88b6a', wool_gray: '#b9bac3'
};
export const BAG_COLORS = { boy: '#79abe0', girl: '#f29fb6', '': '#efe2c6' };

const cache = new WeakMap();
function shared(THREE) {
  if (cache.has(THREE)) return cache.get(THREE);
  let s = 5;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
  // 곱슬 털 무늬: 작은 소용돌이를 빽빽하게
  const curls = [];
  for (let i = 0; i < 78; i++) curls.push([r() * 512, r() * 512, 22 + r() * 18, r() * 6.28]);
  const spiral = (x, cx, cy, R, a0) => {
    x.beginPath();
    for (let k = 0; k <= 60; k++) {
      const t = k / 60, a = a0 + t * Math.PI * 4.2, rr = R * (1 - t * 0.85);
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      k ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.stroke();
  };
  const drawCurls = (x, w, line, wid) => {
    for (const [cx, cy, R, a] of curls) for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) {
      if (cx + ox < -40 || cx + ox > w + 40 || cy + oy < -40 || cy + oy > w + 40) continue;
      x.strokeStyle = line; x.lineWidth = wid; x.lineCap = 'round';
      spiral(x, cx + ox, cy + oy, R, a);
    }
  };
  const blobs = (x, w, draw) => {
    for (const [cx, cy, R, a] of curls) for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) {
      const X = cx + ox, Y = cy + oy;
      if (X < -60 || X > w + 60 || Y < -60 || Y > w + 60) continue;
      draw(X, Y, R * 1.5, a);
    }
  };
  const woolMap = canvas(512, 512, (x, w) => {
    x.fillStyle = '#f3eee6'; x.fillRect(0, 0, w, w);
    blobs(x, w, (X, Y, R) => {
      const g = x.createRadialGradient(X - R * 0.25, Y - R * 0.3, R * 0.05, X, Y, R);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#fcf9f3'); g.addColorStop(0.85, '#efe6d8'); g.addColorStop(1, 'rgba(220,205,185,0)');
      x.fillStyle = g; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill();
    });
    drawCurls(x, w, 'rgba(150,125,100,0.24)', 7);
    x.save(); x.translate(-2, -2); drawCurls(x, w, 'rgba(255,255,255,0.75)', 3); x.restore();
  });
  const woolBump = canvas(512, 512, (x, w) => {
    x.fillStyle = '#404040'; x.fillRect(0, 0, w, w);
    blobs(x, w, (X, Y, R) => {
      const g = x.createRadialGradient(X, Y, 0, X, Y, R);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.6, 'rgba(210,210,210,0.7)'); g.addColorStop(1, 'rgba(64,64,64,0)');
      x.fillStyle = g; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill();
    });
    drawCurls(x, w, 'rgba(20,20,20,0.8)', 7);
  });
  const feltBump = canvas(128, 128, (x, w) => {
    const img = x.createImageData(w, w);
    for (let i = 0; i < w * w; i++) { const v = 110 + r() * 40; img.data.set([v, v, v, 255], i * 4); }
    x.putImageData(img, 0, 0);
  });
  const tex = (c, rep = 1, srgb = true) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const S = {
    woolMap: tex(woolMap, 1.4), woolBump: tex(woolBump, 1.4, false), feltBump: tex(feltBump, 3, false),
    blob: new Map(), canvas, rnd: r,
  };
  cache.set(THREE, S);
  return S;
}

// 울퉁불퉁 곱슬 덩어리
function curlyBlob(THREE, S, rx, ry, rz, seed, lumps = 26, amp = 0.12, sharp = 28) {
  const key = [rx, ry, rz, seed, lumps, amp, sharp].join();
  if (S.blob.has(key)) return S.blob.get(key);
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const centers = [];
  for (let i = 0; i < lumps; i++) {
    const u = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - u * u);
    centers.push([new THREE.Vector3(Math.cos(a) * q, u, Math.sin(a) * q), 0.5 + r() * 0.5]);
  }
  const g = new THREE.SphereGeometry(1, sharp > 40 ? 64 : 44, sharp > 40 ? 44 : 30);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let b = 0;
    for (const [c, k] of centers) {
      const d = 1 - v.dot(c);
      b += k * Math.exp(-d * sharp);
    }
    const f = 1 + amp * Math.min(1.3, b) - amp * 0.35;
    p.setXYZ(i, v.x * rx * f, v.y * ry * f, v.z * rz * f);
  }
  g.computeVertexNormals();
  S.blob.set(key, g);
  return g;
}

// 얼굴 그림 (표정별)
function drawFace(x, w, h, mode) {
  x.clearRect(0, 0, w, h);
  const ex = [w * 0.34, w * 0.66], ey = h * 0.44;
  // 볼
  for (const cx of [w * 0.19, w * 0.81]) {
    const g = x.createRadialGradient(cx, h * 0.63, 0, cx, h * 0.63, w * 0.1);
    g.addColorStop(0, 'rgba(244,140,160,0.85)'); g.addColorStop(0.6, 'rgba(244,150,170,0.45)'); g.addColorStop(1, 'rgba(244,150,170,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, h * 0.63, w * 0.1, 0, 7); x.fill();
  }
  x.lineCap = 'round'; x.lineJoin = 'round';
  const brow = (tilt) => {
    x.strokeStyle = 'rgba(150,110,80,0.55)'; x.lineWidth = w * 0.012;
    for (const [i, cx] of ex.entries()) {
      const s = i ? 1 : -1;
      x.beginPath(); x.moveTo(cx - w * 0.05, ey - h * 0.2 + (tilt * s) * h * 0.04); x.quadraticCurveTo(cx, ey - h * 0.25, cx + w * 0.05, ey - h * 0.2 - (tilt * s) * h * 0.04); x.stroke();
    }
  };
  const openEyes = (tears) => {
    for (const cx of ex) {
      x.fillStyle = '#1d1a1f'; x.beginPath(); x.ellipse(cx, ey, w * 0.07, h * 0.135, 0, 0, 7); x.fill();
      const eg = x.createRadialGradient(cx, ey + h * 0.05, 0, cx, ey + h * 0.04, w * 0.06); eg.addColorStop(0, '#6d6a80'); eg.addColorStop(1, 'rgba(60,58,72,0)');
      x.fillStyle = eg; x.beginPath(); x.ellipse(cx, ey + h * 0.04, w * 0.055, h * 0.08, 0, 0, 7); x.fill();
      if (tears) { x.fillStyle = 'rgba(120,190,255,0.85)'; x.beginPath(); x.ellipse(cx, ey + h * 0.06, w * 0.05, h * 0.045, 0, 0, Math.PI); x.fill(); }
      x.fillStyle = '#fff'; x.beginPath(); x.arc(cx + w * 0.024, ey - h * 0.05, w * 0.026, 0, 7); x.fill();
      x.beginPath(); x.arc(cx - w * 0.02, ey + h * 0.04, w * 0.011, 0, 7); x.fill();
      for (let k = 0; k < 4; k++) { x.fillStyle = 'rgba(255,255,255,0.7)'; x.beginPath(); x.arc(cx + (k - 1.5) * w * 0.012, ey + h * 0.06 - (k % 2) * h * 0.02, w * 0.004, 0, 7); x.fill(); }
    }
  };
  const closedArc = (up) => {
    x.strokeStyle = '#3b2b25'; x.lineWidth = w * 0.016;
    for (const cx of ex) {
      x.beginPath();
      if (up) { x.moveTo(cx - w * 0.05, ey + h * 0.03); x.quadraticCurveTo(cx, ey - h * 0.09, cx + w * 0.05, ey + h * 0.03); }
      else { x.moveTo(cx - w * 0.05, ey - h * 0.01); x.quadraticCurveTo(cx, ey + h * 0.08, cx + w * 0.05, ey - h * 0.01); }
      x.stroke();
    }
  };
  // 코 (분홍 하트 모양)
  const nose = () => {
    const nx = w * 0.5, ny = h * 0.6;
    x.fillStyle = '#e99aa9';
    x.beginPath(); x.moveTo(nx, ny + h * 0.05);
    x.bezierCurveTo(nx - w * 0.05, ny + h * 0.01, nx - w * 0.04, ny - h * 0.045, nx, ny - h * 0.02);
    x.bezierCurveTo(nx + w * 0.04, ny - h * 0.045, nx + w * 0.05, ny + h * 0.01, nx, ny + h * 0.05); x.fill();
    x.strokeStyle = '#d98494'; x.lineWidth = w * 0.008;
    x.beginPath(); x.moveTo(nx, ny + h * 0.05); x.lineTo(nx, ny + h * 0.09); x.stroke();
  };
  const my = h * 0.69;
  if (mode === 'wave') {
    brow(0); openEyes(false); nose();
    x.fillStyle = '#7a2c3a';
    x.beginPath(); x.moveTo(w * 0.445, my); x.quadraticCurveTo(w * 0.5, my - h * 0.01, w * 0.555, my); x.quadraticCurveTo(w * 0.545, my + h * 0.1, w * 0.5, my + h * 0.1); x.quadraticCurveTo(w * 0.455, my + h * 0.1, w * 0.445, my); x.fill();
    x.fillStyle = '#f08ca0'; x.beginPath(); x.ellipse(w * 0.5, my + h * 0.075, w * 0.03, h * 0.022, 0, 0, 7); x.fill();
  } else if (mode === 'smile' || mode === 'blink') {
    brow(0);
    mode === 'blink' ? closedArc(false) : openEyes(false);
    nose();
    x.strokeStyle = '#a5636b'; x.lineWidth = w * 0.01;
    x.beginPath(); x.moveTo(w * 0.5, my); x.quadraticCurveTo(w * 0.455, my + h * 0.06, w * 0.42, my + h * 0.005); x.stroke();
    x.beginPath(); x.moveTo(w * 0.5, my); x.quadraticCurveTo(w * 0.545, my + h * 0.06, w * 0.58, my + h * 0.005); x.stroke();
    x.fillStyle = '#c96a78'; x.beginPath(); x.ellipse(w * 0.5, my + h * 0.04, w * 0.02, h * 0.02, 0, 0, Math.PI); x.fill();
  } else if (mode === 'happy') {
    brow(0); closedArc(true); nose();
    x.fillStyle = '#7a2c3a';
    x.beginPath(); x.moveTo(w * 0.43, my); x.quadraticCurveTo(w * 0.5, my - h * 0.012, w * 0.57, my); x.quadraticCurveTo(w * 0.56, my + h * 0.13, w * 0.5, my + h * 0.13); x.quadraticCurveTo(w * 0.44, my + h * 0.13, w * 0.43, my); x.fill();
    x.fillStyle = '#f08ca0'; x.beginPath(); x.ellipse(w * 0.5, my + h * 0.1, w * 0.04, h * 0.03, 0, 0, 7); x.fill();
  } else if (mode === 'cry') {
    brow(-1); openEyes(true); nose();
    x.fillStyle = '#7a2c3a'; x.beginPath(); x.ellipse(w * 0.5, my + h * 0.05, w * 0.028, h * 0.04, 0, 0, 7); x.fill();
    x.strokeStyle = 'rgba(120,190,255,0.75)'; x.lineWidth = w * 0.014;
    for (const cx of ex) { x.beginPath(); x.moveTo(cx + (cx < w / 2 ? -1 : 1) * w * 0.02, ey + h * 0.1); x.lineTo(cx + (cx < w / 2 ? -1 : 1) * w * 0.03, ey + h * 0.3); x.stroke(); }
  } else if (mode === 'pray') {
    brow(0.4); closedArc(false); nose();
    x.strokeStyle = '#a5636b'; x.lineWidth = w * 0.01;
    x.beginPath(); x.moveTo(w * 0.47, my + h * 0.03); x.quadraticCurveTo(w * 0.5, my + h * 0.05, w * 0.53, my + h * 0.03); x.stroke();
  }
}

export function createSheep(THREE, opts = {}) {
  const S = shared(THREE);
  const group = new THREE.Group();
  group.name = 'sheep';
  const root = new THREE.Group(); // 통통 튀는 몸 전체
  group.add(root);
  const all = [];
  const add = (parent, m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; parent.add(m); all.push(m); return m; };

  const wool = new THREE.MeshPhysicalMaterial({ color: WOOL_COLORS[''], map: S.woolMap, bumpMap: S.woolBump, bumpScale: 3.5, roughness: 1, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ffffff') });
  const felt = new THREE.MeshPhysicalMaterial({ color: '#f3e6d3', bumpMap: S.feltBump, bumpScale: 0.6, roughness: 0.95, sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color('#fff6ea') });
  const hoof = new THREE.MeshStandardMaterial({ color: '#d9c3a5', roughness: 0.9, bumpMap: S.feltBump, bumpScale: 0.5 });
  const pink = new THREE.MeshStandardMaterial({ color: '#f1a8b6', roughness: 0.9 });
  const leather = new THREE.MeshStandardMaterial({ color: '#8a5530', roughness: 0.6 });
  const gold = new THREE.MeshStandardMaterial({ color: '#e5b547', metalness: 0.85, roughness: 0.28 });
  const bagMat = new THREE.MeshPhysicalMaterial({ color: BAG_COLORS[''], roughness: 0.9, sheen: 0.6, sheenColor: new THREE.Color('#ffffff'), bumpMap: S.feltBump, bumpScale: 0.5 });
  const bagDark = new THREE.MeshPhysicalMaterial({ color: BAG_COLORS[''], roughness: 0.9, sheen: 0.5, bumpMap: S.feltBump, bumpScale: 0.5 });
  const paper = new THREE.MeshStandardMaterial({ color: '#f4ead2', roughness: 0.85 });

  // 다리
  const legs = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * 0.14, 0.26, 0); root.add(pivot);
    const leg = add(pivot, new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.12, 6, 12), felt)); leg.position.y = -0.13;
    const h = add(pivot, new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), hoof));
    h.position.y = -0.15; h.scale.set(1, 0.9, 1.15);
    legs.push(pivot);
  }
  // 몸통
  const torso = new THREE.Group(); torso.position.y = 0.46; root.add(torso);
  add(torso, new THREE.Mesh(curlyBlob(THREE, S, 0.31, 0.3, 0.28, 11, 70, 0.15, 64), wool));
  const tail = add(torso, new THREE.Mesh(curlyBlob(THREE, S, 0.09, 0.09, 0.08, 3, 8, 0.2), wool)); tail.position.set(0, -0.06, -0.29);
  // 팔
  const arms = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * 0.27, 0.1, 0.02); torso.add(pivot);
    const a = add(pivot, new THREE.Mesh(curlyBlob(THREE, S, 0.085, 0.13, 0.085, 7 + sx, 8, 0.15), wool)); a.position.set(sx * 0.03, -0.08, 0);
    const hand = add(pivot, new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), felt)); hand.position.set(sx * 0.045, -0.2, 0.02); hand.scale.set(1, 0.9, 1);
    pivot.rotation.z = sx * 0.35;
    pivot.userData.sx = sx;
    arms.push(pivot);
  }
  const prayHands = new THREE.Group(); prayHands.position.set(0, 0.1, 0.33); prayHands.visible = false; torso.add(prayHands);
  for (const sx of [-1, 1]) { const h = add(prayHands, new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), felt)); h.scale.set(0.035, 0.085, 0.06); h.position.x = sx * 0.034; h.rotation.z = -sx * 0.15; }
  // 목걸이 + 방울
  const collar = add(torso, new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.024, 8, 32), leather));
  collar.rotation.x = Math.PI / 2 - 0.18; collar.position.set(0, 0.25, 0.02);
  const bell = new THREE.Group(); bell.position.set(0, 0.2, 0.235); torso.add(bell);
  add(bell, new THREE.Mesh(new THREE.SphereGeometry(0.058, 18, 14), gold));
  add(bell, new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.008, 6, 14), gold)).position.y = 0.06;
  const slit = add(bell, new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.008, 0.02), new THREE.MeshStandardMaterial({ color: '#4a3410' })), false);
  slit.position.set(0, -0.018, 0.05);
  add(bell, new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshStandardMaterial({ color: '#4a3410' })), false).position.set(0, -0.045, 0.035);
  // 가방 끈 (왼쪽 어깨 → 오른쪽 허리)
  const strap = add(torso, new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.016, 6, 40), leather));
  strap.rotation.set(0.12, 0, 0.75); strap.scale.set(1, 1, 0.92);
  // 가방
  const bag = new THREE.Group(); bag.position.set(0.24, -0.12, 0.15); bag.rotation.set(0, 0.75, -0.12); bag.scale.setScalar(1.25); torso.add(bag);
  const bagBody = add(bag, new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.17, 0.08, 2, 2, 2), bagMat));
  rounded(bagBody.geometry, 0.03);
  const flap = add(bag, new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.09, 0.02, 2, 2, 1), bagDark));
  flap.position.set(0, 0.045, 0.045); flap.rotation.x = -0.12;
  add(bag, new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.012), gold)).position.set(0, 0.005, 0.058);
  const scroll = new THREE.Group(); scroll.position.set(-0.05, 0.11, -0.01); scroll.rotation.z = 0.5; bag.add(scroll);
  add(scroll, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 14), paper));
  for (const y of [-0.1, 0.1]) add(scroll, new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.03, 10), leather)).position.y = y + Math.sign(y) * 0.012;
  const ribbon = add(scroll, new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.006, 6, 16), new THREE.MeshStandardMaterial({ color: '#b8473d' })));
  ribbon.rotation.x = Math.PI / 2;

  // 머리
  const head = new THREE.Group(); head.position.y = 1.0; root.add(head);
  add(head, new THREE.Mesh(curlyBlob(THREE, S, 0.37, 0.35, 0.34, 21, 85, 0.14, 70), wool));
  // 얼굴 (크림색 펠트) + 표정 그림
  const FR = [0.305, 0.265, 0.2], FC = new THREE.Vector3(0, -0.085, 0.205);
  const face = add(head, new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), felt));
  face.scale.set(...FR); face.position.copy(FC);
  const PH = 2.1, TH = 1.75, faceTex = {};
  const decalGeo = new THREE.SphereGeometry(1.012, 40, 28, Math.PI / 2 - PH / 2, PH, Math.PI / 2 - TH / 2 - 0.05, TH);
  const faceMat = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const decal = add(head, new THREE.Mesh(decalGeo, faceMat), false);
  decal.scale.set(...FR); decal.position.copy(FC);
  const faceTexture = (mode) => {
    if (!faceTex[mode]) {
      const c = S.canvas(640, 448, (x, w, h) => drawFace(x, w, h, mode));
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      faceTex[mode] = t;
    }
    return faceTex[mode];
  };
  // 얼굴 위 한 점 (u,v: 그림 위치 0~1) → 머리 기준 좌표
  const facePoint = (u, v, out = 0) => {
    const phi = Math.PI / 2 - PH / 2 + u * PH, th = Math.PI / 2 - TH / 2 - 0.05 + v * TH;
    const n = new THREE.Vector3(-Math.cos(phi) * Math.sin(th), Math.cos(th), Math.sin(phi) * Math.sin(th));
    return new THREE.Vector3(n.x * FR[0], n.y * FR[1], n.z * FR[2]).multiplyScalar(1 + out).add(FC);
  };
  // 앞머리 곱슬
  const fringe = add(head, new THREE.Mesh(curlyBlob(THREE, S, 0.2, 0.1, 0.12, 33, 14, 0.25, 45), wool));
  fringe.position.set(0, 0.13, 0.25); fringe.rotation.x = -0.35;
  // 귀
  const ears = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * 0.33, 0.02, 0.04); head.add(pivot);
    const e = add(pivot, new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), felt)); e.scale.set(0.17, 0.065, 0.1); e.position.x = sx * 0.13;
    const pk = add(pivot, new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), pink), false); pk.scale.set(0.12, 0.03, 0.065); pk.position.set(sx * 0.14, 0.03, 0.012);
    pivot.rotation.z = -sx * 0.45; pivot.rotation.y = -sx * 0.25;
    pivot.userData.sx = sx;
    ears.push(pivot);
  }

  // 꾸미기 자리
  const slots = { hat: new THREE.Group(), neck: new THREE.Group(), eyes: new THREE.Group(), back: new THREE.Group(), body: new THREE.Group() };
  head.add(slots.hat, slots.eyes); torso.add(slots.neck, slots.back, slots.body);

  // 이름표
  let tag = null;
  function setName(text, color = '#ffffff') {
    if (tag) { group.remove(tag); tag.material.map.dispose(); tag.material.dispose(); tag = null; }
    if (!text) return;
    const c = S.canvas(512, 128, (x, w, h) => {
      x.font = '700 56px Jua, "Noto Sans KR", sans-serif';
      const tw = Math.min(w - 20, x.measureText(text).width + 56);
      x.fillStyle = 'rgba(20,30,60,0.72)';
      x.beginPath(); x.roundRect((w - tw) / 2, 18, tw, 88, 44); x.fill();
      x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(text, w / 2, 64, w - 60);
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
    tag.scale.set(1.6, 0.4, 1); tag.position.y = 1.72; tag.renderOrder = 10;
    group.add(tag);
  }

  // 눈물·반짝이
  const fx = [];
  const tearMat = new THREE.MeshStandardMaterial({ color: '#8fd0ff', emissive: '#3b8fd6', emissiveIntensity: 0.4, transparent: true, opacity: 0.9 });
  const sparkMat = new THREE.SpriteMaterial({ color: '#ffe9a0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: glowTex(THREE, S) });

  let expr = 'smile', emoteName = null, emoteT = 0, blinkT = 2 + Math.random() * 3, walkPhase = 0, hop = 0, fxT = 0;
  // 표정 바꾸기: 같은 표정이면 아무것도 안 해요. 그림만 바꿀 땐 셰이더를 다시 만들지 않아요(버벅임 방지).
  let faceNow = null;
  function showFace(mode) {
    if (faceNow === mode) return;
    const had = !!faceMat.map; faceNow = mode;
    faceMat.map = faceTexture(mode);
    if (!had) faceMat.needsUpdate = true;
  }
  // 처음 눈 깜빡일 때 멈칫하지 않게 표정 그림을 미리 GPU에 올려 둬요
  function warmFaces(renderer, modes = ['blink', 'happy', 'wave', 'pray', 'cry']) {
    const list = modes.slice();
    const step = () => { const m = list.shift(); if (!m) return; renderer.initTexture(faceTexture(m)); (window.requestIdleCallback || setTimeout)(step, { timeout: 500 }); };
    (window.requestIdleCallback || setTimeout)(step, { timeout: 500 });
  }
  showFace('smile');

  function emote(name, secs = 3.2) {
    emoteName = name; emoteT = secs; expr = name; showFace(name);
    if (name === 'happy') hop = 0.0001;
  }

  // 꾸미기 입히기
  let lookNow = {};
  function setLook(gender, look = {}) {
    lookNow = { ...look };
    wool.color.set(WOOL_COLORS[look.wool || ''] || WOOL_COLORS['']);
    const bc = new THREE.Color(BAG_COLORS[gender || ''] || BAG_COLORS['']);
    bagMat.color.copy(bc); bagDark.color.copy(bc).multiplyScalar(0.85);
    for (const k of Object.keys(slots)) {
      const g = slots[k];
      while (g.children.length) g.remove(g.children[0]);
      const item = look[k];
      if (item && ACCESSORIES[item]) {
        const m = ACCESSORIES[item](THREE, { facePoint, S });
        m.traverse(o => { if (o.isMesh) { o.castShadow = false; } }); // 그림자는 아래 간단한 그림자용 몸이 대신 만들어요
        g.add(m);
      }
    }
    // 펫: 양 옆을 따라다녀요 (양과 같은 곳(scene)에 놓여요)
    const pk = look.pet && PET_INFO[look.pet] ? look.pet : null;
    if ((pet && pet.key) !== pk) {
      if (pet && pet.group.parent) pet.group.parent.remove(pet.group);
      pet = pk ? createPet(THREE, pk) : null;
    }
  }
  let pet = null;
  setLook(opts.gender, opts.look || {});
  if (opts.name) setName(opts.name);

  function update(dt, t, speed = 0) {
    // 걷기
    const moving = speed > 0.05;
    walkPhase += dt * (moving ? 9 + speed * 2 : 0);
    const sw = moving ? Math.sin(walkPhase) : 0;
    legs[0].rotation.x = THREE.MathUtils.lerp(legs[0].rotation.x, sitting ? -1.45 : sw * 0.7, 0.3);
    legs[1].rotation.x = THREE.MathUtils.lerp(legs[1].rotation.x, sitting ? -1.45 : -sw * 0.7, 0.3);
    const bob = moving ? Math.abs(Math.sin(walkPhase)) * 0.06 : Math.sin(t * 2.2) * 0.008;
    let y = bob;
    if (hop > 0) { hop += dt; const k = hop / 0.45; y += k < 1 ? Math.sin(k * Math.PI) * 0.25 : 0; if (k >= 1) hop = emoteName === 'happy' && emoteT > 0.6 ? 0.0001 : 0; }
    root.position.y = y + (sitting ? -0.12 : 0);
    root.rotation.z = moving ? Math.sin(walkPhase) * 0.07 : 0;
    root.rotation.x = THREE.MathUtils.lerp(root.rotation.x, moving ? 0.08 : 0, 0.2);
    torso.scale.y = 1 + (moving ? 0 : Math.sin(t * 2.2) * 0.012);
    // 팔
    const praying = emoteName === 'pray';
    prayHands.visible = praying;
    for (const a of arms) {
      const sx = a.userData.sx;
      const tx = praying ? -0.6 : (moving ? -sx * sw * 0.6 : 0);
      const waving = emoteName === 'wave' && sx === 1;
      const tz = praying ? -sx * 0.5 : waving ? 2.55 + Math.sin(t * 11) * 0.38 : sx * (0.35 + (emoteName === 'happy' ? 0.9 + Math.sin(t * 14) * 0.25 : 0));
      a.rotation.x = THREE.MathUtils.lerp(a.rotation.x, waving ? -0.25 : tx, 0.18);
      a.rotation.z = THREE.MathUtils.lerp(a.rotation.z, tz, 0.18);
    }
    head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, praying ? 0.28 : (emoteName === 'cry' ? 0.15 : 0), 0.1);
    head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, emoteName === 'cry' ? Math.sin(t * 9) * 0.05 : (moving ? 0 : Math.sin(t * 0.9) * 0.04), 0.15);
    for (const e of ears) e.rotation.z = -e.userData.sx * (0.45 + (moving ? Math.sin(walkPhase + 1) * 0.15 : Math.sin(t * 1.7) * 0.04));
    bell.rotation.z = moving ? Math.sin(walkPhase * 2) * 0.35 : Math.sin(t * 2) * 0.05;
    if (slots.back.children[0] && slots.back.children[0].userData.update) slots.back.children[0].userData.update(t, moving);
    if (slots.hat.children[0] && slots.hat.children[0].userData.update) slots.hat.children[0].userData.update(t);
    // 표정
    if (emoteT > 0) {
      emoteT -= dt;
      fxT -= dt;
      if (fxT <= 0) {
        if (emoteName === 'cry') {
          fxT = 0.18;
          for (const u of [0.3, 0.7]) {
            const m = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), tearMat);
            m.position.copy(facePoint(u, 0.62, 0.05)); m.scale.y = 1.4;
            head.add(m); fx.push({ m, v: new THREE.Vector3((u - 0.5) * 0.8, 0.3, 0.5), life: 0.8, parent: head });
          }
        } else if (emoteName === 'pray' || emoteName === 'happy' || emoteName === 'wave') {
          fxT = emoteName === 'pray' ? 0.22 : 0.15;
          const sp = new THREE.Sprite(sparkMat.clone());
          const a = Math.random() * 6.28;
          sp.position.set(Math.cos(a) * 0.45, 1.3 + Math.random() * 0.3, Math.sin(a) * 0.45);
          sp.scale.setScalar(0.12 + Math.random() * 0.1);
          group.add(sp); fx.push({ m: sp, v: new THREE.Vector3(0, 0.5, 0), life: 1.2, parent: group, spr: true });
        }
      }
      if (emoteT <= 0) { emoteName = null; expr = 'smile'; showFace('smile'); }
    } else {
      blinkT -= dt;
      if (blinkT < 0) { showFace('blink'); if (blinkT < -0.13) { showFace('smile'); blinkT = 2.5 + Math.random() * 3; } }
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.life -= dt;
      if (!f.spr) f.v.y -= 2.5 * dt;
      f.m.position.addScaledVector(f.v, dt);
      if (f.spr) f.m.material.opacity = Math.min(1, f.life);
      if (f.life <= 0) { f.parent.remove(f.m); if (f.spr) f.m.material.dispose(); else f.m.geometry.dispose(); fx.splice(i, 1); }
    }
  }

  // 말풍선
  let bubble = null, bubbleT = 0;
  function say(text, secs = 3) {
    if (bubble) { group.remove(bubble); bubble.material.map.dispose(); bubble.material.dispose(); bubble = null; }
    if (!text) return;
    const c = S.canvas(512, 160, (x, w, h) => {
      x.font = '700 54px Jua, "Noto Sans KR", sans-serif';
      const tw = Math.min(w - 16, x.measureText(text).width + 60);
      x.fillStyle = '#ffffff'; x.strokeStyle = 'rgba(30,40,70,.25)'; x.lineWidth = 4;
      x.beginPath(); x.roundRect((w - tw) / 2, 8, tw, 100, 40); x.fill(); x.stroke();
      x.beginPath(); x.moveTo(w / 2 - 18, 104); x.lineTo(w / 2, 140); x.lineTo(w / 2 + 18, 104); x.fill();
      x.fillStyle = '#2a3350'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(text, w / 2, 60, w - 50);
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, depthTest: false, transparent: true }));
    bubble.scale.set(1.9, 0.6, 1); bubble.position.y = 2.2; bubble.renderOrder = 12;
    group.add(bubble); bubbleT = secs;
  }
  let sitting = false;
  function sit(on) { sitting = !!on; }
  const baseUpdate = update;
  let airborne = false;
  function setAir(on) { airborne = !!on; }
  // 머리 위 감정 이모티콘 (하트·물음표·박수…)
  const pops = [];
  function pop(icon, secs = 2.2) {
    const c = S.canvas(128, 128, (x, w, h) => { x.font = '96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(icon, w / 2, h / 2 + 6); });
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthWrite: false, depthTest: false, transparent: true }));
    sp.renderOrder = 13; sp.position.set((Math.random() - 0.5) * 0.3, 1.75, 0); sp.scale.setScalar(0.01);
    group.add(sp); pops.push({ sp, t: 0, life: secs });
  }
  let danceT = 0;
  function dance(secs = 4) { danceT = secs; emote('happy', secs); hop = 0; }
  function update2(dt, t, speed) {
    baseUpdate(dt, t, speed);
    if (danceT > 0) {
      // 찬양 춤: 두 팔을 번갈아 높이, 몸을 좌우로 흔들며 통통
      danceT -= dt;
      const k = Math.sin(t * 7);
      arms[0].rotation.z = THREE.MathUtils.lerp(arms[0].rotation.z, -(2.2 + k * 0.5), 0.3);
      arms[1].rotation.z = THREE.MathUtils.lerp(arms[1].rotation.z, 2.2 - k * 0.5, 0.3);
      root.rotation.z = k * 0.12; root.position.y += Math.abs(Math.sin(t * 7)) * 0.12;
      head.rotation.z = -k * 0.1;
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i]; p.t += dt;
      const a = Math.min(1, p.t / 0.25);
      p.sp.scale.setScalar(0.62 * (a < 1 ? 1 - Math.pow(1 - a, 3) * 1.0 + Math.sin(a * Math.PI) * 0.25 : 1));
      p.sp.position.y = 1.75 + p.t * 0.35;
      p.sp.material.opacity = Math.min(1, (p.life - p.t) * 3);
      if (p.t >= p.life) { group.remove(p.sp); p.sp.material.map.dispose(); p.sp.material.dispose(); pops.splice(i, 1); }
    }
    if (pet) {
      if (group.parent && pet.group.parent !== group.parent) group.parent.add(pet.group);
      pet.group.visible = group.visible;
      pet.update(dt, t, group.position, group.rotation.y, group.position.y);
    }
    if (airborne) {
      // 점프: 다리는 모으고 팔은 위로
      legs[0].rotation.x = THREE.MathUtils.lerp(legs[0].rotation.x, -0.55, 0.35);
      legs[1].rotation.x = THREE.MathUtils.lerp(legs[1].rotation.x, 0.45, 0.35);
      for (const a of arms) a.rotation.z = THREE.MathUtils.lerp(a.rotation.z, a.userData.sx * 1.5, 0.3);
      root.rotation.z = 0;
    }
    if (bubble) {
      bubbleT -= dt;
      bubble.material.opacity = Math.min(1, bubbleT * 3);
      if (bubbleT <= 0) say(null);
    }
  }

  function dispose() { if (pet && pet.group.parent) pet.group.parent.remove(pet.group); }
  // 그림자: 털·얼굴·장식 수십 개 대신, 보이지 않는 간단한 몸(층 1) 두 개만 그림자를 만들어요.
  // (그림자 그리기가 화면 그리기보다 무거워서, 폰에서 걸을 때 버벅이던 큰 원인)
  {
    for (const m of all) m.castShadow = false;
    const SG = S.shadowGeo || (S.shadowGeo = new THREE.SphereGeometry(1, 12, 8));
    const SM = S.shadowMat || (S.shadowMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    const box = new THREE.Box3(), c = new THREE.Vector3(), sz = new THREE.Vector3();
    group.updateMatrixWorld(true);
    for (const [part, k] of [[torso, 0.9], [head, 0.92]]) {
      box.makeEmpty();
      part.traverse((o) => { if (o.isMesh && o.visible && all.includes(o)) box.expandByObject(o); });
      if (box.isEmpty()) continue;
      box.getCenter(c); box.getSize(sz); part.worldToLocal(c);
      const pr = new THREE.Mesh(SG, SM); pr.castShadow = true; pr.receiveShadow = false;
      pr.position.copy(c); pr.scale.set(sz.x / 2 * k, sz.y / 2 * k, sz.z / 2 * k); pr.layers.set(1);
      part.add(pr);
    }
    for (const pv of legs) {
      const pr = new THREE.Mesh(SG, SM); pr.castShadow = true; pr.layers.set(1);
      pr.position.y = -0.14; pr.scale.set(0.085, 0.16, 0.085); pv.add(pr);
    }
  }
  return { group, update: update2, emote, pop, dance, dispose, get pet() { return pet; }, setLook, setName, say, sit, setAir, get sitting() { return sitting; }, get look() { return lookNow; }, head, facePoint, warmFaces };
}

function rounded(geo, r) {
  // 상자 모서리를 살짝 둥글게 (꼭짓점을 안쪽으로)
  geo.computeBoundingBox();
  const b = geo.boundingBox, p = geo.attributes.position;
  const hx = (b.max.x - b.min.x) / 2, hy = (b.max.y - b.min.y) / 2, hz = (b.max.z - b.min.z) / 2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ex = Math.abs(x) > hx - 1e-4, ey = Math.abs(y) > hy - 1e-4, ez = Math.abs(z) > hz - 1e-4;
    if (ex + ey + ez >= 2) { const k = 1 - r / Math.max(hx, hy); p.setXYZ(i, x * (ex ? k : 1), y * (ey ? k : 1), z * (ez && !(ex && ey) ? 1 : 1)); }
  }
  geo.computeVertexNormals();
}

function glowTex(THREE, S) {
  if (S.glow) return S.glow;
  const c = S.canvas(64, 64, (x, w) => {
    const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  });
  S.glow = new THREE.CanvasTexture(c);
  return S.glow;
}

// ───────── 꾸미기 (머리 위치 기준: 머리 중심 0,0,0 / 반지름 약 0.37) ─────────
const M = (THREE, color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const knit = (THREE, color) => new THREE.MeshPhysicalMaterial({ color, roughness: 1, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff') });

export const ACCESSORIES = {
  hat_beanie(THREE) {
    const g = new THREE.Group();
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.33, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), knit(THREE, '#d8423f'));
    cap.scale.set(1.05, 0.95, 1.05); cap.position.y = 0.17;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.06, 10, 32), knit(THREE, '#fafafa'));
    band.rotation.x = Math.PI / 2; band.position.y = 0.18;
    const pom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 2), knit(THREE, '#fafafa')); pom.position.y = 0.52;
    g.add(cap, band, pom); g.rotation.x = -0.15; return g;
  },
  hat_santa(THREE) {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.55, 24, 4, true), knit(THREE, '#d62f35'));
    const p = cone.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.275; p.setZ(i, p.getZ(i) - y * y * 0.9); }
    cone.geometry.computeVertexNormals(); cone.material.side = THREE.DoubleSide;
    cone.position.y = 0.45;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.07, 10, 32), knit(THREE, '#fafafa')); band.rotation.x = Math.PI / 2; band.position.y = 0.19;
    const pom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 2), knit(THREE, '#fafafa')); pom.position.set(0, 0.7, -0.27);
    g.add(cone, band, pom); g.rotation.x = -0.12; return g;
  },
  hat_flower(THREE) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 36), M(THREE, '#5aa54f')); ring.rotation.x = Math.PI / 2; g.add(ring);
    const cols = ['#ff8fb1', '#ffd24a', '#ffffff', '#b99bff'];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, f = new THREE.Group();
      for (let k = 0; k < 5; k++) { const pe = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), M(THREE, cols[i % 4])); const b = (k / 5) * 6.28; pe.position.set(Math.cos(b) * 0.04, 0, Math.sin(b) * 0.04); pe.scale.y = 0.5; f.add(pe); }
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), M(THREE, '#ffb02e')); c.position.y = 0.01; f.add(c);
      f.position.set(Math.cos(a) * 0.3, 0.02, Math.sin(a) * 0.3); g.add(f);
    }
    g.position.y = 0.25; g.rotation.x = -0.25; return g;
  },
  hat_ribbon(THREE) {
    const g = new THREE.Group(), mat = M(THREE, '#ff5f8f', { roughness: 0.5 });
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 12), mat); w.rotation.z = s * Math.PI / 2; w.position.x = s * 0.1; w.scale.z = 0.5; g.add(w); }
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), mat));
    g.position.set(0.2, 0.3, 0.1); g.rotation.set(0.2, 0, -0.5); return g;
  },
  hat_crown(THREE) {
    const g = new THREE.Group(), mat = M(THREE, '#f2c04a', { metalness: 0.9, roughness: 0.25 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.1, 24, 1, true), mat); band.material.side = THREE.DoubleSide; g.add(band);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), mat); sp.position.set(Math.cos(a) * 0.195, 0.1, Math.sin(a) * 0.195); g.add(sp);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), mat); ball.position.set(Math.cos(a) * 0.195, 0.165, Math.sin(a) * 0.195); g.add(ball);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.025), M(THREE, ['#e8384f', '#3d8bff', '#3fc77a'][i % 3], { roughness: 0.1, emissive: ['#5a0010', '#001a5a', '#003a1a'][i % 3] }));
      gem.position.set(Math.cos(a) * 0.205, 0, Math.sin(a) * 0.205); g.add(gem);
    }
    g.position.y = 0.36; g.rotation.x = -0.1; return g;
  },
  hat_halo(THREE) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 10, 40), new THREE.MeshStandardMaterial({ color: '#ffe27a', emissive: '#ffc93a', emissiveIntensity: 1.6 }));
    ring.rotation.x = Math.PI / 2; g.add(ring);
    g.position.y = 0.55;
    g.userData.update = (t) => { g.position.y = 0.55 + Math.sin(t * 2) * 0.03; g.rotation.y = t * 0.5; };
    return g;
  },
  hat_earmuff(THREE) {
    const g = new THREE.Group();
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.025, 8, 32, Math.PI), M(THREE, '#8a5cc7')); g.add(band);
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 2), knit(THREE, '#ffb3d1')); m.position.set(s * 0.37, 0, 0); g.add(m); }
    g.position.set(0, 0.02, 0.02); g.rotation.x = -0.1; return g;
  },
  neck_scarf_red(THREE) { return scarf(THREE, '#d8423f', '#f6f0e6'); },
  neck_scarf_green(THREE) { return scarf(THREE, '#3f9b5c', '#f1d36b'); },
  neck_bowtie(THREE) {
    const g = new THREE.Group(), mat = M(THREE, '#e0324b', { roughness: 0.5 });
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 4), mat); w.rotation.z = s * Math.PI / 2; w.position.x = s * 0.06; w.scale.z = 0.4; g.add(w); }
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.03), mat));
    g.position.set(0, 0.31, 0.22); g.rotation.x = -0.4; return g;
  },
  eyes_round(THREE, { facePoint }) { return glasses(THREE, facePoint, 'round'); },
  eyes_star(THREE, { facePoint }) { return glasses(THREE, facePoint, 'star'); },
  back_wings(THREE) {
    const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#bcd6ff', emissiveIntensity: 0.35, roughness: 0.7 });
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const f = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat);
        f.scale.set(0.2 - i * 0.03, 0.06, 0.035); f.position.set(s * (0.16 + i * 0.03), 0.06 - i * 0.07, 0); f.rotation.z = s * (0.5 - i * 0.25);
        w.add(f);
      }
      w.position.set(s * 0.06, 0.1, -0.28); g.add(w); wings.push([w, s]);
    }
    g.userData.update = (t, moving) => { for (const [w, s] of wings) w.rotation.y = s * (0.3 + Math.sin(t * (moving ? 10 : 3)) * 0.25); };
    return g;
  },
  back_cape(THREE) {
    const geo = new THREE.PlaneGeometry(0.44, 0.46, 10, 8);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -Math.cos(x * 5.5) * 0.15 - (0.23 - y) * 0.2); p.setX(i, x * (1 + (0.23 - y) * 0.6)); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: '#b8222e', roughness: 0.8, sheen: 1, sheenColor: new THREE.Color('#ff9a9a'), side: THREE.DoubleSide }));
    const g = new THREE.Group(); m.position.set(0, -0.17, 0.06); g.add(m);
    const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: '#f2c04a', metalness: 0.8, roughness: 0.3 }));
    clasp.position.set(0, 0.07, 0.26); g.add(clasp);
    g.position.set(0, 0.25, -0.27);
    g.userData.update = (t, moving) => { g.rotation.x = -0.12 - (moving ? 0.35 + Math.sin(t * 9) * 0.05 : Math.sin(t * 1.5) * 0.03); };
    return g;
  },
};

Object.assign(ACCESSORIES, OUTFITS);

function scarf(THREE, a, b) {
  const g = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const x = c.getContext('2d'); x.fillStyle = a; x.fillRect(0, 0, 64, 64); x.fillStyle = b; for (let i = 0; i < 4; i++) x.fillRect(0, i * 16, 64, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 1);
  const mat = new THREE.MeshPhysicalMaterial({ map: t, roughness: 1, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color('#fff') });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.065, 12, 36), mat); ring.rotation.x = Math.PI / 2 - 0.15; ring.position.y = 0.26; g.add(ring);
  const t2 = t.clone(); t2.repeat.set(1, 3); t2.needsUpdate = true;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.3, 0.04), new THREE.MeshPhysicalMaterial({ map: t2, roughness: 1, sheen: 1, sheenColor: new THREE.Color('#fff') }));
  tail.position.set(0.1, 0.1, 0.25); tail.rotation.set(-0.3, 0, 0.15); g.add(tail);
  return g;
}

function glasses(THREE, facePoint, kind) {
  const g = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: kind === 'star' ? '#ff5fa2' : '#6b4226', roughness: 0.4, metalness: 0.2 });
  const lens = new THREE.MeshStandardMaterial({ color: kind === 'star' ? '#ffd23f' : '#cfe8ff', transparent: true, opacity: kind === 'star' ? 0.75 : 0.25, roughness: 0.05 });
  const pts = [facePoint(0.34, 0.44, 0.12), facePoint(0.66, 0.44, 0.12)];
  for (const p of pts) {
    let ring, glass;
    if (kind === 'star') {
      const sh = new THREE.Shape();
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.035 : 0.075; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      glass = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }), lens);
      ring = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.004, bevelSegments: 1 }), frame);
      ring.position.z = -0.004;
    } else {
      ring = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.009, 8, 28), frame);
      glass = new THREE.Mesh(new THREE.CircleGeometry(0.056, 24), lens);
    }
    const holder = new THREE.Group(); holder.position.copy(p); holder.lookAt(p.clone().add(new THREE.Vector3(p.x * 0.5, 0, 1)));
    holder.add(glass, ring); g.add(holder);
  }
  const mid = pts[0].clone().add(pts[1]).multiplyScalar(0.5); mid.y += 0.01;
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, pts[1].x - pts[0].x - 0.12, 6), frame);
  bridge.rotation.z = Math.PI / 2; bridge.position.copy(mid); g.add(bridge);
  return g;
}

// 꾸미기 이름 (가격은 서버 avatar_shop)
export const ACC_INFO = {
  wool_pink: ['wool', '분홍 털'], wool_sky: ['wool', '하늘 털'], wool_mint: ['wool', '민트 털'], wool_lemon: ['wool', '레몬 털'],
  wool_lavender: ['wool', '보라 털'], wool_cocoa: ['wool', '코코아 털'], wool_gray: ['wool', '회색 털'],
  hat_beanie: ['hat', '털모자'], hat_santa: ['hat', '산타 모자'], hat_flower: ['hat', '꽃 화관'], hat_ribbon: ['hat', '리본'],
  hat_crown: ['hat', '왕관'], hat_halo: ['hat', '천사 링'], hat_earmuff: ['hat', '귀마개'],
  neck_scarf_red: ['neck', '빨간 목도리'], neck_scarf_green: ['neck', '초록 목도리'], neck_bowtie: ['neck', '나비넥타이'],
  eyes_round: ['eyes', '동그란 안경'], eyes_star: ['eyes', '별 안경'],
  back_wings: ['back', '천사 날개'], back_cape: ['back', '빨간 망토'],
};
Object.assign(ACC_INFO, OUTFIT_INFO, Object.fromEntries(Object.entries(PET_INFO).map(([k, n]) => [k, ['pet', n]])));
export const SLOT_NAMES = { wool: '털 색', body: '옷', hat: '모자', neck: '목', eyes: '눈', back: '등', pet: '펫' };
