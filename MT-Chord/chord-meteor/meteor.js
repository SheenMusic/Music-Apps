/* 和弦陨石 V1（2026-12-27 定稿）
   打字游戏的骨架（金山打字「太空大战」）：一次盯一个目标，越来越快。
   判题沿用和弦泡泡的 chords.js：可省略的音不必选，不分转位。 */
{
const $ = id => document.getElementById(id);
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STORE = 'sheen-chord-meteor';
/* 难度，借三个成熟游戏的做法：
   1. 选起点（俄罗斯方块）：开局可以直接从七和弦、延伸音……开始。
   2. 波次（植物大战僵尸）：每波 10 颗，打完歇一下；每类和弦当两波主角，之后进下一类；每第 3 波是「陨石雨」，打完回一条命。
      每波 6 成是当前主角，4 成复习前面的类型；五类都出场以后全部混合。
   3. 自动调节（AI 导演）：打得快又准就加速、出更难的根音；漏掉就放慢一点。玩家看不到这个数。
   速度照俄罗斯方块排表：前几波加速快，后面放缓。 */
const ORDER = ['triad', 'seventh', 'nontertian', 'extension', 'altered'];
const STARTS = [['三和弦', 0], ['七和弦', 1], ['add、sus', 2], ['延伸音', 3], ['变化音', 4], ['全部混合', 5]];
const WAVE_SIZE = 10, SHOWER_SIZE = 14;
/* 特殊炮弹：攒下来，由玩家自己决定什么时候用
   冻结弹：连中 5 颗得 1 发，可以一直攒；用一次所有陨石停 1 秒（连用可以叠加）。
   清屏弹：连中 15 颗得 1 发，最多存 2 发；用一次炸掉场上全部陨石（炸掉的不计分）。
   打空或漏掉一颗，连击清零。 */
const FREEZE_EVERY = 5, FREEZE_TIME = 1, BOMB_EVERY = 15, BOMB_MAX = 2;
const any = list => list[Math.floor(Math.random() * list.length)];
const save = {top: [], start: 0};
try { Object.assign(save, JSON.parse(localStorage.getItem(STORE)) || {}); } catch (e) {}
if (!Array.isArray(save.top)) save.top = [];
const store = () => { try { localStorage.setItem(STORE, JSON.stringify(save)); } catch (e) {} };

/* ---------- 声音 ---------- */
const SAMPLES = {60: 'C4', 63: 'Ds4', 66: 'Fs4', 69: 'A4', 72: 'C5', 75: 'Ds5', 78: 'Fs5', 81: 'A5', 84: 'C6'};
const buffers = {};
let audio = null, master = null;
function startAudio() {
  if (audio) { audio.resume(); return; }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio = new Ctx(); master = audio.createDynamicsCompressor(); master.connect(audio.destination); audio.resume();
  for (const [m, n] of Object.entries(SAMPLES)) fetch(document.body.dataset.audio + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject())
    .then(d => new Promise((ok, no) => audio.decodeAudioData(d, ok, no))).then(b => { buffers[m] = b; }).catch(() => {});
}
function tone(midi, delay = 0, vol = .45, len = 1.4) {
  if (!audio) return;
  const t = audio.currentTime + delay, gain = audio.createGain();
  gain.gain.setValueAtTime(vol, t); gain.gain.exponentialRampToValueAtTime(.001, t + len); gain.connect(master);
  const near = Object.keys(buffers).map(Number).sort((a, b) => Math.abs(a - midi) - Math.abs(b - midi))[0];
  let s;
  if (near && Math.abs(near - midi) < 4) { s = audio.createBufferSource(); s.buffer = buffers[near]; s.playbackRate.value = 2 ** ((midi - near) / 12); }
  else { s = audio.createOscillator(); s.type = 'triangle'; s.frequency.value = 440 * 2 ** ((midi - 69) / 12); gain.gain.setValueAtTime(vol * .4, t); }
  s.connect(gain); s.start(t); s.stop(t + len);
}

/* ---------- 键盘：手机一个八度，横屏或电脑两个八度 ---------- */
const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const picked = new Set();
let octaves = 0;
function buildKeys() {
  const n = innerWidth >= 640 ? 2 : 1;
  if (n === octaves) return;
  octaves = n; picked.clear();
  const whites = n * 7, box = $('keys');
  box.replaceChildren();
  let white = 0;
  for (let i = 0; i < n * 12; i++) {
    const black = [1, 3, 6, 8, 10].includes(i % 12), k = document.createElement('button');
    k.type = 'button'; k.className = 'key ' + (black ? 'black' : 'white'); k.dataset.midi = 60 + i;
    k.setAttribute('aria-label', NAMES[i % 12]); k.setAttribute('aria-pressed', 'false');
    if (black) { k.style.width = 62 / whites + '%'; k.style.left = (white - .31) * 100 / whites + '%'; }
    else { white++; k.textContent = NAMES[i % 12]; }
    box.append(k);
  }
  showPicked();
}
const selection = () => [...picked].reduce((m, x) => m | 1 << x % 12, 0);
function showPicked() {
  for (const k of $('keys').children) { const on = picked.has(Number(k.dataset.midi)); k.classList.toggle('on', on); k.setAttribute('aria-pressed', on); }
  $('picked').textContent = `已选 ${bits(selection())} 音`;
}
function toggleKey(k) {
  if (!k || state !== 'play') return;
  const m = Number(k.dataset.midi);
  if (picked.has(m)) picked.delete(m); else { picked.add(m); tone(m); }
  showPicked();
}
$('keys').addEventListener('pointerdown', e => { e.preventDefault(); toggleKey(e.target.closest('.key')); });
const clearKeys = () => { picked.clear(); showPicked(); };

/* ---------- 画面 ---------- */
const canvas = $('c'), g = canvas.getContext('2d');
let W = 0, H = 0, R = 34, ground = 0, gun = {x: 0, y: 0}, stars = [], bg = null, veil = null;
function layout() {
  const box = $('field').getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  if (!box.width) return;
  W = box.width; H = box.height;
  R = Math.max(24, Math.min(46, W / 11, H / 10));
  ground = H - (H < 320 ? 72 : 96);
  gun = {x: W / 2, y: H - (H < 320 ? 36 : 44)};
  canvas.width = W * dpr; canvas.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  // 会闪的亮星（其余星星画在背景层里）
  if (!stars.length) stars = Array.from({length: 26}, () => [Math.random(), Math.random() * .7, Math.random() * 6.3, .6 + Math.random()]);
  paintBg(dpr);
}
/* ---------- 背景：只在尺寸变化时画一次 ----------
   深夜天空、淡淡的银河、远近两层城市（窗户亮着），地平线上有城市灯光映出的暖色光晕。 */
function paintBg(dpr) {
  bg = document.createElement('canvas'); bg.width = W * dpr; bg.height = H * dpr;
  const c = bg.getContext('2d'); c.scale(dpr, dpr);
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const sky = c.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, '#02030c'); sky.addColorStop(.55, '#080f2e'); sky.addColorStop(1, '#18224f');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  // 银河：几团很淡的光斜着排开
  for (let i = 0; i < 7; i++) {
    const x = W * (.1 + i * .14), y = ground * (.12 + i * .06), r = Math.max(W, H) * (.18 + rnd() * .12);
    const neb = c.createRadialGradient(x, y, 0, x, y, r);
    neb.addColorStop(0, i % 2 ? 'rgba(120,140,255,.07)' : 'rgba(190,150,255,.06)'); neb.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = neb; c.fillRect(0, 0, W, H);
  }
  // 星星：大多很暗，少数亮的带一点光晕
  for (let i = 0; i < W * H / 900; i++) {
    const x = rnd() * W, y = rnd() * ground * .95, a = rnd(), size = a > .97 ? 1.6 : a > .85 ? 1.1 : .7;
    c.globalAlpha = .25 + a * .6; c.fillStyle = a > .9 ? '#dfe8ff' : '#ffffff';
    c.beginPath(); c.arc(x, y, size, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  // 地平线光晕
  const glow = c.createRadialGradient(W / 2, ground + 40, 10, W / 2, ground + 40, Math.max(W * .8, 260));
  glow.addColorStop(0, 'rgba(255,150,90,.28)'); glow.addColorStop(.5, 'rgba(255,120,80,.08)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = glow; c.fillRect(0, 0, W, H);
  // 远处的楼：低、灰蓝、窗户稀
  const city = (base, hMin, hMax, body, lit, density) => {
    for (let x = -10; x < W + 10;) {
      const w = 14 + rnd() * 34, h = hMin + rnd() * (hMax - hMin);
      c.fillStyle = body; c.fillRect(x, ground - h, w, h + 2);
      if (rnd() < .2) c.fillRect(x + w / 2 - 1, ground - h - 8, 2, 8);           // 天线
      for (let wy = ground - h + 5; wy < ground - 4; wy += 6) for (let wx = x + 3; wx < x + w - 3; wx += 5)
        if (rnd() < density) { c.fillStyle = lit[Math.floor(rnd() * lit.length)]; c.globalAlpha = .45 + rnd() * .5; c.fillRect(wx, wy, 2, 3); c.globalAlpha = 1; c.fillStyle = body; }
      x += w + 1 + rnd() * 3;
    }
  };
  city(0, 26, 70, '#111a3d', ['#7f8cc4', '#a8b4e8'], .08);
  city(0, 12, 44, '#060a1e', ['#ffd88a', '#ffc46b', '#fff1c9', '#9fe7ff'], .22);
  c.fillStyle = '#03050f'; c.fillRect(0, ground, W, H - ground);
  // 盖在最上面的一层：暗角 + 细颗粒，让画面不那么「干净」
  veil = document.createElement('canvas'); veil.width = W * dpr; veil.height = H * dpr;
  const v = veil.getContext('2d'); v.scale(dpr, dpr);
  const vg = v.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .35, W / 2, H * .45, Math.max(W, H) * .8);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
  v.fillStyle = vg; v.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / 6; i++) { v.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)'; v.fillRect(rnd() * W, rnd() * H, 1, 1); }
}

/* ---------- 一局 ---------- */
let state = 'menu', meteors = [], beams = [], sparks = [], labels = [], score = 0, lives = 3, spawnIn = 0, shake = 0, flash = 0, msgTimer = 0, lastLabel = '';
let wave = 1, left = 0, rest = 0, heat = 1, misses = 0, banner = null;
let hold = 0, missedList = [], introduced = -1;   // introduced：最近一类登场的和弦
let bombFlash = 0, combo = 0, freezeAmmo = 0, bombAmmo = 0, freeze = 0, turret = -Math.PI / 2, aimAt = null, locked = [];
const muzzle = () => ({x: gun.x + Math.cos(turret) * 31, y: gun.y - 62 + Math.sin(turret) * 31});
const box = (x, y, w, h, r) => g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
// 炮台跟踪：已选的音没有错音、最接近凑齐的那颗；一样接近就挑离地面最近的
function track() {
  const sel = selection();
  locked = sel ? meteors.filter(m => matches(m.chord, sel)) : [];
  if (locked.length) { aimAt = locked.sort((a, b) => b.y - a.y)[0]; return; }
  const cand = sel ? meteors.filter(m => !(sel & ~m.chord.full) && sel & m.chord.need) : [];
  aimAt = cand.sort((a, b) => bits(b.chord.need & sel) / bits(b.chord.need) - bits(a.chord.need & sel) / bits(a.chord.need) || b.y - a.y)[0] || null;
}
const at = (table, i) => table[Math.min(i, table.length - 1)];
const shower = () => wave % 3 === 0;
const mixed = () => save.start === 5;
const focus = () => mixed() ? 5 : Math.min(5, save.start + (wave - 1) - Math.floor((wave - 1) / 3));   // 每类当一波主角（陨石雨不算）；5 表示全部混合
/* 速度以玩家反应为主（heat）：起始很慢（约 16 秒落地），陨石还在高处就被打掉，heat 就往上加；
   打得吃力或漏掉就往下减。波次只再加一点点（每波 2%）。heat 范围 0.6–2.4，最快约 5 秒落地。 */
const HEAT_MIN = .6, HEAT_MAX = 2.4, HEAT_START = .8;
const fallTime = () => 13 * .98 ** (wave - 1) * (shower() ? 1.1 : 1) / heat;
const spawnGap = () => 3.4 * .98 ** (wave - 1) * (shower() ? .55 : 1) / heat;
// 难的和弦掉得慢一些：按 chords.js 的难度分，三和弦不变，变化音和弦最多慢一半多
const slowFor = c => 1 + Math.max(0, c.level - 2) * .13;
const warm = d => { heat = Math.max(HEAT_MIN, Math.min(HEAT_MAX, heat + d)); };
const maxOnScreen = () => Math.min(6, 3 + Math.floor(wave / 3) + (shower() ? 2 : 0));
function say(t) { $('msg').textContent = t; clearTimeout(msgTimer); msgTimer = setTimeout(() => { $('msg').textContent = ''; }, 2800); }
function pickChord() {
  let type;
  const f = focus();
  if (shower()) type = ORDER[Math.floor(Math.random() * (Math.max(0, Math.min(f - 1, 4)) + 1))];      // 陨石雨：学过的全部混合（本波还没登场的不算）
  else type = f >= 5 ? any(ORDER) : Math.random() < .7 || f === 0 ? ORDER[f] : ORDER[Math.floor(Math.random() * f)];
  // 同一类里按难度排队：越顺手、波次越后，越往难的那头取
  const list = ALL_CHORDS.filter(c => c.type.id === type && c.label !== lastLabel && !meteors.some(m => m.chord.label === c.label)).sort((a, b) => a.level - b.level);
  const reach = Math.max(.25, Math.min(1, .25 + (heat - HEAT_START) * .6 + wave * .04));
  const near = list.slice(0, Math.max(4, Math.ceil(list.length * reach)));
  const main = Math.random() < .7, chord = any(near.filter(c => c.main === main)) || any(near);
  lastLabel = chord.label;
  return chord;
}
function spawn() {
  let x, tries = 0;
  do { x = R * 1.2 + Math.random() * (W - R * 2.4); } while (tries++ < 20 && meteors.some(m => Math.abs(m.x - x) < R * 2.2 && m.y < R * 4));
  const shape = Array.from({length: 11}, (_, i) => [i / 11 * Math.PI * 2, .82 + Math.random() * .22]);
  const pits = Array.from({length: 3}, () => [Math.random() * 6.3, Math.random() * .5, .12 + Math.random() * .1]);
  meteors.push({chord: pickChord(), x, y: -R, age: 0, shape, pits, rot: Math.random() * 6.3, spin: (Math.random() - .5) * 1.2});
  left--;
}
function fire() {
  if (state !== 'play') return;
  const sel = selection();
  if (!sel) { say('先在琴键上选音'); return; }
  const hits = meteors.filter(m => matches(m.chord, sel));
  if (!hits.length) {
    if (!CALM) shake = .6;
    tone(60, 0, .25, .2); tone(61, 0, .25, .2);
    warm(-.03);
    combo = 0; showAmmo();
    say('没有对上的陨石');
    clearKeys();                     // 打空就清空琴键，直接重新选
  }
  meteors = meteors.filter(m => !hits.includes(m));
  for (const m of hits) {
    const p = m.age / (fallTime() * slowFor(m.chord));   // 用了这颗下落时间的几成
    warm(p < .3 ? .08 : p < .5 ? .04 : p < .7 ? 0 : -.04);   // 高处就打掉 → 加速；拖到低处才打 → 减速
    beams.push({x: m.x, y: m.y, t: 0, from: muzzle()});
    burst(m.x, m.y);
  }
  score += hits.length; $('score').textContent = score;
  for (let i = 0; i < hits.length; i++) {
    combo++;
    if (combo % FREEZE_EVERY === 0) { freezeAmmo++; say('得到一发冻结弹'); tone(88, .2, .15, .6); }
    if (combo % BOMB_EVERY === 0 && bombAmmo < BOMB_MAX) { bombAmmo++; say('得到一发清屏弹'); tone(91, .3, .2, .8); }
  }
  showAmmo();
  const chord = hits[0].chord, root = chord.tones[0].pc;
  for (let i = 0, n = 0; i < 12; i++) if (sel >> (root + i) % 12 & 1) tone(60 + root + i, .02 * n++, .4, 2.2);
  if (hits.length > 1) say(`一次击落 ${hits.length} 颗：${hits.map(m => m.chord.label).join(' ＝ ')}`);
  clearKeys();
}
function crash(m) {
  misses++; combo = 0; showAmmo();
  heat = Math.max(HEAT_MIN, heat / 3);   // 速度降到三分之一，之后照常按反应重新加速
  missedList.push(m.chord);
  lives--; $('lives').textContent = '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(3 - Math.max(0, lives));
  if (!CALM) { shake = 1; flash = 1; }
  tone(48, 0, .35, .6); tone(49, .05, .3, .6);
  burst(m.x, ground, '#ff5f7e');
  // 落地的冲击波往上扩散，把低处的陨石推上去一段，避免一错就连错
  rings.push({x: m.x, y: ground, r: R, t: 0, max: W * .9});
  for (const o of meteors) if (o.y > ground * .55) o.push = {from: o.y, to: Math.max(ground * .45, o.y - R * 1.8), t: 0};
  if (lives <= 0) gameOver();
}
function showAmmo() {
  $('freezeBtn').textContent = `冻结 ×${freezeAmmo}`;
  $('bombBtn').textContent = `清屏 ×${bombAmmo}`;
  $('freezeBtn').classList.toggle('empty', !freezeAmmo);
  $('bombBtn').classList.toggle('empty', !bombAmmo);
  const toFreeze = FREEZE_EVERY - combo % FREEZE_EVERY;
  $('comboText').textContent = combo ? `连中 ${combo}` + (toFreeze < FREEZE_EVERY ? ` · 再 ${toFreeze} 颗得冻结弹` : '') : '';
}
function useFreeze() {
  if (state !== 'play') return;
  if (!freezeAmmo) { say(`连中 ${FREEZE_EVERY} 颗得一发冻结弹`); return; }
  freezeAmmo--; freeze += FREEZE_TIME; showAmmo();
  banner = {big: '冻结！', small: '', t: .2, color: '#B5D4F4'};
  [84, 88, 91].forEach((m, i) => tone(m, i * .05, .2, 1));
}
function useBomb() {
  if (state !== 'play') return;
  if (!bombAmmo) { say(`连中 ${BOMB_EVERY} 颗得一发清屏弹`); return; }
  bombAmmo--; showAmmo();
  for (const m of meteors) { beams.push({x: m.x, y: m.y, t: 0, from: muzzle()}); burst(m.x, m.y, '#ff9f7a'); }
  rings.push({x: gun.x, y: gun.y - 62, r: 10, t: 0, max: Math.hypot(W, H)});
  meteors = []; if (!CALM) { flash = 0; shake = 1; } bombFlash = 1;
  banner = {big: '清屏！', small: '', t: .2, color: '#F0997B'};
  [36, 43, 48].forEach((m, i) => tone(m, i * .03, .5, 1.6)); tone(84, .1, .25, 1.2);
}
/* ---------- 特效 ----------
   打中：激光 + 白光 + 冲击波 + 碎石 + 火星 + 烟。落地：更大的橙色爆炸，留下发光的坑。 */
let embers = [], debris = [], smokes = [], rings = [], lights = [], craters = [];
function explode(x, y, big = false) {
  lights.push({x, y, r: R * (big ? 6 : 4), t: 0, color: big ? '255,120,60' : '255,230,170'});
  rings.push({x, y, r: R * .6, t: 0, max: R * (big ? 4 : 2.6)});
  if (CALM) return;
  for (let i = 0; i < (big ? 14 : 9); i++) {
    const a = Math.random() * 6.3, v = 80 + Math.random() * 220;
    debris.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, rot: Math.random() * 6, spin: (Math.random() - .5) * 12, size: R * (.12 + Math.random() * .16), t: 0});
  }
  for (let i = 0; i < (big ? 40 : 26); i++) {
    const a = Math.random() * 6.3, v = 60 + Math.random() * 320;
    embers.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: .4 + Math.random() * .5, size: 1.5 + Math.random() * 2.5, hot: true});
  }
  for (let i = 0; i < (big ? 7 : 4); i++) smokes.push({x: x + (Math.random() - .5) * R, y: y + (Math.random() - .5) * R, r: R * .4, vy: -20 - Math.random() * 30, t: 0, life: 1 + Math.random() * .8});
}
function burst(x, y, color) { explode(x, y, color === '#ff5f7e' || color === '#ff9f7a'); if (color === '#ff5f7e') craters.push({x, t: 0}); }
function gameOver() {
  state = 'over';
  const top = save.top, record = score > 0 && score > (top[0]?.score || 0), d = new Date();
  const entry = {score, wave, date: `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`, id: Date.now()};
  if (score > 0) { top.push(entry); top.sort((a, b) => b.score - a.score || a.id - b.id); top.length = Math.min(top.length, 3); store(); }
  $('recordBadge').hidden = !record;
  $('final').textContent = score;
  $('overInfo').textContent = `击落 ${score} 颗，打到第 ${wave} 波` + (record ? '，刷新了最高纪录' : top.indexOf(entry) >= 0 ? `，排第 ${top.indexOf(entry) + 1} 名` : '');
  $('missed').replaceChildren(...missedList.slice(-3).reverse().map(c => {
    const li = document.createElement('li'), a = document.createElement('b'), b = document.createElement('span');
    a.textContent = c.label; b.textContent = c.tones.map(t => t.optional ? `(${t.name})` : t.name).join(' ');
    li.append(a, b); return li;
  }));
  $('missedBox').hidden = !missedList.length;
  $('podium').replaceChildren(...top.map((e, i) => {
    const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'), c = document.createElement('small');
    li.className = e === entry ? 'new' : ''; a.textContent = `第 ${i + 1} 名`; b.textContent = `${e.score} 个`; c.textContent = e.date;
    li.append(a, b, c); return li;
  }));
  if (record) [72, 79, 84].forEach((m, i) => tone(m, .4 + i * .15, .3, 1.6));
  setTimeout(() => { if (state === 'over') show('over'); }, 1200);
}
const PANELS = ['home', 'paused', 'over'];
const show = id => PANELS.forEach(p => { $(p).hidden = p !== id; });
function newGame() {
  startAudio();
  meteors = []; beams = []; sparks = []; labels = []; embers = []; debris = []; smokes = []; rings = []; lights = []; craters = []; score = 0; lives = 3; heat = HEAT_START; combo = 0; freezeAmmo = 0; bombAmmo = 0; freeze = 0; wave = 0; hold = 0; missedList = []; introduced = -1;
  $('score').textContent = 0; $('lives').textContent = '♥♥♥';
  clearKeys(); layout(); show(''); state = 'play'; showAmmo();
  nextWave();
}
function nextWave() {
  wave++; misses = 0; left = shower() ? SHOWER_SIZE : WAVE_SIZE; spawnIn = 2.2;
  $('levelText').textContent = `第 ${wave} 波`;
  const f = focus();
  if (shower()) {
    hold = 1.2; spawnIn = 1.2;
    banner = {big: '陨石雨来袭！', small: '学过的全部混合，撑过去回血', t: 0, color: '#F0997B'};
    [60, 63, 66].forEach((m, i) => tone(m, i * .15, .3, .5));
    return;
  }
  // 新一类和弦登场时先放慢一截，让玩家先熟悉，再按反应重新加速
  const fresh = f < 5 && f !== introduced;
  introduced = f;
  if (fresh && wave > 1) heat = Math.max(HEAT_MIN, heat * .7);
  const small = f >= 5 ? '五类和弦全部混合' : `${CHORD_TYPES.find(t => t.id === ORDER[f]).name}登场` + (fresh && wave > 1 ? '，先放慢一点' : '');
  banner = {big: `第 ${wave} 波`, small, t: 0};
  [67, 72].forEach((m, i) => tone(m, i * .12, .22, .6));
}
function waveDone() {
  const bonus = misses ? 0 : 5;
  score += bonus; $('score').textContent = score;
  // 陨石雨打完回一条命
  let heal = '';
  if (shower() && lives < 3) { lives++; $('lives').textContent = '♥'.repeat(lives) + '♡'.repeat(3 - lives); heal = '回了一条命'; }
  banner = {big: shower() ? '撑过去了！' : `第 ${wave} 波通过`, small: [bonus ? '零失误 +5' : '', heal].filter(Boolean).join('，'), t: 0};
  [72, 76, 79].forEach((m, i) => tone(m, i * .1, .25, .9));
  rest = 1.6;
}

