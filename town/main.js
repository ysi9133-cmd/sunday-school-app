// 우리 양 마을 (3D). 데이터는 Supabase RPC (supabase/006_town3d.sql)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import nipplejs from 'nipplejs';
import { createSheep, ACC_INFO, SLOT_NAMES, WOOL_COLORS, BAG_COLORS } from './sheep.js';
import { makeProp, VILLAGE_ITEMS, ITEM } from './props.js';
import { buildWorld, createSnow, bake, GRID, cellCenter, cellAt, BOUNDS, SPOTS } from './world.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const KEY = 'sundayschool.session';
const session = (() => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } })();
const coarse = matchMedia('(pointer: coarse)').matches;
const low = coarse || (navigator.hardwareConcurrency || 8) <= 4;
const fmtDate = (d) => { const x = new Date(d); return (x.getMonth() + 1) + '/' + x.getDate(); };
const eul = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c <= 11171 && c % 28 ? '을' : '를'); };
const hash = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

function fail(text, btn = true) {
  $('load').hidden = false; $('loadTxt').textContent = text; $('loadBtn').hidden = !btn;
}
$('loadBtn').addEventListener('click', () => location.replace('index.html'));
if (!session || !session.token) { fail('먼저 로그인해 주세요.'); throw new Error('no session'); }
const cfg = window.APP_CONFIG || {};
if (!window.supabase || !cfg.supabaseUrl) { fail('인터넷 연결을 확인해 주세요.'); throw new Error('no supabase'); }
const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: false } });
async function rpc(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message || '오류가 났어요.');
  return data;
}
const T = session.token;

// ───────── 3D 기본 ─────────
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const SKY = '#0d1b3c';
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 26, 75);
const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 220);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.enablePan = false;
controls.minDistance = 3.5; controls.maxDistance = 22;
controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.42;
controls.rotateSpeed = 0.7;

scene.add(new THREE.HemisphereLight('#7c93d6', '#1b2440', 1.0));
const moon = new THREE.DirectionalLight('#a9c0ff', 1.35);
moon.castShadow = true;
moon.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 });
moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.03;
scene.add(moon, moon.target);
// 캐릭터가 밤에도 잘 보이게 카메라 쪽에서 은은한 빛
const fill = new THREE.DirectionalLight('#dfe6ff', 0.6);
scene.add(fill, fill.target);

const world = buildWorld(THREE, { low });
scene.add(world.group);
const snow = createSnow(THREE, low ? 900 : 1600);
scene.add(snow.points);

const itemsLayer = new THREE.Group(); scene.add(itemsLayer);
let itemsBaked = null;
const liveItems = [];

const me = createSheep(THREE, {});
scene.add(me.group);
let ownerSheep = null;

// ───────── 상태 ─────────
const S = {
  info: null, balance: null, owned: new Set(), myItems: [], avatar: null,
  dir: null, prices: { village: {}, avatar: {} },
  view: null, viewItems: [], guestbook: [], viewAvatar: null,
  board: [], mode: 'walk', pick: null,
};
const isTeacher = session.role === 'teacher';
const isMine = () => S.view === S.info.id;

// ───────── 화면 글자 ─────────
let toastTimer = 0;
function toast(text, ms = 2600) {
  const t = $('toast'); t.textContent = text; t.style.opacity = 1;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.style.opacity = 0), ms);
}
const ownerLabel = (o) => o.kind === 'teacher' ? o.name + ' ' + (o.title || '선생님') : o.name;
function drawStar() { $('star').textContent = S.balance == null ? '★ 무제한' : '★ ' + S.balance; }

// ───────── 데이터 ─────────
async function loadMe() {
  const r = await rpc('town_me', { p_token: T });
  S.info = r.owner; S.balance = r.balance; S.owned = new Set(r.owned || []); S.myItems = r.items || []; S.avatar = r.avatar;
  drawStar();
}
async function loadPrices() {
  const [a, b] = await Promise.all([sb.from('village_shop').select('item,price'), sb.from('avatar_shop').select('item,slot,price')]);
  if (!a.error) for (const r of a.data) S.prices.village[r.item] = r.price;
  if (!b.error) for (const r of b.data) S.prices.avatar[r.item] = r.price;
}
async function loadBoard() {
  const { data, error } = await sb.from('board_posts').select('id,author,title,body,created_at').order('created_at', { ascending: false }).limit(40);
  if (!error) S.board = data;
  world.setBoardCount(S.board.length);
}
async function loadDir() { S.dir = await rpc('town_directory', {}); }

