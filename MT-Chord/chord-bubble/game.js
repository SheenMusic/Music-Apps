/* 和弦泡泡 · 游戏主体。题库与判定规则在 chords.js。 */
const $ = id => document.getElementById(id);
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONT = "Edwin, 'Century Schoolbook', Georgia, 'Times New Roman', serif";
const SPEEDS = [['慢', 3.75], ['中', 2.7], ['快', 1.8]];   // 一个泡泡给的秒数 =（难度 + 2）× 这个数，每关再缩短 5%
// 闯关：第几关开始出现哪一类。按难度排，不按课次：add / sus 比延伸音容易，又最容易凑出同音和弦
const UNLOCK = {triad: 1, seventh: 3, nontertian: 5, extension: 7, altered: 9};
const CHECKPOINT = 3;               // 每 3 关一个存档点
const FEVER_HITS = 5, FEVER_TIME = 8;   // 连中 5 炮进入狂热 8 秒：天花板停住，得分翻倍
const STORE = 'sheen-chord-bubble';
const TIMED = 60;                   // 限时挑战：60 秒内打对多少个

/* ---------- 设置（只存在这台设备上） ---------- */
const save = {types: ['triad', 'seventh'], speed: 0, best: 0, mode: 'quest', questBest: 0, reach: 1, timedTop: []};
try { Object.assign(save, JSON.parse(localStorage.getItem(STORE)) || {}); } catch (e) {}
if (!Array.isArray(save.timedTop)) save.timedTop = [];
save.types = save.types.filter(id => CHORD_TYPES.some(t => t.id === id));
const store = () => { try { localStorage.setItem(STORE, JSON.stringify(save)); } catch (e) {} };

/* ---------- 声音：网站的钢琴采样；没载入时用合成音代替 ---------- */
const SAMPLES = {60: 'C4', 63: 'Ds4', 66: 'Fs4', 69: 'A4', 72: 'C5', 75: 'Ds5', 78: 'Fs5', 81: 'A5', 84: 'C6'};
const buffers = {};
let audio = null, master = null;
function startAudio() {
  if (audio) { audio.resume(); return; }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio = new Ctx();
  master = audio.createDynamicsCompressor();
  master.connect(audio.destination);
  audio.resume();
  for (const [midi, name] of Object.entries(SAMPLES)) {
    fetch(document.body.dataset.audio + name + '.mp3')
      .then(r => r.ok ? r.arrayBuffer() : Promise.reject())
      .then(data => new Promise((ok, no) => audio.decodeAudioData(data, ok, no)))
      .then(buffer => { buffers[midi] = buffer; }).catch(() => {});
  }
}
function tone(midi, delay = 0, volume = .5, length = 1.4) {
  if (!audio) return;
  const t = audio.currentTime + delay, gain = audio.createGain();
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(.001, t + length);
  gain.connect(master);
  const near = Object.keys(buffers).map(Number).sort((a, b) => Math.abs(a - midi) - Math.abs(b - midi))[0];
  let source;
  if (near && Math.abs(near - midi) < 4) {
    source = audio.createBufferSource();
    source.buffer = buffers[near];
    source.playbackRate.value = 2 ** ((midi - near) / 12);
  } else {
    source = audio.createOscillator();
    source.type = 'triangle';
    source.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    gain.gain.setValueAtTime(volume * .4, t);
  }
  source.connect(gain);
  source.start(t);
  source.stop(t + length);
}
// 打中时：以根音为最低音，弹出选的那组音
function playChord(chord, sel) {
  const root = chord.tones[0].pc;
  for (let i = 0, n = 0; i < 12; i++) if (sel >> (root + i) % 12 & 1) tone(60 + root + i, .02 * n++, .45, 2.4);
}
function playMiss() { tone(60, 0, .3, .25); tone(61, 0, .3, .25); }

/* ---------- 键盘：手机竖屏一个八度，横屏或电脑两个八度 ---------- */
const picked = new Set();          // 选中的键（MIDI）
let octaves = 0;
function buildKeys() {
  const n = innerWidth >= 640 ? 2 : 1;
  if (n === octaves) return;
  octaves = n;
  picked.clear();
  const whites = n * 7, box = $('keys');
  box.replaceChildren();
  const names = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  let white = 0;
  for (let i = 0; i < n * 12; i++) {
    const black = [1, 3, 6, 8, 10].includes(i % 12), key = document.createElement('button');
    key.type = 'button';
    key.className = 'key ' + (black ? 'black' : 'white');
    key.dataset.midi = 60 + i;
    key.setAttribute('aria-label', names[i % 12]);
    key.setAttribute('aria-pressed', 'false');
    if (black) { key.style.width = 62 / whites + '%'; key.style.left = (white - .31) * 100 / whites + '%'; }
    else { white++; key.textContent = names[i % 12]; }
    box.append(key);
  }
  showPicked();
}
const selection = () => [...picked].reduce((m, midi) => m | 1 << midi % 12, 0);
function showPicked() {
  for (const key of $('keys').children) {
    const on = picked.has(Number(key.dataset.midi));
    key.classList.toggle('on', on);
    key.setAttribute('aria-pressed', on);
  }
  $('picked').textContent = `已选 ${bits(selection())} 音`;
}
function toggleKey(key) {
  if (!key || state !== 'play' || shots.length) return;
  const midi = Number(key.dataset.midi);
  if (picked.has(midi)) picked.delete(midi);
  else { picked.add(midi); tone(midi); }
  showPicked();
}
$('keys').addEventListener('pointerdown', e => { e.preventDefault(); toggleKey(e.target.closest('.key')); });
$('keys').addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); toggleKey(e.target.closest('.key')); } });
function clearKeys() { picked.clear(); showPicked(); }

