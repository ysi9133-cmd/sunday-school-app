// 테마 마을 물건 5가지 (밀리터리·우주·공룡·스포츠·바다 탐험). 오리지널 디자인, 장난감처럼 둥글둥글하게.
// 한 칸 = 2 x 2 (가운데 0,0 / 바닥 y=0). 각 함수는 (THREE, h) 로 g 에 모양을 붙여요.
// h = { g, m(geo, mat, x, y, z), mat(color, opts), glow(color, size, op), anim[] }

export const THEMES = [['all', '전체'], ['basic', '기본'], ['army', '밀리터리'], ['space', '우주'], ['dino', '공룡'], ['sports', '스포츠'], ['ocean', '바다 탐험']];

// [key, 이름, 가격(표시용), 부딪힘 반지름, 테마]
export const THEME_ITEMS = [
  ['army_tent', '군용 텐트', 5, 0.9, 'army'], ['sandbags', '모래주머니', 2, 0.7, 'army'], ['toy_tank', '장난감 탱크', 7, 0.9, 'army'],
  ['army_flag', '깃발대', 3, 0.25, 'army'], ['watchtower', '전망대', 8, 0.9, 'army'], ['jeep', '지프차', 6, 0.9, 'army'],
  ['rocket', '로켓', 8, 0.7, 'space'], ['ufo', '비행접시', 7, 0.9, 'space'], ['planet_lamp', '행성 등', 4, 0.4, 'space'],
  ['sat_dish', '안테나 접시', 4, 0.6, 'space'], ['moon_rocks', '달 돌멩이', 2, 0.5, 'space'], ['astro_flag', '우주 깃발', 3, 0.25, 'space'],
  ['trex', '티라노 조각', 9, 0.9, 'dino'], ['longneck', '목 긴 공룡', 9, 0.9, 'dino'], ['dino_nest', '공룡 알 둥지', 3, 0.6, 'dino'],
  ['volcano', '작은 화산', 6, 0.9, 'dino'], ['fossil', '공룡 화석', 4, 0, 'dino'], ['fern', '고사리 숲', 2, 0, 'dino'],
  ['soccer_goal', '축구 골대', 5, -1, 'sports'], ['hoop', '농구 골대', 5, 0.4, 'sports'], ['trophy', '우승 트로피', 6, 0.5, 'sports'],
  ['balls', '공 바구니', 2, 0.4, 'sports'], ['podium', '시상대', 4, 0.9, 'sports'], ['skate_ramp', '스케이트 언덕', 5, 0.9, 'sports'],
  ['lighthouse', '등대', 9, 0.8, 'ocean'], ['boat', '작은 배', 6, 0.9, 'ocean'], ['treasure', '보물 상자', 5, 0.5, 'ocean'],
  ['anchor', '닻', 3, 0.4, 'ocean'], ['submarine', '잠수함', 8, 0.9, 'ocean'], ['beach_set', '파라솔', 4, 0.3, 'ocean'],
];

