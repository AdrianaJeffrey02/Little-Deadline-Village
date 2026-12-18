'use strict';
/* =====================================================================
   LITTLE DEADLINE VILLAGE: PIXEL EDITION
   Sections: 1 Data | 2 World | 3 Dates & stages | 4 Assignments
             5 UI | 6 Input | 7 Drawing | 8 Game loop
   ===================================================================== */

/* ---------- 1. DATA & SETTINGS ---------- */
const TILE = 16, VIEW_W = 320, VIEW_H = 180, WORLD_W = 640, WORLD_H = 432;
const SAVE_KEY = 'littleDeadlineVillage.save.v1';
const REWARD = { coins: 10, xp: 25 };
const INTERACT_DIST = 28;   // how close (px) the player must be to talk
const SPEED = 72;           // player speed in pixels per second
const STATUS_LABEL = { notstarted: 'Not started', inprogress: 'In progress', completed: 'Completed' };

// One house per subject. tx/ty = position in tiles (1 tile = 16px). Houses are 6x5 tiles.
const SUBJECTS = [
  { name: 'Computer Programming', sign: 'CODE',     roof: '#8c4a6b', tx: 5,  ty: 3 },
  { name: 'Discrete Mathematics', sign: 'MATHS',    roof: '#3f6f8f', tx: 29, ty: 3 },
  { name: 'Software Engineering', sign: 'SOFT-ENG', roof: '#5a7d4a', tx: 5,  ty: 15 },
  { name: 'Statistical Analysis', sign: 'STATS',    roof: '#a8643a', tx: 29, ty: 15 }
];

// Personality changes the idle animation (amp = bounce height, speed = bounce speed) and accessory.
const PERS = {
  Cheerful: { amp: 1.6, speed: 7,   acc: 'flower' },
  Shy:      { amp: 0.7, speed: 2.5, acc: 'shy' },
  Serious:  { amp: 0.3, speed: 1.2, acc: 'glasses' },
  Sleepy:   { amp: 0.6, speed: 1.5, acc: 'cap' }
};

// Deadline stages: label, bubble colour and bubble icon
const STAGES = {
  relaxed:   { label: 'Relaxed',     color: '#7fd6a0', icon: '\u266A' },
  thinking:  { label: 'Thinking',    color: '#8fb8ff', icon: '...' },
  concerned: { label: 'Concerned',   color: '#ffd36b', icon: '?' },
  urgent:    { label: 'Urgent',      color: '#ff8a5c', icon: '!' },
  overdue:   { label: 'Overdue',     color: '#b9a4d6', icon: '.!' },
  happy:     { label: 'Happy',       color: '#ff9ec7', icon: '\u2665' },
  unknown:   { label: 'No deadline', color: '#b0b0b0', icon: '-' }
};

// What each personality says in each stage. {t} becomes the assignment title.
const LINES = {
  Cheerful: {
    relaxed: `Hi hi! "{t}" is ages away, but let's make a tiny start today!`,
    thinking: `A week or less! I'm planning "{t}". Want to chip away at it?`,
    concerned: `Ooh, "{t}" is getting close! We can do this together!`,
    urgent: `"{t}" is almost due! Deep breath, you've got this!`,
    overdue: `"{t}" is a bit late, but no worries! Every step still counts!`,
    happy: `Yay!! "{t}" is done! I'm so full and happy! Thank you!`
  },
  Shy: {
    relaxed: `Um... hi. "{t}" isn't due for a while... thanks for visiting.`,
    thinking: `I've been thinking about "{t}"... maybe we could start soon?`,
    concerned: `Um... "{t}" is coming up soon. I'm a little nervous...`,
    urgent: `S-sorry to bother you... "{t}" is due very soon...`,
    overdue: `"{t}" is late... but it's okay. We can still finish it, quietly.`,
    happy: `You finished "{t}"... thank you. That made me really happy.`
  },
  Serious: {
    relaxed: `"{t}" has plenty of time. Schedule it now and stay ahead.`,
    thinking: `The deadline for "{t}" is within a week. Let's make a plan.`,
    concerned: `"{t}" is due in a few days. Focused time is needed.`,
    urgent: `"{t}" is due within a day. Prioritise it today.`,
    overdue: `"{t}" is overdue. No judgement. Let's finish it efficiently.`,
    happy: `"{t}" completed. Efficient work. Well done.`
  },
  Sleepy: {
    relaxed: `*yawn* "{t}" is far away... maybe a nap first?`,
    thinking: `Mmm... "{t}" is this week... I'll think about it... zzz...`,
    concerned: `Oh... "{t}" is soon? Maybe a short nap *after* we start.`,
    urgent: `Wha...?! "{t}" is due *now*? Okay, I'm awake. Let's go.`,
    overdue: `Oops... "{t}" slipped by while I napped. Let's catch up gently.`,
    happy: `All done with "{t}"... now I can finally nap. Thank you...`
  }
};

