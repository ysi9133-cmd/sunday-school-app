// 우리 양 마을 (3D). 데이터는 Supabase RPC (supabase/006_town3d.sql)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import nipplejs from 'nipplejs';
import { createSheep, ACC_INFO, SLOT_NAMES, WOOL_COLORS, BAG_COLORS } from './sheep.js';
import { makeProp, VILLAGE_ITEMS, ITEM, THEMES, ITEM_THEME } from './props.js';
import { createPet } from './pets.js';
import { eventNow, createBigTree, ORN_KINDS, ornament, eggSpots, easterEgg } from './events.js';
import { buildWorld, bake, GRID, cellCenter, cellAt, BOUNDS, SPOTS, STICKERS, stickerIcon } from './world.js';
import { buildChurchHall } from './church.js';
import { model as houseModel, buildHouse, COLORS, PATTERNS, FURNITURE, DEFAULT_HOUSE, patternCss, HOUSE_ITEMS, HITEM, HOUSE_MODELS, HGRID } from './house.js';
import { createPastor, freshGreeting, callName } from './pastor.js';
import { SEASONS, PALETTE, SEASON_NAME, applySeasonVisibility, createFall } from './season.js';
import { createPresence } from './presence.js';
import { cozify } from './cozy.js';
import { preload, VILLAGE_MODELS, model } from './assets.js';
import { sfx, unlock as unlockSound, cycleMode, modeIcon, modeText, getMode, pauseAll, resumeAll } from './sound.js';
import { verseOfDay } from './verses.js';
import { doodlePad } from './doodle.js';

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
await preload([...new Set(VILLAGE_MODELS.concat(HOUSE_MODELS))]);

// ───────── 3D 기본 ─────────
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const SKY = '#e6f5ff';
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 55, 150);
const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 300);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.enablePan = false;
controls.minDistance = 3.5; controls.maxDistance = 22;
controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.42;
controls.rotateSpeed = 0.7;

const hemi = new THREE.HemisphereLight('#f2f8ff', '#7d9a5c', 1.35);
scene.add(hemi);
const moon = new THREE.DirectionalLight('#fff1d6', 2.5);
moon.castShadow = true;
moon.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
{ const R = low ? 14 : 18; Object.assign(moon.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 80 }); } // 폰은 그림자 범위를 조금 좁혀서 가볍게
moon.shadow.radius = 4;
moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.03;
moon.shadow.camera.layers.enable(1); // 양 그림자용 간단한 몸(층 1)도 그림자에 넣어요
scene.add(moon, moon.target);
// 캐릭터가 밤에도 잘 보이게 카메라 쪽에서 은은한 빛
const fill = new THREE.DirectionalLight('#fff6ea', 0.35);
scene.add(fill, fill.target);

const world = buildWorld(THREE, { low });
scene.add(world.group);
const fall = createFall(THREE, low ? 900 : 1600);
scene.add(fall.points);

// ───────── 교회 안 / 집 안 (화면이 바뀌는 방) ─────────
function interiorScene(color, shadowSize) {
  const sc = new THREE.Scene();
  sc.background = new THREE.Color(color);
  const h = new THREE.HemisphereLight('#fff8ee', '#a8865e', 1.7); sc.add(h);
  const d = new THREE.DirectionalLight('#fff1dc', 1.9);
  d.castShadow = true; d.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
  Object.assign(d.shadow.camera, { left: -shadowSize, right: shadowSize, top: shadowSize, bottom: -shadowSize, near: 1, far: 60 });
  d.shadow.bias = -0.0008; d.shadow.normalBias = 0.03;
  d.shadow.camera.layers.enable(1);
  sc.add(d, d.target);
  const f = new THREE.DirectionalLight('#ffffff', 0.45); sc.add(f, f.target);
  return { scene: sc, key: d, fill: f };
}
const hallR = interiorScene('#f3e4cc', 14);
const hall = buildChurchHall(THREE);
cozify(THREE, hall.group);
hallR.scene.add(hall.group);
const pastor = createPastor(THREE);
cozify(THREE, pastor.group, { soften: false });
pastor.group.position.set(hall.spots.pastor[0], 0, hall.spots.pastor[1]);
pastor.group.rotation.y = -0.35;
hallR.scene.add(pastor.group);
hall.colliders.circles.push({ x: hall.spots.pastor[0], z: hall.spots.pastor[1], r: 0.55 });
const houseR = interiorScene('#f3e4cc', 9);
const house = buildHouse(THREE);
cozify(THREE, house.group);
houseR.scene.add(house.group);
let room = 'village';
const curScene = () => room === 'church' ? hallR.scene : room === 'house' ? houseR.scene : scene;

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
  me: {}, season: 'winter', viewSeason: 'winter', viewHouse: {}, hearts: 0, hearted: new Set(), viewOwner: null,
  stickers: [], doodles: [], prayers: [],
};
let doodleSlot = -1;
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
  S.me = r; S.hearted = new Set(r.hearted || []);
  drawStar();
}
async function loadPrices() {
  const [a, b] = await Promise.all([sb.from('village_shop').select('item,price'), sb.from('avatar_shop').select('item,slot,price')]);
  if (!a.error) for (const r of a.data) S.prices.village[r.item] = r.price;
  if (!b.error) for (const r of b.data) S.prices.avatar[r.item] = r.price;
  S.pricesLoaded = !a.error && !b.error && a.data.length > 0;
}
async function loadBoard() {
  const { data, error } = await sb.from('board_posts').select('id,author,title,body,created_at').order('created_at', { ascending: false }).limit(40);
  if (!error) S.board = data;
  hall.setBoardCount(S.board.length);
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
    const p = cozify(THREE, makeProp(THREE, it.item));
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
    if (info.r > 0) out.circles.push({ x, z, r: info.r, top: info.top });
    else { const wide = (it.rot || 0) % 2 === 0; const hw = it.item === 'fence' ? 1 : 0.9, hd = it.item === 'fence' ? 0.15 : 0.35; out.boxes.push(wide ? { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd, top: info.top } : { minX: x - hd, maxX: x + hd, minZ: z - hw, maxZ: z + hw, top: info.top }); }
  }
  return out;
}
let itemCol = { circles: [], boxes: [] };

async function enterVillage(ownerId) {
  S.view = ownerId; S.pick = null;
  const r = await rpc('town_village', { p_owner: ownerId });
  S.viewItems = r.items || []; S.guestbook = r.guestbook || []; S.viewAvatar = r.avatar;
  S.viewSeason = r.season || 'winter'; S.viewHouse = r.house || {}; S.hearts = r.hearts || 0; S.viewOwner = r.owner;
  const o = r.owner;
  const label = ownerLabel(o) + '의 마을';
  world.setTitle(label);
  $('title').textContent = isMine() ? '🏠 ' + label : '👀 ' + label + ' 구경';
  applySeason(S.viewSeason);
  world.setBirthday(!!r.bday);
  S.stickers = r.stickers || []; world.setStickers(S.stickers);
  S.viewDoodles = r.doodles || 0;
  drawHeart();
  updateHud();
  // 주인 양
  if (ownerSheep) { scene.remove(ownerSheep.group); ownerSheep.dispose(); ownerSheep = null; }
  if (!isMine()) {
    const av = r.avatar || {};
    ownerSheep = createSheep(THREE, { gender: av.gender, look: av.look || {}, name: ownerLabel(o) });
    ownerSheep.group.position.set(SPOTS.owner[0], 0, SPOTS.owner[1]);
    scene.add(ownerSheep.group);
  }
  rebuildItems();
  itemCol = itemColliders();
  if (!isMine()) rpc('town_visit', { p_token: T, p_owner: ownerId }).catch(() => {});
  setupEggs();
  // 입구에서 시작
  room = 'village'; others.clear();
  placeAt(SPOTS.spawn[0], SPOTS.spawn[1], Math.PI);
  if (r.bday) setTimeout(() => toast('🎂 오늘은 ' + ownerLabel(o) + ' 생일! 방명록에 축하를 남겨요', 5000), 600);
}

// ───────── 계절 ─────────
function applySeason(season) {
  const P = PALETTE[season] || PALETTE.winter;
  S.season = season;
  scene.background.set(P.fogColor); scene.fog.color.set(P.fogColor);
  if (S.mode !== 'edit') { scene.fog.near = P.fog[0]; scene.fog.far = P.fog[1]; }
  hemi.color.set(P.hemi[0]); hemi.groundColor.set(P.hemi[1]); hemi.intensity = P.hemi[2];
  moon.color.set(P.key[0]); moon.intensity = P.key[1];
  renderer.toneMappingExposure = P.exposure;
  world.setSeason(season);
  applySeasonVisibility(world.group, season);
  applySeasonVisibility(hall.group, season);
  fall.set(P.fall);
}
function openSeason() {
  openSheet('계절 고르기', (body) => {
    body.append(el('p', '', '내 마을의 계절을 골라요. 놀러 온 친구에게도 이 계절로 보여요.'));
    const g = el('div', 'seasons');
    const bg = { spring: '#ffe6ee', summer: '#dff3ff', autumn: '#ffefd9', winter: '#eef1ff' };
    for (const [k, n, ic] of SEASONS) {
      const b = el('button', S.season === k ? 'on' : ''); b.type = 'button'; b.style.background = bg[k];
      b.append(el('b', '', ic), document.createTextNode(n));
      b.addEventListener('click', async () => {
        applySeason(k); S.viewSeason = k;
        g.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        try { await rpc('town_set_season', { p_token: T, p_season: k }); toast(SEASON_NAME[k] + '이 되었어요! ' + ic); }
        catch (e) { toast(e.message); }
      });
      g.append(b);
    }
    body.append(g);
  }, null, true);
}

// ───────── 하트 ─────────
function drawHeart() {
  const b = $('bHeart');
  const on = S.hearted.has(S.view);
  b.textContent = (isMine() ? '❤️ ' : on ? '❤️ ' : '🤍 ') + S.hearts;
  b.title = isMine() ? '친구들이 준 하트' : on ? '하트를 줬어요 (다시 누르면 취소)' : '이 마을에 하트 주기';
}
$('bHeart').addEventListener('click', async () => {
  if (isMine()) { toast('친구들이 내 마을에 하트를 ' + S.hearts + '개 줬어요! ❤️'); return; }
  const b = $('bHeart'); b.disabled = true;
  try {
    const r = await rpc('town_heart', { p_token: T, p_owner: S.view });
    S.hearts = r.hearts; if (r.on) S.hearted.add(S.view); else S.hearted.delete(S.view);
    drawHeart();
    if (r.on) { me.emote('happy', 1.6); me.say('❤️'); toast('하트를 줬어요! ❤️'); }
  } catch (e) { toast(e.message); }
  b.disabled = false;
});

// ───────── 오른쪽 ☰ 메뉴 (버튼을 한곳에 접어 둬요) ─────────
function closeMenu() { $('menu').hidden = true; $('bMenu').classList.remove('on'); $('bMenu').setAttribute('aria-expanded', 'false'); }
function closeEmo() { $('emoPop').hidden = true; $('eMore').classList.remove('on'); $('eMore').setAttribute('aria-expanded', 'false'); }
$('bMenu').addEventListener('click', () => {
  const open = $('menu').hidden; closeEmo();
  $('menu').hidden = !open; $('bMenu').classList.toggle('on', open); $('bMenu').setAttribute('aria-expanded', String(open));
});
$('menu').addEventListener('click', (e) => { if (e.target.closest('button')) setTimeout(closeMenu, 0); });

// ───────── 화면(HUD) 버튼 보이기 ─────────
function updateHud() {
  const v = room === 'village', mine = isMine();
  $('bFriends').hidden = !v;
  $('visitBar').hidden = !v || mine;
  $('bHeart').hidden = !v;
  $('bOut').hidden = v;
  $('side').hidden = false; closeMenu();
  for (const id of ['bShop', 'bCloset', 'bEdit', 'bSeason']) $(id).hidden = !v;
  $('bMission').hidden = !(v && mine);
  $('bPraise').hidden = room !== 'church';
  const ev = EVT; $('bEvent').hidden = !(v && ev); if (ev) $('bEvent').firstChild.textContent = ev.icon;
  $('bDeco').hidden = room !== 'house';
  $('bFurn').hidden = room !== 'house';
  if (room === 'church') $('title').textContent = '⛪ 교회' + (others.size ? ' · 친구 ' + others.size + '명' : '');
  else if (room === 'house') $('title').textContent = mine ? '🏠 우리 집' : '👀 ' + ownerLabel(S.viewOwner) + '의 집';
  else { const label = ownerLabel(S.viewOwner) + '의 마을'; $('title').textContent = mine ? '🏠 ' + label : '👀 ' + label + ' 구경'; }
}