/* ---------- 画布尺寸 ---------- */
// 圆角矩形：较旧的手机浏览器没有 roundRect，用普通矩形代替
const box = (x, y, w, h, r) => g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
const canvas = $('sky'), g = canvas.getContext('2d');
let W = 0, H = 0, R = 30, cols = 5, stepY = 52, left = 0, danger = 0, muzzle = {}, backdrop = null, sprites = {};
function layout() {
  const box = $('field').getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  if (!box.width || !box.height) return;
  const oldLine = danger;
  W = box.width; H = box.height;
  const low = H < 320;
  cols = Math.max(5, Math.min(H < 320 ? 7 : 6, Math.floor(W / 84)));
  R = Math.min(W / (2 * cols + 1.4), low ? 25 : 50, H * .11);
  stepY = R * 1.78;
  left = (W - (2 * cols + 1) * R) / 2;
  muzzle = {x: W / 2, y: H - (low ? 36 : 44), size: low ? 40 : 60};
  danger = H - (low ? 88 : 142);
  canvas.width = W * dpr; canvas.height = H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (oldLine && state !== 'menu') { drop *= danger / oldLine; target *= danger / oldLine; }
  paintBackdrop(dpr);
  paintSprites(dpr);
}
function layer(w, h, dpr, draw) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  draw(ctx);
  return c;
}
function paintBackdrop(dpr) {
  backdrop = layer(W, H, dpr, c => {
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0a1030'); sky.addColorStop(.65, '#16225c'); sky.addColorStop(1, '#2b3a86');
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    let seed = 7;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < W * H / 3200; i++) {
      c.globalAlpha = .2 + rnd() * .7;
      c.fillStyle = '#fff';
      c.beginPath(); c.arc(rnd() * W, rnd() * H * .85, .5 + rnd() * 1.1, 0, 7); c.fill();
    }
    // 远处的山
    for (const [base, height, color] of [[.8, .1, '#1a2766'], [.9, .08, '#111a49']]) {
      c.globalAlpha = 1; c.fillStyle = color;
      c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, H * base - H * height * (.5 + .5 * Math.sin(x / W * 7 + base * 40) * Math.cos(x / W * 3 + base)));
      c.lineTo(W, H); c.fill();
    }
  });
}
function paintSprites(dpr) {
  sprites = {};
  const size = R * 3;
  for (const type of CHORD_TYPES) sprites[type.id] = layer(size, size, dpr, c => {
    const m = size / 2, glow = c.createRadialGradient(m, m, R * .8, m, m, m);
    glow.addColorStop(0, type.color + '88'); glow.addColorStop(1, type.color + '00');
    c.fillStyle = glow; c.fillRect(0, 0, size, size);
    const body = c.createRadialGradient(m - R * .3, m - R * .4, R * .1, m, m, R);
    body.addColorStop(0, '#ffffff'); body.addColorStop(.45, type.color); body.addColorStop(1, type.color);
    c.fillStyle = body; c.beginPath(); c.arc(m, m, R * .95, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.5; c.beginPath(); c.arc(m, m, R * .88, 0, 7); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(m - R * .42, m - R * .6, R * .2, R * .1, -.6, 0, 7); c.fill();
  });
}

/* ---------- 和弦记号：根音大、后缀小，括号另起一行 ---------- */
function symbolLines(chord) {
  const i = chord.suffix.indexOf('(');
  const head = i < 0 ? chord.suffix : chord.suffix.slice(0, i), tail = i < 0 ? '' : chord.suffix.slice(i);
  return [head, tail];
}
function drawSymbol(chord, x, y) {
  const [head, tail] = symbolLines(chord), root = chord.root[0], acc = chord.root[1] || '';
  const big = R * .86, small = R * .56;
  const parts = [[root, big, 0], [acc, small * 1.05, -big * .3], [head, small, 0]].filter(p => p[0]);
  const font = size => `600 ${size}px ${FONT}`;
  const width = parts.reduce((w, [text, size]) => { g.font = font(size); return w + g.measureText(text).width; }, 0);
  g.save();
  g.translate(x, y + (tail ? -R * .02 : R * .3));
  const fit = Math.min(1, R * 1.66 / width);
  g.scale(fit, fit);
  g.fillStyle = '#0b1233'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  let at = -width / 2;
  for (const [text, size, lift] of parts) { g.font = font(size); g.fillText(text, at, lift); at += g.measureText(text).width; }
  g.restore();
  if (!tail) return;
  g.save();
  g.translate(x, y + R * .48);
  g.font = font(R * .48);
  const k = Math.min(1, R * 1.55 / g.measureText(tail).width);
  g.scale(k, k);
  g.fillStyle = '#0b1233'; g.textAlign = 'center'; g.fillText(tail, 0, 0);
  g.restore();
}

/* ---------- 出题 ---------- */
let pool = [], startAt = 1, playId = 0;
const any = list => list[Math.floor(Math.random() * list.length)];
// 每一关的要求：平均难度逐关上升，升到顶之后只加快速度
function wavePlan(w) {
  const quest = save.mode === 'quest';
  pool = ALL_CHORDS.filter(c => quest ? w >= UNLOCK[c.type.id] : save.types.includes(c.type.id));
  const levels = pool.map(c => c.level).sort((a, b) => a - b), low = levels[0] + .3, high = levels[Math.floor(levels.length * .9)];
  const mean = quest ? Math.min(5.3, 1.25 + .4 * (w - 1)) : low + (high - low) * Math.min(1, (w - 1) / 11);
  return {mean, count: Math.min(11, 6 + Math.floor((w - 1) * .5)), fresh: quest ? CHORD_TYPES.find(t => UNLOCK[t.id] === w && w > 1) : null};
}
// 场上的同音组：能用同一组音打掉的泡泡连成一组
function pairGroups(chords) {
  const left = new Set(chords);
  let groups = 0;
  for (const c of chords) {
    if (!left.delete(c)) continue;
    let size = 1;
    for (const queue = [c]; queue.length;) {
      const a = queue.pop();
      for (const b of [...left]) if (sharable(a, b)) { left.delete(b); queue.push(b); size++; }
    }
    if (size > 1) groups++;
  }
  return groups;
}
// 出多套题，挑平均难度最接近要求的一套；每关至少藏一组同音和弦
function makeChords(n, {mean, fresh}) {
  const near = pool.filter(c => Math.abs(c.level - mean) <= 1.4), wide = pool.filter(c => c.level <= mean + 2);
  const base = near.length > 8 ? near : pool, types = [...new Set(base.map(c => c.type))];
  let best = null, bestOff = Infinity;
  for (let round = 0; round < 40; round++) {
    const out = [], used = new Set();
    const add = c => { if (c && !used.has(c.label)) { used.add(c.label); out.push(c); } };
    const twin = c => out.some(o => o.root === c.root && o.quality === c.quality);   // 只是写法不同，如 E 和 E△
    let twins = 0;
    for (let guard = 0; out.length < n && guard < 200; guard++) {
      const type = fresh && types.includes(fresh) && Math.random() < .4 ? fresh : any(types);
      const chord = any(base.filter(c => c.type === type));
      if (twin(chord)) continue;
      add(chord);
      if (out.length < n && Math.random() < (out.length < 3 ? .6 : .25)) {
        const mates = wide.filter(c => !used.has(c.label) && sharable(c, chord)), other = mates.filter(c => c.root !== chord.root);
        if (other.length) add(any(other));
        else if (!twins && mates.length) { twins++; add(any(mates)); }   // 一关最多一对
      }
    }
    const off = Math.abs(out.reduce((s, c) => s + c.level, 0) / out.length - mean) + (pairGroups(out) ? 0 : 10);
    if (off < bestOff) { best = out; bestOff = off; }
    if (off < .04) break;
  }
  return best.sort((a, b) => b.level - a.level + (Math.random() - .5) * 1.5);   // 难的放上层
}

/* ---------- 一局 ---------- */
let state = 'menu';                 // menu / play / pause / clear / over
let bubbles = [], shots = [], sparks = [], labels = [];
let beams = [], banner = null, freeze = 0, fever = 0, flash = 0, slow = 0, lift = 0, missed = 0, doubles = 0, found = [];
let drop = 0, target = 0, speed = 0, wave = 1, score = 0, combo = 0, shake = 0, recoil = 0, aim = 0, msgTimer = 0, sweep = 0;
const px = b => b.x ?? left + R + b.col * 2 * R + (b.row % 2 ? R : 0);
const py = b => b.y ?? R * 1.15 + b.row * stepY + drop;
const lowest = () => Math.max(...bubbles.map(b => R * 1.15 + b.row * stepY)) + R;

function say(text) {
  $('msg').textContent = text;
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => { $('msg').textContent = ''; }, 3200);
}
function showHud() {
  $('score').textContent = score;
  $('scoreUnit').textContent = timed() ? '个' : '分';
  $('pairText').hidden = timed();
  $('waveText').textContent = timed() ? '限时挑战' : `第 ${wave} 关`;
  if (timed()) {
    const left = Math.ceil(timeLeft);
    $('timeText').textContent = `${left} 秒`;
    $('timeText').classList.toggle('low', left <= 10);
    return;
  }
  if (!bubbles.length || !speed) return;
  $('pairText').textContent = `同音 ${pairGroups(bubbles.map(b => b.chord))} 组`;
  const left = Math.max(0, Math.ceil((danger - lowest() - drop) / speed + Math.max(freeze, fever)));
  $('timeText').textContent = `${left} 秒`;
  $('timeText').classList.toggle('low', left <= 10);
}
/* ---------- 限时挑战：一次一个泡泡，60 秒内打对几个算几个 ----------
   难度分 5 档（按 chords.js 的难度取整），每 5 个和弦里各档各出一个，顺序打乱：难易比例始终一样。
   打错没有惩罚，改对再发射就行，耽误的时间就是代价。没有同音齐爆、连击和天花板。 */
