/* 音程理论基础 V2 · 页眉进度条外观（只改样子，不碰拖动、预览与进度计算）
   与听力课 V2.1 的进度格一致：每一节是一段两端圆头的线条，节与节之间留一道空隙。
   做法：读出 chord-lesson.js 画的小节分界（.progress-tick 的位置），给 .progress-wrap 加一层遮罩，
   把整条进度条切成几段圆头线。原来的底色、看过的浅色段、当前进度都照旧显示在遮罩里面。
   小节分界或进度条宽度变化时重新计算（换小节、横竖屏切换）。 */
(() => {
  'use strict';
  const wrap = document.querySelector('.progress-wrap');
  if (!wrap) return;
  const GAP = 4;   // 段与段之间的空隙（px）

  function draw() {
    const width = wrap.clientWidth, height = wrap.clientHeight;
    if (!width || !height) return;
    const r = height / 2;
    // 分界点（百分比）→ 每一段的起止（px）
    const cuts = [...wrap.querySelectorAll('.progress-tick')].map(t => parseFloat(t.style.left) / 100 * width).sort((a, b) => a - b);
    const edges = [0, ...cuts, width];
    const layers = [], sizes = [], positions = [];
    for (let i = 0; i < edges.length - 1; i++) {
      const start = edges[i] + (i ? GAP / 2 : 0), end = edges[i + 1] - (i < edges.length - 2 ? GAP / 2 : 0);
      const length = end - start;
      if (length <= 0) continue;
      if (length <= height) {   // 太短的段画成一个圆点
        layers.push('radial-gradient(circle closest-side, #000 98%, transparent)');
        sizes.push(`${length}px ${height}px`); positions.push(`${start}px 0`);
        continue;
      }
      // 中间的直线 + 两端的半圆
      layers.push('linear-gradient(#000, #000)');
      sizes.push(`${length - height}px ${height}px`); positions.push(`${start + r}px 0`);
      layers.push('radial-gradient(circle closest-side, #000 98%, transparent)');
      sizes.push(`${height}px ${height}px`); positions.push(`${start}px 0`);
      layers.push('radial-gradient(circle closest-side, #000 98%, transparent)');
      sizes.push(`${height}px ${height}px`); positions.push(`${end - height}px 0`);
    }
    for (const prefix of ['mask', 'webkitMask']) {
      wrap.style[prefix + 'Image'] = layers.join(', ');
      wrap.style[prefix + 'Size'] = sizes.join(', ');
      wrap.style[prefix + 'Position'] = positions.join(', ');
      wrap.style[prefix + 'Repeat'] = 'no-repeat';
      wrap.style[prefix + 'Origin'] = 'content-box';
      wrap.style[prefix + 'Clip'] = 'content-box';
    }
  }

  let queued = false;
  const redraw = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; draw(); }); };
  // 只看小节分界的变化；进度条自己的 style（遮罩）由这里写入，不能再触发重画
  new MutationObserver(records => { if (records.some(r => r.target !== wrap)) redraw(); })
    .observe(wrap, {childList: true, subtree: true, attributes: true, attributeFilter: ['style']});
  new ResizeObserver(redraw).observe(wrap);
  redraw();
})();
