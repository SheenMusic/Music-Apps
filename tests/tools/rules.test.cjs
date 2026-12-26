// 规则测试：和弦怎么接、怎么判对错。运行：node tests/tools/rules.test.cjs
const assert = require('node:assert/strict');
const C = require('../../tools/chord-connection/chords.js'), {judge, tap} = require('../../tools/chord-connection/judge.js');
const S = require('../../tools/scale-practice/scales.js'), Scale = require('../../tools/scale-practice/judge.js');
const spell = c => c.r.map(n => n.letter + n.acc).join('-'), line = (...args) => C.build(...args).map(spell).join(' ');
let count = 0;
const check = (name, ok) => { assert.ok(ok, name); count++; }, same = (name, a, b) => { assert.deepEqual(a, b, name); count++; };

/* ---------- 声部连接 ---------- */
same('C 大调 1–4–5–1 原位', line({pc: 0}), 'C-E-G C-F-A B-D-G C-E-G');
same('C 大调 2–5–1 原位', line({pc: 0, moves: '251'}), 'D-F-A D-G-B E-G-C');
same('C 大调 2–5–1 第一转位', line({pc: 0, moves: '251', start: 1}), 'F-A-D G-B-D G-C-E');
same('C 大调 2–5–1 第二转位', line({pc: 0, moves: '251', start: 2}), 'A-D-F B-D-G C-E-G');
same('C 大调 1–6–4–5–1', line({pc: 0, moves: '16451'}), 'C-E-G C-E-A C-F-A B-D-G C-E-G');
same('C 大调 1–5–6–4–1', line({pc: 0, moves: '15641'}), 'C-E-G B-D-G C-E-A C-F-A C-E-G');
same('A 小调 2–5–1：2 级减三和弦，5 级大三和弦', C.build({pc: 9, mode: 'minor', moves: '251'}).map(c => c.name), ['Bdim', 'E', 'Am']);
same('E♭ 大调 2–5–1', C.build({pc: 3, moves: '251'}).map(c => c.name), ['Fm', 'B♭', 'E♭']);
same('全部原位', line({pc: 0, start: 'r'}), 'C-E-G F-A-C G-B-D C-E-G');

const TRIADS = {'': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6]}, BASE = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11}, ACC = {'': 0, '#': 1, '##': 2, b: -1, bb: -2};
for (const mode of ['major', 'minor']) for (let pc = 0; pc < 12; pc++) for (const moves of Object.keys(C.MOVES)) for (const start of [0, 1, 2, 'r']) {
  const chords = C.build({pc, mode, moves, start}), name = `${mode} ${pc} ${moves} ${start}`;
  chords.forEach((c, i) => {
    const kind = c.name.match(/(dim|m)?$/)[0], pcs = [...new Set(c.r.map(n => (n.midi - c.l.midi + 120) % 12))].sort((a, b) => a - b);
    assert.deepEqual(pcs, TRIADS[kind], name + ' ' + c.name);
    for (const n of [...c.r, c.l]) { assert.equal((n.octave + 1) * 12 + BASE[n.letter] + ACC[n.acc], n.midi, name); assert.ok(n.midi >= 33 && n.midi <= 86, `${name} ${n.midi}`); }
    assert.ok(c.l.midi < c.r[0].midi && c.r[2].midi - c.r[0].midi <= 9, name);
    if (start === 'r') assert.equal((c.r[0].midi - c.l.midi) % 12, 0, name + ' 原位的最低音是根音');
    else if (i) assert.ok(c.r.every((n, k) => Math.abs(n.midi - chords[i - 1].r[k].midi) <= 5), name + ' 就近');
  });
  if (start !== 'r') assert.equal((chords[0].r[start === 0 ? 0 : 3 - start].midi - chords[0].l.midi) % 12, 0, name + ' 开始的位置');
  count++;
}