// Colour sets so each villager looks different (chosen by villager id)
const LOOKS = [
  { skin: '#f0c9a0', hair: '#8a4b2a', shirt: '#d9778f', pants: '#4a4a6a' },
  { skin: '#d8a47f', hair: '#2b2118', shirt: '#7aa6d9', pants: '#5a4a3a' },
  { skin: '#f3d3b5', hair: '#d9b45a', shirt: '#8fcf8f', pants: '#3f4a6a' },
  { skin: '#a8714f', hair: '#1c1420', shirt: '#e0a85a', pants: '#3a3a55' },
  { skin: '#e6b995', hair: '#a8483a', shirt: '#b89be0', pants: '#4a5a4a' },
  { skin: '#c68b66', hair: '#5a3a5a', shirt: '#e6dcc0', pants: '#6a4a4a' }
];

// The saved game: coins, xp, and the list of assignments (each one IS a villager).
let game = { coins: 0, xp: 0, nextId: 1, assignments: [] };
// Things that are NOT saved (animation timers, which window is open...)
const runtime = { time: 0, nearId: null, dialogueId: null, formOpen: false, editingId: null, celebrate: {} };
const player = { x: 315, y: 200, w: 10, h: 8, facing: 'down', moving: false, stepT: 0, step: 0 };
const cam = { x: 0, y: 0 };

/* ---------- 2. WORLD (layout, collisions, pre-drawn background) ---------- */
// Paths as [tileX, tileY, widthInTiles, heightInTiles]
const PATHS = [[19, 0, 2, 24], [4, 12, 32, 2], [4, 22, 32, 2]];
SUBJECTS.forEach(s => PATHS.push([s.tx + 2, s.ty + 5, 2, (s.ty < 12 ? 12 : 22) - (s.ty + 5)])); // door -> main path
const TREES = [[1,1],[2,9],[1,17],[2,24],[12,1],[14,9],[13,18],[16,5],[23,2],[24,9],[26,18],[24,5],[37,9],[38,2],[37,18],[38,24]];
const LAMPS = [[18,10],[21,10],[18,20],[21,20]];
const WELL = [15, 16];

// SOLIDS = every rectangle the player cannot walk through
const SOLIDS = [];
SUBJECTS.forEach(s => SOLIDS.push({ x: s.tx * TILE, y: s.ty * TILE, w: 6 * TILE, h: 5 * TILE }));
TREES.forEach(([c, r]) => SOLIDS.push({ x: c * TILE + 4, y: r * TILE + 10, w: 8, h: 6 }));
LAMPS.forEach(([c, r]) => SOLIDS.push({ x: c * TILE + 5, y: r * TILE + 8, w: 6, h: 6 }));
SOLIDS.push({ x: WELL[0] * TILE + 1, y: WELL[1] * TILE + 2, w: 14, h: 12 });

// Is the box (x,y,w,h) outside the world or touching a solid? (the collision test)
function blocked(x, y, w, h) {
  if (x < 0 || y < 0 || x + w > WORLD_W || y + h > WORLD_H) return true;
  return SOLIDS.some(r => x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + h > r.y);
}
function onPath(x, y) {
  return PATHS.some(([px, py, pw, ph]) => x >= px * TILE - 2 && x < (px + pw) * TILE + 2 && y >= py * TILE - 2 && y < (py + ph) * TILE + 2);
}

// The village never changes, so we draw it ONCE onto a hidden canvas (fast!) and just copy it each frame.
const worldCanvas = document.createElement('canvas');
worldCanvas.width = WORLD_W; worldCanvas.height = WORLD_H;

