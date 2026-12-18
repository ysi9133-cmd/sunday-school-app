import * as THREE from 'three';
// 내 집 안: KayKit 가구(무료) + 직접 고르는 색·무늬(이불·러그·벽지) + 벽에 거는 낙서 그림판 6개
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, makeRoomShell, glowAt } from './church.js';
import { model as kkModel, ttMesh } from './assets.js';
import { makeProp } from './props.js';
// 'prop:키' 는 마을 테마 물건을 작게 줄여 장난감처럼 놓아요
export function model(key, o = {}) {
  if (!key.startsWith('prop:')) return kkModel(key, o);
  const g = new THREE.Group(), p = makeProp(THREE, key.slice(5)); p.scale.setScalar(o.s || 0.5); g.add(p);
  g.position.set(o.x || 0, o.y || 0, o.z || 0); g.rotation.y = o.ry || 0; g.userData.update = p.userData.update;
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
import { textCanvas, canvasTexture } from './signs.js';

export const COLORS = [
  ['빨강', '#e5484d'], ['주황', '#f5923e'], ['노랑', '#f7c948'], ['연두', '#8bc34a'], ['민트', '#4fc1a6'],
  ['하늘', '#5bb8f0'], ['파랑', '#3f6fd8'], ['보라', '#9b6ad6'], ['분홍', '#f48fb1'],
];
export const PATTERNS = ['민무늬', '줄무늬', '체크', '물방울', '별', '하트', '꽃'];
export const FURNITURE = [['bed', '이불'], ['rug', '러그'], ['wall', '벽지']];
export const DEFAULT_HOUSE = { bed: { c: 5, p: 4 }, rug: { c: 8, p: 3 }, wall: { c: 2, p: 1 } };

// 집 안에 놓는 가구 (모두 무료). [key, 이름, 모델, 크기, 부딪힘 반지름]
export const HOUSE_ITEMS = [
  ['couch', '소파', 'kk/couch_pillows', 0.75, 0.9], ['armchair', '푹신 의자', 'kk/armchair_pillows', 0.75, 0.6], ['armchair_blue', '파란 의자', 'kk/armchair', 0.75, 0.6],
  ['chair', '나무 의자', 'kk/chair_A', 0.85, 0.35], ['chair_c', '편한 의자', 'kk/chair_C', 0.85, 0.35], ['stool', '동그란 의자', 'kk/chair_stool', 0.8, 0.3],
  ['table_low', '낮은 탁자', 'kk/table_low', 0.7, 0.8], ['table', '식탁', 'kk/table_medium', 0.75, 0.75], ['table_small', '작은 탁자', 'kk/table_small', 0.8, 0.4],
  ['cabinet', '서랍장', 'kk/cabinet_medium_decorated', 0.8, 0.75], ['nightstand', '협탁', 'kk/cabinet_small_decorated', 0.8, 0.4], ['shelf', '책 선반', 'kk/shelf_B_large_decorated', 0.85, 0.7],
  ['books', '책 꾸러미', 'kk/book_set', 0.9, 0.3], ['lamp', '스탠드', 'kk/lamp_standing', 0.8, 0.3], ['cactus', '선인장', 'kk/cactus_medium_A', 0.8, 0.35],
  ['cactus_small', '작은 선인장', 'kk/cactus_small_B', 0.9, 0.25], ['frame', '사진 액자', 'kk/pictureframe_standing_A', 0.9, 0.2], ['pillow_a', '노란 방석', 'kk/pillow_A', 0.9, 0],
  ['pillow_b', '파란 방석', 'kk/pillow_B', 0.9, 0], ['rug_oval', '동그란 깔개', 'kk/rug_oval_A', 0.7, 0], ['rug_stripe', '줄무늬 깔개', 'kk/rug_rectangle_stripes_B', 0.7, 0],
  ['bed_big', '큰 침대', 'kk/bed_double_B', 0.75, 1.0], ['plant', '화분', 'tt/bath/plant', 1.0, 0.3], ['ducky', '고무 오리', 'tt/bath/ducky', 1.4, 0],
  ['rug_big_oval', '큰 동그란 러그', 'kk/rug_oval_B', 1.35, 0], ['rug_big_rect', '큰 네모 러그', 'kk/rug_rectangle_A', 1.35, 0], ['rug_big_stripe', '큰 줄무늬 러그', 'kk/rug_rectangle_stripes_A', 1.35, 0],
  ['bookcase_big', '큰 책장', 'kk/shelf_A_big', 0.85, 0.7], ['table_long', '긴 식탁', 'kk/table_medium_long', 0.75, 0.9], ['bed_single', '작은 침대', 'kk/bed_single_B', 0.75, 0.8], ['couch_plain', '긴 소파', 'kk/couch', 0.8, 0.9],
  ['toy_tent', '방 안 텐트', 'prop:army_tent', 0.6, 0.55], ['toy_tank', '장난감 탱크', 'prop:toy_tank', 0.42, 0.35], ['toy_jeep', '지프 장난감', 'prop:jeep', 0.4, 0.3],
  ['toy_rocket', '장난감 로켓', 'prop:rocket', 0.45, 0.3], ['toy_ufo', '비행접시 모형', 'prop:ufo', 0.4, 0], ['toy_planet', '행성 등', 'prop:planet_lamp', 0.6, 0.25],
  ['toy_trex', '티라노 인형', 'prop:trex', 0.4, 0.35], ['toy_longneck', '목 긴 공룡 인형', 'prop:longneck', 0.38, 0.35], ['toy_nest', '공룡 알', 'prop:dino_nest', 0.5, 0],
  ['toy_goal', '작은 축구 골대', 'prop:soccer_goal', 0.5, 0], ['toy_trophy', '트로피', 'prop:trophy', 0.5, 0.25], ['toy_balls', '공 바구니', 'prop:balls', 0.6, 0.25],
  ['toy_treasure', '보물 상자', 'prop:treasure', 0.6, 0.3], ['toy_sub', '잠수함 모형', 'prop:submarine', 0.45, 0.3], ['toy_lighthouse', '등대 모형', 'prop:lighthouse', 0.35, 0.3],
  ['radio', '라디오', 'tt/picnic/radio', 0.7, 0.3], ['cushion_red', '빨간 쿠션', 'tt/picnic/pillow_large_red', 0.6, 0], ['cushion_green', '초록 쿠션', 'tt/picnic/pillow_large_green', 0.6, 0],
  ['basket', '바구니', 'tt/picnic/picnic_basket_round', 0.7, 0.3], ['cake', '케이크', 'tt/baked/cake_birthday', 1.0, 0.3], ['fridge', '냉장고', 'tt/kitchen/fridge', 0.65, 0.5],
  ['stove', '오븐', 'tt/kitchen/stove', 0.65, 0.5], ['boots', '장화', 'tt/house/boots', 0.6, 0], ['package', '선물 상자', 'tt/house/package', 0.6, 0.3],
];
// 점프해서 올라설 수 있는 가구의 윗면 높이
const TOPS = { couch_plain: 0.45, bed_single: 0.5, table_long: 0.75, couch: 0.45, armchair: 0.45, armchair_blue: 0.45, chair: 0.48, chair_c: 0.48, stool: 0.4, table_low: 0.35, table: 0.75, table_small: 0.8, bed_big: 0.55, package: 0.3 };
export const HITEM = Object.fromEntries(HOUSE_ITEMS.map(([k, n, m, s, r]) => [k, { name: n, model: m, s, r, top: TOPS[k] }]));
export const HOUSE_MODELS = [...new Set(HOUSE_ITEMS.map((i) => i[2]).filter((k) => !k.startsWith('prop:')).concat(['kk/bed_single_A', 'kk/cabinet_small_decorated', 'kk/shelf_B_large_decorated', 'kk/table_medium', 'kk/chair_A', 'kk/lamp_standing', 'kk/cactus_small_A', 'kk/pictureframe_large_B', 'kk/book_set']))];

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function star(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); x.fill(); }
function heart(x, cx, cy, r) { x.beginPath(); x.moveTo(cx, cy + r * 0.8); x.bezierCurveTo(cx - r * 1.4, cy - r * 0.2, cx - r * 0.6, cy - r * 1.2, cx, cy - r * 0.4); x.bezierCurveTo(cx + r * 0.6, cy - r * 1.2, cx + r * 1.4, cy - r * 0.2, cx, cy + r * 0.8); x.fill(); }
function flower(x, cx, cy, r, center) { for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; x.beginPath(); x.arc(cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6, r * 0.45, 0, 7); x.fill(); } const f = x.fillStyle; x.fillStyle = center; x.beginPath(); x.arc(cx, cy, r * 0.35, 0, 7); x.fill(); x.fillStyle = f; }

