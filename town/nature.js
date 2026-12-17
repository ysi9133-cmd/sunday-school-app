// 포근한 자연: 동글 나무, 과일나무, 뾰족 나무, 덤불, 튤립, 데이지, 통나무 울타리, 돌, 구름, 물, 폭포
// 모두 코드로 만든 오리지널 모델이에요.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let M = null;
function rand(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
export function tex(THREE, w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
// 잔디: 밝은 초록 바탕에 작은 세모 무늬
export function grassTexture(THREE, base = '#86c95a', spot = '#a3d977', rep = 40) {
  const r = rand(17);
  return tex(THREE, 256, 256, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const cx = r() * w, cy = r() * h, s = 5 + r() * 7, a = r() * 6.28;
      x.fillStyle = spot; x.globalAlpha = 0.45 + r() * 0.35;
      x.beginPath(); for (let k = 0; k < 3; k++) { const b = a + k * 2.094; x.lineTo(cx + Math.cos(b) * s, cy + Math.sin(b) * s); } x.closePath(); x.fill();
    }
    x.globalAlpha = 0.08; for (let i = 0; i < 300; i++) { x.fillStyle = r() < 0.5 ? '#ffffff' : '#2f6b2a'; x.fillRect(r() * w, r() * h, 2, 2); }
    x.globalAlpha = 1;
  }, [rep, rep]);
}
function leafTexture(THREE) {
  const r = rand(5);
  return tex(THREE, 128, 128, (x, w, h) => {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      const cx = r() * w, cy = r() * h, a = r() * 6.28;
      x.save(); x.translate(cx, cy); x.rotate(a);
      x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.9)' : 'rgba(150,170,140,.35)';
      x.beginPath(); x.ellipse(0, 0, 9, 5, 0, 0, 7); x.fill(); x.restore();
    }
  }, [2, 2]);
}
function barkTexture(THREE) {
  const r = rand(9);
  return tex(THREE, 64, 128, (x, w, h) => {
    x.fillStyle = '#9a6a42'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { x.fillStyle = r() < 0.5 ? 'rgba(80,50,28,.35)' : 'rgba(190,140,95,.35)'; x.fillRect(r() * w, 0, 2 + r() * 4, h); }
  }, [1, 1]);
}
function ringTexture(THREE) {
  return tex(THREE, 128, 128, (x, w, h) => {
    x.fillStyle = '#e8c08a'; x.fillRect(0, 0, w, h);
    for (let i = 9; i > 0; i--) { x.strokeStyle = i % 2 ? '#c9935f' : '#dcae74'; x.lineWidth = 4; x.beginPath(); x.arc(64, 64, i * 7, 0, 7); x.stroke(); }
    x.strokeStyle = '#8a5a32'; x.lineWidth = 8; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.stroke();
  });
}
export function mats(THREE) {
  if (M) return M;
  const leaf = leafTexture(THREE);
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
  M = {
    leafA: std({ color: '#5fb246', map: leaf }), leafB: std({ color: '#73c255', map: leaf }), leafC: std({ color: '#4c9b3f', map: leaf }),
    leafAut: std({ color: '#e8913a', map: leaf }), leafAut2: std({ color: '#d4602e', map: leaf }), leafAut3: std({ color: '#f0c24b', map: leaf }),
    cedar: std({ color: '#3f8a55', map: leaf }), cedar2: std({ color: '#4f9c62', map: leaf }),
    bark: std({ map: barkTexture(THREE) }), ring: std({ map: ringTexture(THREE) }),
    log: std({ color: '#c08550', map: barkTexture(THREE) }),
    snow: Object.assign(std({ color: '#ffffff', roughness: 0.9 }), { userData: { snow: true } }),
    orange: std({ color: '#ff9a2e', roughness: 0.5 }), apple: std({ color: '#e8403c', roughness: 0.45 }), peach: std({ color: '#ffb0a0', roughness: 0.5 }),
    stem: std({ color: '#4f9a45' }), rock: std({ color: '#b9b4ab', roughness: 0.95, flatShading: false }),
    sand: std({ color: '#ead6a6', roughness: 1 }), dirt: std({ color: '#d9b98a', roughness: 1 }),
    cliff: std({ color: '#c9915e', roughness: 0.95 }), cliff2: std({ color: '#b37b4d', roughness: 0.95 }),
  };
  return M;
}

