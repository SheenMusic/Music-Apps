/* 和弦连接 · 和弦、排列、指法。只有数据和计算，不碰页面；测试见 tests/chord-connection。 */
(root => {
  'use strict';
  const LETTERS = 'CDEFGAB', STEPS = [0, 2, 4, 5, 7, 9, 11], SIGNS = {'-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: '##'};
  const NAMES = {major: 'C Db D Eb E F Gb G Ab A Bb B'.split(' '), minor: 'C C# D Eb E F F# G G# A Bb B'.split(' ')};
  const FIFTHS = {F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5};
  // 五度循环圈：每次往下五度，C → F → B♭ → … → G
  const CIRCLE = [0, 5, 10, 3, 8, 1, 6, 11, 4, 9, 2, 7];
  const MOVES = {1451: '1–4–5–1', 14151: '1–4–1–5–1', 151: '1–5–1', 141: '1–4–1'};
  // 右手三个音，从 do = 0 往上数第几个音。三种开始的位置：do mi sol / mi sol do / sol do mi。共同音留在原处，其他音就近走
  const SHAPES = [
    {1: [0, 2, 4], 4: [0, 3, 5], 5: [-1, 1, 4]},
    {1: [2, 4, 7], 4: [3, 5, 7], 5: [1, 4, 6]},
    {1: [4, 7, 9], 4: [5, 7, 10], 5: [4, 6, 8]}
  ];
  const LOWEST = [57, 53, 50];                      // 每种位置里，右手的 do 最低从哪个键开始
  const ROOTS = {1: 0, 4: 3, 5: 4};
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
  /* 一个调的全部和弦。mode：major / minor；moves：MOVES 里的一种；start：从哪个位置开始 0–2；hands：r 只有右手 / b 双手
     返回 [{num 几级, name 和弦名, r: 三个音, l: 左手根音, fingers, first 是不是这个调的第一个}] */
  function build({pc, mode = 'major', moves = '1451', start = 0, hands = 'b'}) {
    const low = LOWEST[start] + mod(pc - LOWEST[start]);
    return [...moves].map((num, i) => {
      const r = SHAPES[start][num].map(step => note(mode, pc, low, step)), l = note(mode, pc, low - 12, ROOTS[num]);
      const minor = mode === 'minor' && num !== '5';
      return {pc, num, name: pretty(l.letter + l.acc) + (minor ? 'm' : ''), r, l: hands === 'b' ? l : null, root: mod(l.midi), fingers: fingers(r), first: i === 0};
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
  const Chords = {MOVES, CIRCLE, build, links, accidentals, signature, title, tonicName, pretty, black, inCircle};
  root.Chords = Chords;
  if (typeof module !== 'undefined') module.exports = Chords;
})(globalThis);