const camoTexCache = new Map();
function camo(THREE, base = '#7d8b52', cols = ['#55633a', '#a39a6a', '#3f4a2c']) {
  const key = base + cols.join();
  if (camoTexCache.has(key)) return camoTexCache.get(key);
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 256, 128);
  let s = 11; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 40; i++) { x.fillStyle = cols[i % cols.length]; x.beginPath(); x.ellipse(r() * 256, r() * 128, 10 + r() * 18, 6 + r() * 10, r() * 3, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  camoTexCache.set(key, t); return t;
}
const cyl = (THREE, rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const sph = (THREE, r, a = 18, b = 12) => new THREE.SphereGeometry(r, a, b);
const box = (THREE, w, h, d) => new THREE.BoxGeometry(w, h, d);

function eyesOn(THREE, h, x, y, z, gap, r = 0.06, ry = 0) {
  const k = h.mat('#1d1d26', { roughness: 0.3 }), w = h.mat('#ffffff');
  for (const s of [-1, 1]) {
    const px = x + Math.cos(ry) * s * gap, pz = z - Math.sin(ry) * s * gap;
    h.m(sph(THREE, r), k, px, y, pz); h.m(sph(THREE, r * 0.35), w, px + 0.02, y + r * 0.4, pz + r * 0.8);
  }
}

export const THEME_PROPS = {
  // ── 밀리터리 ──
  army_tent(THREE, h) {
    const sh = new THREE.Shape(); sh.moveTo(-0.85, 0); sh.lineTo(0, 1.15); sh.lineTo(0.85, 0); sh.closePath();
    const tent = h.m(new THREE.ExtrudeGeometry(sh, { depth: 1.5, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ map: camo(THREE), roughness: 0.95 }), 0, 0, -0.75);
    const door = new THREE.Shape(); door.moveTo(-0.35, 0); door.lineTo(0, 0.7); door.lineTo(0.35, 0); door.closePath();
    h.m(new THREE.ShapeGeometry(door), h.mat('#2f3620'), 0, 0.02, 0.81);
    for (const x of [-0.95, 0.95]) h.m(cyl(THREE, 0.03, 0.03, 0.3, 6), h.mat('#6b4a2a'), x, 0.15, 0.85);
  },
  sandbags(THREE, h) {
    const bag = h.mat('#c9b07a');
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
      const b = h.m(new THREE.CapsuleGeometry(0.16, 0.26, 6, 12), bag, (i - (3 - row) / 2) * 0.42, 0.16 + row * 0.27, 0);
      b.rotation.z = Math.PI / 2; b.scale.set(1, 1, 0.75);
    }
  },
  toy_tank(THREE, h) {
    const c = new THREE.MeshStandardMaterial({ map: camo(THREE, '#7f9150'), roughness: 0.85 }), dark = h.mat('#3e4230');
    for (const x of [-0.55, 0.55]) { h.m(new THREE.CapsuleGeometry(0.2, 0.9, 6, 12), dark, x, 0.22, 0).rotation.x = Math.PI / 2; for (let k = -2; k <= 2; k++) h.m(cyl(THREE, 0.12, 0.12, 0.42, 14), h.mat('#8c8f80'), x, 0.22, k * 0.28).rotation.z = Math.PI / 2; }
    h.m(box(THREE, 0.95, 0.35, 1.3), c, 0, 0.5, 0);
    const tur = h.m(sph(THREE, 0.36, 20, 14), c, 0, 0.75, -0.05); tur.scale.y = 0.65;
    const gun = h.m(cyl(THREE, 0.06, 0.07, 0.85, 12), c, 0, 0.82, 0.45); gun.rotation.x = Math.PI / 2;
    h.m(sph(THREE, 0.06), h.mat('#e8384f'), 0, 0.82, 0.88);
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.05 : 0.11; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    for (const s of [-1, 1]) { const st = h.m(new THREE.ShapeGeometry(star), h.mat('#fff4c4'), s * 0.476, 0.5, 0); st.rotation.y = s * Math.PI / 2; }
  },
  army_flag(THREE, h) {
    h.m(cyl(THREE, 0.04, 0.05, 2.4, 10), h.mat('#e0e0e0', { metalness: 0.5 }), 0, 1.2, 0);
    h.m(sph(THREE, 0.07), h.mat('#f2c04a', { metalness: 0.7 }), 0, 2.42, 0);
    const geo = new THREE.PlaneGeometry(0.9, 0.55, 10, 4);
    const f = h.m(geo, new THREE.MeshStandardMaterial({ map: camo(THREE, '#5b7a3a', ['#3e5a28', '#8aa35a']), side: THREE.DoubleSide }), 0.47, 2.05, 0);
    const base = geo.attributes.position.array.slice();
    h.anim.push((t) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = base[i * 3] + 0.45; p.setZ(i, Math.sin(t * 4 + x * 5) * 0.06 * x); } p.needsUpdate = true; });
    h.m(cyl(THREE, 0.25, 0.3, 0.15, 16), h.mat('#8a8f99'), 0, 0.07, 0);
  },
  watchtower(THREE, h) {
    const w = h.mat('#9a6232'), dw = h.mat('#6e4222');
    for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) h.m(cyl(THREE, 0.06, 0.08, 1.8, 8), dw, x, 0.9, z);
    h.m(box(THREE, 1.5, 0.12, 1.5), w, 0, 1.8, 0);
    for (const [x, z, ry] of [[0, 0.72, 0], [0, -0.72, 0], [0.72, 0, Math.PI / 2], [-0.72, 0, Math.PI / 2]]) h.m(box(THREE, 1.5, 0.45, 0.06), w, x, 2.1, z).rotation.y = ry;
    const roof = h.m(new THREE.ConeGeometry(1.15, 0.6, 4), new THREE.MeshStandardMaterial({ map: camo(THREE), roughness: 0.9 }), 0, 2.85, 0); roof.rotation.y = Math.PI / 4;
    for (let i = 0; i < 6; i++) h.m(box(THREE, 0.5, 0.05, 0.08), dw, 0, 0.25 + i * 0.27, 0.68);
  },
  jeep(THREE, h) {
    const body = h.mat('#6f8a45'), dark = h.mat('#2a2a2a');
    h.m(box(THREE, 0.95, 0.4, 1.5), body, 0, 0.5, 0);
    h.m(box(THREE, 0.9, 0.3, 0.55), body, 0, 0.82, -0.3);
    h.m(box(THREE, 0.85, 0.32, 0.04), h.mat('#cfe8ff', { roughness: 0.1 }), 0, 0.9, 0.2).rotation.x = -0.3;
    for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) { const t = h.m(cyl(THREE, 0.22, 0.22, 0.2, 16), dark, x, 0.24, z); t.rotation.z = Math.PI / 2; h.m(cyl(THREE, 0.1, 0.1, 0.21, 12), h.mat('#c9c9c9'), x, 0.24, z).rotation.z = Math.PI / 2; }
    for (const x of [-0.3, 0.3]) h.m(sph(THREE, 0.08), h.mat('#fff2b0', { emissive: '#ffdd77', emissiveIntensity: 0.6 }), x, 0.55, 0.76);
    const sp = h.m(cyl(THREE, 0.2, 0.2, 0.15, 16), dark, 0, 0.55, -0.82); sp.rotation.x = Math.PI / 2;
  },
  // ── 우주 ──
  rocket(THREE, h) {
    const w = h.mat('#f4f6fb'), red = h.mat('#e8384f');
    h.m(cyl(THREE, 0.38, 0.42, 1.6, 28), w, 0, 1.1, 0);
    h.m(new THREE.ConeGeometry(0.38, 0.7, 28), red, 0, 2.25, 0);
    const win = h.m(cyl(THREE, 0.16, 0.16, 0.08, 20), h.mat('#7fc8ff', { emissive: '#3a8fd6', emissiveIntensity: 0.4, roughness: 0.1 }), 0, 1.45, 0.38); win.rotation.x = Math.PI / 2;
    h.m(new THREE.TorusGeometry(0.17, 0.03, 8, 24), h.mat('#c9cdd8', { metalness: 0.6 }), 0, 1.45, 0.41);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const f = h.m(box(THREE, 0.08, 0.6, 0.45), red, Math.sin(a) * 0.45, 0.45, Math.cos(a) * 0.45); f.rotation.y = a; }
    h.m(cyl(THREE, 0.28, 0.2, 0.2, 20), h.mat('#8a8f99'), 0, 0.2, 0);
    const fl = h.glow('#ffb347', 1.1, 0.6); fl.position.set(0, 0.1, 0); h.g.add(fl);
    h.anim.push((t) => { fl.scale.setScalar(0.9 + Math.sin(t * 20) * 0.15); });
  },
  ufo(THREE, h) {
    const g = new THREE.Group(); h.g.add(g);
    const disk = new THREE.Mesh(sph(THREE, 0.85, 32, 16), h.mat('#b9c3d6', { metalness: 0.6, roughness: 0.3 })); disk.scale.y = 0.28; g.add(disk);
    const dome = new THREE.Mesh(sph(THREE, 0.4, 24, 14), new THREE.MeshPhysicalMaterial({ color: '#9fe3ff', transparent: true, opacity: 0.55, roughness: 0.05 })); dome.position.y = 0.2; g.add(dome);
    const alien = new THREE.Mesh(sph(THREE, 0.16), h.mat('#7cdc6a')); alien.position.y = 0.22; g.add(alien);
    const lights = [];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const l = new THREE.Mesh(sph(THREE, 0.06), h.mat(['#ff5a5a', '#ffd23f', '#5aff8a', '#5ac8ff'][i % 4], { emissive: ['#ff5a5a', '#ffd23f', '#5aff8a', '#5ac8ff'][i % 4], emissiveIntensity: 1 })); l.position.set(Math.cos(a) * 0.75, -0.02, Math.sin(a) * 0.75); g.add(l); lights.push(l); }
    g.position.y = 1.1; g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const beam = h.m(new THREE.ConeGeometry(0.6, 1, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#c8ffb8', transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }), 0, 0.5, 0); beam.castShadow = false;
    h.anim.push((t) => { g.position.y = 1.1 + Math.sin(t * 1.6) * 0.12; g.rotation.y = t * 0.6; lights.forEach((l, i) => (l.material.emissiveIntensity = (Math.sin(t * 6 + i) > 0 ? 1.4 : 0.3))); });
  },
  planet_lamp(THREE, h) {
    h.m(cyl(THREE, 0.04, 0.05, 1.4, 8), h.mat('#4a4f5c'), 0, 0.7, 0);
    h.m(cyl(THREE, 0.25, 0.3, 0.1, 16), h.mat('#4a4f5c'), 0, 0.05, 0);
    const p = h.m(sph(THREE, 0.32, 24, 16), h.mat('#ffb36b', { emissive: '#ff9a3d', emissiveIntensity: 0.6 }), 0, 1.6, 0);
    const ring = h.m(new THREE.TorusGeometry(0.5, 0.04, 8, 40), h.mat('#f6e1a8', { emissive: '#d9b864', emissiveIntensity: 0.4 }), 0, 1.6, 0); ring.rotation.x = 1.2;
    const gl = h.glow('#ffc070', 1.8, 0.5); gl.position.y = 1.6; h.g.add(gl);
    h.anim.push((t) => { ring.rotation.z = t * 0.5; p.rotation.y = t * 0.3; });
  },
  sat_dish(THREE, h) {
    h.m(cyl(THREE, 0.08, 0.12, 0.9, 10), h.mat('#9aa1ad'), 0, 0.45, 0);
    const d = new THREE.Group(); d.position.y = 1.0; h.g.add(d);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.6, 28, 10, 0, Math.PI * 2, 0, 0.9), new THREE.MeshStandardMaterial({ color: '#eef1f6', side: THREE.DoubleSide, roughness: 0.4 })); dish.rotation.x = Math.PI; dish.castShadow = true; d.add(dish);
    const arm = new THREE.Mesh(cyl(THREE, 0.02, 0.02, 0.5, 6), h.mat('#9aa1ad')); arm.position.y = 0.0; arm.rotation.x = 0; d.add(arm);
    const tip = new THREE.Mesh(sph(THREE, 0.05), h.mat('#ff5a5a', { emissive: '#ff3030', emissiveIntensity: 1 })); tip.position.y = 0.25; d.add(tip);
    d.rotation.x = -0.8;
    h.anim.push((t) => { d.rotation.y = Math.sin(t * 0.4) * 0.8; });
  },
  moon_rocks(THREE, h) {
    const gr = h.mat('#c9c6d6');
    for (const [x, z, r] of [[-0.3, -0.2, 0.35], [0.35, 0.1, 0.28], [0, 0.45, 0.2], [0.4, -0.45, 0.16]]) { const rk = h.m(new THREE.DodecahedronGeometry(r, 1), gr, x, r * 0.6, z); rk.scale.y = 0.7; }
    for (const [x, z] of [[-0.55, 0.4], [0.1, -0.55]]) { const c = h.m(new THREE.TorusGeometry(0.15, 0.04, 6, 18), h.mat('#b5b2c4'), x, 0.02, z); c.rotation.x = Math.PI / 2; }
  },
  astro_flag(THREE, h) {
    h.m(cyl(THREE, 0.035, 0.04, 1.9, 8), h.mat('#e6e8ef', { metalness: 0.5 }), 0, 0.95, 0);
    const c = document.createElement('canvas'); c.width = 128; c.height = 80; const x = c.getContext('2d');
    x.fillStyle = '#2b3f8f'; x.fillRect(0, 0, 128, 80); x.fillStyle = '#ffd23f'; for (let i = 0; i < 12; i++) { x.beginPath(); x.arc((i * 37) % 128, (i * 23) % 80, 3, 0, 7); x.fill(); }
    x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 40, 18, 0, 7); x.fill(); x.fillStyle = '#2b3f8f'; x.beginPath(); x.arc(72, 36, 16, 0, 7); x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    h.m(new THREE.PlaneGeometry(0.75, 0.47), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide }), 0.39, 1.65, 0);
    h.m(new THREE.DodecahedronGeometry(0.22, 1), h.mat('#c9c6d6'), 0, 0.1, 0).scale.y = 0.6;
  },
  // ── 공룡 ──
  trex(THREE, h) {
    const g = h.mat('#6cc24a'), b = h.mat('#f6e7a8'), o = h.mat('#f28c38');
    for (const x of [-0.28, 0.28]) { h.m(new THREE.CapsuleGeometry(0.17, 0.35, 6, 12), g, x, 0.35, -0.05); h.m(sph(THREE, 0.18), g, x, 0.1, 0.08).scale.set(1, 0.5, 1.3); }
    const body = h.m(sph(THREE, 0.55, 24, 18), g, 0, 0.95, -0.1); body.scale.set(0.9, 1.1, 1.0); body.rotation.x = 0.35;
    h.m(sph(THREE, 0.38, 20, 14), b, 0, 0.9, 0.22).scale.set(0.9, 1.15, 0.5);
    const tail = h.m(new THREE.ConeGeometry(0.33, 1.2, 16), g, 0, 0.55, -0.85); tail.rotation.x = -1.9;
    const head = new THREE.Group(); head.position.set(0, 1.75, 0.2); h.g.add(head);
    const hm = new THREE.Mesh(sph(THREE, 0.38, 22, 16), g); hm.scale.set(0.95, 0.85, 1.15); hm.castShadow = true; head.add(hm);
    const jaw = new THREE.Mesh(sph(THREE, 0.3, 18, 12), b); jaw.scale.set(0.85, 0.4, 1.05); jaw.position.set(0, -0.2, 0.12); head.add(jaw);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(sph(THREE, 0.07), h.mat('#1d1d26')); e.position.set(s * 0.2, 0.12, 0.27); head.add(e); const hl = new THREE.Mesh(sph(THREE, 0.025), h.mat('#fff')); hl.position.set(s * 0.2 + 0.02, 0.15, 0.33); head.add(hl); const ck = new THREE.Mesh(sph(THREE, 0.06), h.mat('#ff9fb0')); ck.scale.set(1, 0.6, 0.3); ck.position.set(s * 0.27, -0.02, 0.28); head.add(ck); }
    for (const s of [-1, 1]) { const a = h.m(new THREE.CapsuleGeometry(0.05, 0.16, 4, 8), g, s * 0.32, 1.2, 0.25); a.rotation.x = -1; }
    for (let i = 0; i < 6; i++) { const sp = h.m(new THREE.ConeGeometry(0.08, 0.16, 5), o, 0, 1.95 - i * 0.22, -0.1 - i * 0.18); sp.rotation.x = -0.5 - i * 0.15; sp.scale.z = 0.5; }
    h.anim.push((t) => { head.rotation.z = Math.sin(t * 1.3) * 0.08; head.rotation.x = Math.sin(t * 0.9) * 0.05; });
  },
  longneck(THREE, h) {
    const g = h.mat('#6fb6d9'), b = h.mat('#d9f0fa');
    const body = h.m(sph(THREE, 0.6, 24, 16), g, 0, 0.75, -0.2); body.scale.set(0.85, 0.75, 1.15);
    for (const x of [-0.3, 0.3]) for (const z of [-0.5, 0.15]) h.m(cyl(THREE, 0.13, 0.14, 0.5, 12), g, x, 0.25, z);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.95, 0.3), new THREE.Vector3(0, 1.6, 0.55), new THREE.Vector3(0, 2.25, 0.5)]);
    h.m(new THREE.TubeGeometry(curve, 16, 0.15, 12), g);
    const head = h.m(sph(THREE, 0.22, 18, 12), g, 0, 2.35, 0.6); head.scale.set(0.9, 0.8, 1.25);
    eyesOn(THREE, h, 0, 2.42, 0.78, 0.11, 0.04);
    const tail = h.m(new THREE.ConeGeometry(0.22, 1.0, 14), g, 0, 0.6, -1.05); tail.rotation.x = -1.95;
    for (let i = 0; i < 5; i++) h.m(sph(THREE, 0.09), b, (i % 2 ? 0.2 : -0.15), 1.05 - (i % 3) * 0.1, -0.5 + i * 0.15).scale.set(1, 0.4, 1);
  },
  dino_nest(THREE, h) {
    const n = h.m(new THREE.TorusGeometry(0.5, 0.2, 10, 24), h.mat('#b98b50'), 0, 0.12, 0); n.rotation.x = Math.PI / 2; n.scale.z = 0.7;
    for (const [x, z, c] of [[-0.15, -0.1, '#f6f0d9'], [0.18, 0.05, '#cfe8c2'], [0, 0.22, '#f6d9e2']]) {
      const e = h.m(sph(THREE, 0.2, 18, 14), h.mat(c), x, 0.24, z); e.scale.set(0.85, 1.15, 0.85);
      for (let k = 0; k < 4; k++) h.m(sph(THREE, 0.035, 8, 6), h.mat('#8fb56a'), x + Math.cos(k * 1.7) * 0.15, 0.24 + Math.sin(k * 2.1) * 0.15, z + Math.sin(k * 1.7) * 0.15).scale.z = 0.3;
    }
  },
  volcano(THREE, h) {
    h.m(new THREE.CylinderGeometry(0.35, 0.95, 1.2, 24, 3), h.mat('#7a5a48'), 0, 0.6, 0);
    const lava = h.m(cyl(THREE, 0.32, 0.32, 0.06, 20), h.mat('#ff6a2a', { emissive: '#ff4a10', emissiveIntensity: 1.2 }), 0, 1.2, 0);
    for (let i = 0; i < 4; i++) { const a = i * 1.6; const d = h.m(new THREE.CapsuleGeometry(0.07, 0.4 + i * 0.1, 4, 8), h.mat('#ff7a33', { emissive: '#ff5a10', emissiveIntensity: 1 }), Math.cos(a) * 0.45, 0.95 - i * 0.05, Math.sin(a) * 0.45); d.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
    const gl = h.glow('#ff8a40', 1.6, 0.55); gl.position.y = 1.35; h.g.add(gl);
    const puffs = [];
    for (let i = 0; i < 3; i++) { const p = h.m(sph(THREE, 0.18), new THREE.MeshStandardMaterial({ color: '#d8d8d8', transparent: true, opacity: 0.7 }), 0, 1.5, 0); p.castShadow = false; puffs.push(p); }
    h.anim.push((t) => { lava.material.emissiveIntensity = 1 + Math.sin(t * 3) * 0.3; puffs.forEach((p, i) => { const k = (t * 0.4 + i / 3) % 1; p.position.set(Math.sin(i * 2) * 0.1, 1.35 + k * 1.3, 0); p.scale.setScalar(0.6 + k * 1.4); p.material.opacity = 0.7 * (1 - k); }); });
  },
  fossil(THREE, h) {
    const sand = h.m(cyl(THREE, 0.9, 0.95, 0.06, 28), h.mat('#e6d3a3'), 0, 0.03, 0); sand.scale.z = 0.8;
    const bone = h.mat('#fbf5e6');
    h.m(new THREE.CapsuleGeometry(0.05, 1.0, 4, 8), bone, 0, 0.09, 0).rotation.z = Math.PI / 2;
    for (let i = 0; i < 5; i++) { const r = h.m(new THREE.TorusGeometry(0.18 - i * 0.02, 0.025, 6, 16, Math.PI), bone, -0.3 + i * 0.15, 0.08, 0); r.rotation.set(Math.PI / 2, 0, Math.PI / 2); }
    const skull = h.m(sph(THREE, 0.17), bone, 0.62, 0.1, 0); skull.scale.set(1.3, 0.5, 0.9);
    h.m(sph(THREE, 0.035), h.mat('#5a4a3a'), 0.66, 0.16, 0.08);
  },
  fern(THREE, h) {
    const lf = h.mat('#3f9a4a'), lf2 = h.mat('#58b55c');
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2, x = Math.cos(a) * 0.15, z = Math.sin(a) * 0.15;
      const f = h.m(new THREE.ConeGeometry(0.14, 1.1, 4), k % 2 ? lf : lf2, x + Math.cos(a) * 0.35, 0.45, z + Math.sin(a) * 0.35);
      f.scale.z = 0.2; f.rotation.set(Math.sin(a) * 0.7, -a, -Math.cos(a) * 0.7);
    }
  },
  // ── 스포츠 ──
  soccer_goal(THREE, h) {
    const w = h.mat('#ffffff');
    for (const x of [-0.9, 0.9]) h.m(cyl(THREE, 0.05, 0.05, 1.1, 8), w, x, 0.55, 0.3);
    h.m(cyl(THREE, 0.05, 0.05, 1.85, 8), w, 0, 1.1, 0.3).rotation.z = Math.PI / 2;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = '#ffffff'; x.lineWidth = 3; for (let i = 0; i <= 64; i += 12) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 64); x.moveTo(0, i); x.lineTo(64, i); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 3);
    const net = new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const back = h.m(new THREE.PlaneGeometry(1.8, 1.1), net, 0, 0.55, -0.35); back.rotation.x = 0.35; back.castShadow = false;
    for (const s of [-1, 1]) { const sd = h.m(new THREE.PlaneGeometry(0.7, 1.1), net, s * 0.9, 0.55, -0.02); sd.rotation.y = Math.PI / 2; sd.castShadow = false; }
    ball(THREE, h, 0.4, 0.15, 0.75, 0.15);
  },
  hoop(THREE, h) {
    h.m(cyl(THREE, 0.06, 0.07, 2.2, 10), h.mat('#3d6fd8'), 0, 1.1, -0.4);
    h.m(box(THREE, 0.9, 0.6, 0.05), h.mat('#ffffff'), 0, 2.2, -0.3);
    h.m(box(THREE, 0.35, 0.25, 0.055), h.mat('#e8384f'), 0, 2.12, -0.3).scale.set(1, 1, 1.02);
    const rim = h.m(new THREE.TorusGeometry(0.2, 0.025, 8, 24), h.mat('#ff7a2e'), 0, 1.98, -0.05); rim.rotation.x = Math.PI / 2;
    const net = h.m(new THREE.CylinderGeometry(0.2, 0.13, 0.3, 12, 2, true), new THREE.MeshStandardMaterial({ color: '#ffffff', wireframe: true }), 0, 1.83, -0.05); net.castShadow = false;
    h.m(cyl(THREE, 0.3, 0.35, 0.12, 16), h.mat('#3d4250'), 0, 0.06, -0.4);
    const b = h.m(sph(THREE, 0.18, 20, 14), h.mat('#ff8a2e'), 0.45, 0.18, 0.4);
  },
  trophy(THREE, h) {
    const gold = h.mat('#f2c04a', { metalness: 0.85, roughness: 0.25 });
    h.m(box(THREE, 0.6, 0.3, 0.6), h.mat('#5b3a22'), 0, 0.15, 0);
    h.m(cyl(THREE, 0.08, 0.15, 0.35, 16), gold, 0, 0.48, 0);
    const cup = h.m(new THREE.SphereGeometry(0.35, 24, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), gold, 0, 1.0, 0); cup.material.side = THREE.DoubleSide; cup.scale.y = 1.2;
    h.m(new THREE.TorusGeometry(0.35, 0.03, 8, 30), gold, 0, 1.0, 0).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { const hd = h.m(new THREE.TorusGeometry(0.14, 0.03, 8, 16, Math.PI), gold, s * 0.38, 0.82, 0); hd.rotation.z = -s * Math.PI / 2; }
    h.m(cyl(THREE, 0.2, 0.2, 0.05, 20), gold, 0, 0.66, 0);
    const st = h.m(new THREE.OctahedronGeometry(0.07), h.mat('#ff5a5a', { emissive: '#aa1010', emissiveIntensity: 0.6 }), 0, 0.9, 0.36);
    const gl = h.glow('#ffe080', 1.4, 0.35); gl.position.y = 1.0; h.g.add(gl);
  },
  balls(THREE, h) {
    const bk = h.m(cyl(THREE, 0.42, 0.35, 0.45, 20, 1), h.mat('#c98a4b'), 0, 0.22, 0);
    ball(THREE, h, 0.18, -0.12, 0.55, -0.05);
    h.m(sph(THREE, 0.17, 20, 14), h.mat('#ff8a2e'), 0.15, 0.58, 0.08);
    const tb = h.m(sph(THREE, 0.1, 16, 12), h.mat('#d7f04a'), 0.0, 0.66, -0.2);
    h.m(sph(THREE, 0.14, 16, 12), h.mat('#ffffff'), 0.55, 0.14, 0.3);
  },
  podium(THREE, h) {
    for (const [x, hh, c, n] of [[0, 0.75, '#f2c04a', '1'], [-0.62, 0.5, '#c9cdd8', '2'], [0.62, 0.35, '#d99560', '3']]) {
      h.m(box(THREE, 0.6, hh, 0.7), h.mat('#ffffff'), x, hh / 2, 0);
      const c2 = document.createElement('canvas'); c2.width = c2.height = 64; const x2 = c2.getContext('2d'); x2.fillStyle = c; x2.beginPath(); x2.arc(32, 32, 28, 0, 7); x2.fill(); x2.fillStyle = '#fff'; x2.font = '900 40px sans-serif'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillText(n, 32, 34);
      const t = new THREE.CanvasTexture(c2); t.colorSpace = THREE.SRGBColorSpace;
      h.m(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ map: t, transparent: true }), x, hh / 2, 0.36);
    }
  },
  skate_ramp(THREE, h) {
    const sh = new THREE.Shape(); sh.moveTo(-0.9, 0); sh.lineTo(0.9, 0); sh.lineTo(0.9, 0.8); sh.quadraticCurveTo(0.9, 0, -0.9, 0);
    const r = h.m(new THREE.ExtrudeGeometry(sh, { depth: 1.4, bevelEnabled: false }), h.mat('#4fa3e0'), 0, 0, -0.7);
    h.m(box(THREE, 0.08, 0.05, 1.4), h.mat('#e8e8e8', { metalness: 0.6 }), 0.9, 0.82, 0);
    const board = new THREE.Group(); board.position.set(-0.2, 0.1, 0.2); board.rotation.y = 0.5; h.g.add(board);
    const deck = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.45, 4, 10), h.mat('#e8384f')); deck.rotation.z = Math.PI / 2; deck.scale.y = 0.25; deck.position.y = 0.06; board.add(deck);
    for (const x of [-0.2, 0.2]) for (const z of [-0.08, 0.08]) { const w = new THREE.Mesh(cyl(THREE, 0.035, 0.035, 0.03, 10), h.mat('#ffd23f')); w.rotation.x = Math.PI / 2; w.position.set(x, 0.03, z); board.add(w); }
  },
  // ── 바다 탐험 ──
  lighthouse(THREE, h) {
    const c = document.createElement('canvas'); c.width = 8; c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#e8384f'; x.fillRect(0, i * 16, 8, 16); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    h.m(cyl(THREE, 0.7, 0.85, 0.3, 24), h.mat('#9aa1ad'), 0, 0.15, 0);
    h.m(cyl(THREE, 0.38, 0.6, 2.4, 24), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), 0, 1.5, 0);
    h.m(cyl(THREE, 0.5, 0.5, 0.08, 24), h.mat('#3a3f4c'), 0, 2.74, 0);
    const lamp = h.m(cyl(THREE, 0.3, 0.3, 0.45, 16), new THREE.MeshStandardMaterial({ color: '#fff6c2', emissive: '#ffe066', emissiveIntensity: 1.2, transparent: true, opacity: 0.9 }), 0, 3.0, 0);
    h.m(new THREE.ConeGeometry(0.42, 0.4, 16), h.mat('#e8384f'), 0, 3.42, 0);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.6, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff4b0', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
    const piv = new THREE.Group(); piv.position.y = 3.0; h.g.add(piv); beam.rotation.z = Math.PI / 2; beam.position.x = 1.3; piv.add(beam);
    const gl = h.glow('#ffe066', 1.6, 0.6); gl.position.y = 3.0; h.g.add(gl);
    h.anim.push((t) => { piv.rotation.y = t * 1.2; });
    const door = h.m(new THREE.PlaneGeometry(0.3, 0.5), h.mat('#5b3a22'), 0, 0.55, 0.58); door.rotation.x = -0.08;
  },
  boat(THREE, h) {
    const hull = h.m(new THREE.SphereGeometry(0.75, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), h.mat('#e8384f'), 0, 0.5, 0); hull.scale.set(0.65, 0.6, 1.25); hull.material.side = THREE.DoubleSide;
    h.m(cyl(THREE, 0.47, 0.47, 0.06, 24), h.mat('#c98a4b'), 0, 0.46, 0).scale.z = 1.9;
    h.m(cyl(THREE, 0.035, 0.035, 1.6, 8), h.mat('#8a5a35'), 0, 1.25, 0.05);
    const sail = new THREE.Shape(); sail.moveTo(0, 0); sail.lineTo(0, 1.2); sail.lineTo(0.65, 0.05); sail.closePath();
    const s = h.m(new THREE.ShapeGeometry(sail), new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide }), 0.03, 0.6, 0.05); s.rotation.y = -Math.PI / 2;
    h.m(new THREE.TorusGeometry(0.16, 0.05, 8, 18), h.mat('#ff7a2e'), 0.44, 0.55, 0.2).rotation.y = Math.PI / 2;
  },
  treasure(THREE, h) {
    const w = h.mat('#8a5530'), gold = h.mat('#f2c04a', { metalness: 0.8, roughness: 0.3 });
    h.m(box(THREE, 0.9, 0.45, 0.6), w, 0, 0.23, 0);
    const lid = new THREE.Group(); lid.position.set(0, 0.45, -0.3); h.g.add(lid);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 16, 1, false, 0, Math.PI), w); l.rotation.z = Math.PI / 2; l.position.z = 0.3; l.castShadow = true; lid.add(l);
    lid.rotation.x = -0.9;
    for (const x of [-0.35, 0.35]) h.m(box(THREE, 0.07, 0.47, 0.62), gold, x, 0.23, 0);
    h.m(box(THREE, 0.12, 0.14, 0.04), gold, 0, 0.36, 0.31);
    for (let i = 0; i < 9; i++) h.m(cyl(THREE, 0.06, 0.06, 0.02, 12), gold, (i % 3 - 1) * 0.2, 0.46 + Math.floor(i / 3) * 0.02, (Math.floor(i / 3) - 1) * 0.12);
    h.m(new THREE.OctahedronGeometry(0.08), h.mat('#3d8bff', { emissive: '#103080', emissiveIntensity: 0.6 }), 0.15, 0.55, 0);
    h.m(new THREE.OctahedronGeometry(0.07), h.mat('#e8384f', { emissive: '#601010', emissiveIntensity: 0.6 }), -0.18, 0.55, 0.05);
    const gl = h.glow('#ffe080', 1.2, 0.45); gl.position.y = 0.6; h.g.add(gl);
  },
  anchor(THREE, h) {
    const m = h.mat('#4a5060', { metalness: 0.6, roughness: 0.4 });
    h.m(cyl(THREE, 0.06, 0.06, 1.3, 10), m, 0, 0.85, 0);
    h.m(new THREE.TorusGeometry(0.12, 0.04, 8, 16), m, 0, 1.6, 0);
    h.m(cyl(THREE, 0.04, 0.04, 0.6, 8), m, 0, 1.3, 0).rotation.z = Math.PI / 2;
    const arc = h.m(new THREE.TorusGeometry(0.45, 0.06, 8, 24, Math.PI), m, 0, 0.6, 0); arc.rotation.z = Math.PI;
    for (const s of [-1, 1]) { const tip = h.m(new THREE.ConeGeometry(0.1, 0.2, 4), m, s * 0.45, 0.68, 0); tip.rotation.z = s * 0.4; }
    const rope = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.72, 0), new THREE.Vector3(0.3, 1.3, 0.1), new THREE.Vector3(0.2, 0.8, 0.2), new THREE.Vector3(0.5, 0.1, 0.3)]);
    h.m(new THREE.TubeGeometry(rope, 20, 0.03, 6), h.mat('#c9a46a'));
    h.m(cyl(THREE, 0.5, 0.55, 0.08, 20), h.mat('#e6d3a3'), 0, 0.04, 0);
  },
  submarine(THREE, h) {
    const y = h.mat('#ffd23f');
    const body = h.m(new THREE.CapsuleGeometry(0.42, 1.0, 8, 20), y, 0, 0.55, 0); body.rotation.x = Math.PI / 2;
    h.m(box(THREE, 0.35, 0.4, 0.5), y, 0, 1.05, -0.05);
    h.m(cyl(THREE, 0.04, 0.04, 0.4, 8), h.mat('#8a8f99'), 0.08, 1.4, 0.05);
    h.m(cyl(THREE, 0.04, 0.04, 0.15, 8), h.mat('#8a8f99'), 0.08, 1.6, 0.12).rotation.x = Math.PI / 2;
    for (const z of [-0.35, 0, 0.35]) for (const s of [-1, 1]) { const w = h.m(cyl(THREE, 0.12, 0.12, 0.04, 16), h.mat('#7fc8ff', { emissive: '#2a6fb0', emissiveIntensity: 0.4 }), s * 0.42, 0.6, z); w.rotation.z = Math.PI / 2; }
    const prop = new THREE.Group(); prop.position.set(0, 0.55, -0.95); h.g.add(prop);
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(box(THREE, 0.08, 0.35, 0.03), h.mat('#8a8f99')); b.rotation.z = (i / 3) * Math.PI * 2; b.position.y = 0; prop.add(b); }
    h.anim.push((t) => { prop.rotation.z = t * 6; });
    for (const s of [-1, 1]) h.m(box(THREE, 0.06, 0.1, 0.25), y, s * 0.18, 0.15, 0);
  },
  beach_set(THREE, h) {
    h.m(cyl(THREE, 0.03, 0.03, 1.7, 8), h.mat('#f5f5f5'), 0, 0.85, 0);
    const c = document.createElement('canvas'); c.width = 256; c.height = 16; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#3d8bff'; x.fillRect(i * 32, 0, 32, 16); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    h.m(new THREE.ConeGeometry(0.95, 0.4, 8, 1, true), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide }), 0, 1.8, 0);
    const towel = h.m(box(THREE, 0.6, 0.02, 1.2), h.mat('#ff8fb1'), 0.45, 0.01, 0.2);
    const bl = h.m(sph(THREE, 0.14, 16, 12), h.mat('#ffffff'), -0.45, 0.14, 0.4);
    const pail = h.m(cyl(THREE, 0.13, 0.1, 0.2, 14), h.mat('#ffd23f'), -0.4, 0.1, -0.4);
  },
};

function ball(THREE, h, r, x, y, z) {
  h.m(sph(THREE, r, 20, 14), h.mat('#ffffff'), x, y, z);
  for (let i = 0; i < 6; i++) { const a = i * 1.05, b = (i % 2) * 0.9 - 0.4; h.m(new THREE.CircleGeometry(r * 0.3, 5), h.mat('#222222'), x + Math.cos(a) * Math.cos(b) * r * 1.01, y + Math.sin(b) * r * 1.01, z + Math.sin(a) * Math.cos(b) * r * 1.01).lookAt(x + Math.cos(a) * Math.cos(b) * r * 3, y + Math.sin(b) * r * 3, z + Math.sin(a) * Math.cos(b) * r * 3); }
}
