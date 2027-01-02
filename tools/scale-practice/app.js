/* 音阶练习 · 页面。
   上面的滑块切换练习和教师模式（?for=teacher），选项是同一套，教师模式把它变成链接；
   带 keys= 的链接是老师布置的：打开直接就是练习页，学生可以改速度、一拍几个音，开关节拍器。
   电钢琴、屏幕琴键、节拍器、成绩在 ../shared/kit.js。 */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), S = Scales, K = PracticeKit, R = RemotePiano;
  const CHOICES = {
    hands: {r: '右手', l: '左手', p: '双手同向', c: '双手反向'},
    octaves: {1: '1 个八度', 2: '2 个', 3: '3 个', 4: '4 个'},
    dir: {u: '上行', d: '下行', ud: '上下行'},
    beats: {'4/1': '四拍一音', '3/1': '三拍一音', '2/1': '两拍一音', '1/1': '一拍一音', '1/2': '一拍两音', '1/3': '一拍三音', '1/4': '一拍四音'},   // 几拍 / 几个音
    rhythm: {beat: '跟准节拍', free: '自由速度'},                 // 自由速度：没有节拍器，按顺序弹对就行
    meter: {0: '不分强弱', 2: '2/4', 3: '3/4', 4: '4/4', 6: '6/8'},
    show: {key: '调号', acc: '临时记号', both: '都显示'},
    sound: {off: '关', on: '开'},                                // 声音：弹的音用网站的钢琴采样发出来
    goal: {each: '按顺序过一遍', check: '随机抽查'},                // 教师模式：怎样算完成
    times: {1: '1 遍', 2: '2 遍', 3: '3 遍', 5: '5 遍', 10: '10 遍'}   // 弹错过的调要连对几遍；只有一个调时，就是这个调连对几遍
  };
  // 滑块上写短的，长的给读屏和谱子上方用
  const SHORT = {
    meter: {0: '无'},
    hands: {p: '同向', c: '反向'}, goal: {each: '逐个练'}, octaves: {1: '1', 2: '2', 3: '3', 4: '4'}, rhythm: {beat: '跟节拍器'},
    beats: {'4/1': '1/4', '3/1': '1/3', '2/1': '1/2', '1/1': '1', '1/2': '2', '1/3': '3', '1/4': '4'}, times: {1: '1', 2: '2', 3: '3', 5: '5', 10: '10'}
  };
  const GROUPS = {大小调: ['major', 'natural', 'harmonic', 'melodic', 'jazz'], 布鲁斯: ['blues', 'majorBlues'], 调式: ['dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian']};
  const OUTWARD = {u: '向外', d: '向内', ud: '往返'};     // 双手反向时的方向
  const BAR = {0: 0, 2: 2, 3: 3, 4: 4, 6: 2};             // 一小节几拍；6/8 是两个大拍
  const STREAK = 7, SPEEDS = 'sheen.scaleSpeeds';

  /* ---------- 设置 ---------- */
  const set = {keys: [0], types: ['major'], hands: 'r', octaves: '1', dir: 'ud', bpm: 80, beats: '2/1', rhythm: 'beat', meter: '0', show: 'key', sound: 'off', goal: 'each', times: '3', pass: STREAK};
  const query = new URLSearchParams(location.search), locked = query.has('keys'), STORE = 'sheen.scalePractice';
  let teacher = !locked && query.get('for') === 'teacher';
  const fromTask = locked && Boolean(K.task.page);
  const clean = from => {
    const many = (value, ok) => [...new Set(String(value).split(','))].filter(ok);
    const keys = many(from.keys, k => /^\d+$/.test(k) && k < 12).map(Number).sort((a, b) => a - b), types = many(from.types, t => Object.hasOwn(S.TYPES, t));
    if (from.rhythm === 'rubato') from = {...from, rhythm: 'free'};      // 以前的链接
    if (keys.length) set.keys = keys;
    if (types.length) set.types = types;
    for (const name of Object.keys(CHOICES)) if (Object.hasOwn(CHOICES[name], from[name])) set[name] = String(from[name]);
    if (from.bpm >= 30 && from.bpm <= 200) set.bpm = Math.round(from.bpm);
    if (from.pass >= 1 && from.pass <= 50) set.pass = Math.round(from.pass);
    if (set.hands === 'c' && set.octaves > 2) set.octaves = '2';
  };
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { /* 用默认设置 */ }
  clean(locked ? {sound: stored.sound, goal: 'check', ...Object.fromEntries(query)} : stored);
  // 老师布置的要求。学生可以放慢、改一拍几个音、关掉节拍器，但要达到要求才勾选任务
  const asked = {...set};
  const enough = () => !locked || asked.rhythm === 'free' || !free() && set.bpm * pace(set.beats) >= asked.bpm * pace(asked.beats) - .01;
  // 每个老师链接记住学生上次的速度，下次接着练（只留最近 30 个）
  let speeds = {};
  try { speeds = JSON.parse(localStorage.getItem(SPEEDS)) || {}; } catch { /* 没有记录 */ }
  if (locked && speeds[location.search]) clean(speeds[location.search]);
  function store() {
    try {
      localStorage.setItem(STORE, JSON.stringify(locked ? {...stored, sound: set.sound} : set));
      if (!locked) return;
      delete speeds[location.search]; speeds[location.search] = {bpm: set.bpm, beats: set.beats};
      localStorage.setItem(SPEEDS, JSON.stringify(Object.fromEntries(Object.entries(speeds).slice(-30))));
    } catch { /* 不保存 */ }
  }

  const dirText = d => (set.hands === 'c' ? OUTWARD : CHOICES.dir)[d];
  const free = () => set.rhythm === 'free';
  const beatSign = () => set.meter === '6' ? '♩.' : '♩';
  const handText = () => `${CHOICES.hands[set.hands]} · ${set.octaves} 个八度 · ${dirText(set.dir)}`;
  function titleText() {
    const names = set.types.map(t => S.TYPES[t].name).join('、');
    if (set.keys.length === 12) return `12 个${names}`;
    return set.keys.length === 1 && set.types.length === 1 ? S.title(set.types[0], set.keys[0]) : `${set.keys.map(pc => S.pretty(S.tonicName(set.types[0], pc))).join(' ')} ${names}`;
  }
  // 这次要练的所有音阶
  const combos = () => set.types.flatMap(type => set.keys.map(pc => ({type, pc})));
  const goal = () => Math.max(1, Math.min(set.pass, combos().length));
  // 只有一个音阶时，抽查没有意义
  const byCheck = () => set.goal === 'check' && (locked || teacher && combos().length > 1);
  const askedText = () => `${beatSign()} = ${asked.bpm} · ${CHOICES.beats[asked.beats]}`;
  const goalText = (check = byCheck()) => !check ? `${combos().length > 1 ? '弹错的调' : ''}连对 ${set.times} 遍` : goal() > 1 ? `随机抽查，连续 ${goal()} 个全部弹对` : '随机抽查弹对';
  // full：完整的说法，和按钮上的字不一样时给读屏用
  function chip(label, on, act, full = label) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', on);
    if (full !== label) b.setAttribute('aria-label', full);
    b.addEventListener('click', () => { act(); if (set.hands === 'c' && set.octaves > 2) set.octaves = '2'; store(); drawSetup(); });
    return b;
  }
  const pace = beats => { const [a, b] = beats.split('/'); return b / a; };      // 每拍几个音
  const flip = (list, value) => list.includes(value) ? (list.length > 1 ? list.filter(x => x !== value) : list) : [...list, value];
  // 滑块：白色的那一块滑到选中的按钮下面
  function thumbs() {
    for (const seg of document.querySelectorAll('.seg')) {
      if (seg.style.getPropertyValue('--w')) seg.classList.add('placed');
      const on = seg.querySelector('[aria-pressed=true]');
      if (!on?.offsetWidth) continue;
      seg.style.setProperty('--x', on.offsetLeft + 'px'); seg.style.setProperty('--w', on.offsetWidth + 'px');
    }
  }
  const both = () => set.hands === 'p' || set.hands === 'c', lastHands = {one: 'r', two: 'p'};      // 单手、双手各自上次选的
  // 教师模式：网址点一下就打开，看到的和学生一样
  function drawLink() {
    if (!teacher) return;
    const url = combos().length ? assignment() : '';
    $('link').textContent = url.replace(/^https?:\/\//, '') || '请选主音';
    if (url) $('link').href = url; else $('link').removeAttribute('href');
  }
  function drawSetup() {
    const focus = document.activeElement?.closest?.('[data-set], #mode'), index = focus ? [...focus.querySelectorAll('button')].indexOf(document.activeElement) : -1;
    const box = name => document.querySelector(`[data-set=${name}]`), row = (name, on) => { box(name).closest('.row').hidden = !on; };
    $('mode').replaceChildren(...['练习', '教师模式'].map((name, i) => chip(name, teacher === Boolean(i), () => { teacher = Boolean(i); history.replaceState(null, '', teacher ? '?for=teacher' : location.pathname); })));
    // 主音：一个八度的小键盘
    const spellings = pc => [...new Set(set.types.map(t => S.pretty(S.tonicName(t, pc))))];
    let white = 0;
    box('keys').replaceChildren(...Array.from({length: 12}, (_, pc) => {
      const names = spellings(pc), b = chip(names.join('\n'), set.keys.includes(pc), () => { set.keys = (set.keys.includes(pc) ? set.keys.filter(k => k !== pc) : [...set.keys, pc]).sort((a, b) => a - b); }, names.join(' / '));
      b.className = S.black(pc) ? 'black' : 'white'; b.style.setProperty('--n', S.black(pc) ? white : white++);
      return b;
    }));
    const all = set.keys.length === 12;
    $('allKeys').textContent = all ? '取消全选' : '全选';
    box('types').replaceChildren(...Object.entries(GROUPS).flatMap(([name, list]) => {
      const label = document.createElement('span'), group = document.createElement('div');
      label.textContent = name;
      group.append(...list.map(id => chip(S.TYPES[id].name, set.types.includes(id), () => { const next = flip(set.types, id); set.types = Object.keys(S.TYPES).filter(x => next.includes(x)); })));
      return [label, group];
    }));
    lastHands[both() ? 'two' : 'one'] = set.hands;
    box('count').replaceChildren(chip('单手', !both(), () => { set.hands = lastHands.one; }), chip('双手', both(), () => { set.hands = lastHands.two; }));
    for (const name of Object.keys(CHOICES)) box(name).replaceChildren(...Object.entries(CHOICES[name])
      .filter(([id]) => !(name === 'octaves' && set.hands === 'c' && id > 2) && (name !== 'hands' || (id === 'p' || id === 'c') === both()))
      .sort(([x], [y]) => name === 'beats' ? pace(x) - pace(y) : 0)
      .map(([id, label]) => chip(name === 'dir' ? dirText(id) : SHORT[name]?.[id] || label, set[name] === id, () => {
        set[name] = id; if (name === 'sound') wakeSound();
        if (name === 'meter' && id === '6' && pace(set.beats) % 3) set.beats = '1/3';      // 6/8 一个大拍里是三个八分音符
      }, name === 'dir' ? undefined : label)));
    const total = combos().length;
    box('pass').replaceChildren(...[3, 5, 7, 10, 12, 20].filter(n => n < total).concat(total).map(n => chip(String(n), goal() === n, () => { set.pass = n; })));
    $('bpm').closest('.row').hidden = free(); row('beats', !free()); row('meter', !free()); $('beatSign').textContent = beatSign();
    box('goal').hidden = !teacher || total < 2; row('pass', byCheck()); row('times', !byCheck()); $('timesLabel').textContent = total > 1 ? '弹错的调连对' : '连续对'; $('timesUnit').textContent = total > 1 ? '遍' : '遍通过';
    $('bpm').value = set.bpm;
    // 底部：练习是开始，教师模式是链接
    $('summary').textContent = !total ? '请选主音' : total === 1 ? titleText() : `${total} 个音阶`;
    $('summary').hidden = $('more').hidden = $('startPractice').hidden = teacher;
    $('startPractice').disabled = $('copy').disabled = !total;
    $('startCheck').hidden = teacher || total < 2 && !(locked && set.goal === 'check');
    $('link').hidden = $('copy').hidden = $('note').hidden = !teacher;
    $('midi').classList.toggle('off', teacher); showMidi();
    drawLink(); drawControls();
    if (focus && index >= 0) focus.querySelectorAll('button')[index]?.focus();
    thumbs();
  }
  // 练习页上的：一拍几个音、速度、节拍器和声音的开关
  $('beatsNow').replaceChildren(...Object.entries(CHOICES.beats).sort(([x], [y]) => pace(x) - pace(y)).map(([id, label]) => new Option(label, id)));
  const fitSpeed = () => { $('speedNow').style.width = Math.max(2, $('speedNow').value.length) + 'ch'; };
  function drawControls() {
    for (const e of document.querySelectorAll('.pace')) e.hidden = free();
    $('beatsNow').value = set.beats; $('speedNow').value = set.bpm; fitSpeed(); $('signNow').textContent = beatSign();
    $('swing').setAttribute('aria-checked', !free());
    $('scaleMeta').textContent = handText() + (!free() && set.meter > 0 ? ' · ' + CHOICES.meter[set.meter] : '');
    // 改得比老师的要求低时，才写出老师的要求
    $('askedNow').textContent = enough() ? '' : '老师要求 ' + askedText(); $('goalNow').textContent = locked ? goalText(mode === 'check') : '';
    $('soundToggle').setAttribute('aria-pressed', set.sound === 'on');
  }
  // 太大太小就用最接近的；没填就不变。只改数字，不重画按钮：输完速度直接去点别的按钮时，那一下才不会落空
  const setBpm = v => { if (v > 0) set.bpm = Math.max(30, Math.min(200, Math.round(v))); store(); $('bpm').value = set.bpm; drawLink(); drawControls(); };
  $('bpm').addEventListener('change', e => setBpm(Number(e.target.value)));
  $('slower').addEventListener('click', () => setBpm(Math.max(30, set.bpm - 5)));
  $('faster').addEventListener('click', () => setBpm(Math.min(200, set.bpm + 5)));
  $('allKeys').addEventListener('click', () => { set.keys = set.keys.length === 12 ? [] : [...Array(12).keys()]; store(); drawSetup(); });
  $('morePanel').addEventListener('toggle', thumbs); addEventListener('resize', thumbs); document.fonts?.ready.then(thumbs);

  /* ---------- 教师模式：选好就有链接，不用账号 ---------- */
  function assignment() {
    const pace = free() ? {} : {bpm: set.bpm, beats: set.beats, ...(set.meter > 0 ? {meter: set.meter} : {})}, last = byCheck() ? {goal: 'check', pass: goal()} : {goal: 'each', times: set.times};
    const all = {keys: set.keys, types: set.types, hands: set.hands, octaves: set.octaves, dir: set.dir, rhythm: set.rhythm, ...pace, ...last, ...(set.show === 'key' ? {} : {show: set.show})};
    return location.origin + location.pathname + '?' + Object.entries(all).map(([k, v]) => `${k}=${v}`).join('&');
  }
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(assignment()); $('copy').textContent = '已复制'; }
    catch { prompt('复制这个链接', assignment()); }
    setTimeout(() => { $('copy').textContent = '复制链接'; }, 2000);
  });

  /* ---------- 指法速查 ---------- */
  let shown = 'major';
  function drawFingers() {
    const flat = Object.keys(S.TYPES).map(type => { const b = chip(S.TYPES[type].name, type === shown, () => {}); b.onclick = () => { shown = type; drawFingers(); $('fingers').scrollTop = 0; $('fingerTypes').querySelector('[aria-pressed=true]').focus(); }; return b; });
    $('fingerTypes').replaceChildren(...flat); const on = flat.find(b => b.getAttribute('aria-pressed') === 'true'); $('fingerTypes').scrollLeft = on.offsetLeft - 60;
    let thumb = false;
    const cell = (tag, text, cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
    $('charts').replaceChildren(...Array.from({length: 12}, (_, pc) => {
      const table = document.createElement('table'), hands = S.build({type: shown, pc, hands: 'p', octaves: 1, dir: 'u'});
      const row = (name, cells) => { const tr = document.createElement('tr'); tr.append(cell('th', name), ...cells); return tr; };
      const digits = hand => [...hands[hand].map(n => { const red = n.finger === 1 && S.black(n.midi); thumb ||= red; return cell('td', n.finger, red ? 'thumb' : ''); }), cell('td', S.cycle(shown, pc, hand)[0], 'more')];
      table.append(cell('caption', S.title(shown, pc)), row('', [...hands.r.map(n => cell('td', S.pretty(n.letter + n.acc), 'name')), cell('td', '')]), row('右', digits('r')), row('左', digits('l')));
      return table;
    }));
    $('fingerNote').textContent = ['蓝色：继续弹下一个八度时，主音用几指。', thumb ? '红色：大拇指在黑键上。' : '', S.TYPES[shown].down ? '下行和自然小调一样。' : ''].join('');
  }
  $('openFingers').addEventListener('click', () => { shown = set.types[0]; $('fingers').showModal(); drawFingers(); $('fingers').scrollTop = 0; });
  $('closeFingers').addEventListener('click', () => $('fingers').close());
  $('fingers').addEventListener('click', e => { if (e.target === $('fingers')) $('fingers').close(); });      // 点弹窗外面也关

  /* ---------- 电钢琴、屏幕琴键、声音、节拍器 ---------- */
  // 点屏幕、按电脑键盘时一定出声；接电钢琴时，由学生决定要不要电脑出声
  const loadSound = () => { K.wake(); PianoSound.load(K.audio); };
  function wakeSound() { if (set.sound === 'on' || !piano.on) loadSound(); else PianoSound.silence(); }
  const piano = K.piano({
    raw(data, how) {
      if (how !== 'midi') loadSound();
      // 琴声只从接着琴的电脑出：隔着网传到手机或 iPad 再发声太慢（经服务器转发时单程约 0.1 秒）
      if (K.audio && (how !== 'midi' || !R.receiving && set.sound === 'on')) PianoSound.play(data);
    },
    press: played, release: () => drawKeysDown(),
    settings(from) {
      if (!locked && !run) clean({...from, show: set.show, sound: set.sound});
      store(); drawSetup();
    },
    change(moved) { showMidi(); if (moved && run) { follow = false; begin(run.combo); } }        // 中途插上或拔掉电钢琴
  });
  let explain = false;                  // 按过「连接电钢琴」才说怎么连
  function showMidi() {
    $('midi').classList.toggle('on', piano.steady); R.ready(piano.on);
    $('midi').lastElementChild.textContent = piano.label;
    const hint = explain || R.receiving ? piano.hint : '';
    $('midiHint').textContent = hint; $('midiHint').hidden = !hint || teacher;
    $('soundToggle').hidden = !piano.on || R.receiving || teacher;      // 点屏幕、按电脑键盘时一定有声音，不用开关
    document.querySelector('[data-set=sound]').closest('.row').hidden = R.receiving;
    keyboard?.labels();
  }
  let keyboard = null;
  $('midi').addEventListener('click', () => { explain = true; piano.connect(); });
  let resume = null;                    // 传到手机或 iPad 时，这边停下（不然两边都响节拍器），断开后接着练
  if (!R.receiving) R.setup({
    settings: () => set, passed: () => { if (fromTask) K.task.markPassed(); },
    start: () => setTimeout(() => { if (run) { const combo = run.combo; stop(); resume = () => begin(combo); } wakeSound(); }),
    stop() { resume?.(); resume = null; }
  });
  const beat = K.metronome($('ball'));

  /* ---------- 键盘 ---------- */
  // shift：学生在比谱子高或低几个八度的地方弹。琴键和指法跟着他，画在真实的位置
  let keyEls = {}, shift = 0;
  keyboard = K.screen({host: $('keys'), piano});
  function drawKeys(hands, withFingers, range) {
    const all = Object.values(hands).flat().map(n => n.midi + shift), both = Object.keys(hands).length > 1, fingers = {};
    keyEls = K.keyboard($('keys'), ...(range || [Math.min(...all), Math.max(Math.max(...all), Math.min(...all) + 12)]));
    // 双手：右手蓝、左手紫；同一个键两只手都弹时，上面右手、下面左手。上下行指法不同时写先弹的
    if (withFingers && ($('keys').querySelectorAll('.white').length <= 22 || innerWidth >= 700)) for (const [hand, notes] of Object.entries(hands)) for (const n of notes) (fingers[n.midi + shift] ||= {})[hand] ??= n.finger;
    for (const [m, list] of Object.entries(fingers)) for (const hand of ['r', 'l']) if (list[hand] && keyEls[m]) {
      const label = document.createElement('span'); label.className = both ? hand : ''; label.textContent = list[hand]; keyEls[m].append(label);
    }
    keyboard.labels();
  }
  // 换了八度，或者弹到画面外：琴键跟过去
  function followKeys(midi, moved) {
    if (!lines) return;
    const fingers = !$('play').classList.contains('exam');
    if (moved) drawKeys(lines.hands, fingers);
    const range = K.around(keyEls, midi);
    if (range) drawKeys(lines.hands, fingers, range);
    drawKeysDown();
  }
  function drawKeysDown() { for (const [m, el] of Object.entries(keyEls)) el.classList.toggle('on', piano.down.has(Number(m))); }
  // 电脑键盘的字母跟着弹到哪里走
  function reach(at) {
    const soon = Object.values(lines.hands).map(notes => { const list = notes.slice(at, at + 5).map(n => n.midi + shift); while (Math.max(...list) - Math.min(...list) > 5) list.pop(); return list; });
    if (soon.length > 1) keyboard.two(...Object.keys(lines.hands).map((h, i) => [h, soon[i]]).sort(([a], [b]) => a < b ? -1 : 1).map(x => x[1]));
    else keyboard.one(Object.values(lines.hands)[0].map(n => n.midi + shift), soon[0]);
  }

  /* ---------- 一遍练习 ---------- */
  /* run.state：wait 等第一个音 / play 正在弹 / rest 等学生自己说弹对没有。手不用离开琴：
     弹对不停顿，直接接下一遍或换调；弹错才停下来，在谱子上标出错在哪里，从主音重弹就重新开始。只有按「结束」才停。
     练习的顺序：先按顺序过一遍，每个调弹对一次；弹错过的调排到最后，各连对 times 遍；全部弹过关就是一轮，马上接着下一轮。
     只有一个调时，直接连对 times 遍。queue 是还没过关的调，count 是现在这个调连对了几遍。 */
  let run = null, mode = 'practice', queue = [], at = 0, streak = 0, retry = null, timers = [];
  const pressed = {};                   // 每个键最近一次按下的时刻
  let follow = false;                   // 跟着节拍器在别的琴上弹，系统听不到，由学生自己判断
  let score = K.tally(), count = 0, review = new Set(), missed = new Set(), total = 0, slips = 0, easier = false, ticked = false, offer = [];      // missed：弹错过的调；review：回头在练的；slips：这一轮弹错几次；easier：有的调是按比老师要求低的标准过的；offer：练完一轮后多出来的按钮
  const id = c => `${c.type}-${c.pc}-${set.hands}`;
  /* ---------- 每个音阶累计弹了几遍、对了几遍（这台设备上） ---------- */
  // right、wrong：遍数；last：最近 10 遍 [对没对, ♩ 的速度, 一拍几个音]，自由速度时速度是 0；best：练稳的速度，连着 3 遍都对才算
  const LOG = 'sheen.scaleLog', RECENT = 10;
  let log = {};
  try { log = JSON.parse(localStorage.getItem(LOG)) || {}; } catch { /* 没有记录 */ }
  const perMinute = ([, bpm, beats]) => bpm * pace(beats);
  function logRun(combo, right) {
    const e = log[id(combo)] ||= {right: 0, wrong: 0, last: [], best: null};
    e[right ? 'right' : 'wrong']++;
    e.last = [...e.last, [right ? 1 : 0, run.free ? 0 : set.bpm, set.beats]].slice(-RECENT);
    const three = e.last.slice(-3);
    if (three.length === 3 && three.every(x => x[0])) {
      const slowest = three.reduce((a, b) => perMinute(b) < perMinute(a) ? b : a);
      if (slowest[1] && (!e.best || perMinute(slowest) > perMinute(e.best))) e.best = slowest;
    }
    try { localStorage.setItem(LOG, JSON.stringify(log)); } catch { /* 不保存 */ }
  }
  const recent = e => Math.round(e.last.filter(x => x[0]).length / e.last.length * 100);
  // 这次练的音阶，最弱的在前面
  const logged = () => combos().map(combo => ({combo, e: log[id(combo)]})).filter(x => x.e).sort((a, b) => recent(a.e) - recent(b.e) || b.e.wrong - a.e.wrong);
  function drawLog() {
    const make = (tag, text, cls = '') => { const x = document.createElement(tag); x.textContent = text; x.className = cls; return x; }, notes = new Map(score.wrong.map(row => [row.id, [...row.wrong].sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0])]));
    $('logRows').replaceChildren(...logged().map(({combo, e}) => {
      const tr = document.createElement('tr'), name = make('th', S.title(combo.type, combo.pc)), speed = make('td', e.best ? `${beatSign()} = ${e.best[1]}` : '—');
      name.scope = 'row';
      if (notes.has(id(combo))) name.append(make('small', '这次错在 ' + notes.get(id(combo)).join('、')));
      if (e.best) speed.append(make('small', CHOICES.beats[e.best[2]]));
      tr.append(name, make('td', e.right + e.wrong), make('td', e.right), make('td', e.wrong), make('td', recent(e) + '%'), speed);
      return tr;
    }));
  }
  const WEAK = 90;                         // 最近 10 遍低于这个数，就算弱的
  let lines = null, staff = null, verdict = null;
  const paint = (...args) => staff?.paint(...args);
  ScaleStaff.slide($('staff'));
  const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
  function show(id) { for (const s of ['setup', 'play', 'done']) $(s).hidden = s !== id; $('foot').hidden = id !== 'setup'; $('mode').hidden = locked || id !== 'setup'; if (id === 'setup') thumbs(); scrollTo(0, 0); }
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  function stop() { clearTimers(); beat.stop(); run = null; if (set.sound === 'off') K.sleep(); }
  function setState(state) { run.state = state; $('play').dataset.state = state; }
  function shuffle(list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function button(label, act, quiet) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (quiet ? ' quiet' : ''); b.textContent = label; b.addEventListener('click', act); return b; }
  const leave = () => button('结束', finishAll, true);
  // 离开练习：弹过就看成绩，没弹过直接回去
  function finishAll() {
    const combo = run?.combo; stop(); $('progress').replaceChildren(); $('barTitle').textContent = '音阶练习'; $('toast').hidden = true;
    if (score.empty && !locked) return show('setup');
    if (score.empty) return begin(combo || combos()[0]);
    results();
  }
  // 只有按「结束」才看成绩；练完一轮不跳页
  function results() {
    $('doneTitle').textContent = '练习结果'; offer = [];
    const {runs, passed} = score;
    $('score').firstChild.data = Math.round(passed / runs * 100); $('doneMeta').textContent = `${CHOICES.hands[set.hands]} · 这次弹了 ${runs} 遍，对 ${passed} 遍，错 ${runs - passed} 遍`;
    drawLog();
    const weak = logged().filter(x => recent(x.e) < WEAK).map(x => x.combo), acts = ticked ? [backToTasks()] : [];
    if (!ticked && weak.length && weak.length < combos().length) acts.push(button('只练弱的', () => { chosen = weak; startPractice(); }));
    acts.push(button('再来一遍', () => again(), acts.length > 0));
    if (!locked) acts.push(button('返回设置', () => show('setup'), true));
    $('doneActs').replaceChildren(...acts); show('done'); acts[0].focus({preventScroll: true});
  }
  function backToTasks() { const a = document.createElement('a'); a.className = 'btn'; a.id = 'backToTasks'; a.href = K.task.page; a.textContent = '返回任务清单'; return a; }
  /* ---------- 选调：只练其中几个，一直循环，直到改回「全部」。任务要全部的调弹对一轮才算 ---------- */
  let chosen = null;                       // null：全部
  function choose(list) {
    chosen = list && list.length && list.length < combos().length ? list : null; offer = [];
    if (!chosen && locked && byCheck()) startCheck(true); else startPractice(undefined, true);
  }
  function drawPick() {
    const has = combo => Boolean(chosen?.some(c => id(c) === id(combo)));
    const tile = (label, note, on, act, name = label) => {
      const b = document.createElement('button'), small = document.createElement('small'); b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', name + (note ? '，最近正确率 ' + note : ''));
      small.textContent = note; if (note) b.append(small);
      b.addEventListener('click', () => { act(); const at = [...$('pick').querySelectorAll('button')].indexOf(b); drawPick(); $('pick').querySelectorAll('button')[at]?.focus({preventScroll: true}); });
      return b;
    };
    const all = tile(`全部 ${combos().length} 个调`, '', !chosen, () => choose(null)); all.className = 'all';
    $('pick').replaceChildren(all, ...set.types.flatMap(type => {
      const name = document.createElement('p'), group = document.createElement('div');
      name.textContent = `${S.TYPES[type].name} · 最近 ${RECENT} 遍的正确率`;
      group.append(...combos().filter(c => c.type === type).map(combo => {
        const e = log[id(combo)];
        return tile(S.pretty(S.tonicName(type, combo.pc)), e ? recent(e) + '%' : '—', has(combo), () => choose(combos().filter(c => id(c) === id(combo) ? !has(c) : has(c))), S.title(type, combo.pc));
      }));
      return [name, group];
    }));
  }
  $('pick').addEventListener('beforetoggle', e => { if (e.newState === 'open') drawPick(); });
  const again = keep => mode === 'practice' ? startPractice(undefined, keep) : startCheck(keep);      // keep：接着算同一份成绩
  function streakBar(host, n) { host.replaceChildren(...Array.from({length: goal()}, (_, i) => { const e = document.createElement('i'); e.className = i < n ? 'on' : ''; return e; })); }
  // 弹完后每个音旁边的记号：绿点 准，箭头 早晚，叉 弹错，圈 漏弹
  function gradeOf(hand, i) {
    if (verdict.halted && i > verdict.at) return null;          // 弹到一半停了：后面没弹的不标
    const item = verdict.items[i], midi = lines.hands[hand][i].midi + shift, off = item.offsets[midi], level = item.grades[midi];
    if (!level) return item.wrong.length ? {sign: 'cross', level: 'bad'} : item.state === 'missed' ? {sign: 'ring', level: 'bad'} : null;
    if (item.wrong.length && !item.missing.length) return {sign: 'cross', level: 'bad'};      // 多碰了音
    return level === 'good' ? {sign: 'dot', level} : {sign: off < 0 ? 'left' : 'right', level, reach: Math.abs(off) / run.step};
  }
  function drawStaff() {
    staff = ScaleStaff.draw($('staff'), {...lines, grade: verdict && gradeOf});
    const seen = new Set();
    if (verdict) for (const hand of Object.keys(lines.hands)) lines.hands[hand].forEach((_, i) => {
      const g = gradeOf(hand, i);
      if (g && g.level !== 'good') { seen.add(g.sign); paint(i, hand, g.level); }
    });
    // 图例只写这一遍出现过的记号
    $('legend').hidden = !seen.size;
    for (const el of $('legend').children) el.hidden = !seen.has(el.dataset.sign);
    ScaleStaff.edges();
  }
  // 弹的时候谱子匀速走：跟拍时按节拍器的时间，自由速度时按学生最近的快慢；只往前，不回头
  let lead = null;
  function camera() {
    if (run?.state === 'play') {
      const now = performance.now();
      const at = run.free ? lead.at + Math.min(1, (now - lead.t) / lead.gap) : Math.min((now - run.start) / run.step, follow ? Infinity : lead.at + 2);
      lead.seen = Math.max(lead.seen, Math.min(run.length - 1, at));
    }
    return staff.xOf(lead.seen);
  }
  const lookAt = (i, now) => { if (staff) ScaleStaff.follow(staff.xOf(i), now); };

  // 准备好一条音阶。exam：抽查时不给谱子和指法
  function prepare({type, pc}, exam) {
    verdict = null;
    const hands = S.build({type, pc, hands: set.hands, octaves: Number(set.octaves), dir: set.dir}), sig = S.signature(type, pc);
    const marks = Object.fromEntries(Object.entries(hands).map(([h, notes]) => [h, S.accidentals(notes, sig, set.show)]));
    if (Object.values(hands).flat().some(n => n.midi + shift < 21 || n.midi + shift > 108)) shift = 0;      // 上一个调在哪个八度弹，这个调也画在那里
    lines = {hands, marks, key: set.show === 'acc' || !sig.sharps ? '' : sig.key, size: S.TYPES[type].steps.length, bar: free() ? 0 : BAR[set.meter] * pace(set.beats)};
    $('play').classList.toggle('exam', exam); $('play').classList.toggle('two', !exam && Boolean(hands.r && hands.l));
    $('scaleName').textContent = S.title(type, pc); $('scaleName').disabled = exam || combos().length < 2;
    drawControls();
    $('result').replaceChildren();
    show('play');
    drawKeys(hands, !exam);
  }
  function begin(combo) {
    clearTimers();
    const exam = mode === 'check' && !retry;
    run = {combo, notes: []};
    prepare(combo, exam); setState('wait'); reach(0); showMidi(); if (!exam) { drawStaff(); lookAt(0, true); }
    if (mode === 'check') { $('barTitle').textContent = '随机抽查'; $('progress').className = 'streak'; streakBar($('progress'), streak); }
    else { $('barTitle').textContent = '音阶练习'; drawCount(); }
    const [a, b] = set.beats.split('/').map(Number);
    run.step = 60000 / set.bpm * a / b;
    run.hands = Object.values(lines.hands).map(notes => notes.map(n => n.midi)); run.length = run.hands[0].length; run.free = free();
    waitButtons();
    if (free()) beat.stop(); else beat.start(set.bpm, BAR[set.meter]);
    const mine = run; K.wake().then(() => { if (run === mine && (run.state === 'wait' || follow && run.state === 'play')) waitButtons(); });      // 出得了声以后，收起「让节拍器出声」
    wakeSound();
  }
  const need = () => total === 1 || review.has(id(run.combo)) ? Number(set.times) : 1;
  function drawCount() {                 // 「过关几个 / 一共几个」和这个调连对了几遍
    const bar = document.createElement('span'); bar.className = 'streak';
    if (need() > 1) bar.replaceChildren(...Array.from({length: need()}, (_, i) => { const e = document.createElement('i'); e.className = i < count ? 'on' : ''; return e; }));
    $('progress').className = 'counts'; $('progress').replaceChildren(bar, ...(total > 1 ? [`${total - queue.length} / ${total}`] : []));
  }
  function waitButtons() {
    const skip = mode === 'practice' && queue.length > 1 ? [button('跳过', () => { count = 0; queue.push(queue.shift()); begin(queue[0]); }, true)] : [];
    const start = piano.on ? [] : !follow ? [button('在别的琴上弹', () => { follow = true; begin(run.combo); if (!free()) go(performance.now() + 60); }, true)]
      : free() ? [button('弹完了', followed)] : [button('开始', () => go(performance.now()))];
    const sound = !free() && !K.loud ? [button('让节拍器出声', () => K.wake().then(() => { if (run?.state === 'wait') waitButtons(); }))] : [];
    // 按钮没变就不换：输完速度直接点「开始」时，点的还是同一个按钮
    const list = [...sound, ...start, ...offer, ...skip, ...(locked && score.empty ? [] : [leave()])], words = all => [...all].map(b => b.textContent).join();
    if (words(list) !== words($('acts').children)) $('acts').replaceChildren(...list);
  }
  // 第一个音：从这里开始算时间
  function go(t, how) {
    if (!beat.on && !run.free && !free()) return;
    clearTimers(); run.free = free() || how === 'point';        // 用鼠标点着弹：只看音，不看节奏
    if (run.free) beat.stop(); else { beat.start(set.bpm, BAR[set.meter]); beat.align(t); }
    const again = Boolean(verdict), exam = $('play').classList.contains('exam');
    verdict = null; run.notes = []; run.ending = false; run.start = t; setState('play');
    lead = {at: 0, t, gap: 1200, seen: 0};
    $('result').replaceChildren();
    if (!exam) { if (again) { drawKeys(lines.hands, true); drawStaff(); } lookAt(0, true); ScaleStaff.track(camera); }
    if (!follow) return later(watch, 200);
    for (let i = 0; i < run.length; i++) later(() => arrive(i), t + i * run.step - performance.now());
    later(finish, t + (run.length - .5) * run.step + 200 - performance.now());
  }
  // 到了第 i 个音（没接电钢琴时）：用蓝色带着看
  function arrive(i) {
    if ($('play').classList.contains('exam')) return;
    for (const hand of Object.keys(lines.hands)) { paint(i - 1, hand, ''); paint(i, hand, 'now'); }
  }
  function judgeNow(now = performance.now()) { return Judge.judge({...run, now}); }
  // 停下来很久，或者早该弹完了：给结果，等学生重弹
  function watch() { if (run?.state !== 'play') return; if (judgeNow().over) return finish(); later(watch, 200); }
  function played(midi, t, gap, how) {
    if ($('pick').matches(':popover-open')) $('pick').hidePopover();      // 选好直接弹，面板自己收起来
    followKeys(midi);
    pressed[midi] = t;
    if (!run) return;
    // 不停手接着弹下一遍：上一遍马上算完，这个音就是新的一遍的开头
    if (run.state === 'play' && run.ending && gap > 120 && judgeNow(t).complete) { finish(); if (run?.state === 'wait' && !verdict && midi % 12 !== run.hands[0][0] % 12) return; }
    if (run?.state === 'rest') return;
    if (follow) { if (run.state !== 'wait') return; follow = false; }
    const tonic = midi % 12 === run.hands[0][0] % 12;
    if (run.state === 'wait') {
      // 重弹时要从主音开始，免得上一遍没弹完的音被当成新的一遍
      if (verdict && (!tonic || gap < 300)) return;
      go(t, how);
    } else if (!$('play').classList.contains('exam') && tonic && restarted(midi, t)) { if (!retry && !brief()) slip(run.combo); record(judgeNow(t), true); go(t, how); }
    run.notes.push({midi, t});
    const j = judgeNow(t);
    if (j.ended && !run.ending) { run.ending = true; later(finish, 350); }     // 全弹完了，不用等到点
    if ($('play').classList.contains('exam')) return;
    const moved = shift !== j.shift;
    shift = j.shift; followKeys(midi, moved);
    const near = Math.max(0, j.at); reach(near);
    if (near > lead.at) lead = {...lead, at: near, t, gap: lead.at ? lead.gap * .7 + Math.min(1500, t - lead.t) * .3 : t - lead.t};
    j.items.forEach((item, i) => { if (Math.abs(i - near) > 2) return;
      for (const [hand, notes] of Object.entries(lines.hands)) {
        const midi = notes[i].midi + shift, hit = midi in item.hits, holding = piano.down.has(midi) && item.hits[midi] === pressed[midi];      // 顶点前后有同一个音，只亮现在按着的那个
        paint(i, hand, item.wrong.length && !hit ? 'bad' : holding ? 'now' : '');
      } });
  }
  // 弹到一半从主音重来：现在不该弹主音，而且前面已经有错（自由速度时不用有错）
  function restarted(midi, t) {
    const j = judgeNow(t), near = Math.max(0, j.at);
    if (!run.hands.some(h => h[0] === midi - j.shift) || !run.free && !j.items.some(x => x.state === 'wrong' || x.state === 'missed')) return false;
    return ![near - 1, near, near + 1, near + 2].some(i => j.items[i]?.missing.includes(midi));
  }

  /* ---------- 一遍结束 ---------- */
  // 哪个音有问题只标在谱子上；文字只说谱子上看不出来的事
  function reason() {
    return verdict.items.every(x => x.grade !== 'bad') ? [['time', '黄色太多']] : [];
  }
  // 谱子先停在哪里：第一个红的，没有红就第一个黄的
  // 记进成绩：每一步哪个音错了。partly：弹到一半重来的，只算弹到的
  function record(j, partly) {
    if (brief()) return;
    logRun(run.combo, !partly && j.passed);
    const {type, pc} = run.combo, items = partly || j.halted ? j.items.slice(0, j.at + 1) : j.items;
    const steps = items.map((x, i) => {
      if (x.grade !== 'bad') return [];
      const lost = [...new Set(Object.values(lines.hands).map(notes => notes[i]).filter(n => x.missing.includes(n.midi + j.shift)).map(n => S.pretty(n.letter + n.acc)))];
      return lost.length ? lost : [x.wrong.length ? '多碰了音' : '节奏'];
    });
    score.add(id(run.combo), S.title(type, pc), steps, !partly && j.passed, run.combo);
  }
  // 只碰了一两个音，不算一遍
  const brief = () => run.notes.length < 3 * run.hands.length;
  function firstMark() {
    const {items} = verdict, bad = items.findIndex(x => x.grade === 'bad');
    return bad >= 0 ? bad : Math.max(0, items.findIndex(x => x.grade === 'fair'));
  }
  function say(list) { $('result').replaceChildren(...list.flatMap(([cls, text], i) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; return i ? [' · ', s] : [s]; })); }
  function finish() {
    if (run?.state !== 'play') return;
    clearTimers();
    if (follow) return followed();
    verdict = judgeNow(); shift = verdict.shift; record(verdict);
    if (verdict.passed) pass(); else fail(run.combo);
  }
  function pass() {
    say([['good', '弹对了']]);
    if (mode === 'check' && !retry) {
      streak++; streakBar($('progress'), streak);
      return streak >= goal() ? complete() : next();
    }
    if (retry) { retry = null; return next(); }
    counted();
  }
  // 练习里弹对了一遍
  function counted() {
    const combo = run.combo, key = id(combo), times = need();
    count++; drawCount();
    if (count < times) { onward(combo); if (!follow) say([['good', `弹对了 · 连对 ${count} / ${times}`]]); return; }
    queue.shift(); easier ||= !enough();
    if (missed.has(key) && !review.has(key) && total > 1) { review.add(key); queue.push(combo); }      // 弹错过：最后回来连对几遍
    if (!queue.length) return complete();
    count = 0; drawCount();
    onward(queue[0]);
    if (!follow && review.has(id(queue[0])) && need() > 1) say([['', `刚才弹错过，连对 ${need()} 遍`]]);
  }
  // 没接电钢琴时听不到第一个音：只点一次「开始」，以后隔四拍自动接着走，手不用离开琴
  function onward(combo) {
    begin(combo); if (!follow || free()) return;
    say([['', '四拍后接着弹']]);
    const t = beat.after(4);
    later(() => go(t), t - performance.now());
  }
  // 记下弹错的调，从头数遍数
  function slip(combo) {
    missed.add(id(combo)); slips++;
    if (mode === 'practice') { count = 0; drawCount(); }
  }
  // 弹错：看着谱子和错在哪里，直接从主音重弹，弹对了才换
  function fail(combo) {
    const first = firstMark(), exam = mode === 'check' && !retry;
    $('play').classList.remove('exam'); $('scaleName').disabled = combos().length < 2;
    $('play').classList.toggle('two', Object.keys(lines.hands).length > 1);
    drawKeys(lines.hands, true);
    say([...reason(), ['again', '从主音重弹']]);
    const wrong = verdict.items[first]?.wrong[0]; if (wrong !== undefined) { followKeys(wrong); keyEls[wrong]?.classList.add('bad'); }
    setState('wait'); waitButtons();
    drawStaff(); lookAt(first);
    if ((mode === 'practice' || exam) && !brief()) slip(combo);
    if (exam) {
      retry = combo; streak = 0; streakBar($('progress'), 0);
      const others = shuffle(combos().filter(c => c.type !== combo.type || c.pc !== combo.pc));
      queue = [...others.slice(0, 1), combo, ...others.slice(1)]; at = -1;      // 弹错的调很快再抽到
    }
  }
  // 没接电钢琴：练习直接换下一个；抽查自己判断，不算「系统通过」
  function followed() {
    if (mode === 'practice') return counted();
    setState('rest'); say([['', '弹对了吗？']]);
    $('acts').replaceChildren(button('弹对了', () => {
      if (retry) { retry = null; return next(); }
      streak++;
      if (streak >= goal()) complete(); else next();
    }), button('弹错了', () => {
      if (!retry) { streak = 0; queue = shuffle(combos()); at = -1; }
      retry = run.combo; begin(run.combo);
    }, true), leave());
  }
  function next() { at++; if (at >= queue.length) { queue = shuffle(combos()); at = 0; } begin(queue[at]); }     // 抽查的下一个
  // 练习时直接改速度、一拍几个音、开关节拍器：留在这个调，从头数遍数；抽查重新开始
  function restart() {
    store(); drawSetup(); offer = [];
    if (!run) return;
    if (mode === 'check') return startCheck(true);
    if (!queue.length) return startPractice(practising, true);
    count = 0; begin(queue[0]);
  }
  const speed = v => { const old = set.bpm; setBpm(v); if (set.bpm !== old) restart(); };
  $('speedNow').addEventListener('input', fitSpeed);
  $('speedNow').addEventListener('focus', e => e.target.select());
  $('speedNow').addEventListener('change', e => speed(Number(e.target.value)));
  $('speedNow').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  $('beatsNow').addEventListener('change', e => { set.beats = e.target.value; restart(); });
  // 点小球开关节拍器；浏览器还没准出声时，第一下只是让它出声
  let silent = false;
  $('swing').addEventListener('pointerdown', () => { silent = !free() && !K.loud; });
  $('swing').addEventListener('click', () => { if (silent) { silent = false; return; } set.rhythm = free() ? 'beat' : 'free'; restart(); });
  $('soundToggle').addEventListener('click', () => { set.sound = set.sound === 'on' ? 'off' : 'on'; store(); drawSetup(); wakeSound(); });
  // keep：接着算同一份成绩
  let practising = combos();
  function startPractice(list = chosen || combos(), keep) {
    practising = list; if (keep !== true) score = K.tally();
    mode = 'practice'; retry = null; count = 0; review = new Set(); missed = new Set(); total = list.length; slips = 0; easier = false;
    queue = [...list];
    begin(queue[0]);
  }
  function startCheck(keep) { if (keep !== true) score = K.tally(); mode = 'check'; streak = 0; retry = null; slips = 0; easier = false; missed = new Set(); queue = shuffle(combos()); at = 0; begin(queue[0]); }

  /* ---------- 练完 ---------- */
  if (fromTask) $('homeLink').href = K.task.page;
  // 比老师的要求慢：练稳了才邀请提一小步（一成），最后一步正好到老师的速度；错得多就先不提
  function faster() {
    const to = (bpm, beats = set.beats) => { set.beats = beats; set.rhythm = 'beat'; setBpm(bpm); drawSetup(); offer = []; again(true); };
    if (free()) return button('打开节拍器', () => to(set.bpm), true);
    const goal = beats => Math.ceil(asked.bpm * pace(asked.beats) / pace(beats) - .01), same = goal(set.beats) <= 200;
    const beats = same ? set.beats : asked.beats, now = set.bpm * pace(set.beats) / pace(beats);
    const bpm = Math.min(goal(beats), Math.max(30, Math.round(now * 1.1), Math.floor(now) + 3));
    return button(`提到 ${beatSign()} = ${bpm}${same ? '' : ' · ' + CHOICES.beats[beats]}`, () => to(bpm, beats), true);
  }
  // 练完一轮：上方轻轻提醒一下，马上接着下一轮，手不用离开琴。想提速、抽查时，按钮在琴键下面，不点也行
  function complete() {
    const each = mode === 'practice', whole = !each || practising.length === combos().length, reached = !locked || whole && set.goal === (each ? 'each' : 'check');
    easier ||= !enough();
    if (follow) { K.toast('这一轮练完了'); return again(true); }
    const tick = fromTask && piano.on && reached && !easier && !ticked, slow = easier && reached && !enough();
    if (tick) { K.task.markPassed(); ticked = true; }
    const rough = !each || total === 1 ? slips > 2 : missed.size > Math.max(1, total / 3);
    const speed = free() ? '不跟节拍器' : `${beatSign()} = ${set.bpm}`;
    const title = !whole ? '选的调都弹对了' : slow ? `${speed} 已经练稳了` : each ? '这一轮全部弹对' : '抽查已通过';
    const far = free() ? `目标 ${askedText()}` : asked.beats === set.beats ? `现在 ${set.bpm} → 目标 ${asked.bpm}` : `现在 ${speed} · ${CHOICES.beats[set.beats]} → 目标 ${askedText()}`;
    offer = [];
    if (ticked) offer.push(backToTasks());
    if (slow && !rough) offer.push(faster());
    if (!whole) offer.push(button('练全部的调', () => choose(null), true));
    if (each && whole && combos().length > 1) offer.push(button('随机抽查', () => { offer = []; startCheck(true); }, true));
    if (!each && set.goal === 'each') offer.push(button('按顺序练', () => { offer = []; startPractice(combos(), true); }, true));
    again(true);
    K.toast(title, [tick ? '任务已自动勾选' : '', slow ? far : ''].filter(Boolean).join(' · '));
  }
  $('startPractice').addEventListener('click', () => { chosen = null; piano.connect(); startPractice(); });
  $('startCheck').addEventListener('click', () => { chosen = null; piano.connect(); startCheck(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !run) return;
    const combo = run.combo; stop(); say([['', '已暂停']]);
    $('acts').replaceChildren(button('继续', () => begin(combo)), leave());
  });
  drawSetup();
  // 老师布置的：没有首页，直接就是练习页
  if (locked) { if (byCheck()) startCheck(); else startPractice(); }
})();
