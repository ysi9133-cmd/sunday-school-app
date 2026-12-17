// 무료 3D 소스 불러오기 (Tiny Treats · KayKit, 둘 다 CC0)
// await loadModels(['tt/park/tree', 'kk/couch']) → model('tt/park/tree') 는 복제본을 돌려줘요.
// ttPaint(geo, swatch) : 직접 만든 모양에 Tiny Treats 색 띠(그라데이션)를 칠해서 같은 느낌으로.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const base = new URL('../assets/', import.meta.url).href;
const loader = new GLTFLoader();
const cache = new Map();
const mats = new Map();

function prep(scene, key) {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    // 같은 팩은 같은 재질 하나로 (합쳐 그리기 좋게)
    const m = o.material, pack = key.split('/').slice(0, 2).join('/');
    const id = pack + ':' + m.name;
    if (!mats.has(id)) {
      m.roughness = 0.75; m.metalness = 0; m.userData.tt = true;
      if (m.map) m.map.anisotropy = 4;
      mats.set(id, m);
    }
    o.material = mats.get(id);
  });
  return scene;
}

export function loadModels(list) {
  return Promise.all(list.map((key) => {
    if (!cache.has(key)) cache.set(key, loader.loadAsync(base + key + '.gltf').then((g) => prep(g.scene, key)).catch((e) => { console.warn('model', key, e.message); return null; }));
    return cache.get(key);
  }));
}
export function hasModel(key) { return cache.has(key); }
// 미리 불러온 모델 복제 (없으면 빈 그룹)
const ready = new Map();
export async function preload(list) { const r = await loadModels(list); list.forEach((k, i) => r[i] && ready.set(k, r[i])); }
export function model(key, { s = 1, x = 0, y = 0, z = 0, ry = 0, fol = false } = {}) {
  const src = ready.get(key);
  const o = src ? src.clone() : new THREE.Group();
  if (fol) o.traverse((m) => { if (m.isMesh) m.material = foliageMaterial(m.material); });
  o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s);
  o.userData.model = key;
  return o;
}

// ───────── 계절에 따라 잎 색 바꾸기 (초록 부분만) ─────────
export const FOLIAGE = { value: new THREE.Vector4(1, 1, 1, 0) };
const folCache = new Map();
export function foliageMaterial(src) {
  if (folCache.has(src)) return folCache.get(src);
  const m = src.clone(); m.userData.tt = true;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFol = FOLIAGE;
    sh.fragmentShader = 'uniform vec4 uFol;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 c = diffuseColor.rgb; float g = c.g - max(c.r, c.b);
        float k = smoothstep(0.02, 0.16, g) * uFol.w;
        float l = dot(c, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(c, uFol.rgb * (0.55 + l * 1.1), k); }`);
  };
  m.customProgramCacheKey = () => 'foliage';
  folCache.set(src, m);
  return m;
}
export function setFoliageSeason(season) {
  const v = { spring: [1, 1, 1, 0], summer: [0.55, 0.9, 0.35, 0.25], autumn: [1.25, 0.62, 0.22, 0.85], winter: [1.15, 1.2, 1.25, 0.72] }[season] || [1, 1, 1, 0];
  FOLIAGE.value.set(...v);
}

// ───────── Tiny Treats 색 띠 ─────────
// 텍스처는 8칸 x 4줄, 칸마다 위가 밝고 아래가 진한 그라데이션
export const SW = {
  black: [0, 0], charcoal: [1, 0], steel: [2, 0], white: [3, 0], cream: [4, 0], peach: [5, 0], brown: [6, 0], tan: [7, 0],
  green: [0, 1], deepgreen: [1, 1], teal: [2, 1], sky: [3, 1], blue: [4, 1], cyan: [5, 1], lilac: [6, 1], grey: [7, 1],
  orange: [0, 2], yellow: [1, 2], red: [2, 2], pink: [3, 2],
  butter: [0, 3], ocean: [1, 3], aqua: [2, 3],
};
let atlasMat = null;
export function ttMaterial() {
  if (atlasMat) return atlasMat;
  const src = ready.get('tt/park/tree');
  let map = null;
  if (src) src.traverse((o) => { if (o.isMesh && o.material.map && !map) map = o.material.map; });
  atlasMat = map ? new THREE.MeshStandardMaterial({ map, roughness: 0.75 }) : new THREE.MeshStandardMaterial({ color: '#dddddd', roughness: 0.75 });
  atlasMat.name = 'tt-atlas'; atlasMat.userData.tt = true;
  return atlasMat;
}
// 모양의 높이(아래→위)에 따라 색 띠를 칠해요. lo~hi: 띠 안에서 쓸 구간(0 밝음 ~ 1 진함)
export function ttPaint(geo, sw, { lo = 0.08, hi = 0.85, axis = 'y', flip = false } = {}) {
  const [cx, cy] = SW[sw] || sw;
  geo.computeBoundingBox();
  const b = geo.boundingBox, p = geo.attributes.position, n = p.count;
  const a = axis === 'y' ? 1 : axis === 'x' ? 0 : 2;
  const mn = b.min.getComponent(a), mx = b.max.getComponent(a), span = mx - mn || 1;
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    let t = (p.array[i * 3 + a] - mn) / span; if (flip) t = 1 - t; // t: 1 = 위
    const k = lo + (1 - t) * (hi - lo);
    uv[i * 2] = (cx + 0.5) / 8;
    uv[i * 2 + 1] = (cy + 0.04 + k * 0.92) / 4;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
// 한 번에: 모양 + 색 → 메쉬
export function ttMesh(geo, sw, opts) {
  const m = new THREE.Mesh(ttPaint(geo, sw, opts), ttMaterial());
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// 마을·집에서 쓰는 모델 목록
export const VILLAGE_MODELS = [
  'tt/house/house', 'tt/house/fence_straight_long', 'tt/house/fence_post', 'tt/house/fence_straight', 'tt/house/mailbox', 'tt/house/bench_A', 'tt/house/tree', 'tt/house/tree_large',
  'tt/house/foliage_A', 'tt/house/foliage_B', 'tt/house/cobblestones', 'tt/house/doormat', 'tt/house/boots', 'tt/house/package', 'tt/house/gate_double_left', 'tt/house/gate_double_right',
  'tt/park/tree', 'tt/park/tree_large', 'tt/park/bush', 'tt/park/bush_large', 'tt/park/flower_A', 'tt/park/flower_B', 'tt/park/grass_A', 'tt/park/grass_B',
  'tt/park/fountain', 'tt/park/street_lantern', 'tt/park/bench', 'tt/park/bird', 'tt/park/hedge_straight', 'tt/park/hedge_straight_long', 'tt/park/cobble_stones', 'tt/park/cobble_stones_large', 'tt/park/trashcan',
  'tt/picnic/picnic_blanket_red', 'tt/picnic/picnic_basket_round', 'tt/picnic/apple', 'tt/picnic/teapot', 'tt/picnic/pillow_large_red', 'tt/picnic/pillow_large_blue', 'tt/picnic/pillow_large_green',
  'tt/baked/cake_birthday', 'tt/baked/cupcake', 'kk/table_small',
];
