/* 陪练工具共用的部分：电钢琴（Web MIDI）、屏幕琴键和电脑键盘、节拍器、琴键图、成绩、提醒、记下通过。
   音阶练习、和弦连接都在用。以后新的练习从这里拿。 */
(() => {
  'use strict';
  const R = RemotePiano;                // 用手机或 iPad 看（remote.js，要先载入）
  const $ = id => document.getElementById(id), black = m => [1, 3, 6, 8, 10].includes(m % 12);

  /* ---------- 声音 ---------- */
  let audio = null;
  const wake = () => { audio ||= new (window.AudioContext || window.webkitAudioContext)(); return audio.resume(); };
  // 浏览器要等学生碰一下页面才准出声（弹电钢琴不算碰）
  const loud = () => audio?.state === 'running';
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { if (audio && !loud()) audio.resume(); }, true);

  /* ---------- 电钢琴：电脑的 Chrome / Edge；iPhone、iPad 不支持 ---------- */
  // press(键, 时刻, 离上一个音多久, 用什么弹)、release(键, 时刻)、change()：插上或拔掉；raw(data, 用什么弹)：原始消息，用来发声；
  // settings(设置)：扫码过来时，电脑上选好的。用什么弹：midi 电钢琴 / point 点屏幕 / type 电脑键盘
  function piano({press, release, change, raw, settings}) {
    let access = null, denied = false, on = false, lastNote = -1e9, lastMidi = 0;
    const down = new Set();
    function message({data, timeStamp}, how = 'midi') {
      if (how === 'midi') R.forward({data, timeStamp});
      const [status, midi, velocity] = data, kind = status & 0xf0;
      raw(data, how);
      if (kind === 0x90 && velocity > 0) {
        const t = timeStamp || performance.now(), gap = t - lastNote, twice = gap < 30 && midi === lastMidi;      // 同一台琴有两个端口时，会收到两遍
        down.add(midi); lastNote = t; lastMidi = midi;
        if (!twice) press(midi, t, gap, how);
      } else if (kind === 0x80 || kind === 0x90) { down.delete(midi); release(midi, timeStamp || performance.now()); }
    }
    function ports() {
      const inputs = [...access.inputs.values()].filter(i => i.state !== 'disconnected'), had = on;
      inputs.forEach(i => { i.onmidimessage = message; });
      on = inputs.length > 0;
      change(had !== on);
    }
    async function connect() {
      if (access || R.receiving || !navigator.requestMIDIAccess) return change(false);
      try { access = await navigator.requestMIDIAccess(); denied = false; access.onstatechange = ports; ports(); } catch { denied = true; change(false); }
    }
    if (R.receiving) R.receive({message, settings, change() { const had = on; on = R.on; if (!R.steady) down.clear(); change(had !== on); }});
    // 以前允许过就直接连上，不用再点
    else navigator.permissions?.query({name: 'midi'}).then(p => { if (p.state === 'granted') connect(); }).catch(() => {});
    return {
      connect, down, get on() { return on; },
      // 点屏幕或按电脑键盘：和电钢琴走同一条路
      tap(midi, pressed, how) { message({data: [pressed ? 0x90 : 0x80, midi, pressed ? 90 : 0], timeStamp: performance.now()}, how); },
      get steady() { return on && (!R.receiving || R.steady); },
      get label() { return R.receiving ? R.label : on ? '电钢琴已连接' : navigator.requestMIDIAccess ? (access ? '没找到电钢琴' : '连接电钢琴') : '连接电钢琴'; },
      get hint() {
        return R.receiving ? R.hint : on ? '' : !navigator.requestMIDIAccess ? '这台设备接不了电钢琴。把琴连到电脑，用 Chrome 打开本页，点「用手机或 iPad 看」，再用这台设备扫码。'
          : denied ? '浏览器没有允许使用 MIDI：点地址栏左边的图标，允许后刷新。' : access ? '用 USB 线把电钢琴连到电脑，打开电源，会自动认出来。' : '';
      }
    };
  }

  /* ---------- 屏幕琴键和电脑键盘 ---------- */
  // 两排字母各像一段琴键：Z S X D C … 从 low 开始，Q 2 W 3 E … 从 high 开始。按键的位置认字母，不受中文输入法影响
  const LOWER = 'KeyZ KeyS KeyX KeyD KeyC KeyV KeyG KeyB KeyH KeyN KeyJ KeyM Comma KeyL Period Semicolon Slash'.split(' ');
  const UPPER = 'KeyQ Digit2 KeyW Digit3 KeyE KeyR Digit5 KeyT Digit6 KeyY Digit7 KeyU KeyI Digit9 KeyO Digit0 KeyP BracketLeft Equal BracketRight'.split(' ');
  const SIGNS = {Comma: ',', Period: '.', Semicolon: ';', Slash: '/', BracketLeft: '[', BracketRight: ']', Equal: '='};
  const letter = code => SIGNS[code] || code.slice(-1), octaveOf = midi => midi - midi % 12;
  // host：琴键图；piano：上面的 piano()
  function screen({host, piano}) {
    let low = 48, high = 60;
    const touching = new Map(), typing = new Map(), desk = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const up = (map, id) => { if (map.has(id)) { piano.tap(map.get(id), false); map.delete(id); } };
    host.addEventListener('pointerdown', e => {
      const key = e.target.closest('.key');
      if (!key || e.button) return;
      e.preventDefault(); up(touching, e.pointerId);
      const midi = Number(key.dataset.midi);
      touching.set(e.pointerId, midi); piano.tap(midi, true, 'point');
    });
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => up(touching, e.pointerId));
    addEventListener('keydown', e => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !host.offsetParent || document.querySelector('dialog[open]') || e.target.closest?.('input')) return;
      const a = LOWER.indexOf(e.code), b = UPPER.indexOf(e.code);
      if (a < 0 && b < 0) return;
      e.preventDefault(); up(typing, e.code);
      const midi = b >= 0 ? high + b : low + a;
      typing.set(e.code, midi); piano.tap(midi, true, 'type');
    });
    addEventListener('keyup', e => up(typing, e.code));
    addEventListener('blur', () => { for (const map of [touching, typing]) for (const id of [...map.keys()]) up(map, id); });
    const labels = () => {
      const names = desk && !piano.on && !R.receiving;
      for (const key of host.children) {
        const m = Number(key.dataset.midi), code = names ? UPPER[m - high] || LOWER[m - low] : '';
        if (code) key.dataset.letter = letter(code); else delete key.dataset.letter;
      }
    };
    const covers = (list, from, size) => list.every(m => m >= from && m < from + size);
    // 只有一段音：两排接起来用。这段音放不下时，跟着弹到哪里往上往下移
    function one(all, soon) {
      const base = octaveOf(Math.min(...all));
      if (covers(all, base, 32)) low = base; else if (!covers(soon, low, 32)) low = octaveOf(Math.min(...soon));
      high = low + 12;
      labels();
    }
    // 双手：下排左手，上排右手
    const fit = (now, soon, size) => covers(soon, now, size) ? now : octaveOf(Math.min(...soon));
    function two(left, right) { low = fit(low, left, LOWER.length); high = fit(high, right, UPPER.length); labels(); }
    // 和弦：右手三个音都要有，左手只要在右手下面有一个根音
    function chord(right, root) {
      const base = octaveOf(right[0]), reach = right.at(-1) < base + 20;
      low = reach ? base - 12 : base; high = low + 12; labels();
      return root === undefined ? null : Array.from({length: right[0] - low}, (_, i) => low + i).find(m => m % 12 === root);
    }
    return {one, two, chord, labels};
  }

  /* ---------- 节拍器：一直响；小球像钟摆，摆到两头时正好是拍点。meter：一小节几拍，0 是不分强弱 ---------- */
  function metronome(ball) {
    let clock = null;                   // {origin 某一拍的时刻, beat 一拍几毫秒, next 下一个要排的拍, first 哪一拍是第一拍}
    const lag = () => audio ? (audio.outputLatency || audio.baseLatency || 0) * 1000 : 0;
    function click(at, strong) {
      if (!loud()) return;
      const o = audio.createOscillator(), g = audio.createGain(), t = Math.max(audio.currentTime, audio.currentTime + (at - performance.now() - lag()) / 1000);
      o.frequency.value = strong ? 1650 : 1100;
      g.gain.setValueAtTime(strong ? .5 : .35, t); g.gain.exponentialRampToValueAtTime(.001, t + .05);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .06);
      clock.queued = [...clock.queued.filter(q => q.at > performance.now()), {at, g}];
    }
    const strong = n => clock.meter > 0 && (n - clock.first) % clock.meter === 0;
    function tick() {                   // 只提前排 0.12 秒，这样学生一按键就能改拍点
      if (!clock) return;
      while (clock.origin + clock.next * clock.beat < performance.now() + 120 + lag()) { click(clock.origin + clock.next * clock.beat, strong(clock.next)); clock.next++; }
    }
    function swing(mine) {
      if (clock !== mine) return;
      const phase = (performance.now() - clock.origin) / clock.beat;
      ball.style.left = (1 - Math.cos(Math.PI * phase)) * 50 + '%';
      ball.classList.toggle('strong', strong(Math.round(phase)));
      requestAnimationFrame(() => swing(mine));
    }
    function stop() { if (!clock) return; clearInterval(clock.timer); clock.queued.forEach(q => q.g.disconnect()); clock = null; ball.style.left = ''; ball.classList.remove('strong'); }
    return {
      stop, get on() { return Boolean(clock); },
      start(bpm, meter = 0) {
        const beat = 60000 / bpm;
        if (clock?.beat === beat && clock.meter === meter) return;
        stop();
        clock = {beat, meter, first: 0, origin: performance.now() + 300, next: 0, queued: []};
        clock.timer = setInterval(tick, 25); swing(clock);
      },
      // 学生的第一个音就是拍点，也是小节的第一拍：节拍器从这里接着走
      align(t) {
        clock.queued.forEach(q => { if (q.at > t) q.g.disconnect(); });
        const n = Math.round((t - clock.origin) / clock.beat);
        clock.origin = t - n * clock.beat; clock.first = n; clock.next = n + 1; clock.queued = [];
        tick();
      },
      // 从现在起第几拍的时刻
      after(beats) { return clock.origin + (Math.floor((performance.now() - clock.origin) / clock.beat) + 1 + beats) * clock.beat; }
    };
  }

  /* ---------- 琴键图：放得下就画全部 88 键；放不下只画从 low 到 high（会补成整八度） ---------- */
  // 琴键都在真实的位置：dataset.midi 就是弹的那个键
  function keyboard(host, low, high) {
    const full = host.clientWidth >= 900;
    host.classList.toggle('full', full);
    low = full ? 21 : Math.max(21, low - low % 12); high = full ? 108 : Math.min(108, high + 11 - high % 12);
    const whites = [], keys = {};
    for (let m = low; m <= high; m++) if (!black(m)) whites.push(m);
    const w = 100 / whites.length;
    host.style.setProperty('--key', host.clientWidth / whites.length + 'px');      // 琴键的高度按宽度算，见 style.css
    host.replaceChildren(...Array.from({length: high - low + 1}, (_, i) => {
      const m = low + i, el = document.createElement('div'), b = black(m);
      el.className = 'key ' + (b ? 'black' : 'white');
      el.style.width = (b ? w * .6 : w) + '%'; el.style.left = (b ? (whites.indexOf(m - 1) + .7) * w : whites.indexOf(m) * w) + '%';
      el.dataset.midi = m; keys[m] = el; return el;
    }));
    return keys;
  }

  // 弹到画面外：整八度地移过去，正好看得到这个键。返回新的 [low, high]；本来就看得到时返回 null
  function around(keys, midi) {
    const list = Object.keys(keys).map(Number), low = Math.min(...list), high = Math.max(...list);
    if (!list.length || midi in keys || midi < 21 || midi > 108) return null;
    const move = midi < low ? -Math.ceil((low - midi) / 12) * 12 : Math.ceil((midi - high) / 12) * 12;
    return [low + move, high + move];
  }

  /* ---------- 从学员页的任务打开时，网址 # 后面写着是哪条任务；通过后记一笔，学员页看到就勾选 ---------- */
  const hash = new URLSearchParams(location.hash.slice(1)), page = hash.get('page');
  const valid = /^\/students\/[0-9a-f]{32}\/$/.test(page || '') && /^[\w./-]{1,100}$/.test(hash.get('lesson') || '') && /^\d{1,2}$/.test(hash.get('task') || '');
  function markPassed() {
    R.passed();
    try {
      const all = JSON.parse(localStorage.getItem('sheen.practicePassed')) || {};
      all[`${page}|${hash.get('lesson')}|${hash.get('task')}`] = Date.now();
      localStorage.setItem('sheen.practicePassed', JSON.stringify(all));
    } catch { /* 存不了就由学生自己勾 */ }
  }

  /* ---------- 上方的轻提醒：#toast 里有 b 和 span ---------- */
  let timer = 0;
  function toast(text, more = '') {
    const box = $('toast');
    box.firstElementChild.textContent = text; box.lastElementChild.textContent = more; box.lastElementChild.hidden = !more; box.hidden = false;
    clearTimeout(timer); timer = setTimeout(() => { box.hidden = true; }, 6000);
  }
  /* ---------- 成绩：弹完或按「结束」时看 ---------- */
  function tally() {
    const rows = new Map(), sum = {runs: 0, passed: 0, all: 0, right: 0};
    return {
      get empty() { return !sum.runs; }, get runs() { return sum.runs; }, get passed() { return sum.passed; },
      get percent() { return sum.all ? Math.floor(sum.right / sum.all * 100) : 0; },
      // 一遍：id、name 是哪个调；steps：每一步错在哪里，空的就是对
      add(id, name, steps, passed, combo) {
        const row = rows.get(id) || {id, name, combo, wrong: new Map()};
        rows.set(id, row); sum.runs++; sum.passed += passed ? 1 : 0; sum.all += steps.length; sum.right += steps.filter(list => !list.length).length;
        for (const what of steps.flat()) row.wrong.set(what, (row.wrong.get(what) || 0) + 1);
      },
      get text() { return `弹了 ${sum.runs} 遍，对了 ${sum.passed} 遍`; },
      get wrong() { return [...rows.values()].filter(r => r.wrong.size).map(r => ({...r, total: [...r.wrong.values()].reduce((a, b) => a + b, 0)})).sort((a, b) => b.total - a.total); }
    };
  }
  // 画在 #done 里：#score、#doneMeta、#errors
  function report(score) {
    const make = (tag, cls, ...inside) => { const e = document.createElement(tag); e.className = cls; e.append(...inside); return e; };
    $('score').replaceChildren(String(score.percent), make('small', '', '%')); $('doneMeta').textContent = score.text;
    $('errors').replaceChildren(...score.wrong.map(row => make('li', '', make('b', '', row.name), make('span', '',
      ...[...row.wrong].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([what, n]) => make('i', '', what, ...(n > 1 ? [make('small', '', `×${n}`)] : [])))))));
    $('errors').hidden = !score.wrong.length;
  }

  window.PracticeKit = {wake, get audio() { return audio; }, get loud() { return loud(); }, sleep: () => audio?.suspend(), piano, screen, metronome, keyboard, around, tally, report, task: {page: valid ? page : '', markPassed}, toast, black};
})();
