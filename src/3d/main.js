// Bản 3D: ghép sân khấu, nhân vật, hành vi, bộ bài, vũ đạo và giao diện.

import * as THREE from 'three';
import { Stage3D, SEAT, BALL, TABLE } from './scene.js';
import { Avatar } from './avatar.js';
import { addJewelry } from './jewelry.js';
import { Body } from './body.js';
import { Behavior } from './behavior.js';
import { Cards3D } from './cards3d.js';
import { Choreo, SLOTS } from './choreo.js';
import { Voice } from '../voice.js';
import { paintAtlas, cellUV } from '../card-art.js';
import { Timeline, shuffled } from '../tween.js';
import { CARDS, LINES, POSITIONS, cleanQuestion, composeReading } from '../tarot.js';
import { tokenize } from '../viseme.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const voice = new Voice();
const tl = new Timeline();
let stage, avatar, body, behavior, cards, choreo, skeleton;
let phase = 'loading';
let run = 0;
let reading = null;
let question = '';
let time = 0;
let paused = false;
let last = performance.now();
let atlasCanvas = null;
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
let pointerInside = false;

// ---------- Tải ----------

async function fontsReady() {
  if (!document.fonts?.load) return;
  await Promise.race([
    Promise.all([document.fonts.load('600 30px "Cormorant Garamond"', 'Hoàng Hậu Ẩn Sĩ'), document.fonts.load('italic 500 17px "Cormorant Garamond"', 'The Fool')]),
    new Promise((r) => setTimeout(r, 2500)),
  ]).catch(() => {});
}

async function loadAvatar(url, ext, buffer) {
  const loading = $('loading');
  const next = await Avatar.load(url, {
    ext,
    buffer,
    textureBase: 'assets/avatar',
    onProgress: (e) => {
      if (e.total) loading.textContent = `Đang mời Lam Nguyệt vào phòng… ${Math.round((e.loaded / e.total) * 100)}%`;
      else loading.textContent = `Đang mời Lam Nguyệt vào phòng… ${Math.round(e.loaded / 1024)} KB`;
    },
  });
  if (avatar) {
    stage.scene.remove(avatar.root);
    if (skeleton) stage.scene.remove(skeleton);
  }
  avatar = next;
  avatar.root.position.set(0, 0, SEAT.z);
  stage.scene.add(avatar.root);
  if (ext === 'fbx') addJewelry(avatar);
  const oldHands = body?.hands;
  body = new Body(avatar);
  if (oldHands) body.hands = oldHands;
  if (choreo) choreo.body = body;
  skeleton = new THREE.SkeletonHelper(avatar.model);
  skeleton.visible = $('showRig')?.checked ?? false;
  stage.scene.add(skeleton);
  const missing = ['head', 'leftHand', 'rightHand', 'leftIndex1', 'rightIndex1'].filter((k) => !avatar.bones[k]);
  const noFace = ['eyeBlinkLeft', 'viseme_aa', 'jawOpen'].filter((k) => !avatar.hasMorph(k));
  $('avatarInfo').textContent =
    `${Object.keys(avatar.bones).length} xương, ${avatar.morphs.size} biểu cảm.` +
    (missing.length ? ` Thiếu xương: ${missing.join(', ')}.` : '') +
    (noFace.length ? ` Thiếu biểu cảm: ${noFace.join(', ')}.` : '');
}

// ---------- Phụ đề ----------

let capText = null;
let capIndex = -2;
voice.onCaption = (text, index) => {
  const el = $('caption');
  if (text !== capText) {
    capText = text;
    capIndex = -2;
    let html = '';
    let pos = 0;
    tokenize(text).forEach((t, i) => {
      html += esc(text.slice(pos, t.index)) + `<span class="w" data-i="${i}">${esc(t.word)}</span>`;
      pos = t.end;
    });
    el.innerHTML = html + esc(text.slice(pos));
  }
  if (index !== capIndex) {
    capIndex = index;
    for (const s of el.querySelectorAll('.w')) s.classList.toggle('on', Number(s.dataset.i) <= index);
  }
};

const say = (text) => voice.say(text);

// ---------- Kịch bản ----------

