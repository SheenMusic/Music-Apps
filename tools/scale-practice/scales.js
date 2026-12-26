/* 音阶练习 · 音阶与指法。只有数据和计算，不碰页面；测试见 tests/scale-practice。 */
(root => {
  'use strict';
  const LETTERS = 'CDEFGAB', STEPS = [0, 2, 4, 5, 7, 9, 11];
  const NAMES = {
    major: 'C Db D Eb E F F# G Ab A Bb B', minor: 'C C# D Eb E F F# G G# A Bb B',
    dorian: 'C C# D Eb E F F# G G# A Bb B', phrygian: 'C C# D D# E F F# G G# A Bb B',
    lydian: 'C Db D Eb E F Gb G Ab A Bb B', mixolydian: 'C Db D Eb E F F# G Ab A Bb B',
    locrian: 'C C# D D# E F F# G G# A A# B'
  };
  // steps：每个音的 [音级, 相对同主音大调升降几个半音]；names：12 个主音的写法；mode：调号比同主音大调多几个升号
  const plain = (...alter) => alter.map((a, i) => [i + 1, a]);
  const TYPES = {
    major: {name: '大调', steps: plain(0, 0, 0, 0, 0, 0, 0), names: NAMES.major, mode: 0},
    natural: {name: '自然小调', steps: plain(0, 0, -1, 0, 0, -1, -1), names: NAMES.minor, mode: -3},
    harmonic: {name: '和声小调', steps: plain(0, 0, -1, 0, 0, -1, 0), names: NAMES.minor, mode: -3},
    melodic: {name: '旋律小调', steps: plain(0, 0, -1, 0, 0, 0, 0), down: 'natural', names: NAMES.minor, mode: -3},
    jazz: {name: '爵士旋律小调', steps: plain(0, 0, -1, 0, 0, 0, 0), names: NAMES.minor, mode: -3},
    blues: {name: '布鲁斯', steps: [[1, 0], [3, -1], [4, 0], [5, -1], [5, 0], [7, -1]], names: NAMES.minor, mode: -3},
    majorBlues: {name: '大调布鲁斯', steps: [[1, 0], [2, 0], [3, -1], [3, 0], [5, 0], [6, 0]], names: NAMES.major, mode: 0},
    dorian: {name: '多利亚', steps: plain(0, 0, -1, 0, 0, 0, -1), names: NAMES.dorian, mode: -2},
    phrygian: {name: '弗里几亚', steps: plain(0, -1, -1, 0, 0, -1, -1), names: NAMES.phrygian, mode: -4},
    lydian: {name: '利底亚', steps: plain(0, 0, 0, 1, 0, 0, 0), names: NAMES.lydian, mode: 1},
    mixolydian: {name: '混合利底亚', steps: plain(0, 0, 0, 0, 0, 0, -1), names: NAMES.mixolydian, mode: -1},
    locrian: {name: '洛克里亚', steps: plain(0, -1, -1, 0, -1, -1, -1), names: NAMES.locrian, mode: -5}
  };

  /* ---------- 指法：每个调一个循环（从主音往上数，连续弹几个八度时重复） ---------- */
  const list = text => text.split(' ');
  const FINGERS = {
    major: {
      r: list('1231234 2312341 1231234 3123412 1231234 1234123 2341231 1231234 3412312 1231234 4123123 1231234'),
      l: list('1432132 3214321 1432132 3214321 1432132 1432132 4321321 1432132 3214321 1432132 3214321 1321432')
    },
    natural: {
      r: list('1231234 3412312 1231234 3123412 1231234 1234123 3412312 1231234 3412312 1231234 4123123 1231234'),
      l: list('1432132 3214321 1432132 2143213 1432132 1432132 4321321 1432132 3213214 1432132 2132143 1321432')
    },
    blues: {
      r: list('123412 212341 123412 123123 123412 123412 212341 123412 412123 123412 123123 123123'),
      l: list('143212 214321 143212 132132 143212 143212 432121 143212 212143 143212 143212 132132')
    },
    majorBlues: {
      r: list('123123 123123 123412 234121 123412 123123 231231 123123 231231 123412 412123 121234'),
      l: list('214321 132132 321321 214321 143212 214321 321321 214321 432121 321214 214321 121432')
    }
  };
  // 升高的六、七级会让大拇指落到黑键上的调，单独写
  const RAISED = {
    harmonic: {l: {8: '3214321'}},
    melodic: {r: {1: '2312341', 6: '2312341'}, l: {8: '3214321'}},
  };
  RAISED.jazz = RAISED.melodic;
  const mod = n => ((n % 12) + 12) % 12, black = pc => [1, 3, 6, 8, 10].includes(mod(pc));
  function cycle(type, pc, hand) {
    if (FINGERS[type]) return FINGERS[type][hand][pc];
    if (RAISED[type]) return RAISED[type][hand]?.[pc] || FINGERS.natural[hand][pc];
    // 教会调式：最普通的指法不会让大拇指碰黑键就用它，否则用同音列大调的指法
    const semis = TYPES[type].steps.map(([d, a]) => STEPS[d - 1] + a);
    if (!black(pc) && !black(pc + semis[hand === 'r' ? 3 : 4])) return hand === 'r' ? '1231234' : '1432132';
    const degree = {dorian: 1, phrygian: 2, lydian: 3, mixolydian: 4, locrian: 6}[type];
    const parent = FINGERS.major[hand][mod(pc - STEPS[degree])];
    return parent.slice(degree) + parent.slice(0, degree);
  }
  // 开头和结尾不需要再转指，用更顺手的手指
  function fingers(type, pc, hand, count) {
    const c = [...cycle(type, pc, hand)].map(Number), all = Array.from({length: count}, (_, i) => c[i % c.length]);
    if (hand === 'r') {
      if (c[0] === 4) all[0] = 2;
      if (c[0] === 1) all[count - 1] = Math.min(5, c.at(-1) + 1);
    } else if (c[0] === 1) all[0] = Math.min(5, c[1] + 1);
    return all;
  }

  /* ---------- 音 ---------- */
  const ACC = {'-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: '##'};
  const tonicName = (type, pc) => TYPES[type].names.split(' ')[pc];
  const pretty = name => name.replaceAll('##', '𝄪').replaceAll('bb', '𝄫').replaceAll('#', '♯').replaceAll('b', '♭');
  const title = (type, pc) => `${pretty(tonicName(type, pc))} ${TYPES[type].name}`;
  // 从 start（MIDI）往上 octaves 个八度，最后多一个主音
  function ladder(type, start, octaves, hand) {
    const steps = TYPES[type].steps, pc = mod(start), tonic = tonicName(type, pc), base = LETTERS.indexOf(tonic[0]);
    const count = steps.length * octaves + 1, finger = fingers(type, pc, hand, count);
    return Array.from({length: count}, (_, i) => {
      const [degree, alter] = steps[i % steps.length], midi = start + 12 * Math.floor(i / steps.length) + STEPS[degree - 1] + alter;
      let letter = (base + degree - 1) % 7, acc = midi - STEPS[letter];
      acc = ((acc + 6) % 12 + 12) % 12 - 6;
      if (acc === -2) { letter = (letter + 6) % 7; acc = mod(midi - STEPS[letter] + 6) - 6; }   // 重降号改写成好认的音（E♭ 布鲁斯的 B𝄫 写 A）
      return {midi, letter: LETTERS[letter], acc: ACC[acc], octave: Math.round((midi - STEPS[letter] - acc) / 12) - 1, finger: finger[i], hand};
    });
  }
  // 折返的那个音只弹一次；上下行指法不同的调（旋律小调），避免它和下一个音用同一根手指
  const turn = (go, back) => {
    const top = {...go.at(-1)};
    if (top.finger === back[1].finger) top.finger = back[0].finger;
    return [...go.slice(0, -1), top, ...back.slice(1)];
  };
  // dir：u 上行 / d 下行 / ud 上下行。反向练习时：向外 / 向内 / 往返
  function path(type, start, octaves, hand, dir) {
    const up = ladder(type, start, octaves, hand), down = ladder(TYPES[type].down || type, start, octaves, hand).reverse();
    return dir === 'u' ? up : dir === 'd' ? down : turn(up, down);
  }
  function mirrored(type, top, octaves, dir) {
    const start = top - 12 * octaves, out = ladder(TYPES[type].down || type, start, octaves, 'l').reverse(), back = ladder(type, start, octaves, 'l');
    return dir === 'u' ? out : dir === 'd' ? back : turn(out, back);
  }
  // hands：r 右手 / l 左手 / p 双手同向 / c 双手反向。返回 {r: [...], l: [...]}，两只手一样长
  function build({type, pc, hands, octaves, dir}) {
    const from = low => low + mod(pc - low);
    if (hands === 'c') {
      const right = from(60);                  // 两只手的起始音差一个八度
      return {r: path(type, right, octaves, 'r', dir), l: mirrored(type, right - 12, octaves, dir)};
    }
    const right = octaves < 3 ? from(60) : octaves === 3 ? from(48) : from(33), out = {};
    if (hands !== 'l') out.r = path(type, right, octaves, 'r', dir);
    if (hands === 'l') out.l = path(type, octaves === 1 ? from(48) : from(36), octaves, 'l', dir);
    if (hands === 'p') out.l = path(type, right - 12, octaves, 'l', dir);
    return out;
  }

  /* ---------- 调号与临时记号 ---------- */
  const FIFTHS = {F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5};
  const KEYS = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
  function signature(type, pc) {
    const t = tonicName(type, pc), sharps = FIFTHS[t[0]] + (t[1] === '#' ? 7 : t[1] === 'b' ? -7 : 0) + TYPES[type].mode;
    const order = sharps > 0 ? 'FCGDAEB'.slice(0, sharps) : 'BEADGCF'.slice(0, -sharps);
    return {key: KEYS[sharps + 7], sharps, of: letter => order.includes(letter) ? (sharps > 0 ? '#' : 'b') : ''};
  }
  // show：key 调号 / acc 临时记号 / both 都显示。返回每个音前面要写的记号（'' 不写，'n' 还原）
  function accidentals(notes, sig, show) {
    const now = {};
    return notes.map(n => {
      const home = show === 'acc' ? '' : sig.of(n.letter), place = n.letter + n.octave, before = now[place] ?? home;
      now[place] = n.acc;
      if (n.acc !== before) return n.acc || 'n';
      return (show === 'both' || n.acc !== home) ? n.acc : '';
    });
  }

  const Scales = {TYPES, build, title, tonicName, pretty, signature, accidentals, cycle, black};
  root.Scales = Scales;
  if (typeof module !== 'undefined') module.exports = Scales;
})(globalThis);