// ───────── 방 바꾸기 (화면 전환) ─────────
let switching = false;
async function goRoom(next) {
  if (switching || S.mode !== 'walk') return;
  switching = true;
  closeTalk(); setPrompt(null); closeSheet(true);
  $('fade').classList.add('on');
  await new Promise((r) => setTimeout(r, 360));
  const prev = room;
  if (me.sitting) standUp(true);
  curScene().remove(me.group);
  room = next;
  curScene().add(me.group);
  if (next === 'church') {
    applySeasonVisibility(hall.group, S.season);
    controls.maxDistance = 16; controls.minDistance = 3;
    placeAt(hall.spots.spawn[0], hall.spots.spawn[1], Math.PI);
    loadBoard().catch(() => {});
    loadRanking().catch(() => {});
    presence.join('church');
  } else if (next === 'house') {
    house.setDeco(isMine() ? S.myHouse || S.viewHouse : S.viewHouse);
    S.doodles = []; house.setDoodles([]); loadDoodles().catch(() => {});
    const k = Math.min(2, Math.max(1, 1.3 / camera.aspect));
    controls.maxDistance = 10 * k; controls.minDistance = 2.5;
    placeAt(house.spots.spawn[0], house.spots.spawn[1], Math.PI);
    camera.position.set(0, 7 * k, house.spots.spawn[1] + 6.2 * k - 1.5);
    controls.target.set(0, 1, house.spots.spawn[1] - 1.5);
  } else {
    controls.maxDistance = 22; controls.minDistance = 3.5;
    presence.leave();
    // 나오면 방금 나온 건물(교회·집)이 보이게 카메라를 바깥쪽에 둬요
    if (prev === 'church') { placeAt(SPOTS.churchDoor[0] - 1.2, SPOTS.churchDoor[1], -Math.PI / 2); camFacing(SPOTS.churchDoor); }
    else { placeAt(SPOTS.cabinDoor[0], SPOTS.cabinDoor[1] + 1.2, 0); camFacing(SPOTS.cabinDoor); }
  }
  if (prev === 'church' && next !== 'church') presence.leave();
  updateHud();
  controls.update();
  frame();
  $('fade').classList.remove('on');
  switching = false;
  if (tut && next !== 'village') tutDone('door');
  if (next === 'church') toast('환영해요! 앞에 전도사님이 계셔요 😊', 3200);
  if (next === 'house') toast(isMine() ? '우리 집이에요! ☰ 메뉴에서 🎨 색·무늬, 🛋️ 가구' : ownerLabel(S.viewOwner) + '의 집 구경 중 · 벽 액자에 그림을 그려 줘요', 3600);
}
$('bOut').addEventListener('click', () => goRoom('village'));

function placeAt(x, z, face) {
  me.group.position.set(x, 0, z); me.group.rotation.y = face;
  vy = 0; airborne = false; me.setAir(false);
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
addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  keys.add(e.key.toLowerCase());
  if (e.key === ' ' && !e.repeat) { e.preventDefault(); doJump(); }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

function collide(p, r) {
  const sets = room === 'church' ? [hall.colliders] : room === 'house' ? [house.colliders] : [world.colliders, itemCol];
  const B = room === 'church' ? hall.bounds : room === 'house' ? house.bounds : BOUNDS;
  for (const set of sets) {
    for (const c of set.circles) {
      if (c.top != null && p.y >= c.top - 0.08) continue; // 위에 올라서 있으면 안 막혀요
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + r;
      if (d < min && d > 1e-4) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
    }
    for (const b of set.boxes) {
      if (b.top != null && p.y >= b.top - 0.08) continue;
      const cx = Math.max(b.minX, Math.min(p.x, b.maxX)), cz = Math.max(b.minZ, Math.min(p.z, b.maxZ));
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d < r) {
        if (d > 1e-4) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; }
        else { const l = p.x - b.minX, rr = b.maxX - p.x, t = p.z - b.minZ, bt = b.maxZ - p.z, m = Math.min(l, rr, t, bt); if (m === l) p.x = b.minX - r; else if (m === rr) p.x = b.maxX + r; else if (m === t) p.z = b.minZ - r; else p.z = b.maxZ + r; }
      }
    }
  }
  p.x = Math.max(B.minX, Math.min(B.maxX, p.x));
  p.z = Math.max(B.minZ, Math.min(B.maxZ, p.z));
}

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), mv = new THREE.Vector3(), cand = new THREE.Vector3();
// 점프와 높이 (교회 무대·계단은 점프해서 올라가요)
const GRAV = 24, JUMP_V = 7.4, STEP_UP = 0.18, WALK = 4.5, NO_PLAT = [];
let vy = 0, airborne = false, stepDist = 0;
const platformsNow = () => room === 'church' ? hall.platforms : NO_PLAT;
const topSets = () => room === 'church' ? [hall.tops] : room === 'house' ? [house.colliders] : [itemCol];
function groundAt(x, z) {
  let g = 0;
  for (const q of platformsNow()) if (x > q.minX && x < q.maxX && z > q.minZ && z < q.maxZ) g = Math.max(g, q.top);
  // 침대·의자·탁자·돌멩이·벤치·피아노 의자 위 (점프해서 올라가요)
  for (const C of topSets()) {
    for (const c of C.circles) if (c.top != null && Math.hypot(x - c.x, z - c.z) < c.r + 0.15) g = Math.max(g, c.top);
    for (const b of C.boxes) if (b.top != null && x > b.minX - 0.1 && x < b.maxX + 0.1 && z > b.minZ - 0.1 && z < b.maxZ + 0.1) g = Math.max(g, b.top);
  }
  return g;
}
function doJump() {
  if (S.mode !== 'walk' || sheetOpen || switching) return;
  if (me.sitting) { standUp(); return; }
  if (airborne) return;
  vy = JUMP_V; airborne = true; me.setAir(true); sfx.jump();
  if (tut) tutDone('jump');
}
function moveSheep(dt) {
  let ix = input.x, iy = input.y;
  if (keys.has('arrowup') || keys.has('w')) iy += 1;
  if (keys.has('arrowdown') || keys.has('s')) iy -= 1;
  if (keys.has('arrowleft') || keys.has('a')) ix -= 1;
  if (keys.has('arrowright') || keys.has('d')) ix += 1;
  const mag = Math.min(1, Math.hypot(ix, iy));
  const p = me.group.position;
  if (S.mode !== 'walk' || sheetOpen || switching) { speedNow = 0; return; }
  if (me.sitting) { if (mag > 0.3) standUp(); else { speedNow = 0; return; } }
  fwd.subVectors(controls.target, camera.position).setY(0).normalize();
  right.crossVectors(fwd, THREE.Object3D.DEFAULT_UP).normalize();
  if (mag > 0.05) {
    mv.set(0, 0, 0).addScaledVector(right, ix).addScaledVector(fwd, iy).normalize();
    const sp = WALK * mag;
    // 높은 곳(무대)은 걸어서 못 올라가고 점프해야 해요
    const tooHigh = (x, z) => groundAt(x + mv.x * 0.3, z + mv.z * 0.3) > p.y + STEP_UP;
    cand.copy(p).addScaledVector(mv, sp * dt);
    if (tooHigh(cand.x, cand.z)) {
      if (!tooHigh(cand.x, p.z)) cand.z = p.z;
      else if (!tooHigh(p.x, cand.z)) cand.x = p.x;
      else cand.set(p.x, p.y, p.z);
    }
    p.x = cand.x; p.z = cand.z;
    collide(p, 0.38);
    const target = Math.atan2(mv.x, mv.z);
    let d = target - heading; d = Math.atan2(Math.sin(d), Math.cos(d));
    heading += d * Math.min(1, dt * 12);
    me.group.rotation.y = heading;
    speedNow = sp;
    if (!airborne && (stepDist += sp * dt) > 0.8) { stepDist = 0; sfx.step(room === 'village' ? 'grass' : 'wood'); }
    if (tut) tutDone('walk');
  } else speedNow = 0;
  // 위아래 (점프·떨어지기·계단)
  const g = groundAt(p.x, p.z);
  if (airborne || p.y > g + 0.01) {
    if (!airborne) { airborne = true; vy = 0; me.setAir(true); }
    p.y += vy * dt - 0.5 * GRAV * dt * dt; vy -= GRAV * dt; // 프레임이 느려도 점프 높이가 같게
    if (p.y <= g) {
      p.y = g; vy = 0; airborne = false; me.setAir(false); sfx.land();
      // 강대상 발판에 올라서면 친구들 쪽(앞)을 봐요
      const pl = platformsNow().find((q) => q.face != null && p.x > q.minX && p.x < q.maxX && p.z > q.minZ && p.z < q.maxZ);
      if (pl) { heading = pl.face; me.group.rotation.y = heading; me.emote('wave', 2); }
    }
  } else p.y = g;
}

// ───────── 가까이 가면 버튼 ─────────
let promptKind = null;
function checkPrompt() {
  if (S.mode !== 'walk' || switching) { setPrompt(null); return; }
  const p = me.group.position;
  const near = (spot, d) => Math.hypot(p.x - spot[0], p.z - spot[1]) < d;
  if (room === 'village') {
    if (near(SPOTS.churchDoor, 2.4)) setPrompt('church');
    else if (near(SPOTS.cabinDoor, 1.9)) setPrompt('house');
    else if (near(SPOTS.guestbook, 2.3)) setPrompt('guestbook');
    else if (near(SPOTS.stickers, 1.9)) setPrompt('stickers');
    else if (ownerSheep && near(SPOTS.owner, 2.2)) setPrompt('hello');
    else if (near(SPOTS.prayer, 3.2)) setPrompt('prayer');
    else if (xmasTree && near(XMAS_SPOT, 4.3)) setPrompt('xmas');
    else setPrompt(null);
  } else if (room === 'church') {
    const sp = hall.spots;
    if (me.sitting) setPrompt('stand');
    else if (near(sp.exit, 2.2)) setPrompt('exit');
    else if (near(sp.pastor, 2.5)) setPrompt('pastor');
    else if (near(sp.stamp, 1.9)) setPrompt('stamp');
    else if (near(sp.scroll, 2.0)) setPrompt('quiz');
    else if (near(sp.board, 2.8)) setPrompt('board');
    else if (near(sp.rank, 2.4)) setPrompt('rank');
    else if (nearSeat(1.1)) setPrompt('sit');
    else setPrompt(null);
  } else {
    if (near(house.spots.exit, 1.6)) setPrompt('exit');
    else {
      let fi = -1;
      house.frameSpots.forEach((f, i) => { if (fi < 0 && near(f, 1.5)) fi = i; });
      if (fi >= 0) { doodleSlot = fi; setPrompt('doodle' + fi); } else setPrompt(null);
    }
  }
}
function setPrompt(k) {
  if (k === promptKind) return;
  promptKind = k;
  const b = $('prompt');
  b.hidden = !k;
  const T2 = {
    board: '📋 선생님 게시판' + (S.board.length ? ' (' + S.board.length + ')' : ''),
    guestbook: '📖 방명록 ' + (S.guestbook.length ? '(' + S.guestbook.length + ')' : '쓰기'),
    hello: '👋 인사하기', church: '⛪ 교회 들어가기',
    house: isMine() ? '🏠 우리 집 들어가기' : '🏠 ' + (S.viewOwner ? ownerLabel(S.viewOwner) : '') + '의 집 구경하기',
    exit: '🚪 마을로 나가기', pastor: '👋 전도사님께 인사하기', stamp: '✅ 출석 도장 찍기', quiz: '📜 말씀 퀴즈',
    prayer: '🙏 기도 나무', xmas: '🎄 트리에 장식 달기', stickers: '⭐ 칭찬 스티커' + (S.stickers.length ? ' (' + S.stickers.length + ')' : ''), rank: '🏆 우리 반 순위표',
    sit: nearSeat(1.1) && nearSeat(1.1).y < 0.3 ? '🟣 방석에 앉기' : '🪑 의자에 앉기', stand: '🙋 일어나기',
  };
  if (k && k.startsWith('doodle')) { const d = S.doodles[+k.slice(6)]; b.textContent = d ? '🖼️ ' + d.writer_name + '의 그림 보기' : '🖍️ 빈 액자에 그림 그리기'; return; }
  if (k) b.textContent = T2[k];
}
$('prompt').addEventListener('click', () => {
  const k = promptKind;
  if (k === 'board') openBoard();
  else if (k === 'guestbook') openGuestbook();
  else if (k === 'church') { sfx.door(); goRoom('church'); }
  else if (k === 'house') { sfx.door(); goRoom('house'); }
  else if (k === 'exit') goRoom('village');
  else if (k === 'pastor') greetPastor();
  else if (k === 'stamp') attend();
  else if (k === 'quiz') openQuiz();
  else if (k === 'sit') sitDown();
  else if (k === 'stand') standUp();
  else if (k === 'prayer') openPrayer();
  else if (k === 'stickers') openStickers();
  else if (k === 'xmas') openXmas();
  else if (k === 'rank') openRanking();
  else if (k && k.startsWith('doodle')) openDoodle(+k.slice(6));
  else if (k === 'hello' && ownerSheep) {
    ownerSheep.emote('wave'); me.emote('wave');
    ownerSheep.say('안녕! 놀러 와 줘서 고마워!');
    const o = ownerSheep.group.position, p = me.group.position;
    heading = Math.atan2(o.x - p.x, o.z - p.z); me.group.rotation.y = heading;
    ownerSheep.group.rotation.y = Math.atan2(p.x - o.x, p.z - o.z);
  }
});