// ───────── 마을 그리기 ─────────
function rebuildItems() {
  if (itemsBaked) { itemsLayer.remove(itemsBaked); itemsBaked.traverse((o) => o.geometry && o.geometry.dispose()); itemsBaked = null; }
  while (itemsLayer.children.length) itemsLayer.remove(itemsLayer.children[0]);
  liveItems.length = 0;
  const list = isMine() ? S.myItems : S.viewItems;
  const stat = new THREE.Group();
  for (const it of list) {
    if (it.x == null) continue;
    const p = makeProp(THREE, it.item);
    const [x, z] = cellCenter(it.x, it.y);
    p.position.set(x, 0, z); p.rotation.y = (it.rot || 0) * Math.PI / 2;
    if (p.userData.update) { itemsLayer.add(p); liveItems.push(p); } else stat.add(p);
  }
  itemsBaked = bake(THREE, stat);
  itemsLayer.add(itemsBaked);
  drawSelection();
}
function itemColliders() {
  const out = { circles: [], boxes: [] };
  for (const it of isMine() ? S.myItems : S.viewItems) {
    if (it.x == null) continue;
    const info = ITEM[it.item]; if (!info || !info.r) continue;
    const [x, z] = cellCenter(it.x, it.y);
    if (info.r > 0) out.circles.push({ x, z, r: info.r });
    else { const wide = (it.rot || 0) % 2 === 0; const hw = it.item === 'fence' ? 1 : 0.9, hd = it.item === 'fence' ? 0.15 : 0.35; out.boxes.push(wide ? { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd } : { minX: x - hd, maxX: x + hd, minZ: z - hw, maxZ: z + hw }); }
  }
  return out;
}
let itemCol = { circles: [], boxes: [] };

async function enterVillage(ownerId) {
  S.view = ownerId; S.pick = null;
  const r = await rpc('town_village', { p_owner: ownerId });
  S.viewItems = r.items || []; S.guestbook = r.guestbook || []; S.viewAvatar = r.avatar;
  const o = r.owner;
  const label = ownerLabel(o) + (o.kind === 'teacher' ? '님의 마을' : '의 마을');
  world.setTitle(label);
  $('title').textContent = isMine() ? '🏠 ' + label : '👀 ' + label + ' 구경';
  $('visitBar').hidden = isMine();
  $('side').hidden = !isMine();
  // 주인 양
  if (ownerSheep) { scene.remove(ownerSheep.group); ownerSheep = null; }
  if (!isMine()) {
    const av = r.avatar || {};
    ownerSheep = createSheep(THREE, { gender: av.gender, look: av.look || {}, name: ownerLabel(o) });
    ownerSheep.group.position.set(SPOTS.owner[0], 0, SPOTS.owner[1]);
    scene.add(ownerSheep.group);
  }
  rebuildItems();
  itemCol = itemColliders();
  // 입구에서 시작
  placeAt(SPOTS.spawn[0], SPOTS.spawn[1], Math.PI);
}

function placeAt(x, z, face) {
  me.group.position.set(x, 0, z); me.group.rotation.y = face;
  heading = face;
  controls.target.set(x, 1.1, z);
  camera.position.set(x, 6, z + 7.5);
  lastPos.set(x, 0, z);
  controls.update();
}

// ───────── 움직이기 ─────────
const input = { x: 0, y: 0 };
const keys = new Set();
const lastPos = new THREE.Vector3();
let heading = Math.PI, speedNow = 0;
const joy = nipplejs.create({ zone: $('joy'), mode: 'dynamic', color: 'white', size: 120, restOpacity: 0.6, fadeTime: 150 });
joy.on('start', () => { $('joyHint').hidden = true; });
joy.on('move', (e) => { const d = e.data; if (!d || !d.vector) return; const f = Math.min(1, (d.force || 0)); input.x = d.vector.x * Math.min(1, f * 1.4); input.y = d.vector.y * Math.min(1, f * 1.4); });
joy.on('end', () => { input.x = input.y = 0; });
addEventListener('keydown', (e) => { if (e.target.closest && e.target.closest('input,textarea')) return; keys.add(e.key.toLowerCase()); });
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

function collide(p, r) {
  const sets = [world.colliders, itemCol];
  for (const set of sets) {
    for (const c of set.circles) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + r;
      if (d < min && d > 1e-4) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
    }
    for (const b of set.boxes) {
      const cx = Math.max(b.minX, Math.min(p.x, b.maxX)), cz = Math.max(b.minZ, Math.min(p.z, b.maxZ));
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d < r) {
        if (d > 1e-4) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; }
        else { const l = p.x - b.minX, rr = b.maxX - p.x, t = p.z - b.minZ, bt = b.maxZ - p.z, m = Math.min(l, rr, t, bt); if (m === l) p.x = b.minX - r; else if (m === rr) p.x = b.maxX + r; else if (m === t) p.z = b.minZ - r; else p.z = b.maxZ + r; }
      }
    }
  }
  p.x = Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, p.x));
  p.z = Math.max(BOUNDS.minZ, Math.min(BOUNDS.maxZ, p.z));
}

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), mv = new THREE.Vector3();
function moveSheep(dt) {
  let ix = input.x, iy = input.y;
  if (keys.has('arrowup') || keys.has('w')) iy += 1;
  if (keys.has('arrowdown') || keys.has('s')) iy -= 1;
  if (keys.has('arrowleft') || keys.has('a')) ix -= 1;
  if (keys.has('arrowright') || keys.has('d')) ix += 1;
  const mag = Math.min(1, Math.hypot(ix, iy));
  if (S.mode !== 'walk' || sheetOpen) { speedNow = 0; return; }
  fwd.subVectors(controls.target, camera.position).setY(0).normalize();
  right.crossVectors(fwd, THREE.Object3D.DEFAULT_UP).normalize();
  if (mag > 0.05) {
    mv.set(0, 0, 0).addScaledVector(right, ix).addScaledVector(fwd, iy).normalize();
    const sp = 3.6 * mag;
    const p = me.group.position;
    p.addScaledVector(mv, sp * dt);
    collide(p, 0.38);
    const target = Math.atan2(mv.x, mv.z);
    let d = target - heading; d = Math.atan2(Math.sin(d), Math.cos(d));
    heading += d * Math.min(1, dt * 12);
    me.group.rotation.y = heading;
    speedNow = sp;
  } else speedNow = 0;
}