let timeLeft = 0, countdown = 0, tierBag = [], lastLabel = '';
const timed = () => save.mode === 'timed';
function nextTimedChord() {
  const tierOf = c => Math.max(1, Math.min(5, Math.floor(c.level)));
  if (!tierBag.length) tierBag = [1, 2, 3, 4, 5].sort(() => Math.random() - .5);
  const tier = tierBag.pop(), list = ALL_CHORDS.filter(c => tierOf(c) === tier && c.label !== lastLabel), main = Math.random() < .65;
  const chord = any(list.filter(c => c.main === main)) || any(list);
  lastLabel = chord.label;
  bubbles = [{chord, x: W / 2, y: Math.min(danger * .42, H * .36), size: Math.min(1.8, W / (R * 5)), born: performance.now()}];
}
function startTimed() {
  timeLeft = TIMED; countdown = 3; tierBag = []; lastLabel = ''; bubbles = []; drop = target = 0;
  state = 'count';
  showHud();
}
function landTimed(sel, hits) {
  if (!hits.length) {
    if (!CALM) shake = 1;
    playMiss();
    say(diagnose(sel));
    return;                          // 选的音保留，改一个音再打
  }
  const b = hits[0];
  score++;
  burst(px(b), py(b), b.chord.type.color);
  labels.push({x: px(b), y: py(b) - R, text: '+1', t: 0});
  playChord(b.chord, sel);
  const skipped = b.chord.tones.filter(t => !(sel >> t.pc & 1)).map(t => DEGREE_NAME[t.degree]).join('、');
  say(b.chord.label + (skipped ? `（省${skipped}）` : ''));
  clearKeys();
  nextTimedChord();
  showHud();
}
function timedOver() {
  state = 'over';
  clearKeys(); bubbles = []; $('msg').textContent = '';
  const top = save.timedTop, record = score > 0 && score > (top[0]?.score || 0), d = new Date();
  const entry = {score, date: `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`, id: Date.now()};
  if (score > 0) { top.push(entry); top.sort((a, b) => b.score - a.score || a.id - b.id); top.length = Math.min(top.length, 3); store(); }
  const place = top.indexOf(entry);
  banner = record ? {big: '新纪录！', small: `${score} 个和弦`, t: 0, color: '#ffe08a', long: true} : {big: '时间到', small: '', t: 0, color: '#ffffff'};
  if (record) for (let i = 0; i < (CALM ? 0 : 7); i++) setTimeout(() => burst(W * (.15 + Math.random() * .7), H * (.15 + Math.random() * .5), any(CHORD_TYPES).color), i * 160);
  tone(72, 0, .3, 1); tone(record ? 79 : 67, .15, .3, 1.4); if (record) tone(84, .3, .3, 1.8);
  $('recordBadge').hidden = !record;
  $('timedScore').textContent = score;
  $('timedInfo').textContent = record ? '刷新了自己的最高纪录' : place >= 0 ? `进入前三，第 ${place + 1} 名` : top.length ? `最高纪录 ${top[0].score} 个，再来一次？` : '一个也没打中，再来一次？';
  $('podium').replaceChildren(...top.map((e, i) => {
    const li = document.createElement('li');
    li.className = e === entry ? 'new' : '';
    const n = document.createElement('span'), s = document.createElement('b'), t = document.createElement('small');
    n.textContent = `第 ${i + 1} 名`; s.textContent = `${e.score} 个`; t.textContent = e.date;
    li.append(n, s, t);
    return li;
  }));
  const game = playId;
  setTimeout(() => { if (state === 'over' && game === playId) show('timedOver'); }, record ? 2200 : 900);
}
function startWave() {
  const maxRows = Math.max(2, Math.min(5, Math.floor((danger * .62 - 2 * R) / stepY) + 1));
  const plan = wavePlan(wave), chords = makeChords(Math.min(plan.count, maxRows * cols), plan);
  // 最后一排居中放
  bubbles = chords.map((chord, i) => {
    const row = Math.floor(i / cols), count = Math.min(cols, chords.length - row * cols);
    return {chord, row, col: i % cols + Math.floor((cols - count) / 2), born: performance.now() + i * 40};
  });
  drop = target = 0;
  const time = chords.reduce((s, c) => s + c.level + 2, 0) * SPEEDS[save.speed][1] * .95 ** (wave - 1);
  speed = (danger - lowest()) / time;
  missed = doubles = freeze = 0;
  if (save.mode === 'quest' && wave > save.reach) { save.reach = wave; store(); }
  banner = {big: `第 ${wave} 关`, small: plan.fresh ? `新加入：${plan.fresh.name}` : wave === startAt ? '' : '更难一点了', t: 0, color: plan.fresh ? plan.fresh.color : '#ffffff'};
  state = 'play';
  showHud();
}
function newGame(from = 1) {
  if (save.mode === 'free' && !save.types.length) { $('warn').textContent = '至少选一类和弦。'; return; }
  startAudio();
  playId++;
  wave = startAt = from; fever = slow = flash = lift = 0; beams = []; found = []; score = 0; combo = 0;
  shots = []; sparks = []; labels = [];
  clearKeys(); layout(); show(''); showCombo();
  if (timed()) { startTimed(); return; }
  startWave();
  say('选好和弦音，按「发射」');
}
function show(id) { for (const p of ['start', 'paused', 'over', 'timedOver']) $(p).hidden = p !== id; }

