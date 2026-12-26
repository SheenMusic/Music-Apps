// 无线：琴接电脑，手机或 iPad 扫码后在那边练。运行：node tests/tools/remote.test.cjs
// 平时用测试里自带的转发；RELAY=real 时连本机 8787 端口的教室服务器（classroom 仓库 npm run dev）
require('./browser.cjs')().then(async ({open, ok, finish, withPiano, ipad}) => {
  const UP = [60, 62, 64, 65, 67, 69, 71, 72], C = [...UP, ...UP.slice(0, -1).reverse()].map(m => [m]), rooms = {};
  const CHORDS = [[48, 60, 64, 67], [53, 65, 69], [55, 59, 62, 67], [48, 60, 64]];
  // 和教室服务器的 /api/cam 一样：两端直接互通，后来的换掉先来的
  const relay = process.env.RELAY === 'real' ? null : page => page.routeWebSocket('ws://localhost:8787/api/cam**', ws => {
    const q = new URL(ws.url()).searchParams, role = q.get('role'), id = q.get('id'), room = rooms[q.get('c')] ||= {}, other = role === 'h' ? 'c' : 'h', old = room[role];
    if (old) old.ws.close({code: old.id === id ? 4000 : 4001, reason: 'replaced'}).catch(() => {});
    room[role] = {ws, id};
    ws.onMessage(m => { if (m === 'ping') ws.send('pong'); else room[other]?.ws.send(m); });
    ws.onClose(() => { if (room[role]?.ws === ws) delete room[role]; });
    if (room[other]) { ws.send(JSON.stringify({t: 'peer', id: room[other].id})); room[other].ws.send(JSON.stringify({t: 'peer', id})); }
  });
  // 只走转发，而且每条消息晚 80–250 毫秒
  const slowPad = () => {
    delete Navigator.prototype.requestMIDIAccess; delete window.RTCPeerConnection; const W = window.WebSocket;
    window.WebSocket = class extends W { set onmessage(f) { let last = 0; super.onmessage = e => { last = Math.max(last + 1, performance.now() + 80 + Math.random() * 170); setTimeout(() => f(e), last - performance.now()); }; } };
  };
  const label = (p, text, ms = 12000) => p.waitForFunction(t => document.querySelector('#midi span').textContent === t, text, {timeout: ms}).then(() => true, () => false);
  async function pair(url, pad = ipad, size = {width: 1180, height: 820}) {
    const pc = await open(url, {setup: withPiano, relay}); await pc.click('#share'); await pc.waitForSelector('.remote-qr svg'); await pc.shot('无线-二维码');
    const link = await pc.evaluate(() => document.querySelector('.remote-qr').dataset.url), there = await open(link, {setup: pad, relay, ...size, hasTouch: true});
    return {pc, pad: there, link};
  }
  const quick = '/tools/scale-practice/?keys=0&types=major&hands=r&octaves=1&dir=ud&rhythm=beat&bpm=160&beats=1/1&goal=each&times=1';
  const jobs = {
    async 音阶() {
      const {pc, pad, link} = await pair(quick); ok('iPad 显示已连接', await label(pad, '电钢琴已连接')); ok('iPad 直接是练习页', await pad.state('wait'));
      await pad.waitForTimeout(1200); await pc.piano(C, 375); ok('电脑上弹，iPad 上出成绩', await pad.shown('done') && (await pad.text('#score')).startsWith('100'), await pad.text('#result')); ok('传的时候电脑停下', !await pc.isVisible('#done')); await pad.shot('无线-iPad成绩'); await pc.shot('无线-电脑');
      await pad.reload(); ok('iPad 刷新后接着用', await label(pad, '电钢琴已连接')); await pc.reload(); ok('电脑刷新后接着传', await pc.waitForFunction(() => document.querySelector('.remote.up'), null, {timeout: 12000}).then(() => true, () => false) && await label(pad, '电钢琴已连接'));
      const phone = await open(link, {setup: ipad, relay, width: 390, height: 844, hasTouch: true, isMobile: true}); ok('换成手机', await label(phone, '电钢琴已连接') && await label(pad, '已换成另一台设备')); await phone.shot('无线-手机');
      await pc.getByRole('button', {name: '断开，改在电脑上练'}).click(); ok('电脑断开，手机有提示', await label(phone, '电脑已断开') && (await phone.text('#midiHint')).includes('扫一次码')); ok('电脑接着能练', await pc.state('wait'));
    },
    async 网慢() {
      const {pc, pad} = await pair(quick, slowPad); ok('[慢] 已连接', await label(pad, '电钢琴已连接')); await pad.waitForTimeout(3000);
      await pc.piano(C, 375, {late: {6: 170}}); await pad.waitForTimeout(1200); const signs = await pad.evaluate(() => [...document.querySelectorAll('#staff [data-sign]')].map(e => e.dataset.sign).join());
      ok('[慢] 只有故意晚的那个标出来', signs.split(',').filter(x => x !== 'dot').join() === 'right' && signs.split(',')[6] === 'right', signs);
    },
    async 和弦() {
      const {pc, pad} = await pair('/tools/chord-connection/'); ok('没锁定时，带上电脑的设置', await label(pad, '电钢琴已连接')); await pad.locator('[data-set=moves] button').first().click(); await pad.click('#allKeys'); await pad.locator('[data-set=keys] button').first().click(); await pad.locator('[data-set=times] button').first().click();
      await pad.fill('#bpm', '120'); await pad.click('#startEach'); await pad.state('wait'); await pad.waitForTimeout(1000); await pc.piano(CHORDS, 1000, {hold: {0: [60], 2: [67]}}); ok('共同音按住，隔着网也认得', await pad.shown('done') && (await pad.text('#score')).startsWith('100'), await pad.text('#result'));
    },
    async 码失效() { const p = await open('/tools/chord-connection/#link=' + '0'.repeat(32), {setup: ipad, relay}); ok('码失效有提示', await label(p, '没连上电脑', 16000) && (await p.text('#midiHint')).includes('再扫一次码')); }
  };
  await Promise.all(Object.entries(jobs).map(([name, job]) => job().catch(e => ok(name, false, e.message.split('\n')[0]))));
  await finish();
});