// ───────── 가까이 가면 버튼 ─────────
let promptKind = null;
function checkPrompt() {
  if (S.mode !== 'walk') { setPrompt(null); return; }
  const p = me.group.position;
  const near = (spot, d) => Math.hypot(p.x - spot[0], p.z - spot[1]) < d;
  if (near(SPOTS.board, 2.9)) setPrompt('board');
  else if (near(SPOTS.guestbook, 2.3)) setPrompt('guestbook');
  else if (ownerSheep && near(SPOTS.owner, 2.2)) setPrompt('hello');
  else setPrompt(null);
}
function setPrompt(k) {
  if (k === promptKind) return;
  promptKind = k;
  const b = $('prompt');
  b.hidden = !k;
  if (k === 'board') b.textContent = '📋 게시판 보기' + (S.board.length ? ' (' + S.board.length + ')' : '');
  if (k === 'guestbook') b.textContent = '📖 방명록 ' + (S.guestbook.length ? '(' + S.guestbook.length + ')' : '쓰기');
  if (k === 'hello') b.textContent = '👋 인사하기';
}
$('prompt').addEventListener('click', () => {
  if (promptKind === 'board') openBoard();
  else if (promptKind === 'guestbook') openGuestbook();
  else if (promptKind === 'hello' && ownerSheep) {
    ownerSheep.emote('happy'); me.emote('happy');
    const o = ownerSheep.group.position, p = me.group.position;
    heading = Math.atan2(o.x - p.x, o.z - p.z); me.group.rotation.y = heading;
    ownerSheep.group.rotation.y = Math.atan2(p.x - o.x, p.z - o.z);
  }
});

// ───────── 표정 ─────────
$('eHappy').addEventListener('click', () => me.emote('happy'));
$('eCry').addEventListener('click', () => me.emote('cry'));
$('ePray').addEventListener('click', () => { me.emote('pray', 4); toast('🙏 기도해요'); });

