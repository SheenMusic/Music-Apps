/* 音阶练习 · 判定。输入「该弹什么」和「弹了什么」，输出每个音的结果。时间单位都是毫秒。
   先按顺序认出每个音，再看时间，所以快慢变化不会让弹对的音变成弹错。 */
(root => {
  'use strict';
  // 绿：偏差在音长的 25% 以内（最少 80、最多 200 毫秒）。觉得太严或太松，改这里。
  const tolerance = step => Math.round(Math.min(step / 2, Math.max(80, Math.min(200, step * .25))));
  // 黄：超出绿，但没到这个数；再多就是红
  const tooFar = step => Math.max(tolerance(step) * 2, step / 2);
  // 一遍里最多几个黄还算通过：十分之一，至少 1 个
  const allowance = count => Math.max(1, Math.floor(count / 10));
  const median = list => { const a = [...list].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };

  // 学生可以坐在别的八度弹：按第一个音决定整体移几个八度
  function octaveShift(first, played) {
    if (!played.length || (played.length < first.length && first.includes(played[0]))) return 0;
    const diff = Math.min(...played) - Math.min(...first);
    return diff % 12 ? 0 : diff;
  }
  // 一只手：按先后顺序，把弹的音和该弹的音对上。对上一个得 1 分，中间跳过一个扣 1 分（后面还没弹的不扣），
  // 所以另一只手碰巧弹到后面的音时，不会以为跳过去了。返回 [第几步, 第几个弹的音]
  function align(want, notes, distance, usable) {
    const n = want.length, m = notes.length, score = Array.from({length: n + 1}, (_, i) => new Float64Array(m + 1).fill(-i)), pairs = [];
    const match = (i, k) => notes[k].midi === want[i] && usable(i, k) ? 1 - Math.min(.6, distance(k, i) * .12) : -Infinity;
    for (let i = 1; i <= n; i++) for (let k = 1; k <= m; k++)
      score[i][k] = Math.max(score[i - 1][k] - 1, score[i][k - 1], score[i - 1][k - 1] + match(i - 1, k - 1));
    let best = 0;
    for (let i = 1; i <= n; i++) if (score[i][m] >= score[best][m]) best = i;
    for (let i = best, k = m; i && k;) {
      if (score[i][k] === score[i][k - 1]) k--;
      else if (score[i][k] === score[i - 1][k] - 1) i--;
      else pairs.unshift([--i, --k]);
    }
    return pairs;
  }
  // 跟准节拍：和节拍器比。整体稳定地偏一点（第一个音没按准、设备延迟）不算错
  function againstBeat(times, start, step) {
    const off = times.map((t, i) => t === null ? null : t - start - i * step), known = off.filter(x => x !== null);
    const limit = tolerance(step), bias = known.length < 4 ? 0 : Math.max(-limit, Math.min(limit, median(known)));
    return off.map(x => x === null ? null : x - bias);
  }
  /* hands: [[midi, …], …] 每只手该弹的音，长度一样；start：第一个音的时刻；step：音长；
     notes: [{midi, t}] 按时间排好；now：现在的时刻（还没到的音不算漏）；free：自由速度，只看音和顺序 */
  function judge({hands, start, step, notes, now, free = false}) {
    const count = hands[0].length, last = count - 1, seen = {}, place = t => (t - start) / step;
    const heard = notes.filter(n => {
      const repeat = n.t - (seen[n.midi] ?? -1e9) < 30;       // 同一台琴有两个 MIDI 端口时，会收到两遍
      seen[n.midi] = n.t;
      return !repeat;
    });
    const shift = octaveShift([...new Set(hands.map(h => h[0]))], [...new Set(heard.slice(0, hands.length).filter(n => n.t < start + (free ? 600 : step / 2)).map(n => n.midi))]);
    const items = Array.from({length: count}, (_, i) => ({want: [...new Set(hands.map(h => h[i] + shift))], hits: {}, offsets: {}, grades: {}, wrong: []}));
    const used = new Map();
    for (const hand of hands) for (const [i, k] of align(hand.map(m => m + shift), heard, (k, i) => Math.abs((free ? k / hands.length : place(heard[k].t)) - i), (i, k) => !used.has(k) || used.get(k) === i)) {
      used.set(k, i); items[i].hits[heard[k].midi] = heard[k].t;
    }
    const mean = list => list.reduce((a, b) => a + b, 0) / list.length;
    const times = items.map(item => Object.keys(item.hits).length ? mean(Object.values(item.hits)) : null);
    const at = times.findLastIndex(t => t !== null);            // 弹到第几步了
    // 没对上的音：算在当时那一步；旁边正好缺一个音，就是把那个音弹错了
    heard.forEach((n, k) => {
      if (used.has(k)) return;
      const after = times.findIndex(t => t !== null && t > n.t), upto = after < 0 ? times.length : after, before = times.slice(0, upto).findLastIndex(t => t !== null);
      let spot = before < 0 ? 0 : after < 0 ? before + (free ? 1 : (n.t - times[before]) / step) : before + (n.t - times[before]) / (times[after] - times[before]) * (after - before);
      spot = Math.min(last, spot);
      const lacking = items.flatMap((item, i) => Math.abs(i - spot) <= 1 && item.want.some(m => !(m in item.hits)) && !item.wrong.length ? [i] : []);
      const i = lacking.length ? lacking.reduce((a, b) => Math.abs(b - spot) < Math.abs(a - spot) ? b : a) : Math.max(0, Math.round(spot));
      items[i].wrong.push(n.midi);
    });
    const base = free ? times.map(t => t === null ? null : 0) : againstBeat(times, start, step), tol = tolerance(step), far = tooFar(step);
    const latest = heard.length ? heard.at(-1).t : start, quiet = now - latest;
    items.forEach((item, i) => {
      item.missing = item.want.filter(m => !(m in item.hits));
      for (const [m, t] of Object.entries(item.hits)) {
        const off = item.offsets[m] = free ? 0 : base[i] + t - times[i], size = Math.abs(off);
        item.grades[m] = size <= tol ? 'good' : size <= far ? 'fair' : 'bad';
      }
      const list = Object.values(item.offsets), grades = Object.values(item.grades);
      item.offset = list.length ? list.reduce((a, b) => Math.abs(b) > Math.abs(a) ? b : a) : null;
      item.grade = item.wrong.length || item.missing.length || grades.includes('bad') ? 'bad' : grades.includes('fair') ? 'fair' : 'good';
      const due = i < at || (!free && now > latest + (i - at + .6) * step);
      item.state = item.wrong.length ? 'wrong' : item.missing.length ? (due ? 'missed' : 'wait')
        : item.grade === 'good' ? 'ok' : item.offset < 0 ? 'early' : 'late';
    });
    const complete = items.every(item => !item.missing.length), fair = items.filter(item => item.grade === 'fair').length, allowed = allowance(count);
    // 很久没有新的音，或者早就该弹完了，这一遍就结束。自由速度不限时间
    const over = !free && (quiet > Math.max(700, 3.5 * step) || now > start + (last + 4) * step);
    const ended = count > 1 && at >= last - 1 && (items[last].wrong.length > 0 || !items[last].missing.length);     // 最后一个音已经弹了
    return {items, shift, at, complete, ended, over, halted: over && last - at >= 2, fair, allowed,
      passed: complete && items.every(item => item.grade !== 'bad') && fair <= allowed};
  }
  root.Judge = {judge, tolerance};
  if (typeof module !== 'undefined') module.exports = root.Judge;
})(globalThis);
