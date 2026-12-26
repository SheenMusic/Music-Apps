// 像学生和老师一样把页面走一遍。运行：node tests/tools/pages.test.cjs（SHOTS=目录 时顺便截图）
require('./browser.cjs')().then(async ({open, ok, finish, base, withPiano, ipad}) => {
  const SCALE = '/tools/scale-practice/', CHORD = '/tools/chord-connection/', UP = [60, 62, 64, 65, 67, 69, 71, 72], C = [...UP, ...UP.slice(0, -1).reverse()], one = list => list.map(m => [m]);
  const CHORDS = [[48, 60, 64, 67], [53, 60, 65, 69], [55, 59, 62, 67], [48, 60, 64, 67]];
  const quick = '?keys=0&types=major&hands=r&octaves=1&dir=ud&rhythm=beat&bpm=180&beats=1/1&goal=each&times=1';
  const key = (p, midi) => p.locator(`.key[data-midi="${midi}"]`);
  // 黑键盖住白键的上半部分，所以点靠下的地方
  const tap = async (p, midi) => { const box = await key(p, midi).boundingBox(); await p.mouse.click(box.x + box.width / 2, box.y + box.height * ([1, 3, 6, 8, 10].includes(midi % 12) ? .5 : .85)); };
  const jobs = {
    async 首页() {
      for (const [name, url] of [['音阶', SCALE], ['和弦', CHORD]]) {
        const p = await open(url); ok(name + '首页', await p.isVisible('#setup') && !await p.isVisible('#play')); await p.shot(name + '-首页');
        await p.getByRole('button', {name: '教师模式'}).click(); ok(name + '教师模式有链接', (await p.getAttribute('#link', 'href')).includes('keys=')); await p.waitForTimeout(400); await p.shot(name + '-教师');
      }
    },
    async 音阶_电钢琴() {
      const p = await open(SCALE + quick, {setup: withPiano}); ok('链接直接进练习页', await p.state('wait') && !await p.isVisible('#setup') && !await p.isVisible('#mode'));
      ok('学生看不到设置', !await p.isVisible('#foot')); await p.shot('音阶-练习'); await p.piano(one(C), 333);
      ok('弹对后出成绩', await p.shown('done')); ok('正确率 100', (await p.text('#score')).startsWith('100'), await p.text('#score')); ok('没有错的地方', !await p.isVisible('#errors')); await p.shot('音阶-满分');
      await p.getByRole('button', {name: '再来一遍'}).click(); await p.state('wait'); const wrong = one(C); wrong[3] = [66]; wrong[9] = [70]; await p.piano(wrong, 333);
      ok('弹错留在这个调', await p.state('wait') && (await p.text('#result')).includes('从主音重弹')); await p.waitForTimeout(500); await p.shot('音阶-弹错');
      ok('谱子上标出弹错', await p.locator('#staff [data-sign=cross]').count() === 2); await p.getByRole('button', {name: '结束'}).click();
      ok('成绩写出错的音', (await p.text('#errors')).replace(/\s+/g, ' ').includes('F') && (await p.text('#errors')).includes('A'), await p.text('#errors')); ok('正确率 86', (await p.text('#score')).startsWith('86'), await p.text('#score')); await p.shot('音阶-成绩');
    },
    async 音阶_鼠标() {
      const p = await open(SCALE); await p.fill('#bpm', '100'); await p.locator('[data-set=times] button').first().click(); await p.click('#startPractice'); await p.state('wait'); await p.shot('音阶-没有琴');
      ok('琴键上有电脑键盘的字母', await key(p, 60).getAttribute('data-letter') === 'Z'); for (const m of C) { await tap(p, m); await p.waitForTimeout(40); }
      ok('用鼠标点完，出成绩', await p.shown('done') && (await p.text('#score')).startsWith('100'), await p.text('#result')); await p.getByRole('button', {name: '返回设置'}).click(); ok('回到设置', await p.isVisible('#setup'));
    },
    async 音阶_键盘() {
      const p = await open(SCALE + quick.replace('180', '120')); await p.state('wait'); const codes = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'KeyQ'], all = [...codes, ...codes.slice(0, -1).reverse()];
      const t0 = Date.now(); for (let i = 0; i < all.length; i++) { await p.waitForTimeout(Math.max(0, t0 + i * 500 - Date.now())); await p.keyboard.press(all[i], {delay: 60}); }
      ok('按电脑键盘弹完，出成绩', await p.shown('done') && Number((await p.text('#score')).match(/\d+/)[0]) >= 90);
    },
    async 音阶_高处() {      // B 大调两个八度、双手：电脑键盘的字母跟着走，每个音都按得到
      for (const extra of ['keys=11&hands=r&octaves=2', 'keys=11&hands=r&octaves=4', 'keys=11&hands=p&octaves=2', 'keys=9&hands=c&octaves=2', 'keys=8&hands=l&octaves=3']) {
        const p = await open(SCALE + `?types=harmonic&dir=ud&rhythm=free&goal=each&times=1&${extra}`); await p.state('wait');
        const done = await p.evaluate(async extra => {
          const q = new URLSearchParams(extra), hands = Object.values(Scales.build({type: 'harmonic', pc: Number(q.get('keys')), hands: q.get('hands'), octaves: Number(q.get('octaves')), dir: 'ud'})), CODE = {',': 'Comma', '.': 'Period', ';': 'Semicolon', '/': 'Slash', '[': 'BracketLeft', ']': 'BracketRight', '=': 'Equal'};
          for (let i = 0; i < hands[0].length; i++) for (const h of hands) {
            const l = document.querySelector(`.key[data-midi="${h[i].midi}"]`)?.dataset.letter; if (!l) return `第 ${i} 步没有字母`;
            const code = CODE[l] || (/\d/.test(l) ? 'Digit' + l : 'Key' + l);
            for (const type of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(type, {code, bubbles: true})); await new Promise(r => setTimeout(r, 20));
          }
          return 'ok';
        }, extra);
        ok('电脑键盘 ' + extra, done === 'ok' && await p.shown('done', 4000) && (await p.text('#score')).startsWith('100'), done);
      }
    },
    async 拍号() {
      const p = await open(SCALE); await p.locator('[data-set=meter] button', {hasText: '6/8'}).click(); ok('6/8 自动改成一拍三音', await p.locator('[data-set=beats] [aria-pressed=true]').innerText() === '3'); await p.locator('[data-set=meter] button', {hasText: '4/4'}).click();
      await p.locator('[data-set=beats] button', {hasText: /^1$/}).click(); await p.click('#startPractice'); await p.state('wait'); ok('4/4 画出小节线', await p.locator('#staff [data-bar]').count() === 3); ok('写出拍号', (await p.text('#scaleMeta')).includes('4/4')); await p.shot('音阶-拍号');
      const link = await open(SCALE + quick + '&meter=3'); ok('链接里的拍号', (await link.text('#scaleMeta')).includes('3/4'));
    },
    async 调速度() {
      const p = await open(SCALE + quick, {setup: withPiano}); await p.state('wait'); await p.click('#speedDown'); await p.click('#speedDown'); ok('学生能放慢', (await p.text('#speedNow')).includes('170')); await p.piano(one(C), 60000 / 170);
      ok('放慢弹对：提醒加快', await p.shown('done') && (await p.text('#doneTitle')).includes('180'), await p.text('#doneTitle'));
    },
    async 任务() {
      const hash = '#page=/students/' + 'a'.repeat(32) + '/&lesson=c/s&task=0', p = await open(SCALE + quick + hash, {setup: withPiano}); await p.state('wait'); await p.piano(one(C), 333); await p.shown('done');
      ok('达标后勾选任务', (await p.evaluate(() => localStorage.getItem('sheen.practicePassed'))).includes('c/s|0') && await p.isVisible('#backToTasks'));
    },
    async 抽查() {
      const p = await open(SCALE + quick.replace('keys=0', 'keys=0,7').replace('goal=each&times=1', 'goal=check&pass=2'), {setup: withPiano}); await p.state('wait'); ok('抽查只写调名', !await p.isVisible('#board')); await p.shot('音阶-抽查');
      for (let i = 0; i < 2; i++) { await p.state('wait'); await p.waitForTimeout(100); const g = (await p.text('#scaleName')).startsWith('G') ? 7 : 0; await p.piano(one(C.map(m => m + g - (g ? 12 : 0))), 333); }
      ok('抽查通过', await p.shown('done') && (await p.text('#doneTitle')).includes('抽查已通过'), await p.text('#doneTitle'));
    },
    async 和弦_电钢琴() {
      const p = await open(CHORD + '?keys=0&moves=1451&hands=b&start=0&bpm=120&per=2&goal=each&times=1', {setup: withPiano}); ok('链接直接进练习页', await p.state('wait') && !await p.isVisible('#setup')); await p.shot('和弦-练习');
      await p.piano([CHORDS[0], [53, 65, 69], CHORDS[2], [48, 60, 64]], 1000, {hold: {0: [60], 2: [67]}}); ok('共同音按住不放也算对', await p.shown('done') && (await p.text('#score')).startsWith('100'), await p.text('#result')); await p.shot('和弦-满分');
      await p.getByRole('button', {name: '再来一遍'}).click(); await p.state('wait'); await p.waitForTimeout(200); await p.piano([CHORDS[0], [53, 65, 69, 72], CHORDS[2], CHORDS[3]], 1000);
      ok('转位不对，说清楚', (await p.text('#result')).includes('位置不对'), await p.text('#result')); await p.waitForTimeout(400); await p.shot('和弦-位置不对'); await p.getByRole('button', {name: '结束'}).click(); ok('成绩写出错的和弦', (await p.text('#errors')).includes('F'), await p.text('#errors')); await p.shot('和弦-成绩');
    },
    async 和弦_鼠标() {
      for (const query of ['keys=0&moves=1451', 'keys=0&moves=251&start=1', 'keys=9&moves=16251&mode=minor', 'keys=11&moves=1451&start=2', 'keys=6&moves=15641&start=r', 'keys=0&moves=1451&hands=r']) {
        const p = await open(CHORD + `?goal=each&times=1&${query}`); await p.state('wait');
        const steps = await p.evaluate(q => { const s = new URLSearchParams(q); return Chords.build({pc: Number(s.get('keys')), mode: s.get('mode') || 'major', moves: s.get('moves'), start: s.get('start') === 'r' ? 'r' : Number(s.get('start') || 0), hands: s.get('hands') || 'b'}).length; }, query);
        for (let i = 0; i < steps; i++) { const list = await p.evaluate(() => [...document.querySelectorAll('.key.to-l, .key.to-r')].map(k => [Number(k.dataset.midi), k.dataset.letter])); ok(`提示的键都有字母 ${query} ${i}`, list.every(x => x[1]), JSON.stringify(list)); for (const [m] of list) await tap(p, m); await p.waitForTimeout(30); }
        ok('点着弹完 ' + query, await p.shown('done', 5000) && (await p.text('#score')).startsWith('100'), await p.text('#result'));
      }
    },
    async 和弦_连弹() {
      const p = await open(CHORD + '?keys=0,5&moves=251&hands=b&start=0&bpm=160&per=2&goal=round', {setup: withPiano}); await p.state('wait'); await p.shot('和弦-连弹'); const list = await p.evaluate(() => [0, 5].flatMap(pc => Chords.build({pc, moves: '251'}).map(c => [c.l.midi, ...c.r.map(n => n.midi)])));
      await p.piano(list, 750); ok('2–5–1 连弹通过', await p.shown('done') && (await p.text('#doneTitle')).includes('全部弹对'), await p.text('#result'));
    },
    async 别的琴() {
      const p = await open(SCALE, {setup: ipad, width: 390, height: 844, hasTouch: true, isMobile: true}); await p.shot('音阶-手机首页'); await p.fill('#bpm', '200'); await p.locator('[data-set=beats] button').last().click(); await p.click('#startPractice'); await p.state('wait'); await p.shot('音阶-手机'); await p.getByRole('button', {name: '在别的琴上弹'}).click();
      ok('跟着节拍器自己弹', await p.state('play')); ok('接着自动再来', await p.state('wait', 6000)); await p.click('#midi'); ok('说清楚 iPad 怎么接琴', (await p.text('#midiHint')).includes('扫码')); await p.getByRole('button', {name: '结束'}).click(); ok('没有成绩就回设置', await p.isVisible('#setup'));
      const c = await open(CHORD, {setup: ipad, width: 390, height: 844, hasTouch: true, isMobile: true}); await c.shot('和弦-手机首页'); await c.click('#startEach'); await c.state('wait'); await c.shot('和弦-手机');
      for (const q of [p, c]) ok('手机不会左右晃', await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    },
    async 弹错后重来() {     // 弹到一半从主音重来；中间拔掉电钢琴；连续弹错再弹对
      const p = await open(SCALE + '?keys=0,7&types=major&hands=r&octaves=1&dir=u&rhythm=beat&bpm=180&beats=1/1&goal=each&times=1', {setup: withPiano}); await p.state('wait'); await p.waitForTimeout(100);
      const from = (await p.text('#scaleName')).startsWith('G') ? 55 : 60, up = UP.map(m => m - 60 + from); await p.piano(one([up[0], up[1] + 1, up[2], up[3], up[4], ...up]), 333); await p.waitForTimeout(600);
      ok('从主音重来能弹对', await p.state('wait')); ok('换到下一个调', !(await p.text('#scaleName')).startsWith(from === 55 ? 'G' : 'C'), await p.text('#scaleName'));
      await p.evaluate(() => { __access.inputs.clear(); __access.onstatechange(); }); ok('拔掉电钢琴不出错', await p.state('wait') && (await p.text('#midi')).includes('没找到')); ok('这时可以点屏幕', (await key(p, 60).getAttribute('data-letter')) !== null);
      await p.getByRole('button', {name: '结束'}).click(); ok('成绩里有重来的那一遍', (await p.text('#doneMeta')).includes('2 遍'), await p.text('#doneMeta')); await p.getByRole('button', {name: '只练弹错的'}).click(); ok('只练弹错的', await p.state('wait') && (await p.text('#scaleName')).startsWith(from === 55 ? 'G' : 'C'));
    },
    async 不停手() {         // 弹完一遍不等，接着弹第二、第三遍
      const p = await open(SCALE + quick.replace('times=1', 'times=3'), {setup: withPiano}); await p.state('wait'); await p.piano(one([...C, ...C, ...C]), 333); ok('音阶连着弹三遍', await p.shown('done', 3000) && (await p.text('#doneMeta')).includes('3 遍，对了 3 遍'), await p.text('#doneMeta') + await p.text('#result'));
      const c = await open(CHORD + '?keys=0&moves=1451&bpm=120&per=2&goal=each&times=3', {setup: withPiano}); await c.state('wait'); await c.piano([...CHORDS, ...CHORDS, ...CHORDS], 1000); ok('和弦连着弹三遍', await c.shown('done', 3000) && (await c.text('#doneMeta')).includes('3 遍，对了 3 遍'), await c.text('#doneMeta') + await c.text('#result'));
    },
    async 老师到学生() {      // 老师随便选，学生打开后的要求要一样，而且看不到别的选项
      for (const [name, url] of [['音阶', SCALE], ['和弦', CHORD]]) for (let round = 0; round < 6; round++) {
        const p = await open(url + '?for=teacher'), picked = [];
        for (const row of await p.locator('#options .row:visible .seg').all()) { const list = row.locator('button'), n = await list.count(); if (n) await list.nth((round * 5 + picked.length * 3) % n).click({timeout: 3000}).catch(() => {}); picked.push(n); }
        await p.locator('[data-set=types] button, [data-set=moves] button').nth(round).click(); const link = await p.getAttribute('#link', 'href'), mine = await p.evaluate(() => JSON.parse(localStorage.getItem('sheen.scalePractice') || localStorage.getItem('sheen.chordConnection')));
        const s = await open(link); ok(`${name} 老师的链接直接进练习`, await s.state('wait') && !await s.isVisible('#setup') && !await s.isVisible('#foot') && !await s.isVisible('#mode'));
        const again = new URL(link).searchParams; ok(`${name} 要求一样 ${link}`, [...again].every(([k, v]) => k === 'goal' || k === 'pass' || String(mine[k]) === v), JSON.stringify(mine));
        await p.context().close(); await s.context().close();
      }
    },
    async 乱点() {           // 乱点乱按一阵，不能出错
      for (const [url, setup] of [[SCALE, undefined], [CHORD, undefined], [SCALE, withPiano], [CHORD, withPiano]]) {
        const p = await open(url, setup ? {setup} : {}); let seed = 7; const random = n => (seed = seed * 16807 % 2147483647) % n;
        for (let i = 0; i < 220; i++) {
          const kind = random(10);
          if (kind < 3) await p.evaluate(k => { const list = [...document.querySelectorAll('main button, header button')].filter(b => b.offsetParent && !b.disabled && b.id !== 'copy' && b.id !== 'share'); list[k % list.length]?.click(); }, random(999));
          else if (kind < 6) await p.keyboard.press('zxcvbnmq2w3er5t'[random(15)]);
          else if (setup) await p.evaluate(m => { __send(m, true); setTimeout(() => __send(m, false), 30); }, 40 + random(45));
          else await p.evaluate(k => { const list = document.querySelectorAll('#keys .key'); list[k % list.length]?.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 1})); dispatchEvent(new PointerEvent('pointerup', {pointerId: 1})); }, random(999));
        }
        ok('乱点后页面还在 ' + url, await p.evaluate(() => ['setup', 'play', 'done'].filter(id => !document.getElementById(id).hidden).length === 1));
      }
    },
    async 旧链接() {
      for (const [url, sees] of [[SCALE + '?keys=0,2,4,5,7,9,11&types=major&hands=r&octaves=1&dir=ud&bpm=80&beats=2/1&goal=each&times=3', '连对 3 遍'], [SCALE + '?keys=1&types=blues&hands=c&octaves=4&rhythm=rubato', '自由速度'], [CHORD + '?keys=9&mode=minor&moves=14151&hands=r&start=2&hint=name&bpm=60&per=4&goal=each&times=5', '连对 5 遍'], [CHORD + '?keys=99,x&moves=zzz&bpm=9999&start=7', '1–4–5–1'], [SCALE + '?keys=&types=<b>', '个八度']]) {
        const p = await open(url); ok('打开 ' + url, await p.state('wait') && (await p.text('#play .meta')).includes(sees), await p.text('#play .meta'));
      }
    },
    async 深色() { for (const [n, u] of [['音阶', SCALE], ['和弦', CHORD]]) { const p = await open(u, {colorScheme: 'dark'}); await p.waitForTimeout(400); await p.shot(n + '-深色首页'); await p.click('#startPractice, #startEach'); await p.state('wait'); await p.shot(n + '-深色'); } },
    async 投影仪双手() {
      for (const url of [SCALE + '?keys=1&types=harmonic&hands=p&octaves=1&meter=6&beats=1/3', SCALE + '?keys=11&types=major&hands=c&octaves=2', CHORD + '?keys=1&moves=16251&goal=each', CHORD + '?keys=8&mode=minor&moves=251&start=2']) for (const setup of [withPiano, undefined]) {
        const p = await open(url, {width: 1280, height: 720, ...(setup ? {setup} : {})}); await p.state('wait'); const h = await p.evaluate(() => document.querySelector('#acts').getBoundingClientRect().bottom); ok('1280×720 一屏 ' + url, h <= 720, h);
      }
    },
    async 大屏() {
      for (const [w, h] of [[1920, 1080], [2560, 1440], [1280, 720]]) for (const [name, url, go] of [['音阶', SCALE, '#startPractice'], ['和弦', CHORD, '#startRound']]) {
        const p = await open(url, {width: w, height: h}); const home = await p.evaluate(() => document.querySelector('#options').getBoundingClientRect().bottom <= document.querySelector('#foot').getBoundingClientRect().top); await p.shot(`${name}-${w}-首页`); await p.click(go); await p.state('wait'); await p.waitForTimeout(200); await p.shot(`${name}-${w}`);
        ok(`${name} ${w} 首页`, home); ok(`${name} ${w} 一屏放得下`, await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 2), await p.evaluate(() => document.documentElement.scrollHeight));
      }
      const p = await open(SCALE + '?keys=3&types=melodic&hands=p&octaves=2&bpm=80&goal=each', {width: 1920, height: 1080}); await p.state('wait'); await p.shot('音阶-1920-双手');
    }
  };
  const only = process.argv.slice(2);
  await Promise.all(Object.entries(jobs).filter(([name]) => !only.length || only.some(x => name.includes(x))).map(([name, job]) => job().catch(e => ok(name, false, e.message.split('\n')[0]))));
  await finish();
});
