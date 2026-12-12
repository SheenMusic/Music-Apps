/* Visits to the works and score pages, in the teacher's Google Sheet, sheet 「作品访问」 (kind 'works').
   Loaded on /works/ and /scores/ pages, before works.js and consent.js.

   One row per event:
   - open   打开页面: every page open.
   - audio / video 播放音频 / 播放视频: the first play of each kind on this page view.
   - click  点击链接: every link click (the link text and where it goes).
   - leave  离开页面: when the page is hidden or closed: seconds the page was visible, seconds of
            audio / video actually played, and the furthest share of a recording that was played.

   Every row also carries where the visit came from (kept for the whole browser session, so a visitor
   who arrives from Douyin and then clicks around is still 「www.douyin.com」), any ?from= / utm_ tag,
   the device (phone / tablet / computer, system, in-app browser such as 微信 or 抖音), and a random
   visitor number with a visit count, to tell new from returning visitors. Nothing personal is sent.
   The relay at api.sheenyang.com adds the approximate country / region / city (from Cloudflare).
   The teacher's own device (localStorage sheen.teacherDevice, set by /teacher/) is recorded too, with
   teacher: true, shown as 「老师本人」 in the sheet, so tests can be filtered out when summarising.

   window.sheenVisit.context() gives the same fields to consent.js and works.js, for the 「免费乐谱」 rows. */
