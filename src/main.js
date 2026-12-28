// Ghép mọi phần: tải ảnh, vẽ bộ bài, vòng vẽ, kịch bản trải bài và giao diện.

import { Stage } from './stage.js';
import { Character, SLIDERS, manualFromSliders } from './character.js';
import { Voice } from './voice.js';
import { CAM, Deck, project } from './deck.js';
import { Particles } from './particles.js';
import { cellUV, paintAtlas } from './card-art.js';
import { Timeline, clamp } from './tween.js';
import { CARDS, LINES, POSITIONS, composeReading, cleanQuestion } from './tarot.js';
import { tokenize } from './viseme.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const voice = new Voice();
const character = new Character(voice);
const tl = new Timeline();
const fx = new Particles();
const deck = new Deck(tl, fx);
let stage = null;
let atlasCanvas = null; // tranh 22 lá bài, dùng lại để cắt ảnh nhỏ cho bảng kết quả
let phase = 'loading'; // loading | idle | shuffle | pick | reading | done
let run = 0; // phiên kịch bản; tăng lên là các chuỗi cũ tự dừng
let reading = null;
let question = '';
let paused = false;
let time = 0;
let last = performance.now();
const sliderValues = Object.fromEntries(Object.keys(SLIDERS).map((k) => [k, 0]));

// ---------- Tải tài nguyên ----------