function buildWorld() {
  const c = worldCanvas.getContext('2d');
  const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  let seed = 7; // seeded random so the village looks the same every time
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  R(0, 0, WORLD_W, WORLD_H, '#1f3d3a');                                        // grass
  for (let i = 0; i < 260; i++) R(rand() * WORLD_W | 0, rand() * WORLD_H | 0, 1, 2, '#2b5650');
  PATHS.forEach(([x, y, w, h]) => {                                             // paths
    R(x * TILE, y * TILE, w * TILE, h * TILE, '#6b5a47');
    for (let i = 0; i < w * h * 6; i++) R(x * TILE + (rand() * w * TILE | 0), y * TILE + (rand() * h * TILE | 0), 1, 1, '#8a775e');
  });
  const petals = ['#f2a1c3', '#f7e08a', '#c7b3f5', '#ffffff'];                  // flowers
  for (let i = 0; i < 110; i++) {
    const x = rand() * WORLD_W | 0, y = rand() * WORLD_H | 0;
    if (onPath(x, y) || blocked(x - 2, y - 2, 6, 6)) continue;
    R(x, y + 1, 1, 2, '#3f8a5e'); R(x, y - 1, 2, 2, petals[i % 4]);
  }
  LAMPS.forEach(([col, row]) => {                                               // lamp posts + glow
    const x = col * TILE, y = row * TILE;
    [[30, .05], [21, .07], [12, .10]].forEach(([r, a]) => { c.fillStyle = `rgba(255,205,110,${a})`; c.beginPath(); c.arc(x + 8, y + 4, r, 0, 6.3); c.fill(); });
    R(x + 7, y + 4, 2, 12, '#2b2b3a'); R(x + 5, y + 1, 6, 4, '#ffd36b');
  });
  SUBJECTS.forEach(s => drawHouse(c, R, s));
  { const x = WELL[0] * TILE, y = WELL[1] * TILE;                               // well
    R(x + 1, y + 6, 14, 10, '#7a7a8a'); R(x + 3, y + 7, 10, 4, '#3f6fa0');
    R(x + 2, y, 2, 8, '#5a3b2a'); R(x + 12, y, 2, 8, '#5a3b2a'); R(x, y - 2, 16, 3, '#8c4a6b'); }
  TREES.forEach(([col, row]) => {                                               // trees
    const x = col * TILE, y = row * TILE;
    R(x + 6, y + 10, 4, 6, '#5a3b2a'); R(x + 3, y - 6, 10, 3, '#2f6b4a'); R(x + 1, y - 3, 14, 13, '#2f6b4a');
    R(x + 4, y - 5, 4, 2, '#3f8a5e'); R(x + 3, y - 2, 3, 2, '#3f8a5e');
  });
}

function drawHouse(c, R, s) {
  const x = s.tx * TILE, y = s.ty * TILE;
  R(x + 72, y - 6, 8, 12, '#6b4a3a');                                  // chimney
  R(x, y + 24, 96, 56, '#c9ae8a');                                     // wall
  R(x - 4, y, 104, 30, s.roof);                                        // roof
  for (let i = 0; i < 4; i++) R(x - 4, y + 6 + i * 7, 104, 2, 'rgba(0,0,0,.2)');
  [10, 70].forEach(wx => {                                             // glowing windows
    c.fillStyle = 'rgba(255,190,90,.07)'; c.fillRect(x + wx - 8, y + 30, 32, 30);
    c.fillStyle = 'rgba(255,190,90,.10)'; c.fillRect(x + wx - 4, y + 34, 24, 22);
    R(x + wx - 1, y + 37, 18, 16, '#4a3426'); R(x + wx, y + 38, 16, 14, '#ffd36b');
    R(x + wx + 7, y + 38, 2, 14, '#4a3426'); R(x + wx, y + 44, 16, 2, '#4a3426');
    R(x + wx - 1, y + 53, 18, 3, '#5a3a2a'); R(x + wx + 2, y + 52, 2, 2, '#f2a1c3'); R(x + wx + 8, y + 52, 2, 2, '#f7e08a');
  });
  R(x + 40, y + 54, 16, 26, '#5b3a29'); R(x + 52, y + 67, 2, 2, '#ffd36b'); // door
  R(x + 28, y + 31, 40, 10, '#4a2f22');                                // sign
  c.fillStyle = '#ffe9b0'; c.font = '6px monospace'; c.textAlign = 'center';
  c.fillText(s.sign, x + 48, y + 39);
}

