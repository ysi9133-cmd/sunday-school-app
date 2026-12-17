// 낙서 그림판: 손가락이나 마우스로 그려요. 저장하면 작은 그림(data URL)으로 바꿔요.
const COLORS = ['#1d2a4a', '#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#f48fb1', '#8d6e63', '#ffffff'];
const SIZES = [4, 9, 18];
export const DOODLE_W = 480, DOODLE_H = 360;

export function doodlePad(el, { onChange } = {}) {
  const wrap = el('div', 'pad');
  const cv = document.createElement('canvas'); cv.width = DOODLE_W; cv.height = DOODLE_H;
  cv.className = 'padCanvas'; cv.setAttribute('aria-label', '그림 그리는 곳');
  const x = cv.getContext('2d');
  const paper = () => { x.fillStyle = '#fffdf6'; x.fillRect(0, 0, DOODLE_W, DOODLE_H); };
  paper();
  let color = COLORS[0], size = SIZES[1], drawing = false, last = null, strokes = 0;
  const undo = [];
  const snap = () => { if (undo.length > 15) undo.shift(); undo.push(x.getImageData(0, 0, DOODLE_W, DOODLE_H)); };
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * DOODLE_W / r.width, (e.clientY - r.top) * DOODLE_H / r.height]; };
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault(); cv.setPointerCapture(e.pointerId); snap(); drawing = true; last = pos(e);
    x.fillStyle = color; x.beginPath(); x.arc(last[0], last[1], size / 2, 0, 7); x.fill(); strokes++;
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drawing) return; e.preventDefault();
    const p = pos(e);
    x.strokeStyle = color; x.lineWidth = size; x.lineCap = x.lineJoin = 'round';
    x.beginPath(); x.moveTo(last[0], last[1]); x.lineTo(p[0], p[1]); x.stroke();
    last = p;
  });
  const end = () => { if (drawing) { drawing = false; onChange && onChange(strokes); } };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  const tools = el('div', 'padTools');
  const cols = el('div', 'padCols');
  const colBtns = COLORS.map((c) => {
    const b = el('button', c === color ? 'on' : ''); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', '색 ' + c);
    b.addEventListener('click', () => { color = c; colBtns.forEach((k) => k.classList.toggle('on', k === b)); });
    cols.append(b); return b;
  });
  const row = el('div', 'padRow');
  const sizeBtns = SIZES.map((s, i) => {
    const b = el('button', 'btn' + (s === size ? ' on' : ''), ['가늘게', '보통', '굵게'][i]); b.type = 'button';
    b.addEventListener('click', () => { size = s; sizeBtns.forEach((k) => k.classList.toggle('on', k === b)); });
    row.append(b); return b;
  });
  const bUndo = el('button', 'btn', '↶ 되돌리기'); bUndo.type = 'button';
  bUndo.addEventListener('click', () => { const d = undo.pop(); if (d) x.putImageData(d, 0, 0); });
  const bClear = el('button', 'btn', '🧽 모두 지우기'); bClear.type = 'button';
  bClear.addEventListener('click', () => { snap(); paper(); strokes = 0; });
  row.append(bUndo, bClear);
  tools.append(cols, row);
  wrap.append(cv, tools);

  function image() {
    // 용량을 줄여서 저장 (webp → jpeg)
    for (const [type, q] of [['image/webp', 0.75], ['image/jpeg', 0.72], ['image/jpeg', 0.5]]) {
      const url = cv.toDataURL(type, q);
      if (url.startsWith('data:' + type) && url.length < 190000) return url;
    }
    const small = document.createElement('canvas'); small.width = DOODLE_W / 2; small.height = DOODLE_H / 2;
    small.getContext('2d').drawImage(cv, 0, 0, small.width, small.height);
    return small.toDataURL('image/jpeg', 0.6);
  }
  return { el: wrap, image, get strokes() { return strokes; } };
}