async function loadImage(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Không tải được ảnh (${res.status})`);
  const total = Number(res.headers.get('content-length')) || 0;
  const reader = res.body?.getReader();
  let blob;
  if (reader) {
    const parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      onProgress(got, total);
    }
    blob = new Blob(parts, { type: res.headers.get('content-type') || 'image/jpeg' });
  } else blob = await res.blob();
  const img = new Image();
  img.src = URL.createObjectURL(blob);
  await img.decode();
  return img;
}

async function fontsReady() {
  if (!document.fonts?.load) return;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await Promise.race([
    Promise.all([
      document.fonts.load('600 30px "Cormorant Garamond"', 'Hoàng Hậu Ẩn Sĩ'),
      document.fonts.load('italic 500 17px "Cormorant Garamond"', 'The Fool'),
    ]),
    wait(2500),
  ]).catch(() => {});
}

// ---------- Khung nhìn của bộ bài (theo vùng ảnh đang thấy) ----------

function deckView() {
  const r = stage.visibleRect();
  const vw = r.x1 - r.x0;
  const vh = r.y1 - r.y0;
  const narrow = vw < 900;
  // Tâm phối cảnh đặt giữa vùng đang thấy để quạt bài cân hai bên trên mọi khổ màn hình.
  CAM.cx = (r.x0 + r.x1) / 2;
  CAM.cy = (r.y0 + r.y1) / 2;
  const cx = narrow ? CAM.cx : clamp(830, r.x0 + vw * 0.3, r.x1 - vw * 0.3);
  const cardScale = narrow ? clamp(vw / 640, 0.62, 1) : 1;
  const gap = narrow ? vw * 0.29 : 250;
  return {
    cx,
    narrow,
    cardScale,
    spreadScale: clamp(vw / 1100, 0.45, 1),
    fanR: narrow ? vw * 0.64 : 640,
    spread: narrow ? 0.42 : 0.6,
    fanY: r.y0 + vh * 0.66,
    deckY: r.y0 + vh * 0.69,
    tableY: Math.min(r.y1 - 50, 900),
    slotY: r.y0 + vh * 0.68,
    slotX: [cx - gap, cx, cx + gap],
    slotScale: narrow ? cardScale * 1.12 : 1.2,
  };
}

// ---------- Phụ đề ----------

let capText = null;
let capIndex = -2;
voice.onCaption = (text, index) => {
  const el = $('caption');
  if (text !== capText) {
    capText = text;
    capIndex = -2;
    const toks = tokenize(text);
    let html = '';
    let pos = 0;
    toks.forEach((t, i) => {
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

function say(text) {
  return voice.say(text);
}

// ---------- Kịch bản ----------

function setPhase(p) {
  phase = p;
  const busy = p === 'shuffle' || p === 'reading' || p === 'loading';
  $('draw').disabled = busy;
  $('draw').textContent = p === 'pick' || p === 'done' ? 'Trải bài mới' : 'Tráo bài';
  $('greet').disabled = busy;
  $('question').disabled = busy || p === 'pick';
  updateHint();
}

function updateHint() {
  const el = $('hint');
  if (phase === 'pick') {
    el.hidden = false;
    el.textContent = `Chọn ${3 - deck.picked.length} lá bài nữa`;
  } else el.hidden = true;
}

async function startDraw() {
  const id = ++run;
  const alive = () => id === run;
  question = cleanQuestion($('question').value);
  reading = null;
  $('reading').hidden = true;
  clearSlots();
  setPhase('shuffle');
  character.setMagic(1);
  character.lean(0.006);
  character.raiseBrows(0.8);
  const line = say(LINES.shuffle);
  const ok = await deck.shuffle(deckView());
  if (!alive() || !ok) return;
  character.setMagic(0.35);
  character.lean(0);
  await deck.fan(deckView());
  if (!alive()) return;
  await line;
  if (!alive()) return;
  setPhase('pick');
  character.tapFingers(4);
  say(LINES.pick);
}

async function onPick(card) {
  if (phase !== 'pick') return;
  const view = deckView();
  const promise = deck.pick(card, view);
  character.nod(0.5);
  showSlot(deck.picked.length - 1);
  updateHint();
  if (deck.picked.length === 3) {
    setPhase('reading');
    await promise;
    runReading(run);
  }
}

async function runReading(id) {
  const alive = () => id === run;
  reading = composeReading(question, deck.picked.map((c) => c.cid));
  character.setMagic(0.6);
  await say(LINES.reveal);
  if (!alive()) return;
  await say(reading.intro);
  for (let k = 0; k < 3; k++) {
    if (!alive()) return;
    const c = deck.picked[k];
    character.lookAt(project(c.x, c.y, c.z));
    await deck.reveal(k);
    if (!alive()) return;
    showSlot(k, true);
    character.nod(0.6);
    const speech = say(reading.lines[k].text);
    setTimeout(() => {
      if (alive()) character.lookAt(null);
    }, 1500);
    await speech;
  }
  if (!alive()) return;
  character.setMagic(0.15);
  showReading();
  setPhase('done');
  await say(reading.outro);
}

async function reset() {
  run++;
  voice.stop();
  character.lookAt(null);
  character.setMagic(0);
  clearSlots();
  $('reading').hidden = true;
  await deck.hide();
  setPhase('idle');
}

// ---------- Nhãn vị trí và bảng kết quả ----------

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
  const c = deck.picked[k];
  el.innerHTML = esc(POSITIONS[k].label) + (revealed && reading ? `<b>${esc(reading.lines[k].card.name)}</b>` : '');
  el.dataset.cid = c ? c.cid : '';
}

function placeSlots() {
  if (!slotEls.length) return;
  const v = deckView();
  slotEls.forEach((el, k) => {
    const c = deck.picked[k];
    if (!c) return;
    const [x, y] = project(c.x, c.y + (201 / 2) * c.s + 8, c.z);
    const [cx, cy] = stage.imageToCss(x, y);
    el.style.left = `${cx}px`;
    el.style.top = `${cy}px`;
    el.style.opacity = Math.abs(c.x - v.slotX[k]) < 30 ? '1' : '0';
  });
}

// Ảnh nhỏ mặt lá bài (ô cid + 1 của atlas, ô 0 là mặt lưng).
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
  // Ảnh lấy theo chính lá trong lời đọc nên luôn khớp với chữ bên cạnh.
  [...list.children].forEach((li, k) => li.prepend(cardThumb(CARDS.indexOf(reading.lines[k].card))));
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

// ---------- Bảng điều khiển khớp ----------

function buildRigPanel() {
  $('sliders').innerHTML = Object.entries(SLIDERS)
    .map(([k, d]) => `<div class="slider"><label for="s-${k}">${esc(d.label)}</label><input type="range" id="s-${k}" min="${d.min}" max="${d.max}" step="0.01" value="0"><output id="o-${k}">0</output></div>`)
    .join('');
  for (const k of Object.keys(SLIDERS)) {
    $(`s-${k}`).addEventListener('input', (e) => {
      sliderValues[k] = Number(e.target.value);
      $(`o-${k}`).textContent = sliderValues[k].toFixed(2);
      if ($('manual').checked) character.manual = manualFromSliders(sliderValues);
    });
  }
  $('manual').addEventListener('change', (e) => {
    character.manual = e.target.checked ? manualFromSliders(sliderValues) : null;
  });
  $('showRig').addEventListener('change', (e) => {
    $('rigView').hidden = !e.target.checked;
  });
  $('sayBtn').addEventListener('click', () => {
    const text = $('sayText').value.trim();
    if (text) say(text);
  });
  $('audioFile').addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (f) voice.sayAudio(f, '').catch((err) => showError(`Không phát được tệp âm thanh: ${err.message}`));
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
  const f = deck.focus();
  if (f && phase !== 'reading') character.lookAt([f[0], f[1]]);
  else if (phase !== 'reading') character.lookAt(null);
  const params = character.update(dt);
  fx.update(dt);
  stage.render(time, params, deck.cards.length ? deck.geometry(stage.imageToClip) : null, fx.build(stage.projectToClip, 1 / stage.view.scale));
  placeSlots();
  if (!$('rigView').hidden) stage.drawRig($('rigView').getContext('2d'));
  requestAnimationFrame(frame);
}

// ---------- Khởi động ----------

async function boot() {
  const loading = $('loading');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  character.calm = fx.calm = reduce.matches;
  reduce.addEventListener?.('change', (e) => (character.calm = fx.calm = e.matches));
  try {
    const img = await loadImage('assets/concept.jpg', (got, total) => {
      loading.textContent = total ? `Đang thắp nến… ${Math.round((got / total) * 100)}%` : `Đang thắp nến… ${Math.round(got / 1024)} KB`;
    });
    await fontsReady();
    stage = new Stage($('gl'));
    atlasCanvas = paintAtlas();
    await stage.init(img, atlasCanvas);
  } catch (err) {
    loading.textContent = `Không mở được sân khấu: ${err.message}`;
    console.error(err);
    return;
  }
  loading.classList.add('done');
  new ResizeObserver(() => {
    stage.resize();
    deck.relayout(deckView());
  }).observe($('stage'));
  setPhase('idle');
  buildRigPanel();

  const stageEl = $('stage');
  const toImage = (e) => {
    const r = stageEl.getBoundingClientRect();
    return stage.cssToImage(e.clientX - r.left, e.clientY - r.top);
  };
  stageEl.addEventListener('pointermove', (e) => {
    const p = toImage(e);
    const [px, py] = p;
    character.setPointer([px, py]);
    if (phase === 'pick') {
      const c = deck.hitTest(px, py);
      deck.setHover(c);
      stageEl.style.cursor = c ? 'pointer' : '';
    }
  });
  stageEl.addEventListener('pointerleave', () => deck.setHover(null));
  stageEl.addEventListener('click', (e) => {
    const [px, py] = toImage(e);
    if (phase === 'pick') {
      const c = deck.hitTest(px, py);
      if (c) onPick(c);
    } else if (phase === 'done' && reading && deck.hitPicked(px, py)) {
      $('reading').hidden = false;
    }
  });
  $('ask').addEventListener('submit', (e) => {
    e.preventDefault();
    if (phase === 'pick' || phase === 'done') reset().then(startDraw);
    else if (phase === 'idle') startDraw();
  });
  $('greet').addEventListener('click', () => {
    character.raiseBrows(1);
    character.nod(0.7);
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

  // Cho bảng điều khiển trình duyệt và kiểm thử: chiemTinh.say('...'), chiemTinh.character.nod().
  globalThis.chiemTinh = {
    character, voice, deck, stage, say, startDraw, reset,
    pick: (i) => onPick(deck.order.filter((c) => !deck.picked.includes(c))[i ?? 0]),
    pause: (v = true) => (paused = v),
    get phase() { return phase; },
  };
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });
}

boot();
