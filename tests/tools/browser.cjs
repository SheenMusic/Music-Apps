// 浏览器测试共用：本机网站、模拟电钢琴、出错就记下来
// 五线谱库（VexFlow）平时从网上载入；上不了网时，用环境变量 VEXFLOW 指到本机的 vexflow.js
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), {chromium} = require('playwright');
const root = path.join(__dirname, '../..'), TYPES = {html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', mp3: 'audio/mpeg', ico: 'image/x-icon'};
let failed = 0, passed = 0;
const ok = (name, good, more = '') => { if (good) passed++; else { failed++; console.log('FAIL', name, more); } };
function serve() {
  return new Promise(done => { const server = http.createServer((q, r) => {
    let file = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (file.endsWith('/')) file += 'index.html';
    fs.readFile(file, (e, data) => { r.writeHead(e ? 404 : 200, {'content-type': TYPES[file.split('.').pop()] || 'application/octet-stream'}); r.end(data); });
  }).listen(0, () => done(server)); });
}
// 假的电钢琴：__send(键, 按下/松开)
const withPiano = () => {
  const query = navigator.permissions.query.bind(navigator.permissions), input = {state: 'connected'};
  navigator.permissions.query = d => d.name === 'midi' ? Promise.resolve({state: 'granted'}) : query(d);
  navigator.requestMIDIAccess = async () => window.__access = {inputs: new Map([['1', input]])};
  window.__send = (midi, on) => input.onmidimessage({data: [on ? 144 : 128, midi, on ? 80 : 0], timeStamp: performance.now()});
};
const without = () => { const query = navigator.permissions.query.bind(navigator.permissions); navigator.permissions.query = d => d.name === 'midi' ? Promise.resolve({state: 'prompt'}) : query(d); navigator.requestMIDIAccess = async () => ({inputs: new Map()}); };
const ipad = () => { delete Navigator.prototype.requestMIDIAccess; };
async function start() {
  const server = await serve(), browser = await chromium.launch(), base = process.env.SITE || 'http://localhost:' + server.address().port, shots = process.env.SHOTS;
  async function open(url, {setup = without, width = 1440, height = 900, relay, ...rest} = {}) {
    const context = await browser.newContext({viewport: {width, height}, ...rest}), page = await context.newPage();
    if (relay) await relay(page);
    page.on('pageerror', e => ok('页面出错 ' + url, false, e.message));
    page.on('console', m => { if (m.type() === 'error') ok('控制台报错 ' + url, false, m.text() + ' ' + m.location().url); });
    if (process.env.VEXFLOW) await page.route('**/cdn.jsdelivr.net/**', r => r.fulfill({path: process.env.VEXFLOW, contentType: 'text/javascript'}));
    await page.addInitScript(setup); await page.goto(url.startsWith('http') ? url : base + url); await page.waitForTimeout(250);
    page.shot = name => shots ? page.screenshot({path: `${shots}/${name}.png`}) : null;
    page.state = (s, ms = 9000) => page.waitForFunction(s => document.getElementById('play').dataset.state === s && !document.getElementById('play').hidden, s, {timeout: ms, polling: 30}).then(() => true, () => false);
    page.shown = (id, ms = 9000) => page.waitForSelector('#' + id, {timeout: ms}).then(() => true, () => false);
    page.text = s => page.locator(s).first().innerText();
    // 弹琴：list 是每一步同时按下的键
    page.piano = (list, step, {late = {}, hold = {}} = {}) => page.evaluate(({list, step, late, hold}) => new Promise(done => {
      const t0 = performance.now() + 50;
      list.forEach((keys, i) => keys.forEach((m, k) => { const at = t0 + i * step + (late[i] || 0) + k * 4; setTimeout(() => __send(m, true), at - performance.now()); setTimeout(() => __send(m, false), at + step * (hold[i]?.includes(m) ? 1.7 : .6) - performance.now()); }));
      setTimeout(done, 50 + list.length * step + step);
    }), {list, step, late, hold});
    return page;
  }
  const finish = async () => { await browser.close(); server.close(); console.log(failed ? `有 ${failed} 项失败，${passed} 项通过` : `PASS 浏览器 ${passed} 项`); process.exit(failed ? 1 : 0); };
  return {open, ok, finish, base, withPiano, without, ipad};
}
module.exports = start;
