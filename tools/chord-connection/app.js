/* 和弦连接 · 页面。
   两种练法：逐个练（一个调连对几遍再换）、一口气连弹（按五度循环圈接着弹，弹错不停，弹完再练弹错的调）。
   上面的滑块切换练习和教师模式（?for=teacher）；带 keys= 的链接是老师布置的：打开直接就是练习页，学生只能调速度。 */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), C = Chords, K = PracticeKit, R = RemotePiano;
  const CHOICES = {
    mode: {major: '大调', minor: '小调'},
    hands: {r: '右手', b: '双手'},                                   // 双手：左手弹根音
    start: {0: '原位', 1: '第一转位', 2: '第二转位', r: '全部原位'},   // 右手第一个和弦的位置，后面就近接；全部原位是一把一把搬
    hint: {staff: '五线谱', name: '和弦名', key: '只有调名'},
    rhythm: {beat: '跟节拍器', free: '自由速度'},
    per: {4: '4', 2: '2', 1: '1'},                                   // 一个和弦几拍
    moves: C.MOVES,
    goal: {each: '逐个练', round: '连弹'},
    times: {1: '1', 2: '2', 3: '3', 5: '5', 10: '10'},
    sound: {off: '关', on: '开'}
  };
  const ORDER = {per: ['4', '2', '1'], moves: ['1451', '251', '16251', '16451', '15641', '14151', '151', '141']};
  const BEATS = {4: '四拍', 2: '两拍', 1: '一拍'};
  const STORE = 'sheen.chordConnection', MISSES = 'sheen.chordMisses', ALL = [...Array(12).keys()];

  /* ---------- 设置 ---------- */
  const set = {keys: ALL, mode: 'major', moves: '1451', hands: 'b', start: '0', hint: 'staff', rhythm: 'beat', bpm: 80, per: '2', goal: 'round', times: '3', sound: 'off'};
  const query = new URLSearchParams(location.search), locked = query.has('keys');
  let teacher = !locked && query.get('for') === 'teacher';
  const clean = from => {
    const keys = [...new Set(String(from.keys).split(','))].filter(k => /^\d+$/.test(k) && k < 12).map(Number).sort((a, b) => a - b);
    if (keys.length) set.keys = keys;
    for (const name of Object.keys(CHOICES)) if (Object.hasOwn(CHOICES[name], from[name])) set[name] = String(from[name]);
    if (from.bpm >= 30 && from.bpm <= 200) set.bpm = Math.round(from.bpm);
  };
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { /* 用默认设置 */ }
  clean(locked ? {sound: stored.sound, goal: 'each', ...Object.fromEntries(query)} : stored);
  const wanted = set.bpm, fromTask = locked && Boolean(K.task.page);      // 老师要求的速度；是不是从任务打开的
  const store = () => { try { localStorage.setItem(STORE, JSON.stringify(locked ? {...stored, sound: set.sound} : set)); } catch { /* 不保存 */ } };

  const free = () => set.rhythm === 'free', byRound = () => set.goal === 'round' && set.keys.length > 1;
  const playText = () => `${C.MOVES[set.moves]} · ${CHOICES.hands[set.hands]}${set.start === 'r' ? ' · 全部原位' : ` · 从${CHOICES.start[set.start]}开始`}`;
  const paceText = () => free() ? '自由速度' : `每个和弦${BEATS[set.per]}`;
  const namesText = () => C.inCircle(set.keys).map(pc => C.pretty(C.tonicName(set.mode, pc))).join(' ');
  const countText = () => set.keys.length === 1 ? C.title(set.mode, set.keys[0]) : `${set.keys.length} 个${CHOICES.mode[set.mode]}`;
  const goalText = () => byRound() ? '一口气弹完，全部弹对' : `${set.keys.length > 1 ? '每个调' : ''}连对 ${set.times} 遍`;
  function chip(label, on, act, full = label) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', on);
    if (full !== label) b.setAttribute('aria-label', full);
    b.addEventListener('click', () => { act(); store(); drawSetup(); });
    return b;
  }
  // 滑块：白色的那一块滑到选中的按钮下面
  function thumbs() {
    for (const seg of document.querySelectorAll('.seg')) {
      if (seg.style.getPropertyValue('--w')) seg.classList.add('placed');
      const on = seg.querySelector('[aria-pressed=true]');
      if (on?.offsetWidth) { seg.style.setProperty('--x', on.offsetLeft + 'px'); seg.style.setProperty('--w', on.offsetWidth + 'px'); }
    }
  }
  const UNIT = {start: v => v === 'r' ? '全部用原位' : `从${CHOICES.start[v]}开始`, per: v => `每个和弦${BEATS[v]}`, times: v => `连对 ${v} 遍`};
  // 教师模式：网址点一下就打开，看到的和学生一样
  function drawLink() {
    if (!teacher) return;
    const url = set.keys.length ? assignment() : '';
    $('link').textContent = url.replace(/^https?:\/\//, '') || '请选调';
    if (url) $('link').href = url; else $('link').removeAttribute('href');
  }
  function drawSetup() {
    const focus = document.activeElement?.closest?.('[data-set], #mode'), index = focus ? [...focus.querySelectorAll('button')].indexOf(document.activeElement) : -1;
    const box = name => document.querySelector(`[data-set=${name}]`), total = set.keys.length;
    $('mode').replaceChildren(...['练习', '教师模式'].map((name, i) => chip(name, teacher === Boolean(i), () => { teacher = Boolean(i); history.replaceState(null, '', teacher ? '?for=teacher' : location.pathname); })));
    let white = 0;
    box('keys').replaceChildren(...ALL.map(pc => {
      const b = chip(C.pretty(C.tonicName(set.mode, pc)), set.keys.includes(pc), () => { set.keys = (set.keys.includes(pc) ? set.keys.filter(k => k !== pc) : [...set.keys, pc]).sort((a, b) => a - b); });
      b.className = C.black(pc) ? 'black' : 'white'; b.style.setProperty('--n', C.black(pc) ? white : white++);
      return b;
    }));
    $('allKeys').textContent = total === 12 ? '取消全选' : '全选';
    for (const name of Object.keys(CHOICES)) box(name).replaceChildren(...(ORDER[name] || Object.keys(CHOICES[name]))
      .map(id => chip(CHOICES[name][id], set[name] === id, () => { set[name] = id; if (name === 'sound') wakeSound(); }, UNIT[name]?.(id))));
    $('bpm').closest('.row').hidden = box('per').closest('.row').hidden = free();
    box('goal').hidden = !teacher || total < 2; box('times').closest('.row').hidden = teacher && byRound();
    $('bpm').value = set.bpm;
    $('summary').textContent = total ? countText() : '请选调';
    $('summary').hidden = teacher; $('more').hidden = teacher || !navigator.requestMIDIAccess;
    // 深色按钮：老师布置的目标；自己练时，选了多个调就是连弹
    const round = total > 1;
    $('startRound').hidden = teacher || !round; $('startEach').hidden = teacher; $('startEach').className = round ? 'link' : 'btn';
    $('startEach').textContent = round ? '逐个练' : '开始练习'; $('startEach').disabled = $('copy').disabled = !total;
    $('link').hidden = $('copy').hidden = $('note').hidden = !teacher;
    $('midi').classList.toggle('off', teacher); showMidi();
    drawLink();
    if (focus && index >= 0) focus.querySelectorAll('button')[index]?.focus();
    thumbs();
  }
  // 只改数字，不重画按钮：输完速度直接去点别的按钮时，那一下才不会落空
  const setBpm = v => { if (v >= 30 && v <= 200) set.bpm = Math.round(v); store(); $('bpm').value = set.bpm; drawLink(); };
  $('bpm').addEventListener('change', e => setBpm(Number(e.target.value)));
  $('slower').addEventListener('click', () => setBpm(Math.max(30, set.bpm - 5)));
  $('faster').addEventListener('click', () => setBpm(Math.min(200, set.bpm + 5)));
  $('allKeys').addEventListener('click', () => { set.keys = set.keys.length === 12 ? [] : ALL; store(); drawSetup(); });
  $('morePanel').addEventListener('toggle', thumbs); addEventListener('resize', thumbs); document.fonts?.ready.then(thumbs);

  /* ---------- 教师模式：选好就有链接，不用账号 ---------- */
  function assignment() {
    const pace = free() ? {} : {bpm: set.bpm, per: set.per}, last = byRound() ? {goal: 'round'} : {goal: 'each', times: set.times};
    const all = {keys: set.keys, mode: set.mode, moves: set.moves, hands: set.hands, start: set.start, hint: set.hint, rhythm: set.rhythm, ...pace, ...last};
    return location.origin + location.pathname + '?' + Object.entries(all).map(([k, v]) => `${k}=${v}`).join('&');
  }
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(assignment()); $('copy').textContent = '已复制'; } catch { prompt('复制这个链接', assignment()); }
    setTimeout(() => { $('copy').textContent = '复制链接'; }, 2000);
  });

  /* ---------- 电钢琴、声音、节拍器 ---------- */
  // 点屏幕、按电脑键盘时一定出声；接电钢琴时，由学生决定要不要电脑出声
  const loadSound = () => { K.wake(); PianoSound.load(K.audio); };
  function wakeSound() { if (set.sound === 'on' || !piano.on) loadSound(); else PianoSound.silence(); }
  const piano = K.piano({
    raw: (data, how) => { if (how !== 'midi') loadSound(); if (K.audio && (how !== 'midi' || !R.receiving && set.sound === 'on')) PianoSound.play(data); },
    press: played, release(midi, t) { const n = run?.notes.findLast(x => x.midi === midi); if (n?.up === Infinity) n.up = t; showDown(); },
    settings: from => { if (locked || run) return; clean({...from, sound: set.sound}); store(); drawSetup(); },
    change: moved => { showMidi(); if (moved && run) { follow = false; begin(); } }             // 中途插上或拔掉电钢琴
  });
  let asked = false, keyboard = null;   // 按过「连接电钢琴」才说怎么连
  function showMidi() {
    $('midi').classList.toggle('on', piano.steady); R.ready(piano.on); $('midi').lastElementChild.textContent = piano.label;
    const hint = asked || R.receiving ? piano.hint : '';
    $('midiHint').textContent = hint; $('midiHint').hidden = !hint || teacher;
    $('soundToggle').hidden = !piano.on || R.receiving; $('soundToggle').setAttribute('aria-pressed', set.sound === 'on');
    keyboard?.labels();
  }
  $('midi').addEventListener('click', () => { asked = true; piano.connect(); });
  $('soundToggle').addEventListener('click', () => { set.sound = set.sound === 'on' ? 'off' : 'on'; store(); wakeSound(); drawSetup(); });
  let resume = null;                    // 传到手机或 iPad 时，这边停下（不然两边都响节拍器），断开后接着练
  if (!R.receiving) R.setup({
    settings: () => set, passed: () => { if (fromTask) K.task.markPassed(); },
    start: () => setTimeout(() => { if (run) { stop(); resume = begin; } wakeSound(); }),
    stop() { resume?.(); resume = null; }
  });
  const beat = K.metronome($('ball'));

  /* ---------- 琴键：浅色是接下来要弹的和弦，深蓝是正在按的 ---------- */
  let keyEls = {}, shift = 0, wrongKeys = [];
  keyboard = K.screen({host: $('keys'), piano});      // shift：学生在高或低几个八度的地方弹；琴键画在真实的位置
  function drawKeys(chords, range) {
    const all = chords.flatMap(c => [...c.r, ...(c.l ? [c.l] : [])]).map(n => n.midi + shift), low = Math.min(...all);
    let high = Math.max(...all);
    while (high - low < 24) high += 12;
    keyEls = K.keyboard($('keys'), ...(range || [low, high])); keyboard.labels();
  }
  // 换了八度，或者弹到画面外：琴键跟过去，提示重新画
  function followKeys(midi, moved) {
    if (!run) return;
    if (moved) drawKeys(run.chords);
    const range = K.around(keyEls, midi);
    if (range) drawKeys(run.chords, range);
    if (moved || range) aim(aimed);
  }
  let aimed = 0;
  function aim(i) {
    aimed = i;
    const target = run.chords[i], c = run.helped ? target : null;
    const near = target && keyboard.chord(target.r.map(n => n.midi + shift), target.l ? target.root : undefined);
    for (const el of Object.values(keyEls)) { el.classList.remove('to-r', 'to-l'); el.replaceChildren(); }
    if (!c) return;
    const put = (n, name, text) => { const el = keyEls[n.midi], s = document.createElement('span'); if (!el) return; s.textContent = text; s.className = name === 'to-r' ? 'r' : 'l'; el.classList.add(name); el.append(s); };
    c.r.forEach((n, k) => put({midi: n.midi + shift}, 'to-r', c.fingers[k]));
    if (c.l) put(piano.on || !matchMedia('(hover: hover)').matches || !near || keyEls[c.l.midi + shift]?.dataset.letter ? {midi: c.l.midi + shift} : {midi: near}, 'to-l', '左');
  }
  function showDown() {
    for (const [m, el] of Object.entries(keyEls)) { const real = Number(m); el.classList.toggle('on', piano.down.has(real)); el.classList.toggle('bad', wrongKeys.includes(real)); }
  }

  /* ---------- 一遍 ---------- */
  /* run.state：wait 等第一个和弦 / play 正在弹 / rest 弹完了，马上接着来。手不用离开琴，只有按「结束」才停。
     way：each 逐个练 / fix 连弹后补练弹错的调（弹对一遍就过，然后再来一圈）/ round 连弹 */
  const REST = 1300, READ = 2400, REVIEW = 4500;
  let run = null, way = 'each', queue = [], count = 0, total = 0, timers = [], retry = false;
  let follow = false, score = K.tally(), practising = [];        // follow：跟着节拍器在别的琴上弹，系统听不到，由学生自己判断

  let slipped = new Set(), review = new Set(), missed = new Set(), staff = null, verdict = null, lead = null, settled = 0;
  const id = pc => `${set.mode}-${pc}-${set.moves}-${set.start}`;
  let misses = {};
  try { misses = JSON.parse(localStorage.getItem(MISSES)) || {}; } catch { /* 没有记录 */ }
  function remember(pc, change) {
    misses[id(pc)] = Math.max(0, Math.min(20, (misses[id(pc)] || 0) + change));
    try { localStorage.setItem(MISSES, JSON.stringify(misses)); } catch { /* 不保存 */ }
  }
  ScaleStaff.slide($('staff'));
  const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); }, clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  function show(name) { for (const s of ['setup', 'play', 'done']) $(s).hidden = s !== name; $('foot').hidden = name !== 'setup'; $('mode').hidden = locked || name !== 'setup'; if (name === 'setup') thumbs(); scrollTo(0, 0); }
  function setState(state) { run.state = state; $('play').dataset.state = state; }
  function stop() { clearTimers(); beat.stop(); run = null; if (set.sound === 'off') K.sleep(); }
  function button(label, act, quiet) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (quiet ? ' quiet' : ''); b.textContent = label; b.addEventListener('click', act); return b; }
  const leave = () => button('结束', finishAll, true);
  // 离开练习：弹过就看成绩，没弹过直接回去
  function finishAll() {
    stop(); $('progress').replaceChildren(); $('toast').hidden = true;
    if (!score.empty) return results('');
    if (locked) start(goal); else show('setup');
  }
  // passed：达标时写的话
  function results(passed, tick) {
    $('doneTitle').textContent = passed || '练习结果'; $('doneTitle').className = passed ? 'good' : '';
    $('ticked').textContent = tick ? '任务已自动勾选' : ''; $('ticked').hidden = !tick;
    K.report(score);
    const weak = score.wrong.map(row => row.combo), acts = [];
    if (tick) { const back = document.createElement('a'); back.className = 'btn'; back.id = 'backToTasks'; back.href = K.task.page; back.textContent = '返回任务清单'; acts.push(back); }
    else if (weak.length && set.keys.length > 1) acts.push(button('只练弹错的', () => start('each', weak)));
    acts.push(button('再来一遍', () => start(main), acts.length > 0));
    if (!locked) acts.push(button('返回设置', () => show('setup'), true));
    $('doneActs').replaceChildren(...acts); show('done'); acts[0].focus({preventScroll: true});
  }
  const say = (cls, text) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; $('result').replaceChildren(s); };
  const need = () => way === 'fix' || review.has(queue[0]) ? 1 : Number(set.times);
  const keyText = pc => C.pretty(C.tonicName(set.mode, pc));

  // 弹完后每个和弦的结果；弹到一半停了，后面没弹的不标
  function gradeOf(j, i) {
    const x = j.items[i];
    if (i > j.at) return null;
    const right = x.want.flatMap((m, k) => m in x.hits ? [] : [k]), left = x.noLeft;
    if (x.wrong.length) return {level: 'bad', sign: 'cross', right, left};
    if (!x.full) return {level: 'bad', sign: x.played ? 'cross' : 'ring', right, left};
    if (x.grade === 'good') return {level: 'good', sign: 'dot', right: [], left: false};
    return {level: x.grade, sign: x.offset < 0 && !x.late ? 'left' : 'right', right: [], left: false};
  }
  function drawBoard(j) {
    const staves = run.helped, hidden = set.hint === 'key' && !staves;
    $('play').classList.toggle('exam', hidden); $('links').hidden = !staves;
    staff = null;
    if (!hidden) staff = ChordStaff.draw($('staff'), {chords: run.chords, mode: set.mode, titles: way === 'round', staves, wide: set.moves.length > 4 ? 124 : 150, grade: j && (i => gradeOf(j, i))});
    const seen = new Set(j ? j.items.map((_, i) => gradeOf(j, i)).filter(g => g && g.level !== 'good').map(g => g.sign) : []);
    $('legend').hidden = !seen.size;
    for (const el of $('legend').children) el.hidden = !seen.has(el.dataset.sign);
    if (staff) ScaleStaff.edges();
  }
  const lookAt = (i, now) => { if (staff) ScaleStaff.follow(staff.xOf(i), now); };
  // 谱子匀速走：跟拍时按节拍器的时间，自由速度时按学生最近的快慢；只往前，不回头
  function camera() {
    if (run?.state === 'play') {
      const now = performance.now();
      const at = run.free ? lead.at + Math.min(1, (now - lead.t) / lead.gap) : Math.min((now - run.start) / run.step, follow ? Infinity : lead.at + 2);
      lead.seen = Math.max(lead.seen, Math.min(run.chords.length - 1, at));
    }
    return staff ? staff.xOf(lead.seen) : 0;
  }
  // 标题和一圈里的位置
  function heading(i) {
    const c = run.chords[Math.min(i, run.chords.length - 1)], keys = run.keys, at = keys.indexOf(c.pc);
    if (run.heading === at) return;
    run.heading = at;
    const next = way === 'round' && at + 1 < keys.length ? document.createElement('small') : null;
    if (next) next.textContent = '下一个 ' + keyText(keys[at + 1]);
    $('keyName').replaceChildren(C.title(set.mode, c.pc), ...(next ? [next] : []));
    [...$('track').children].forEach((el, k) => el.classList.toggle('on', k === at));
  }
  function drawProgress() {
    $('progress').className = 'counts';
    if (way === 'round') return $('progress').replaceChildren();
    const bar = document.createElement('span'); bar.className = 'streak';
    if (need() > 1) bar.replaceChildren(...Array.from({length: need()}, (_, i) => { const e = document.createElement('i'); e.className = i < count ? 'on' : ''; return e; }));
    $('progress').replaceChildren(bar, ...(total > 1 ? [`${total - queue.length} / ${total}`] : []));
  }
  // 准备好一遍：逐个练是 queue 的第一个调，连弹是全部
  function begin() {
    clearTimers();
    const keys = way === 'round' ? C.inCircle(set.keys) : [queue[0]], step = 60000 / set.bpm * Number(set.per);
    const chords = keys.flatMap(pc => C.build({pc, mode: set.mode, moves: set.moves, start: set.start === 'r' ? 'r' : Number(set.start), hands: set.hands}));
    run = {keys, chords, step, notes: [], free: free(), tap: false, helped: set.hint === 'staff' || retry || way === 'fix'};
    verdict = null; wrongKeys = [];
    if (chords.some(c => [...c.r, ...(c.l ? [c.l] : [])].some(n => n.midi + shift < 21 || n.midi + shift > 108))) shift = 0;      // 上一遍在哪个八度弹，这一遍也画在那里
    $('track').hidden = way !== 'round';
    $('track').replaceChildren(...(way === 'round' ? keys.map(pc => { const s = document.createElement('span'); s.textContent = keyText(pc); return s; }) : []));
    $('playMeta').textContent = [playText(), paceText(), ...(locked ? [`目标${free() ? '' : ` ♩ = ${wanted}`} ${goalText()}`] : [])].join(' · ');
    $('speedNow').textContent = `♩ = ${set.bpm}`; $('speedDown').disabled = set.bpm <= 30; $('speedUp').disabled = set.bpm >= 200;
    show('play'); setState('wait'); heading(0); drawProgress(); drawKeys(chords); drawBoard(); showMidi(); aim(0); showDown(); lookAt(0, true);
    say('', !follow ? piano.on ? '弹第一个和弦就开始' : '把一个和弦的音弹齐，就到下一个' : free() ? '按自己的速度弹' : '跟着蓝色的和弦弹');
    waitButtons();
    if (free() || !piano.on && !follow) beat.stop(); else beat.start(set.bpm);
    $('speed').hidden = $('swing').hidden = !beat.on;
    const mine = run; K.wake().then(() => { if (run === mine && run.state === 'wait') waitButtons(); });      // 出得了声以后，收起「打开声音」
    wakeSound();
  }
  function waitButtons() {
    const skip = way !== 'round' && queue.length > 1 ? [button('跳过', () => { count = 0; queue.push(queue.shift()); retry = false; begin(); }, true)] : [];
    const begins = piano.on ? [] : !follow ? [button('在别的琴上弹', () => { follow = true; begin(); if (!free()) go(performance.now() + 60); }, true)]
      : free() ? [button('弹完了', followed)] : [button('开始', () => go(performance.now()))];
    const sound = beat.on && !K.loud ? [button('打开声音', () => K.wake().then(() => { if (run?.state === 'wait') waitButtons(); }))] : [];
    $('acts').replaceChildren(...sound, ...begins, ...skip, ...(locked && score.empty ? [] : [leave()]));
  }
  // 第一个和弦：从这里开始算时间
  function go(t, notes = [], how) {
    clearTimers(); run.tap = Boolean(how) && how !== 'midi'; run.free = free() || run.tap;      // 点着弹：弹齐一个再到下一个，不看节奏
    if (run.free) beat.stop(); else { beat.start(set.bpm); beat.align(t); }
    $('swing').hidden = run.free;
    const again = verdict || settled; verdict = null; settled = 0; wrongKeys = [];
    Object.assign(run, {notes, ending: false, start: t}); setState('play');
    lead = {at: 0, t, gap: 1500, seen: 0};
    $('result').replaceChildren(); $('toast').hidden = true;
    if (again) { drawBoard(); for (const el of $('track').children) el.className = ''; run.heading = -1; }
    heading(0); lookAt(0, true); if (staff) ScaleStaff.track(camera);
    if (!follow) return later(watch, 200);
    for (let i = 0; i < run.chords.length; i++) later(() => { staff?.paint(i - 1, ''); staff?.paint(i, 'now'); heading(i); aim(i); }, t + i * run.step - performance.now());
    later(finish, t + (run.chords.length - .3) * run.step - performance.now());
  }
  const judgeNow = (now = performance.now()) => run.tap ? ChordJudge.tap(run) : ChordJudge.judge({...run, now});
  function watch() { if (run?.state !== 'play') return; if (judgeNow().over) return finish(); later(watch, 200); }
  function played(midi, t, gap, how) {
    followKeys(midi);
    if (!run) return showDown();
    // 不停手接着弹下一遍：上一遍马上算完，这个音就是新的一遍的开头
    const leads = () => run.chords[0].r.some(n => (n.midi - midi) % 12 === 0);
    if (run.state === 'play' && run.ending && gap > 120 && leads() && judgeNow(t).complete) finish();
    if (run?.state === 'rest') {
      if (!run.then || gap <= 120) return showDown();
      clearTimers(); run.then();
      if (!leads()) return showDown();
    }
    if (follow) { if (run.state !== 'wait') return showDown(); follow = false; }
    if (run.state === 'wait') {
      // 重弹时要从第一个和弦开始，免得上一遍没弹完的音被当成新的一遍
      const mine = leads();
      if (verdict && (!mine || gap < 300)) return showDown();
      go(t, [], how);
    }
    run.notes.push({midi, t, up: Infinity});
    const from = run.tap ? null : restarted();
    if (from) { record(judgeNow(t), true); if (way !== 'round') slip(run.keys[0]); go(from[0].t, from, how); }
    const j = judgeNow(t), now = Math.max(0, j.at), item = j.items[now];
    if (j.ended && !run.ending) { run.ending = true; later(finish, run.tap ? 350 : Math.max(350, ChordJudge.spread(run.step, run.free) + 80)); }
    const old = shift;
    if (Object.keys(item.hits).length) shift = item.shift;
    followKeys(midi, shift !== old); wrongKeys = item.wrong; showDown();
    if (now > lead.at) lead = {...lead, at: now, t, gap: lead.at ? lead.gap * .7 + Math.min(3000, t - lead.t) * .3 : t - lead.t};
    heading(now);
    // 弹对了这个和弦，琴键上就提示下一个
    aim(item.full ? now + 1 : now);
    if (staff) for (let i = Math.max(0, now - 3); i <= Math.min(run.chords.length - 1, now + 1); i++) staff.paint(i, i === now ? 'now' : '');
    // 已经过去的和弦马上标出对错
    for (let i = Math.max(0, settled - 2); i < now; i++) staff?.sign(i, gradeOf(j, i));
    settled = now;
    if (way === 'round') run.keys.forEach((pc, k) => { const end = (k + 1) * set.moves.length; if (end <= now) mark(k, keyOk(j, pc)); });
  }
  const mark = (k, ok) => { const el = $('track').children[k]; el.classList.toggle('ok', ok); el.classList.toggle('no', !ok); };
  function keyOk(j, pc) { const part = j.items.filter((_, i) => run.chords[i].pc === pc); return part.every(x => x.grade !== 'bad') && part.filter(x => x.grade === 'fair').length <= 1; }
  // 弹到一半从头重来：刚弹完整的第一个和弦，但现在不该弹它，而且前面已经有错（自由速度时不用有错）
  function restarted() {
    const groups = ChordJudge.group(run.notes, ChordJudge.spread(run.step, run.free)), last = groups.at(-1);
    if (groups.length < 2) return null;
    const b = ChordJudge.best(run.chords[0], last);
    if (b.share < 1 || b.wrong.length) return null;
    const j = judgeNow(last.at(-1).t), c = run.chords[j.at];
    if (c && c.num === run.chords[0].num && c.pc === run.chords[0].pc && j.items[j.at].full && j.at > 0 && !j.items.slice(0, j.at).some(x => !x.played)) return null;
    if (j.at === 0 && j.items[0].full && !j.items[0].wrong.length) return null;       // 同一个和弦又弹了一次
    return run.free || j.items.slice(0, j.at + 1).some(x => x.grade === 'bad') ? last : null;
  }

  /* ---------- 一遍结束 ---------- */
  const firstMark = () => { const bad = verdict.items.findIndex(x => x.grade === 'bad'); return bad >= 0 ? Math.min(bad, run.chords.length - 1) : Math.max(0, verdict.items.findIndex(x => x.grade === 'fair')); };
  function rest(then, ms = verdict?.fair ? READ : REST, last) { setState('rest'); run.then = last ? null : then;      // last：练完了，后面是成绩页，不能跳过
    $('acts').replaceChildren(leave()); later(then, ms); }
  function finish() {
    if (run?.state !== 'play') return;
    clearTimers();
    if (follow) return followed();
    verdict = judgeNow(); shift = verdict.items[Math.max(0, verdict.at)].shift; wrongKeys = []; showDown(); record(verdict);
    if (way === 'round') return roundDone();
    if (!verdict.passed) return fail();
    say('good', '弹对了'); drawBoard(verdict); lookAt(verdict.fair ? firstMark() : run.chords.length - 1);
    retry = false; counted();
  }
  // 记进成绩：每个和弦对不对。partly：弹到一半重来的，只算弹到的
  function record(j, partly) {
    const upto = partly || j.halted ? j.at + 1 : run.chords.length;
    run.keys.forEach((pc, k) => {
      const from = k * set.moves.length, items = j.items.slice(from, Math.min(upto, from + set.moves.length));
      if (!items.length) return;
      const steps = items.map((x, i) => x.grade !== 'bad' ? [] : [x.full && !x.wrong.length ? '节奏' : run.chords[from + i].name]);
      score.add(id(pc), C.title(set.mode, pc), steps, items.length === set.moves.length && steps.every(x => !x.length), pc);
    });
  }
  // 弹对了一遍
  function counted() {
    const pc = queue[0], times = need();
    count++; drawProgress();
    if (count < times) { if (!follow) say('good', `弹对了 · 连对 ${count} / ${times}`); return onward(); }
    queue.shift();
    if (way === 'each' && slipped.has(pc) && total > 1) { slipped.delete(pc); review.add(pc); queue.push(pc); }      // 弹错过：最后再考一遍
    else if (!missed.has(pc)) remember(pc, -1);
    if (queue.length) { count = 0; drawProgress(); return onward(); }
    if (way === 'fix') { say('good', '都补上了，再来一圈'); way = 'round'; return onward(READ); }
    complete();
  }
  // 没接电钢琴时听不到第一个和弦：只点一次「开始」，以后隔四拍自动接着走
  function onward(ms) {
    if (!follow) return rest(begin, ms);
    begin(); if (free()) return;
    say('', '四拍后接着弹');
    const t = beat.after(4); later(() => go(t), t - performance.now());
  }
  function slip(pc) { missed.add(pc); remember(pc, 1); count = 0; review.delete(pc); slipped.add(pc); drawProgress(); }
  // 弹错：看着谱子和错在哪里，直接从头重弹
  function fail() {
    retry = run.helped = true; slip(queue[0]);
    const wrong = verdict.items.filter(x => x.grade === 'bad');
    say('again', !wrong.length ? '黄色太多，从头再弹' : wrong.every(x => x.moved) ? '和弦对了，位置不对。看蓝色的琴键，从头再弹' : '从头再弹');
    setState('wait'); waitButtons(); drawBoard(verdict); aim(0); lookAt(firstMark());
  }
  // 连弹完一圈：全对就通过；有错就先补练那几个调，再来一圈
  function roundDone() {
    const reached = verdict.halted ? run.chords[verdict.at].pc : null, stopAt = verdict.halted ? run.keys.indexOf(reached) : run.keys.length;
    const wrong = run.keys.filter((pc, k) => k <= stopAt && !keyOk(verdict, pc) || k === stopAt);
    run.keys.forEach((pc, k) => { $('track').children[k].classList.remove('on'); if (k <= stopAt) mark(k, !wrong.includes(pc)); });
    run.helped ||= wrong.length > 0; drawBoard(verdict);
    if (!wrong.length && verdict.passed) { run.keys.forEach(pc => { if (!missed.has(pc)) remember(pc, -1); }); return complete(); }
    if (!wrong.length) { say('time', '黄色太多，再来一圈'); lookAt(firstMark()); return rest(begin, REVIEW, true); }
    wrong.forEach(pc => { missed.add(pc); remember(pc, 1); });
    say('again', `${verdict.halted ? '断在这里' : '弹完了一圈'}，先补练 ${wrong.map(keyText).join('、')}`);
    lookAt(firstMark()); way = 'fix'; queue = wrong; total = wrong.length; count = 0; retry = false;
    rest(begin, REVIEW, true);
  }
  const followed = () => way === 'round' ? complete() : counted();
  // 练习时直接改速度，从头数遍数。老师布置的也可以先放慢，回到老师的速度才算达标
  function speed(change) {
    set.bpm = Math.max(30, Math.min(200, set.bpm + change)); store(); drawSetup();
    if (run) start(way === 'each' ? 'each' : 'round', practising, true);
  }
  $('speedDown').addEventListener('click', () => speed(-5)); $('speedUp').addEventListener('click', () => speed(5));
  let goal = 'each', main = 'each';     // goal：这次的练法，补练时 way 是 fix，goal 还是 round；main：成绩页「再来一遍」用的
  // list：练哪几个调；keep：接着算同一份成绩
  function start(name, list = set.keys, keep) {
    if (!keep) score = K.tally();
    if (list.length === set.keys.length) main = name;
    goal = way = name; practising = list; retry = false; count = 0; slipped = new Set(); review = new Set(); missed = new Set(); total = list.length;
    queue = C.inCircle(list).sort((a, b) => (misses[id(b)] || 0) - (misses[id(a)] || 0));      // 常错的调先练
    begin();
  }
  function complete() {
    if (follow) { K.toast('这一轮练完了'); return start(goal, practising); }
    const all = practising.length === set.keys.length, reached = all && goal === (byRound() ? 'round' : 'each'), slow = locked && !free() && set.bpm < wanted;
    const tick = fromTask && piano.on && reached && !slow;
    if (tick) K.task.markPassed();
    const title = slow ? `弹对了，再加快到 ♩ = ${wanted}` : goal === 'round' ? '一口气弹完，全部弹对' : all ? '熟练度已掌握' : '弹错的都练好了';
    rest(() => { stop(); $('progress').replaceChildren(); results(title, tick); }, undefined, true);
  }
  $('startEach').addEventListener('click', () => { piano.connect(); start('each'); });
  $('startRound').addEventListener('click', () => { piano.connect(); start('round'); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !run) return;
    stop(); say('', '已暂停');
    $('acts').replaceChildren(button('继续', begin), leave());
  });
  drawSetup();
  // 老师布置的：没有首页，直接就是练习页
  if (locked) start(byRound() ? 'round' : 'each');
})();
