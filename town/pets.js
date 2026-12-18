// 따라다니는 펫 (오리지널, 말랑한 공 모양으로 만든 작은 동물)
// const pet = createPet(THREE, 'pet_puppy'); scene.add(pet.group); 매 프레임 pet.update(dt, t, ownerPos, ownerHeading)
export const PET_INFO = {
  pet_puppy: '강아지', pet_chick: '병아리', pet_kitty: '고양이', pet_bunny: '토끼', pet_dino: '아기 공룡', pet_turtle: '거북이',
};

const M = (THREE, color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });

export function createPet(THREE, key) {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const add = (geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, parent = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m; };
  const S = (r) => new THREE.SphereGeometry(r, 18, 14);
  const eyes = (y, z, gap, r = 0.03, parent = body) => { const k = M(THREE, '#222', { roughness: 0.3 }); for (const s of [-1, 1]) { add(S(r), k, s * gap, y, z, 1, 1, 1, parent); add(S(r * 0.35), M(THREE, '#fff'), s * gap + 0.01, y + 0.012, z + r * 0.8, 1, 1, 1, parent); } };
  const cheeks = (y, z, gap, parent = body) => { for (const s of [-1, 1]) add(S(0.025), M(THREE, '#ff9fb0'), s * gap, y, z, 1, 0.6, 0.4, parent); };
  const legsOf = [];
  const leg = (x, z, mat, r = 0.05, h = 0.08) => { const l = add(new THREE.CapsuleGeometry(r, h, 4, 10), mat, x, r + h / 2, z); legsOf.push(l); return l; };
  let wag = null, hopper = false, slow = false, size = 1;

  switch (key) {
    case 'pet_puppy': {
      const fur = M(THREE, '#e9c08f'), dark = M(THREE, '#8a5a35');
      add(S(0.2), fur, 0, 0.24, 0, 1, 0.85, 1.25);
      const head = new THREE.Group(); head.position.set(0, 0.42, 0.2); body.add(head);
      add(S(0.16), fur, 0, 0, 0, 1, 0.95, 0.95, head);
      add(S(0.07), M(THREE, '#fff3e0'), 0, -0.04, 0.13, 1, 0.75, 0.8, head);
      add(S(0.025), M(THREE, '#3a2a20'), 0, -0.01, 0.19, 1, 0.8, 1, head);
      for (const s of [-1, 1]) { const e = add(S(0.07), dark, s * 0.14, 0.02, -0.01, 0.5, 1.3, 0.8, head); e.rotation.z = s * 0.4; }
      eyes(0.04, 0.13, 0.06, 0.025, head); cheeks(-0.02, 0.13, 0.1, head);
      for (const [x, z] of [[-0.1, 0.12], [0.1, 0.12], [-0.1, -0.12], [0.1, -0.12]]) leg(x, z, fur, 0.045, 0.06);
      wag = add(new THREE.CapsuleGeometry(0.03, 0.12, 4, 8), dark, 0, 0.34, -0.26); wag.rotation.x = -0.7;
      break;
    }
    case 'pet_chick': {
      const y = M(THREE, '#ffd84a');
      add(S(0.17), y, 0, 0.2, 0, 1, 1, 1);
      add(S(0.13), y, 0, 0.4, 0.04);
      const beak = add(new THREE.ConeGeometry(0.035, 0.07, 8), M(THREE, '#ff9a2e'), 0, 0.39, 0.17); beak.rotation.x = Math.PI / 2;
      eyes(0.43, 0.12, 0.05, 0.022); cheeks(0.38, 0.12, 0.08);
      for (const s of [-1, 1]) { const w = add(S(0.07), y, s * 0.16, 0.22, 0, 0.4, 0.8, 1); w.rotation.z = s * 0.3; }
      add(S(0.03), y, 0, 0.55, 0.02, 0.6, 1.4, 0.6);
      for (const s of [-1, 1]) leg(s * 0.06, 0.02, M(THREE, '#ff9a2e'), 0.018, 0.05);
      hopper = true; size = 0.85;
      break;
    }
    case 'pet_kitty': {
      const fur = M(THREE, '#9aa3b5'), w = M(THREE, '#ffffff');
      add(S(0.19), fur, 0, 0.24, -0.02, 1, 0.85, 1.2);
      const head = new THREE.Group(); head.position.set(0, 0.42, 0.18); body.add(head);
      add(S(0.15), fur, 0, 0, 0, 1.05, 0.95, 0.95, head);
      add(S(0.06), w, 0, -0.04, 0.12, 1.1, 0.7, 0.7, head);
      add(S(0.018), M(THREE, '#ff8fa3'), 0, -0.01, 0.15, 1, 1, 1, head);
      for (const s of [-1, 1]) { const e = add(new THREE.ConeGeometry(0.06, 0.1, 4), fur, s * 0.09, 0.14, 0, 1, 1, 0.6, head); e.rotation.z = -s * 0.25; }
      eyes(0.03, 0.12, 0.06, 0.026, head); cheeks(-0.02, 0.12, 0.1, head);
      for (const [x, z] of [[-0.09, 0.1], [0.09, 0.1], [-0.09, -0.12], [0.09, -0.12]]) leg(x, z, w, 0.04, 0.06);
      wag = add(new THREE.CapsuleGeometry(0.025, 0.25, 4, 8), fur, 0, 0.4, -0.26); wag.rotation.x = 0.5;
      break;
    }
    case 'pet_bunny': {
      const fur = M(THREE, '#fbf7f2'), pink = M(THREE, '#ffb7c8');
      add(S(0.18), fur, 0, 0.21, 0, 1, 0.9, 1.1);
      add(S(0.14), fur, 0, 0.4, 0.1);
      for (const s of [-1, 1]) { const e = add(new THREE.CapsuleGeometry(0.04, 0.18, 4, 10), fur, s * 0.06, 0.6, 0.06); e.rotation.z = -s * 0.15; add(new THREE.CapsuleGeometry(0.02, 0.13, 4, 8), pink, s * 0.06, 0.6, 0.09).rotation.z = -s * 0.15; }
      eyes(0.42, 0.22, 0.06, 0.024); cheeks(0.37, 0.21, 0.09);
      add(S(0.018), pink, 0, 0.39, 0.24);
      add(S(0.06), fur, 0, 0.22, -0.2);
      hopper = true;
      break;
    }
    case 'pet_dino': {
      const g = M(THREE, '#7ccf5b'), b = M(THREE, '#f6e7a8'), o = M(THREE, '#f28c38');
      add(S(0.19), g, 0, 0.26, 0, 1, 0.95, 1.2);
      add(S(0.11), b, 0, 0.22, 0.12, 1, 1, 0.6);
      const head = new THREE.Group(); head.position.set(0, 0.5, 0.17); body.add(head);
      add(S(0.15), g, 0, 0, 0, 1, 0.9, 1.1, head);
      eyes(0.04, 0.13, 0.06, 0.026, head); cheeks(-0.03, 0.14, 0.1, head);
      for (let i = 0; i < 4; i++) { const s = add(new THREE.ConeGeometry(0.035, 0.07, 5), o, 0, 0.47 - i * 0.07 + 0.08, -0.02 - i * 0.08); s.rotation.x = -0.4 - i * 0.25; }
      wag = add(new THREE.ConeGeometry(0.08, 0.28, 10), g, 0, 0.22, -0.3); wag.rotation.x = -1.8;
      for (const [x, z] of [[-0.1, 0.06], [0.1, 0.06], [-0.1, -0.1], [0.1, -0.1]]) leg(x, z, g, 0.05, 0.05);
      break;
    }
    case 'pet_turtle': {
      const shell = M(THREE, '#4f9a5a'), skin = M(THREE, '#a8d878');
      add(S(0.2), shell, 0, 0.13, 0, 1, 0.6, 1.15);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add(S(0.05), M(THREE, '#6cb874'), Math.cos(a) * 0.1, 0.22, Math.sin(a) * 0.12, 1, 0.4, 1); }
      const head = new THREE.Group(); head.position.set(0, 0.14, 0.24); body.add(head);
      add(S(0.08), skin, 0, 0, 0, 1, 0.9, 1.1, head);
      eyes(0.03, 0.06, 0.04, 0.016, head);
      for (const [x, z] of [[-0.14, 0.12], [0.14, 0.12], [-0.14, -0.12], [0.14, -0.12]]) leg(x, z, skin, 0.04, 0.02);
      slow = true;
      break;
    }
  }
  body.scale.setScalar(size);
  group.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });

  // 따라가기: 주인 뒤 옆쪽 자리로 부드럽게
  const want = new THREE.Vector3(); let phase = Math.random() * 6, h = 0, started = false;
  function update(dt, t, owner, heading, ownerY = 0) {
    want.set(owner.x - Math.sin(heading) * 0.9 + Math.cos(heading) * 0.6, 0, owner.z - Math.cos(heading) * 0.9 - Math.sin(heading) * 0.6);
    if (!started) { group.position.copy(want); started = true; }
    const dx = want.x - group.position.x, dz = want.z - group.position.z, d = Math.hypot(dx, dz);
    if (d > 8) group.position.copy(want);
    const sp = d > 0.25 ? Math.min(d * 3.2, slow ? 4 : 7) : 0;
    if (sp > 0) { group.position.x += (dx / d) * sp * dt; group.position.z += (dz / d) * sp * dt; const th = Math.atan2(dx, dz); let a = th - h; a = Math.atan2(Math.sin(a), Math.cos(a)); h += a * Math.min(1, dt * 8); }
    group.position.y += ((ownerY || 0) - group.position.y) * Math.min(1, dt * 6);
    group.rotation.y = h;
    phase += dt * (sp > 0 ? 12 : 2);
    if (hopper) body.position.y = sp > 0 ? Math.abs(Math.sin(phase * 0.7)) * 0.12 : 0;
    else body.position.y = sp > 0 ? Math.abs(Math.sin(phase)) * 0.03 : Math.sin(t * 2) * 0.005;
    legsOf.forEach((l, i) => { l.rotation.x = sp > 0 ? Math.sin(phase + i * Math.PI) * 0.6 : 0; });
    if (wag) wag.rotation.y = Math.sin(t * (sp > 0 ? 14 : 6)) * 0.5;
  }
  return { group, update, key };
}
