/* 陪练工具共用的部分：电钢琴（Web MIDI）、节拍器、琴键图、提醒、记下通过。
   和弦连接在用；音阶练习的 app.js 里还是自己的一份（先做的）。以后新的练习从这里拿。 */
(() => {
  'use strict';
  const R = RemotePiano;                // 用手机或 iPad 看（remote.js，要先载入）
  const $ = id => document.getElementById(id), black = m => [1, 3, 6, 8, 10].includes(m % 12);

  /* ---------- 声音 ---------- */
  let audio = null;
  const wake = () => { audio ||= new (window.AudioContext || window.webkitAudioContext)(); return audio.resume(); };

  /* ---------- 电钢琴：电脑的 Chrome / Edge；iPhone、iPad 不支持 ---------- */
  // press(键, 时刻)、release()、change()：插上或拔掉；raw(data)：原始消息，用来发声；settings(设置)：扫码过来时，电脑上选好的
  function piano({press, release, change, raw, settings}) {
    let access = null, denied = false, on = false, lastNote = -1e9, lastMidi = 0;
    const down = new Set();
    function message({data, timeStamp}) {
      R.forward({data, timeStamp});
      const [status, midi, velocity] = data, kind = status & 0xf0;
      raw(data);
      if (kind === 0x90 && velocity > 0) {
        const t = timeStamp || performance.now(), gap = t - lastNote, twice = gap < 30 && midi === lastMidi;      // 同一台琴有两个端口时，会收到两遍
        down.add(midi); lastNote = t; lastMidi = midi;
        if (!twice) press(midi, t, gap);
      } else if (kind === 0x80 || kind === 0x90) { down.delete(midi); release(); }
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
      get steady() { return on && (!R.receiving || R.steady); },
      get label() { return R.receiving ? R.label : on ? '电钢琴已连接' : navigator.requestMIDIAccess ? (access ? '没找到电钢琴' : '连接电钢琴') : '跟着节拍器练'; },
      get hint() {
        return R.receiving ? R.hint : on ? '' : !navigator.requestMIDIAccess ? '这个浏览器接不了电钢琴。琴连着电脑时，在电脑上点「用手机或 iPad 看」，扫码就能用；也可以只跟着节拍器练。'
          : denied ? '浏览器没有允许使用 MIDI：点地址栏左边的图标，允许后刷新。' : access ? '用 USB 线把电钢琴连到电脑，打开电源，会自动认出来。' : '';
      }
    };
  }

  /* ---------- 节拍器：不分强弱拍，一直响；小球像钟摆，摆到两头时正好是拍点 ---------- */
  function metronome(ball) {
    let clock = null;                   // {origin 某一拍的时刻, beat 一拍几毫秒, next 下一个要排的拍}
    const lag = () => (audio.outputLatency || audio.baseLatency || 0) * 1000;
    function click(at) {
      const o = audio.createOscillator(), g = audio.createGain(), t = Math.max(audio.currentTime, audio.currentTime + (at - performance.now() - lag()) / 1000);
      o.frequency.value = 1100;
      g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .05);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .06);
      clock.queued = [...clock.queued.filter(q => q.at > performance.now()), {at, g}];
    }
    function tick() {                   // 只提前排 0.12 秒，这样学生一按键就能改拍点
      if (!clock) return;
      while (clock.origin + clock.next * clock.beat < performance.now() + 120 + lag()) click(clock.origin + clock.next++ * clock.beat);
    }
    function swing(mine) {
      if (clock !== mine) return;
      ball.style.left = (1 - Math.cos(Math.PI * (performance.now() - clock.origin) / clock.beat)) * 50 + '%';
      requestAnimationFrame(() => swing(mine));
    }
    function stop() { if (!clock) return; clearInterval(clock.timer); clock.queued.forEach(q => q.g.disconnect()); clock = null; }
    return {
      stop, get on() { return Boolean(clock); },
      start(bpm) {
        const beat = 60000 / bpm;
        if (clock?.beat === beat) return;
        stop();
        clock = {beat, origin: performance.now() + 300, next: 0, queued: []};
        clock.timer = setInterval(tick, 25); swing(clock);
      },
      // 学生的第一个音就是拍点：节拍器从这里接着走
      align(t) {
        clock.queued.forEach(q => { if (q.at > t) q.g.disconnect(); });
        const n = Math.round((t - clock.origin) / clock.beat);
        clock.origin = t - n * clock.beat; clock.next = n + 1; clock.queued = [];
        tick();
      },
      // 从现在起第几拍的时刻
      after(beats) { return clock.origin + (Math.floor((performance.now() - clock.origin) / clock.beat) + 1 + beats) * clock.beat; }
    };
  }

  /* ---------- 琴键图：从 low 到 high（会补成整八度） ---------- */
  function keyboard(host, low, high) {
    low = Math.max(21, low - low % 12); high = Math.min(108, high + 11 - high % 12);
    const whites = [], keys = {};
    for (let m = low; m <= high; m++) if (!black(m)) whites.push(m);
    const w = 100 / whites.length;
    host.replaceChildren(...Array.from({length: high - low + 1}, (_, i) => {
      const m = low + i, el = document.createElement('div'), b = black(m);
      el.className = 'key ' + (b ? 'black' : 'white');
      el.style.width = (b ? w * .6 : w) + '%'; el.style.left = (b ? (whites.indexOf(m - 1) + .7) * w : whites.indexOf(m) * w) + '%';
      keys[m] = el; return el;
    }));
    return keys;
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
  window.PracticeKit = {wake, get audio() { return audio; }, sleep: () => audio?.suspend(), piano, metronome, keyboard, task: {page: valid ? page : '', markPassed}, toast, black};
})();