function setPhase(p) {
  phase = p;
  const busy = p === 'shuffle' || p === 'reading' || p === 'loading';
  $('draw').disabled = busy;
  $('draw').textContent = p === 'pick' || p === 'done' ? 'Trải bài mới' : 'Tráo bài';
  $('greet').disabled = busy;
  $('question').disabled = busy || p === 'pick';
  const hint = $('hint');
  hint.hidden = p !== 'pick';
  if (p === 'pick') hint.textContent = `Chọn ${3 - choreo.picked.length} lá bài nữa`;
}

async function startDraw() {
  const id = ++run;
  const alive = () => id === run;
  question = cleanQuestion($('question').value);
  reading = null;
  $('reading').hidden = true;
  clearSlots();
  setPhase('shuffle');
  stage.setShot('portrait');
  behavior.raiseBrows(0.8);
  stage.magic = 1;
  choreo.setup(shuffled([...CARDS.keys()]));
  const line = say(LINES.shuffle);
  const ok = await choreo.shuffle();
  if (!alive() || !ok) return;
  stage.magic = 0.3;
  await line;
  if (!alive()) return;
  setPhase('pick');
  stage.setShot('table');
  say(LINES.pick);
}

async function onPick(card) {
  if (phase !== 'pick') return;
  const k = choreo.picked.length;
  const p = choreo.pick(card);
  behavior.nod(0.5);
  showSlot(k);
  $('hint').textContent = `Chọn ${3 - choreo.picked.length} lá bài nữa`;
  if (choreo.picked.length === 3) {
    setPhase('reading');
    await p;
    runReading(run);
  }
}

async function runReading(id) {
  const alive = () => id === run;
  reading = composeReading(question, choreo.picked.map((c) => c.cid));
  stage.magic = 0.6;
  await say(LINES.reveal);
  if (!alive()) return;
  const intro = say(reading.intro);
  for (let k = 0; k < 3; k++) {
    if (!alive()) return;
    stage.setShot('table');
    await choreo.reveal(k);
    if (!alive()) return;
    showSlot(k, true);
    behavior.nod(0.6);
    if (k === 0) await intro;
    stage.setShot('portrait');
    choreo.present(k);
    await say(reading.lines[k].text);
    if (!alive()) return;
    await choreo.rest(0.5);
  }
  behavior.lookAt(null);
  stage.magic = 0.15;
  showReading();
  setPhase('done');
  await say(reading.outro);
}

async function reset() {
  run++;
  voice.stop();
  behavior.lookAt(null);
  stage.magic = 0;
  stage.setShot('portrait');
  clearSlots();
  $('reading').hidden = true;
  await choreo.clear();
  setPhase('idle');
}

// ---------- Nhãn vị trí, bảng kết quả ----------

const slotEls = [];
function clearSlots() {
  $('slots').innerHTML = '';
  slotEls.length = 0;
}

function showSlot(k, revealed = false) {
  let el = slotEls[k];
  if (!el) {
    el = document.createElement('div');
    el.className = 'slot';
    $('slots').append(el);
    slotEls[k] = el;
  }
  el.innerHTML = esc(POSITIONS[k].label) + (revealed && reading ? `<b>${esc(reading.lines[k].card.name)}</b>` : '');
}

function placeSlots() {
  if (!slotEls.length) return;
  const w = stage.renderer.domElement.clientWidth;
  const h = stage.renderer.domElement.clientHeight;
  slotEls.forEach((el, k) => {
    const card = choreo.picked[k];
    if (!card) return;
    const p = card.mesh.position.clone().add(new THREE.Vector3(0, 0, 0.075)).project(stage.camera);
    el.style.left = `${((p.x + 1) / 2) * w}px`;
    el.style.top = `${((1 - p.y) / 2) * h}px`;
    el.style.opacity = card.mesh.position.distanceTo(SLOTS[k]) < 0.02 ? '1' : '0';
  });
}

function cardThumb(cid) {
  const [u0, v0, u1, v1] = cellUV(cid + 1);
  const W = atlasCanvas.width;
  const H = atlasCanvas.height;
  const c = document.createElement('canvas');
  c.width = 120;
  c.height = 208;
  c.getContext('2d').drawImage(atlasCanvas, u0 * W, v0 * H, (u1 - u0) * W, (v1 - v0) * H, 0, 0, 120, 208);
  c.className = 'thumb';
  c.setAttribute('aria-hidden', 'true');
  return c;
}

