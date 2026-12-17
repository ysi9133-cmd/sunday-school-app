// 교회에 늘 있는 "양승일 전도사" 캐릭터 (오리지널, 동글동글 인형 느낌)
// 갈색 머리, 둥근 안경, 남색·초록 조끼, 흰 셔츠, 나무 십자가 목걸이, 이름표, 성경책, 베이지 바지
export function createPastor(THREE, { name = '양승일 전도사' } = {}) {
  const group = new THREE.Group(); group.name = 'pastor';
  const root = new THREE.Group(); group.add(root);
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
  const skin = std('#ffdcc2'), hair = std('#5a3826', { roughness: 0.75 }), shirt = std('#f6f1e6'), vest = std('#2f4f6a'), vest2 = std('#3f7a5a'),
    pants = std('#cdb48d'), shoe = std('#7a4a2a', { roughness: 0.6 }), frame = std('#4a2f1f', { roughness: 0.5 }), wood = std('#b07a46'), bible = std('#6b2f22'), gold = std('#e8b64a', { metalness: 0.7, roughness: 0.3 });
  const add = (p, m) => { m.castShadow = true; m.receiveShadow = true; p.add(m); return m; };
  const S = (r, ws = 18, hs = 14) => new THREE.SphereGeometry(r, ws, hs);

  // 다리 + 신발
  const legs = [];
  for (const sx of [-1, 1]) {
    const pv = new THREE.Group(); pv.position.set(sx * 0.13, 0.55, 0); root.add(pv);
    add(pv, new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.32, 6, 12), pants)).position.y = -0.24;
    const sh = add(pv, new THREE.Mesh(S(0.12), shoe)); sh.scale.set(0.95, 0.6, 1.35); sh.position.set(0, -0.5, 0.05);
    legs.push(pv);
  }
  // 몸
  const torso = new THREE.Group(); torso.position.y = 0.95; root.add(torso);
  const body = add(torso, new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.32, 8, 18), shirt)); body.scale.set(1, 1, 0.82);
  const v = add(torso, new THREE.Mesh(new THREE.CapsuleGeometry(0.285, 0.26, 8, 18), vest)); v.scale.set(1, 1, 0.84); v.position.y = -0.04;
  // 조끼 가운데 초록 V
  const vv = add(torso, new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 3), vest2)); vv.rotation.set(Math.PI, 0, 0); vv.position.set(0, 0.12, 0.215); vv.scale.set(1, 1, 0.2);
  const collar = add(torso, new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.16, 3), shirt)); collar.rotation.x = Math.PI; collar.position.set(0, 0.26, 0.2); collar.scale.z = 0.3;
  // 목걸이 + 나무 십자가
  const neck = add(torso, new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.008, 4, 24, Math.PI), std('#7a5a3a'))); neck.rotation.set(0.35, 0, Math.PI); neck.position.set(0, 0.32, 0.12);
  const cr = new THREE.Group(); cr.position.set(-0.02, 0.06, 0.25); torso.add(cr);
  add(cr, new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.13, 0.02), wood)); add(cr, new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.02), wood)).position.y = 0.025;
  // 이름표
  const tagTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 64); x.strokeStyle = '#9aa'; x.lineWidth = 4; x.strokeRect(2, 2, 124, 60); x.fillStyle = '#222'; x.font = '700 34px "Noto Sans KR", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('양승일', 64, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.065), new THREE.MeshStandardMaterial({ map: tagTex, roughness: 0.6 })); tag.position.set(0.12, 0.13, 0.245); tag.rotation.y = 0.3; torso.add(tag);
  // 팔
  const arms = [];
  for (const sx of [-1, 1]) {
    const pv = new THREE.Group(); pv.position.set(sx * 0.3, 0.2, 0); torso.add(pv);
    add(pv, new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 6, 12), shirt)).position.y = -0.18;
    add(pv, new THREE.Mesh(S(0.075), skin)).position.y = -0.4;
    pv.rotation.z = sx * 0.18; pv.userData.sx = sx; arms.push(pv);
  }
  // 성경책 (왼팔)
  const bk = new THREE.Group(); bk.position.set(0.02, -0.33, 0.1); arms[0].add(bk);
  add(bk, new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.22), bible));
  add(bk, new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.2), std('#f3ead2'))).position.x = 0.01;
  const bc = new THREE.Group(); bc.position.set(-0.042, 0, 0); bk.add(bc);
  add(bc, new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.12, 0.025), gold)); add(bc, new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.025, 0.08), gold)).position.y = 0.025;
  bk.rotation.y = 0.2;
  // 머리
  const head = new THREE.Group(); head.position.y = 1.62; root.add(head);
  const face = add(head, new THREE.Mesh(S(0.36, 28, 22), skin)); face.scale.set(1.06, 0.97, 0.96); head.scale.setScalar(1.1);
  for (const sx of [-1, 1]) add(head, new THREE.Mesh(S(0.07), skin)).position.set(sx * 0.37, -0.02, 0);
  // 머리카락: 위를 덮는 반구 + 앞머리 + 삐침
  const hairCap = add(head, new THREE.Mesh(new THREE.SphereGeometry(0.385, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), hair)); hairCap.position.y = 0.03; hairCap.rotation.x = -0.18; hairCap.scale.set(1.06, 1, 1.02);
  // 몽글몽글 앞머리 (동그란 덩어리 여러 개)
  for (let i = 0; i < 6; i++) {
    const a = -0.95 + i * 0.38, f = add(head, new THREE.Mesh(S(0.12, 16, 12), hair));
    f.position.set(Math.sin(a) * 0.29, 0.2 - Math.abs(a) * 0.03, Math.cos(a) * 0.26); f.scale.set(1.15, 0.8, 0.85);
  }
  for (let i = 0; i < 5; i++) { const a = 2.2 + i * 0.47, b = add(head, new THREE.Mesh(S(0.15, 16, 12), hair)); b.position.set(Math.sin(a) * 0.27, 0.1, Math.cos(a) * 0.27); }
  for (const sx of [-1, 1]) { const sd = add(head, new THREE.Mesh(S(0.13), hair)); sd.scale.set(0.6, 1.1, 0.9); sd.position.set(sx * 0.33, 0.05, -0.05); }
  const tuft = add(head, new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.025, 8, 16, Math.PI * 1.2), hair)); tuft.position.set(0.03, 0.42, 0); tuft.rotation.set(0, Math.PI / 2, 0.3);
  // 얼굴 (눈, 코, 입, 볼, 안경)
  const dark = std('#2a1a12', { roughness: 0.4 });
  for (const sx of [-1, 1]) {
    const e = add(head, new THREE.Mesh(S(0.066), dark)); e.position.set(sx * 0.13, -0.005, 0.318); e.scale.set(0.82, 1.15, 0.5);
    const hl = new THREE.Mesh(S(0.02), std('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 })); hl.position.set(sx * 0.13 + 0.018, 0.028, 0.352); head.add(hl);
    const hl2 = new THREE.Mesh(S(0.009), hl.material); hl2.position.set(sx * 0.13 - 0.016, -0.03, 0.352); head.add(hl2);
    const ring = add(head, new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 8, 28), frame)); ring.position.set(sx * 0.14, 0.0, 0.335);
    const cheek = new THREE.Mesh(S(0.05), std('#f2a1a1', { transparent: true, opacity: 0.6 })); cheek.position.set(sx * 0.21, -0.1, 0.29); cheek.scale.set(1, 0.6, 0.4); head.add(cheek);
    const brow = add(head, new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.07, 4, 6), hair)); brow.rotation.z = Math.PI / 2 + sx * 0.12; brow.position.set(sx * 0.13, 0.12, 0.33);
  }
  const bridge = add(head, new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.08, 6), frame)); bridge.rotation.z = Math.PI / 2; bridge.position.set(0, 0.01, 0.345);
  const nose = add(head, new THREE.Mesh(S(0.03), std('#eeaa88'))); nose.position.set(0, -0.06, 0.35);
  const mouthOpen = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std('#a8443e')); mouthOpen.position.set(0, -0.15, 0.31); mouthOpen.scale.set(1, 0.8, 0.5); head.add(mouthOpen);
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 6, 16, Math.PI), std('#8a3a30')); smile.rotation.z = Math.PI; smile.position.set(0, -0.13, 0.335); head.add(smile);

  // 이름 위에 띄우기
  const nameTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.font = '700 56px Jua, "Noto Sans KR", sans-serif'; const tw = Math.min(500, x.measureText(name).width + 56); x.fillStyle = 'rgba(47,111,224,.88)'; x.beginPath(); x.roundRect((512 - tw) / 2, 18, tw, 88, 44); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 256, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const nm = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTex, depthWrite: false, transparent: true })); nm.scale.set(1.9, 0.48, 1); nm.position.y = 2.35; nm.renderOrder = 10; group.add(nm);

  let waveT = 0, talkT = 0, bubble = null, bubbleT = 0;
  function wave(secs = 2.6) { waveT = secs; }
  function talk(secs = 2.5) { talkT = secs; }
  function say(text, secs = 3.5) {
    if (bubble) { group.remove(bubble); bubble.material.map.dispose(); bubble.material.dispose(); bubble = null; }
    if (!text) return;
    const c = document.createElement('canvas'); c.width = 640; c.height = 170; const x = c.getContext('2d');
    x.font = '700 52px Jua, "Noto Sans KR", sans-serif';
    const tw = Math.min(630, x.measureText(text).width + 60);
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect((640 - tw) / 2, 8, tw, 104, 40); x.fill();
    x.beginPath(); x.moveTo(300, 108); x.lineTo(320, 150); x.lineTo(340, 108); x.fill();
    x.fillStyle = '#2a3350'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 320, 62, 600);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, depthTest: false, transparent: true }));
    bubble.scale.set(2.6, 0.69, 1); bubble.position.y = 2.95; bubble.renderOrder = 12; group.add(bubble); bubbleT = secs;
  }
  function update(dt, t) {
    root.position.y = Math.sin(t * 2) * 0.01;
    torso.scale.y = 1 + Math.sin(t * 2) * 0.01;
    head.rotation.z = Math.sin(t * 0.8) * 0.04;
    head.rotation.y = Math.sin(t * 0.5) * 0.12;
    const waving = waveT > 0; if (waving) waveT -= dt;
    const r = arms[1];
    r.rotation.z = THREE.MathUtils.lerp(r.rotation.z, waving ? 2.5 + Math.sin(t * 10) * 0.35 : 0.18, 0.15);
    r.rotation.x = THREE.MathUtils.lerp(r.rotation.x, waving ? -0.2 : 0, 0.15);
    arms[0].rotation.x = -0.35; arms[0].rotation.z = -0.25;
    if (talkT > 0) talkT -= dt;
    const open = talkT > 0 ? (Math.sin(t * 16) > 0) : waving;
    mouthOpen.visible = open; smile.visible = !open;
    if (bubble) { bubbleT -= dt; bubble.material.opacity = Math.min(1, bubbleT * 3); if (bubbleT <= 0) say(null); }
  }
  group.scale.setScalar(1.15);
  return { group, update, wave, talk, say, radius: 0.5 };
}

