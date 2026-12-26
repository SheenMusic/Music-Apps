/* Opens an encrypted student dashboard. GitHub Pages answers /students/<folder>/ with 404.html,
 * because that folder is not published; this script then finds the encrypted file and opens it with
 * the key contained in the link itself. Students keep their old link and type no password.
 * Made by scripts/encrypt-student-pages.mjs: PREFIX, ITERATIONS and the split of the derived bits
 * must be the same there. Every other missing address keeps the normal 404 page.
 */
(() => {
  'use strict';
  const PREFIX = 'sheenyang.com/student-page/v1';
  const ITERATIONS = 100000;
  const link = location.pathname.match(/^\/students\/([0-9a-f]{32}|[a-z]+-[0-9a-f]{16})(?:\/(?:index\.html)?)?$/);
  if (!link) return;
  const root = document.documentElement;
  root.classList.add('opening-student-page');   // 404.html hides its own text meanwhile.

  const bytes = text => new TextEncoder().encode(text);
  const fromBase64 = text => Uint8Array.from(atob(text),char=>char.charCodeAt(0));
  async function load() {
    const material = await crypto.subtle.importKey('raw',bytes(link[1]),'PBKDF2',false,['deriveBits']);
    const bits = await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-512',salt:bytes(PREFIX),iterations:ITERATIONS},material,384);
    const id = Array.from(new Uint8Array(bits,32),byte=>byte.toString(16).padStart(2,'0')).join('');
    const response = await fetch(`/students/private/${id}.json`,{cache:'no-cache'});
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Student page unavailable');
    const locked = await response.json();
    const key = await crypto.subtle.importKey('raw',bits.slice(0,32),'AES-GCM',false,['decrypt']);
    const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:fromBase64(locked.iv)},key,fromBase64(locked.data));
    return new TextDecoder().decode(plain);
  }
  const documentReady = new Promise(resolve=>{
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',resolve);
    else resolve();
  });
  Promise.all([load(),documentReady]).then(([html])=>{
    if (!html) {root.classList.remove('opening-student-page');return;}   // No such student: normal 404 page.
    document.open();document.write(html);document.close();
  }).catch(async ()=>{
    await documentReady;
    document.getElementById('studentPageStatus').textContent = '学习页没有加载出来，请检查网络后刷新。如果还是打不开，请换手机自带的浏览器打开，或联系老师。';
  });
})();