/* ---------- 3. DATES & DEADLINE STAGES ---------- */
function todayStart() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
function isoDate(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

// Turns "2026-12-25" into a Date. Returns null if it is empty or invalid (so the game never crashes).
function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof s === 'string' ? s : '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.getMonth() === +m[2] - 1 ? d : null;
}
// Whole days from today until the deadline (negative = late, null = no valid deadline)
function daysLeft(a) { const d = parseDate(a.deadline); return d ? Math.round((d - todayStart()) / 864e5) : null; }

// Decides the villager's mood. "completed" always wins over the deadline.
function getStage(a) {
  if (a.status === 'completed') return 'happy';
  const n = daysLeft(a);
  if (n === null) return 'unknown';
  if (n < 0) return 'overdue';
  if (n <= 1) return 'urgent';
  if (n <= 3) return 'concerned';
  if (n <= 7) return 'thinking';
  return 'relaxed';
}
function daysText(a) {
  if (a.status === 'completed') return 'Done';
  const n = daysLeft(a);
  if (n === null) return 'No deadline';
  if (n < 0) return -n + 'd overdue';
  return n === 0 ? 'Due today' : n === 1 ? 'Tomorrow' : n + ' days left';
}
function deadlineText(a) {
  const d = parseDate(a.deadline);
  return d ? d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'No deadline set';
}

/* ---------- 4. ASSIGNMENTS / VILLAGERS ---------- */
const findA = id => game.assignments.find(a => a.id === id);

// Finds a free spot in front of a subject's house for a villager to stand.
function spotFor(subjectName, ignoreId) {
  const s = SUBJECTS.find(q => q.name === subjectName) || SUBJECTS[0];
  const cx = (s.tx + 3) * TILE, baseY = (s.ty + 5) * TILE;
  for (const dy of [14, 32, 50]) for (const dx of [0, -26, 26, -52, 52]) {
    const x = cx + dx - 5, y = baseY + dy;
    if (!blocked(x, y, 10, 8) && !game.assignments.some(v => v.id !== ignoreId && Math.hypot(v.x - x, v.y - y) < 24)) return { x, y };
  }
  return { x: cx - 5, y: baseY + 14 };
}

function createAssignment(d) {
  const pos = spotFor(d.subject);
  const a = { id: game.nextId++, name: d.name, personality: d.personality, subject: d.subject, title: d.title,
              deadline: d.deadline || '', notes: d.notes || '', status: 'notstarted', progress: 0, rewarded: false, x: pos.x, y: pos.y };
  game.assignments.push(a);
  return a;
}

// Marks an assignment complete. The "rewarded" flag guarantees coins/XP are given only ONCE.
function completeAssignment(a) {
  a.status = 'completed'; a.progress = 100;
  if (!a.rewarded) {
    a.rewarded = true;
    game.coins += REWARD.coins; game.xp += REWARD.xp;
    runtime.celebrate[a.id] = 2;
    toast(`${a.name} is happy! +${REWARD.coins} coins, +${REWARD.xp} XP`);
  }
  commit();
}
function setProgress(a, p) {
  p = Math.max(0, Math.min(100, Math.round(+p) || 0));
  if (p >= 100) return completeAssignment(a);
  a.progress = p; a.status = p > 0 ? 'inprogress' : 'notstarted';
  commit();
}
function reopenAssignment(a) { a.status = 'inprogress'; a.progress = Math.min(a.progress, 90); commit(); } // reward stays claimed
function deleteAssignment(a) { game.assignments = game.assignments.filter(v => v !== a); commit(); }