// ───────── 인사말: 늘 다르게 ─────────
const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
// 이름 부르기: 은혜야 / 하늘아
export function callName(full) {
  const n = String(full || '').trim();
  const given = n.length === 3 ? n.slice(1) : n;
  const c = given.charCodeAt(given.length - 1) - 0xac00;
  const has = c >= 0 && c <= 11171 && c % 28 !== 0;
  return given + (has ? '아' : '야');
}
export function givenName(full) { const n = String(full || '').trim(); return n.length === 3 ? n.slice(1) : n; }

export function pastorGreeting(ctx) {
  // ctx: { name, kind('student'|'teacher'), title, bday, otherBdays:[이름], isSunday, attended, quiz:{ref}|null, quizDone, season, hour }
  const teacher = ctx.kind === 'teacher';
  const call = teacher ? ctx.name + ' ' + (ctx.title || '선생님') + '님' : callName(ctx.name);
  const nm = teacher ? ctx.name + ' ' + (ctx.title || '선생님') + '님' : givenName(ctx.name);
  const H = ctx.hour;
  const hi = teacher ? [
    `${call}, 오늘도 섬겨 주셔서 감사해요!`, `${call}, 반가워요! 아이들이 기다렸어요.`, `${call}, 수고 많으세요. 힘내세요!`,
    `${call}, 안녕하세요! 오늘도 은혜 가득한 하루예요.`, `${call}! 함께 해 주셔서 든든해요.`,
  ] : [
    `${call}, 안녕! 반가워!`, `${call}! 와, 왔구나!`, `오~ ${call}, 기다리고 있었어!`, `${call}, 어서 와! 보고 싶었어.`,
    `${call}, 하이파이브! ✋`, `${call}, 오늘도 와 줘서 고마워!`, `${call}~ 안녕안녕!`, `우와, ${call}! 오늘 멋진데?`,
    `${call}, 반가워! 전도사님이 너를 위해 기도했어.`,
    `${call}! 교회에 온 걸 환영해!`, `${call}, 오늘 표정이 밝구나!`, `${call}, 안녕! 오늘 기분은 어때?`, `짠! ${call}, 여기야 여기!`,
    `${call}, 하나님이 ${nm}${has(nm) ? '이를' : '를'} 정말 사랑하셔!`, `${call}, 우리 오늘도 신나게 놀자!`,
  ];
  const time = H < 11 ? ['좋은 아침이야! ☀️', '아침부터 힘이 넘치는구나!'] : H < 17 ? ['오늘 하루도 즐겁게 보내자!', '점심은 맛있게 먹었니?'] : ['오늘 하루도 수고 많았어!', '저녁 먹었니? 푹 쉬어야 해.', '오늘 밤도 기도하고 자자! 🌙'];
  const season = { spring: ['꽃이 활짝 폈지? 🌸', '봄바람이 참 좋다!'], summer: ['덥지? 물 많이 마셔! ☀️', '여름엔 시원한 수박이 최고야!'], autumn: ['낙엽이 예쁘지? 🍁', '감사가 넘치는 가을이야!'], winter: ['춥지? 따뜻하게 입어! ❄️', '곧 성탄절이야! 🎄', '눈사람 만들어 봤니? ⛄'] }[ctx.season] || [];
  const bless = [
    '하나님은 너를 정말 사랑하셔.', '너는 하나님의 소중한 보물이야.', '오늘도 예수님이 함께하셔!', '기도하면 하나님이 들으셔.',
    '친구에게 따뜻한 말 한마디 해 볼까?', '작은 친절도 하나님이 기뻐하셔.', '항상 기뻐하고, 쉬지 말고 기도하자!', '너는 세상의 빛이야! ✨',
    '두려워하지 마, 하나님이 지켜 주셔.', '감사하는 마음이 최고야!', '서로 사랑하자! ❤️', '네가 웃으면 전도사님도 행복해.',
  ];
  const lines = [];
  if (ctx.bday) {
    lines.push(pick(teacher ? [`${call}, 생일 축하드려요! 🎂`, `${call}, 오늘 생일이시죠? 축복해요! 🎉`] : [
      `${call}, 생일 축하해! 🎂🎉`, `오늘 ${nm}의 생일이구나! 정말 축하해! 🎈`, `${call}, 태어나 줘서 고마워! 생일 축하해! 🎂`,
      `생일 축하합니다~ 사랑하는 ${nm}! 🎶`, `${call}, 하나님이 ${nm}의 생일을 기뻐하셔! 🎁`]));
    lines.push(pick(['올해도 하나님 사랑 가득 받길 기도할게!', '마을에 풍선이랑 케이크가 생겼어. 가서 봐!', '친구들이 방명록에 축하해 줄 거야!']));
  } else lines.push(pick(hi));
  if (!teacher) {
    if (ctx.isSunday && !ctx.attended) lines.push(pick(['오늘은 주일! 강대상 앞에서 출석 도장 꼭 찍어! ✓', '앗, 출석 도장 아직이지? 앞에 도장대가 있어!', '주일 출석 도장 찍으면 달란트를 받아! ⭐']));
    else if (ctx.isSunday && ctx.attended) lines.push(pick(['오늘 출석 도장 찍었구나! 최고야! 👍', '예배에 와 줘서 정말 고마워!', '출석 완료! 다음 주일에도 만나자!']));
    if (ctx.quiz && !ctx.quizDone && Math.random() < 0.7) lines.push(pick([`이번 주 말씀은 ${ctx.quiz.ref}! 책장 옆 두루마리에서 퀴즈 풀어 봐!`, `말씀 퀴즈 풀어 봤니? 왼쪽 앞 두루마리를 눌러 봐! 📜`, `${ctx.quiz.ref} 말씀, 외워 봤어? 퀴즈 맞히면 달란트야!`]));
    else if (ctx.quiz && ctx.quizDone && Math.random() < 0.4) lines.push(pick(['이번 주 말씀 퀴즈 맞혔지? 대단해! 📖', `${ctx.quiz.ref} 말씀을 마음에 꼭 품자!`]));
  }
  const others = (ctx.otherBdays || []).filter((n) => n !== ctx.name);
  if (others.length && Math.random() < 0.8) lines.push(`오늘은 ${others.slice(0, 3).join(', ')}${others.length > 3 ? ' 외 ' + (others.length - 3) + '명' : ''}의 생일이래! 같이 축하해 주자 🎉`);
  if (lines.length < 3) lines.push(pick([...time, ...season, ...bless, ...bless]));
  if (lines.length < 3 && Math.random() < 0.5) lines.push(pick(bless));
  return lines;
  function has(w) { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 !== 0; }
}

// 최근에 한 인사는 피해서 늘 다르게
export function freshGreeting(ctx, storeKey = 'pastor.recent') {
  let recent = [];
  try { recent = JSON.parse(localStorage.getItem(storeKey) || '[]'); } catch (e) {}
  let best = null;
  for (let i = 0; i < 40; i++) {
    const lines = pastorGreeting(ctx), key = lines.join('|');
    if (!recent.includes(key) && (!best || !recent.includes(lines[0]))) { best = lines; if (!recent.includes(lines[0])) break; }
  }
  best = best || pastorGreeting(ctx);
  recent = [best.join('|'), best[0], ...recent].slice(0, 24);
  try { localStorage.setItem(storeKey, JSON.stringify(recent)); } catch (e) {}
  return best;
}