// ───────── 시트(창) ─────────
let sheetOpen = null, sheetOnClose = null, sheetLocked = false;
function openSheet(title, build, onClose, compact) {
  $('sheet').classList.toggle('compact', !!compact);
  sheetOpen = title; sheetOnClose = onClose || null; sheetLocked = false;
  $('sheetClose').hidden = false;
  $('sheetTitle').textContent = title;
  const body = $('sheetBody'); body.textContent = '';
  build(body);
  $('sheetWrap').hidden = false;
  input.x = input.y = 0;
}
function closeSheet(force) {
  if (!sheetOpen || (sheetLocked && force !== true)) return;
  sheetOpen = null; $('sheetWrap').hidden = true; promptKind = null;
  const f = sheetOnClose; sheetOnClose = null; if (f) f();
}
$('sheetClose').addEventListener('click', () => closeSheet());
$('sheetWrap').addEventListener('click', (e) => { if (e.target === $('sheetWrap')) closeSheet(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
const tabsEl = (list, cur, onPick) => {
  const t = el('div', 'tabs'); t.setAttribute('role', 'tablist');
  for (const [k, label] of list) { const b = el('button', '', label); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', k === cur); b.addEventListener('click', () => onPick(k)); t.append(b); }
  return t;
};

// ───────── 작은 그림(썸네일) ─────────
const thumbs = new Map();
let thumbR = null, thumbScene = null, thumbCam = null, thumbSheep = null;
function thumbSetup() {
  if (thumbR) return;
  thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  thumbR.setSize(168, 168); thumbR.setPixelRatio(1);
  thumbR.toneMapping = THREE.ACESFilmicToneMapping; thumbR.toneMappingExposure = 1.2;
  thumbScene = new THREE.Scene();
  thumbScene.add(new THREE.HemisphereLight('#ffffff', '#8890a8', 1.6));
  const d = new THREE.DirectionalLight('#ffffff', 1.6); d.position.set(3, 5, 4); thumbScene.add(d);
  thumbCam = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
}
function thumbOf(kind, key) {
  const id = kind + ':' + key;
  if (thumbs.has(id)) return thumbs.get(id);
  thumbSetup();
  let obj;
  if (kind === 'item') obj = makeProp(THREE, key);
  else {
    if (!thumbSheep) thumbSheep = createSheep(THREE, {});
    const slot = ACC_INFO[key] ? ACC_INFO[key][0] : 'wool';
    const look = key === '-' ? {} : { [slot]: key };
    thumbSheep.setLook(kind === 'bag' ? key : '', kind === 'bag' ? {} : look);
    thumbSheep.update(0.016, 1, 0);
    obj = thumbSheep.group;
  }
  thumbScene.add(obj);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  let dist = Math.max(size.x, size.y, size.z) / (2 * Math.tan(THREE.MathUtils.degToRad(15))) * 1.05;
  if (kind === 'acc' && /^(hat|eyes|neck)/.test(key)) { c.set(0, 1.05, 0); dist = 2.9; }
  if (kind === 'acc' && /^back/.test(key)) { thumbCam.position.set(c.x - dist * 0.5, c.y + dist * 0.25, c.z - dist * 0.8); }
  else thumbCam.position.set(c.x + dist * 0.45, c.y + dist * 0.35, c.z + dist * 0.85);
  thumbCam.lookAt(c);
  thumbR.render(thumbScene, thumbCam);
  const url = thumbR.domElement.toDataURL('image/png');
  thumbScene.remove(obj);
  thumbs.set(id, url);
  return url;
}

// ───────── 상점 ─────────
let shopTab = 'item';
function openShop(tab) {
  if (tab) shopTab = tab;
  openSheet('달란트 상점', (body) => {
    const head = el('div'); head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px';
    head.append(el('span', 'jua', S.balance == null ? '선생님은 달란트 무제한이에요' : '남은 달란트 ★ ' + S.balance));
    head.firstChild.style.fontSize = '18px';
    body.append(head, tabsEl([['item', '마을 물건'], ['acc', '꾸미기'], ['wool', '털 염색']], shopTab, (k) => { shopTab = k; openShop(); }));
    const msg = el('div', 'msg'); body.append(msg);
    const grid = el('div', 'grid'); body.append(grid);
    const entries = shopTab === 'item'
      ? VILLAGE_ITEMS.map(([k, n]) => ({ kind: 'item', key: k, name: n, price: S.prices.village[k] ?? ITEM[k].price }))
      : Object.entries(ACC_INFO).filter(([, [slot]]) => (shopTab === 'wool') === (slot === 'wool')).map(([k, [slot, n]]) => ({ kind: 'acc', key: k, name: n, price: S.prices.avatar[k] ?? 0, slot }));
    const cards = [];
    for (const e of entries) {
      const owned = e.kind === 'acc' && S.owned.has(e.key);
      const c = el('button', 'card' + (owned ? ' own' : '') + (!owned && S.balance != null && e.price > S.balance ? ' poor' : '')); c.type = 'button';
      const img = el('img'); img.alt = ''; img.width = 84; img.height = 84;
      c.append(img, el('span', '', e.name), el('span', 'price', owned ? '가지고 있어요' : '★ ' + e.price));
      c.addEventListener('click', () => buy(e, msg));
      grid.append(c); cards.push([img, e]);
    }
    // 그림은 하나씩 천천히 (화면이 멈추지 않게)
    let i = 0;
    const step = () => { if (!sheetOpen || i >= cards.length) return; const [img, e] = cards[i++]; img.src = thumbOf(e.kind, e.key); setTimeout(step, 0); };
    setTimeout(step, 30);
  });
}
async function buy(e, msg) {
  const owned = e.kind === 'acc' && S.owned.has(e.key);
  if (owned) { closeSheet(); openCloset(e.slot); return; }
  if (S.balance != null && e.price > S.balance) { msg.className = 'msg'; msg.textContent = '달란트가 ' + (e.price - S.balance) + '개 모자라요. 교회에서 달란트를 모아 보세요!'; return; }
  openSheet('살까요?', (body) => {
    const box = el('div'); box.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:6px;padding:6px 0 10px';
    const img = el('img'); img.src = thumbOf(e.kind, e.key); img.width = 140; img.height = 140; img.alt = '';
    box.append(img, el('h3', '', e.name), el('div', 'price', S.balance == null ? '선생님은 무료예요' : '★ ' + e.price + ' (남은 달란트 ' + S.balance + ' → ' + (S.balance - e.price) + ')'));
    box.lastChild.style.cssText = 'color:#b07800;font-weight:700';
    const row = el('div', 'big2'); row.style.width = '100%';
    const no = el('button', 'btn', '안 살래요'), yes = el('button', 'btn gold', '살래요!');
    no.style.minHeight = yes.style.minHeight = '56px'; yes.style.fontSize = no.style.fontSize = '18px';
    const m2 = el('div', 'msg');
    no.addEventListener('click', () => openShop());
    yes.addEventListener('click', async () => {
      yes.disabled = true;
      try {
        if (e.kind === 'item') {
          const id = await rpc('town_buy', { p_token: T, p_item: e.key });
          await loadMe();
          closeSheet();
          startEdit(S.myItems.find((x) => x.id === id));
          toast(eul(e.name) + ' 샀어요! 놓을 땅을 눌러 주세요.');
        } else {
          await rpc('avatar_buy', { p_token: T, p_item: e.key });
          await loadMe();
          const look = { ...(S.avatar && S.avatar.look) || {}, [e.slot]: e.key };
          await saveAvatar(S.avatar ? S.avatar.gender : null, look);
          closeSheet(); me.emote('happy');
          toast(eul(e.name) + ' 샀어요! 바로 입었어요.');
        }
      } catch (err) { m2.textContent = err.message; yes.disabled = false; }
    });
    row.append(no, yes); box.append(row, m2); body.append(box);
  }, null);
}

// ───────── 옷장 ─────────
let closetSlot = 'bag', saveTimer = 0;
async function saveAvatar(gender, look) {
  S.avatar = { gender, look };
  me.setLook(gender, look);
  await rpc('avatar_save', { p_token: T, p_gender: gender, p_look: look });
}
function openCloset(slot) {
  if (slot) closetSlot = slot;
  camFocus = true;
  openSheet('옷장', (body) => {
    body.append(tabsEl([['bag', '가방'], ['wool', '털 색'], ['hat', '모자'], ['neck', '목'], ['eyes', '눈'], ['back', '등']], closetSlot, (k) => { closetSlot = k; openCloset(); }));
    const grid = el('div', 'grid'); body.append(grid);
    const msg = el('div', 'msg'); body.append(msg);
    const av = S.avatar || { gender: null, look: {} };
    const look = { ...(av.look || {}) };
    const opts = closetSlot === 'bag'
      ? [['boy', '파란 가방 (남자)'], ['girl', '분홍 가방 (여자)']]
      : [['', closetSlot === 'wool' ? '하얀 털' : '없음'], ...Object.entries(ACC_INFO).filter(([k, [s]]) => s === closetSlot && S.owned.has(k)).map(([k, [, n]]) => [k, n])];
    for (const [k, n] of opts) {
      const on = closetSlot === 'bag' ? av.gender === k : (look[closetSlot] || '') === k;
      const c = el('button', 'card' + (on ? ' on' : '')); c.type = 'button';
      if (closetSlot === 'bag') { const b = el('div', 'none'); b.innerHTML = '<span style="width:56px;height:44px;border-radius:12px;display:block;background:' + BAG_COLORS[k] + '"></span>'; c.append(b); }
      else if (!k) { const d = el('div', 'none', closetSlot === 'wool' ? '' : '✕'); if (closetSlot === 'wool') d.innerHTML = '<span style="width:56px;height:56px;border-radius:50%;display:block;background:' + WOOL_COLORS[''] + ';border:3px solid #e6dccb"></span>'; c.append(d); }
      else { const img = el('img'); img.alt = ''; img.src = thumbOf('acc', k); c.append(img); }
      c.append(el('span', '', n));
      c.addEventListener('click', () => {
        if (closetSlot === 'bag') av.gender = k; else look[closetSlot] = k || undefined;
        const clean = Object.fromEntries(Object.entries(look).filter(([, v]) => v));
        S.avatar = { gender: av.gender, look: clean };
        me.setLook(av.gender, clean); me.emote('happy', 1.2);
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => rpc('avatar_save', { p_token: T, p_gender: av.gender, p_look: clean }).catch((e) => toast(e.message)), 500);
        openCloset();
      });
      grid.append(c);
    }
    if (closetSlot !== 'bag' && opts.length === 1) {
      const p = el('p', 'empty', '아직 산 ' + SLOT_NAMES[closetSlot] + ' 꾸미기가 없어요. ');
      const go = el('button', 'btn gold', '상점 가기'); go.addEventListener('click', () => { closeSheet(); openShop(closetSlot === 'wool' ? 'wool' : 'acc'); });
      p.append(go); body.append(p);
    }
  }, () => { camFocus = false; camBehind(); }, true);
}

// 처음 들어오면 내 양 만들기
function openCreate() {
  camFocus = true;
  openSheet('내 양을 만들어요', (body) => {
    body.append(el('p', '', '가방 색을 골라 주세요. 꾸미기는 나중에 달란트로 살 수 있어요.'));
    const row = el('div', 'big2');
    for (const [k, n, cls] of [['boy', '남자', 'boy'], ['girl', '여자', 'girl']]) {
      const b = el('button', cls); b.type = 'button';
      const bag = el('span', 'bag'); bag.style.background = BAG_COLORS[k];
      b.append(bag, document.createTextNode(n + ' (' + (k === 'boy' ? '파란' : '분홍') + ' 가방)'));
      b.addEventListener('pointerenter', () => me.setLook(k, {}));
      b.addEventListener('click', async () => {
        b.disabled = true;
        try { await saveAvatar(k, (S.avatar && S.avatar.look) || {}); closeSheet(true); me.emote('happy'); toast('반가워요! 왼쪽 아래를 밀어서 걸어 보세요.', 4000); }
        catch (e) { toast(e.message); b.disabled = false; }
      });
      row.append(b);
    }
    body.append(row);
  }, () => { camFocus = false; camBehind(); }, true);
  $('sheetClose').hidden = true; sheetLocked = true;
}

// ───────── 친구 마을 ─────────
let friendTab = null;
function openFriends() {
  const meCls = S.info.kind === 'student' ? S.info.cls : null;
  if (!friendTab) friendTab = meCls != null ? 'mine' : 'teachers';
  openSheet('친구 마을 놀러 가기', (body) => {
    const tabs = [];
    if (meCls != null) tabs.push(['mine', '우리 반']);
    tabs.push(['others', '다른 반'], ['teachers', '선생님']);
    body.append(tabsEl(tabs, friendTab, (k) => { friendTab = k; openFriends(); }));
    const box = el('div', 'friends'); body.append(box);
    const go = (id) => { closeSheet(); travel(id); };
    if (!isMine()) { const b = el('button', ''); b.append(el('span', 'dot', '🏠'), document.createTextNode('내 마을로 돌아가기')); b.addEventListener('click', () => go(S.info.id)); box.append(b); }
    const st = (S.dir && S.dir.students || []).slice().sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    let list = [];
    if (friendTab === 'mine') list = st.filter((s) => s.cls === meCls && s.id !== S.info.id).map((s) => [s.id, s.name, '']);
    else if (friendTab === 'others') {
      const cls = [...new Set(st.map((s) => s.cls || '반 미정'))].filter((c) => c !== meCls).sort((a, b) => a.localeCompare(b, 'ko', { numeric: true }));
      for (const c of cls) {
        box.append(el('h3', '', c)); box.lastChild.style.cssText = 'font-size:17px;margin:12px 0 6px;color:#2f6fe0';
        for (const s of st.filter((s) => (s.cls || '반 미정') === c && s.id !== S.info.id)) addF(s.id, s.name, '');
      }
    } else list = (S.dir && S.dir.teachers || []).filter((t) => t.id !== S.info.id).map((t) => [t.id, t.name + ' ' + (t.title || '선생님'), '']);
    function addF(id, name, sub) {
      const b = el('button', ''); b.type = 'button';
      b.append(el('span', 'dot', '🐑'), document.createTextNode(name));
      if (id === S.view) b.append(el('small', '', '지금 여기'));
      b.addEventListener('click', () => go(id));
      box.append(b);
    }
    for (const [id, n, sub] of list) addF(id, n, sub);
    if (friendTab !== 'others' && !list.length) box.append(el('p', 'empty', '아직 아무도 없어요.'));
  });
}
async function travel(id) {
  $('load').hidden = false; $('loadTxt').textContent = '놀러 가는 중…'; $('loadBtn').hidden = true;
  try { if (id === S.info.id) await loadMe(); await enterVillage(id); }
  catch (e) { toast(e.message); }
  $('load').hidden = true;
}

// ───────── 게시판 ─────────
async function openBoard() {
  await loadBoard();
  openSheet('마을 게시판', (body) => {
    if (isTeacher) {
      const f = el('div', 'form');
      const ti = el('input'); ti.type = 'text'; ti.maxLength = 40; ti.placeholder = '제목 (예: 성탄 발표회 연습)';
      const tx = el('textarea'); tx.rows = 3; tx.maxLength = 1000; tx.placeholder = '내용';
      const b = el('button', 'btn main', '게시판에 올리기'), m = el('div', 'msg');
      b.addEventListener('click', async () => {
        b.disabled = true;
        try { await rpc('board_write', { p_token: T, p_title: ti.value, p_body: tx.value }); openBoard(); toast('게시판에 올렸어요.'); }
        catch (e) { m.textContent = e.message; b.disabled = false; }
      });
      f.append(el('b', '', '선생님 글쓰기'), ti, tx, b, m); body.append(f);
    }
    if (!S.board.length) { body.append(el('p', 'empty', '아직 올라온 글이 없어요.')); return; }
    const ul = el('ul', 'list');
    for (const p of S.board) {
      const li = el('li', 'post');
      if (isTeacher) { const d = el('button', 'del', '지우기'); d.addEventListener('click', async () => { if (d.dataset.sure) { await rpc('board_delete', { p_token: T, p_id: p.id }).catch((e) => toast(e.message)); openBoard(); } else { d.dataset.sure = 1; d.textContent = '정말 지우기'; } }); li.append(d); }
      li.append(el('h3', '', p.title));
      const meta = el('div'); meta.append(el('span', 'who', p.author), el('span', 'when', fmtDate(p.created_at))); meta.style.fontSize = '14px'; li.append(meta);
      if (p.body) li.append(el('p', '', p.body));
      ul.append(li);
    }
    body.append(ul);
  });
}

// ───────── 방명록 ─────────
async function openGuestbook() {
  try { const r = await rpc('town_village', { p_owner: S.view }); S.guestbook = r.guestbook || []; } catch (e) {}
  openSheet('방명록', (body) => {
    const f = el('div', 'form');
    const tx = el('textarea'); tx.rows = 2; tx.maxLength = 100; tx.placeholder = isMine() ? '오늘 내 마을에 한마디!' : '친구에게 따뜻한 한마디를 남겨요';
    const b = el('button', 'btn warm', '남기기'), m = el('div', 'msg');
    b.addEventListener('click', async () => {
      b.disabled = true;
      try { await rpc('guestbook_write', { p_token: T, p_owner: S.view, p_body: tx.value }); me.emote('happy'); openGuestbook(); }
      catch (e) { m.textContent = e.message; b.disabled = false; }
    });
    f.append(tx, b, m); body.append(f);
    if (!S.guestbook.length) { body.append(el('p', 'empty', '아직 남긴 글이 없어요. 첫 글을 남겨 보세요!')); return; }
    const ul = el('ul', 'list');
    for (const g of S.guestbook) {
      const li = el('li');
      if (g.writer_id === S.info.id || isMine() || isTeacher) {
        const d = el('button', 'del', '지우기');
        d.addEventListener('click', async () => { if (!d.dataset.sure) { d.dataset.sure = 1; d.textContent = '정말 지우기'; return; } try { await rpc('guestbook_delete', { p_token: T, p_id: g.id }); openGuestbook(); } catch (e) { toast(e.message); } });
        li.append(d);
      }
      const head = el('div'); head.append(el('span', 'who', g.writer_name + (g.writer_kind === 'teacher' ? ' 선생님' : '')), el('span', 'when', fmtDate(g.created_at)));
      li.append(head, el('div', '', g.body));
      ul.append(li);
    }
    body.append(ul);
  });
}

// ───────── 꾸미기 모드 (물건 놓기) ─────────
const selMesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 32), new THREE.MeshBasicMaterial({ color: '#ffcc33', transparent: true, opacity: 0.9, depthWrite: false }));
selMesh.rotation.x = -Math.PI / 2; selMesh.position.y = 0.05; selMesh.visible = false; scene.add(selMesh);
const gridLines = (() => {
  const pts = [], W = GRID.cols * GRID.cell, D = GRID.rows * GRID.cell;
  for (let i = 0; i <= GRID.cols; i++) { const x = GRID.x0 + i * GRID.cell; pts.push(x, 0.04, GRID.z0, x, 0.04, GRID.z0 + D); }
  for (let j = 0; j <= GRID.rows; j++) { const z = GRID.z0 + j * GRID.cell; pts.push(GRID.x0, 0.04, z, GRID.x0 + W, 0.04, z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#6f8fd8', transparent: true, opacity: 0.55 }));
  l.visible = false; scene.add(l); return l;
})();
const openCells = new THREE.Group(); scene.add(openCells);
function drawSelection() {
  const p = S.pick;
  selMesh.visible = !!(S.mode === 'edit' && p && p.x != null);
  if (selMesh.visible) { const [x, z] = cellCenter(p.x, p.y); selMesh.position.set(x, 0.05, z); }
}
function startEdit(pick) {
  if (!isMine()) return;
  closeSheet();
  S.mode = 'edit'; S.pick = pick || null;
  gridLines.visible = true; $('editBar').hidden = false;
  for (const id of ['side', 'emotes', 'joy', 'joyHint', 'tl']) $(id).hidden = true;
  editCam = true; controls.maxDistance = 80; scene.fog.near = 60; scene.fog.far = 150;
  drawEdit();
}
function endEdit() {
  S.mode = 'walk'; S.pick = null; editCam = false; controls.maxDistance = 22; scene.fog.near = 26; scene.fog.far = 75;
  gridLines.visible = false; $('editBar').hidden = true; selMesh.visible = false;
  for (const id of ['side', 'emotes', 'joy', 'tl']) $(id).hidden = false;
  if (!isMine()) $('side').hidden = true;
  camBehind();
}
function camBehind() {
  const p = me.group.position;
  controls.target.set(p.x, 1.1, p.z);
  camera.position.set(p.x - Math.sin(heading) * 7.5, 6, p.z - Math.cos(heading) * 7.5);
  lastPos.copy(p);
}
function drawEdit() {
  const p = S.pick;
  $('eRot').hidden = $('eStash').hidden = !(p && p.x != null);
  $('editMsg').textContent = !p ? '놓을 물건을 아래에서 고르거나, 놓인 물건을 눌러 옮겨요.'
    : p.x == null ? eul(ITEM[p.item].name) + ' 놓을 빈 땅을 눌러 주세요.' : ITEM[p.item].name + ' · 빈 땅을 누르면 옮겨요.';
  const strip = $('bagStrip'); strip.textContent = '';
  const bag = S.myItems.filter((i) => i.x == null);
  const groups = {};
  for (const i of bag) (groups[i.item] = groups[i.item] || []).push(i);
  for (const k of Object.keys(groups)) {
    const c = el('button', 'chipItem' + (p && p.x == null && p.item === k ? ' on' : '')); c.type = 'button';
    const img = el('img'); img.alt = ''; img.src = thumbOf('item', k);
    c.append(img, el('span', '', ITEM[k].name + ' ' + groups[k].length));
    c.addEventListener('click', () => { S.pick = groups[k][0]; drawEdit(); });
    strip.append(c);
  }
  const shop = el('button', 'chipItem'); shop.type = 'button';
  shop.append(el('div', 'none', '🛍️'), el('span', '', '더 사기')); shop.firstChild.style.cssText = 'font-size:34px;height:64px;display:grid;place-items:center';
  shop.addEventListener('click', () => { endEdit(); openShop('item'); });
  strip.append(shop);
  drawSelection();
}
let editBusy = false;
async function placePick(gx, gy) {
  const p = S.pick; if (!p || editBusy) return;
  const old = [p.x, p.y];
  p.x = gx; p.y = gy;
  rebuildItems(); itemCol = itemColliders(); drawEdit();
  editBusy = true;
  try { await rpc('town_place', { p_token: T, p_id: p.id, p_x: gx, p_y: gy, p_rot: p.rot || 0 }); }
  catch (e) { p.x = old[0]; p.y = old[1]; rebuildItems(); itemCol = itemColliders(); drawEdit(); toast(e.message); }
  editBusy = false;
}
$('eDone').addEventListener('click', endEdit);
$('eRot').addEventListener('click', async () => {
  const p = S.pick; if (!p || p.x == null || editBusy) return;
  p.rot = ((p.rot || 0) + 1) % 4; rebuildItems(); itemCol = itemColliders();
  editBusy = true;
  try { await rpc('town_place', { p_token: T, p_id: p.id, p_x: p.x, p_y: p.y, p_rot: p.rot }); } catch (e) { toast(e.message); }
  editBusy = false;
});
$('eStash').addEventListener('click', async () => {
  const p = S.pick; if (!p || editBusy) return;
  const old = [p.x, p.y]; p.x = p.y = null; S.pick = null;
  rebuildItems(); itemCol = itemColliders(); drawEdit();
  editBusy = true;
  try { await rpc('town_place', { p_token: T, p_id: p.id, p_x: null, p_y: null, p_rot: 0 }); toast(eul(ITEM[p.item].name) + ' 가방에 넣었어요.'); }
  catch (e) { p.x = old[0]; p.y = old[1]; rebuildItems(); drawEdit(); toast(e.message); }
  editBusy = false;
});
// 땅 누르기
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
let down = null;
renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down) return;
  const d = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null;
  if (d > 10 || dt > 600 || S.mode !== 'edit') return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (!ray.ray.intersectPlane(plane, hit)) return;
  const c = cellAt(hit.x, hit.z);
  if (!c) { toast('내 땅(말뚝 안쪽)에만 놓을 수 있어요.'); return; }
  const there = S.myItems.find((i) => i.x === c[0] && i.y === c[1]);
  if (S.pick) {
    if (there && there.id === S.pick.id) { S.pick = null; drawEdit(); return; }
    if (!there) { placePick(c[0], c[1]); return; }
  }
  if (there) { S.pick = there; drawEdit(); }
});