// Saving & loading with LocalStorage (wrapped in try/catch so a broken save can't crash the game)
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(game)); } catch (e) { console.warn('Could not save', e); } }
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (data && Array.isArray(data.assignments)) {
      game.coins = +data.coins || 0; game.xp = +data.xp || 0;
      game.assignments = data.assignments.map(cleanAssignment);
      game.nextId = Math.max(+data.nextId || 1, ...game.assignments.map(a => a.id + 1), 1);
      return;
    }
  } catch (e) { /* no save or corrupted: fall through to the starter village */ }
  seedVillage();
}
// Makes sure every field has a safe value
function cleanAssignment(a, i) {
  const subject = SUBJECTS.some(s => s.name === a.subject) ? a.subject : SUBJECTS[0].name;
  const status = STATUS_LABEL[a.status] ? a.status : 'notstarted';
  const out = { id: +a.id || i + 1, name: String(a.name || 'Villager').slice(0, 20), personality: PERS[a.personality] ? a.personality : 'Cheerful',
    subject, title: String(a.title || 'Untitled').slice(0, 60), deadline: typeof a.deadline === 'string' ? a.deadline : '',
    notes: String(a.notes || '').slice(0, 300), status, progress: Math.max(0, Math.min(100, +a.progress || 0)),
    rewarded: !!a.rewarded, x: +a.x, y: +a.y };
  if (!isFinite(out.x) || !isFinite(out.y)) Object.assign(out, spotFor(subject, out.id));
  return out;
}
function seedVillage() {
  const inDays = n => { const d = todayStart(); d.setDate(d.getDate() + n); return isoDate(d); };
  game = { coins: 0, xp: 0, nextId: 1, assignments: [] };
  createAssignment({ name: 'Poppy',  personality: 'Cheerful', subject: SUBJECTS[0].name, title: 'Build a To-Do App',         deadline: inDays(9),  notes: 'HTML, CSS and JavaScript project.' });
  createAssignment({ name: 'Willow', personality: 'Shy',      subject: SUBJECTS[1].name, title: 'Graph Theory Problem Set',  deadline: inDays(5),  notes: 'Questions 1 to 8.' });
  createAssignment({ name: 'Ada',    personality: 'Serious',  subject: SUBJECTS[2].name, title: 'UML Design Document',       deadline: inDays(2),  notes: 'Class and sequence diagrams.' });
  createAssignment({ name: 'Bram',   personality: 'Sleepy',   subject: SUBJECTS[3].name, title: 'Regression Report',         deadline: inDays(-2), notes: 'Include residual plots.' });
  save();
}

/* ---------- 5. USER INTERFACE (DOM) ---------- */
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const isModalOpen = () => runtime.formOpen || runtime.dialogueId !== null;

// Called after any change: save, then refresh only the parts of the screen that need it.
function commit() { save(); updateHud(); renderOverview(); if (runtime.dialogueId !== null) renderDialogue(); }

