// 5차 꾸미기: 옷(body)·테마 모자 (오리지널 디자인, 코드로 만든 말랑한 모양)
// 머리 자리: 머리 중심 0,0,0 / 반지름 약 0.37. 몸 자리: 몸통 중심 0,0,0 / 반지름 약 0.31 x 0.3 x 0.28
const M = (THREE, color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const cloth = (THREE, map, color = '#ffffff') => new THREE.MeshPhysicalMaterial({ map, color, roughness: 0.95, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffffff') });

function tex(THREE, draw, w = 256, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// 얼룩무늬 (밀리터리·공룡)
function blotches(THREE, base, cols, seed = 3) {
  return tex(THREE, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    let s = seed; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 46; i++) {
      x.fillStyle = cols[i % cols.length]; x.beginPath();
      const cx = r() * w, cy = r() * h, rr = 8 + r() * 16;
      for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2, q = rr * (0.6 + r() * 0.6); k ? x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.7) : x.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.7); }
      x.closePath(); x.fill();
    }
  });
}
// 몸에 입는 조끼 모양 (몸통보다 살짝 크게, 아래쪽 75%)
function vest(THREE, mat, { open = 0 } = {}) {
  const geo = new THREE.SphereGeometry(1, 36, 20, open, Math.PI * 2 - open * 2, Math.PI * 0.2, Math.PI * 0.62);
  const m = new THREE.Mesh(geo, mat); m.scale.set(0.37, 0.345, 0.34); m.rotation.y = Math.PI;
  return m;
}

