// 계절: 봄 / 여름 / 가을 / 겨울. 마을 주인이 고르고, 놀러 온 친구에게도 같은 계절로 보여요.
export const SEASONS = [
  ['spring', '봄', '🌸'], ['summer', '여름', '☀️'], ['autumn', '가을', '🍁'], ['winter', '겨울', '❄️'],
];
export const SEASON_NAME = Object.fromEntries(SEASONS.map(([k, n]) => [k, n]));

export const PALETTE = {
  winter: { sky: '#0d1b3c', fog: [26, 75], hemi: ['#7c93d6', '#1b2440', 1.0], key: ['#a9c0ff', 1.35], exposure: 1.15, ground: '#e9f0fb', groundEm: ['#22335a', 0.3], plot: '#f7faff', mtn: '#c9d6f0', night: true, fall: 'snow' },
  spring: { sky: '#a7d8f5', fog: [40, 110], hemi: ['#ffffff', '#6a8a5a', 1.25], key: ['#fff1d6', 2.2], exposure: 1.0, ground: '#8cc767', groundEm: ['#000000', 0], plot: '#a3d47c', mtn: '#9cc58a', night: false, fall: 'petal' },
  summer: { sky: '#6ec0f2', fog: [45, 120], hemi: ['#ffffff', '#5a8a4a', 1.3], key: ['#fff8e6', 2.5], exposure: 1.0, ground: '#5fb04a', groundEm: ['#000000', 0], plot: '#7cc463', mtn: '#6fae66', night: false, fall: null },
  autumn: { sky: '#f3c99a', fog: [38, 105], hemi: ['#fff2de', '#8a6a4a', 1.15], key: ['#ffd9a3', 2.0], exposure: 1.0, ground: '#c9a45a', groundEm: ['#000000', 0], plot: '#d6b36c', mtn: '#c08a5a', night: false, fall: 'leaf' },
};

// 계절에 맞게 보이고 숨기기: userData.seasons = ['spring', ...] / 눈 재질(material.userData.snow)은 겨울에만
export function applySeasonVisibility(root, season) {
  root.traverse((o) => {
    if (o.userData && o.userData.seasons) o.visible = o.userData.seasons.includes(season);
    else if (o.isMesh && o.material && o.material.userData && o.material.userData.snow) o.visible = season === 'winter';
  });
}

// 내리는 것: 눈 / 꽃잎 / 낙엽 (플레이어 주변)
function shapeTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d');
  if (kind === 'snow') {
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, '#fff'); g.addColorStop(0.5, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  } else if (kind === 'petal') {
    x.fillStyle = '#ffd1e0'; x.beginPath(); x.ellipse(16, 16, 12, 7, 0.6, 0, 7); x.fill();
    x.fillStyle = '#ffb3cb'; x.beginPath(); x.ellipse(18, 15, 6, 3, 0.6, 0, 7); x.fill();
  } else {
    x.fillStyle = '#e8742a'; x.beginPath(); x.moveTo(16, 2); x.quadraticCurveTo(30, 14, 16, 30); x.quadraticCurveTo(2, 14, 16, 2); x.fill();
    x.strokeStyle = '#a8461a'; x.lineWidth = 2; x.beginPath(); x.moveTo(16, 4); x.lineTo(16, 28); x.stroke();
  }
  return c;
}
export function createFall(THREE, count) {
  const tex = {};
  for (const k of ['snow', 'petal', 'leaf']) { tex[k] = new THREE.CanvasTexture(shapeTex(k)); tex[k].colorSpace = THREE.SRGBColorSpace; }
  const p = new Float32Array(count * 3), v = new Float32Array(count);
  const S = 36, H = 16;
  for (let i = 0; i < count; i++) { p.set([(Math.random() - 0.5) * S, Math.random() * H, (Math.random() - 0.5) * S], i * 3); v[i] = 0.6 + Math.random() * 0.8; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const mat = new THREE.PointsMaterial({ map: tex.snow, size: 0.16, transparent: true, depthWrite: false, opacity: 0.9, alphaTest: 0.05 });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  let kind = 'snow', speed = 1, sway = 0.004, shown = count;
  return {
    points: pts,
    set(k) {
      kind = k; pts.visible = !!k;
      if (!k) return;
      mat.map = tex[k]; mat.needsUpdate = true;
      mat.size = k === 'snow' ? 0.16 : k === 'petal' ? 0.22 : 0.28;
      speed = k === 'snow' ? 1 : k === 'petal' ? 0.55 : 0.7;
      sway = k === 'snow' ? 0.004 : 0.018;
      shown = k === 'snow' ? count : Math.round(count * 0.18);
      geo.setDrawRange(0, shown);
    },
    update(dt, t, cx, cz) {
      if (!pts.visible) return;
      pts.position.set(cx, 0, cz);
      for (let i = 0; i < shown; i++) {
        let y = p[i * 3 + 1] - v[i] * dt * speed;
        if (y < 0) y += H;
        p[i * 3 + 1] = y;
        p[i * 3] += Math.sin(t * 0.8 + i) * sway;
        p[i * 3 + 2] += Math.cos(t * 0.6 + i * 1.3) * sway * 0.6;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