/* ---------- 和弦判定：对的、错的、边缘情况 ---------- */
const step = 1500, chords = C.build({pc: 0});
// edit：改第几个和弦的音；late：晚多久；hold：第几个和弦的哪些音一直按到下一个和弦
function play({edit = {}, late = {}, hold = {}, gap = 0, roll = 12, list = chords} = {}) {
  return list.flatMap((c, i) => {
    const keys = [c.l.midi, ...c.r.map(n => n.midi)], t = 1000 + i * (step + gap) + (late[i] || 0);
    return (edit[i] ? edit[i](keys) : keys).map((midi, k) => ({midi, t: t + k * roll, up: hold[i]?.includes(midi) ? t + step * 1.8 : t + step * .8}));
  }).sort((a, b) => a.t - b.t);
}
const run = (option = {}, free = false) => { const notes = play(option); return judge({chords, start: 1000, step, notes, now: notes.at(-1).t + 500, free}); };
const wrongAt = j => j.items.flatMap((x, i) => x.grade === 'bad' ? [i] : []);
const right = (name, option, free) => check('对：' + name, run(option, free).passed);
const wrong = (name, at, option, free) => { const j = run(option, free); same('错：' + name, wrongAt(j), [at]); check(name, !j.passed); };
// chords：C-E-G / C-F-A / B-D-G / C-E-G
right('照谱弹', {});
right('共同音 do 按住不放，只弹另外两个', {hold: {0: [60]}, edit: {1: k => k.filter(m => m !== 60)}});
right('共同音 sol 按住不放', {hold: {2: [67]}, edit: {3: k => k.filter(m => m !== 67)}});
wrong('共同音已经松开，又没弹', 1, {edit: {1: k => k.filter(m => m !== 60)}});
right('左手弹低八度', {edit: {2: k => [k[0] - 12, ...k.slice(1)]}});
right('左手弹八度', {edit: {1: k => [k[0] - 12, ...k]}});
right('右手多加一个高八度的根音', {edit: {0: k => [...k, 72]}});
right('同一个和弦弹两次', {edit: {0: k => k}, late: {}});
right('三个音稍微不齐（每个差 60 毫秒）', {roll: 60});
right('有一个和弦晚了 0.25 秒：提醒，但可以过', {late: {2: 250}});
right('自由速度，每个和弦停很久', {gap: 4000}, true);
wrong('错一个音', 1, {edit: {1: k => [...k.slice(0, 3), k[3] + 1]}});
wrong('漏一个音', 2, {edit: {2: k => k.slice(0, 3)}});
wrong('漏左手', 1, {edit: {1: k => k.slice(1)}});
wrong('左手弹错', 2, {edit: {2: k => [k[0] + 2, ...k.slice(1)]}});
wrong('多碰一个外音', 0, {edit: {0: k => [...k, 62]}});
wrong('大三和弦弹成小三和弦', 0, {edit: {0: k => k.map(m => m === 64 ? 63 : m)}});
wrong('转位不对', 1, {edit: {1: () => [53, 65, 69, 72]}});
wrong('自由速度也不能弹错音', 1, {edit: {1: k => [...k.slice(0, 3), k[3] + 1]}}, true);
wrong('晚了大半拍以上', 2, {late: {2: 900}});
check('转位不对时说得出来', run({edit: {1: () => [53, 65, 69, 72]}}).items[1].moved);
check('弹错音不说成转位不对', !run({edit: {1: () => [53, 65, 69, 71]}}).items[1].moved);
check('漏一个音不说成转位不对', !run({edit: {1: k => k.slice(0, 3)}}).items[1].moved);
{ const long = C.CIRCLE.flatMap(pc => C.build({pc, moves: '251'})), notes = play({list: long}); check('2–5–1 连弹 12 个调', judge({chords: long, start: 1000, step, notes, now: notes.at(-1).t + 500}).passed); }
for (const moves of Object.keys(C.MOVES)) for (const start of [0, 1, 2, 'r']) for (let pc = 0; pc < 12; pc++) for (const mode of ['major', 'minor']) {
  // 凡是谱子上画虚线的共同音，都可以按住不弹
  const list = C.build({pc, moves, start, mode}), hold = {}, edit = {};
  list.forEach((c, i) => { if (!i) return; const kept = c.r.filter((n, k) => n.midi === list[i - 1].r[k].midi && !hold[i - 1]?.used).map(n => n.midi); if (!kept.length) return; hold[i - 1] = kept; hold[i] = {used: true, includes: () => false}; edit[i] = k => k.filter((m, x) => !x || !kept.includes(m)); });
  const notes = play({list, hold, edit}), j = judge({chords: list, start: 1000, step, notes, now: notes.at(-1).t + 500});
  check(`按住共同音 ${mode} ${pc} ${moves} ${start}`, j.passed);
}

/* ---------- 点屏幕、按电脑键盘：一个一个音来 ---------- */
const taps = list => tap({chords, notes: list.map((midi, i) => ({midi, t: i * 700}))}), all = chords.flatMap(c => [c.l.midi, ...c.r.map(n => n.midi)]);
check('点着弹：全对', taps(all).passed); check('点着弹：先右手后左手也行', taps(chords.flatMap(c => [...c.r.map(n => n.midi), c.l.midi])).passed);
same('点着弹：点错一个，只算那个和弦错', wrongAt(taps([...all.slice(0, 5), 61, ...all.slice(5)])), [1]);
check('点着弹：没点完不算完', !taps(all.slice(0, -1)).ended); check('点着弹：点错后还能弹完', taps([...all.slice(0, 5), 61, ...all.slice(5)]).ended);

/* ---------- 音阶：所有大调、和声小调、旋律小调 ---------- */
const want = {major: [2, 2, 1, 2, 2, 2, 1], harmonic: [2, 1, 2, 2, 1, 3, 1], melodic: [2, 1, 2, 2, 2, 2, 1]}, gaps = list => list.slice(1).map((n, i) => n.midi - list[i].midi);
for (const type of Object.keys(want)) for (let pc = 0; pc < 12; pc++) {
  same(`${type} ${pc} 上行`, gaps(S.build({type, pc, hands: 'r', octaves: 1, dir: 'u'}).r), want[type]);
  const down = gaps(S.build({type, pc, hands: 'r', octaves: 1, dir: 'd'}).r).reverse().map(x => -x);
  same(`${type} ${pc} 下行`, down, type === 'melodic' ? [2, 1, 2, 2, 1, 2, 2] : want[type]);
  for (const hands of ['r', 'l', 'p', 'c']) for (const free of [true, false]) {
    const parts = Object.values(S.build({type, pc, hands, octaves: 2, dir: 'ud'})).map(h => h.map(n => n.midi)), notes = parts[0].flatMap((_, i) => parts.map((h, k) => ({midi: h[i], t: 1000 + i * 500 + k * 5})));
    check(`${type} ${pc} ${hands} 弹对`, Scale.judge({hands: parts, start: 1000, step: 500, notes, now: 1e6, free}).passed);
    const off = notes.map((n, i) => i === notes.length - 5 ? {...n, midi: n.midi + 1} : n);
    check(`${type} ${pc} ${hands} 弹错`, !Scale.judge({hands: parts, start: 1000, step: 500, notes: off, now: 1e6, free}).passed);
  }
}
console.log(`PASS 规则 ${count} 项`);
