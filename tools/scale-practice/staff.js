/* 音阶练习 · 谱面。全音符 + 指法数字，整条音阶画成一行；放不下就左右滑动。 */
(() => {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg', HEAD = 8, NOTE = 34;
  const HANDS = {r: '#2f659c', l: '#7a4fa3'};          // 双手时：右手蓝，左手紫，和键盘上的指法一样
  const COLORS = {good: '#2f9e58', fair: '#d99a00', bad: '#c8281a'};
  // 每个八度一段，按音高选谱号；和上一段一样就不重写。音区只差一点时不换，免得谱号来回变
  function clefs(notes, size) {
    const out = [];
    for (let from = 0; from < notes.length; from += size) {
      const part = notes.slice(from, from + size), mean = part.reduce((s, x) => s + x.midi, 0) / part.length, before = out.at(-1);
      out.push(part.length < 3 && before ? before : mean >= (before === 'treble' ? 56 : before ? 64 : 59) ? 'treble' : 'bass');
    }
    return out;
  }
  // 放得下时把谱子放大一点，最多大三成；矮屏幕（1280 × 720）的大谱表不放大
  const fit = (host, width, scale, tall) => tall && innerHeight < 800 ? scale * .88 : Math.max(scale, Math.min(scale * 1.3, (host.clientWidth - 8) / width));
  /* hands：{r: 音, l: 音}；marks：每只手每个音前的记号；size：一个八度几个音；bar：一小节几个音（0 不画小节线）
     grade(手, 第几个音)：弹完后的结果 {sign: 'dot' 准 / 'left' 早 / 'right' 晚 / 'cross' 弹错 / 'ring' 漏弹, level: good / fair / bad} */
  function draw(host, {hands, marks, key, size, bar = 0, grade}) {
    host.replaceChildren();
    const VF = window.Vex?.Flow;
    if (!VF) { host.textContent = '五线谱没有载入，请检查网络后刷新。'; return {paint() {}, xOf: () => 0}; }
    const order = ['r', 'l'].filter(h => hands[h]), SCALE = order.length > 1 ? 1.1 : 1.35, heads = {}, tops = {}, count = hands[order[0]].length;
    const renderer = new VF.Renderer(host, VF.Renderer.Backends.SVG), context = renderer.getContext();
    context.scale(SCALE, SCALE);
    const signs = Object.fromEntries(order.map(h => [h, clefs(hands[h], size)]));
    // 每只手都不换谱号的地方，两段连起来画
    const cuts = [0];
    for (let k = 1; k * size < count; k++) if (order.some(h => signs[h][k] !== signs[h][k - 1])) cuts.push(k * size);
    let x = order.length > 1 ? 14 : 2;
    cuts.forEach((from, c) => {
      const to = cuts[c + 1] ?? count, first = c === 0, staves = [], voices = [], k = from / size;
      const lead = first ? 46 + (key ? VF.keySignature(key).length * 11 : 0) : 34, width = lead + (to - from) * NOTE + (to === count ? 14 : 0);
      order.forEach((hand, s) => {
        const clef = signs[hand][k], stave = new VF.Stave(x, 40 + s * 118, width);
        if (first) stave.addClef(clef); else if (clef !== signs[hand][k - 1]) stave.addClef(clef, 'small');
        if (first && key) stave.addKeySignature(key);
        stave.setBegBarType(VF.Barline.type.NONE).setEndBarType(VF.Barline.type.NONE);
        const drawn = hands[hand].slice(from, to).map((n, i) => {
          const note = new VF.StaveNote({clef, keys: [`${n.letter.toLowerCase()}/${n.octave}`], duration: 'w'}), mark = marks[hand][from + i];
          if (mark) note.addModifier(new VF.Accidental(mark), 0);
          return note;
        });
        voices.push(new VF.Voice({num_beats: 4, beat_value: 4}).setMode(VF.Voice.Mode.SOFT).addTickables(drawn));
        staves.push(stave); (heads[hand] ||= []).push(...drawn); tops[hand] = stave;
      });
      const startX = Math.max(...staves.map(s => s.getNoteStartX()));
      staves.forEach(s => { s.setNoteStartX(startX); s.setContext(context).draw(); });
      if (first && staves.length > 1) for (const type of ['BRACE', 'SINGLE_LEFT'])
        new VF.StaveConnector(staves[0], staves[1]).setType(VF.StaveConnector.type[type]).setContext(context).draw();
      const formatter = new VF.Formatter();
      voices.forEach(v => formatter.joinVoices([v]));
      formatter.format(voices, x + width - startX - 20);
      voices.forEach((v, i) => v.draw(context, staves[i]));
      x += width;
    });
    const svg = host.querySelector('svg'), add = (tag, attrs, text) => {
      const el = document.createElementNS(SVG, tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      if (text !== undefined) el.textContent = text;
      svg.append(el); return el;
    };
    const xOf = i => heads[order[0]][i].getAbsoluteX() + HEAD, groups = {};
    // 早：向左的箭头；晚：向右；偏得越多箭头越长
    function sign(cx, cy, {sign, level, reach = 0}) {
      const color = COLORS[level], line = {stroke: color, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none', 'data-sign': sign, 'data-level': level};
      if (sign === 'dot') return add('circle', {cx, cy, r: 4.5, fill: color, 'data-sign': sign, 'data-level': level});
      if (sign === 'ring') return add('circle', {...line, cx, cy, r: 5});
      if (sign === 'cross') return add('path', {...line, d: `M${cx - 5} ${cy - 5}l10 10M${cx + 5} ${cy - 5}l-10 10`});
      const w = 7 + 5 * Math.min(1, reach), way = sign === 'left' ? -1 : 1;
      add('path', {...line, d: `M${cx - way * w} ${cy}H${cx + way * w}m${-way * 5.5} -5l${way * 5.5} 5l${-way * 5.5} 5`});
    }
    for (const hand of order) groups[hand] = heads[hand].map((note, i) => {
      const ny = note.getYs()[0], stave = tops[hand], left = hand === 'l', cx = note.getAbsoluteX() + HEAD;
      const ty = left ? Math.max(stave.getYForLine(4), ny) + 24 : Math.min(stave.getYForLine(0), ny) - 13;
      add('text', {x: cx, y: ty, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 600, 'font-family': 'inherit', fill: order.length > 1 ? HANDS[hand] : '#20252b'}, hands[hand][i].finger);
      const result = grade?.(hand, i);
      if (result) sign(cx, left ? ty + 15 : ty - 23, result);
      return note.getSVGElement?.() || document.getElementById('vf-' + note.getAttribute('id'));
    });
    // 小节线：画在两个音中间
    if (bar >= 1 && bar % 1 === 0) for (let i = bar; i < count; i += bar) {
      const at = (xOf(i - 1) + xOf(i)) / 2 + (order.some(h => marks[h][i]) ? -4 : 0);
      for (const h of order) add('line', {x1: at, x2: at, y1: tops[h].getYForLine(0), y2: tops[h].getYForLine(4), stroke: '#8a95a1', 'stroke-width': 1.2, 'data-bar': ''});
    }
    // 上下留好放箭头的位置，出结果时谱子不会跳
    const box = svg.getBBox(), width = x + 4, up = grade ? 4 : order.includes('r') ? 26 : 6, below = grade ? 6 : order.includes('l') ? 28 : 6;
    svg.setAttribute('viewBox', `0 ${box.y - up} ${width} ${box.height + up + below}`);
    const zoom = fit(host, width, SCALE, order.length > 1);
    svg.setAttribute('width', width * zoom); svg.setAttribute('height', (box.height + up + below) * zoom);
    svg.removeAttribute('style');   // VexFlow 会写死画布高度
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', '音阶五线谱和指法');
    const xs = heads[order[0]].map((_, i) => xOf(i));
    return {
      // 给第 i 个音换颜色：'now' 正在弹 / 'fair' 不够准 / 'bad' 弹错 / '' 复原
      paint: (i, hand, name) => groups[hand]?.[i]?.setAttribute('class', 'vf-stavenote ' + name),
      // 第 i 个音的横坐标，i 可以是小数
      xOf: i => { const a = Math.floor(i), b = Math.min(count - 1, a + 1); return (xs[a] + (xs[b] - xs[a]) * (i - a)) * zoom; }
    };
  }

  /* ---------- 左右滑动：触控板、Magic Mouse、手指直接滑；普通鼠标按住拖；键盘按住左右键 ---------- */
  /* 自动滚动和动态谱一样：镜头平滑地走，当前的音在画面中间三分之一，起步和停下都是缓的 */
  const FOCUS = .4, PULL = 3.2;
  let box = null, aim = null, once = false, held = 0, drag = null, moving = false, at = 0, speed = 0, clock = 0;
  const edges = () => { box.classList.toggle('more-left', box.scrollLeft > 4); box.classList.toggle('more-right', box.scrollLeft < box.scrollWidth - box.clientWidth - 4); };
  const place = x => Math.max(0, Math.min(box.scrollWidth - box.clientWidth, x - box.clientWidth * FOCUS));
  function move(now) {
    const dt = Math.min(.05, (now - clock) / 1000); clock = now;
    if (held) { aim = null; speed = 0; at = box.scrollLeft + held * 840 * dt; }
    else if (aim) {
      const gap = place(aim()) - at, pull = once ? PULL * 2 : PULL;
      speed += (pull * pull * gap - 2 * pull * speed) * dt; at += speed * dt;
      if (once && Math.abs(gap) < .5 && Math.abs(speed) < 4) aim = null;
    } else { moving = false; speed = 0; return; }
    box.scrollLeft = at; requestAnimationFrame(move);
  }
  const wake = () => { if (moving) return; moving = true; at = box.scrollLeft; speed = 0; clock = performance.now(); requestAnimationFrame(move); };
  // 滑到某个位置就停（now：不要动画，直接到）
  function follow(x, now) {
    if (now) { aim = null; speed = 0; box.scrollLeft = at = place(x); edges(); } else { aim = () => x; once = true; wake(); }
  }
  // 一直跟着走：where() 返回现在该看的位置
  function track(where) { aim = where; once = false; wake(); }
  function slide(host) {
    box = host;
    box.addEventListener('scroll', edges, {passive: true});
    for (const type of ['wheel', 'touchstart']) box.addEventListener(type, () => { aim = null; }, {passive: true});
    box.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button || box.scrollWidth <= box.clientWidth) return;
      aim = null; drag = {x: e.clientX, left: box.scrollLeft}; box.setPointerCapture(e.pointerId); box.classList.add('dragging');
    });
    box.addEventListener('pointermove', e => { if (drag) box.scrollLeft = drag.left + drag.x - e.clientX; });
    for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, () => { drag = null; box.classList.remove('dragging'); });
    addEventListener('keydown', e => {
      if (!/^Arrow(Left|Right)$/.test(e.key) || e.metaKey || e.ctrlKey || e.altKey || !box.offsetParent || e.target.closest?.('input')) return;
      e.preventDefault(); held = e.key === 'ArrowLeft' ? -1 : 1; wake();
    });
    addEventListener('keyup', e => { if (/^Arrow/.test(e.key)) held = 0; });
    addEventListener('blur', () => { held = 0; });
    addEventListener('resize', edges);
  }
  window.ScaleStaff = {draw, fit, slide, follow, track, edges: () => edges()};
})();