function showCombo() {
  const box = $('combo'), on = combo % FEVER_HITS;
  box.hidden = !combo && !(fever > 0);
  box.classList.toggle('fever', fever > 0);
  box.querySelector('b').textContent = fever > 0 ? '狂热 ×2' : `连击 ${combo}`;
  box.querySelectorAll('i').forEach((pip, i) => pip.classList.toggle('on', fever > 0 || i < on));
  box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
}
function fire() {
  if (state !== 'play' || shots.length) return;
  const sel = selection();
  if (!sel) { say('先在琴键上选音'); return; }
  const hits = bubbles.filter(b => matches(b.chord, sel));
  recoil = 1;
  if (hits.length) {
    const mid = hits.reduce((s, b) => [s[0] + px(b) / hits.length, s[1] + py(b) / hits.length], [0, 0]);
    aim = Math.atan2(mid[0] - muzzle.x, muzzle.y - mid[1]);
    shots = hits.map(b => ({b, t: 0}));
    shots.sel = sel;
  } else {
    aim = (Math.random() - .5) * .5;
    shots = [{b: null, t: 0}];
    shots.sel = sel;
  }
}
// 没打中：找最接近的一个和弦，只提示差在哪一类音，不报音名
function diagnose(sel) {
  const near = bubbles.map(b => {
    const c = b.chord, missing = c.tones.filter(t => !t.optional && !(sel >> t.pc & 1)), extra = bits(sel & ~c.full);
    return {c, missing, extra, off: missing.length + extra};
  }).sort((a, b) => a.off - b.off)[0];
  if (!near || near.off > 2 || near.off >= bits(sel)) return '场上没有这个和弦';
  if (near.missing.length && near.extra) return `很接近 ${near.c.label}：${DEGREE_NAME[near.missing[0].degree]}不对`;
  if (near.missing.length) return `很接近 ${near.c.label}：还缺${near.missing.map(t => DEGREE_NAME[t.degree]).join('、')}`;
  return `很接近 ${near.c.label}：多了 ${near.extra} 个音`;
}
function land() {
  const sel = shots.sel, hits = shots.filter(s => s.b).map(s => s.b);
  shots = [];
  if (timed()) return landTimed(sel, hits);
  if (!hits.length) {
    combo = 0; missed++; showCombo();
    target += stepY * .4;
    if (!CALM) shake = 1;
    playMiss();
    say(diagnose(sel));
    return;                          // 选的音保留，方便改一个音再打
  }
  combo++;
  bubbles = bubbles.filter(b => !hits.includes(b));
  hits.forEach(b => burst(px(b), py(b), b.chord.type.color));
  // 上面的泡泡打掉后，下面的留在原位：每个和弦都要自己弹出来
  const n = hits.length;
  if (combo % FEVER_HITS === 0) { fever = FEVER_TIME; if (n < 2) banner = {big: '狂热！', small: '天花板停住，得分翻倍', t: 0, color: '#ffe08a'}; }
  const gain = 100 * n ** 2 * Math.min(combo, 5) * (fever > 0 ? 2 : 1);
  score += gain;
  labels.push({x: px(hits[0]), y: py(hits[0]), text: '+' + gain, t: 0});
  playChord(hits[0].chord, sel);
  tone(84 + [0, 2, 4, 7, 9][(combo - 1) % 5], .12, .18, .8);      // 连击越多，尾音越高
  const skipped = c => c.tones.filter(t => !(sel >> t.pc & 1)).map(t => DEGREE_NAME[t.degree]).join('、');
  const named = c => c.label + (skipped(c) ? `（省${skipped(c)}）` : '');
  if (n > 1) reward(hits, sel, named);
  else say(named(hits[0].chord));
  showCombo();
  clearKeys();
  showHud();
  if (!bubbles.length) {
    state = 'clear';
    const stars = 1 + (missed === 0) + (doubles > 0);
    score += stars * 100 * wave;
    $('score').textContent = score;
    banner = {big: '★'.repeat(stars) + '☆'.repeat(3 - stars), t: 0, color: '#ffe08a', long: true,
      small: stars === 3 ? `满星过关 +${300 * wave}` : `过关 +${stars * 100 * wave}，还差：${[missed && '零失误', !doubles && '同音齐爆'].filter(Boolean).join('、')}`};
    const game = playId;
    setTimeout(() => { if (state === 'clear' && game === playId) { wave++; startWave(); } }, 2400);
  }
}
// 同音齐爆：光束把泡泡连起来，天花板抬高；已经到顶时，多出来的换成停顿时间
function reward(hits, sel, named) {
  const n = hits.length, up = stepY * (n - 1), real = Math.min(up, Math.max(0, target));
  doubles++;
  target -= real;
  freeze += Math.min(8, (up - real) / speed);
  beams.push({points: hits.map(b => [px(b), py(b)]), t: 0});
  lift = 1; if (!CALM) { flash = 1; slow = .45; }
  const root = hits[0].chord.tones[0].pc, names = hits[0].chord.tones.filter(t => sel >> t.pc & 1).map(t => t.name).join(' – ');
  banner = {big: n === 2 ? '双响！' : n === 3 ? '三连爆！' : `${n} 连爆！`, small: `同样是 ${names}，天花板${real > up / 2 ? '上升' : '停住'}`, t: 0, color: '#ffe08a'};
  [12, 16, 19, 24].slice(0, n + 1).forEach((step, i) => tone(60 + root % 12 + step, .25 + i * .09, .25, 1.2));
  const text = hits.map(b => named(b.chord)).join(' ＝ ');
  say(text);
  if (!found.includes(text)) found.push(text);
}
function burst(x, y, color) {
  for (let i = 0; i < (CALM ? 0 : 22); i++) {
    const a = Math.random() * 6.3, v = 60 + Math.random() * 220;
    sparks.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, color, note: i % 5 === 0});
  }
  sparks.push({x, y, vx: 0, vy: 0, t: 0, color, ring: true});
}
function gameOver() {
  $('msg').textContent = '';
  state = 'over';
  const slot = save.mode === 'quest' ? 'questBest' : 'best', before = save[slot], record = score > before;
  if (record) { save[slot] = score; store(); }
  $('finalScore').textContent = score;
  $('finalInfo').textContent = `打到第 ${wave} 关 · ${record ? '新纪录' : `离最高分还差 ${before - score}`}`;
  $('foundBox').hidden = !found.length;
  $('found').replaceChildren(...found.slice(-5).map(text => { const li = document.createElement('li'); li.textContent = text; return li; }));
  showContinue();
  $('review').replaceChildren(...[...bubbles].reverse().slice(0, 6).map(({chord}) => {
    const li = document.createElement('li'), name = document.createElement('b'), tones = document.createElement('span');
    name.textContent = chord.label;
    chord.tones.forEach((t, i) => {
      const s = document.createElement('span');
      s.textContent = t.name; if (t.optional) s.className = 'opt';
      tones.append(i ? ' – ' : '', s);
    });
    li.append(name, tones);
    return li;
  }));
  show('over');
}
// 存档点：闯关打到过第 4、7、10… 关，可以从那里接着打
const checkpoint = () => Math.floor((save.reach - 1) / CHECKPOINT) * CHECKPOINT + 1;
function showContinue() {
  for (const id of ['goOn', 'againOn']) {
    $(id).hidden = save.mode !== 'quest' || checkpoint() < 2;
    $(id).textContent = `从第 ${checkpoint()} 关继续`;
  }
}
function pause() { if (state === 'play') { state = 'pause'; show('paused'); } }
function toMenu() { state = 'menu'; combo = fever = 0; banner = null; showCombo(); bubbles = []; shots = []; drop = 0; clearKeys(); $('msg').textContent = ''; showMenu(); show('start'); }