const cache = new Map();
export function patternTex(THREE, ci, pi, rep = [2, 2], soft = false) {
  const key = ci + ':' + pi + ':' + rep.join(',') + soft;
  if (cache.has(key)) return cache.get(key);
  const base = soft ? shade(COLORS[ci][1], 0.62) : COLORS[ci][1];
  const t = canvasTex(THREE, 256, 256, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    const light = soft ? shade(COLORS[ci][1], 0.3) : ci === 2 ? shade(base, -0.25) : 'rgba(255,255,255,.75)';
    x.fillStyle = light; x.strokeStyle = light;
    switch (pi) {
      case 1: for (let i = 0; i < 8; i++) x.fillRect(0, i * 32, w, 12); break;
      case 2: x.globalAlpha = 0.5; for (let i = 0; i < 4; i++) { x.fillRect(i * 64, 0, 28, h); x.fillRect(0, i * 64, w, 28); } x.globalAlpha = 1; break;
      case 3: for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(32 + i * 64 + (j % 2) * 32, 32 + j * 64, 11, 0, 7); x.fill(); } break;
      case 4: for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) star(x, 32 + i * 64 + (j % 2) * 32, 32 + j * 64, 17); break;
      case 5: for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) heart(x, 32 + i * 64 + (j % 2) * 32, 34 + j * 64, 14); break;
      case 6: for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) flower(x, 32 + i * 64 + (j % 2) * 32, 32 + j * 64, 20, '#ffd54f'); break;
    }
  }, rep);
  cache.set(key, t);
  return t;
}
export function patternCss(ci, pi) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), base = COLORS[ci][1];
  x.fillStyle = base; x.fillRect(0, 0, 64, 64);
  x.fillStyle = ci === 2 ? shade(base, -0.25) : 'rgba(255,255,255,.8)';
  if (pi === 1) for (let i = 0; i < 4; i++) x.fillRect(0, i * 16, 64, 6);
  if (pi === 2) { x.globalAlpha = 0.5; for (let i = 0; i < 2; i++) { x.fillRect(i * 32, 0, 14, 64); x.fillRect(0, i * 32, 64, 14); } x.globalAlpha = 1; }
  if (pi === 3) for (const [a, b] of [[16, 16], [48, 16], [32, 40], [16, 60], [48, 60]]) { x.beginPath(); x.arc(a, b, 5, 0, 7); x.fill(); }
  if (pi === 4) { star(x, 20, 20, 10); star(x, 44, 44, 10); }
  if (pi === 5) { heart(x, 20, 22, 9); heart(x, 44, 46, 9); }
  if (pi === 6) { flower(x, 20, 20, 12, '#ffd54f'); flower(x, 44, 44, 12, '#ffd54f'); }
  return c.toDataURL();
}