// ───────── 교회: 의자·방석에 앉기 ─────────
let curSeat = null;
function seatList() {
  const out = [];
  for (const s of hall.seats) out.push({ x: s[0], z: s[1], y: 0.42, face: Math.PI, stand: [s[0], s[1] - 0.9], near: [s[0], s[1] - 0.8] });
  for (const c of hall.cushions) out.push({ x: c.x, z: c.z, y: c.y, face: c.face, stand: [c.x + c.back[0], c.z + c.back[1]], near: [c.x, c.z] });
  return out;
}
let seats = null;
function nearSeat(d) {
  if (!seats) seats = seatList();
  const p = me.group.position; let best = null, bd = d;
  for (const s of seats) { const k = Math.hypot(p.x - s.near[0], p.z - s.near[1]); if (k < bd) { bd = k; best = s; } }
  return best;
}
function sitDown() {
  const s = nearSeat(1.3); if (!s) return;
  me.group.position.set(s.x, s.y, s.z); heading = s.face; me.group.rotation.y = heading;
  vy = 0; airborne = false; me.setAir(false);
  curSeat = s; me.sit(true); setPrompt(null); sfx.pop();
}
function standUp(silent) {
  if (!me.sitting) return;
  me.sit(false);
  const s = curSeat; curSeat = null;
  if (s) { me.group.position.x = s.stand[0]; me.group.position.z = s.stand[1]; }
  me.group.position.y = groundAt(me.group.position.x, me.group.position.z);
  if (!silent) setPrompt(null);
}

// ───────── 교회: 전도사님 ─────────
let talkLines = [], talkI = 0, talkTimer = 0;
function greetPastor() {
  const p = me.group.position, q = pastor.group.position;
  pastor.group.rotation.y = Math.atan2(p.x - q.x, p.z - q.z);
  heading = Math.atan2(q.x - p.x, q.z - p.z); me.group.rotation.y = heading;
  const lines = freshGreeting({
    name: S.info.name, kind: S.info.kind, title: S.info.title,
    bday: isBirthday(S.me.birth, S.me.today), otherBdays: (S.me.bdays || []).map((b) => b.name),
    isSunday: S.me.is_sunday, attended: S.me.attended_today, quiz: S.me.quiz, quizDone: S.me.quiz_done,
    season: S.season, hour: new Date().getHours(),
  });
  pastor.wave(); pastor.talk(2.4);
  pastor.say(S.info.kind === 'teacher' ? S.info.name + ' ' + (S.info.title || '선생님') + '!' : callName(S.info.name) + '!');
  me.emote('wave', 2);
  talkLines = lines; talkI = 0; showTalk();
}
function showTalk() {
  const box = $('talk'); box.hidden = false; $('prompt').style.visibility = 'hidden';
  const text = talkLines[talkI] || ''; const t = $('talkText');
  let n = 0; clearInterval(talkTimer);
  t.textContent = '';
  talkTimer = setInterval(() => { n += 1; t.textContent = text.slice(0, n); if (n >= text.length) clearInterval(talkTimer); }, 28);
  pastor.talk(Math.min(3, text.length * 0.05));
  box.querySelector('.tnext').textContent = talkI < talkLines.length - 1 ? '눌러서 계속 ▶' : '눌러서 닫기 ✕';
}
function closeTalk() { $('talk').hidden = true; $('prompt').style.visibility = ''; clearInterval(talkTimer); }
$('talk').addEventListener('click', () => {
  const text = talkLines[talkI] || '';
  if ($('talkText').textContent.length < text.length) { clearInterval(talkTimer); $('talkText').textContent = text; return; }
  talkI += 1;
  if (talkI >= talkLines.length) closeTalk(); else showTalk();
});
function isBirthday(birth, today) { return !!(birth && today && birth.slice(5) === String(today).slice(5)); }

// ───────── 교회: 출석 도장 ─────────
let fxTimer = 0;
function showFx(stampText, text, ms = 2600) {
  $('fxStamp').textContent = stampText; $('fxStamp').hidden = !stampText;
  $('fxText').textContent = text; $('fxText').hidden = !text;
  $('fx').hidden = true; void $('fx').offsetWidth; $('fx').hidden = false;
  clearTimeout(fxTimer); fxTimer = setTimeout(() => ($('fx').hidden = true), ms);
}
let stampAnim = 0;
async function attend() {
  stampAnim = 1;
  try {
    const r = await rpc('town_attend', { p_token: T });
    if (r.teacher) { sfx.stamp(); showFx('출석', '선생님은 연습이에요 😊'); toast('출석 도장 = 하루 한 번, 달란트 ' + (S.me.attend_talent || 2) + '개', 4000); }
    else if (r.not_sunday) { toast('출석 도장은 주일에만 찍어요 😊', 3500); pastor.say('주일에 만나자!'); pastor.wave(); }
    else if (r.already) toast('오늘 출석 완료! 내일 또 찍어요 (모두 ' + r.count + '번) 👍', 3500);
    else {
      sfx.stamp();
      showFx('출석', '★ 달란트 +' + r.talent + '  ·  지금까지 ' + r.count + '번', 3200);
      me.emote('happy'); me.say('출석했어요! ✓'); pastor.wave(); pastor.say(callName(S.info.name) + ', 잘했어!');
      await loadMe();
    }
  } catch (e) { toast(e.message); }
}

