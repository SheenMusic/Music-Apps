/* 和弦泡泡 · 题库（老师可以直接改）
   每类和弦一组：{id, name（按钮上的名字）, color, list}
   list 每项：[[几种写法，第一种最常出现], '结构', 根音组, 难度 1–6]
     结构：度数用空格分开，b / # 写在数字前；括号里的音可以省略。
     省略规则照第三、四课与练习页 minimalChord：纯五度、十一和弦的九音与大三度、十三和弦的九音与十一音；
     省略后少于三个音的不省（三和弦、强力和弦等）。
     难度：1 最容易。实际难度 = 这个数 ＋ 根音（C F G 加 0，D E A E♭ B♭ 加 0.4，其余加 0.9）＋ 少见写法加 0.3。
     根音组：'b' 偏降号，'#' 偏升号（小、减类和弦，避免重降）。 */
const CHORD_TYPES = [
  {id: 'triad', name: '三和弦', color: '#8ccbff', list: [
    [['', 'M', '△'], '1 3 5', 'b', 1],
    [['m', '−'], '1 b3 5', '#', 1],
    [['aug', '+'], '1 3 #5', 'b', 2],
    [['dim', '°'], '1 b3 b5', '#', 2]
  ]},
  {id: 'seventh', name: '七和弦', color: '#74e6c6', list: [
    [['7'], '1 3 (5) b7', 'b', 2],
    [['maj7', '△7'], '1 3 (5) 7', 'b', 2],
    [['m7', '−7'], '1 b3 (5) b7', '#', 2],
    [['dim7', '°7'], '1 b3 b5 bb7', '#', 3],
    [['ø7', 'm7(♭5)'], '1 b3 b5 b7', '#', 3],
    [['m(maj7)', '−△7'], '1 b3 (5) 7', '#', 3],
    [['7(♯5)', '+7'], '1 3 #5 b7', 'b', 3],
    [['maj7(♯5)', '△7(♯5)'], '1 3 #5 7', 'b', 4]
  ]},
  {id: 'extension', name: '延伸音和弦', color: '#c3b0ff', list: [
    [['9'], '1 3 (5) b7 9', 'b', 3],
    [['maj9', '△9'], '1 3 (5) 7 9', 'b', 3],
    [['m9', '−9'], '1 b3 (5) b7 9', '#', 3],
    [['m(maj9)'], '1 b3 (5) 7 9', '#', 4],
    [['ø9'], '1 b3 b5 b7 9', '#', 4],
    [['11'], '1 (3) (5) b7 (9) 11', 'b', 4],
    [['m11', '−11'], '1 b3 (5) b7 (9) 11', '#', 4],
    [['13'], '1 3 (5) b7 (9) (11) 13', 'b', 4],
    [['maj13', '△13'], '1 3 (5) 7 (9) (11) 13', 'b', 4],
    [['m13', '−13'], '1 b3 (5) b7 (9) (11) 13', '#', 4]
  ]},
  {id: 'altered', name: '变化音和弦', color: '#ff9fa8', list: [
    [['7(♭9)'], '1 3 (5) b7 b9', 'b', 4],
    [['7(♯9)'], '1 3 (5) b7 #9', 'b', 4],
    [['7(♭13)'], '1 3 (5) b7 b13', 'b', 4],
    [['7(♭9, ♭13)'], '1 3 (5) b7 b9 b13', 'b', 6],
    [['7(♯9, ♭13)'], '1 3 (5) b7 #9 b13', 'b', 6],
    [['7(♯5, ♯9)'], '1 3 #5 b7 #9', 'b', 5],
    [['maj7(♯11)', '△7(♯11)'], '1 3 (5) 7 #11', 'b', 4],
    [['9(♯11)'], '1 3 (5) b7 9 #11', 'b', 5],
    [['maj9(♯11)'], '1 3 (5) 7 9 #11', 'b', 5],
    [['13(♭9)'], '1 3 (5) b7 b9 (11) 13', 'b', 5]
  ]},
  {id: 'nontertian', name: 'add、sus、omit', color: '#ffe08a', list: [
    [['add9'], '1 3 (5) 9', 'b', 2],
    [['m(add9)'], '1 b3 (5) 9', '#', 3],
    [['6'], '1 3 (5) 6', 'b', 2],
    [['m6'], '1 b3 (5) 6', '#', 3],
    [['6/9'], '1 3 (5) 6 9', 'b', 3],
    [['sus4', 'sus'], '1 4 5', 'b', 2],
    [['sus2'], '1 2 5', 'b', 2],
    [['7sus4'], '1 4 (5) b7', 'b', 3],
    [['9sus4'], '1 4 (5) b7 9', 'b', 4],
    [['5'], '1 5', 'b', 1],
    [['7(omit3)'], '1 5 b7', 'b', 3]
  ]}
];

const ROOTS = {
  b: ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'],
  '#': ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B']
};
const LETTERS = 'CDEFGAB', LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const DEGREE_NAME = {1: '根音', 2: '二音', 3: '三音', 4: '四音', 5: '五音', 6: '六音', 7: '七音', 9: '九音', 11: '十一音', 13: '十三音'};

// 一个和弦音：{degree, pc（0–11）, name（拼写）, optional}
function chordTone(root, token) {
  const optional = token[0] === '(';
  const [, acc, num] = token.replace(/[()]/g, '').match(/^(b*|#*)(\d+)$/);
  const degree = Number(num);
  const shift = acc[0] === 'b' ? -acc.length : acc.length;
  const rootLetter = LETTERS.indexOf(root[0]);
  const rootPc = (LETTER_PC[rootLetter] + (root[1] === '♯' ? 1 : root[1] === '♭' ? -1 : 0) + 12) % 12;
  const pc = (rootPc + LETTER_PC[(degree - 1) % 7] + shift + 12) % 12;
  const letter = (rootLetter + degree - 1) % 7;
  const diff = (pc - LETTER_PC[letter] + 18) % 12 - 6;
  return {degree, pc, optional, name: LETTERS[letter] + (diff < 0 ? '♭' : '♯').repeat(Math.abs(diff))};
}

// 展开题库：full = 全部和弦音，need = 不能省的音（都是 12 位二进制，每位代表一个音高）
const ALL_CHORDS = CHORD_TYPES.flatMap(type => type.list.flatMap(([styles, structure, rootSet, level], quality) =>
  ROOTS[rootSet].flatMap(root => {
    const tones = structure.split(' ').map(t => chordTone(root, t));
    const full = tones.reduce((m, t) => m | 1 << t.pc, 0);
    const need = tones.reduce((m, t) => t.optional ? m : m | 1 << t.pc, 0);
    return styles.map((suffix, i) => ({type, quality: type.id + quality, root, suffix, label: root + suffix, tones, full, need, main: i === 0, level: level + ('CFG'.includes(root) ? 0 : ['D', 'E', 'A', 'E♭', 'B♭'].includes(root) ? .4 : .9) + (i ? .3 : 0)}));
  })));

const bits = n => { let c = 0; for (; n; n &= n - 1) c++; return c; };
// 选的音 sel 能不能组成这个和弦
const matches = (chord, sel) => !(chord.need & ~sel) && !(sel & ~chord.full);
// 两个记号能不能用同一组音一起打掉
const sharable = (a, b) => !((a.need | b.need) & ~(a.full & b.full));