// ───────── 버튼 ─────────
$('bShop').addEventListener('click', () => openShop());
$('bCloset').addEventListener('click', () => openCloset());
$('bEdit').addEventListener('click', () => startEdit(null));
$('bFriends').addEventListener('click', openFriends);
$('bHome').addEventListener('click', () => travel(S.info.id));
$('bExit').addEventListener('click', () => location.href = 'index.html');

// ───────── 카메라 ─────────
let camFocus = false, editCam = false;
const tmpV = new THREE.Vector3(), tmpT = new THREE.Vector3();
function updateCamera(dt) {
  const p = me.group.position;
  if (editCam) {
    tmpT.set(0, 0, GRID.z0 + GRID.rows * GRID.cell / 2 - 1);
    controls.target.lerp(tmpT, Math.min(1, dt * 4));
    const k = Math.min(1.9, Math.max(1, 1.25 / camera.aspect));
    const want = tmpV.set(0, 25 * k, tmpT.z + 15 * k);
    if (camera.position.distanceTo(want) > 0.3 && editCamT < 1.5) camera.position.lerp(want, Math.min(1, dt * 5));
    editCamT += dt;
    return;
  }
  editCamT = 0;
  if (camFocus) {
    tmpT.set(p.x, 0.05, p.z);
    controls.target.lerp(tmpT, Math.min(1, dt * 5));
    tmpV.set(p.x + Math.sin(heading) * 3.9, 1.25, p.z + Math.cos(heading) * 3.9);
    camera.position.lerp(tmpV, Math.min(1, dt * 5));
    lastPos.copy(p);
    return;
  }
  // 걷는 만큼 카메라도 따라오기
  const dx = p.x - lastPos.x, dz = p.z - lastPos.z;
  camera.position.x += dx; camera.position.z += dz;
  controls.target.x += dx; controls.target.z += dz;
  controls.target.y += (1.1 - controls.target.y) * Math.min(1, dt * 4);
  lastPos.copy(p);
}
let editCamT = 0;