// ───────── 교회: 말씀 퀴즈 ─────────
const stripP = (w) => w.replace(/[.,!?;:"'“”‘’()「」『』·…]/g, '');
function makeQuiz(verse) {
  const words = verse.split(/\s+/).filter(Boolean);
  const idx = words.map((w, i) => [stripP(w), i]).filter(([w]) => w.length >= 2).map(([, i]) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  const picks = idx.slice(0, Math.min(3, idx.length)).sort((a, b) => a - b);
  const pool = [...new Set(words.map(stripP).filter((w) => w.length >= 2))];
  const extra = ['사랑', '하나님', '믿음', '기쁨', '평안', '은혜', '소망', '감사', '예수님', '말씀'];
  return picks.map((i) => {
    const ans = stripP(words[i]);
    const opts = pool.filter((w) => w !== ans).sort(() => Math.random() - 0.5).slice(0, 3);
    for (const e of extra) { if (opts.length >= 3) break; if (e !== ans && !opts.includes(e)) opts.push(e); }
    return { i, ans, choices: [ans, ...opts].sort(() => Math.random() - 0.5) };
  });
}
function verseEl(words, blankI, ref) {
  const d = el('div', 'verse');
  words.forEach((w, i) => {
    if (i === blankI) { const core = stripP(w); const k = w.indexOf(core); if (k > 0) d.append(w.slice(0, k)); d.append(el('span', 'blank', core)); d.append(w.slice(k + core.length) + ' '); }
    else d.append(w + ' ');
  });
  d.append(el('span', 'ref', ref));
  return d;
}
function openQuiz() {
  const q = S.me.quiz;
  openSheet('말씀 퀴즈 📜', (body) => {
    if (!q) {
      body.append(el('p', 'empty', '아직 이번 주 말씀이 없어요. 선생님이 곧 올려 주실 거예요!'));
      if (isTeacher) quizForm(body);
      return;
    }
    const words = q.verse.split(/\s+/).filter(Boolean);
    body.append(el('p', '', '이번 주 암송 말씀이에요. 소리 내어 읽어 보고, 퀴즈를 풀어요!'));
    body.append(verseEl(words, -1, q.ref));
    const go = el('button', 'btn gold', S.me.quiz_done ? '다시 풀어 보기 (달란트는 한 번만)' : '퀴즈 풀기 (맞히면 ★' + (S.me.quiz_talent || 2) + ')');
    go.style.cssText = 'width:100%;min-height:54px;font-size:18px';
    go.addEventListener('click', () => runQuiz(q, words, makeQuiz(q.verse), 0));
    body.append(go);
    if (isTeacher) quizForm(body);
  });
}
function runQuiz(q, words, qs, n) {
  if (n >= qs.length) { finishQuiz(q); return; }
  const cur = qs[n];
  openSheet('말씀 퀴즈 ' + (n + 1) + ' / ' + qs.length, (body) => {
    body.append(el('p', '', '빈칸에 들어갈 낱말을 골라요!'));
    body.append(verseEl(words, cur.i, q.ref));
    const c = el('div', 'choices'), m = el('div', 'msg');
    for (const ch of cur.choices) {
      const b = el('button', '', ch); b.type = 'button';
      b.addEventListener('click', () => {
        if (ch === cur.ans) { b.classList.add('good'); me.emote('happy', 1); setTimeout(() => runQuiz(q, words, qs, n + 1), 550); }
        else { b.classList.remove('bad'); void b.offsetWidth; b.classList.add('bad'); m.textContent = '아쉬워요! 다시 골라 봐요.'; }
      });
      c.append(b);
    }
    body.append(c, m);
  });
}
async function finishQuiz(q) {
  closeSheet();
  try {
    const r = await rpc('quiz_solve', { p_token: T, p_quiz: q.id });
    if (r.already) showFx('', '다 맞혔어요! 참 잘했어요 📖', 2600);
    else { showFx('정답', r.talent ? '★ 달란트 +' + r.talent : '다 맞혔어요! 📖', 3000); await loadMe(); }
    me.emote('happy'); me.say('말씀 다 외웠어요!');
  } catch (e) { toast(e.message); }
}
function quizForm(body) {
  const f = el('div', 'form'); f.style.marginTop = '16px';
  const ref = el('input'); ref.type = 'text'; ref.maxLength = 40; ref.placeholder = '장절 (예: 요한복음 3:16)';
  const tx = el('textarea'); tx.rows = 3; tx.maxLength = 300; tx.placeholder = '말씀 (예: 하나님이 세상을 이처럼 사랑하사…)';
  const b = el('button', 'btn main', '이번 주 말씀으로 올리기'), m = el('div', 'msg');
  b.addEventListener('click', async () => {
    b.disabled = true;
    try { await rpc('quiz_set', { p_token: T, p_ref: ref.value, p_verse: tx.value }); await loadMe(); toast('이번 주 말씀을 올렸어요!'); openQuiz(); }
    catch (e) { m.textContent = e.message; b.disabled = false; }
  });
  f.append(el('b', '', '선생님: 이번 주 말씀 바꾸기'), ref, tx, b, m); body.append(f);
}

// ───────── 집 꾸미기 (무료) ─────────
let decoTab = 'bed', decoTimer = 0;
function openDeco(tab) {
  if (tab) decoTab = tab;
  const d = { ...DEFAULT_HOUSE, ...(S.myHouse || S.viewHouse || {}) };
  openSheet('방 꾸미기 (무료)', (body) => {
    body.append(tabsEl(FURNITURE, decoTab, (k) => { decoTab = k; openDeco(); }));
    const cur = d[decoTab] || { c: 0, p: 0 };
    body.append(el('b', '', '색깔'));
    const sw = el('div', 'swatches');
    COLORS.forEach(([n, hex], i) => { const b = el('button', cur.c === i ? 'on' : ''); b.type = 'button'; b.style.background = hex; b.setAttribute('aria-label', n); b.title = n; b.addEventListener('click', () => setDeco(decoTab, { c: i, p: cur.p })); sw.append(b); });
    body.append(sw, el('b', '', '무늬'));
    const pt = el('div', 'pats');
    PATTERNS.forEach((n, i) => { const b = el('button', cur.p === i ? 'on' : ''); b.type = 'button'; const img = el('img'); img.alt = ''; img.src = patternCss(cur.c, i); b.append(img, document.createTextNode(n)); b.addEventListener('click', () => setDeco(decoTab, { c: cur.c, p: i })); pt.append(b); });
    body.append(pt);
  }, null, true);
}
function setDeco(k, v) {
  S.myHouse = { ...DEFAULT_HOUSE, ...(S.myHouse || S.viewHouse || {}), [k]: v };
  house.setDeco(S.myHouse);
  me.emote('happy', 1);
  clearTimeout(decoTimer);
  decoTimer = setTimeout(() => rpc('town_house_save', { p_token: T, p_house: S.myHouse }).then(() => { S.viewHouse = S.myHouse; }).catch((e) => toast(e.message)), 500);
  openDeco();
}
$('bDeco').addEventListener('click', () => openDeco());
$('bSeason').addEventListener('click', openSeason);

// ───────── 생일 입력 ─────────
function openBirth(after) {
  openSheet('생일을 알려 주세요 🎂', (body) => {
    body.append(el('p', '', '생일이 되면 내 마을에 풍선과 케이크가 생기고, 전도사님이 축하해 줘요!'));
    const inp = el('input'); inp.type = 'date'; inp.max = String(S.me.today || '').slice(0, 10); inp.min = '1930-01-01'; inp.setAttribute('aria-label', '생년월일');
    if (S.me.birth) inp.value = S.me.birth;
    const m = el('div', 'msg');
    const row = el('div', 'big2');
    const later = el('button', 'btn', '다음에 할게요'), ok = el('button', 'btn gold', '저장하기');
    later.style.minHeight = ok.style.minHeight = '54px';
    later.addEventListener('click', () => { try { localStorage.setItem('birth.skip', String(S.me.today)); } catch (e) {} closeSheet(); });
    ok.addEventListener('click', async () => {
      if (!inp.value) { m.textContent = '생년월일을 골라 주세요.'; return; }
      ok.disabled = true;
      try { await rpc('town_set_birth', { p_token: T, p_birth: inp.value }); await loadMe(); closeSheet(); toast('고마워요! 생일에 깜짝 선물이 있을 거예요 🎁'); }
      catch (e) { m.textContent = e.message; ok.disabled = false; }
    });
    row.append(later, ok);
    body.append(inp, row, m);
  }, after);
}

// ───────── 표정 ─────────
const EMOTE_TEXT = {
  happy: ['하하! 😄', '신난다!', '좋아요! 😆', '행복해요!'], wave: ['안녕! 👋', '반가워!', '하이~ 👋', '여기야!'],
  pray: ['기도해요 🙏', '아멘 🙏', '감사합니다 🙏', '사랑해요 하나님'], cry: ['흑흑 😢', '슬퍼요…', '엉엉 😭'],
};
function doEmote(name) {
  const list = EMOTE_TEXT[name], text = list[Math.floor(Math.random() * list.length)];
  me.emote(name, name === 'pray' ? 4 : 3.2); me.say(text, 3); sfx.pop();
  if (room === 'church') presence.emote(name, text);
}
$('eHappy').addEventListener('click', () => doEmote('happy'));
$('eWave').addEventListener('click', () => doEmote('wave'));
$('ePray').addEventListener('click', () => doEmote('pray'));
$('eCry').addEventListener('click', () => doEmote('cry'));
// 머리 위 이모티콘 (하트·물음표·박수…)
$('eMore').addEventListener('click', () => { const open = $('emoPop').hidden; closeMenu(); $('emoPop').hidden = !open; $('eMore').classList.toggle('on', open); $('eMore').setAttribute('aria-expanded', String(open)); });
['eHappy', 'eWave', 'ePray', 'eCry'].forEach((id) => $(id).addEventListener('click', () => setTimeout(closeEmo, 0)));
document.querySelectorAll('#emoPop [data-pop]').forEach((b) => b.addEventListener('click', () => {
  const ic = b.dataset.pop; me.pop(ic); sfx.pop();
  if (ic === '👏') me.emote('happy', 1.4);
  if (room === 'church') presence.emote('pop', ic);
  closeEmo();
}));
// ───────── 함께 찬양 (교회) ─────────
// 누르면 내 양이 춤추며 찬양하고, 교회에 있는 친구들에게도 보여요. 2명 이상이 같이 하면 "다 같이 찬양" 효과!
const praisers = new Map(); // id → 끝나는 시간
let praiseUntil = 0, praiseBig = 0;
function praiseCount() { const now = performance.now(); let n = now < praiseUntil ? 1 : 0; for (const [id, t] of praisers) { if (t > now && others.has(id)) n++; else if (t <= now) praisers.delete(id); } return n; }
function checkPraiseTogether() {
  const n = praiseCount();
  if (n >= 2 && performance.now() > praiseBig) {
    praiseBig = performance.now() + 7000;
    showFx('🎶', '다 같이 찬양해요! (' + n + '명)', 2600); sfx.praise(true);
    pastor.wave(); pastor.say('할렐루야! 🎶');
  }
}
$('bPraise').addEventListener('click', () => {
  if (room !== 'church') return;
  if (me.sitting) standUp(true);
  praiseUntil = performance.now() + 6500;
  me.dance(6.5); sfx.praise(false);
  const songs = ['🎵 하나님은 사랑이야~', '🎶 할렐루야!', '🎵 기뻐하며 찬양해!', '🎶 예수님 사랑해요'];
  me.say(songs[Math.floor(Math.random() * songs.length)], 3);
  for (let i = 0; i < 4; i++) setTimeout(() => me.pop(i % 2 ? '🎶' : '🎵', 1.6), i * 1400);
  presence.emote('dance', '');
  checkPraiseTogether();
  if (tut) tutDone('praise');
});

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
  else if (kind === 'hitem') obj = houseModel(HITEM[key].model, { s: HITEM[key].s });
  else if (kind === 'pet') obj = createPet(THREE, key).group;
  else if (kind === 'orn') { obj = ornament(THREE, key); obj.scale.setScalar(3); }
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
let shopTab = 'item', shopTheme = 'all';
const SHOP_TAB_OF = { wool: 'wool', body: 'body', pet: 'pet' };
function openShop(tab) {
  if (tab) shopTab = tab;
  openSheet('달란트 상점', (body) => {
    const head = el('div'); head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px';
    head.append(el('span', 'jua', S.balance == null ? '선생님은 달란트 무제한이에요' : '남은 달란트 ★ ' + S.balance));
    head.firstChild.style.fontSize = '18px';
    body.append(head, tabsEl([['item', '마을 물건'], ['acc', '꾸미기'], ['body', '옷'], ['pet', '펫'], ['wool', '털 염색']], shopTab, (k) => { shopTab = k; openShop(); }));
    if (shopTab === 'item') body.append(tabsEl(THEMES.map(([k, n]) => [k, n]), shopTheme, (k) => { shopTheme = k; openShop(); }));
    const msg = el('div', 'msg'); body.append(msg);
    const grid = el('div', 'grid'); body.append(grid);
    const slotsOf = { acc: ['hat', 'neck', 'eyes', 'back'], body: ['body'], pet: ['pet'], wool: ['wool'] }[shopTab] || [];
    const entries = shopTab === 'item'
      ? VILLAGE_ITEMS.filter(([k]) => (S.prices.village[k] != null || !S.pricesLoaded) && (shopTheme === 'all' || (ITEM_THEME[k] || 'basic') === shopTheme)).map(([k, n]) => ({ kind: 'item', key: k, name: n, price: S.prices.village[k] ?? ITEM[k].price }))
      : Object.entries(ACC_INFO).filter(([k, [slot]]) => slotsOf.includes(slot) && (S.prices.avatar[k] != null || !S.pricesLoaded)).map(([k, [slot, n]]) => ({ kind: slot === 'pet' ? 'pet' : 'acc', key: k, name: n, price: S.prices.avatar[k] ?? 0, slot }));
    const cards = [];
    for (const e of entries) {
      const owned = (e.kind === 'acc' || e.kind === 'pet') && S.owned.has(e.key);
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
  const owned = (e.kind === 'acc' || e.kind === 'pet') && S.owned.has(e.key);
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
    body.append(tabsEl([['bag', '가방'], ['wool', '털 색'], ['body', '옷'], ['hat', '모자'], ['neck', '목'], ['eyes', '눈'], ['back', '등'], ['pet', '펫']], closetSlot, (k) => { closetSlot = k; openCloset(); }));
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
      else { const img = el('img'); img.alt = ''; img.src = thumbOf(closetSlot === 'pet' ? 'pet' : 'acc', k); c.append(img); }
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
      const go = el('button', 'btn gold', '상점 가기'); go.addEventListener('click', () => { closeSheet(); openShop(SHOP_TAB_OF[closetSlot] || 'acc'); });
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
        try { await saveAvatar(k, (S.avatar && S.avatar.look) || {}); closeSheet(true); me.emote('happy'); toast('왼쪽 아래를 밀어서 걸어요!', 4000); }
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
    if (isTeacher) tabs.push(['hearts', '❤️ 하트 순위']);
    body.append(tabsEl(tabs, friendTab, (k) => { friendTab = k; openFriends(); }));
    const box = el('div', 'friends'); body.append(box);
    const go = (id) => { closeSheet(); travel(id); };
    const bdayIds = new Set((S.me.bdays || []).map((b) => b.id));
    if (friendTab === 'hearts') {
      box.append(el('p', 'empty', '불러오는 중…'));
      rpc('town_heart_top', { p_token: T }).then((list) => {
        box.textContent = '';
        if (!list.length) { box.append(el('p', 'empty', '아직 하트를 받은 마을이 없어요.')); return; }
        list.forEach((h, i) => {
          const b = el('button', ''); b.type = 'button';
          b.append(el('span', 'dot', i < 3 ? ['🥇', '🥈', '🥉'][i] : String(i + 1)), document.createTextNode(ownerLabel(h.owner) + (h.owner.cls ? ' · ' + h.owner.cls : '')), el('small', '', '❤️ ' + h.n));
          b.addEventListener('click', () => go(h.id)); box.append(b);
        });
      }).catch((e) => { box.textContent = ''; box.append(el('p', 'empty', e.message)); });
      return;
    }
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
      b.append(el('span', 'dot', bdayIds.has(id) ? '🎂' : '🐑'), document.createTextNode(name + (bdayIds.has(id) ? ' (오늘 생일!)' : '')));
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
  try {
    if (room !== 'village') { curScene().remove(me.group); scene.add(me.group); presence.leave(); room = 'village'; controls.maxDistance = 22; controls.minDistance = 3.5; }
    if (id === S.info.id) await loadMe(); await enterVillage(id);
  }
  catch (e) { toast(e.message); }
  $('load').hidden = true;
}

// ───────── 게시판 ─────────
async function openBoard() {
  await loadBoard();
  openSheet('선생님 게시판', (body) => {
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
      if (g.writer_id !== S.info.id && !isTeacher) li.append(reportBtn('guestbook', g.id));
      const who = g.writer_kind === 'teacher' && !/\s/.test(g.writer_name) ? g.writer_name + ' 선생님' : g.writer_name;
      const head = el('div'); head.append(el('span', 'who', who), el('span', 'when', fmtDate(g.created_at)));
      li.append(head, el('div', '', g.body));
      ul.append(li);
    }
    body.append(ul);
  });
}

// ───────── 꾸미기 모드 (물건 놓기) ─────────
const selMesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 32), new THREE.MeshBasicMaterial({ color: '#ffcc33', transparent: true, opacity: 0.9, depthWrite: false }));
selMesh.rotation.x = -Math.PI / 2; selMesh.position.y = 0.05; selMesh.visible = false; scene.add(selMesh);
// 고른 물건이 바라보는 쪽을 알려 주는 노란 화살표
function dirArrow(dist, size) {
  const sh = new THREE.Shape(); sh.moveTo(0, size); sh.lineTo(-size * 0.8, -size * 0.3); sh.lineTo(size * 0.8, -size * 0.3); sh.closePath();
  const a = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: '#ff9f1a', transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }));
  a.position.y = -dist; a.rotation.z = Math.PI; // 링 평면(xy)에서 +z 앞쪽
  const pivot = new THREE.Group(); pivot.add(a); return pivot;
}
const selArrow = dirArrow(1.25, 0.32); selMesh.add(selArrow);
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
  if (selMesh.visible) { const [x, z] = cellCenter(p.x, p.y); selMesh.position.set(x, 0.05, z); selArrow.rotation.z = (p.rot || 0) * Math.PI / 2; }
}
function startEdit(pick) {
  if (!isMine()) return;
  closeSheet();
  S.mode = 'edit'; S.pick = pick || null;
  gridLines.visible = true; $('editBar').hidden = false;
  for (const id of ['side', 'menu', 'emoPop', 'emotes', 'joy', 'joyHint', 'tl', 'bJump']) $(id).hidden = true;
  editCam = true; controls.maxDistance = 80; scene.fog.near = 60; scene.fog.far = 150;
  $('bHeart').hidden = true;
  drawEdit();
}
function endEdit() {
  S.mode = 'walk'; S.pick = null; editCam = false; controls.maxDistance = 22;
  { const P = PALETTE[S.season] || PALETTE.winter; scene.fog.near = P.fog[0]; scene.fog.far = P.fog[1]; }
  gridLines.visible = false; $('editBar').hidden = true; selMesh.visible = false;
  for (const id of ['emotes', 'joy', 'tl', 'bJump']) $(id).hidden = false;
  updateHud();
  camBehind();
}
function camFacing(door) {
  const p = me.group.position;
  let dx = p.x - door[0], dz = p.z - door[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  // 문 반대쪽에서 살짝 옆으로 비껴 보면 양과 건물이 함께 보여요
  const a = Math.atan2(dx, dz) + 0.35;
  controls.target.set(p.x - dx * 1.5, 1.6, p.z - dz * 1.5);
  camera.position.set(p.x + Math.sin(a) * 8.5, 5.2, p.z + Math.cos(a) * 8.5);
  lastPos.copy(p);
}
function camBehind() {
  const p = me.group.position;
  controls.target.set(p.x, 1.1, p.z);
  camera.position.set(p.x - Math.sin(heading) * 7.5, 6, p.z - Math.cos(heading) * 7.5);
  lastPos.copy(p);
}
function drawEdit() {
  const p = S.pick;
  $('eStash').hidden = !(p && p.x != null);
  $('eRotG').hidden = !p;
  $('editMsg').textContent = !p ? '놓을 물건을 아래에서 고르거나, 놓인 물건을 눌러 옮겨요.'
    : p.x == null ? eul(ITEM[p.item].name) + ' 놓을 빈 땅을 눌러 주세요. ⟲⟳로 방향도 골라요.' : ITEM[p.item].name + ' · 빈 땅을 누르면 옮기고, ⟲⟳로 방향을 바꿔요.';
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
$('eDone').addEventListener('click', () => S.mode === 'hedit' ? houseEditAction('done') : endEdit());
// 방향 돌리기: ⟲ 왼쪽(시계 반대) / ⟳ 오른쪽(시계). 한 번에 90도씩
let rotSaveT = 0;
async function rotatePick(dir) {
  if (S.mode === 'hedit') { houseEditAction(dir > 0 ? 'rotL' : 'rotR'); return; }
  const p = S.pick; if (!p) return;
  p.rot = (((p.rot || 0) + dir) % 4 + 4) % 4; sfx.click();
  if (p.x == null) { toast('🔄 방향을 돌렸어요. 놓은 뒤에도 또 돌릴 수 있어요', 1500); drawSelection(); return; }
  rebuildItems(); itemCol = itemColliders();
  // 여러 번 빨리 눌러도 마지막 방향만 저장해요
  clearTimeout(rotSaveT);
  rotSaveT = setTimeout(() => rpc('town_place', { p_token: T, p_id: p.id, p_x: p.x, p_y: p.y, p_rot: p.rot }).catch((e) => toast(e.message)), 400);
}
$('eRotL').addEventListener('click', () => rotatePick(1));
$('eRotR').addEventListener('click', () => rotatePick(-1));
$('eStash').addEventListener('click', async () => {
  if (S.mode === 'hedit') { houseEditAction('stash'); return; }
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
  if (d > 10 || dt > 600) return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (room === 'church' && S.mode === 'walk' && !sheetOpen) {
    if (ray.intersectObject(pastor.group, true).length) {
      const p = me.group.position, q = pastor.group.position;
      if (Math.hypot(p.x - q.x, p.z - q.z) < 7) greetPastor(); else { pastor.wave(); pastor.say('이리 와~ 👋'); toast('전도사님 가까이 가서 눌러 보세요!'); }
    }
    return;
  }
  if (S.mode === 'hedit' && room === 'house') { houseEditTap(e); return; }
  if (S.mode !== 'edit') return;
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

// ───────── 신고 버튼 (방명록·낙서·기도 제목) ─────────
function reportBtn(kind, id) {
  const b = el('button', 'del', '신고');
  b.style.color = '#8a6d3b';
  b.addEventListener('click', async () => {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '선생님께 알릴까요?'; return; }
    b.disabled = true;
    try { await rpc('report_add', { p_token: T, p_kind: kind, p_target: id, p_reason: '' }); b.textContent = '알렸어요 ✓'; toast('선생님께 알렸어요. 고마워요!'); }
    catch (e) { toast(e.message); b.disabled = false; }
  });
  return b;
}
function delBtn(onDel, text = '지우기') {
  const d = el('button', 'del', text);
  d.addEventListener('click', async () => { if (!d.dataset.sure) { d.dataset.sure = 1; d.textContent = '정말 ' + text; return; } d.disabled = true; try { await onDel(); } catch (e) { toast(e.message); d.disabled = false; } });
  return d;
}

// ───────── 교회: 반 순위표 ─────────
async function loadRanking() { S.rank = await rpc('class_ranking', { p_token: T }); hall.setRanking(S.rank); }
async function openRanking() {
  try { await loadRanking(); } catch (e) { toast(e.message); return; }
  openSheet('🏆 우리 반 순위표', (body) => {
    body.append(el('p', '', (S.rank.month || '') + '월 한 달 동안 반 친구들이 함께 모은 출석 도장과 달란트예요.'));
    const list = S.rank.classes || [];
    if (!list.length) { body.append(el('p', 'empty', '아직 기록이 없어요. 출석 도장을 찍어 봐요!')); return; }
    const ul = el('ul', 'list rank');
    list.forEach((c, i) => {
      const li = el('li');
      li.append(el('span', 'rk', ['🥇', '🥈', '🥉'][i] || String(i + 1)), el('b', '', c.cls), el('small', '', '친구 ' + c.kids + '명'));
      const r = el('span', 'rv'); r.append(el('span', 'att', '출석 ' + c.attend), el('span', 'tal', '★ ' + c.talent)); li.append(r);
      if (S.info.cls === c.cls) li.classList.add('mine');
      ul.append(li);
    });
    body.append(ul);
  });
}

// ───────── 마을: 기도 나무 ─────────
async function loadPrayers() { S.prayers = await rpc('prayer_list', { p_token: T }); world.setPrayerNotes(S.prayers.length); }
async function openPrayer() {
  try { await loadPrayers(); } catch (e) { toast(e.message); return; }
  openSheet('🙏 기도 나무', (body) => {
    body.append(el('p', '', '기도 제목을 쪽지에 적어 나무에 걸어요. 친구 쪽지에는 "함께 기도해요"를 눌러 주세요.'));
    const f = el('div', 'form');
    const tx = el('textarea'); tx.rows = 2; tx.maxLength = 100; tx.placeholder = '예: 할머니가 빨리 나으시게 해 주세요';
    const lab = el('label', 'chk'); const cb = el('input'); cb.type = 'checkbox'; lab.append(cb, document.createTextNode(' 내 이름 숨기기 (선생님만 보여요)'));
    const b = el('button', 'btn gold', '쪽지 걸기 🙏'), m = el('div', 'msg');
    b.addEventListener('click', async () => {
      b.disabled = true;
      try { await rpc('prayer_write', { p_token: T, p_body: tx.value, p_hide: cb.checked }); sfx.happy(); me.emote('pray', 3); openPrayer(); }
      catch (e) { m.textContent = e.message; b.disabled = false; }
    });
    f.append(tx, lab, b, m); body.append(f);
    if (!S.prayers.length) { body.append(el('p', 'empty', '아직 쪽지가 없어요. 첫 기도 제목을 걸어 볼까요?')); return; }
    const ul = el('ul', 'list notes');
    for (const pr of S.prayers) {
      const li = el('li', 'note');
      if (pr.mine || isTeacher) li.append(delBtn(async () => { await rpc('prayer_delete', { p_token: T, p_id: pr.id }); openPrayer(); }));
      else li.append(reportBtn('prayer', pr.id));
      li.append(el('div', 'nb', pr.body));
      const foot = el('div', 'nf');
      foot.append(el('span', 'who', pr.writer_name ? pr.writer_name + (pr.hide_name ? ' (이름 숨김)' : '') : '이름 숨긴 친구'), el('span', 'when', fmtDate(pr.created_at)));
      const amen = el('button', 'amen' + (pr.amened ? ' on' : ''), (pr.amened ? '🙏 함께 기도했어요 ' : '🙏 함께 기도해요 ') + pr.amens);
      amen.addEventListener('click', async () => {
        amen.disabled = true;
        try { const r = await rpc('prayer_amen', { p_token: T, p_id: pr.id }); pr.amened = r.on; pr.amens = r.amens; amen.classList.toggle('on', r.on); amen.textContent = (r.on ? '🙏 함께 기도했어요 ' : '🙏 함께 기도해요 ') + r.amens; if (r.on) { sfx.pop(); me.emote('pray', 2.5); } }
        catch (e) { toast(e.message); }
        amen.disabled = false;
      });
      foot.append(amen); li.append(foot); ul.append(li);
    }
    body.append(ul);
  });
}

// ───────── 마을: 칭찬 스티커 ─────────
function stickerImg(kind, size = 64) {
  const c = document.createElement('canvas'); c.width = c.height = size * 2;
  stickerIcon(c.getContext('2d'), size, size, size * 0.8, kind);
  const img = el('img'); img.src = c.toDataURL(); img.alt = ''; img.width = img.height = size; return img;
}
async function refreshStickers() {
  const r = await rpc('town_village', { p_owner: S.view });
  S.stickers = r.stickers || []; world.setStickers(S.stickers);
}
function openStickers() {
  const owner = S.viewOwner;
  openSheet('⭐ 칭찬 스티커', (body) => {
    body.append(el('p', '', isMine() ? '선생님이 붙여 준 칭찬 스티커예요. 모두 ' + S.stickers.length + '개!' : ownerLabel(owner) + '에게 선생님이 붙여 준 칭찬 스티커예요.'));
    if (isTeacher && owner.kind === 'student') {
      const f = el('div', 'form'); let kind = 'star';
      const g = el('div', 'stkPick');
      const btns = STICKERS.map(([k, n]) => { const b = el('button', k === kind ? 'on' : ''); b.type = 'button'; b.append(stickerImg(k, 40), el('span', '', n.split(' ')[1])); b.addEventListener('click', () => { kind = k; btns.forEach((x) => x.classList.toggle('on', x === b)); }); g.append(b); return b; });
      const note = el('input'); note.type = 'text'; note.maxLength = 30; note.placeholder = '한마디 (예: 말씀 암송 최고!)';
      const b = el('button', 'btn gold', ownerLabel(owner) + '에게 붙여 주기'), m = el('div', 'msg');
      b.addEventListener('click', async () => {
        b.disabled = true;
        try { await rpc('sticker_give', { p_token: T, p_ids: [S.view], p_kind: kind, p_note: note.value }); sfx.happy(); await refreshStickers(); openStickers(); toast('스티커를 붙였어요! ⭐'); }
        catch (e) { m.textContent = e.message; b.disabled = false; }
      });
      f.append(el('b', '', '선생님: 칭찬 스티커 주기'), g, note, b, m); body.append(f);
    }
    if (!S.stickers.length) { body.append(el('p', 'empty', '아직 스티커가 없어요.')); return; }
    const ul = el('ul', 'list stk');
    for (const st of S.stickers) {
      const li = el('li');
      if (isTeacher) li.append(delBtn(async () => { await rpc('sticker_delete', { p_token: T, p_id: st.id }); await refreshStickers(); openStickers(); }));
      li.append(stickerImg(st.kind, 44));
      const t = el('div'); t.append(el('b', '', st.note || (STICKERS.find((x) => x[0] === st.kind) || ['', '칭찬'])[1]));
      const meta = el('div'); meta.append(el('span', 'who', st.teacher_name), el('span', 'when', fmtDate(st.created_at))); meta.style.fontSize = '13px';
      t.append(meta); li.append(t); ul.append(li);
    }
    body.append(ul);
  });
}

// ───────── 집: 낙서 그림판 (액자 6개) ─────────
async function loadDoodles() {
  const owner = S.view;
  const list = await rpc('doodle_list', { p_owner: owner });
  if (owner !== S.view || room !== 'house') return;
  S.doodles = []; for (const d of list) S.doodles[d.slot] = d;
  house.setDoodles(S.doodles);
  promptKind = null;
}
function openDoodle(slot) {
  const d = S.doodles[slot];
  const canEdit = d && (d.writer_id === S.info.id || isMine() || isTeacher);
  if (d) {
    openSheet('🖼️ ' + d.writer_name + '의 그림', (body) => {
      const img = el('img', 'doodleView'); img.src = d.image; img.alt = d.writer_name + '의 그림'; body.append(img);
      const meta = el('div'); meta.append(el('span', 'who', d.writer_name), el('span', 'when', fmtDate(d.created_at))); body.append(meta);
      const row = el('div', 'row2');
      if (canEdit) {
        const re = el('button', 'btn', '🖍️ 새로 그리기'); re.addEventListener('click', () => drawDoodle(slot)); row.append(re);
        const del = el('button', 'btn warm', '🧽 지우기');
        del.addEventListener('click', async () => {
          if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = '정말 지울까요?'; return; }
          try { await rpc('doodle_delete', { p_token: T, p_id: d.id }); closeSheet(); await loadDoodles(); toast('그림을 지웠어요.'); } catch (e) { toast(e.message); }
        });
        row.append(del);
      }
      body.append(row);
      if (d.writer_id !== S.info.id && !isTeacher) { const r = el('div'); r.style.marginTop = '8px'; r.append(reportBtn('doodle', d.id)); body.append(r); }
    });
  } else drawDoodle(slot);
}
function drawDoodle(slot) {
  openSheet(isMine() ? '🖍️ 우리 집 액자에 그리기' : '🖍️ ' + ownerLabel(S.viewOwner) + '의 집에 그림 선물', (body) => {
    const pad = doodlePad(el);
    body.append(pad.el);
    const m = el('div', 'msg');
    const save = el('button', 'btn gold', '액자에 걸기 🖼️'); save.style.cssText = 'width:100%;min-height:52px;font-size:18px;margin-top:8px';
    save.addEventListener('click', async () => {
      if (!pad.strokes) { m.textContent = '그림을 그려 주세요!'; return; }
      save.disabled = true;
      try { await rpc('doodle_add', { p_token: T, p_owner: S.view, p_slot: slot, p_image: pad.image() }); sheetLocked = false; closeSheet(); sfx.happy(); me.emote('happy'); await loadDoodles(); toast('액자에 걸었어요! 🖼️'); }
      catch (e) { m.textContent = e.message; save.disabled = false; }
    });
    body.append(save, m);
  });
}

// ───────── 집: 가구 놓기 (모두 무료) ─────────
const hSel = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 32), new THREE.MeshBasicMaterial({ color: '#ffcc33', transparent: true, opacity: 0.9, depthWrite: false }));
hSel.rotation.x = -Math.PI / 2; hSel.position.y = 0.04; hSel.visible = false; houseR.scene.add(hSel);
const hArrow = dirArrow(0.92, 0.24); hSel.add(hArrow);
let hNewR = 0; // 새 가구를 놓을 방향
const hGrid = (() => {
  const pts = [];
  for (let x = HGRID.x0; x <= HGRID.x1 + 1; x++) pts.push(x, 0.03, HGRID.z0, x, 0.03, HGRID.z1 + 1);
  for (let z = HGRID.z0; z <= HGRID.z1 + 1; z++) pts.push(HGRID.x0, 0.03, z, HGRID.x1 + 1, 0.03, z);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#6f8fd8', transparent: true, opacity: 0.45 }));
  l.visible = false; houseR.scene.add(l); return l;
})();
let hPick = null, hNew = null, hSaveT = 0;
const myItems = () => { S.myHouse = { ...DEFAULT_HOUSE, ...(S.myHouse || S.viewHouse || {}) }; if (!Array.isArray(S.myHouse.items)) S.myHouse.items = []; return S.myHouse.items; };
function saveHouse() {
  clearTimeout(hSaveT);
  hSaveT = setTimeout(() => rpc('town_house_save', { p_token: T, p_house: S.myHouse }).then(() => { S.viewHouse = S.myHouse; }).catch((e) => toast(e.message)), 500);
}
function startHouseEdit() {
  if (!isMine() || room !== 'house') return;
  closeSheet(); if (me.sitting) standUp(true);
  S.mode = 'hedit'; hPick = null; hNew = null;
  hGrid.visible = true; $('editBar').hidden = false;
  for (const id of ['side', 'menu', 'emoPop', 'emotes', 'joy', 'joyHint', 'tl', 'bJump']) $(id).hidden = true;
  me.group.visible = false;
  drawHouseEdit();
}
function endHouseEdit() {
  S.mode = 'walk'; hPick = null; hNew = null; hSel.visible = false; hGrid.visible = false;
  $('editBar').hidden = true; me.group.visible = true;
  for (const id of ['emotes', 'joy', 'tl', 'bJump']) $(id).hidden = false;
  updateHud(); camBehind();
}
function drawHouseEdit() {
  $('eStash').hidden = !hPick;
  $('eRotG').hidden = !(hPick || hNew);
  $('eStash').textContent = '치우기';
  $('editMsg').textContent = hNew ? eul(HITEM[hNew].name) + ' 놓을 바닥을 눌러요. ⟲⟳로 방향도 골라요.' : hPick ? HITEM[hPick.k].name + ' · 바닥을 누르면 옮기고, ⟲⟳로 방향을 바꿔요.' : '놓을 가구를 고르거나, 놓인 가구를 눌러요. (모두 무료!)';
  const strip = $('bagStrip'); strip.textContent = '';
  for (const [k, n] of HOUSE_ITEMS) {
    const c = el('button', 'chipItem' + (hNew === k ? ' on' : '')); c.type = 'button';
    const img = el('img'); img.alt = ''; img.src = thumbOf('hitem', k);
    c.append(img, el('span', '', n));
    c.addEventListener('click', () => { hNew = hNew === k ? null : k; hNewR = 0; hPick = null; drawHouseEdit(); });
    strip.append(c);
  }
  hSel.visible = !!hPick;
  if (hPick) { hSel.position.set(hPick.x + 0.5, 0.04, hPick.z + 0.5); hArrow.rotation.z = (hPick.r || 0) * Math.PI / 2; }
}
function houseEditTap(e) {
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObject(house.itemLayer, true);
  if (hits.length && !hNew) {
    let o = hits[0].object; while (o && !o.userData.item) o = o.parent;
    if (o) { hPick = o.userData.item; drawHouseEdit(); return; }
  }
  if (!ray.ray.intersectPlane(plane, hit)) return;
  const cx = Math.floor(hit.x), cz = Math.floor(hit.z);
  if (cx < HGRID.x0 || cx > HGRID.x1 || cz < HGRID.z0 || cz > HGRID.z1) { toast('방 안쪽 바닥을 눌러 주세요.'); return; }
  const items = myItems();
  if (hNew) {
    if (items.length >= 60) { toast('가구는 60개까지 놓을 수 있어요.'); return; }
    const it = { k: hNew, x: cx, z: cz, r: hNewR }; items.push(it); hPick = it; hNew = null; hNewR = 0; sfx.pop();
  } else if (hPick) { hPick.x = cx; hPick.z = cz; sfx.click(); }
  else return;
  house.setItems(items); saveHouse(); drawHouseEdit();
}
function houseEditAction(a) {
  if (a === 'done') { endHouseEdit(); return; }
  const turn = a === 'rotL' ? 1 : a === 'rotR' ? 3 : 0;
  if (turn && hNew && !hPick) { hNewR = (hNewR + turn) % 4; sfx.click(); toast('🔄 방향을 돌렸어요. 놓은 뒤에도 또 돌릴 수 있어요', 1500); return; }
  if (!hPick) return;
  const items = myItems();
  if (turn) { hPick.r = ((hPick.r || 0) + turn) % 4; sfx.click(); }
  if (a === 'stash') { items.splice(items.indexOf(hPick), 1); hPick = null; }
  house.setItems(items); saveHouse(); drawHouseEdit();
}

