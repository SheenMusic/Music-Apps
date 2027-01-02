/* 和弦连接 · 和弦、排列、指法。只有数据和计算，不碰页面；测试见 tests/chord-connection。 */
(root => {
  'use strict';
  const LETTERS = 'CDEFGAB', STEPS = [0, 2, 4, 5, 7, 9, 11], SIGNS = {'-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: '##'};
  const NAMES = {major: 'C Db D Eb E F Gb G Ab A Bb B'.split(' '), minor: 'C C# D Eb E F F# G G# A Bb B'.split(' ')};
  const FIFTHS = {F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5};
  // 五度循环圈：每次往下五度，C → F → B♭ → … → G
  const CIRCLE = [0, 5, 10, 3, 8, 1, 6, 11, 4, 9, 2, 7];
  const MOVES = {1451: '1–4–5–1', 251: '2–5–1', 16251: '1–6–2–5–1', 16451: '1–6–4–5–1', 15641: '1–5–6–4–1', 14151: '1–4–1–5–1', 151: '1–5–1', 141: '1–4–1'};
  const LOWEST = [57, 53, 50];                      // 每种位置里，右手的 do 最低从哪个键开始
  const mod = (n, m = 12) => ((n % m) + m) % m, black = midi => [1, 3, 6, 8, 10].includes(mod(midi));
  const pretty = name => name.replaceAll('##', '𝄪').replaceAll('bb', '𝄫').replaceAll('#', '♯').replaceAll('b', '♭');
  const tonicName = (mode, pc) => NAMES[mode][pc];
  const title = (mode, pc) => `${pretty(tonicName(mode, pc))} ${mode === 'major' ? '大调' : '小调'}`;
  function signature(mode, pc) {
    const t = tonicName(mode, pc), sharps = FIFTHS[t[0]] + (t[1] === '#' ? 7 : t[1] === 'b' ? -7 : 0) - (mode === 'minor' ? 3 : 0);
    const list = sharps > 0 ? 'FCGDAEB'.slice(0, sharps) : 'BEADGCF'.slice(0, -sharps);
    return {key: t + (mode === 'minor' ? 'm' : ''), count: Math.abs(sharps), of: letter => list.includes(letter) ? (sharps > 0 ? '#' : 'b') : ''};
  }
  // 小调：mi、la 降低；5 级用大三和弦，所以 ti 不降
  const lowered = {major: [], minor: [2, 5]};
  function note(mode, pc, low, step) {
    const degree = mod(step, 7), midi = low + 12 * Math.floor(step / 7) + STEPS[degree] - (lowered[mode].includes(degree) ? 1 : 0);
    const letter = mod(LETTERS.indexOf(tonicName(mode, pc)[0]) + degree, 7), acc = mod(midi - STEPS[letter] + 6) - 6;
    return {midi, degree, letter: LETTERS[letter], acc: SIGNS[acc], octave: Math.round((midi - STEPS[letter] - acc) / 12) - 1};
  }
  // 第一转位（下面三度、上面四度）用 1 2 5，其他用 1 3 5
  const fingers = notes => notes[2].midi - notes[1].midi >= 5 ? [1, 2, 5] : [1, 3, 5];
  /* ---------- 右手怎么接：从 do = 0 往上数第几个音 ---------- */
  // 一个和弦的一种位置：root 是几级减一，turn 0 原位 / 1 第一转位 / 2 第二转位
  const shape = (root, turn, octave = 0) => [0, 2, 4, 7, 9].slice(turn, turn + 3).map(x => root + x + 7 * octave);
  const semitone = step => 12 * Math.floor(step / 7) + STEPS[mod(step, 7)];
  const distance = (a, b) => a.reduce((sum, x, i) => sum + Math.abs(semitone(x) - semitone(b[i])), 0);
  // 第一个和弦的位置定了，后面每个都就近走，整条加起来手动得最少；首尾是同一个和弦时，尽量回到开始的位置；一样近就往下走
  // start：0 / 1 / 2 是第一个和弦的位置；r 是每个和弦都用原位
  function shapes(moves, start) {
    const roots = [...moves].map(n => n - 1), turns = start === 'r' ? [0] : [0, 1, 2], first = shape(roots[0], start === 'r' ? 0 : start);
    let paths = [{list: [first], cost: 0}];
    for (const root of roots.slice(1)) {
      const next = [-2, -1, 0, 1].flatMap(octave => turns.map(turn => shape(root, turn, octave)));
      paths = next.map(to => paths.map(p => ({list: [...p.list, to], cost: p.cost + distance(p.list.at(-1), to)})).reduce((a, b) => b.cost < a.cost ? b : a));
    }
    const back = p => roots.at(-1) === roots[0] && p.list.at(-1).join() !== first.join() ? (start === 'r' ? 99 : 1.5) : 0;
    return paths.sort((a, b) => a.cost + back(a) - b.cost - back(b) || a.list.flat().reduce((x, y) => x + y) - b.list.flat().reduce((x, y) => x + y))[0].list;
  }
  // 小调：5 级用大三和弦，2 级是减三和弦，6 级是降 6 级上的大三和弦
  const QUALITY = {major: {1: '', 2: 'm', 4: '', 5: '', 6: 'm'}, minor: {1: 'm', 2: 'dim', 4: 'm', 5: '', 6: ''}};
  /* 一个调的全部和弦。mode：major / minor；moves：MOVES 里的一种；start：第一个和弦的位置 0–2，或 r 全部原位；hands：r 只有右手 / b 双手
     返回 [{num 几级, name 和弦名, r: 三个音, l: 左手根音, fingers, first 是不是这个调的第一个}] */
  function build({pc, mode = 'major', moves = '1451', start = 0, hands = 'b'}) {
    const right = shapes(moves, start), lowest = LOWEST[start] ?? LOWEST[0];
    let low = lowest + mod(pc - lowest);
    if (note(mode, pc, low, right[0][0]).midi > 68) low -= 12;              // 第一个和弦最低的音不高过 G♯4
    return [...moves].map((num, i) => {
      const r = right[i].map(step => note(mode, pc, low, step));
      let l = note(mode, pc, low - 12, num - 1);
      while (l.midi >= r[0].midi - 2) l = {...l, midi: l.midi - 12, octave: l.octave - 1};      // 左手总在右手下面
      return {pc, num, name: pretty(l.letter + l.acc) + QUALITY[mode][num], r, l: hands === 'b' ? l : null, root: mod(l.midi), fingers: fingers(r), first: i === 0};
    });
  }
  // 两个和弦之间，同一个声部怎么走：same 共同音，half 半音，其他不画
  const links = (from, to) => from.r.map((n, i) => { const d = Math.abs(n.midi - to.r[i].midi); return d === 0 ? 'same' : d === 1 ? 'half' : ''; });
  // 每个音前面要不要写临时记号（同一行里前面已经写过的不重复，换调时重新算）
  function accidentals(chords, sig) {
    const now = {};
    const mark = n => { const place = n.letter + n.octave, before = now[place] ?? sig.of(n.letter); now[place] = n.acc; return n.acc === before ? '' : n.acc || 'n'; };
    return chords.map(c => ({r: c.r.map(mark), l: c.l ? mark(c.l) : ''}));
  }
  // 按五度循环圈排好选中的调
  const inCircle = keys => CIRCLE.filter(pc => keys.includes(pc));
  const Chords = {MOVES, CIRCLE, build, shapes, links, accidentals, signature, title, tonicName, pretty, black, inCircle};
  root.Chords = Chords;
  if (typeof module !== 'undefined') module.exports = Chords;
})(globalThis);
