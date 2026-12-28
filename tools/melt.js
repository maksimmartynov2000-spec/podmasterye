// Плавка: угли, тигли, добавки — что каждый даёт и чем рискует; выбор, лавка, новинки. Снимки m-*.png в .work/.
// Запуск: node tools/melt.js   (время игры ускорено)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), WORK = path.join(ROOT, '.work'); let fails = 0;
const ok = (c, w) => { console.log((c ? '  ✓ ' : '  ✗ ') + w); if (!c) fails++; };
(async () => {
  fs.mkdirSync(WORK, { recursive: true });
  const server = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(fs.readFileSync(path.join(ROOT, 'index.html'))); }); await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(), errs = [];
  const open = async (o) => { const c = await browser.newContext({ viewport: { width: 393, height: 720 }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block', ...o }), page = await c.newPage(); page.on('pageerror', (e) => errs.push(String(e.stack).slice(0, 300))); await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.waitForTimeout(200); await prep(page); return page; };
  const prep = (page) => page.evaluate(() => {
    const { G, go, V, step, ST } = __game, cv = document.querySelector('#cv'); G.talk = null; document.querySelector('#talk').hidden = true; G.step = 13; G.unl = 999; Object.assign(G.up, { ham: 1, oil: 1, snow: 1, slate: 1, thin: 1, sand: 1, coal: 1, scree: 1, sledge: 1, ice: 1, pots: 1, stone: 1, cup: 1, lime: 1 }); G.coal = G.cruc = 99; for (const k in G.bag) G.bag[k] = 99; go('smelt');
    window.requestAnimationFrame = () => 0; const ev = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: V.cx + x * V.s, clientY: V.cy + y * V.s, bubbles: true }));
    const B = window.B = { t: 0, wait(s) { for (let i = 0; i < s * 60; i++) { step(1 / 60); B.t += 1 / 60; } }, down: (x, y) => ev('pointerdown', x, y), up: () => ev('pointerup', 0, 0), tap(x, y) { B.down(x, y); B.wait(.05); B.up(); } };
    B.move = (x, y) => ev('pointermove', x, y);
    B.skim = () => { const w = ST.smelt.dbg, y = w.surf; B.down(-85, y); for (let x = -85; x <= 105; x += 12) { B.move(x, y); B.wait(.025); } B.up(); };
    // как плавить: early — разлить сразу, edge — держать на грани до трещин, greedy — пока тигель не лопнет, lazy — сразу и со шлаком
    B.melt = (mode = 'edge') => {
      let n = 0; B.wearAt = 0;
      while (ST.smelt.dbg.W.ph === 'melt' && n++ < 900) {
        const d = ST.smelt.dbg, w = d.W; if (w.broke) { B.wait(.1); continue; } B.wearAt = w.wear;
        for (const k in d.JAR) if ((B.add || {})[k] > w[k] && w.melt > .5 + w[k] * .08 && (k === 'lime' || B.add.sand > 3 || w.slag.length > 1)) { B.tap(...d.JAR[k]); B.wait(.4); }
        if (w.melt >= 1 && (mode === 'early' || mode === 'lazy' || (mode === 'edge' && (w.wear > .6 || d.pure > .9))) && (mode === 'lazy' || !w.slag.length)) { B.pureAt = d.pure; B.tap(d.POUR.x, d.POUR.y); break; }
        if (mode !== 'lazy' && w.slag.length >= (w.melt >= 1 && mode === 'early' ? 1 : 2)) { B.skim(); continue; }
        if (w.T < (w.melt >= 1 && mode !== 'early' ? .81 : .69)) { B.down(0, 180); B.wait(.3); B.up(); B.wait(.4); } else B.wait(.08);
      }
      return n;
    };
    B.pour = (how = 'even') => { let n = 0; const d = () => ST.smelt.dbg; while (d().W.ph === 'pour' && n++ < 4000) { const w = d().W, hold = w.fill > .93 ? false : how === 'fast' ? true : how === 'thin' ? w.flow < .12 : w.flow < .46; if (hold !== !!B.h) { if (hold) B.down(0, 0); else B.up(); B.h = hold ? 1 : 0; } B.wait(.03); } if (B.h) B.up(); B.h = 0; };
    B.run = (mode, coal, pot, add, n = 5) => { const r = { q: 0, sec: 0, broke: 0, wear: 0, pure: 0 }; B.add = add || {}; for (let i = 0; i < n; i++) { G.ore = Array.from({ length: 4 }, () => ({ m: 'iron', q: .9 })); G.ing = []; G.use = { coal, pot }; go('smelt'); const t = B.t; B.melt(mode); B.wait(.1); r.sec += B.t - t; r.wear += B.wearAt; r.pure += B.pureAt || 0; r.broke += ST.smelt.dbg.W.broke ? 1 : 0; B.wait(1); B.pour(); B.wait(3); r.q += G.ing.length ? G.ing[0].q : -9; ST.smelt.acts()[1].fn(); } for (const k of ['q', 'sec', 'wear', 'pure']) r[k] = +(r[k] / n).toFixed(2); return r; };
  });
  const rules = async () => {
    const page = await open(), R = {}; const t = async (name, ...a) => { const r = R[name] = await page.evaluate((a) => B.run(...a), a); console.log(`  · ${name}: качество ${r.q}, чистота ${r.pure}, ${r.sec} с, износ ${r.wear}, лопнуло ${r.broke} из ${a[4] || 5}`); };
    for (const c of ['birch', 'spruce', 'stone']) await t(c, 'early', c, 'clay'); for (const p of ['thick', 'thin']) await t(p, 'early', 'birch', p); for (const p of ['clay', 'thick', 'thin']) await t(p + ' на грани', 'edge', 'birch', p);
    await t('песок', 'early', 'birch', 'clay', { sand: 2 }); await t('много песка', 'early', 'birch', 'clay', { sand: 6 }); await t('известь', 'early', 'birch', 'clay', { lime: 2 }); await t('много извести', 'early', 'birch', 'clay', { lime: 6 }); await t('известь в толстом на грани', 'edge', 'birch', 'thick', { lime: 2, sand: 1 });
    ok(R.spruce.sec < R.birch.sec && R.stone.sec < R.birch.sec && R.stone.pure < R.birch.pure, 'еловый и каменный быстрее; от каменного металл грязнее');
    ok(R.thin.sec < R.birch.sec && R.thick.sec > R.birch.sec && R['thin на грани'].pure < R['thick на грани'].pure + .02, 'тонкий быстрый, толстый медленный, но на грани терпит');
    ok(R['известь'].pure > R.birch.pure + .04 && R['известь'].wear > R.birch.wear, 'известь чистит, но ест тигель'); ok(R['много извести'].broke > 0 || R['много извести'].wear > .6, 'лишняя известь губит тигель'); ok(R['много песка'].q < R['песок'].q, 'лишний песок портит металл');
    ok(Object.values(R).every((r) => r.q > 0 && r.sec < 75), 'любая плавка кончается слитком');
  };
  // разливка: ровно — цельный слиток, рывком — пузыри, по капле — слои; на наковальне изъян виден, мешает и лечится; прежние слитки цельные
  const pour = async () => {
    const page = await open(), r = await page.evaluate(() => { const { G, ST, go } = __game, o = {}, cast = (how, first) => { G.ing = []; G.seen.pour2 = first ? 0 : 1; ST.smelt.load({ on: true, ph: 'pour', m: 'iron', q: .95, T: .8, melt: 1, dirt: .1, rem: 1, fill: 0, spill: 0, wear: 0, clay: 1 }); go('smelt'); const t = B.t; B.pour(how); const s = B.t - t; B.wait(4); return { ...G.ing[0], sec: +s.toFixed(0) }; };
      for (const how of ['even', 'fast', 'thin']) o[how] = cast(how); o.first = cast('fast', 1); G.up.oil = 1; const F = () => ST.forge.dbg.F, fire = (to) => { B.down(0, -190); let n = 0; while (F().T < to && n++ < 900) B.wait(.02); B.up(); B.wait(.35); };
      const forge = (g, cure) => { ST.forge.load(null); ST.forge.want('knife'); G.things = []; G.ing = [{ m: 'iron', q: .95, ...g }]; go('forge'); fire(.9); if (cure) for (let i = 0; i < 9; i++) { fire(.98); if (g.s) B.wait(3); if (g.a) for (let k = 0; k < 4; k++) { B.tap(0, 0); B.wait(.3); } } const d = ST.forge.dbg; d.t.set(d.mask); B.tap(0, 0); B.wait(.3); d.t.set(d.mask); if (F().T < .72) fire(.74); let n = 0; while (F().T > .72 && n++ < 3000) B.wait(.02); const risk = d.risk; while (F().T > .665 && n++ < 6000) B.wait(.02); B.down(ST.forge.dbg.baths[0].x, 190); B.wait(.4); B.up(); B.wait(6); const x = G.things[0]; document.querySelectorAll('dialog[open]').forEach((k) => k.close()); return [x.q, +ST.forge.dbg.risk.toFixed(2), x.f, x.n ? 1 : 0, +risk.toFixed(2)]; };
      o.clean = forge({}); o.air = forge({ a: .8 }); o.airC = forge({ a: .8 }, 1); o.seam = forge({ s: .8 }); o.seamC = forge({ s: .8 }, 1); return o; });
    console.log('  · разливка: ' + JSON.stringify(r)); ok(!r.even.a && !r.even.s && r.even.sec < 20, 'ровная струя: слиток цельный'); ok(r.fast.a > .4 && r.thin.s > .5, 'рывком — пузыри, по капле — слои'); ok(r.first.a < r.fast.a * .7, 'первая разливка прощает больше');
    const f = await page.evaluate(() => { const { G, ST, go } = __game, o = {}, cast = (how) => { G.up.bronze = G.up.bron = 1; G.use = { ore: 'bronze', form: G.use.form }; G.cu = 4; G.tin = 1; G.coal = G.cruc = 9; ST.smelt.load(null); go('smelt'); const h = ST.smelt.hint(); B.melt('edge'); B.wait(.1); B.pour(how); B.wait(4); return [h, G.kit.bron, G.ing.length, G.cu, G.tin, ST.smelt.acts()[0].label]; }; G.ing = []; G.kit = {}; o.fast = cast('fast'); G.use.form = 'mort'; o.even = cast('even'); o.next = cast('even'); return o; });
    console.log('  · форма ступки: ' + JSON.stringify(f)); ok(/ступки/.test(f.fast[0]) && f.fast[1] > .1 && f.even[1] > .7 && f.fast[1] < f.even[1] - .1 && f.even[2] === 0 && f.even[3] === 0 && f.even[4] === 0 && /баню/.test(f.even[5]), 'ступка: ровно — чистый звон, рывком — раковины'); ok(f.next[1] === f.even[1] && f.next[2] === 1, 'ступка есть — дальше льём слитки');
    ok(r.air[0] < r.clean[0] - .08 && r.seam[0] < r.clean[0] - .08 && r.seam[2] < r.clean[2] - .08, 'с изъяном вещь хуже и не такая гибкая'); ok(r.airC[0] > r.air[0] + .04 && r.seamC[0] > r.seam[0] + .04 && r.airC[0] < r.clean[0] && r.seamC[0] < r.clean[0], 'проковать — лучше, но не совсем'); ok(r.clean[3] === 1 && !r.airC[3] && !r.seamC[3], 'имя — только вещи из цельного слитка'); await page.context().close();
  };
  const looks = async () => {
    for (const [n, o] of [['a', {}], ['b', { viewport: { width: 744, height: 1000 }, colorScheme: 'dark' }]]) {
      const page = await open(o), shot = async (k) => { await page.evaluate('__game.draw()'); await page.screenshot({ path: path.join(WORK, `m-${n}-${k}.png`) }); };
      await page.evaluate(() => { const { G, go } = __game; G.ore = Array.from({ length: 12 }, () => ({ m: 'iron', q: .9 })); G.bag.thin = 1; go('smelt'); B.wait(.3); });
      await page.click('text=Чем плавить'); await page.screenshot({ path: path.join(WORK, `m-${n}-choose.png`) }); await page.click('.way:has-text("Каменный")'); await page.click('.way:has-text("Толстый")'); ok(await page.evaluate("__game.G.use.coal === 'stone' && __game.G.use.pot === 'thick'"), n + ': выбрали уголь и тигель'); ok(await page.evaluate("document.querySelector('#dPlace').scrollWidth <= document.querySelector('#dPlace').clientWidth"), n + ': окно не шире экрана'); await page.click('text=К горну');
      await page.evaluate(() => { let i = 0; while (__game.ST.smelt.dbg.W.slag.length < 4 && i++ < 90) { B.down(0, 180); B.wait(.3); B.up(); B.wait(.45); } }); await shot('stone'); await page.evaluate(() => { B.tap(...__game.ST.smelt.dbg.JAR.sand); B.wait(.2); B.tap(...__game.ST.smelt.dbg.JAR.lime); B.wait(.2); }); await shot('adds');
      const key = () => page.evaluate("(({ coal, pot, sand, lime, soak }) => JSON.stringify([coal, pot, sand, lime, +soak.toFixed(2)]))(__game.ST.smelt.dbg.W)"); await page.evaluate('__game.saveNow()'); const a = await key(); await page.reload(); await page.waitForTimeout(60); const b = await key(); ok(a.slice(0, 20) === b.slice(0, 20) && a !== '["","",0,0,0]', n + ': закрыли посреди плавки — всё на месте ' + b); await prep(page);
      await page.evaluate(() => { const { G, ST } = __game; ST.smelt.load(null); G.use = { coal: 'spruce', pot: 'thin' }; for (let i = 0; i < 9; i++) { B.down(0, 180); B.wait(.3); B.up(); B.wait(.4); } }); await shot('thin');
      await page.evaluate(() => { const { G, V, ST, go } = __game; G.money = 500; go('village'); }); const p = await page.evaluate(() => { const { V, ST } = __game, s = ST.village.dbg.SPOTS.find((k) => k.id === 'o'); return [V.cx + s.x * V.s, V.cy + (s.y - 14) * V.s]; }); await page.touchscreen.tap(...p); await page.waitForTimeout(60); await page.screenshot({ path: path.join(WORK, `m-${n}-shop.png`) });
      await page.click('text=/^Толстый/'); await page.click('text=/^Известь/'); ok(await page.evaluate('__game.G.bag.thick === 100 && __game.G.bag.lime === 102 && __game.G.money === 477'), n + ': лавка продаёт тигли и добавки');
    }
  };
  await Promise.all([rules(), looks(), pour()]); ok(!errs.length, 'без ошибок ' + errs.slice(0, 2).join("; ")); await browser.close(); server.close(); console.log(fails ? `\nНе прошло: ${fails}` : 'Пройдено'); process.exit(fails ? 1 : 0);
})();