// ───────── 처음 들어오면 알려 주기 (튜토리얼) ─────────
let tut = null;
const TUT = [
  ['walk', '🐑 걸어 보기', () => coarse ? '왼쪽 아래 화면을 손가락으로 밀면 양이 걸어요.' : '키보드 W A S D (또는 화살표)로 걸어요.'],
  ['jump', '⤴️ 점프!', () => coarse ? '오른쪽 아래 ⤴️ 점프 버튼을 눌러 보세요.' : '스페이스 바를 누르면 점프해요. 교회 무대도 점프로 올라가요!'],
  ['door', '🚪 문으로 들어가기', () => '집이나 교회 문 앞에 가면 노란 버튼이 나와요. 눌러서 들어가 봐요!'],
];
function startTutorial() {
  tut = { i: 0 }; drawTut();
}
function drawTut() {
  const box = $('tut');
  if (!tut || tut.i >= TUT.length) { box.hidden = true; if (tut) { tut = null; try { localStorage.setItem('town.tutorial', 'done'); } catch (e) {} toast('잘했어요! 이제 마음껏 놀아요 🎉', 3500); sfx.happy(); } return; }
  const [, title, text] = TUT[tut.i];
  $('tutStep').textContent = (tut.i + 1) + ' / ' + TUT.length;
  $('tutTitle').textContent = title; $('tutText').textContent = text();
  box.hidden = false;
}
function tutDone(k) {
  if (!tut || TUT[tut.i][0] !== k || tut.busy) return;
  tut.busy = true; sfx.pop();
  setTimeout(() => { if (!tut) return; tut.busy = false; tut.i += 1; drawTut(); }, k === 'walk' ? 900 : 400);
}
$('tutSkip').addEventListener('click', () => { if (tut) tut.i = TUT.length; drawTut(); });
$('bHelp').addEventListener('click', () => { closeSheet(); startTutorial(); });

