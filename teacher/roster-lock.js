/* Teacher page password. The website only holds the encrypted student list
 * (teacher-roster.enc.json, written by scripts/encrypt-teacher-roster.mjs while publishing).
 * The password never leaves this browser and is not stored: the browser keeps a
 * non-exportable key, so each device asks once.
 * SALT, ITERATIONS and normalize() must be the same as in the script.
 * teacherAccess.ready resolves with the roster once the page is unlocked.
 */
const teacherAccess = (() => {
  'use strict';
  const SALT = 'sheenyang.com/teacher-roster/v1';
  const ITERATIONS = 600000;
  const normalize = password => password.normalize('NFKC').trim();
  const bytes = text => new TextEncoder().encode(text);
  const fromBase64 = text => Uint8Array.from(atob(text),char=>char.charCodeAt(0));

  // The key lives in IndexedDB; without storage the page simply asks again next time.
  function keyStore(mode, action) {
    return new Promise((resolve,reject)=>{
      const open = indexedDB.open('sheen-teacher',1);
      open.onupgradeneeded = ()=>open.result.createObjectStore('keys');
      open.onerror = ()=>reject(open.error);
      open.onsuccess = ()=>{
        const db = open.result, transaction = db.transaction('keys',mode);
        const request = action(transaction.objectStore('keys'));
        transaction.oncomplete = ()=>{db.close();resolve(request.result);};
        transaction.onabort = ()=>{db.close();reject(transaction.error);};
      };
    });
  }
  const savedKey = ()=>keyStore('readonly',store=>store.get('roster')).catch(()=>null);
  const saveKey = key=>keyStore('readwrite',store=>store.put(key,'roster')).catch(()=>{});
  const forgetKey = ()=>keyStore('readwrite',store=>store.delete('roster')).catch(()=>{});

  async function deriveKey(password) {
    const material = await crypto.subtle.importKey('raw',bytes(normalize(password)),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:bytes(SALT),iterations:ITERATIONS},material,{name:'AES-GCM',length:256},false,['decrypt']);
  }
  // null means the key does not fit: wrong password, or the password was changed.
  async function decrypt(locked, key) {
    try {
      const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:fromBase64(locked.iv)},key,fromBase64(locked.data));
      return JSON.parse(new TextDecoder().decode(plain));
    } catch { return null; }
  }
  // The private source copy has the plain list and no encrypted one; the website never has the plain list.
  function sourceRoster() {
    return new Promise(resolve=>{
      const script = document.createElement('script');script.src = './teacher-roster.js';
      script.onload = ()=>resolve(teacherRoster);
      script.onerror = ()=>resolve(null);
      document.head.append(script);
    });
  }

  const lock = document.getElementById('teacherLock'), form = document.getElementById('teacherLockForm');
  const input = document.getElementById('teacherPassword'), submit = form.querySelector('button');
  const message = document.getElementById('teacherLockMessage');
  function askPassword(locked) {
    form.hidden = false;input.focus();
    return new Promise(resolve=>form.addEventListener('submit',async event=>{
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;message.textContent = '正在解锁…';
      const key = await deriveKey(input.value), roster = await decrypt(locked,key);
      submit.disabled = false;
      if (!roster) {message.textContent = '密码不对，请再试一次。';input.select();return;}
      input.value = '';message.textContent = '';
      await saveKey(key);
      resolve(roster);
    }));
  }

  async function unlock() {
    let response;
    try { response = await fetch('./teacher-roster.enc.json',{cache:'no-cache'}); } catch { /* Offline, or opened as a file. */ }
    if (!response?.ok) {
      const roster = response && response.status !== 404 ? null : await sourceRoster();
      if (!roster) message.textContent = response?.status === 404
        ? '学员名单没有发布：请检查 GitHub 里的 TEACHER_PASSWORD（至少 12 位），再重新发布。'
        : '名单加载失败，请检查网络后刷新页面。';
      return roster;
    }
    const locked = await response.json(), key = await savedKey();
    return key && await decrypt(locked,key) || askPassword(locked);
  }
  const ready = unlock().then(roster=>{
    // Without a list the page stays closed and the message above says why.
    if (!roster) return new Promise(()=>{});
    lock.hidden = true;
    document.body.classList.remove('teacher-locked');
    return roster;
  });
  document.getElementById('teacherRelock').addEventListener('click',async ()=>{await forgetKey();location.reload();});
  return {ready};
})();
