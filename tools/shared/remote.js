/* 用手机或 iPad 看：琴接在电脑上，练习在手机或 iPad 上做。
   电脑（发）点按钮出现二维码；手机或 iPad（收）扫码后打开同一个练习页，网址 # 后面带着 link=随机码。
   电脑只传「哪个键、什么时候」，谱子、节拍器、判定都在收的那一边。
   转发用教室现成的两人小房间（classroom 仓库 src/index.js 的 /api/cam，随机码就是钥匙）；
   两台设备能直接连上时改走直连，更快。样式在 remote.css。 */
(() => {
  'use strict';
  const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
  const SERVER = LOCAL ? 'ws://localhost:8787' : 'wss://classroom.sheenyang.com';
  const now = () => performance.now(), hash = new URLSearchParams(location.hash.slice(1)), CODE = /^[0-9a-f]{32}$/;
  const receiving = CODE.test(hash.get('link') || '');
  const SYNC = 2000, LOST = 7000;                 // 每隔多久对一次时；多久没有回音算断了

  /* ---------- 两台设备之间的一条线：h 电脑 / c 手机或 iPad ---------- */
  class Line {
    constructor(code, role, on) { Object.assign(this, {code, role, on, retry: 0, jobs: Promise.resolve(), id: crypto.randomUUID()}); this.open(); }
    open() {
      clearTimeout(this.timer);
      const ws = this.ws = new WebSocket(`${SERVER}/api/cam?c=${this.code}&role=${this.role}&id=${this.id}`);
      ws.onopen = () => { this.retry = 0; };
      ws.onmessage = e => { if (e.data !== 'pong') this.got(JSON.parse(e.data), 'ws'); };
      ws.onclose = e => {
        if (this.closed || ws !== this.ws) return;
        if (e.code === 4001) { this.close(); return this.on.replaced(); }       // 另一台设备扫了同一个码
        this.timer = setTimeout(() => this.open(), Math.min(8000, 500 * 2 ** this.retry++));
      };
      clearInterval(this.beat); this.beat = setInterval(() => { if (this.ws.readyState === 1) this.ws.send('ping'); }, 20000);
    }
    // 从睡眠里回来时，不等下一次重试
    wake() { if (!this.closed && this.ws.readyState > 1) { this.retry = 0; this.open(); } }
    get direct() { return this.dc?.readyState === 'open' && this.pc.connectionState === 'connected'; }
    send(m, way) {
      const text = JSON.stringify(m);
      if (way !== 'ws' && this.direct) this.dc.send(text); else if (this.ws.readyState === 1) this.ws.send(text);
    }
    got(m, way) {
      if (this.closed) return;
      if (/^(peer|offer|answer|ice)$/.test(m.t)) { this.jobs = this.jobs.then(() => this.signal(m)).catch(e => console.warn('直连', e)); if (m.t === 'peer') this.on.peer(); }
      else this.on.message(m, way);
    }
    // 直连：由电脑发起；连不上也没关系，继续由服务器转发
    connection(n) {
      this.pc?.close(); this.n = n; this.early = [];
      const pc = this.pc = new RTCPeerConnection({iceServers: [{urls: 'stun:stun.cloudflare.com:3478'}]});
      this.dc = pc.createDataChannel('keys', {negotiated: true, id: 1});
      this.dc.onmessage = e => { if (pc === this.pc) this.got(JSON.parse(e.data), 'dc'); };
      pc.onicecandidate = e => { if (e.candidate) this.send({t: 'ice', n, c: e.candidate.toJSON()}, 'ws'); };
      return pc;
    }
    async signal(m) {
      if (this.closed || !window.RTCPeerConnection) return;
      if (m.t === 'peer') {
        if (this.role !== 'h' || this.direct) return;
        const pc = this.connection(crypto.randomUUID());
        await pc.setLocalDescription(); this.send({t: 'offer', n: this.n, sdp: pc.localDescription.sdp}, 'ws');
      } else if (m.t === 'offer') {
        const pc = this.connection(m.n);
        await pc.setRemoteDescription({type: 'offer', sdp: m.sdp}); await pc.setLocalDescription();
        this.send({t: 'answer', n: m.n, sdp: pc.localDescription.sdp}, 'ws');
      } else if (m.n !== this.n) return;
      else if (m.t === 'answer') { await this.pc.setRemoteDescription({type: 'answer', sdp: m.sdp}); for (const c of this.early.splice(0)) await this.pc.addIceCandidate(c).catch(() => {}); }
      else if (this.pc.remoteDescription) await this.pc.addIceCandidate(m.c).catch(() => {}); else this.early.push(m.c);
    }
    close() { this.closed = true; clearTimeout(this.timer); clearInterval(this.beat); this.pc?.close(); this.ws.close(); }
  }

  // 练习时屏幕不要自己关掉
  let lock = null, awake = false;
  async function keepAwake(on) {
    awake = on;
    try { if (on && !document.hidden) lock = await navigator.wakeLock?.request('screen'); else if (!on) { await lock?.release(); lock = null; } } catch { /* 这台设备不支持 */ }
  }
  document.addEventListener('visibilitychange', () => { if (awake && !document.hidden) keepAwake(true); });

  /* ---------- 收：手机或 iPad ---------- */
  // message(MIDI 消息)：时刻已经换算成这台设备的时间；change()：连上或断开；settings(设置)：第一次连上时，用电脑上选好的
  let line = null, state = 'connecting', samples = [], seen = 0;
  function receive({message, change, settings}) {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';       // iPhone、iPad 静音时也听得到节拍器
    const turn = name => { if (state !== name) { state = name; change(); } };
    const ask = () => line.send({t: 'sync', a: now()});
    // 对时：来回最快的那一次最准；两台设备的钟会慢慢走开，越久以前的越不可靠
    const doubt = s => s.trip / 2 + (now() - s.at) * 5e-5;
    let used = null;
    function offset() {                 // 每个音最多挪 1 毫秒，节奏里不会突然跳一下
      const best = samples.reduce((a, b) => doubt(b) < doubt(a) ? b : a).offset;
      used = used === null || Math.abs(best - used) > 60 ? best : used + Math.max(-1, Math.min(1, best - used));
      return used;
    }
    const hurry = () => { for (let i = 0; i < 6; i++) setTimeout(ask, i * 60); };
    line = new Line(hash.get('link'), 'c', {
      peer: hurry,
      replaced: () => turn('replaced'),
      message(m) {
        const t = now();
        if (m.t === 'sync') {
          samples = [...samples.filter(s => t - s.at < 300000), {trip: t - m.a, offset: m.b - (m.a + t) / 2, at: t}]; seen = t;
          if (samples.length >= 4) turn('on');
        } else if (m.t === 'key' && samples.length) message({data: m.d, timeStamp: Math.min(t, m.at - offset())});
        else if (m.t === 'set') {
          const once = 'sheen.remoteSet.' + hash.get('link');
          try { if (sessionStorage.getItem(once)) return; sessionStorage.setItem(once, 1); } catch { /* 每次都用电脑的 */ }
          settings(m.set);
        } else if (m.t === 'bye') { line.close(); turn('ended'); }
      }
    });
    setInterval(() => { if (line.closed) return; ask(); if (state === 'on' && now() - seen > LOST) turn('lost'); if (state === 'connecting' && now() > 10000) turn('absent'); }, SYNC);
    document.addEventListener('visibilitychange', () => { if (document.hidden) return; line.wake(); samples = []; used = null; hurry(); });      // 睡眠时钟可能停过，重新对时
    keepAwake(true);
  }
  const LABEL = {connecting: '正在连接电脑…', absent: '没连上电脑', on: '电钢琴已连接', lost: '正在重新连接…', ended: '电脑已断开', replaced: '已换成另一台设备'};
  const HINT = {absent: '没连上电脑：在电脑上点「用手机或 iPad 看」，再扫一次码。', ended: '想接着用，就在电脑上点「用手机或 iPad 看」，再扫一次码。', replaced: '另一台设备扫了同一个码，琴键传到那边去了。'};

  /* ---------- 发：电脑 ---------- */
  // settings()：现在的设置；start()：弹窗打开时，电脑这边停下；stop()：断开后，电脑接着练；passed()：手机或 iPad 上通过了
  let host = null, dialog = null, button = null;
  const KEPT = 'sheen.remoteCode', make = (tag, props, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
  function setup(options) {
    host = {...options, held: new Set(), at: 0};
    button = make('button', {className: 'link', id: 'share', type: 'button', textContent: '用手机或 iPad 看', hidden: true});
    document.getElementById('midi').before(button);
    button.addEventListener('click', share);
  }
  // 琴连上以后才出现；刷新电脑上的页面，接着传
  function ready(on) {
    if (!button) return;
    button.hidden = !on;
    try { if (on && !line && sessionStorage.getItem(KEPT)) share(); } catch { /* 不记也行 */ }
  }
  async function share() {
    if (line) return;
    let code = '';
    try { code = sessionStorage.getItem(KEPT) || ''; } catch { /* 用新的 */ }
    if (!CODE.test(code)) code = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    try { sessionStorage.setItem(KEPT, code); } catch { /* 刷新后要重新扫 */ }
    const url = new URL(location.href), tail = new URLSearchParams(url.hash.slice(1));
    tail.set('link', code); url.hash = tail;
    const qr = make('div', {className: 'remote-qr'}), title = make('h2', {}), text = make('p', {}), stop = make('button', {className: 'btn quiet', type: 'button'});
    qr.dataset.url = url.href; title.setAttribute('role', 'status');
    dialog = make('dialog', {className: 'remote'}, qr, title, text, stop);
    document.body.append(dialog); dialog.showModal();
    stop.addEventListener('click', end);
    dialog.addEventListener('cancel', e => { e.preventDefault(); if (!host.up) end(); });     // 正在传的时候，按 Esc 不会断开
    host.show = up => {
      host.up = up; dialog.classList.toggle('up', up);
      title.textContent = up ? '请看手机或 iPad' : host.at ? '正在等它回来…' : '用手机或 iPad 的相机扫一扫';
      text.textContent = up ? '电脑放着就行，不要合上盖子，也不要关这个页面。' : host.at ? '手机或 iPad 锁屏或离开了练习页，回去就会接上；也可以重新扫码。' : '琴继续连着电脑，谱子和节拍器都在手机或 iPad 上。';
      stop.textContent = up || host.at ? '断开，改在电脑上练' : '取消';
    };
    host.at = 0; host.show(false); host.start();
    line = new Line(code, 'h', {
      peer: () => { line.fast = false; line.send({t: 'set', set: host.settings()}, 'ws'); },
      replaced: end,
      message(m, way) {
        if (m.t === 'sync') { line.send({...m, b: now()}, way); host.at = now(); if (!host.up) host.show(true); }
        else if (m.t === 'passed') host.passed();
      }
    });
    host.timer = setInterval(() => { if (host.up && now() - host.at > LOST) host.show(false); }, 1000);
    keepAwake(true);
    const {default: qrcode} = await import('./qrcode.mjs'), q = qrcode(0, 'L');
    q.addData(url.href); q.make(); qr.innerHTML = q.createSvgTag({cellSize: 4, margin: 8, scalable: true});
  }
  function end() {
    line.send({t: 'bye'}, 'ws'); const old = line; line = null; setTimeout(() => old.close(), 200);
    clearInterval(host.timer); host.up = false; host.held.clear(); keepAwake(false);
    try { sessionStorage.removeItem(KEPT); } catch { /* 没有记 */ }
    dialog.remove(); dialog = null; host.stop();
  }
  // 琴发来的每条消息都经过这里；没有在传时什么也不做
  function forward({data, timeStamp}) {
    if (!line || receiving) return;
    const [status, midi, velocity] = data, kind = status & 0xf0;
    if (kind === 0xb0 && midi === 64) return line.send({t: 'key', d: [...data], at: timeStamp || now()}, line.fast ? 'dc' : 'ws');      // 延音踏板
    if (kind !== 0x80 && kind !== 0x90) return;
    // 所有键都松开时才换到直连，免得先后颠倒
    if (!host.held.size) line.fast = line.direct;
    if (kind === 0x90 && velocity > 0) host.held.add(midi); else host.held.delete(midi);
    line.send({t: 'key', d: [...data], at: timeStamp || now()}, line.fast ? 'dc' : 'ws');
  }
  window.RemotePiano = {
    receiving, receive, setup, ready, forward,
    // 断线重连的时候，练习照样留着
    get on() { return state === 'on' || state === 'lost'; }, get steady() { return state === 'on'; },
    get label() { return LABEL[state]; }, get hint() { return HINT[state] || ''; },
    passed() { if (receiving) line?.send({t: 'passed'}); }
  };
})();