// ───────── 오늘의 말씀 카드 ─────────
function openVerse(after) {
  const [ref, text] = verseOfDay(S.me.today);
  openSheet('📖 오늘의 말씀', (body) => {
    const v = el('div', 'verse big'); v.append(text); v.append(el('span', 'ref', ref)); body.append(v);
    const b = el('button', 'btn gold', '아멘! 🙏'); b.style.cssText = 'width:100%;min-height:54px;font-size:19px';
    b.addEventListener('click', () => { me.emote('pray', 2.5); sfx.happy(); closeSheet(); });
    body.append(b);
  }, after);
  try { localStorage.setItem('town.verse', String(S.me.today)); } catch (e) {}
}

// ───────── 학년 고르기 ─────────
const GRADES = ['유치부', '1학년', '2학년', '3학년', '4학년', '5학년', '6학년'];
function openGrade(after) {
  openSheet('몇 학년이에요?', (body) => {
    body.append(el('p', '', '학년을 골라 주세요. 선생님이 반을 정리할 때 도움이 돼요.'));
    const g = el('div', 'grades');
    for (const gr of GRADES) {
      const b = el('button', '', gr); b.type = 'button';
      b.addEventListener('click', async () => {
        b.disabled = true;
        try { await rpc('town_set_grade', { p_token: T, p_grade: gr }); S.info.grade = gr; closeSheet(); toast(gr + '! 고마워요 😊'); }
        catch (e) { toast(e.message); b.disabled = false; }
      });
      g.append(b);
    }
    body.append(g);
  }, after);
}

// ───────── 예배·수업 시간 마을 잠금 ─────────
let lockTimer = 0;
function showLock(l) {
  const on = !!(l && l.locked) && !isTeacher;
  $('lock').hidden = !on;
  if (!on) return;
  let until = '';
  if (l.until) { const d = new Date(l.until); until = d.getHours() + '시 ' + String(d.getMinutes()).padStart(2, '0') + '분'; }
  else if (l.to) until = l.to.replace(':', '시 ') + '분';
  $('lockMsg').textContent = l.msg || '예배·공부 시간이에요. 집중해요! 🙏';
  $('lockUntil').textContent = until ? until + '에 다시 열려요' : '';
  if (sheetOpen) closeSheet(true);
}
function watchLock() {
  if (isTeacher) return;
  clearInterval(lockTimer);
  lockTimer = setInterval(async () => { try { showLock(await rpc('town_lock_state', { p_token: T })); } catch (e) {} }, 60000);
}

// ───────── 소리 ─────────
function drawSound() { $('bSoundI').textContent = modeIcon(); $('bSoundT').textContent = '소리'; $('bSound').title = modeText(); }
$('bSound').addEventListener('click', () => { unlockSound(); const m = cycleMode(); drawSound(); toast(modeIcon(m) + ' ' + modeText(m)); });
addEventListener('pointerdown', () => unlockSound(), { once: true });
addEventListener('keydown', () => unlockSound(), { once: true });
drawSound();