export const ROOM = { minX: -6.5, maxX: 6.5, minZ: -5, maxZ: 5 };
// 가구 놓는 칸: x -6..5, z -4..4 (한 칸 1)
export const HGRID = { x0: -6, x1: 5, z0: -4, z1: 4 };
export const DOODLE_SLOTS = 6;

export function buildHouse(THREE) {
  const g = new THREE.Group();
  const colliders = { circles: [], boxes: [] };
  const floorTex = canvasTex(THREE, 256, 256, (x, w, h) => {
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#e7c497' : '#ddb788'; x.fillRect(i * 32, 0, 32, h); x.fillStyle = 'rgba(120,75,35,.22)'; x.fillRect(i * 32, 0, 2, h); x.fillRect(i * 32, (i * 97) % h, 32, 2); }
  }, [4, 3]);
  const H = 4.2;
  const wallMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  const shell = makeRoomShell(THREE, {
    ...ROOM, height: H, wallMat,
    floorMat: new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 }),
    trimMat: new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.85 }),
    doorZ: 0, doorW: 1.6, doorH: 2.6,
  });
  g.add(shell.group);
  const { back, left, right, front } = shell.walls;
  // 문: 문틀 + 닫힌 문 + 둥근 손잡이 (앞 벽, 방 안쪽에서 보이게)
  {
    const fr = ttMesh(new RoundedBoxGeometry(2.0, 2.85, 0.16, 2, 0.06), 'sky'); fr.position.set(0, 1.42, 0.02); front.add(fr);
    const leaf = ttMesh(new RoundedBoxGeometry(1.55, 2.55, 0.12, 2, 0.05), 'teal', { lo: 0.05, hi: 0.6 }); leaf.position.set(0, 1.3, 0.1); front.add(leaf);
    for (const y of [0.7, 1.75]) { const p = ttMesh(new RoundedBoxGeometry(1.1, 0.7, 0.05, 1, 0.03), 'teal', { lo: 0.4, hi: 0.8 }); p.position.set(0, y, 0.17); front.add(p); }
    const knob = ttMesh(new THREE.SphereGeometry(0.08, 12, 10), 'yellow'); knob.position.set(0.55, 1.2, 0.2); front.add(knob);
    const mat = model('tt/house/doormat', { s: 1.1, x: 0, z: ROOM.maxZ - 0.6 }); g.add(mat);
  }
  // 창문 (뒤 벽 가운데) + 커튼
  const win = new THREE.Group(); win.position.set(0, 2.3, 0.03); back.add(win);
  {
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.3), new THREE.MeshStandardMaterial({ color: '#cfeaff', emissive: '#a8d8ff', emissiveIntensity: 0.55 })); glass.position.z = 0.02; win.add(glass);
    const fr = (w, h, x, y) => { const m = ttMesh(new RoundedBoxGeometry(w, h, 0.12, 1, 0.04), 'white'); m.position.set(x, y, 0.06); win.add(m); };
    for (const [w, h, x, y] of [[2.1, 0.16, 0, 0.72], [2.1, 0.16, 0, -0.72], [0.16, 1.6, -0.98, 0], [0.16, 1.6, 0.98, 0], [0.08, 1.3, 0, 0], [1.8, 0.08, 0, 0]]) fr(w, h, x, y);
    const sill = ttMesh(new RoundedBoxGeometry(2.4, 0.12, 0.34, 2, 0.05), 'sky'); sill.position.set(0, -0.8, 0.15); win.add(sill);
    const cur = new THREE.MeshStandardMaterial({ color: '#fff4e0', roughness: 1 });
    for (const sx of [-1, 1]) { const c = new THREE.Mesh(new RoundedBoxGeometry(0.5, 1.7, 0.08, 2, 0.04), cur); c.position.set(sx * 1.3, 0.05, 0.15); c.castShadow = true; win.add(c); }
    const pot = model('tt/bath/plant', { s: 0.7, x: 0.6, y: -0.74, z: 0.18 }); win.add(pot);
  }
  // 천장 등
  { const l = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshStandardMaterial({ color: '#fff4d0', emissive: '#ffd27a', emissiveIntensity: 1.2 })); l.position.set(0, H - 0.4, 0); g.add(l); }

  // ── 기본 가구 (KayKit) ──
  const quilt = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  const pillowMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  {
    const bed = model('kk/bed_single_A', { s: 0.95, x: -4.9, z: -3.0 }); g.add(bed);
    // 이불(무늬) + 베개
    const q = new THREE.Mesh(new RoundedBoxGeometry(1.62, 0.16, 1.9, 2, 0.07), quilt); q.position.set(-4.9, 0.86, -2.35); q.castShadow = true; q.receiveShadow = true; g.add(q);
    for (const sx of [-1, 1]) { const side = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.45, 1.9, 1, 0.03), quilt); side.position.set(-4.9 + sx * 0.8, 0.68, -2.35); g.add(side); }
    const pil = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.2, 0.5, 3, 0.09), pillowMat); pil.position.set(-4.9, 0.98, -3.9); pil.castShadow = true; g.add(pil);
    const teddy = new THREE.Group(); teddy.position.set(-4.45, 1.02, -3.7); g.add(teddy);
    const tm = new THREE.MeshStandardMaterial({ color: '#c99566', roughness: 0.95 });
    for (const [r, y] of [[0.19, 0.1], [0.14, 0.36]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), tm); s.position.y = y; s.castShadow = true; teddy.add(s); }
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), tm); e.position.set(sx * 0.1, 0.48, 0); teddy.add(e); }
    colliders.boxes.push({ minX: -5.75, maxX: -4.05, minZ: -4.5, maxZ: -1.5, top: 0.94 });
    g.add(model('kk/cabinet_small_decorated', { s: 0.75, x: -3.55, z: -4.45 }));
    colliders.circles.push({ x: -3.55, z: -4.45, r: 0.45 });
    // 책상 + 의자 + 책 선반 (오른쪽 뒤)
    g.add(model('kk/table_medium', { s: 0.7, x: 4.3, z: -4.0 }));
    g.add(model('kk/book_set', { s: 0.7, x: 4.8, y: 0.72, z: -4.25 }));
    g.add(model('kk/chair_A', { s: 0.85, x: 4.3, z: -2.9, ry: Math.PI }));
    const sh = model('kk/shelf_B_large_decorated', { s: 0.9, x: 4.3, y: 2.0, z: -4.75 }); g.add(sh);
    colliders.boxes.push({ minX: 3.5, maxX: 5.1, minZ: -5, maxZ: -3.3 });
    colliders.circles.push({ x: 4.3, z: -2.9, r: 0.35, top: 0.48 });
    g.add(model('kk/lamp_standing', { s: 0.8, x: 5.9, z: -4.3 }));
    colliders.circles.push({ x: 5.9, z: -4.3, r: 0.3 });
    g.add(model('kk/cactus_small_A', { s: 0.8, x: 2.9, z: -4.5 }));
  }
  // 러그 (가운데, 무늬)
  const rugMat = new THREE.MeshStandardMaterial({ roughness: 1 });
  {
    const rug = new THREE.Mesh(new THREE.CircleGeometry(2.3, 48), rugMat); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.015, 0.5); rug.scale.y = 0.75; rug.receiveShadow = true; g.add(rug);
    const rim = new THREE.Mesh(new THREE.RingGeometry(2.25, 2.42, 48), new THREE.MeshStandardMaterial({ color: '#fff8ea', roughness: 1 })); rim.rotation.x = -Math.PI / 2; rim.position.set(0, 0.016, 0.5); rim.scale.y = 0.75; g.add(rim);
  }

  const FRAME_IN = [0.93, 0.9, 0.9];
  // ── 낙서 그림판 6개 (왼쪽 벽 3, 오른쪽 벽 3) ──
  const frames = [];
  const emptyTex = canvasTexture(textCanvas('+ 그림 그리기', { w: 512, h: 300, bg: '#ffffff', fg: '#b9a58a', border: '', radius: 1, size: 54 }));
  const slotPos = [[left, -2.6], [left, 0.2], [left, 3.0], [right, 2.6], [right, -0.2], [right, -3.0]];
  slotPos.forEach(([wall, lx], i) => {
    const f = new THREE.Group(); f.position.set(lx, 2.35, 0.06); wall.add(f);
    // 액자 크기를 재서 그림판이 액자 안쪽에 딱 맞게
    const fr = model('kk/pictureframe_large_B', { s: 0.85 }); fr.rotation.x = 0; fr.position.set(0, 0, 0);
    const bb = new THREE.Box3().setFromObject(fr), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
    fr.position.set(-c.x, -c.y, -bb.min.z); f.add(fr);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(sz.x * FRAME_IN[0], sz.y * FRAME_IN[1]), new THREE.MeshStandardMaterial({ map: emptyTex, roughness: 0.9 }));
    pic.position.set(0, 0, sz.z * FRAME_IN[2]); f.add(pic);
    f.userData.slot = i; pic.userData.slot = i;
    frames.push({ group: f, pic, wall });
  });
  function setDoodles(list) {
    frames.forEach((fr, i) => {
      const d = list[i];
      const m = fr.pic.material;
      if (m.map && m.map !== emptyTex) m.map.dispose();
      if (d && d.image) {
        const img = new Image(); img.src = d.image;
        const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; img.onload = () => { t.needsUpdate = true; };
        m.map = t;
      } else m.map = emptyTex;
      m.needsUpdate = true;
      fr.pic.userData.doodle = d || null;
    });
  }
  // 그림판 위치 (방 좌표) — 가까이 가면 버튼
  const frameSpots = slotPos.map(([wall, lx]) => wall === left ? [ROOM.minX + 0.9, -lx] : [ROOM.maxX - 0.9, lx]);

  // ── 내가 놓은 가구 ──
  const itemLayer = new THREE.Group(); g.add(itemLayer);
  let itemCol = [];
  function setItems(items) {
    while (itemLayer.children.length) itemLayer.remove(itemLayer.children[0]);
    itemCol = [];
    for (const it of items || []) {
      const info = HITEM[it.k]; if (!info) continue;
      const o = model(info.model, { s: info.s, x: it.x + 0.5, z: it.z + 0.5, ry: (it.r || 0) * Math.PI / 2 });
      o.userData.item = it; itemLayer.add(o);
      if (info.r > 0) itemCol.push({ x: it.x + 0.5, z: it.z + 0.5, r: info.r, top: info.top });
    }
  }
  const baseCol = { circles: colliders.circles.slice(), boxes: colliders.boxes };
  const col = { get circles() { return baseCol.circles.concat(itemCol); }, boxes: baseCol.boxes };

  function setDeco(deco) {
    const d = { ...DEFAULT_HOUSE, ...(deco || {}) };
    const b = d.bed || DEFAULT_HOUSE.bed, r = d.rug || DEFAULT_HOUSE.rug, w = d.wall || DEFAULT_HOUSE.wall;
    quilt.map = patternTex(THREE, b.c, b.p, [1.2, 1.2]); quilt.needsUpdate = true;
    pillowMat.color.set(COLORS[b.c][1]).lerp(new THREE.Color('#ffffff'), 0.75);
    rugMat.map = patternTex(THREE, r.c, r.p, [3, 3]); rugMat.needsUpdate = true;
    const wt = patternTex(THREE, w.c, w.p, [1, 1], true).clone(); wt.needsUpdate = true; wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(1, 1);
    wallMat.map = wt; wallMat.needsUpdate = true;
    setItems(d.items);
  }
  setDeco(DEFAULT_HOUSE);
  return {
    group: g, updateWalls: shell.updateWalls, colliders: col, setDeco, setItems, setDoodles, frames, frameSpots, itemLayer,
    bounds: { minX: ROOM.minX + 0.45, maxX: ROOM.maxX - 0.45, minZ: ROOM.minZ + 0.45, maxZ: ROOM.maxZ - 0.5 },
    spots: { spawn: [0, ROOM.maxZ - 1.3], exit: [0, ROOM.maxZ - 0.7] },
    update: () => {},
  };
}