// 그림자는 양을 따라가요
function updateShadow() {
  const p = S.mode === 'edit' ? controls.target : me.group.position;
  moon.position.set(p.x - 9, 16, p.z + 6);
  moon.target.position.set(p.x, 0, p.z);
  fill.position.copy(camera.position); fill.target.position.copy(controls.target);
}

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
});

// ───────── 돌리기 ─────────
const clock = new THREE.Timer();
let promptTick = 0;
function frame() {
  clock.update();
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.getElapsed();
  moveSheep(dt);
  me.update(dt, t, speedNow);
  if (ownerSheep) ownerSheep.update(dt, t, 0);
  world.update(t);
  for (const it of liveItems) it.userData.update(t);
  snow.update(dt, t, me.group.position.x, me.group.position.z);
  updateCamera(dt);
  controls.update();
  updateShadow();
  if ((promptTick += dt) > 0.15) { promptTick = 0; checkPrompt(); }
  selMesh.material.opacity = 0.6 + Math.sin(t * 6) * 0.3;
  renderer.render(scene, camera);
}

// 테스트용 (화면 확인)
window.__town = { S, me, camera, controls, frame, scene, renderer, openShop, openCloset, openFriends, openBoard, openGuestbook, startEdit, endEdit, enterVillage, placeAt };

// ───────── 시작 ─────────
(async () => {
  try {
    await Promise.all([loadMe(), loadPrices(), loadDir().catch(() => {})]);
    loadBoard().catch(() => {});
    me.setName(S.info.kind === 'teacher' ? S.info.name + ' ' + (S.info.title || '선생님') : S.info.name, '#ffe9a8');
    if (S.avatar) me.setLook(S.avatar.gender, S.avatar.look || {});
    await enterVillage(S.info.id);
  } catch (e) {
    if (/다시 로그인/.test(e.message)) { try { localStorage.removeItem(KEY); } catch (x) {} fail('다시 로그인해 주세요.'); }
    else fail('마을을 불러오지 못했어요. 인터넷을 확인해 주세요. (' + e.message + ')');
    return;
  }
  $('load').hidden = true; $('hud').hidden = false;
  if (coarse) $('joyHint').hidden = false; else $('joyHint').textContent = '방향키나 WASD로 걷기';
  if (!new URLSearchParams(location.search).has('still')) renderer.setAnimationLoop(frame);
  else frame();
  if (!S.avatar || !S.avatar.gender) openCreate();
  else toast((S.info.kind === 'teacher' ? '선생님, ' : '') + '우리 마을에 온 걸 환영해요!');
})();