// ───────── 사진 찍기 ─────────
let photoMode = false;
function startPhoto() {
  if (S.mode !== 'walk') return;
  closeSheet(); photoMode = true;
  closeMenu(); closeEmo(); for (const id of ['tl', 'tr', 'side', 'emotes', 'joy', 'joyHint', 'prompt', 'bJump']) $(id).style.visibility = 'hidden';
  $('photoBar').hidden = false; camFocus = true;
  toast('표정 버튼으로 포즈를 잡고 📸 를 눌러요!', 3000);
}
function endPhoto() {
  photoMode = false; camFocus = false;
  for (const id of ['tl', 'tr', 'side', 'emotes', 'joy', 'joyHint', 'prompt', 'bJump']) $(id).style.visibility = '';
  $('photoBar').hidden = true; camBehind();
}
function snapPhoto() {
  renderer.render(curScene(), camera);
  const src = renderer.domElement;
  const shot = src.toDataURL('image/jpeg', 0.92);
  sfx.shutter();
  $('flash').hidden = true; void $('flash').offsetWidth; $('flash').hidden = false;
  const img = new Image();
  img.onload = () => {
    const W = Math.min(1280, img.width), H = Math.round(img.height * W / img.width), pad = Math.round(W * 0.035), foot = Math.round(W * 0.11);
    const c = document.createElement('canvas'); c.width = W + pad * 2; c.height = H + pad + foot;
    const x = c.getContext('2d');
    x.fillStyle = '#fffaf2'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, pad, pad, W, H);
    x.fillStyle = '#5a3418'; x.font = Math.round(foot * 0.38) + 'px Jua, sans-serif'; x.textBaseline = 'middle';
    const place = room === 'church' ? '⛪ 교회' : room === 'house' ? '🏠 ' + ownerLabel(S.viewOwner) + '의 집' : '🐑 ' + ownerLabel(S.viewOwner) + '의 마을';
    x.textAlign = 'left'; x.fillText(place, pad, H + pad + foot / 2);
    const d = new Date(); x.textAlign = 'right'; x.fillStyle = '#b07800';
    x.fillText(d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate(), c.width - pad, H + pad + foot / 2);
    const url = c.toDataURL('image/jpeg', 0.9);
    showPhoto(url, 'yangmaeul-' + d.getFullYear() + (d.getMonth() + 1) + d.getDate() + '-' + d.getHours() + d.getMinutes() + d.getSeconds() + '.jpg');
  };
  img.src = shot;
}
function showPhoto(url, name) {
  openSheet('📸 찰칵!', (body) => {
    const im = el('img', 'photoView'); im.src = url; im.alt = '찍은 사진'; body.append(im);
    const row = el('div', 'row2');
    const save = el('button', 'btn gold', '💾 저장하기');
    save.addEventListener('click', async () => {
      try {
        const blob = await (await fetch(url)).blob(), file = new File([blob], name, { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && coarse) { await navigator.share({ files: [file], title: '우리 양 마을' }); return; }
      } catch (e) { if (e && e.name === 'AbortError') return; }
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
      toast('사진을 저장했어요! 📸');
    });
    const again = el('button', 'btn', '한 장 더'); again.addEventListener('click', () => closeSheet());
    row.append(again, save); body.append(row);
  }, null);
}
$('bPhoto').addEventListener('click', startPhoto);
$('pShot').addEventListener('click', snapPhoto);
$('pClose').addEventListener('click', endPhoto);
$('bJump').addEventListener('pointerdown', (e) => { e.preventDefault(); unlockSound(); doJump(); });
$('bFurn').addEventListener('click', startHouseEdit);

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
  if (S.mode === 'hedit') {
    // 처음 1.2초만 위에서 보는 자리로 옮기고, 그 뒤엔 손가락으로 자유롭게 돌려요
    if (heditT < 1.2) {
      heditT += dt;
      tmpT.set(-0.5, 0, 0.2); controls.target.lerp(tmpT, Math.min(1, dt * 4));
      const k = Math.min(1.8, Math.max(1, 1.2 / camera.aspect));
      camera.position.lerp(tmpV.set(-0.5, 11 * k, 8.5 * k), Math.min(1, dt * 4));
    }
    return;
  }
  heditT = 0;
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
  { const ty = 1.1 + p.y * 0.7, dy = (ty - controls.target.y) * Math.min(1, dt * 4); controls.target.y += dy; camera.position.y += dy; }
  lastPos.copy(p);
}
let editCamT = 0, heditT = 0;

// 그림자는 양을 따라가요
function updateShadow() {
  const p = S.mode === 'edit' ? controls.target : me.group.position;
  const R = room === 'church' ? hallR : room === 'house' ? houseR : null;
  const key = R ? R.key : moon, fl = R ? R.fill : fill;
  // 그림자 위치를 작은 칸에 맞춰서 움직일 때 그림자가 떨리지 않게
  const sc = key.shadow.camera, st = (sc.right - sc.left) / key.shadow.mapSize.width * 2;
  const sx = Math.round(p.x / st) * st, sz = Math.round(p.z / st) * st;
  key.position.set(sx - 6, R ? 14 : 16, sz + 5);
  key.target.position.set(sx, 0, sz);
  fl.position.copy(camera.position); fl.target.position.copy(controls.target);
}

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
});

// ───────── 돌리기 ─────────
const clock = new THREE.Timer();
// 느린 폰에서는 화면 해상도를 조금 낮춰서 부드럽게 (몇 초 평균을 보고 바꿔요)
let resK = renderer.getPixelRatio(), fpsAcc = 0, fpsN = 0, resGood = 0, resRaised = false, resLock = false;
const resMin = Math.min(1, devicePixelRatio);
function adaptRes(raw) {
  if (raw <= 0 || raw > 0.5 || document.hidden) return;
  fpsAcc += raw; fpsN++;
  if (fpsAcc < 2) return;
  const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
  // 해상도를 자꾸 바꾸면 그때마다 화면이 멈칫해요. 내릴 때만 바로 내리고,
  // 올리는 건 6초 넘게 넉넉할 때 한 번만 (올렸다 다시 내리면 그 뒤로는 안 올려요)
  let k = resK;
  const maxK = Math.min(devicePixelRatio, low ? 1.5 : 2);
  if (fps < 45 && resK > resMin) { k = Math.max(resMin, resK - 0.25); resGood = 0; if (resRaised) resLock = true; }
  else if (fps > 58 && resK < maxK && !resLock) { if (++resGood >= 3) { k = Math.min(maxK, resK + 0.25); resGood = 0; resRaised = true; } }
  else resGood = 0;
  if (k !== resK) { resK = k; renderer.setPixelRatio(k); renderer.setSize(innerWidth, innerHeight); }
}
let promptTick = 0;
function frame() {
  clock.update();
  const raw = clock.getDelta(), dt = Math.min(raw, 0.1), t = clock.getElapsed();
  // 화면 돌리기 감속을 프레임 속도와 상관없이 똑같이 (버벅임 줄이기)
  controls.dampingFactor = 1 - Math.pow(1 - 0.12, Math.min(dt, 0.05) * 60);
  adaptRes(raw);
  moveSheep(dt);
  me.update(dt, t, speedNow);
  if (room === 'village') {
    if (ownerSheep) ownerSheep.update(dt, t, 0);
    world.update(t);
    if (xmasTree) xmasTree.update(t);
    if (eggs.length) updateEggs(t);
    for (const it of liveItems) it.userData.update(t);
    fall.update(dt, t, me.group.position.x, me.group.position.z);
  } else if (room === 'church') {
    hall.update(t, camera); pastor.update(dt, t);
    updateOthers(dt, t);
    const p = me.group.position;
    presence.send(performance.now(), p.x, p.z, heading, speedNow > 0.05, me.sitting, p.y);
    if (stampAnim > 0) { stampAnim = Math.max(0, stampAnim - dt * 2.2); const st = hall.group.userData.stamp || null; if (st) st.position.y = 0.97 + Math.sin(stampAnim * Math.PI) * 0.35; }
  }
  updateCamera(dt);
  controls.update();
  if (room === 'church') hall.updateWalls(camera); else if (room === 'house') house.updateWalls(camera);
  updateShadow();
  if ((promptTick += dt) > 0.15) { promptTick = 0; checkPrompt(); }
  selMesh.material.opacity = 0.6 + Math.sin(t * 6) * 0.3; hSel.material.opacity = selMesh.material.opacity;
  renderer.render(curScene(), camera);
}

// 테스트용 (화면 확인)
window.__town = { get eggs() { return eggs; }, openPrayer, openStickers, openRanking, openDoodle, drawDoodle, startHouseEdit, endHouseEdit, houseEditAction, startTutorial, openVerse, openGrade, showLock, startPhoto, snapPhoto, doJump, groundAt, loadDoodles, get hPick() { return hPick; }, S, me, camera, controls, frame, scene, renderer, openShop, openCloset, openFriends, openBoard, openGuestbook, startEdit, endEdit, enterVillage, placeAt, goRoom, applySeason, greetPastor, openQuiz, openDeco, openSeason, openBirth, attend, get others() { return others; }, get room() { return room; }, pastor, hall, house, world, heading: () => heading, sitDown };

// ───────── 교회에서 함께 (실시간) ─────────
const others = new Map();
const presence = createPresence(sb, {
  get id() { return S.info ? S.info.id : 'x'; },
  info: () => ({ name: S.info.kind === 'teacher' ? S.info.name + ' ' + (S.info.title || '선생님') : S.info.name, gender: S.avatar && S.avatar.gender, look: (S.avatar && S.avatar.look) || {} }),
}, {
  onJoin(id, meta) {
    let o = others.get(id);
    if (!o) {
      if (others.size >= 40) return;
      const sh = createSheep(THREE, { gender: meta.gender, look: meta.look || {}, name: meta.name });
      sh.group.position.set(hall.spots.spawn[0] + (Math.random() - 0.5) * 3, 0, hall.spots.spawn[1] - 1);
      sh.group.rotation.y = Math.PI;
      hallR.scene.add(sh.group);
      sh.warmFaces(renderer, ['blink']);
      o = { sh, tx: sh.group.position.x, tz: sh.group.position.z, th: Math.PI, m: 0, s: 0 };
      others.set(id, o);
      if (room === 'church') { updateHud(); toast('👋 ' + meta.name + ' 친구가 교회에 왔어요!', 2200); }
    }
  },
  onLeave(_, keep) {
    for (const [id, o] of others) if (!keep.has(id)) { hallR.scene.remove(o.sh.group); o.sh.dispose(); others.delete(id); }
    if (room === 'church') updateHud();
  },
  onMove(m) { const o = others.get(m.id); if (!o) return; o.tx = m.x; o.tz = m.z; o.th = m.h; o.m = m.m; o.s = m.s; o.ty = +m.y || 0; },
  onEmote(m) {
    const o = others.get(m.id); if (!o) return;
    if (m.e === 'pop') { o.sh.pop(String(m.t || '❤️').slice(0, 4)); return; }
    if (m.e === 'dance') { o.sh.dance(6.5); praisers.set(m.id, performance.now() + 6500); for (let i = 0; i < 4; i++) setTimeout(() => o.sh.pop(i % 2 ? '🎶' : '🎵', 1.6), i * 1400); checkPraiseTogether(); return; }
    if (!['happy', 'wave', 'pray', 'cry'].includes(m.e)) return;
    o.sh.emote(m.e); if (m.t) o.sh.say(String(m.t).slice(0, 20));
  },
});
function updateOthers(dt, t) {
  for (const o of others.values()) {
    const g = o.sh.group, k = Math.min(1, dt * 8);
    const dx = o.tx - g.position.x, dz = o.tz - g.position.z, dist = Math.hypot(dx, dz);
    if (dist > 6) { g.position.x = o.tx; g.position.z = o.tz; } else { g.position.x += dx * k; g.position.z += dz * k; }
    g.position.y += ((o.ty != null ? o.ty : o.s ? 0.42 : 0) - g.position.y) * Math.min(1, dt * 12);
    let dh = o.th - g.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); g.rotation.y += dh * k;
    o.sh.sit(!!o.s);
    o.sh.update(dt, t, o.m || dist > 0.05 ? 3 : 0);
  }
}