function showReading() {
  $('readingQ').textContent = question ? `Câu hỏi: “${question}”` : 'Không có câu hỏi cụ thể.';
  const list = $('readingList');
  list.innerHTML = reading.lines
    .map((l) => `<li><div><span>${esc(l.position.label)}</span><strong>${esc(l.card.name)}</strong> <em class="muted">${esc(l.card.en)}</em><p>${esc(l.card[l.position.key])}</p></div></li>`)
    .join('');
  [...list.children].forEach((li, k) => li.prepend(cardThumb(choreo.picked[k].cid)));
  $('readingOutro').textContent = reading.outro;
  $('reading').hidden = false;
}

async function replay() {
  if (!reading) return;
  const id = run;
  for (const text of [reading.intro, ...reading.lines.map((l) => l.text), reading.outro]) {
    if (id !== run) return;
    await say(text);
  }
}

// ---------- Bảng Khớp ----------

const EXPR = {
  viseme_aa: 'Mở miệng (a)',
  viseme_O: 'Tròn môi (o)',
  viseme_I: 'Bè môi (i)',
  mouthSmileLeft: 'Cười',
  eyeBlinkLeft: 'Nhắm mắt',
  browInnerUp: 'Nhướng mày',
};

function buildRigPanel() {
  const vals = Object.fromEntries(Object.keys(EXPR).map((k) => [k, 0]));
  $('sliders').innerHTML = Object.entries(EXPR)
    .map(([k, label]) => `<div class="slider"><label for="s-${k}">${esc(label)}</label><input type="range" id="s-${k}" min="0" max="1" step="0.01" value="0"><output id="o-${k}">0</output></div>`)
    .join('');
  const apply = () => {
    if (!$('manual').checked) return (behavior.manual = null);
    const m = { ...vals };
    m.mouthSmileRight = m.mouthSmileLeft;
    m.eyeBlinkRight = m.eyeBlinkLeft;
    behavior.manual = m;
  };
  for (const k of Object.keys(EXPR)) {
    $(`s-${k}`).addEventListener('input', (e) => {
      vals[k] = Number(e.target.value);
      $(`o-${k}`).textContent = vals[k].toFixed(2);
      apply();
    });
  }
  $('manual').addEventListener('change', apply);
  $('showRig').addEventListener('change', (e) => skeleton && (skeleton.visible = e.target.checked));
  $('sayBtn').addEventListener('click', () => {
    const text = $('sayText').value.trim();
    if (text) say(text);
  });
  $('audioFile').addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (f) voice.sayAudio(f, '').catch((err) => showError(`Không phát được tệp âm thanh: ${err.message}`));
  });
  $('modelFile').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    try {
      await loadAvatar(url, f.name.split('.').pop().toLowerCase());
    } catch (err) {
      showError(`Không nạp được mô hình: ${err.message}`);
    }
  });
  $('voiceSel').addEventListener('change', (e) => {
    voice.voice = voice.voices[Number(e.target.value)] ?? null;
    fillVoices();
  });
  fillVoices();
  voice.synth?.addEventListener?.('voiceschanged', fillVoices);
}

function fillVoices() {
  const sel = $('voiceSel');
  sel.innerHTML = voice.voices.length
    ? voice.voices.map((v, i) => `<option value="${i}" ${v === voice.voice ? 'selected' : ''}>${esc(v.name)}${v.localService ? '' : ' (mạng)'}</option>`).join('')
    : '<option>Không tìm thấy giọng tiếng Việt</option>';
  sel.disabled = !voice.voices.length;
  $('voiceInfo').textContent = `Đang dùng: ${voice.voiceName}`;
}

function showError(msg) {
  $('caption').textContent = msg;
  capText = null;
}

// ---------- Vòng vẽ ----------

function frame(now) {
  const dt = paused ? 0 : Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  tl.update(dt);
  const s = behavior.update(dt);
  body.look.target.copy(s.lookTarget);
  body.update(dt, time, s);
  stage.update(time, dt);
  stage.render();
  stage.adapt(dt);
  placeSlots();
  requestAnimationFrame(frame);
}

