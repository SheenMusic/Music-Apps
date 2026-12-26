/* 和弦连接 · 判定。先按先后顺序认出每个和弦，再看时间。时间单位都是毫秒。
   右手：三个音和位置都要对（整体高或低几个八度都行）；左手：只看是不是根音，哪个八度、弹不弹八度都行。
   不算错的：三个音稍微不齐；同一个和弦重复弹；多弹了和弦里本来就有的音；共同音按住不放，没有重弹。 */
(root => {
  'use strict';
  const {tolerance} = typeof module !== 'undefined' ? require('../scale-practice/judge.js') : root.Judge;       // 绿：和音阶练习同一个标准
  const tooFar = step => Math.max(tolerance(step) * 2, step / 2);      // 黄的界线，再多就是红
  const spread = (step, free) => free ? 400 : Math.min(300, step * .4);   // 在这么久以内按下的音，算同一个和弦
  const median = list => { const a = [...list].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  const mean = list => list.reduce((a, b) => a + b, 0) / list.length;
  const mod = n => ((n % 12) + 12) % 12;

  // 把弹的音按时间分成一把一把
  function group(notes, width) {
    const out = [], seen = {};
    for (const n of notes) {
      if (n.t - (seen[n.midi] ?? -1e9) < 30) continue;               // 同一台琴有两个 MIDI 端口时，会收到两遍
      seen[n.midi] = n.t;
      const last = out.at(-1);
      if (last && n.t - last[0].t <= width && !last.some(x => x.midi === n.midi)) last.push(n); else out.push([n]);
    }
    return out;
  }
  // 和弦里本来就有的音，弹在别的八度：不算错音（三个音齐不齐另外看）
  const inside = (chord, midi) => chord.r.some(n => mod(n.midi) === mod(midi));
  // 一把音和一个和弦比：shift 是整体移了几个八度
  function compare(chord, notes, shift) {
    const want = chord.r.map(n => n.midi + shift), hits = {}, wrong = [];
    let left = null;
    for (const n of notes) {
      if (want.includes(n.midi)) hits[n.midi] = n.t;
      else if (chord.l && n.midi < want[0] && mod(n.midi) === chord.root) left = Math.min(left ?? Infinity, n.t);
      else if (!inside(chord, n.midi)) wrong.push(n.midi);
    }
    const found = Object.keys(hits).length + (left === null ? 0 : 1), all = want.length + (chord.l ? 1 : 0);
    return {want, hits, left, wrong, share: found / all};
  }
  const HELD = 80;                      // 下一个和弦弹下去以后还按着这么久，才算按住没放
  const SHIFTS = [0, 12, -12, 24, -24, 36, -36];
  const best = (chord, notes) => SHIFTS.map(shift => ({shift, ...compare(chord, notes, shift)})).reduce((a, b) => b.share - b.wrong.length * .1 > a.share - a.wrong.length * .1 + 1e-9 ? b : a);

  /* chords：该弹的和弦（可以是好几个调连着）；start：第一个和弦的时刻；step：一个和弦多久；
     notes: [{midi, t, up 松开的时刻，还按着是 Infinity}]；now：现在；free：自由速度，只看音和顺序 */
  function judge({chords, start, step, notes, now, free = false}) {
    const count = chords.length, last = count - 1, hands = group(notes, spread(step, free)), n = count, m = hands.length;
    const place = k => (hands[k][0].t - start) / step;
    // 按顺序对上：弹对得多分高；跳过一个和弦、多弹一把都扣分；后面还没弹的不扣
    const score = Array.from({length: n + 1}, (_, i) => new Float64Array(m + 1).fill(-.6 * i)), cache = new Map(), match = (i, k) => {
      const id = i * m + k;
      if (!cache.has(id)) cache.set(id, value(i, k));
      return cache.get(id);
    }, value = (i, k) => {
      const b = best(chords[i], hands[k]);
      return .1 + .9 * b.share - .1 * Math.min(3, b.wrong.length) - (free ? 0 : .12 * Math.min(5, Math.abs(place(k) - i)));
    };
    for (let k = 1; k <= m; k++) score[0][k] = -.6 * k;
    for (let i = 1; i <= n; i++) for (let k = 1; k <= m; k++)
      score[i][k] = Math.max(score[i - 1][k] - .6, score[i][k - 1] - .6, score[i - 1][k - 1] + match(i - 1, k - 1));
    let end = 0;
    for (let i = 1; i <= n; i++) if (score[i][m] > score[end][m] + 1e-9) end = i;
    const pairs = Array(n).fill(-1), extra = [];
    for (let i = end, k = m; i || k;) {
      if (i && k && Math.abs(score[i][k] - score[i - 1][k - 1] - match(i - 1, k - 1)) < 1e-9) pairs[--i] = --k;
      else if (k && (!i || Math.abs(score[i][k] - score[i][k - 1] + .6) < 1e-9)) extra.unshift(--k);
      else i--;
    }
    const at = pairs.findLastIndex(k => k >= 0);
    // 每个调在哪个八度弹，由这个调的第一个和弦定；换位置就是没有连接好
    let shift = 0;
    const items = chords.map((chord, i) => {
      if ((chord.first || i === 0) && pairs[i] >= 0) shift = best(chord, hands[pairs[i]]).shift;
      const c = compare(chord, pairs[i] >= 0 ? hands[pairs[i]] : [], shift);
      return {shift, want: c.want, hits: c.hits, left: c.left, wrong: c.wrong, late: false};
    });
    // 多出来的一把：补上一个和弦缺的音，算弹对了但太晚；重复弹已经对的音，不管；其他都是弹错
    for (const k of extra) {
      const before = pairs.findLastIndex(p => p >= 0 && p < k), i = Math.max(0, before), item = items[i], chord = chords[i];
      for (const x of hands[k]) {
        if (item.want.includes(x.midi)) { if (!(x.midi in item.hits)) { item.hits[x.midi] = x.t; item.late = true; } }
        else if (chord.l && x.midi < item.want[0] && mod(x.midi) === chord.root) { if (item.left === null) { item.left = x.t; item.late = true; } }
        else if (!inside(chord, x.midi)) item.wrong.push(x.midi);
      }
    }
    // 整体稳定地偏一点（第一个和弦没按准、设备延迟）不算错
    const tol = tolerance(step), far = tooFar(step), times = items.map(x => { const t = Object.values(x.hits); if (x.left !== null) t.push(x.left); return t.length ? mean(t) : null; });
    const off = times.map((t, i) => t === null ? null : t - start - i * step), known = off.filter(x => x !== null);
    const bias = known.length < 4 ? 0 : Math.max(-tol, Math.min(tol, median(known)));
    const latest = notes.length ? notes.at(-1).t : start;
    // 共同音从前面的和弦一直按着，不用重弹
    items.forEach((item, i) => {
      if (times[i] === null) return;
      for (const m of item.want) if (!(m in item.hits) && notes.some(n => n.midi === m && n.t < times[i] && n.up > times[i] + HELD)) item.hits[m] = times[i];
    });
    items.forEach((item, i) => {
      item.missing = item.want.filter(m => !(m in item.hits)); item.noLeft = Boolean(chords[i].l) && item.left === null;
      item.offset = off[i] === null || free ? 0 : off[i] - bias;
      const size = Math.abs(item.offset), full = !item.missing.length && !item.noLeft;
      item.played = times[i] !== null || item.wrong.length > 0;
      item.due = i < at || i === at && now > latest + spread(step, free) || (!free && now > start + (i + .8) * step && now > latest + step);
      item.grade = item.wrong.length || !full || item.late && !free || size > far ? 'bad' : size > tol ? 'fair' : 'good';
      item.full = full;
      item.moved = moved(chords[i], item, pairs[i] >= 0 ? hands[pairs[i]] : []);
    });
    const fair = items.filter(x => x.grade === 'fair').length, complete = items.every(x => x.full);
    const over = !free && (now - latest > Math.max(1200, 3.5 * step) || now > start + (last + 4) * step);
    return {items, at, count, complete, ended: at === last, over, halted: over && at < last, fair, passed: complete && items.every(x => x.grade !== 'bad') && fair <= allowance(count)};
  }
  // 和弦对了，只是位置（转位）不对
  const moved = (chord, item, notes) => item.missing.length > 0 && !item.noLeft && !item.wrong.length && chord.r.every(n => notes.some(x => mod(x.midi) === mod(n.midi) && x.t !== item.left));
  /* 用鼠标点、按电脑键盘：一个一个音来，这个和弦的音点齐了，下一个音就算下一个和弦。不看时间，八度要对 */
  function tap({chords, notes}) {
    const items = chords.map(c => ({shift: 0, want: c.r.map(n => n.midi), hits: {}, left: null, wrong: [], late: false, offset: 0}));
    const full = i => items[i].want.every(m => m in items[i].hits) && (!chords[i].l || items[i].left !== null);
    let at = 0, last = null;
    for (const n of notes) {
      if (last && n.midi === last.midi && n.t - last.t < 350) continue;       // 点了两下
      last = n;
      if (full(at)) { if (at === chords.length - 1) break; at++; }
      const item = items[at], chord = chords[at];
      if (item.want.includes(n.midi)) item.hits[n.midi] = n.t;
      else if (chord.l && n.midi < item.want[0] && mod(n.midi) === chord.root) item.left = n.t;
      else item.wrong.push(n.midi);
    }
    items.forEach((item, i) => {
      item.missing = item.want.filter(m => !(m in item.hits)); item.noLeft = Boolean(chords[i].l) && item.left === null;
      item.full = full(i); item.played = i <= at && notes.length > 0; item.due = i < at; item.moved = false;
      item.grade = item.full && !item.wrong.length ? 'good' : 'bad';
    });
    const complete = items.every(x => x.full);
    return {items, at: notes.length ? at : -1, count: chords.length, complete, ended: complete, over: false, halted: false, fair: 0, passed: complete && items.every(x => x.grade === 'good')};
  }
  const allowance = count => Math.max(1, Math.floor(count / 10));      // 最多几个黄还算通过
  const api = {judge, tap, group, spread, best, allowance};
  root.ChordJudge = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
