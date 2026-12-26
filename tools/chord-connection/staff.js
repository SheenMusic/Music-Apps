/* 和弦连接 · 谱面。大谱表一行到底，和弦用全音符；上面写和弦名，下面写几级；声部之间画出共同音和半音。
   滚动用音阶练习的 ScaleStaff。 */
(() => {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg', C = Chords, HEAD = 8, INK = '#20252b', MUTED = '#626c78';
  const COLORS = {good: '#2f9e58', fair: '#d99a00', bad: '#c8281a'}, HALF = '#d07a00';
  const NAME = 32, NUMBER = 206, SIGN = 224, TOP = 18, LOW = 98;
  /* chords：全部和弦（可以好几个调）；mode；titles：每个调上面写不写调名；staves：要不要五线谱（不要时只有和弦名）
     grade(i)：结果 {level: good / fair / bad, sign: dot / left / right / ring / cross, right: 右手第几个音有问题, left: 左手有没有问题} */
  function draw(host, {chords, mode, titles, staves, wide, grade}) {
    host.replaceChildren();
    const VF = window.Vex?.Flow;
    if (staves && !VF) { host.textContent = '五线谱没有载入，请检查网络后刷新。'; return {paint() {}, xOf: () => 0}; }
    const groups = [], xs = [], heads = [], both = Boolean(chords[0].l), scale = titles ? innerHeight < 800 ? 1.05 : 1.2 : 1.35, gap = titles ? 92 : wide;
    chords.forEach((c, i) => { if (c.first) groups.push([]); groups.at(-1).push(i); });
    let svg, x = 0, bounds = [];
    if (staves) {
      const renderer = new VF.Renderer(host, VF.Renderer.Backends.SVG), context = renderer.getContext();
      context.scale(scale, scale); x = both ? 24 : 2;
      groups.forEach((list, g) => {
        const sig = C.signature(mode, chords[list[0]].pc), part = list.map(i => chords[i]), marks = C.accidentals(part, sig);
        const width = (g ? 24 : 48) + sig.count * 11 + gap * list.length, tops = [new VF.Stave(x, TOP, width), ...(both ? [new VF.Stave(x, LOW, width)] : [])];
        tops.forEach((s, k) => { if (!g) s.addClef(k ? 'bass' : 'treble'); if (sig.count) s.addKeySignature(sig.key); s.setBegBarType(VF.Barline.type.NONE); });
        const from = Math.max(...tops.map(s => s.getNoteStartX()));
        tops.forEach(s => { s.setNoteStartX(from); s.setContext(context).draw(); });
        const join = type => new VF.StaveConnector(tops[0], tops[1]).setType(VF.StaveConnector.type[type]).setContext(context).draw();
        if (both) { if (!g) { join('BRACE'); join('SINGLE_LEFT'); } join('SINGLE_RIGHT'); }
        const make = (clef, notes, signs) => {
          const note = new VF.StaveNote({clef, keys: notes.map(n => `${n.letter.toLowerCase()}/${n.octave}`), duration: 'w'});
          signs.forEach((s, k) => { if (s) note.addModifier(new VF.Accidental(s), k); });
          return note;
        };
        const right = part.map((c, k) => make('treble', c.r, marks[k].r)), left = both ? part.map((c, k) => make('bass', [c.l], [marks[k].l])) : null;
        const voices = [right, left].filter(Boolean).map(list => new VF.Voice({num_beats: 4, beat_value: 4}).setMode(VF.Voice.Mode.SOFT).addTickables(list)), formatter = new VF.Formatter();
        voices.forEach(v => formatter.joinVoices([v]));
        formatter.format(voices, x + width - from - 26);
        voices.forEach((v, k) => v.draw(context, tops[k]));
        list.forEach((i, k) => { heads[i] = {r: right[k], l: left?.[k]}; xs[i] = right[k].getAbsoluteX() + HEAD; });
        bounds.push(x); x += width;
      });
      svg = host.querySelector('svg');
      svg.removeAttribute('font-family');              // 和弦名用网页的字体，升降号才不会离得很远
    } else {
      svg = document.createElementNS(SVG, 'svg'); host.append(svg);
      groups.forEach((list, g) => { bounds.push(x); list.forEach((i, k) => { xs[i] = x + (g ? 40 : 60) + k * (titles ? 110 : wide); }); x = xs[list.at(-1)] + 60; });
    }
    const add = (tag, attrs, text) => {
      const el = document.createElementNS(SVG, tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      if (text !== undefined) el.textContent = text;
      svg.append(el); return el;
    };
    const write = (at, y, text, size, color, more = {}) => add('text', {x: at, y, 'text-anchor': 'middle', 'font-size': size, 'font-weight': 600, 'font-family': 'inherit', fill: color, ...more}, text);
    const big = !staves, nameY = big ? 74 : NAME, numberY = big ? 112 : both ? NUMBER : 140, signY = big ? 134 : both ? SIGN : 158;
    const labels = chords.map((c, i) => { write(xs[i], numberY, c.num, 16, MUTED); return write(xs[i], nameY, c.name, big ? 34 : 17, INK); });
    if (titles) groups.forEach((list, g) => write(bounds[g] + (big ? 12 : 4), 7, C.title(mode, chords[list[0]].pc), 16, '#386fa8', {'text-anchor': 'start'}));
    if (big && titles) bounds.slice(1).forEach(at => add('line', {x1: at, x2: at, y1: 24, y2: 120, stroke: '#dce1e7'}));
    // 声部怎么走
    if (staves) chords.forEach((c, i) => {
      const to = chords[i + 1];
      if (!to || to.first) return;
      const a = heads[i].r.getYs(), b = heads[i + 1].r.getYs(), room = heads[i + 1].r.getModifiers?.().length ? 28 : 15;
      C.links(c, to).forEach((kind, k) => { if (kind) add('path', {d: `M${xs[i] + 15} ${a[k]}L${xs[i + 1] - room} ${b[k]}`, 'data-link': kind, fill: 'none', 'stroke-linecap': 'round', stroke: kind === 'half' ? HALF : '#8a95a1', 'stroke-width': kind === 'half' ? 2.6 : 1.5, ...(kind === 'same' ? {'stroke-dasharray': '4 4'} : {})}); });
    });
    const elementOf = note => note.getSVGElement?.() || document.getElementById('vf-' + note.getAttribute('id'));
    const parts = chords.map((_, i) => [heads[i] && elementOf(heads[i].r), heads[i]?.l && elementOf(heads[i].l), labels[i]].filter(Boolean));
    // 第 i 个和弦的结果，边弹边画也行；再画一次会换掉原来的
    const signs = [];
    function sign(i, g) {
      signs[i]?.remove(); signs[i] = null;
      parts[i].forEach(el => { el.classList.remove('bad'); el.querySelectorAll('.bad').forEach(x => x.classList.remove('bad')); });
      if (!g) return;
      const cx = xs[i], cy = signY, line = {stroke: COLORS[g.level], 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none', 'data-sign': g.sign, 'data-level': g.level};
      if (g.sign === 'dot') signs[i] = add('circle', {cx, cy, r: 4.5, fill: COLORS.good, 'data-sign': 'dot', 'data-level': 'good'});
      else if (g.sign === 'ring') signs[i] = add('circle', {...line, cx, cy, r: 5});
      else if (g.sign === 'cross') signs[i] = add('path', {...line, d: `M${cx - 5} ${cy - 5}l10 10M${cx + 5} ${cy - 5}l-10 10`});
      else { const way = g.sign === 'left' ? -1 : 1, w = 9; signs[i] = add('path', {...line, d: `M${cx - way * w} ${cy}H${cx + way * w}m${-way * 5.5} -5l${way * 5.5} 5l${-way * 5.5} 5`}); }
      if (!heads[i]) { if (g.level === 'bad') labels[i].classList.add('bad'); return; }
      const dots = parts[i][0].querySelectorAll('.vf-notehead');
      g.right.forEach(k => dots[k]?.classList.add('bad')); if (g.left && heads[i].l) parts[i][1].classList.add('bad');
    }
    if (grade) chords.forEach((_, i) => sign(i, grade(i)));
    const top = titles ? -10 : big ? 30 : 12, height = signY + 14 - top;
    svg.setAttribute('viewBox', `0 ${top} ${x + 6} ${height}`); const zoom = titles ? scale : ScaleStaff.fit(host, x + 6, scale, both); svg.setAttribute('width', (x + 6) * zoom); svg.setAttribute('height', height * zoom);
    svg.removeAttribute('style'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', '和弦连接：' + chords.slice(0, 5).map(c => c.name).join('、'));
    return {
      sign,
      paint: (i, name) => parts[i]?.forEach(el => el.classList.toggle('now', name === 'now')),
      xOf: i => { const a = Math.max(0, Math.floor(i)), b = Math.min(xs.length - 1, a + 1); return (xs[a] + (xs[b] - xs[a]) * (i - a)) * zoom; }
    };
  }
  window.ChordStaff = {draw};
})();