// ---------- Khởi động ----------

async function boot() {
  const loading = $('loading');
  try {
    await fontsReady();
    atlasCanvas = paintAtlas();
    stage = new Stage3D($('gl'));
    const resize = () => stage.resize($('gl').clientWidth, $('gl').clientHeight);
    new ResizeObserver(resize).observe($('stage'));
    resize();
    behavior = new Behavior(voice, stage.camera);
    behavior.glanceSpots = [new THREE.Vector3(BALL.x, TABLE.y + 0.12, BALL.z), new THREE.Vector3(-0.34, TABLE.y + 0.15, 0.04), new THREE.Vector3(0.95, 1.75, -2.3)];
    // Mô hình nằm trong một module JS (base64) để mọi nơi lưu trữ đều phục vụ được.
    loading.textContent = 'Đang mời Lam Nguyệt vào phòng…';
    const { default: b64 } = await import('../../assets/avatar/avatar-fbx.js');
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    await loadAvatar('avatar.fbx', 'fbx', bin.buffer);
    cards = new Cards3D(stage.scene, atlasCanvas);
    choreo = new Choreo({ body, cards, tl, behavior, stage });
  } catch (err) {
    loading.textContent = `Không mở được phòng bói: ${err.message}`;
    console.error(err);
    return;
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  behavior.calm = reduce.matches;
  reduce.addEventListener?.('change', (e) => (behavior.calm = e.matches));
  loading.classList.add('done');
  setPhase('idle');
  buildRigPanel();

  const stageEl = $('stage');
  const updatePointer = (e) => {
    const r = stageEl.getBoundingClientRect();
    pointerNdc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointerNdc, stage.camera);
  };
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.4);
  stageEl.addEventListener('pointermove', (e) => {
    updatePointer(e);
    pointerInside = true;
    const hit = raycaster.ray.intersectPlane(plane, new THREE.Vector3());
    if (hit) behavior.setPointer(hit);
    if (phase === 'pick') {
      const c = cards.pick(raycaster, (c) => !choreo.picked.includes(c));
      choreo.setHover(c);
      stageEl.style.cursor = c ? 'pointer' : '';
    }
  });
  stageEl.addEventListener('pointerleave', () => {
    pointerInside = false;
    if (phase === 'pick') choreo.setHover(null);
  });
  stageEl.addEventListener('click', (e) => {
    updatePointer(e);
    if (phase === 'pick') {
      const c = cards.pick(raycaster, (c) => !choreo.picked.includes(c));
      if (c) onPick(c);
    } else if (phase === 'done' && reading && cards.pick(raycaster, (c) => choreo.picked.includes(c))) {
      $('reading').hidden = false;
    }
  });
  $('ask').addEventListener('submit', (e) => {
    e.preventDefault();
    if (phase === 'pick' || phase === 'done') reset().then(startDraw);
    else if (phase === 'idle') startDraw();
  });
  $('greet').addEventListener('click', () => {
    behavior.raiseBrows(1);
    behavior.nod(0.7);
    say(LINES.greet);
  });
  $('mute').addEventListener('click', (e) => {
    voice.muted = !voice.muted;
    e.currentTarget.setAttribute('aria-pressed', String(voice.muted));
    e.currentTarget.textContent = voice.muted ? 'Bật tiếng' : 'Tắt tiếng';
    if (voice.muted) voice.synth?.cancel();
  });
  $('rigBtn').addEventListener('click', (e) => {
    const open = $('rig').hidden;
    $('rig').hidden = !open;
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  $('replay').addEventListener('click', replay);
  $('closeReading').addEventListener('click', () => ($('reading').hidden = true));

  globalThis.chiemTinh3d = {
    stage, behavior, choreo, cards, voice, THREE, say, startDraw, reset,
    get body() { return body; },
    get avatar() { return avatar; },
    get phase() { return phase; },
    pick: (i) => onPick(choreo.order.filter((c) => !choreo.picked.includes(c))[i ?? 0]),
    pause: (v = true) => (paused = v),
    ready: true,
  };
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });
  void pointerInside;
}

boot();