/* ---------- 每一帧 ---------- */
function update(dt) {
  if (slow > 0) { slow -= dt; dt *= .3; }
  if (state === 'count') {           // 3、2、1
    const before = Math.ceil(countdown);
    countdown -= dt;
    if (Math.ceil(countdown) !== before || before === 3 && !banner) {
      const n = Math.ceil(countdown);
      if (n > 0) { banner = {big: String(n), small: '', t: 0, color: '#ffffff'}; tone(72, 0, .25, .3); }
    }
    if (countdown <= 0) { state = 'play'; banner = {big: '开始！', small: '', t: .3, color: '#ffe08a'}; tone(84, 0, .3, .5); nextTimedChord(); say('选好和弦音，按「发射」'); }
  }
  if (state === 'play' && timed()) {
    const before = Math.ceil(timeLeft);
    timeLeft -= dt;
    if (Math.ceil(timeLeft) < before && before <= 10 && timeLeft > 0) tone(96, 0, .12, .12);   // 最后 10 秒滴答
    for (const s of shots) s.t += dt / .24;
    if (shots.length && shots[0].t >= 1) land();
    if (timeLeft <= 0) { timeLeft = 0; showHud(); timedOver(); }
    else if ((sweep += dt) > .2) { sweep = 0; showHud(); }
  } else if (state === 'play') {
    if (fever > 0) { fever -= dt; if (fever <= 0) showCombo(); }
    else if (freeze > 0) freeze -= dt;
    else if (!shots.length) target += speed * dt;
    drop += (target - drop) * Math.min(1, dt * 12);
    for (const s of shots) s.t += dt / .24;
    if (shots.length && shots[0].t >= 1) land();
    if (state === 'play' && bubbles.length && lowest() + drop >= danger) { gameOver(); return; }
    if ((sweep += dt) > .2) { sweep = 0; showHud(); }
  }
  shake = Math.max(0, shake - dt * 3); recoil = Math.max(0, recoil - dt * 4);
  for (const s of sparks) { s.t += dt / .7; s.vy += 240 * dt; s.x += s.vx * dt; s.y += s.ring ? 0 : s.vy * dt; }
  sparks = sparks.filter(s => s.t < 1);
  flash = Math.max(0, flash - dt * 4); lift = Math.max(0, lift - dt * 1.1);
  for (const b of beams) b.t += dt / .7;
  beams = beams.filter(b => b.t < 1);
  if (banner && (banner.t += dt / (banner.long ? 2.4 : 1.6)) >= 1) banner = null;
  for (const l of labels) l.t += dt / 1.1;
  labels = labels.filter(l => l.t < 1);
}
function drawBubble(chord, x, y, scale = 1) {
  g.save(); g.translate(x, y); g.scale(scale, scale);
  g.drawImage(sprites[chord.type.id], -R * 1.5, -R * 1.5, R * 3, R * 3);
  drawSymbol(chord, 0, 0);
  g.restore();
}
function drawCeiling() {
  // 压下来的天花板是一行五线谱
  const y = Math.max(5, drop + R * .12);
  g.fillStyle = '#0a1030'; g.fillRect(0, 0, W, y);
  g.strokeStyle = '#8fa0e6'; g.lineWidth = 1;
  for (let i = 0; i < 5; i++) { const ly = y - i * 9; if (ly > 0) { g.beginPath(); g.moveTo(0, ly); g.lineTo(W, ly); g.stroke(); } }
}
function drawCannon() {
  const {x, y, size} = muzzle, colors = [...picked];
  g.save(); g.translate(x, y); g.rotate(aim); g.translate(0, recoil * 8);
  g.fillStyle = '#e9ecff'; g.beginPath(); box(-size * .27, -size * 1.28, size * .54, size * 1.3, size * .12); g.fill();
  g.fillStyle = '#a9b4e6'; g.fillRect(size * .1, -size * 1.2, size * .17, size * 1.2);
  g.fillStyle = '#ff5f7e'; g.beginPath(); box(-size * .34, -size * 1.36, size * .68, size * .2, 5); g.fill();
  g.restore();
  // 选中的音在炮口上方排成一弧
  colors.forEach((_, i) => {
    const a = (i - (colors.length - 1) / 2) * .3;
    g.fillStyle = '#ffd0d9'; g.beginPath(); g.arc(x + Math.sin(a) * size * 1.62, y - Math.cos(a) * size * 1.62, 5, 0, 7); g.fill();
  });
}
function noteShape(x, y, r, color) {
  g.fillStyle = color; g.strokeStyle = color; g.lineWidth = r * .35;
  g.beginPath(); g.ellipse(x, y, r, r * .75, -.35, 0, 7); g.fill();
  g.beginPath(); g.moveTo(x + r * .85, y - r * .2); g.lineTo(x + r * .85, y - r * 3); g.stroke();
}
// 开始页背景：慢慢飘的泡泡
const floaters = [['C', 'triad', 0], ['Am7', 'seventh', 0], ['F♯m11', 'extension', 0], ['G7(♭9)', 'altered', 0], ['Dsus4', 'nontertian', 0], ['E♭maj7', 'seventh', 0], ['B°', 'triad', 0], ['A13', 'extension', 0]]
  .map(([label], i) => ({chord: ALL_CHORDS.find(c => c.label === label), x: (i * .37 + .08) % 1, y: i / 8, v: .02 + i % 3 * .008}));
