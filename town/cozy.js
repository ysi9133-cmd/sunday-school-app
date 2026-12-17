// 포근한 장난감 같은 그림체로 바꿔 주는 도우미 (오리지널)
// 1) 각진 상자 → 모서리가 둥근 상자  2) 재질: 부드럽고 보송한 느낌 + 가장자리 은은한 빛(림 라이트)
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const geoCache = new Map();
export function softenGeometry(THREE, root) {
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.geometry.type !== 'BoxGeometry' || o.userData.sharp) return;
    const p = o.geometry.parameters;
    const m = Math.min(p.width, p.height, p.depth);
    if (m < 0.03) return;
    const r = Math.min(m * 0.22, 0.14);
    const key = [p.width, p.height, p.depth, r].map((v) => v.toFixed(3)).join(',');
    let g = geoCache.get(key);
    if (!g) { g = new RoundedBoxGeometry(p.width, p.height, p.depth, 2, r); geoCache.set(key, g); }
    o.geometry = g;
  });
}

const done = new WeakSet();
const hsl = { h: 0, s: 0, l: 0 };
export function cozyMaterial(THREE, m) {
  if (!m || done.has(m) || (m.userData && m.userData.tt) || !(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) return m;
  done.add(m);
  const glowing = m.emissiveIntensity > 0.5 && m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.3;
  if (!glowing) {
    m.roughness = Math.max(m.roughness ?? 1, 0.72);
    m.metalness = Math.min(m.metalness ?? 0, m.metalness > 0.5 ? 0.35 : 0.05);
    if (m.color) { m.color.getHSL(hsl); m.color.setHSL(hsl.h, Math.min(1, hsl.s * 1.12 + 0.02), Math.min(0.92, hsl.l * 1.04 + 0.015)); }
    // 밤 장면용으로 넣었던 푸른 자체발광은 낮에는 빼요
    if (m.emissive && m.emissiveIntensity <= 0.45 && m.userData.keepEmissive !== true) m.emissiveIntensity *= 0.25;
  }
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float cozyRim = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
      outgoingLight += vec3(1.0, 0.96, 0.88) * pow(cozyRim, 3.0) * 0.22;
      outgoingLight = mix(outgoingLight, outgoingLight * vec3(1.03, 1.0, 0.95), 0.5);
      #include <opaque_fragment>`);
  };
  const key = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
  m.customProgramCacheKey = () => key() + '|cozy';
  m.needsUpdate = true;
  return m;
}
export function cozify(THREE, root, { soften = true } = {}) {
  if (soften) softenGeometry(THREE, root);
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (Array.isArray(o.material)) o.material.forEach((mm) => cozyMaterial(THREE, mm));
    else cozyMaterial(THREE, o.material);
  });
  return root;
}