/* ---------- 每一帧 ---------- */
function update(dt) {
  if (state === 'play') freeze = Math.max(0, freeze - dt);
  track();
  const want = aimAt ? Math.atan2(aimAt.y - (gun.y - 62), aimAt.x - gun.x) : -Math.PI / 2;
  turret += (Math.max(-Math.PI + .2, Math.min(-.2, want)) - turret) * Math.min(1, dt * 12);
  if (state === 'play') {
    if (rest > 0) { if ((rest -= dt) <= 0) nextWave(); }
    else {
      if (hold > 0) hold -= dt;
      else if (left > 0 && freeze <= 0 && (spawnIn -= dt) <= 0) { if (meteors.length < maxOnScreen() && meteors.every(m => m.y > R * 1.6)) spawn();   // 上一颗至少落下一段才来下一颗，避免并排齐落
        spawnIn = spawnGap() * (.75 + Math.random() * .5); }
      if (left > 0 && !meteors.length && spawnIn > .6) spawnIn = .6;      // 场上空了就马上来下一颗
      if (left <= 0 && !meteors.length) waveDone();
    }
    const v = (ground + R) / fallTime();   // 每颗再按自己的难度放慢（slowFor）
    for (const m of [...meteors]) {
      if (state !== 'play') break;
      if (m.push) {                    // 被冲击波推上去：0.35 秒缓缓上移
        m.push.t = Math.min(1, m.push.t + dt / .35);
        m.y = m.push.from + (m.push.to - m.push.from) * (1 - (1 - m.push.t) ** 3);
        if (m.push.t >= 1) m.push = null;
      } else if (freeze <= 0) { m.y += v / slowFor(m.chord) * dt; m.age += dt; }
      if (m.y + R * .6 >= ground) { meteors = meteors.filter(x => x !== m); crash(m); if (state !== 'play') break; }
    }
  }
  shake = Math.max(0, shake - dt * 3); flash = Math.max(0, flash - dt * 3); bombFlash = Math.max(0, bombFlash - dt * 2);
  for (const b of beams) b.t += dt / .28;
  beams = beams.filter(b => b.t < 1);
  for (const e of embers) { e.t += dt / e.life; e.x += e.vx * dt; e.y += e.vy * dt; if (e.hot) e.vy += 300 * dt; }
  embers = embers.filter(e => e.t < 1);
  for (const d of debris) { d.t += dt / 1.1; d.vy += 600 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.spin * dt; }
  debris = debris.filter(d => d.t < 1 && d.y < H);
  for (const s2 of smokes) { s2.t += dt / s2.life; s2.y += s2.vy * dt; s2.r += R * .9 * dt; }
  smokes = smokes.filter(s2 => s2.t < 1);
  for (const r of rings) r.t += dt / .45;
  rings = rings.filter(r => r.t < 1);
  for (const l of lights) l.t += dt / .35;
  lights = lights.filter(l => l.t < 1);
  for (const c of craters) c.t += dt / 5;
  craters = craters.filter(c => c.t < 1);
  if (freeze <= 0) for (const m of meteors) m.rot += m.spin * dt;
  if (banner && (banner.t += dt / 2.2) >= 1) banner = null;
  for (const l of labels) l.t += dt / 1.1;
  labels = labels.filter(l => l.t < 1);
}
// 和弦记号：根音字母大；根音的升降号缩小放在右上角；后缀小一号；括号里的变化音另起一行。
// 升降号用音乐字体（Noto Music），比普通字体的 ♭ ♯ 更规范、更小巧。
const TEXT = "Georgia, 'Times New Roman', serif", MUSIC = "'Noto Music', Georgia, serif";
function runs(str, size, dy = 0) {        // 把一段文字拆开：♭ ♯ 用音乐字体并略微抬高
  return [...str].map(ch => /[♭♯𝄫𝄪]/.test(ch) ? {t: ch, font: `400 ${size * .82}px ${MUSIC}`, dy: dy - size * .18} : {t: ch, font: `500 ${size}px ${TEXT}`, dy});
}
function drawRuns(list, x, y, maxW) {
  let w = 0;
  for (const r of list) { g.font = r.font; r.w = g.measureText(r.t).width; w += r.w; }
  const k = Math.min(1, maxW / w);
  g.save(); g.translate(x, y); g.scale(k, k); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  let at = -w / 2;
  for (const r of list) { g.font = r.font; g.fillText(r.t, at, r.dy); at += r.w; }
  g.restore();
}
function drawLabel(chord, x, y, size, ink = '#412402') {
  const i = chord.suffix.indexOf('('), head = i < 0 ? chord.suffix : chord.suffix.slice(0, i), tail = i < 0 ? '' : chord.suffix.slice(i);
  const letter = chord.root[0], acc = chord.root.slice(1);
  const line = [{t: letter, font: `500 ${size}px ${TEXT}`, dy: 0}];
  if (acc) line.push({t: acc, font: `400 ${size * .5}px ${MUSIC}`, dy: -size * .42});   // 右上角的小升降号
  line.push(...runs(head, size * .66));
  g.fillStyle = ink;
  const base = y + size * .34 - (tail ? size * .3 : 0);
  drawRuns(line, x, base, size * 1.95);
  if (tail) drawRuns(runs(tail, size * .5), x, y + size * .62, size * 1.85);
}
const glowAt = (x, y, r, rgb, a) => {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
};
// 陨石（火流星）：琥珀色光晕 + 发光的头 + 奶油色核心，记号写在核心上（深棕色衬线字）；身后拖一条细长的光迹。
// 越接近地面，头部越偏红；冻结时变成冰蓝色，光迹熄灭。
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = c => `${c[0]},${c[1]},${c[2]}`;
function drawMeteor(m, now) {
  const {x, y} = m, danger = Math.max(0, Math.min(1, (y - ground * .5) / (ground * .5)));
  const ice = freeze > 0;
  const body = ice ? [181, 212, 244] : mix([250, 199, 117], [240, 149, 123], danger);     // 琥珀 → 珊瑚红
  const halo = ice ? [133, 183, 235] : mix([239, 159, 39], [226, 75, 74], danger);
  const core = ice ? [230, 241, 251] : mix([250, 238, 218], [252, 235, 235], danger);
  g.globalCompositeOperation = 'lighter';
  if (!ice) {
    // 光迹：外层宽而淡，内层窄而亮，越往上越细越淡
    for (const [w, len, a, c] of [[R * .75, R * 5.2, .16 + danger * .08, body], [R * .38, R * 4, .3 + danger * .1, core]]) {
      const tail = g.createLinearGradient(x, y - len, x, y);
      tail.addColorStop(0, `rgba(${rgb(c)},0)`); tail.addColorStop(1, `rgba(${rgb(c)},${a})`);
      g.fillStyle = tail; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * .25, y - len); g.lineTo(x + w * .25, y - len); g.lineTo(x + w, y); g.fill();
    }
  }
  glowAt(x, y, R * 1.7, rgb(halo), .38 + danger * .2);
  g.globalCompositeOperation = 'source-over';
  // 头部：边缘柔和的发光球
  const ball = g.createRadialGradient(x, y, R * .6, x, y, R * .98);
  ball.addColorStop(0, `rgb(${rgb(body)})`); ball.addColorStop(.8, `rgba(${rgb(body)},.95)`); ball.addColorStop(1, `rgba(${rgb(body)},0)`);
  g.fillStyle = ball; g.beginPath(); g.arc(x, y, R * .98, 0, 7); g.fill();
  g.fillStyle = `rgb(${rgb(core)})`; g.beginPath(); g.arc(x, y + R * .03, R * .7, 0, 7); g.fill();
  if (danger > .6 && !ice && !CALM) { g.strokeStyle = `rgba(226,75,74,${.45 + .45 * Math.sin(now / 90)})`; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, R * 1.02, 0, 7); g.stroke(); }
  drawLabel(m.chord, x, y + R * .03, R * .6, ice ? '#042C53' : danger > .6 ? '#501313' : '#412402');
}
function drawLaser(b) {
  // 激光：外层宽光晕 + 青色光束 + 白色内核，起点有炮口闪光，末端有命中闪光；出现后很快变细消失
  const k = 1 - b.t, w = (b.t < .15 ? 1 : k) * R * .14, f = b.from;
  g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (const [width, color] of [[w * 9, `rgba(80,200,255,${.12 * k})`], [w * 4, `rgba(90,220,255,${.45 * k})`], [w * 1.6, `rgba(200,245,255,${.9 * k})`], [w * .6, `rgba(255,255,255,${k})`]]) {
    g.strokeStyle = color; g.lineWidth = Math.max(.5, width);
    g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(b.x + (Math.random() - .5) * 2, b.y + (Math.random() - .5) * 2); g.stroke();
  }
  glowAt(f.x, f.y, R * 1.4 * k + 4, '150,230,255', .9 * k);
  glowAt(b.x, b.y, R * 2 * k + 4, '220,245,255', .8 * k);
  g.globalCompositeOperation = 'source-over';
}
// 炮台：仿舰载激光武器——梯形底座、两侧支架、可转动的方形光学头，前端一块大透镜
function drawTurret() {
  const px = gun.x, py = gun.y - 62;
  g.fillStyle = '#20263f'; g.beginPath(); g.moveTo(px - 32, py + 22); g.lineTo(px - 17, py + 2); g.lineTo(px + 17, py + 2); g.lineTo(px + 32, py + 22); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(px - 17, py + 2, 34, 1.5);
  g.fillStyle = '#343c5e'; g.fillRect(px - 19, py - 10, 5, 14); g.fillRect(px + 14, py - 10, 5, 14);
  g.save(); g.translate(px, py); g.rotate(turret);
  const head = g.createLinearGradient(0, -12, 0, 12);
  head.addColorStop(0, '#d9deea'); head.addColorStop(.5, '#a9b1c6'); head.addColorStop(1, '#6d7590');
  g.fillStyle = head; g.beginPath(); box(-13, -12, 40, 24, 4); g.fill();
  g.strokeStyle = 'rgba(30,36,60,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(4, -12); g.lineTo(4, 12); g.stroke();
  g.fillStyle = '#5c6480'; g.fillRect(-9, -8, 9, 4); g.fillRect(-9, 3, 9, 4);
  g.fillStyle = '#0b1328'; g.beginPath(); g.arc(27, 0, 10, -Math.PI / 2, Math.PI / 2); g.fill();
  g.fillStyle = '#121c3a'; g.beginPath(); g.arc(23, 0, 8.5, 0, 7); g.fill();
  g.strokeStyle = '#7c86a6'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = locked.length ? '#bff3ff' : '#3f8fb8'; g.beginPath(); g.arc(23, 0, 3.5, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(20.5, -3, 1.6, 0, 7); g.fill();
  g.restore();
  g.fillStyle = '#2b3352'; g.beginPath(); g.arc(px, py, 5, 0, 7); g.fill();
  if (locked.length && !CALM) { g.globalCompositeOperation = 'lighter'; const mz = muzzle(); glowAt(mz.x, mz.y, 16, '120,220,255', .75); g.globalCompositeOperation = 'source-over'; }
}
function draw(now) {
  g.save();
  if (shake) g.translate((Math.random() - .5) * shake * 8, (Math.random() - .5) * shake * 4);
  if (bg) g.drawImage(bg, 0, 0, W, H);
  // 会闪的亮星
  for (const [sx, sy, ph, sz] of stars) {
    const a = CALM ? .7 : .45 + .45 * Math.sin(now / 700 + ph);
    g.globalAlpha = a; g.fillStyle = '#fff'; g.beginPath(); g.arc(sx * W, sy * ground, sz, 0, 7); g.fill();
    if (sz > 1.3) { g.fillRect(sx * W - sz * 3, sy * ground - .3, sz * 6, .6); g.fillRect(sx * W - .3, sy * ground - sz * 3, .6, sz * 6); }
  }
  g.globalAlpha = 1;
  // 陨石越近，越把下方的城市照亮
  g.globalCompositeOperation = 'lighter';
  for (const m of meteors) { const k = Math.max(0, (m.y - ground * .35) / (ground * .65)); if (k > 0) glowAt(m.x, ground, R * (2 + k * 4), freeze > 0 ? '133,183,235' : '239,140,60', .28 * k * k); }
  g.globalCompositeOperation = 'source-over';
  // 地上发光的陨石坑
  for (const c of craters) {
    g.globalCompositeOperation = 'lighter'; glowAt(c.x, ground, R * 1.6, '255,110,50', .55 * (1 - c.t)); g.globalCompositeOperation = 'source-over';
    g.fillStyle = `rgba(10,6,6,${.8 * (1 - c.t * .6)})`; g.beginPath(); g.ellipse(c.x, ground + 2, R * .9, R * .22, 0, 0, 7); g.fill();
  }
  // 火焰尾巴（在陨石后面）
  g.globalCompositeOperation = 'lighter';
  for (const e of embers) if (e.trail) {
    const k = 1 - e.t, r = e.size * (.4 + k * .6);
    const gr = g.createRadialGradient(e.x, e.y, 0, e.x, e.y, r);
    gr.addColorStop(0, `rgba(255,${200 + 55 * k | 0},${140 + 90 * k | 0},${.35 * k})`); gr.addColorStop(1, 'rgba(255,90,30,0)');
    g.fillStyle = gr; g.fillRect(e.x - r, e.y - r, r * 2, r * 2);
  }
  g.globalCompositeOperation = 'source-over';
  for (const s2 of smokes) { g.globalAlpha = .28 * (1 - s2.t); g.fillStyle = '#7b7f99'; g.beginPath(); g.arc(s2.x, s2.y, s2.r, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  // 探照灯：音完全对上的陨石被照亮
  for (const m of locked) {
    const o = muzzle(), a = Math.atan2(m.y - o.y, m.x - o.x), w = R * 1.15;
    const light = g.createLinearGradient(o.x, o.y, m.x, m.y); light.addColorStop(0, 'rgba(200,240,255,.04)'); light.addColorStop(1, 'rgba(200,240,255,.3)');
    g.globalCompositeOperation = 'lighter'; g.fillStyle = light; g.beginPath(); g.moveTo(o.x, o.y);
    g.lineTo(m.x + Math.cos(a + Math.PI / 2) * w, m.y + Math.sin(a + Math.PI / 2) * w); g.lineTo(m.x - Math.cos(a + Math.PI / 2) * w, m.y - Math.sin(a + Math.PI / 2) * w); g.fill();
    glowAt(m.x, m.y, R * 1.8, '200,240,255', .35); g.globalCompositeOperation = 'source-over';
  }
  // 被推上去的陨石：下方几道淡淡的上冲线 + 一道弧形气浪
  g.globalCompositeOperation = 'lighter';
  for (const m of meteors) if (m.push) {
    const a = 1 - m.push.t;
    g.strokeStyle = `rgba(255,236,210,${.45 * a})`; g.lineWidth = 2;
    g.beginPath(); g.arc(m.x, m.y + R * .6, R * 1.1, Math.PI * .15, Math.PI * .85); g.stroke();
    g.lineWidth = 1.5;
    for (const dx of [-.5, 0, .5]) { g.beginPath(); g.moveTo(m.x + dx * R, m.y + R * 1.1); g.lineTo(m.x + dx * R, m.y + R * (1.1 + 1.4 * a)); g.stroke(); }
  }
  g.globalCompositeOperation = 'source-over';
  for (const m of meteors) drawMeteor(m, now);
  for (const m of locked) { g.strokeStyle = '#e8fbff'; g.lineWidth = 2.5; g.beginPath(); g.arc(m.x, m.y, R + 6 + Math.sin(now / 120) * 2, 0, 7); g.stroke(); }
  for (const d of debris) {
    g.save(); g.translate(d.x, d.y); g.rotate(d.rot); g.globalAlpha = 1 - d.t;
    g.fillStyle = '#4b3c33'; g.beginPath(); g.moveTo(-d.size, -d.size * .6); g.lineTo(d.size * .8, -d.size); g.lineTo(d.size, d.size * .7); g.lineTo(-d.size * .6, d.size); g.closePath(); g.fill();
    g.fillStyle = `rgba(255,150,60,${.6 * (1 - d.t)})`; g.fillRect(-d.size * .3, -d.size * .3, d.size * .6, d.size * .6);
    g.restore();
  }
  g.globalAlpha = 1;
  drawTurret();
  for (const b of beams) drawLaser(b);
  g.globalCompositeOperation = 'lighter';
  for (const l of lights) glowAt(l.x, l.y, l.r * (.6 + l.t * .6), l.color, .7 * (1 - l.t));
  for (const r of rings) { g.strokeStyle = `rgba(255,235,200,${.6 * (1 - r.t)})`; g.lineWidth = 3 * (1 - r.t) + .5; g.beginPath(); g.arc(r.x, r.y, r.r + (r.max - r.r) * Math.sqrt(r.t), 0, 7); g.stroke(); }
  for (const e of embers) if (e.hot) { const k = 1 - e.t; g.fillStyle = `rgba(255,${180 + 75 * k | 0},${90 + 120 * k | 0},${k})`; g.beginPath(); g.arc(e.x, e.y, e.size * k + .5, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  for (const l of labels) { g.globalAlpha = 1 - l.t; g.fillStyle = l.color || '#ffe08a'; g.font = `700 ${R * .55}px Georgia, serif`; g.textAlign = 'center'; g.fillText(l.text, l.x, l.y - R - l.t * 40); }
  g.globalAlpha = 1;
  if (banner) {
    // 波次、冻结等大字放在顶部，细一点、不描粗边，免得挡住陨石
    const {big, small, t} = banner, size = Math.min(W * .075, 30), y0 = 104;
    g.globalAlpha = t > .75 ? (1 - t) * 4 : Math.min(1, t * 8);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 12;
    g.font = `600 ${size}px -apple-system, 'PingFang SC', sans-serif`; g.fillStyle = banner.color || '#FAC775'; g.fillText(big, W / 2, y0);
    if (small) { g.font = `400 ${Math.max(13, size * .48)}px -apple-system, 'PingFang SC', sans-serif`; g.fillStyle = 'rgba(240,244,255,.85)'; g.fillText(small, W / 2, y0 + size * .9); }
    g.shadowBlur = 0; g.globalAlpha = 1;
  }
  // 冻结：四周结霜一样的冷色暗角
  if (freeze > 0) {
    const a = Math.min(1, freeze * 2);
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75);
    v.addColorStop(0, 'rgba(160,220,255,0)'); v.addColorStop(1, `rgba(160,220,255,${.35 * a})`);
    g.fillStyle = v; g.fillRect(0, 0, W, H);
  }
  if (veil) g.drawImage(veil, 0, 0, W, H);
  if (bombFlash && !CALM) { g.globalAlpha = bombFlash * .7; g.fillStyle = '#fff6e8'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  if (flash) { const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .25, W / 2, H / 2, Math.max(W, H) * .7); v.addColorStop(0, 'rgba(255,60,80,0)'); v.addColorStop(1, `rgba(255,60,80,${.5 * flash})`); g.fillStyle = v; g.fillRect(0, 0, W, H); }
  g.restore();
}
let last = performance.now();
function frame(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; update(dt); draw(now); requestAnimationFrame(frame); }

/* ---------- 电钢琴（同时按下的键 = 选的音，踩延音踏板 = 发射） ---------- */
const midi = {access: null, held: new Set(), fresh: true, pedal: false};
const inputs = () => midi.access ? [...midi.access.inputs.values()].filter(i => i.state !== 'disconnected') : [];
function showMidi() {
  const list = inputs(), on = list.length > 0;
  $('midiHud').hidden = !on;
  $('midiBtn').hidden = !!midi.access;
  $('midiText').textContent = on ? `电钢琴已连接（${list.map(i => i.name || 'MIDI').join('、')}）：同时按下的键就是选的音，踩延音踏板发射。` : midi.access ? '没有找到电钢琴，接上后会自动连接。' : '也可以用电钢琴（MIDI 键盘）弹。';
}
function onMidi({data}) {
  const [st, note, val] = data, type = st & 0xf0;
  if (type === 0xb0 && note === 67) { if (val >= 64) useFreeze(); return; }          // 左踏板（弱音踏板）：冻结弹
  if (type === 0xb0 && note === 64) { const down = val >= 64; if (down && !midi.pedal) fire(); midi.pedal = down; return; }
  if (type === 0x80 || (type === 0x90 && val === 0)) { midi.held.delete(note); if (!midi.held.size) midi.fresh = true; return; }
  if (type !== 0x90 || state !== 'play') return;
  if (midi.fresh) { picked.clear(); midi.fresh = false; }
  midi.held.add(note);
  let m = note; while (m < 57) m += 12; while (m > 87) m -= 12; tone(m);
  picked.add((octaves === 2 && note % 24 >= 12 ? 72 : 60) + note % 12);
  showPicked();
}
function connectMidi() {
  navigator.requestMIDIAccess?.().then(a => { midi.access = a; const hook = () => { inputs().forEach(i => { i.onmidimessage = onMidi; }); showMidi(); }; a.onstatechange = hook; hook(); })
    .catch(() => { $('midiText').textContent = '浏览器没有允许连接电钢琴。'; });
}
if (navigator.requestMIDIAccess) {
  $('midiBox').hidden = false; showMidi();
  $('midiBtn').onclick = connectMidi;
  navigator.permissions?.query({name: 'midi'}).then(p => { if (p.state === 'granted') connectMidi(); }).catch(() => {});
}

/* ---------- 其他操作 ---------- */
function pause() { if (state === 'play') { state = 'pause'; show('paused'); } }
$('pauseBtn').onclick = pause;
$('resume').onclick = () => { startAudio(); show(''); state = 'play'; };
$('fire').onclick = fire;
$('freezeBtn').onclick = useFreeze;
$('bombBtn').onclick = useBomb;
$('clear').onclick = clearKeys;
$('go').onclick = $('again').onclick = newGame;
$('quit').onclick = $('overMap').onclick = () => { state = 'menu'; meteors = []; banner = null; clearKeys(); $('best').textContent = save.top.length ? `最高纪录 ${save.top[0].score} 个` : ''; show('home'); };
addEventListener('keydown', e => {
  if (e.key === 'Enter' && state === 'play') { e.preventDefault(); fire(); }
  if (e.key === 'Escape') pause();
  if (state === 'play' && (e.key === 'f' || e.key === 'F')) useFreeze();
  if (state === 'play' && (e.key === 'b' || e.key === 'B')) useBomb();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('best').textContent = save.top.length ? `最高纪录 ${save.top[0].score} 个` : '';
if (!(save.start >= 0 && save.start <= 5)) save.start = 0;
$('starts').replaceChildren(...STARTS.map(([name, i]) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', save.start === i);
  b.onclick = () => { save.start = i; store(); [...$('starts').children].forEach((c, j) => c.setAttribute('aria-pressed', j === i)); };
  return b;
}));
new ResizeObserver(() => { buildKeys(); layout(); }).observe(document.querySelector('.game'));
document.fonts?.load("20px 'Noto Music'", '♭♯').catch(() => {});
buildKeys(); layout();
requestAnimationFrame(frame);
}