// 몽글몽글 잎 덩어리 (구 여러 개를 하나로)
function blobCanopy(THREE, r, n, seed, squash = 0.85) {
  const rr = rand(seed), geos = [];
  const base = new THREE.IcosahedronGeometry(1, 3);
  for (let i = 0; i < n; i++) {
    const a = rr() * 6.28, e = (rr() - 0.3) * 1.2, d = i === 0 ? 0 : r * (0.45 + rr() * 0.25);
    const s = r * (i === 0 ? 0.78 : 0.42 + rr() * 0.2);
    const g = base.clone(); g.scale(s, s * squash, s);
    g.translate(Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d * 0.7, Math.sin(a) * Math.cos(e) * d);
    geos.push(g);
  }
  const m = mergeGeometries(geos); m.computeVertexNormals();
  // 위는 밝게, 아래는 조금 어둡게 (부드러운 그늘)
  const pos = m.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const k = 0.72 + 0.28 * Math.min(1, Math.max(0, (pos.getY(i) / r + 0.6) / 1.4)); col.set([k, k, k], i * 3); }
  m.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return m;
}
const canopyCache = new Map();
function canopy(THREE, r, n, seed) { const k = r + ':' + n + ':' + seed; if (!canopyCache.has(k)) canopyCache.set(k, blobCanopy(THREE, r, n, seed)); return canopyCache.get(k); }
function vc(m) { if (!m.vertexColors) { m.vertexColors = true; m.needsUpdate = true; } return m; }