function updateHud() {
  $('coins').textContent = game.coins; $('xp').textContent = game.xp;
  $('date').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function toast(msg) { const t = el('div', 'toast', msg); $('toasts').appendChild(t); setTimeout(() => t.remove(), 3200); }

function renderOverview() {
  const list = $('ov-list'); list.textContent = '';
  const done = game.assignments.filter(a => a.status === 'completed').length;
  $('ov-count').textContent = `${done}/${game.assignments.length}`;
  const order = a => (a.status === 'completed' ? 1e9 : 0) + (daysLeft(a) === null ? 1e8 : daysLeft(a));
  [...game.assignments].sort((a, b) => order(a) - order(b)).forEach(a => {
    const li = el('li', a.status === 'completed' ? 'done' : '');
    li.append(el('div', 't', a.title), el('div', 'm', `${a.name}: ${daysText(a)}`));
    list.appendChild(li);
  });
  if (!game.assignments.length) list.appendChild(el('li', 'm', 'No assignments yet. Press + Add.'));
}

function openDialogue(id) {
  runtime.dialogueId = id; clearKeys();
  $('d-details').classList.add('hidden'); $('d-progress-row').classList.add('hidden');
  $('dialogue').classList.remove('hidden'); $('prompt').classList.add('hidden');
  renderDialogue();
}
function closeDialogue() { runtime.dialogueId = null; $('dialogue').classList.add('hidden'); }

// Fills the dialogue window with the villager's current data
function renderDialogue() {
  const a = findA(runtime.dialogueId);
  if (!a) return closeDialogue();
  const st = getStage(a), S = STAGES[st];
  $('d-name').textContent = a.name; $('d-pers').textContent = a.personality;
  $('d-stage').textContent = S.label; $('d-stage').style.borderColor = S.color;
  const lines = LINES[a.personality] || LINES.Cheerful;
  $('d-line').textContent = (lines[st] || lines.relaxed).replace('{t}', a.title);
  $('d-title').textContent = a.title; $('d-subject').textContent = a.subject;
  $('d-deadline').textContent = `${deadlineText(a)} (${daysText(a)})`;
  $('d-status').textContent = STATUS_LABEL[a.status];
  $('d-bar').style.width = a.progress + '%'; $('d-pct').textContent = a.progress + '%';
  $('d-notes').textContent = 'Notes: ' + (a.notes || 'none');
  $('d-extra').textContent = `Reward: ${a.rewarded ? 'already claimed' : REWARD.coins + ' coins + ' + REWARD.xp + ' XP when completed'}`;
  const done = a.status === 'completed';
  $('b-progress').disabled = done;
  $('b-complete').textContent = done ? 'Reopen' : 'Mark completed';
  $('d-slider').value = a.progress; $('d-slider-val').textContent = a.progress + '%';
}

function openForm(id) {
  closeDialogue(); clearKeys();
  runtime.formOpen = true; runtime.editingId = id;
  const a = id ? findA(id) : null;
  $('f-heading').textContent = a ? 'Edit assignment' : 'Add assignment';
  $('f-name').value = a ? a.name : ''; $('f-pers').value = a ? a.personality : 'Cheerful';
  $('f-subject').value = a ? a.subject : SUBJECTS[0].name; $('f-title').value = a ? a.title : '';
  $('f-deadline').value = a ? a.deadline : ''; $('f-notes').value = a ? a.notes : '';
  $('f-error').textContent = ''; $('prompt').classList.add('hidden');
  $('formModal').classList.remove('hidden'); $('f-name').focus();
}
function closeForm() { runtime.formOpen = false; $('formModal').classList.add('hidden'); }

function saveForm() {
  const name = $('f-name').value.trim(), title = $('f-title').value.trim(), deadline = $('f-deadline').value;
  if (!name || !title) { $('f-error').textContent = 'Please enter a villager name and an assignment title.'; return; }
  const data = { name, title, deadline, personality: $('f-pers').value, subject: $('f-subject').value, notes: $('f-notes').value.trim() };
  const a = runtime.editingId ? findA(runtime.editingId) : null;
  if (a) {
    if (a.subject !== data.subject) Object.assign(a, spotFor(data.subject, a.id)); // move villager to the new house
    Object.assign(a, data);
  } else { createAssignment(data); toast(`${name} moved into the village!`); }
  closeForm(); commit();
}

function setupUI() {
  Object.keys(PERS).forEach(p => $('f-pers').add(new Option(p, p)));
  SUBJECTS.forEach(s => $('f-subject').add(new Option(s.name, s.name)));
  const cur = () => findA(runtime.dialogueId);
  $('b-close').onclick = closeDialogue;
  $('b-view').onclick = () => $('d-details').classList.toggle('hidden');
  $('b-progress').onclick = () => $('d-progress-row').classList.toggle('hidden');
  $('d-slider').oninput = e => { $('d-slider-val').textContent = e.target.value + '%'; };
  $('d-save-progress').onclick = () => { const a = cur(); if (a) { setProgress(a, $('d-slider').value); if (a.status === 'completed') closeDialogue(); } };
  $('b-complete').onclick = () => { const a = cur(); if (!a) return; if (a.status === 'completed') reopenAssignment(a); else { completeAssignment(a); closeDialogue(); } };
  $('b-edit').onclick = () => openForm(runtime.dialogueId);
  $('b-delete').onclick = () => { const a = cur(); if (a && confirm(`Delete "${a.title}" and its villager?`)) { deleteAssignment(a); closeDialogue(); } };
  $('ov-add').onclick = () => openForm(null);
  $('ov-toggle').onclick = () => { const o = $('overview'); o.classList.toggle('collapsed'); $('ov-toggle').textContent = o.classList.contains('collapsed') ? '+' : '-'; };
  $('f-save').onclick = saveForm; $('f-cancel').onclick = closeForm;
  if (innerWidth < 700) $('ov-toggle').click(); // start collapsed on small screens
}

/* ---------- 6. INPUT ---------- */
const keys = {};
const MOVE = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' };
function clearKeys() { for (const k in keys) keys[k] = false; }

addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (runtime.formOpen) { if (k === 'escape') closeForm(); return; }          // typing in the form: ignore game keys
  if (runtime.dialogueId !== null) { if (k === 'escape') closeDialogue(); return; }
  if (MOVE[k]) { keys[MOVE[k]] = true; e.preventDefault(); }
  else if (k === 'e' && !e.repeat) tryInteract();
});
addEventListener('keyup', e => { const d = MOVE[e.key.toLowerCase()]; if (d) keys[d] = false; });
addEventListener('blur', clearKeys);

