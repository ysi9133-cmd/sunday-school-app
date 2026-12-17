// 푯말·게시판: 글씨판은 항상 기둥 "앞"에 와요. (기둥은 판 뒤쪽에 붙어요)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ttMesh } from './assets.js';

export function textCanvas(text, { w = 512, h = 160, bg = '#fff6e2', fg = '#5a3418', font = 'Jua', border = '#e2c79a', size = 0, radius = 36 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, radius); x.fill(); }
  if (border) { x.strokeStyle = border; x.lineWidth = 8; x.beginPath(); x.roundRect(10, 10, w - 20, h - 20, radius - 4); x.stroke(); }
  let fs = size || Math.round(h * 0.52);
  x.font = fs + 'px ' + font + ', "Noto Sans KR", sans-serif';
  while (x.measureText(text).width > w - 60 && fs > 16) { fs -= 2; x.font = fs + 'px ' + font + ', "Noto Sans KR", sans-serif'; }
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, w / 2, h / 2 + fs * 0.06);
  return c;
}
export function canvasTexture(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// 판 하나 + 기둥(1개 또는 2개). 앞면 = +z. 글씨는 앞(과 뒤)에 붙어요.
export function signBoard(text, { w = 1.6, h = 0.55, d = 0.12, posts = 1, postH = null, y = 1.35, both = false, bg, fg, border, sw = 'tan' } = {}) {
  const g = new THREE.Group();
  const board = ttMesh(new RoundedBoxGeometry(w + 0.14, h + 0.14, d, 2, 0.05), sw);
  board.position.set(0, y, 0); g.add(board);
  const tex = canvasTexture(textCanvas(text, { w: 512, h: Math.round(512 * h / w), bg, fg, border }));
  const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat); face.position.set(0, y, d / 2 + 0.006); g.add(face);
  if (both) { const back = face.clone(); back.rotation.y = Math.PI; back.position.z = -d / 2 - 0.006; g.add(back); }
  const ph = postH ?? y + h / 2 - 0.05;
  const xs = posts === 2 ? [-w / 2 + 0.1, w / 2 - 0.1] : posts === 0 ? [] : [0];
  for (const px of xs) {
    const p = ttMesh(new RoundedBoxGeometry(0.16, ph, 0.14, 2, 0.05), 'brown');
    p.position.set(px, ph / 2, -d / 2 - 0.075); g.add(p);
  }
  g.userData.face = face;
  return g;
}
