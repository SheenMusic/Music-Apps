/* 音程理论基础 V2 · 课后练习的页眉与页脚（只改外观文字，不碰答题程序）
   在 practice-ui.js 之后加载：页眉左侧换成「Logo + 音程理论基础 · 第 N 课」，隐藏 LESSON 标签；页脚统一写法。
   第几课写在 <html data-mt-lesson="1">。 */
(() => {
  'use strict';
  const lesson = document.documentElement.dataset.mtLesson || '';
  const brand = document.querySelector('.header-title-left');
  if (brand) {
    brand.classList.add('topbar-brand');
    brand.innerHTML = '<picture class="brand-mark"><source srcset="/assets/logo/sheen-logo-white-small.svg" media="(prefers-color-scheme: dark)"><img src="/assets/logo/sheen-logo-small.svg" alt="" width="13" height="13"></picture>';
    brand.append(`音程理论基础 · 第 ${lesson} 课`);
  }
  const badge = document.querySelector('.header-title-right');
  if (badge) badge.hidden = true;
  const foot = document.querySelector('.app-footer');
  if (foot) foot.textContent = '© Sheen · Music Theory';
})();