function tryInteract() { if (runtime.nearId !== null && !isModalOpen()) openDialogue(runtime.nearId); }

/* ---------- 7. DRAWING ---------- */
const canvas = $('game'), ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

// Draws one 12x16 pixel person. "o" holds colours, facing direction, mood and accessory.
function drawPerson(x, y, o) {
  const f = o.facing, s = o.step ? 1 : 0;
  rect(x + 1, y + 14, 10, 2, 'rgba(0,0,0,.3)');                      // shadow
  rect(x + 3, y + 11, 3, 4 - s, o.pants); rect(x + 6, y + 11, 3, 3 + s, o.pants); // legs
  rect(x + 2, y + 6, 8, 6, o.shirt); rect(x + 1, y + 7, 1, 4, o.shirt); rect(x + 10, y + 7, 1, 4, o.shirt); // body+arms
  rect(x + 2, y, 8, 7, o.skin);                                      // head
  if (f === 'up') rect(x + 2, y, 8, 7, o.hair);
  else {
    rect(x + 2, y, 8, 3, o.hair); rect(x + 2, y + 3, 1, 2, o.hair); rect(x + 9, y + 3, 1, 2, o.hair);
    if (o.acc === 'shy') rect(x + 2, y + 3, 8, 1, o.hair);           // long fringe
    (f === 'left' ? [3, 5] : f === 'right' ? [6, 8] : [4, 7]).forEach(e => o.eyesClosed ? rect(x + e, y + 5, 1, 1, '#a3735a') : rect(x + e, y + 4, 1, 2, '#1b1b2b'));
    if (o.acc === 'glasses' && f === 'down') rect(x + 3, y + 3, 6, 1, '#2b2b3a');
    if (f === 'down') {                                              // mouth shows the mood
      if (o.mood === 'happy') { rect(x + 4, y + 6, 4, 1, '#c0506a'); rect(x + 3, y + 5, 1, 1, '#f2a1a1'); rect(x + 8, y + 5, 1, 1, '#f2a1a1'); }
      else if (o.mood === 'urgent' || o.mood === 'overdue') rect(x + 5, y + 6, 2, 2, '#7a2f3b');
      else if (o.mood === 'concerned') rect(x + 5, y + 6, 2, 1, '#8a3b3b');
      else rect(x + 4, y + 6, 3, 1, '#b05a5a');
    }
  }
  if (o.acc === 'flower') { rect(x + 8, y - 1, 3, 3, '#f2a1c3'); rect(x + 9, y, 1, 1, '#f7e08a'); }
  if (o.acc === 'cap') { rect(x + 2, y - 2, 8, 3, '#6b6bc7'); rect(x + 7, y - 4, 3, 2, '#6b6bc7'); rect(x + 9, y - 6, 2, 2, '#fff'); }
}

function drawBubble(v, st, nap) {                                    // mood bubble above the head
  const S = STAGES[st], x = v.x - 1, y = v.y - 22;
  rect(x - 1, y - 1, 14, 12, S.color); rect(x, y, 12, 10, '#10183a');
  ctx.fillStyle = S.color; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center';
  ctx.fillText(nap ? 'z' : S.icon, x + 6, y + 8);
}

