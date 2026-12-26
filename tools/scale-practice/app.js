/* 音阶练习 · 页面。
   上面的滑块切换练习和教师模式（?for=teacher），选项是同一套，教师模式把它变成链接；
   带 keys= 的链接是老师布置的，学生不能改。
   从学员 Dashboard 的任务打开时，网址 # 后面带着是哪条任务，抽查通过后自动勾选。 */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), S = Scales, R = RemotePiano;
  const CHOICES = {
    hands: {r: '右手', l: '左手', p: '双手同向', c: '双手反向'},
    octaves: {1: '1 个八度', 2: '2 个', 3: '3 个', 4: '4 个'},
    dir: {u: '上行', d: '下行', ud: '上下行'},
    beats: {'4/1': '四拍一音', '3/1': '三拍一音', '2/1': '两拍一音', '1/1': '一拍一音', '1/2': '一拍两音', '1/3': '一拍三音', '1/4': '一拍四音'},   // 几拍 / 几个音
    rhythm: {beat: '跟准节拍', free: '自由速度'},                 // 自由速度：没有节拍器，按顺序弹对就行
    show: {key: '调号', acc: '临时记号', both: '都显示'},
    sound: {off: '关', on: '开'},                                // 电脑发声：键盘自己没有声音时用
    goal: {each: '每个调连对', check: '随机抽查'},                // 教师模式：怎样算完成
    times: {1: '1 遍', 2: '2 遍', 3: '3 遍', 5: '5 遍', 10: '10 遍'}   // 连对几遍算掌握
  };
  // 滑块上写短的，长的给读屏和谱子上方用
  const SHORT = {
    hands: {p: '同向', c: '反向'}, goal: {each: '逐个练'}, octaves: {1: '1', 2: '2', 3: '3', 4: '4'}, rhythm: {beat: '跟节拍器'},
    beats: {'4/1': '1/4', '3/1': '1/3', '2/1': '1/2', '1/1': '1', '1/2': '2', '1/3': '3', '1/4': '4'}, times: {1: '1', 2: '2', 3: '3', 5: '5', 10: '10'}
  };
  const GROUPS = {大小调: ['major', 'natural', 'harmonic', 'melodic', 'jazz'], 布鲁斯: ['blues', 'majorBlues'], 调式: ['dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian']};
  const OUTWARD = {u: '向外', d: '向内', ud: '往返'};     // 双手反向时的方向
  const STREAK = 7, PASSED = 'sheen.practicePassed', MISSES = 'sheen.scaleMisses';

  /* ---------- 设置 ---------- */
  const set = {keys: [0], types: ['major'], hands: 'r', octaves: '1', dir: 'ud', bpm: 80, beats: '2/1', rhythm: 'beat', show: 'key', sound: 'off', goal: 'each', times: '3', pass: STREAK};
  const query = new URLSearchParams(location.search), locked = query.has('keys'), STORE = 'sheen.scalePractice';
  let teacher = !locked && query.get('for') === 'teacher';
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
  clean(locked ? {show: stored.show, sound: stored.sound, goal: 'check', ...Object.fromEntries(query)} : stored);
  const store = () => { try { localStorage.setItem(STORE, JSON.stringify(locked ? {...stored, show: set.show, sound: set.sound} : set)); } catch { /* 不保存 */ } };

  const dirText = d => (set.hands === 'c' ? OUTWARD : CHOICES.dir)[d];
  const free = () => set.rhythm === 'free';
  const handText = () => `${CHOICES.hands[set.hands]} · ${set.octaves} 个八度 · ${dirText(set.dir)}`;
  const paceText = () => free() ? CHOICES.rhythm.free : `♩ = ${set.bpm} · ${CHOICES.beats[set.beats]}`;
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
  const goalText = () => !byCheck() ? `${combos().length > 1 ? '每个调' : ''}连对 ${set.times} 遍` : goal() > 1 ? `随机抽查，连续 ${goal()} 个全部弹对` : '随机抽查弹对';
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
      const on = seg.querySelector('[aria-pressed=true]');
      if (!on?.offsetWidth) continue;
      seg.style.setProperty('--x', on.offsetLeft + 'px'); seg.style.setProperty('--w', on.offsetWidth + 'px');
    }
  }
  const both = () => set.hands === 'p' || set.hands === 'c', lastHands = {one: 'r', two: 'p'};      // 单手、双手各自上次选的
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
      .map(([id, label]) => chip(name === 'dir' ? dirText(id) : SHORT[name]?.[id] || label, set[name] === id, () => { set[name] = id; if (name === 'sound') wakeSound(); }, name === 'dir' ? undefined : label)));
    const total = combos().length;
    box('pass').replaceChildren(...[3, 5, 7, 10, 12, 20].filter(n => n < total).concat(total).map(n => chip(String(n), goal() === n, () => { set.pass = n; })));
    $('bpm').closest('.row').hidden = free(); row('beats', !free());
    box('goal').hidden = !teacher || total < 2; row('pass', byCheck()); row('times', !byCheck());
    $('credit').hidden = set.sound === 'off';
    $('bpm').value = set.bpm;
    // 底部：练习是开始，教师模式是链接
    $('summary').textContent = !total ? '请选主音' : total === 1 ? titleText() : `${total} 个音阶`;
    $('summary').hidden = $('more').hidden = $('startPractice').hidden = teacher;
    $('startPractice').disabled = $('copy').disabled = !total;
    $('startCheck').hidden = teacher || total < 2 && !(locked && set.goal === 'check');
    $('link').hidden = $('copy').hidden = $('note').hidden = !teacher;
    $('midi').classList.toggle('off', teacher); showMidi();
    if (teacher) {                       // 网址点一下就打开，看到的和学生一样
      const url = total ? assignment() : '';
      $('link').textContent = url.replace(/^https?:\/\//, '') || '请选主音';
      if (url) $('link').href = url; else $('link').removeAttribute('href');
    }
    if (locked) {
      const many = total > 3 && set.keys.length < 12;
      $('title').textContent = many ? `${total} 个音阶` : titleText();
      $('titleList').textContent = many ? titleText() : ''; $('titleList').hidden = !many;
      $('intro').textContent = `${handText()} · ${paceText()}`; $('assignedGoal').textContent = '目标：' + goalText();
    }
    if (focus && index >= 0) focus.querySelectorAll('button')[index]?.focus();
    thumbs();
  }
  const setBpm = v => { if (v >= 30 && v <= 200) set.bpm = Math.round(v); store(); drawSetup(); };
  $('bpm').addEventListener('change', e => setBpm(Number(e.target.value)));
  $('slower').addEventListener('click', () => setBpm(Math.max(30, set.bpm - 5)));
  $('faster').addEventListener('click', () => setBpm(Math.min(200, set.bpm + 5)));
  $('allKeys').addEventListener('click', () => { set.keys = set.keys.length === 12 ? [] : [...Array(12).keys()]; store(); drawSetup(); });
  $('morePanel').addEventListener('toggle', thumbs); addEventListener('resize', thumbs); document.fonts?.ready.then(thumbs);
  $('options').hidden = $('mode').hidden = locked; $('assigned').hidden = !locked;
  $('soundRow').hidden = !navigator.requestMIDIAccess;

  /* ---------- 教师模式：选好就有链接，不用账号 ---------- */
  function assignment() {
    const pace = free() ? {} : {bpm: set.bpm, beats: set.beats}, last = byCheck() ? {goal: 'check', pass: goal()} : {goal: 'each', times: set.times};
    const all = {keys: set.keys, types: set.types, hands: set.hands, octaves: set.octaves, dir: set.dir, rhythm: set.rhythm, ...pace, ...last};
    return location.origin + location.pathname + '?' + Object.entries(all).map(([k, v]) => `${k}=${v}`).join('&');
  }
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(assignment()); $('copy').textContent = '已复制'; }
    catch { prompt('复制这个链接', assignment()); }
    setTimeout(() => { $('copy').textContent = '复制链接'; }, 2000);
  });
  // 老师的目标用深色按钮，放在最右边
  if (locked && set.goal === 'check') { $('startPractice').after($('startCheck')); $('startCheck').className = 'btn'; $('startPractice').className = 'link'; }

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

  /* ---------- 电钢琴（Web MIDI：电脑的 Chrome / Edge；iPhone、iPad 不支持） ---------- */
  let access = null, denied = false, piano = false, audio = null;
  const wakeAudio = () => { audio ||= new (window.AudioContext || window.webkitAudioContext)(); return audio.resume(); };
  function wakeSound() { if (set.sound === 'on') { wakeAudio(); PianoSound.load(audio); } else PianoSound.silence(); }
  const down = new Set();
  function onMidi({data, timeStamp}) {
    R.forward({data, timeStamp});
    const [status, midi, velocity] = data, kind = status & 0xf0;
    if (set.sound === 'on' && audio) PianoSound.play(data);
    if (kind === 0x90 && velocity > 0) { down.add(midi); played(midi, timeStamp || performance.now()); }
    else if (kind === 0x80 || kind === 0x90) { down.delete(midi); drawKeysDown(); }
  }
  function ports() {
    const inputs = [...access.inputs.values()].filter(i => i.state !== 'disconnected');
    inputs.forEach(i => { i.onmidimessage = onMidi; });
    plugged(inputs.length > 0);
  }
  function plugged(on) {
    const had = piano; piano = on;
    showMidi();
    if (run && had !== piano) begin(run.combo);        // 中途插上或拔掉电钢琴
  }
  async function connect() {
    if (access || R.receiving || !navigator.requestMIDIAccess) return showMidi();
    try { access = await navigator.requestMIDIAccess(); denied = false; access.onstatechange = ports; ports(); } catch { denied = true; showMidi(); }
  }
  function showMidi() {
    $('midi').classList.toggle('on', piano && (!R.receiving || R.steady)); R.ready(piano);
    $('midi').lastElementChild.textContent = R.receiving ? R.label : piano ? '电钢琴已连接' : navigator.requestMIDIAccess ? (access ? '没找到电钢琴' : '连接电钢琴') : '跟着节拍器练';
    const hint = R.receiving ? R.hint : piano ? '' : !navigator.requestMIDIAccess ? '这个浏览器接不了电钢琴。琴连着电脑时，在电脑上点「用手机或 iPad 看」，扫码就能用；也可以只跟着节拍器练。'
      : denied ? '浏览器没有允许使用 MIDI：点地址栏左边的图标，允许后刷新。' : access ? '用 USB 线把电钢琴连到电脑，打开电源，会自动认出来。' : '';
    $('midiHint').textContent = hint; $('midiHint').hidden = !hint || teacher;
  }
  $('midi').addEventListener('click', connect);
  // 用手机或 iPad 看（shared/remote.js）：扫码过来的，琴键由电脑传来
  if (R.receiving) R.receive({
    message: onMidi, change() { if (!R.steady) down.clear(); plugged(R.on); },
    settings(from) { if (locked || run) return; clean({...from, show: set.show, sound: set.sound}); store(); drawSetup(); }
  });
  else R.setup({settings: () => set, start: wakeSound, passed: markPassed});
  // 以前允许过就直接连上，不用再点
  if (!R.receiving) navigator.permissions?.query({name: 'midi'}).then(p => { if (p.state === 'granted') connect(); }).catch(() => {});

  /* ---------- 节拍器：不分强弱拍，一直响；小球像钟摆，摆到两头时正好是拍点 ---------- */
  let clock = null;                     // clock：{origin 某一拍的时刻, beat 一拍几毫秒, next 下一个要排的拍}
  const lag = () => (audio.outputLatency || audio.baseLatency || 0) * 1000;   // 声音从喇叭出来的延迟
  function click(at) {
    const o = audio.createOscillator(), g = audio.createGain(), t = Math.max(audio.currentTime, audio.currentTime + (at - performance.now() - lag()) / 1000);
    o.frequency.value = 1100;
    g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .05);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .06);
    clock.queued = [...clock.queued.filter(q => q.at > performance.now()), {at, g}];
  }
  function tick() {                     // 只提前排 0.12 秒，这样学生一按键就能改拍点
    if (!clock) return;
    while (clock.origin + clock.next * clock.beat < performance.now() + 120 + lag()) click(clock.origin + clock.next++ * clock.beat);
  }
  function swing(mine) {
    if (clock !== mine) return;
    const phase = (performance.now() - clock.origin) / clock.beat;
    $('ball').style.left = (1 - Math.cos(Math.PI * phase)) * 50 + '%';
    requestAnimationFrame(() => swing(mine));
  }
  function startClock() {
    const beat = 60000 / set.bpm;
    if (clock?.beat === beat) return;
    stopClock();
    clock = {beat, origin: performance.now() + 300, next: 0, queued: []};
    clock.timer = setInterval(tick, 25); swing(clock);
  }
  function stopClock() { if (!clock) return; clearInterval(clock.timer); clock.queued.forEach(q => q.g.disconnect()); clock = null; }
  // 学生的第一个音就是拍点：节拍器从这里接着走
  function alignClock(t) {
    clock.queued.forEach(q => { if (q.at > t) q.g.disconnect(); });
    const n = Math.round((t - clock.origin) / clock.beat);
    clock.origin = t - n * clock.beat; clock.next = n + 1; clock.queued = [];
    tick();
  }

  /* ---------- 键盘 ---------- */
  let keyEls = {}, shift = 0;
  function drawKeys(hands, withFingers) {
    const all = Object.values(hands).flat().map(n => n.midi);
    let low = Math.min(...all), high = Math.max(...all);
    low -= low % 12; high += 11 - high % 12;
    while (high - low < 23) high += 12;
    low = Math.max(21, low); high = Math.min(108, high);
    const whites = [];
    for (let m = low; m <= high; m++) if (!S.black(m)) whites.push(m);
    const w = 100 / whites.length, fingers = {}, both = Object.keys(hands).length > 1;
    // 双手：右手蓝、左手紫；同一个键两只手都弹时，上面右手、下面左手。上下行指法不同时写先弹的
    if (withFingers && (whites.length <= 22 || innerWidth >= 700)) for (const [hand, notes] of Object.entries(hands)) for (const n of notes) (fingers[n.midi] ||= {})[hand] ??= n.finger;
    keyEls = {};
    $('keys').replaceChildren(...Array.from({length: high - low + 1}, (_, i) => {
      const m = low + i, el = document.createElement('div'), b = S.black(m);
      el.className = 'key ' + (b ? 'black' : 'white');
      el.style.width = (b ? w * .6 : w) + '%';
      el.style.left = (b ? (whites.indexOf(m - 1) + .7) * w : whites.indexOf(m) * w) + '%';
      for (const hand of ['r', 'l']) if (fingers[m]?.[hand]) {
        const label = document.createElement('span'); label.className = both ? hand : ''; label.textContent = fingers[m][hand]; el.append(label);
      }
      keyEls[m] = el; return el;
    }));
  }
  function drawKeysDown() { for (const [m, el] of Object.entries(keyEls)) el.classList.toggle('on', down.has(Number(m) + shift)); }

  /* ---------- 一遍练习 ---------- */
  /* run.state：wait 等第一个音 / play 正在弹 / rest 弹对了，马上换下一个。手不用离开琴：
     弹对自动换调；弹错留在这个调，从主音重弹就重新开始。只有按「结束」才停。
     练习的顺序：每个调连对 times 遍才换；弹错过的调排到最后再考一遍；全部弹过关就完成。
     queue 是还没过关的调，count 是现在这个调连对了几遍。以前老弹错的调，下次先练。 */
  const REST = 1300, READ = 2200;          // 有不够准的音时多停一会儿，看清箭头
  let run = null, mode = 'practice', queue = [], at = 0, streak = 0, retry = null, timers = [], lastNote = -1e9, lastMidi = 0;
  const pressed = {};                   // 每个键最近一次按下的时刻
  let finished = false, count = 0, slipped = new Set(), review = new Set(), missed = new Map(), total = 0;
  const id = c => `${c.type}-${c.pc}-${set.hands}`;
  let misses = {};
  try { misses = JSON.parse(localStorage.getItem(MISSES)) || {}; } catch { /* 没有记录 */ }
  function remember(c, change) {
    misses[id(c)] = Math.max(0, Math.min(20, (misses[id(c)] || 0) + change));
    try { localStorage.setItem(MISSES, JSON.stringify(misses)); } catch { /* 不保存 */ }
  }
  let lines = null, staff = null, verdict = null;
  const paint = (...args) => staff?.paint(...args);
  ScaleStaff.slide($('staff'));
  const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
  function show(id) { for (const s of ['setup', 'play']) $(s).hidden = s !== id; $('foot').hidden = id !== 'setup'; $('mode').hidden = locked || id !== 'setup'; if (id === 'setup') thumbs(); scrollTo(0, 0); }
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  function stop() { clearTimers(); stopClock(); run = null; if (set.sound === 'off') audio?.suspend(); }
  function setState(state) { run.state = state; $('play').dataset.state = state; }
  function shuffle(list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function button(label, act, quiet) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (quiet ? ' quiet' : ''); b.textContent = label; b.addEventListener('click', act); return b; }
  const leave = () => button('结束', () => { stop(); $('progress').replaceChildren(); $('barTitle').textContent = '音阶练习'; show('setup'); }, true);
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
      const at = free() ? lead.at + Math.min(1, (now - lead.t) / lead.gap) : Math.min((now - run.start) / run.step, piano ? lead.at + 2 : Infinity);
      lead.seen = Math.max(lead.seen, Math.min(run.length - 1, at));
    }
    return staff.xOf(lead.seen);
  }
  const lookAt = (i, now) => { if (staff) ScaleStaff.follow(staff.xOf(i), now); };

  // 准备好一条音阶。exam：抽查时不给谱子和指法
  function prepare({type, pc}, exam) {
    verdict = null; shift = 0;
    const hands = S.build({type, pc, hands: set.hands, octaves: Number(set.octaves), dir: set.dir}), sig = S.signature(type, pc);
    const marks = Object.fromEntries(Object.entries(hands).map(([h, notes]) => [h, S.accidentals(notes, sig, set.show)]));
    lines = {hands, marks, key: set.show === 'acc' || !sig.sharps ? '' : sig.key, size: S.TYPES[type].steps.length};
    $('play').classList.toggle('exam', exam); $('play').classList.toggle('two', !exam && Boolean(hands.r && hands.l));
    $('scaleName').textContent = S.title(type, pc); $('scaleMeta').textContent = free() ? `${handText()} · ${paceText()}` : `${handText()} · ${CHOICES.beats[set.beats]}`;
    $('speed').hidden = $('swing').hidden = free(); $('speedNow').textContent = `♩ = ${set.bpm}`; $('speedDown').disabled = set.bpm <= slowest; $('speedUp').disabled = set.bpm >= 200;
    $('result').replaceChildren();
    show('play');
    drawKeys(hands, !exam);
  }
  function begin(combo) {
    clearTimers();
    const exam = mode === 'check' && !retry;
    run = {combo, notes: []};
    prepare(combo, exam); setState('wait'); if (!exam) { drawStaff(); lookAt(0, true); }
    if (mode === 'check') { $('barTitle').textContent = '随机抽查'; $('progress').className = 'streak'; streakBar($('progress'), streak); }
    else { $('barTitle').textContent = '音阶练习'; drawCount(); }
    const [a, b] = set.beats.split('/').map(Number);
    run.step = 60000 / set.bpm * a / b;
    run.hands = Object.values(lines.hands).map(notes => notes.map(n => n.midi)); run.length = run.hands[0].length; run.free = free();
    say([['', piano ? '弹第一个音就开始' : free() ? '按自己的速度弹' : '按「开始」，跟着蓝色的音弹']]);
    waitButtons();
    if (free()) stopClock();
    wakeAudio().then(() => { if (run && !free()) startClock(); });
    wakeSound();
  }
  const need = () => review.has(id(run.combo)) ? 1 : Number(set.times);
  function drawCount() {                 // 「过关几个 / 一共几个」和这个调连对了几遍
    const bar = document.createElement('span'); bar.className = 'streak';
    if (need() > 1) bar.replaceChildren(...Array.from({length: need()}, (_, i) => { const e = document.createElement('i'); e.className = i < count ? 'on' : ''; return e; }));
    $('progress').className = 'counts'; $('progress').replaceChildren(bar, ...(total > 1 ? [`${total - queue.length} / ${total}`] : []));
  }
  function waitButtons() {
    const skip = mode === 'practice' && queue.length > 1 ? [button('跳过', () => { count = 0; queue.push(queue.shift()); begin(queue[0]); }, true)] : [];
    const start = piano ? [] : free() ? [button('弹完了', followed)] : [button('开始', () => go(performance.now()))];
    const back = document.createElement('a'); back.className = 'btn'; back.id = 'backToTasks'; back.href = page; back.textContent = '返回任务清单';
    const check = mode === 'practice' && finished && locked && set.goal === 'check' ? [button('随机抽查', startCheck)] : [];
    $('acts').replaceChildren(...(finished && fromTask ? [back] : []), ...check, ...start, ...skip, leave());
  }
  // 第一个音：从这里开始算时间
  function go(t) {
    if (!clock && !free()) return;
    clearTimers(); if (clock) alignClock(t);
    const again = Boolean(verdict), exam = $('play').classList.contains('exam');
    verdict = null; run.notes = []; run.ending = false; run.start = t; setState('play');
    lead = {at: 0, t, gap: 1200, seen: 0};
    $('result').replaceChildren(); $('toast').hidden = true;
    if (!exam) { if (again) { drawKeys(lines.hands, true); drawStaff(); } lookAt(0, true); ScaleStaff.track(camera); }
    if (piano) return later(watch, 200);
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
  function played(midi, t) {
    const gap = t - lastNote;
    drawKeysDown();
    if (gap < 30 && midi === lastMidi) return;               // 同一台琴有两个 MIDI 端口时，会收到两遍
    lastNote = t; lastMidi = midi; pressed[midi] = t;
    if (!run || !piano || run.state === 'rest') return;
    const tonic = midi % 12 === run.hands[0][0] % 12;
    if (run.state === 'wait') {
      // 重弹时要从主音开始，免得上一遍没弹完的音被当成新的一遍
      if ((!clock && !free()) || (verdict && (!tonic || gap < 300))) return;
      go(t);
    } else if (!$('play').classList.contains('exam') && tonic && restarted(midi, t)) { if (!retry) slip(run.combo); go(t); }
    run.notes.push({midi, t});
    const j = judgeNow(t);
    if (j.ended && !run.ending) { run.ending = true; later(finish, 350); }     // 全弹完了，不用等到点
    if ($('play').classList.contains('exam')) return;
    shift = j.shift; drawKeysDown();
    const near = Math.max(0, j.at);
    if (near > lead.at) lead = {...lead, at: near, t, gap: lead.at ? lead.gap * .7 + Math.min(1500, t - lead.t) * .3 : t - lead.t};
    j.items.forEach((item, i) => { if (Math.abs(i - near) > 2) return;
      for (const [hand, notes] of Object.entries(lines.hands)) {
        const midi = notes[i].midi + shift, hit = midi in item.hits, holding = down.has(midi) && item.hits[midi] === pressed[midi];      // 顶点前后有同一个音，只亮现在按着的那个
        paint(i, hand, item.wrong.length && !hit ? 'bad' : holding ? 'now' : '');
      } });
  }
  // 弹到一半从主音重来：现在不该弹主音，而且前面已经有错（自由速度时不用有错）
  function restarted(midi, t) {
    const j = judgeNow(t), near = Math.max(0, j.at);
    if (!run.hands.some(h => h[0] === midi - j.shift) || !free() && !j.items.some(x => x.state === 'wrong' || x.state === 'missed')) return false;
    return ![near - 1, near, near + 1, near + 2].some(i => j.items[i]?.missing.includes(midi));
  }

  /* ---------- 一遍结束 ---------- */
  // 哪个音有问题只标在谱子上；文字只说谱子上看不出来的事
  function reason() {
    return verdict.items.every(x => x.grade !== 'bad') ? [['time', '黄色太多']] : [];
  }
  // 谱子先停在哪里：第一个红的，没有红就第一个黄的
  function firstMark() {
    const {items} = verdict, bad = items.findIndex(x => x.grade === 'bad');
    return bad >= 0 ? bad : Math.max(0, items.findIndex(x => x.grade === 'fair'));
  }
  function say(list) { $('result').replaceChildren(...list.flatMap(([cls, text], i) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; return i ? [' · ', s] : [s]; })); }
  function finish() {
    if (run?.state !== 'play') return;
    clearTimers();
    if (!piano) return followed();
    verdict = judgeNow(); shift = verdict.shift;
    if (verdict.passed) pass(); else fail(run.combo);
  }
  function rest(then) { setState('rest'); $('acts').replaceChildren(leave()); later(then, verdict?.fair ? READ : REST); }
  function pass() {
    say([['good', '弹对了']]);
    if (mode === 'check' && !retry) {
      streak++; streakBar($('progress'), streak);
      return streak >= goal() ? complete() : rest(next);
    }
    drawStaff(); if (verdict.fair) lookAt(firstMark());
    if (retry) { retry = null; return rest(next); }
    counted();
  }
  // 练习里弹对了一遍
  function counted() {
    const combo = run.combo, key = id(combo), times = need();
    count++; drawCount();
    if (count < times) { if (piano) say([['good', `弹对了 · 连对 ${count} / ${times}`]]); return onward(combo); }
    queue.shift();
    if (slipped.has(key) && total > 1) { slipped.delete(key); review.add(key); queue.push(combo); }    // 弹错过：最后再考一遍
    else if (!missed.has(key)) remember(combo, -1);
    if (!queue.length) return complete();
    count = 0; drawCount();
    onward(queue[0]);
  }
  // 没接电钢琴时听不到第一个音：只点一次「开始」，以后隔四拍自动接着走，手不用离开琴
  function onward(combo) {
    if (piano) return rest(() => begin(combo));
    begin(combo); if (free()) return;
    say([['', '四拍后接着弹']]);
    const t = clock.origin + (Math.floor((performance.now() - clock.origin) / clock.beat) + 5) * clock.beat;
    later(() => go(t), t - performance.now());
  }
  // 记下弹错的调；练习时这个调从头数遍数
  function slip(combo) {
    const key = id(combo);
    missed.set(key, combo); remember(combo, 1);
    if (mode === 'practice') { count = 0; review.delete(key); slipped.add(key); drawCount(); }
  }
  // 弹错：看着谱子和错在哪里，直接从主音重弹，弹对了才换
  function fail(combo) {
    const first = firstMark(), exam = mode === 'check' && !retry;
    $('play').classList.remove('exam');
    $('play').classList.toggle('two', Object.keys(lines.hands).length > 1);
    drawKeys(lines.hands, true);
    say([...reason(), ['again', '从主音重弹']]);
    const wrong = verdict.items[first]?.wrong[0]; if (wrong !== undefined) keyEls[wrong - shift]?.classList.add('bad');
    setState('wait'); waitButtons();
    drawStaff(); lookAt(first);
    if (mode === 'practice' || exam) slip(combo);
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
  // 练习时直接改速度，从头数遍数。老师布置的不能比要求的慢
  const slowest = locked ? set.bpm : 30;
  function speed(change) {
    set.bpm = Math.max(slowest, Math.min(200, set.bpm + change)); store(); drawSetup();
    if (!run) return;
    if (mode === 'practice') startPractice(); else startCheck();
  }
  $('speedDown').addEventListener('click', () => speed(-5)); $('speedUp').addEventListener('click', () => speed(5));
  function startPractice(list = combos()) {
    mode = 'practice'; retry = null; count = 0; slipped = new Set(); review = new Set(); missed = new Map(); total = list.length; finished = false;
    queue = [...list].sort((a, b) => (misses[id(b)] || 0) - (misses[id(a)] || 0));
    begin(queue[0]);
  }
  const startCheck = () => { mode = 'check'; finished = false; streak = 0; retry = null; missed = new Map(); queue = shuffle(combos()); at = 0; begin(queue[0]); };

  /* ---------- 达标 ---------- */
  const task = new URLSearchParams(location.hash.slice(1)), page = task.get('page');
  const fromTask = locked && /^\/students\/[0-9a-f]{32}\/$/.test(page || '') && /^[\w./-]{1,100}$/.test(task.get('lesson') || '') && /^\d{1,2}$/.test(task.get('task') || '');
  if (fromTask) $('homeLink').href = page;
  let toastTimer = 0;
  function toast(text, more) {
    $('toast').firstElementChild.textContent = text; $('ticked').textContent = more; $('ticked').hidden = !more; $('toast').hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6000);
  }
  // 只在这台设备上记一笔；学员页（dashboard-tasks.js）看到后勾选并同步
  function markPassed() {
    if (!fromTask) return;
    try {
      const all = JSON.parse(localStorage.getItem(PASSED)) || {};
      all[`${page}|${task.get('lesson')}|${task.get('task')}`] = Date.now();
      localStorage.setItem(PASSED, JSON.stringify(all));
    } catch { /* 存不了就由学生自己勾 */ }
  }
  // 达标：只轻轻提醒一下，留在原来的页面，可以接着弹或者提速
  function complete() {
    const each = mode === 'practice', reached = !locked || (each ? set.goal === 'each' && total === combos().length : set.goal === 'check');
    const tick = fromTask && piano && reached;
    if (tick) { markPassed(); R.passed(); }
    toast(!piano ? '这一轮练完了' : each ? '熟练度已掌握' : '抽查已通过', tick ? '任务已自动勾选' : '');
    const onward = () => { if (each) startPractice(); else startCheck(); finished = piano; waitButtons(); };
    if (piano) rest(onward); else onward();
  }
  $('startPractice').addEventListener('click', async () => { await connect(); startPractice(); });
  $('startCheck').addEventListener('click', async () => { await connect(); startCheck(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !run) return;
    const combo = run.combo; stop(); say([['', '已暂停']]);
    $('acts').replaceChildren(button('继续', () => begin(combo)), leave());
  });
  drawSetup();
})();
