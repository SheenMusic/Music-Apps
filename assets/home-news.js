/* Home page "News": the latest five entries of /data/news.json.
   Add an entry at the top of that file (date, link, zh / en / ja); nothing else changes.
   The page language comes from <section data-news-lang="zh|en|ja">. */
(() => {
  'use strict';
  const section = document.querySelector('[data-news-lang]');
  if (!section) return;
  const lang = section.dataset.newsLang;
  const list = section.querySelector('.news-list');
  fetch('/data/news.json', {cache:'no-cache'})
    .then(response => { if (!response.ok) throw new Error('News unavailable'); return response.json(); })
    .then(items => {
      const fragment = document.createDocumentFragment();
      for (const item of items.slice(0, 5)) {
        const row = document.createElement('li');
        const link = document.createElement('a');
        link.className = 'news-item';
        link.href = item.href;
        const date = document.createElement('time');
        date.dateTime = item.date;
        date.textContent = item.date.replace('-', '.');
        const text = document.createElement('span');
        text.className = 'news-text';
        text.textContent = item[lang] || item.en || item.zh;
        const arrow = document.createElement('span');
        arrow.className = 'news-arrow';
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '→';
        link.append(date, text, arrow);
        row.append(link);
        fragment.append(row);
      }
      list.replaceChildren(fragment);
      section.hidden = !items.length;
    })
    .catch(() => { section.hidden = true; });
})();