function drawVillager(v) {
  const st = getStage(v), p = PERS[v.personality] || PERS.Cheerful, t = runtime.time;
  const cx = v.x + 5, cy = v.y + 4, px = player.x + 5, py = player.y + 4, dist = Math.hypot(px - cx, py - cy);
  let bob = Math.round(Math.sin(t * p.speed + v.id) * p.amp), shake = 0;
  const nap = v.personality === 'Sleepy' && st !== 'happy' && Math.sin(t * 0.6 + v.id * 2) > 0.3; // sleepy villagers nap
  if (st === 'urgent') shake = Math.sin(t * 25) > 0 ? 1 : 0;       // urgent villagers fidget
  const cel = runtime.celebrate[v.id] || 0;
  if (cel > 0) bob = -Math.round(Math.abs(Math.sin(t * 12)) * 5);   // celebration jump
  let facing = 'down';
  if (dist < 48) facing = Math.abs(px - cx) > Math.abs(py - cy) ? (px < cx ? 'left' : 'right') : (py < cy ? 'up' : 'down');
  const look = LOOKS[v.id % LOOKS.length];
  drawPerson(v.x - 1 + shake, v.y - 8 + (nap ? 1 : bob), { ...look, facing, mood: st, acc: p.acc, eyesClosed: nap, step: 0 });
  drawBubble(v, cel > 0 ? 'happy' : st, nap);
  if (cel > 0) {                                                    // little confetti burst
    const k = 2 - cel, cols = ['#ff9ec7', '#ffd36b', '#8fb8ff', '#7fd6a0'];
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + k; rect(cx + Math.cos(a) * (8 + k * 8), cy - 6 + Math.sin(a) * (6 + k * 6) - k * 6, 2, 2, cols[i % 4]); }
  }
  if (v.id === runtime.nearId && !isModalOpen()) {                  // bouncing arrow = "press E"
    const ay = v.y - 30 + Math.round(Math.sin(t * 8) * 1.5);
    rect(v.x + 2, ay, 6, 1, '#fff'); rect(v.x + 3, ay + 1, 4, 1, '#fff'); rect(v.x + 4, ay + 2, 2, 1, '#fff');
  }
}

function render() {
  rect(0, 0, VIEW_W, VIEW_H, '#0b1230');
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.drawImage(worldCanvas, 0, 0);
  const things = [{ y: player.y, draw: () => drawPerson(player.x - 1, player.y - 8, { skin: '#f0c9a0', hair: '#3b2a20', shirt: '#4aa3a0', pants: '#35405f', facing: player.facing, step: player.moving && player.step, mood: 'relaxed' }) }];
  game.assignments.forEach(v => things.push({ y: v.y, draw: () => drawVillager(v) }));
  things.sort((a, b) => a.y - b.y).forEach(t => t.draw());          // draw things lower on screen last
  ctx.restore();
}

/* ---------- 8. GAME LOOP ---------- */
// Moves the player, one axis at a time so you can slide along walls.
function movePlayer(dt) {
  const dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  player.moving = dx !== 0 || dy !== 0;
  if (!player.moving) return;
  const n = dx && dy ? 0.7071 : 1, mx = dx * SPEED * n * dt, my = dy * SPEED * n * dt;
  if (!blocked(player.x + mx, player.y, player.w, player.h)) player.x += mx;
  if (!blocked(player.x, player.y + my, player.w, player.h)) player.y += my;
  player.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  player.stepT += dt; if (player.stepT > 0.16) { player.stepT = 0; player.step = !player.step; }
}

function update(dt) {
  runtime.time += dt;
  if (!isModalOpen()) movePlayer(dt);
  // camera follows the player but stays inside the world
  cam.x = Math.round(Math.max(0, Math.min(WORLD_W - VIEW_W, player.x + 5 - VIEW_W / 2)));
  cam.y = Math.round(Math.max(0, Math.min(WORLD_H - VIEW_H, player.y + 4 - VIEW_H / 2)));
  // find the closest villager inside the interaction radius
  let near = null, best = INTERACT_DIST;
  game.assignments.forEach(v => { const d = Math.hypot(v.x - player.x, v.y - player.y); if (d < best) { best = d; near = v.id; } });
  if (near !== runtime.nearId) runtime.nearId = near;
  const showPrompt = near !== null && !isModalOpen();
  if ($('prompt').classList.contains('hidden') === showPrompt) $('prompt').classList.toggle('hidden', !showPrompt); // only touch the DOM on change
  for (const id in runtime.celebrate) { runtime.celebrate[id] -= dt; if (runtime.celebrate[id] <= 0) delete runtime.celebrate[id]; }
}

let lastTime = performance.now(), lastDay = isoDate(new Date());
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000); lastTime = now;
  update(dt); render();
  requestAnimationFrame(frame);
}

/* ---------- START ---------- */
load();
buildWorld();
setupUI();
updateHud();
renderOverview();
// If the page stays open past midnight, refresh dates and stages
setInterval(() => { const d = isoDate(new Date()); if (d !== lastDay) { lastDay = d; updateHud(); renderOverview(); if (runtime.dialogueId !== null) renderDialogue(); } }, 60000);
requestAnimationFrame(frame);