export const OUTFITS = {
  // ── 옷 ──
  body_camo(THREE) {
    const g = new THREE.Group();
    g.add(vest(THREE, cloth(THREE, blotches(THREE, '#7d8b52', ['#55633a', '#a39a6a', '#3f4a2c']))));
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.03, 8, 40), M(THREE, '#4a3b26')); belt.rotation.x = Math.PI / 2; belt.position.y = -0.12; belt.scale.set(1.15, 1.1, 1); g.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.02), M(THREE, '#c9a64a', { metalness: 0.7, roughness: 0.3 })); buckle.position.set(0, -0.12, 0.35); g.add(buckle);
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.03), cloth(THREE, null, '#5c6a3c')); p.position.set(sx * 0.14, 0.02, 0.325); p.rotation.y = sx * 0.4; g.add(p); }
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.035, 5), M(THREE, '#f2c04a', { metalness: 0.6, roughness: 0.3 })); badge.position.set(-0.13, 0.1, 0.32); badge.rotation.y = -0.4; g.add(badge);
    return g;
  },
  body_space(THREE) {
    const g = new THREE.Group();
    g.add(vest(THREE, cloth(THREE, null, '#f4f6fb')));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 40), M(THREE, '#3d6fd8')); ring.rotation.x = Math.PI / 2; ring.position.y = -0.1; ring.scale.set(1.17, 1.1, 1); g.add(ring);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.03), M(THREE, '#3a4256'));
    panel.position.set(0.04, 0.02, 0.335); g.add(panel);
    for (const [c, x] of [['#ff5a5a', -0.02], ['#43d17a', 0.03], ['#ffd23f', 0.08]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), M(THREE, c, { emissive: c, emissiveIntensity: 0.8 })); b.position.set(x, 0.035, 0.353); g.add(b); }
    const patch = new THREE.Mesh(new THREE.CircleGeometry(0.04, 20), new THREE.MeshStandardMaterial({ map: tex(THREE, (x, w, h) => { x.fillStyle = '#2b3f8f'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; for (let i = 0; i < 9; i++) x.fillRect((i * 37) % w, (i * 53) % h, 6, 6); x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(w / 2, h / 2, 34, 0, 7); x.fill(); }, 128, 128) }));
    patch.position.set(-0.19, 0.08, 0.29); patch.rotation.y = -0.6; g.add(patch);
    return g;
  },
  body_soccer(THREE) {
    const g = new THREE.Group();
    const t = tex(THREE, (x, w, h) => { x.fillStyle = '#2e7de0'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffffff'; for (let i = 0; i < 8; i++) x.fillRect(i * 32, 0, 10, h); });
    g.add(vest(THREE, cloth(THREE, t)));
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.16), new THREE.MeshStandardMaterial({ transparent: true, map: tex(THREE, (x, w, h) => { x.font = '900 100px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 10; x.strokeStyle = '#1a3f80'; x.strokeText('10', w / 2, h / 2 + 6); x.fillStyle = '#ffffff'; x.fillText('10', w / 2, h / 2 + 6); }) }));
    num.position.set(0, 0, -0.345); num.rotation.y = Math.PI; g.add(num);
    return g;
  },
  body_dino(THREE) {
    const g = new THREE.Group();
    g.add(vest(THREE, cloth(THREE, blotches(THREE, '#6cc24a', ['#58a83c', '#7fd65c'], 7))));
    const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), cloth(THREE, null, '#f6e7a8'));
    belly.scale.set(0.2, 0.2, 0.06); belly.position.set(0, -0.05, 0.31); g.add(belly);
    const sp = M(THREE, '#f28c38');
    for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.05 - i * 0.004, 0.1, 6), sp); const a = 0.9 - i * 0.42; s.position.set(0, Math.cos(a) * 0.34, -Math.sin(a) * 0.34 - 0.02); s.rotation.x = -a - 0.2; s.scale.z = 0.5; g.add(s); }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 14), cloth(THREE, null, '#6cc24a')); tail.rotation.x = -1.9; tail.position.set(0, -0.15, -0.38); g.add(tail);
    return g;
  },
  body_diver(THREE) {
    const g = new THREE.Group();
    const t = tex(THREE, (x, w, h) => { x.fillStyle = '#ff7a2e'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffffff'; x.fillRect(0, h * 0.55, w, 12); });
    g.add(vest(THREE, cloth(THREE, t), { open: 0.35 }));
    for (const sx of [-1, 1]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.06), M(THREE, '#333')); s.position.set(sx * 0.07, -0.02, 0.34); g.add(s); }
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.22, 6, 14), M(THREE, '#ffd23f', { metalness: 0.4, roughness: 0.35 })); tank.position.set(0, 0.0, -0.37); g.add(tank);
    return g;
  },
  body_raincoat(THREE) {
    const g = new THREE.Group();
    g.add(vest(THREE, M(THREE, '#ffd23f', { roughness: 0.35 })));
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 12), M(THREE, '#3a72d8')); b.rotation.x = Math.PI / 2; b.position.set(0, 0.08 - i * 0.09, 0.355 - i * 0.004); g.add(b); }
    return g;
  },
  // ── 테마 모자 ──
  hat_army(THREE) {
    const g = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), cloth(THREE, blotches(THREE, '#6f7d48', ['#4f5c33', '#95905e'], 5)));
    dome.scale.set(1.02, 0.85, 1.05); dome.position.y = 0.12;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.035, 8, 36), M(THREE, '#55623a')); rim.rotation.x = Math.PI / 2; rim.position.y = 0.13;
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 6, 30, Math.PI), M(THREE, '#3d3022')); strap.rotation.set(0, Math.PI / 2, Math.PI); strap.position.y = 0.1;
    g.add(dome, rim, strap); g.rotation.x = -0.12; return g;
  },
  hat_space(THREE) {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.47, 30, 20), new THREE.MeshPhysicalMaterial({ color: '#dff1ff', transparent: true, opacity: 0.22, roughness: 0.02, metalness: 0, clearcoat: 1, depthWrite: false }));
    glass.position.y = 0.02; glass.renderOrder = 2;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.05, 10, 36), M(THREE, '#d9dee8', { metalness: 0.5, roughness: 0.3 })); collar.rotation.x = Math.PI / 2; collar.position.y = -0.36;
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6), M(THREE, '#aab')); ant.position.set(0.22, 0.47, 0);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), M(THREE, '#ff4f4f', { emissive: '#ff2f2f', emissiveIntensity: 1 })); tip.position.set(0.22, 0.56, 0);
    g.add(glass, collar, ant, tip);
    g.userData.update = (t) => { tip.material.emissiveIntensity = 0.5 + (Math.sin(t * 5) > 0 ? 1 : 0); };
    return g;
  },
  hat_cap(THREE) {
    const g = new THREE.Group(), red = M(THREE, '#e0382f');
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), red); dome.scale.y = 0.8; dome.position.y = 0.15;
    const bill = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 24, 1, false, -Math.PI / 2, Math.PI), red); bill.position.set(0, 0.17, 0.27); bill.rotation.x = 0.12;
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(THREE, '#ffffff')); btn.position.y = 0.42;
    g.add(dome, bill, btn); g.rotation.x = -0.12; return g;
  },
  hat_dino(THREE) {
    const g = new THREE.Group();
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.4, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), cloth(THREE, null, '#6cc24a'));
    hood.position.y = 0.02; hood.rotation.x = -0.35; g.add(hood);
    const sp = M(THREE, '#f28c38');
    for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.13, 6), sp); const a = -0.2 + i * 0.45; s.position.set(0, 0.02 + Math.cos(a) * 0.4, -Math.sin(a) * 0.4); s.rotation.x = -a; s.scale.z = 0.5; g.add(s); }
    for (const sx of [-1, 1]) { const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 5), M(THREE, '#ffffff')); tooth.position.set(sx * 0.12, 0.2, 0.33); tooth.rotation.x = Math.PI + 0.5; g.add(tooth); }
    return g;
  },
  hat_captain(THREE) {
    const g = new THREE.Group();
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.12, 28), M(THREE, '#1f2f5a')); band.position.y = 0.26;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.07, 28), M(THREE, '#ffffff')); top.position.y = 0.35;
    const bill = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20, 1, false, -Math.PI / 2, Math.PI), M(THREE, '#111827', { roughness: 0.3 })); bill.position.set(0, 0.21, 0.24);
    const anchor = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.01, 6, 14), M(THREE, '#f2c04a', { metalness: 0.8, roughness: 0.3 })); anchor.position.set(0, 0.27, 0.29);
    g.add(band, top, bill, anchor); g.rotation.x = -0.1; return g;
  },
};

export const OUTFIT_INFO = {
  body_camo: ['body', '얼룩무늬 조끼'], body_space: ['body', '우주복'], body_soccer: ['body', '축구 유니폼'],
  body_dino: ['body', '공룡 옷'], body_diver: ['body', '구명조끼'], body_raincoat: ['body', '노란 비옷'],
  hat_army: ['hat', '얼룩무늬 헬멧'], hat_space: ['hat', '우주 헬멧'], hat_cap: ['hat', '야구 모자'],
  hat_dino: ['hat', '공룡 모자'], hat_captain: ['hat', '선장 모자'],
};