// ───────── 주간 미션 ─────────
async function refreshMissionDot() {
  try {
    const r = await rpc('mission_state', { p_token: T });
    const can = (r.list || []).some((m) => m.now >= m.goal && !m.claimed);
    let d = $('bMission').querySelector('.dot');
    if (can && !d) { d = el('span', 'dot'); $('bMission').append(d); } else if (!can && d) d.remove();
    let d2 = $('bMenu').querySelector('.dot');
    if (can && !d2) $('bMenu').append(el('span', 'dot')); else if (!can && d2) d2.remove();
  } catch (e) { $('bMission').hidden = true; }
}
async function openMissions() {
  let r;
  try { r = await rpc('mission_state', { p_token: T }); } catch (e) { toast(e.message); return; }
  openSheet('📋 이번 주 미션', (body) => {
    body.append(el('p', 'hint', '월요일마다 새로 시작해요. 미션을 다 하면 달란트를 받아요!' + (r.teacher ? ' (선생님은 달란트 대신 박수만 받아요 👏)' : '')));
    const list = el('div', 'missions'); body.append(list);
    const msg = el('div', 'msg'); body.append(msg);
    for (const m of r.list || []) {
      const row = el('div', 'mission' + (m.claimed ? ' done' : ''));
      const left = el('div', 'mtext');
      left.append(el('b', '', m.title));
      const bar = el('div', 'mbar'), fill = el('i'); fill.style.width = Math.round((m.now / m.goal) * 100) + '%'; bar.append(fill);
      left.append(bar, el('small', '', m.now + ' / ' + m.goal));
      const btn = el('button', 'btn' + (m.now >= m.goal && !m.claimed ? ' gold' : ''), m.claimed ? '받았어요 ✓' : '★ ' + m.reward + (m.now >= m.goal ? ' 받기' : ''));
      btn.type = 'button'; btn.disabled = m.claimed || m.now < m.goal;
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          const n = await rpc('mission_claim', { p_token: T, p_key: m.key });
          sfx.coin(); me.emote('happy'); me.pop('⭐');
          showFx('', r.teacher ? '미션 성공! 👏' : '미션 성공! ★ +' + n, 2000);
          await loadMe(); drawStar && drawStar(); refreshMissionDot(); openMissions();
        } catch (e) { msg.textContent = e.message; btn.disabled = false; }
      });
      row.append(left, btn); list.append(row);
    }
  });
}
$('bMission').addEventListener('click', openMissions);

// ───────── 계절 이벤트 ─────────
const XMAS_SPOT = [-7.5, 15.5];
const EVT = eventNow();
let xmasTree = null, ornList = [];
function eventNowCached() { return EVT; }
function setupEvent() {
  if (!EVT) return;
  if (EVT.key === 'xmas') {
    xmasTree = createBigTree(THREE);
    xmasTree.group.position.set(XMAS_SPOT[0], 0, XMAS_SPOT[1]);
    scene.add(xmasTree.group);
    world.colliders.circles.push({ x: XMAS_SPOT[0], z: XMAS_SPOT[1], r: 1.5 });
    loadOrnaments();
  }
}
async function loadOrnaments() {
  try { ornList = await rpc('ornament_list', { p_season: EVT.season }); xmasTree.setOrnaments(ornList, S.info.id); } catch (e) {}
}
function openXmas() {
  if (!xmasTree) return;
  const mine = ornList.filter((o) => o.owner === S.info.id);
  openSheet('🎄 성탄 트리 꾸미기', (body) => {
    body.append(el('p', 'hint', '친구들과 함께 큰 트리를 꾸며요! 한 사람에 장식 3개까지 달 수 있어요. (달았어요 ' + mine.length + '/3 · 트리 장식 모두 ' + ornList.length + '개)'));
    const grid = el('div', 'grid'); body.append(grid);
    const msg = el('div', 'msg'); body.append(msg);
    for (const [k, n] of ORN_KINDS) {
      const c = el('button', 'card' + (mine.length >= 3 ? ' poor' : '')); c.type = 'button';
      const img = el('img'); img.alt = ''; img.src = thumbOf('orn', k); c.append(img, el('span', '', n));
      c.addEventListener('click', async () => {
        if (mine.length >= 3) { msg.textContent = '장식은 3개까지 달 수 있어요. 내 장식을 떼면 다시 달 수 있어요.'; return; }
        const p = me.group.position;
        const a = Math.atan2(p.z - XMAS_SPOT[1], p.x - XMAS_SPOT[0]) + (Math.random() - 0.5) * 1.4, h = 0.08 + Math.random() * 0.8;
        try {
          await rpc('ornament_add', { p_token: T, p_season: EVT.season, p_kind: k, p_a: a, p_h: h });
          await loadOrnaments(); closeSheet(); sfx.happy(); me.emote('happy'); me.pop('🎄');
          toast(n + ' 장식을 달았어요! 🎄');
        } catch (e) { msg.textContent = e.message; }
      });
      grid.append(c);
    }
    if (mine.length) {
      const del = el('button', 'btn', '내가 단 장식 하나 떼기'); del.type = 'button'; del.style.marginTop = '10px';
      del.addEventListener('click', async () => { try { await rpc('ornament_delete', { p_token: T, p_id: mine[mine.length - 1].id }); await loadOrnaments(); openXmas(); } catch (e) { msg.textContent = e.message; } });
      body.append(del);
    }
  });
}
// 부활절 달걀: 내 마을에 5개가 숨어 있어요 (가까이 가면 저절로 주워요)
let eggs = [], eggFound = new Set(), eggBusy = false;
async function setupEggs() {
  for (const e of eggs) scene.remove(e.g);
  eggs = [];
  if (!EVT || EVT.key !== 'easter' || !isMine()) return;
  try { const st = await rpc('egg_state', { p_token: T }); eggFound = new Set(st.found || []); } catch (e) { return; }
  const blocked = (x, z) => {
    const q = { x, z }; const bx = x, bz = z;
    collide(q, 1.0); if (Math.hypot(q.x - bx, q.z - bz) > 0.01) return true;
    return Math.hypot(x - SPOTS.spawn[0], z - SPOTS.spawn[1]) < 4;
  };
  eggSpots(EVT.day + S.info.id, BOUNDS, blocked).forEach(([x, z], i) => {
    if (eggFound.has(i)) return;
    const g = easterEgg(THREE, i); g.position.set(x, 0, z); scene.add(g); eggs.push({ g, i, x, z });
  });
}
function updateEggs(t) {
  const p = me.group.position;
  for (const e of eggs) {
    e.g.rotation.y = t * 1.5 + e.i; e.g.position.y = Math.abs(Math.sin(t * 2 + e.i)) * 0.15;
    if (!eggBusy && room === 'village' && Math.hypot(p.x - e.x, p.z - e.z) < 1.3) collectEgg(e);
  }
}
async function collectEgg(e) {
  eggBusy = true;
  try {
    const r = await rpc('egg_find', { p_token: T, p_n: e.i });
    scene.remove(e.g); eggs = eggs.filter((x) => x !== e); eggFound.add(e.i);
    sfx.coin(); me.pop('🥚'); me.emote('happy', 1.2);
    if (r.found >= 5) { showFx('🥚', r.reward ? '달걀 5개 다 찾았어요! ★ +1' : '달걀 5개 다 찾았어요!', 2600); loadMe().then(() => drawStar && drawStar()).catch(() => {}); }
    else toast('🥚 달걀을 찾았어요! (' + r.found + '/5)');
  } catch (err) { toast(err.message); }
  eggBusy = false;
}
$('bEvent').addEventListener('click', () => {
  if (!EVT) return;
  if (EVT.key === 'xmas') {
    const p = me.group.position;
    if (Math.hypot(p.x - XMAS_SPOT[0], p.z - XMAS_SPOT[1]) < 4.3) openXmas();
    else { toast('🎄 마을 입구 왼쪽의 큰 트리로 가서 장식을 달아요!', 3500); }
  } else {
    if (!isMine()) { toast('🥚 내 마을에서 달걀을 찾을 수 있어요!'); return; }
    toast('🥚 마을 곳곳에 숨은 달걀을 찾아요! (' + eggFound.size + '/5) 가까이 가면 저절로 주워요.', 4000);
  }
});

// ───────── 이번 주 공지 팝업 ─────────
// 지난 주일(한국 시간) 이후에 올린 📌 공지가 있으면 하루에 한 번 보여 줘요. 없으면 안 떠요.
let noticeP = null;
const kstDay = (t) => new Date(new Date(t).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
function weekNotice(n, today) {
  if (!n || !today) return null;
  const d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return kstDay(n.created_at) >= d.toISOString().slice(0, 10) ? n : null;
}
function openNotice(n, after) {
  openSheet('📢 이번 주 공지', (body) => {
    const v = el('div', 'verse big'); v.style.cssText = 'text-align:left;font-size:19px;background:#eaf6fc;color:#163a63';
    v.append(el('b', '', n.title)); v.firstChild.style.cssText = 'display:block;font-size:22px;margin-bottom:6px';
    if (n.body) { const t = el('span', '', n.body); t.style.cssText = 'display:block;white-space:pre-wrap;font-weight:400'; v.append(t); }
    v.append(el('span', 'ref', (n.author || '') + ' · 교회 게시판'));
    body.append(v);
    const b = el('button', 'btn gold', '확인했어요 👍'); b.style.cssText = 'width:100%;min-height:54px;font-size:19px';
    b.addEventListener('click', () => { sfx.pop(); closeSheet(); });
    body.append(b);
  }, after);
  try { localStorage.setItem('notice.pop', S.me.today + ':' + n.id); } catch (e) {}
}

// ───────── 시작 ─────────
(async () => {
  try {
    await Promise.all([loadMe(), loadPrices(), loadDir().catch(() => {})]);
    loadBoard().catch(() => {});
    me.setName(S.info.kind === 'teacher' ? S.info.name + ' ' + (S.info.title || '선생님') : S.info.name, '#ffe9a8');
    if (S.avatar) me.setLook(S.avatar.gender, S.avatar.look || {});
    setupEvent();
    await enterVillage(S.info.id);
    refreshMissionDot();
    // 이번 주 공지 (지난 주일 이후 📌 공지) — 아래 처음 순서에서 하루 한 번 보여 줘요
    noticeP = rpc('notice_now', {}).catch(() => null);
  } catch (e) {
    if (/다시 로그인/.test(e.message)) { try { localStorage.removeItem(KEY); } catch (x) {} fail('다시 로그인해 주세요.'); }
    else fail('마을을 불러오지 못했어요. 인터넷을 확인해 주세요. (' + e.message + ')');
    return;
  }
  $('load').hidden = true; $('hud').hidden = false;
  me.warmFaces(renderer);
  if (coarse) $('joyHint').hidden = false; else $('joyHint').textContent = 'WASD로 걷기';
  if (!new URLSearchParams(location.search).has('still')) renderer.setAnimationLoop(frame);
  // 폰이 잠기거나 앱을 내리면: 소리·화면 그리기·교회 실시간 연결을 멈춰요. 돌아오면 다시 시작해요.
  let away = false;
  const goAway = () => {
    if (away) return; away = true;
    pauseAll(); renderer.setAnimationLoop(null);
    if (room === 'church') presence.leave();
  };
  const comeBack = () => {
    if (!away || document.hidden) return; away = false;
    resumeAll(); clock.update(); clock.reset && clock.reset();
    if (!new URLSearchParams(location.search).has('still')) renderer.setAnimationLoop(frame);
    if (room === 'church') presence.join('church');
  };
  document.addEventListener('visibilitychange', () => (document.hidden ? goAway() : comeBack()));
  addEventListener('pagehide', goAway);
  addEventListener('pageshow', comeBack);
  addEventListener('freeze', goAway);
  addEventListener('resume', comeBack);
  if (new URLSearchParams(location.search).has('still')) frame();
  const needBirth = () => { let skip = null; try { skip = localStorage.getItem('birth.skip'); } catch (e) {} return S.info.kind === 'student' && !S.me.birth && skip !== String(S.me.today); };
  let verseSeen = null, tutSeen = null; try { verseSeen = localStorage.getItem('town.verse'); tutSeen = localStorage.getItem('town.tutorial'); } catch (e) {}
  // 처음 들어올 때 차례로: 양 만들기 → 생일 → 학년 → 오늘의 말씀 → 튜토리얼
  const intro = [];
  if (!S.avatar || !S.avatar.gender) intro.push(openCreate);
  if (needBirth()) intro.push(openBirth);
  if (S.info.kind === 'student' && !S.info.grade) intro.push(openGrade);
  if (verseSeen !== String(S.me.today)) intro.push(openVerse);
  const notice = weekNotice(await Promise.race([noticeP, new Promise((r) => setTimeout(r, 2000))]), S.me.today);
  let popSeen = null; try { popSeen = localStorage.getItem('notice.pop'); } catch (e) {}
  if (notice && popSeen !== S.me.today + ':' + notice.id) intro.push((after) => openNotice(notice, after));
  const runIntro = () => {
    const f = intro.shift();
    if (!f) { if (tutSeen !== 'done') startTutorial(); else toast((S.info.kind === 'teacher' ? '선생님, ' : '') + '환영해요! 오른쪽 길로 가면 교회 ⛪', 4000); return; }
    f(() => setTimeout(runIntro, 300));
    if (f === openCreate) sheetOnClose = ((g) => () => { if (g) g(); setTimeout(runIntro, 300); })(sheetOnClose);
  };
  showLock(S.me.lock); watchLock();
  runIntro();
  loadPrayers().catch(() => {});
  if (isBirthday(S.me.birth, S.me.today)) setTimeout(() => { showFx('', '🎂 생일 축하해요, ' + S.info.name + '!', 3500); me.emote('happy'); }, 800);
})();