(() => {
  'use strict';
  const RECORD_URL = 'https://api.sheenyang.com/';

  const store = (area, key, value) => {
    try {
      if (value === undefined) return area.getItem(key);
      area.setItem(key, value);
    } catch { /* Private mode: nothing is remembered. */ }
    return null;
  };
  let isTeacher = false;
  try { isTeacher = Boolean(localStorage.getItem('sheen.teacherDevice')); } catch { /* Not the teacher. */ }

  // Where the visit came from, worked out once per browser session (a tab and its reloads).
  function sessionContext(){
    const saved = store(sessionStorage, 'sheen.visit.session');
    if (saved) {
      try { return JSON.parse(saved); } catch { /* Start again. */ }
    }
    let source = '直接打开', sourceDetail = '';
    try {
      if (document.referrer) {
        const from = new URL(document.referrer);
        source = from.hostname === location.hostname ? '站内' : from.hostname;
        sourceDetail = from.hostname + from.pathname;
      }
    } catch { /* Unknown source. */ }
    const params = new URLSearchParams(location.search);
    const tag = ['from', 'utm_source', 'utm_medium', 'utm_campaign']
      .filter(name => params.get(name)).map(name => `${name}=${params.get(name)}`).join(' ');
    // A random visitor number that stays in this browser, and how many sessions it has had.
    let visitor = store(localStorage, 'sheen.visitor');
    if (!visitor) {
      visitor = Math.random().toString(36).slice(2, 10);
      store(localStorage, 'sheen.visitor', visitor);
    }
    const visitCount = (Number(store(localStorage, 'sheen.visitor.count')) || 0) + 1;
    store(localStorage, 'sheen.visitor.count', String(visitCount));
    const context = {source, sourceDetail, tag, visitor, visitCount};
    store(sessionStorage, 'sheen.visit.session', JSON.stringify(context));
    return context;
  }

  function device(){
    const agent = navigator.userAgent;
    const tablet = /iPad|Tablet/i.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)
      || (/Android/i.test(agent) && !/Mobile/i.test(agent));
    const kind = tablet ? '平板' : /Android|iPhone|iPod|Mobile/i.test(agent) ? '手机' : '电脑';
    const system = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1) ? 'iOS'
      : /Android/i.test(agent) ? 'Android' : /HarmonyOS/i.test(agent) ? '鸿蒙'
      : /Mac OS X/.test(agent) ? 'Mac' : /Windows/.test(agent) ? 'Windows' : /Linux/.test(agent) ? 'Linux' : '';
    const app = /aweme|BytedanceWebview|douyin/i.test(agent) ? '抖音内置' : /MicroMessenger/i.test(agent) ? '微信内置'
      : /Weibo/i.test(agent) ? '微博内置' : /XiaoHongShu|xhsdiscover/i.test(agent) ? '小红书内置'
      : /bilibili/i.test(agent) ? 'B站内置' : /Instagram/i.test(agent) ? 'Instagram 内置' : /Line\//.test(agent) ? 'LINE 内置' : '';
    return [kind, system, app].filter(Boolean).join(' · ');
  }

  const session = sessionContext();
  const deviceText = device();
  // The previous page on this site, e.g. /works/ → /works/shinunoga-ii-wa/.
  let previous = '';
  try {
    const from = document.referrer ? new URL(document.referrer) : null;
    if (from && from.hostname === location.hostname) previous = from.pathname;
  } catch { /* Unknown. */ }

  function context(){
    return {source:session.source, sourceDetail:session.sourceDetail, tag:session.tag, previous,
      device:deviceText, visitor:session.visitor, visitCount:session.visitCount,
      language:document.documentElement.dataset.siteLanguage || 'zh', teacher:isTeacher};
  }

  // The page's name: the Chinese title of a work or score, or the section's home page.
  const parts = location.pathname.split('/').filter(Boolean);
  const section = parts[0] || '';
  const pageId = parts[1] || 'index';
  const heading = document.querySelector('h1');
  const pageTitle = parts[1]
    ? (heading?.querySelector('[data-content-lang="zh"]') || heading)?.textContent.trim() || pageId
    : section === 'scores' ? '乐谱首页' : '作品首页';

  function send(action, extra = {}){
    const row = {kind:'works', work:pageTitle, workId:section === 'scores' ? `scores/${pageId}` : pageId,
      action, page:location.pathname, ...context(), ...extra};
    try { fetch(RECORD_URL, {method:'POST', mode:'no-cors', keepalive:true, body:JSON.stringify(row)}).catch(() => {}); }
    catch { /* Recording must never get in the way of the page. */ }
  }

  // After all deferred scripts, so site-language.js has set the page language.
  document.addEventListener('DOMContentLoaded', () => send('open'));

  // Seconds the page is actually on screen.
  let visibleSince = document.visibilityState === 'visible' ? Date.now() : 0, visibleTotal = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') visibleSince = Date.now();
    else if (visibleSince) { visibleTotal += Date.now() - visibleSince; visibleSince = 0; }
  });

  // Seconds of audio / video played (skipping and repeats counted as heard), and the furthest share reached.
  let played = 0, furthest = 0;
  const firstPlay = new Set();
  for (const media of document.querySelectorAll('audio, video')) {
    let last = null;
    media.addEventListener('play', () => {
      last = media.currentTime;
      const kind = media.tagName === 'VIDEO' ? 'video' : 'audio';
      if (!firstPlay.has(kind)) { firstPlay.add(kind); send(kind, {media:mediaName(media)}); }
    });
    media.addEventListener('timeupdate', () => {
      if (last !== null && !media.paused) {
        const step = media.currentTime - last;
        if (step > 0 && step < 2) played += step;
      }
      last = media.currentTime;
      if (media.duration) furthest = Math.max(furthest, media.currentTime / media.duration);
    });
    media.addEventListener('seeking', () => { last = null; });
    media.addEventListener('ended', () => { furthest = 1; });
  }
  function mediaName(media){
    const src = media.currentSrc || media.querySelector('source')?.src || '';
    return src ? decodeURIComponent(src.split('/').pop()) : '';
  }

  // Link clicks. Score views and downloads are counted separately in 「免费乐谱」.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || link.matches('[data-score-consent], .score-window-link')) return;
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
    let target = href;
    try {
      const url = new URL(href, location.href);
      target = url.hostname === location.hostname ? url.pathname + url.hash : url.hostname + url.pathname;
      if (url.protocol === 'mailto:') target = 'mailto:' + url.pathname;
    } catch { /* Keep the raw address. */ }
    send('click', {link:`${(link.innerText || link.textContent).replace(/\s+/g, ' ').trim().slice(0, 60)} → ${target}`});
  }, true);

  // Leaving: sent once, when the page is first hidden (switching apps, closing or leaving the tab).
  let left = false;
  function leave(){
    if (left) return;
    left = true;
    if (visibleSince) { visibleTotal += Date.now() - visibleSince; visibleSince = 0; }
    send('leave', {seconds:Math.round(visibleTotal / 1000), played:Math.round(played),
      playedShare:firstPlay.size ? Math.round(furthest * 100) : ''});
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') leave(); });
  window.addEventListener('pagehide', leave);

  window.sheenVisit = {context};
})();