// 동글 나무 (fruit: 'orange' | 'apple' | 'peach' | null)
export function roundTree(THREE, { h = 3.6, seed = 1, fruit = null } = {}) {
  const m = mats(THREE), g = new THREE.Group(), r = rand(seed);
  const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, h * 0.5, 10), m.bark); tk.position.y = h * 0.25; tk.castShadow = true; g.add(tk);
  for (const sx of [-1, 1]) { const rt = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), m.bark); rt.scale.set(1.4, 0.5, 0.8); rt.position.set(sx * 0.22, 0.04, 0.05); rt.rotation.y = sx; g.add(rt); }
  const cr = h * 0.36;
  const leafs = [vc(m.leafA), vc(m.leafB), vc(m.leafC)];
  const c = new THREE.Mesh(canopy(THREE, cr, 7, (seed % 5) + 1), leafs[seed % 3]); c.position.y = h * 0.5 + cr * 0.7; c.castShadow = true; c.receiveShadow = true;
  c.userData.leaf = true; g.add(c);
  // 겨울 눈 모자
  const sn = new THREE.Mesh(new THREE.SphereGeometry(cr * 0.82, 20, 12, 0, 6.29, 0, 1.0), m.snow); sn.position.y = c.position.y + cr * 0.28; sn.scale.y = 0.75; g.add(sn);
  if (fruit) {
    const fm = m[fruit];
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + r(), e = 0.1 + r() * 0.5;
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), fm);
      f.position.set(Math.cos(a) * cr * 0.92, c.position.y + Math.sin(e) * cr * 0.4 - 0.1, Math.sin(a) * cr * 0.92);
      f.castShadow = true; f.userData.seasons = ['spring', 'summer', 'autumn']; g.add(f);
    }
  }
  g.userData.radius = 0.35;
  return g;
}
// 뾰족 나무 (둥근 층층 원뿔)
export function cedarTree(THREE, { h = 4.2, seed = 1 } = {}) {
  const m = mats(THREE), g = new THREE.Group();
  const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, h * 0.35, 10), m.bark); tk.position.y = h * 0.17; tk.castShadow = true; g.add(tk);
  for (let i = 0; i < 4; i++) {
    const rr = (1.25 - i * 0.24) * h / 4.2, hh = h * 0.32;
    const pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(new THREE.Vector2(Math.max(0.001, rr * (1 - t) * (1 + 0.15 * Math.sin(t * 3.14))), t * hh)); }
    const cone = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), i % 2 ? m.cedar2 : m.cedar);
    cone.position.y = h * 0.25 + i * h * 0.17; cone.castShadow = true; cone.receiveShadow = true; cone.userData.leaf = true; g.add(cone);
    const sn = new THREE.Mesh(new THREE.ConeGeometry(rr * 0.55, hh * 0.45, 16), m.snow); sn.position.y = cone.position.y + hh * 0.72; g.add(sn);
  }
  g.userData.radius = 0.35;
  return g;
}
export function bush(THREE, { s = 1, seed = 2, flowers = true } = {}) {
  const m = mats(THREE), g = new THREE.Group();
  const b = new THREE.Mesh(canopy(THREE, 0.6 * s, 5, seed), vc(m.leafB)); b.position.y = 0.38 * s; b.castShadow = true; b.userData.leaf = true; g.add(b);
  if (flowers) {
    const r = rand(seed + 7), cols = ['#ffffff', '#ffd1e0', '#fff27a'];
    const fl = new THREE.Group(); fl.userData.seasons = ['spring', 'summer']; g.add(fl);
    for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.07 * s, 8, 6), new THREE.MeshStandardMaterial({ color: cols[seed % 3], roughness: 0.6 })); const a = r() * 6.28; f.position.set(Math.cos(a) * 0.5 * s, 0.4 * s + r() * 0.35 * s, Math.sin(a) * 0.5 * s); fl.add(f); }
  }
  const sn = new THREE.Mesh(new THREE.SphereGeometry(0.5 * s, 14, 8, 0, 6.29, 0, 1.1), m.snow); sn.position.y = 0.55 * s; sn.scale.y = 0.6; g.add(sn);
  return g;
}
// 튤립 (꽃잎 세 장)
const petalGeo = (() => { let g = null; return (THREE) => { if (g) return g; const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(0.11 * Math.sin(t * Math.PI * 0.95) + 0.01, t * 0.24)); } g = new THREE.LatheGeometry(pts, 14); return g; }; })();
export function tulip(THREE, color = '#ff6b6b') {
  const m = mats(THREE), g = new THREE.Group();
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.5, 6), m.stem); st.position.y = 0.25; g.add(st);
  for (const sx of [-1, 1]) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), m.stem); lf.scale.set(0.35, 1.3, 0.12); lf.position.set(sx * 0.07, 0.17, 0); lf.rotation.z = -sx * 0.4; g.add(lf); }
  const hd = new THREE.Mesh(petalGeo(THREE), new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide })); hd.position.y = 0.48; hd.castShadow = true; g.add(hd);
  return g;
}
export function daisy(THREE, color = '#ffffff') {
  const g = new THREE.Group(), m = mats(THREE);
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.28, 5), m.stem); st.position.y = 0.14; g.add(st);
  const pm = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), pm); p.scale.set(1, 0.3, 0.55); const a = i * 1.047; p.position.set(Math.cos(a) * 0.055, 0.29, Math.sin(a) * 0.055); p.rotation.y = -a; g.add(p); }
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshStandardMaterial({ color: '#ffc928' })); c.position.y = 0.3; g.add(c);
  return g;
}
// 통나무 울타리 한 칸 (기둥 + 가로대), 길이 len
export function logFenceSegment(THREE, len) {
  const m = mats(THREE), g = new THREE.Group();
  const post = (x) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.9, 14), [m.log, m.ring, m.ring]);
    p.position.set(x, 0.45, 0); p.castShadow = true; g.add(p);
    const sn = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 6, 0, 6.29, 0, 1.2), m.snow); sn.position.set(x, 0.9, 0); sn.scale.y = 0.5; g.add(sn);
  };
  post(-len / 2); post(len / 2);
  for (const y of [0.32, 0.62]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, len, 10), m.log); r.rotation.z = Math.PI / 2; r.position.y = y; r.castShadow = true; g.add(r); }
  return g;
}
export function rock(THREE, s = 1, seed = 3) {
  const g = new THREE.IcosahedronGeometry(0.5 * s, 2), p = g.attributes.position, r = rand(seed);
  for (let i = 0; i < p.count; i++) { const k = 0.85 + r() * 0.2; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mats(THREE).rock); m.position.y = 0.15 * s; m.castShadow = true; m.receiveShadow = true;
  return m;
}
// 구름 (몽실몽실 납작한 흰 덩어리)
export function cloud(THREE, s = 1, seed = 4) {
  const geo = blobCanopy(THREE, 3 * s, 6, seed, 0.55);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, fog: false, transparent: true, opacity: 0.95 }));
  return m;
}
// 하늘: 위는 파랗고 아래는 밝게
export function skyDome(THREE) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#4fa8ee') }, bottom: { value: new THREE.Color('#dff1ff') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.6 + 0.08, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.8)), 1.0); }',
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(140, 32, 16), mat);
  m.renderOrder = -10;
  return m;
}
// 물 (흐르는 무늬)
export function waterMaterial(THREE) {
  const t = tex(THREE, 256, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5cc6f0'); g.addColorStop(1, '#46b2e6');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const r = rand(21);
    for (let i = 0; i < 26; i++) { x.strokeStyle = 'rgba(255,255,255,' + (0.25 + r() * 0.35) + ')'; x.lineWidth = 2 + r() * 2; const y = r() * h, x0 = r() * w; x.beginPath(); x.moveTo(x0, y); x.quadraticCurveTo(x0 + 20, y - 4, x0 + 40 + r() * 30, y); x.stroke(); }
  }, [4, 4]);
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.15, metalness: 0.05, transparent: true, opacity: 0.92, emissive: '#1d6f9c', emissiveIntensity: 0.15 });
  m.userData.keepEmissive = true;
  return m;
}
export function waterfallMaterial(THREE) {
  const t = tex(THREE, 128, 256, (x, w, h) => {
    x.fillStyle = '#7fd3f5'; x.fillRect(0, 0, w, h);
    const r = rand(31);
    for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(255,255,255,' + (0.35 + r() * 0.5) + ')'; x.fillRect(r() * w, r() * h, 2 + r() * 5, 20 + r() * 60); }
  }, [2, 1]);
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.2, transparent: true, opacity: 0.93, emissive: '#5ab8e0', emissiveIntensity: 0.25, side: THREE.DoubleSide });
  m.userData.keepEmissive = true;
  return m;
}