function draw(now) {
  if (!backdrop) return;
  g.save();
  if (shake) g.translate(Math.sin(now / 18) * shake * 6, 0);
  g.drawImage(backdrop, 0, 0, W, H);
  if (state === 'menu') {
    for (const f of floaters) drawBubble(f.chord, f.x * W, H * 1.15 - ((f.y + (CALM ? 0 : now / 1000 * f.v)) % 1) * H * 1.3);
    g.restore(); return;
  }
  if (fever > 0) {                   // 狂热：金色流星往上飞
    g.fillStyle = 'rgba(255,224,138,.10)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#ffe08a'; g.lineWidth = 2;
    for (let i = 0; i < (CALM ? 0 : 22); i++) {
      const x = (i * 97.3) % W, y = H - (now * (.25 + i % 5 * .07) + i * 131) % (H + 60);
      g.globalAlpha = .55; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 26); g.stroke();
    }
    g.globalAlpha = 1;
  }
  if (!timed()) {
    g.strokeStyle = fever > 0 || freeze > 0 ? '#ffe08a' : '#ff5f7e'; g.lineWidth = 2; g.setLineDash([8, 8]);
    g.beginPath(); g.moveTo(0, danger); g.lineTo(W, danger); g.stroke(); g.setLineDash([]);
    drawCeiling();
  }
  if (lift) {                        // 天花板被顶上去
    g.globalAlpha = lift; g.strokeStyle = '#ffe08a'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < 5; i++) {
      const x = W * (i + .5) / 5, y = drop + R * 2.6 - (1 - lift) * R * 2;
      g.beginPath(); g.moveTo(x - 11, y + 10); g.lineTo(x, y); g.lineTo(x + 11, y + 10); g.stroke();
    }
    g.globalAlpha = 1;
  }
  for (const b of bubbles) {
    const k = CALM ? 1 : Math.max(0, Math.min(1, (now - b.born) / 220));
    if (k) drawBubble(b.chord, px(b), py(b), k * (b.size || 1));
  }
  drawCannon();
  for (const s of shots) {
    const x0 = muzzle.x + Math.sin(aim) * muzzle.size * 1.3, y0 = muzzle.y - Math.cos(aim) * muzzle.size * 1.3;
    const x1 = s.b ? px(s.b) : x0 + Math.sin(aim) * H * .5, y1 = s.b ? py(s.b) : y0 - H * .5, n = bits(shots.sel);
    for (let i = 0; i < n; i++) {
      const t = Math.max(0, Math.min(1, s.t * 1.3 - i * .06)), side = (i - (n - 1) / 2) * 12 * Math.sin(t * 3.14);
      g.globalAlpha = s.b ? 1 : 1 - t;
      noteShape(x0 + (x1 - x0) * t + side, y0 + (y1 - y0) * t, 7, s.b ? s.b.chord.type.color : '#ffd0d9');
    }
    g.globalAlpha = 1;
  }
  for (const s of sparks) {
    g.globalAlpha = 1 - s.t;
    if (s.ring) { g.strokeStyle = s.color; g.lineWidth = 3; g.beginPath(); g.arc(s.x, s.y, R * (1 + s.t * 1.2), 0, 7); g.stroke(); }
    else if (s.note) noteShape(s.x, s.y, 6, s.color);
    else { g.fillStyle = s.color; g.beginPath(); g.arc(s.x, s.y, 3.5 * (1 - s.t) + 1, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
  for (const l of labels) {
    g.globalAlpha = 1 - l.t ** 3; g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 ${R * .8}px sans-serif`;
    g.fillText(l.text, Math.max(50, Math.min(W - 50, l.x)), l.y - l.t * 40);
  }
  for (const b of beams) {
    for (const [width, color] of [[14, 'rgba(255,224,138,.35)'], [4, '#ffffff']]) {
      g.globalAlpha = 1 - b.t; g.strokeStyle = color; g.lineWidth = width * (1 - b.t * .6); g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); b.points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    }
  }
  if (flash) { g.globalAlpha = flash * .35; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
  if (banner) drawBanner();
  g.globalAlpha = 1;
  g.restore();
}
function drawBanner() {
  const {big, small, t, color} = banner, size = Math.min(W * .13, H * .16, 64), y = Math.max(H * .3, danger - size * (H < 320 ? .8 : 1.7));
  const grow = CALM ? 1 : t < .12 ? .6 + t / .12 * .5 : t < .2 ? 1.1 - (t - .12) / .08 * .1 : 1;
  g.save();
  g.globalAlpha = t > .75 ? (1 - t) * 4 : 1;
  g.translate(W / 2, y); g.scale(grow, grow);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.strokeStyle = '#0a1030';
  const face = "-apple-system, 'PingFang SC', 'Hiragino Sans', 'Microsoft YaHei', 'Noto Sans SC', sans-serif";
  g.font = `800 ${size}px ${face}`; g.lineWidth = 10; g.strokeText(big, 0, 0); g.fillStyle = color; g.fillText(big, 0, 0);
  if (small) {
    g.font = `600 ${Math.max(14, size * .32)}px ${face}`; g.lineWidth = 6;
    const k = Math.min(1, (W - 24) / g.measureText(small).width);
    g.scale(k, k); g.strokeText(small, 0, size * .6); g.fillStyle = '#fff'; g.fillText(small, 0, size * .6);
  }
  g.restore();
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000);
  last = now;
  update(dt); draw(now);
  requestAnimationFrame(frame);
}

/* ---------- 开始页 ---------- */
function showMode() {
  const quest = save.mode === 'quest';
  [...$('modes').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === save.mode));
  $('typeBox').hidden = save.mode !== 'free';
  $('speedBox').hidden = timed();
  $('modeNote').textContent = quest ? '从三和弦开始，一关比一关难，新类型逐步加入。' : timed() ? '限时 60 秒，各种难度随机出现，打错了改对再发射。' : '只练你选的几类，同样由易到难。';
  const top = quest ? save.questBest : save.best;
  $('best').textContent = timed() ? (save.timedTop.length ? `最高纪录 ${save.timedTop[0].score} 个` : '') : top ? `最高 ${top} 分` + (quest ? `，打到第 ${save.reach} 关` : '') : '';
  $('warn').textContent = '';
  showContinue();
}
function showMenu() {
  $('modes').replaceChildren(...[['闯关', 'quest'], ['自选', 'free'], ['限时挑战', 'timed']].map(([name, id]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = name; b.dataset.mode = id;
    b.onclick = () => { save.mode = id; store(); showMode(); };
    return b;
  }));
  $('types').replaceChildren(...CHORD_TYPES.map(type => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = type.name;
    b.style.setProperty('--c', type.color);
    b.setAttribute('aria-pressed', save.types.includes(type.id));
    b.onclick = () => {
      save.types = save.types.includes(type.id) ? save.types.filter(t => t !== type.id) : [...save.types, type.id];
      b.setAttribute('aria-pressed', save.types.includes(type.id));
      $('warn').textContent = ''; store();
    };
    return b;
  }));
  $('speeds').replaceChildren(...SPEEDS.map(([name], i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', save.speed === i);
    b.onclick = () => { save.speed = i; store(); [...$('speeds').children].forEach((c, j) => c.setAttribute('aria-pressed', j === i)); };
    return b;
  }));
  showMode();
}
$('go').onclick = $('again').onclick = () => newGame();
$('goOn').onclick = $('againOn').onclick = () => newGame(checkpoint());
$('fire').onclick = fire;
$('clear').onclick = clearKeys;
$('pause').onclick = pause;
$('resume').onclick = () => { startAudio(); state = 'play'; show(''); };
$('quit').onclick = $('settings').onclick = $('timedMenu').onclick = toMenu;
$('timedAgain').onclick = () => newGame();
addEventListener('keydown', e => {
  if (e.key === 'Enter' && state === 'play' && e.target.id !== 'fire') { e.preventDefault(); fire(); }
  if (e.key === 'Escape') pause();
});
/* ---------- 电钢琴（MIDI 键盘） ----------
   Chrome、Edge 等支持 Web MIDI 的浏览器可以接电钢琴；Safari 不支持，只能点屏幕琴键。
   弹法：同时按下的几个键就是这次选的音（全部松开后再按，重新选）；
   发射：踩延音踏板，或按电脑的 Enter，或点屏幕上的「发射」。
   游戏默认也弹出琴声（MIDI 键盘大多自己没有声音）；连上电钢琴后，开始页可以关掉。 */
const midi = {access: null, held: new Set(), fresh: true, pedal: false};
function midiInputs() { return midi.access ? [...midi.access.inputs.values()].filter(i => i.state !== 'disconnected') : []; }
function showMidi() {
  const inputs = midiInputs(), on = inputs.length > 0;
  $('midiHud').hidden = !on;
  $('midiBox').classList.toggle('on', on);
  $('midiBtn').hidden = !!midi.access;
  $('midiSound').hidden = !on;
  $('midiSound').textContent = `游戏琴声：${save.midiSound === false ? '关' : '开'}（点这里切换）`;
  $('midiText').textContent = on ? `电钢琴已连接（${inputs.map(i => i.name || 'MIDI').join('、')}）：同时按下的键就是选的音，踩延音踏板发射。`
    : midi.access ? '没有找到电钢琴。用 USB 线接上后会自动连接。' : '可以用电钢琴（MIDI 键盘）来弹。';
}
function onMidi({data}) {
  const [status, note, value] = data, type = status & 0xf0;
  if (type === 0xb0 && note === 64) {                    // 延音踏板：踩下就发射
    const down = value >= 64;
    if (down && !midi.pedal) fire();
    midi.pedal = down;
    return;
  }
  if (type === 0x80 || (type === 0x90 && value === 0)) {
    midi.held.delete(note);
    if (!midi.held.size) midi.fresh = true;
    return;
  }
  if (type !== 0x90 || state !== 'play' || shots.length) return;
  if (midi.fresh) { picked.clear(); midi.fresh = false; }  // 松开后再按：重新选
  midi.held.add(note);
  if (save.midiSound !== false) { let m = note; while (m < 57) m += 12; while (m > 87) m -= 12; tone(m); }   // 放到有采样的音区
  const base = octaves === 2 && note % 24 >= 12 ? 72 : 60;   // 两个八度时按高低放到对应的屏幕键上
  picked.add(base + note % 12);
  showPicked();
}
function connectMidi(ask) {
  if (!navigator.requestMIDIAccess) return;
  navigator.requestMIDIAccess().then(access => {
    midi.access = access;
    const hook = () => { midiInputs().forEach(i => { i.onmidimessage = onMidi; }); showMidi(); };
    access.onstatechange = hook;
    hook();
  }).catch(() => { if (ask) $('midiText').textContent = '浏览器没有允许连接电钢琴。可以在地址栏左边的网站设置里打开 MIDI 权限。'; });
}
if (navigator.requestMIDIAccess) {
  $('midiBox').hidden = false;
  showMidi();
  $('midiBtn').onclick = () => connectMidi(true);
  $('midiSound').onclick = () => { save.midiSound = save.midiSound === false; store(); showMidi(); };
  // 以前允许过，就直接连上，不再询问
  navigator.permissions?.query({name: 'midi'}).then(p => { if (p.state === 'granted') connectMidi(false); }).catch(() => {});
} else if (matchMedia('(pointer: fine)').matches) {
  $('midiBox').hidden = false;
  $('midiText').textContent = '想用电钢琴弹？请用 Chrome 或 Edge 打开（Safari 不支持）。';
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
new ResizeObserver(() => { buildKeys(); layout(); }).observe($('game'));
buildKeys(); layout(); showMenu();
requestAnimationFrame(frame);
