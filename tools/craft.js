// Ковка (версия 6): молоты, закалка в воде, масле и снегу, трещины, свойства, особенные вещи — настоящими касаниями.
// Запуск: node tools/craft.js   (снимки — в .work/)
const { chromium } = require('playwright');
const hands = require('./hands'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), WORK = path.join(ROOT, '.work');
let fails = 0;
const ok = (c, w) => { console.log((c ? '  ✓ ' : '  ✗ ') + w); if (!c) fails++; };
(async () => {
  fs.mkdirSync(WORK, { recursive: true });
  const server = http.createServer((q, r) => { const f = q.url.split('?')[0].slice(1) || 'index.html', p = path.join(ROOT, f); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.png') ? 'image/png' : 'text/html; charset=utf-8' }); r.end(fs.readFileSync(p)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(), errs = [];
  async function open(dark, w = 393, h = 720) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block', colorScheme: dark ? 'dark' : 'light' }), page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(String(e))); await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.waitForTimeout(250);
    await page.evaluate(() => {
      const { G, go, V, step, ST } = __game, cv = document.querySelector('#cv'); G.talk = null; document.querySelector('#talk').hidden = true; G.step = 8; G.unl = 999; Object.assign(G.up, { ham: 1, oil: 1, snow: 1 }); go('forge');
      window.requestAnimationFrame = () => 0; const ev = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: V.cx + x * V.s, clientY: V.cy + y * V.s, bubbles: true }));
      const B = window.B = { t: 0, wait(s) { for (let i = 0; i < s * 60; i++) { step(1 / 60); B.t += 1 / 60; } }, down: (x, y) => ev('pointerdown', x, y), up: () => ev('pointerup', 0, 0), tap(x, y) { B.down(x, y); B.wait(.05); B.up(); } };
      const f = () => ST.forge.dbg; B.f = f;
      B.heat = (to) => { B.down(0, -190); let n = 0; while (f().F.T < to && n++ < 900) B.wait(.02); B.up(); B.wait(.35); };
      B.take = (k, iq = .95) => { ST.forge.load(null); ST.forge.want(k); G.ing = [{ m: 'iron', q: iq }]; B.heat(.9); };
      B.ham = (i) => { B.tap(-155, i ? 212 : 156); B.wait(.1); };
      B.full = () => { f().t.set(f().mask); B.tap(0, 0); B.wait(.3); f().t.set(f().mask); }; // форма безупречна: проверяем одну закалку
      B.dip = (k, T, turn = true) => { if (f().F.T < T) B.heat(T + .04); let n = 0; while (f().F.T > T + .006 && n++ < 3000) B.wait(.02); const v = f().baths.find((b) => b.k === k); B.down(v.x, 190); B.wait(.35); B.mid = 1; B.up(); for (let i = 0; i < 400 && f().F.ph === 'quench'; i++) { if (turn && f().turnOpen) B.tap(0, 0); B.wait(.03); } const t = G.things[0]; return { q: t.q, h: t.h, f: t.f, w: t.w, n: t.n || '', crack: t.crack || 0, b: t.b || 0, text: document.querySelector('#res').innerText.replace(/\n+/g, ' | ') }; };
      B.done = () => document.querySelectorAll('dialog[open]').forEach((d) => d.close());
      // мастер: перед каждым ударом прикидывает несколько мест и бьёт туда, где форма станет лучше
      B.fine = (goal, max) => {
        const score = () => { let e = 0; const d = f(); for (let i = 0; i < d.t.length; i++) e += d.mask[i] > .5 ? Math.max(0, .62 - d.t[i]) * 2 + Math.max(0, d.t[i] - 1.2) * .05 : d.t[i] * (1 - d.mask[i]); return e; };
        let n = 0; const t0 = B.t, form = () => { const k = Math.min(1, Math.max(0, (f().cover - .76) / .225)); return k * k * (3 - 2 * k) - f().over * 1.6; };
        while (form() < goal && n < max) {
          const d = f(); if (d.F.T < .6) { B.heat(.95); continue; } const t = d.t.slice(), F = { ...d.F }; let b = null, bs = 1e9;
          for (let c = 0; c < 18; c++) { let i; do i = Math.random() * t.length | 0; while (t[i] < .3); const x = (i % d.GW + .5 - d.GW / 2) * d.CELL, y = ((i / d.GW | 0) + .5 - d.GH / 2) * d.CELL; B.down(x, y); B.up(); const s = score(); if (s < bs) { bs = s; b = [x, y]; } d.t.set(t); Object.assign(d.F, F); }
          B.tap(...b); B.wait(.33); n++;
        }
        return { n, form: +form().toFixed(3), cover: +f().cover.toFixed(3), over: +f().over.toFixed(3), sec: +(B.t - t0).toFixed(0) };
      };
    });
    return page;
  }
  const shot = async (p, n) => { await p.evaluate('__game.draw()'); await p.screenshot({ path: path.join(WORK, `c-${n}.png`) }); };

  async function baths(page) {
    const E = (f) => page.evaluate(f), out = {};
    for (const [n, k, T, turn] of [['water', 'water', .665], ['oil', 'oil', .75], ['snow', 'snow', .71], ['snowbad', 'snow', .71, false], ['hot', 'water', .87], ['cold', 'water', .5], ['near', 'water', .61]]) {
      await E("B.take('knife'); B.ham(0); B.full()"); if (n === 'hot') await shot(page, 'warn'); if (n === 'water') { await E('while (!B.f().core) B.wait(.02)'); await shot(page, 'core'); }
      out[n] = await E(`B.dip('${k}', ${T}, ${turn !== false})`); console.log(`  · ${n}: ` + JSON.stringify(out[n])); await shot(page, 'res-' + n); await E('B.done()');
    }
    const o = out;
    ok(o.water.n && o.oil.n && o.snow.n && o.water.h > .7 && o.oil.f > .7 && !o.water.crack, 'безупречная вещь получает имя: ' + [o.water.n, o.oil.n, o.snow.n].join(', '));
    ok(o.snowbad.b === 1 && !o.snowbad.n && o.snowbad.q < o.snow.q, 'не повернули в снегу — повело');
    ok(o.hot.crack && !o.hot.n && o.hot.q <= .4 && /Переплавить/.test(o.hot.text), 'слишком яркая в воде — трещина, вещь осталась');
    ok(!o.near.n && /Ещё бы чуть-чуть/.test(o.near.text), 'не хватило одного — сказано чего');
    ok(o.cold.h < o.water.h - .15, 'остывшая не закалилась');
    const stress = await E("(() => { B.take('axe'); B.full(); while (__game.ST.forge.dbg.F.T > .4) B.wait(.05); for (let i = 0; i < 7; i++) { B.tap(10, 0); B.wait(.3); } const a = B.f().F.str; __game.draw(); return a; })()"); await shot(page, 'hair');
    const eased = await E("(B.heat(.95), B.f().F.str)"); ok(stress > .9 && eased < stress, `удары по холодному копят напряжение (${stress.toFixed(2)}), прогрев снимает (${eased.toFixed(2)})`);
    // полка, переплавка, продажа
    await E("B.done(); document.querySelector('#bShelf').click()"); await shot(page, 'shelf');
    const was = await E('[__game.G.things.length, __game.G.ing.length]'); await page.click('#things .link'); const now = await E('[__game.G.things.length, __game.G.ing.length, __game.G.ing[0].q]');
    ok(now[0] === was[0] - 1 && now[1] === was[1] + 1 && now[2] > .85, 'треснувшая — обратно в слиток'); await E('B.done()');
    ok(await E("(() => { const w = __game.worth, t = { k: 'knife', q: .3 }; return w({ ...t, crack: 5 }) < w(t) && w({ k: 'knife', q: .95, n: 'Стриж' }) > w({ k: 'knife', q: .95 }); })()"), 'с трещиной дешевле, особенная дороже');
    ok(await E("(() => { const { suits } = __game, o = { k: 'knife', min: 0, t: 'flex' }; return suits(o, { q: .7, f: .8 }) && !suits(o, { q: .7, f: .4 }) && !suits(o, { q: .7 }) && suits({ min: 0 }, { q: .5 }); })()"), 'заказы смотрят на свойства');
    // свернули посреди закалки
    await E("B.take('spear'); B.full(); while (B.f().F.T > .78) B.wait(.02); B.down(B.f().baths[0].x, 190); B.wait(.5); __game.saveNow()"); await shot(page, 'dip'); const c = await E('B.f().F.ph'); await page.reload(); await page.waitForTimeout(250);
    ok(c === 'quench' && await page.evaluate("__game.ST.forge.dbg.F.ph === 'work' && __game.ST.forge.dbg.F.k === 'spear'"), 'закрыли посреди закалки — вещь на наковальне');
  }
  async function bronze(page) { // бронза (версия 33): всё наоборот — крепнет холодной, в воде и в огне мягчает
    await page.evaluate(hands); const o = await page.evaluate(() => { const { G, ST, go } = __game, o = {}, d = () => ST.forge.dbg, lead = (k) => { G.ing = [{ m: 'bronze', q: .92 }]; ST.forge.load(null); ST.forge.want(k); go('forge'); };
      G.up.bronze = 1; G.step = 29; for (const k of ['buckle', 'jingle']) for (const how of ['careful', 'soft', 'rush']) { G.ing = [{ m: 'bronze', q: .92 }]; o[k + '_' + how] = B.bronze(k, how); }
      lead('buckle'); B.heat(.8); d().t.set(d().mask); B.tap(0, 0); B.wait(.3); d().t.set(d().mask); B.tap(0, 0); B.wait(.3); B.down(d().baths[0].x, 190); B.wait(.6); B.up(); B.wait(.6); o.hz = []; for (let i = 0; i < 9 && !(d().F.str > 0); i++) { B.tap(0, 0); B.wait(.3); } o.hz.push(d().F.hz[1], d().F.str); B.heat(.86); o.hz.push(d().F.hz[1], d().F.str);
      const kinds = () => { const s = new Set(); for (let i = 0; i < 12; i++) { s.add(d().F.k); const a = ST.forge.acts().find((x) => x.label === 'Другая вещь'); if (a) a.fn(); } return [...s]; };
      lead('buckle'); o.onlyBr = kinds(); G.ing = [{ m: 'iron', q: .9 }]; ST.forge.load(null); o.onlyIr = kinds(); G.ing = [{ m: 'iron', q: .9 }, { m: 'bronze', q: .9 }]; ST.forge.load(null); o.both = kinds(); ST.forge.want('jingle'); B.heat(.5); o.took = [d().F.m, G.ing.map((x) => x.m).join()];
      G.up.taz = 1; G.kit = {}; const had = G.things.length; G.ing = [{ m: 'copper', q: .92 }]; ST.forge.load(null); ST.forge.suit('copper'); o.basin = [ST.forge.hint(), B.bronze('basin').q, G.things.length - had, __game.metalGo()]; G.ing = [{ m: 'copper', q: .92 }]; B.bronze('basin', 'soft'); o.basin.push(G.kit.taz); G.ing = [{ m: 'copper', q: .92 }]; const bad = B.bronze('basin', 'rush'); o.basin.push(bad.crack);
      const t = { k: 'buckle', m: 'bronze', crack: 5, q: .3, p: .9, s: '' }; ST.forge.load(null); G.ing = []; G.things.unshift(t); G.up.bronze = 1; return o; });
    console.log('  · бронза: ' + JSON.stringify(o));
    ok(['buckle', 'jingle'].every((k) => o[k + '_careful'].q > .9 && o[k + '_careful'].n && o[k + '_soft'].q < .7 && o[k + '_soft'].h < .3 && o[k + '_rush'].crack && o[k + '_rush'].q <= .4), 'бронза: простучал всю — звенит, снял сразу — мягкая, бил в одно место — треснула');
    ok(/Таз, медь/.test(o.basin[0]) && o.basin[1] > .9 && o.basin[2] === 0 && o.basin[4] === o.basin[1] && o.basin[5] === 1, 'таз из меди: на полке у котла, хуже прежнего не станет, треснувший — в переплавку ' + JSON.stringify(o.basin));
    ok(o.hz[0] > .9 && o.hz[1] > 0 && o.hz[2] === 0 && o.hz[3] < o.hz[1], 'огонь снимает и твёрдость, и лишнее');
    ok(o.onlyBr.every((k) => ['buckle', 'jingle'].includes(k)) && o.onlyBr.length === 2 && !o.onlyIr.some((k) => ['buckle', 'jingle'].includes(k)) && o.both.length > 5 && o.took[0] === 'bronze' && o.took[1] === 'iron', 'из бронзы куют своё, железо остаётся железом');
  }
  async function hammers(page, kind) { // честная ковка с начала до конца
    const r = [];
    for (const h of [0, 1]) { r[h] = await page.evaluate(([k, h]) => { B.take(k); B.ham(h); return [B.fine(.6, 160), B.fine(.88, 90)]; }, [kind, h]); console.log(`  · ${kind}, ${h ? 'тяжёлый' : 'лёгкий'}: ` + JSON.stringify(r[h])); await shot(page, `${kind}-${h}`); }
    const fine = await page.evaluate((k) => { B.take(k); B.ham(1); const a = B.fine(.3, 60); B.ham(0); const b = B.fine(.935, 220); if (B.f().F.T < .8) B.heat(.84); const x = B.f().F, y = B.dip('oil', .75), keep = [x.cold, x.burn]; return { a, b, keep, core: [x.T], n: y.n, q: y.q, w: y.w, text: y.text }; }, kind);
    console.log('  · точно, ' + JSON.stringify(fine)); await shot(page, 'fine-' + kind); return [r, fine];
  }
  const pages = await Promise.all([open(), open(true), open(false, 744, 1133), open(), open()]);
  const [, a, b, c] = await Promise.all([baths(pages[0]), hammers(pages[1], 'knife'), hammers(pages[2], 'axe'), hammers(pages[3], 'spear'), bronze(pages[4])]);
  ok([a, b, c].reduce((s, [r]) => s + r[0][0].n - r[1][0].n, 0) > 0, 'тяжёлым молотом форма набирается быстрее'); ok([a, b, c].every(([r]) => r[0][0].form >= .6 && r[1][0].form >= .6), 'обоими молотами форма получается');
  ok([a, b, c].some(([, f]) => f.n), 'особенную вещь можно выковать честно, ударами: ' + [a, b, c].map(([, f]) => f.n || '—').join(', '));
  ok(!errs.length, 'без ошибок ' + errs.slice(0, 3).join('; '));
  await browser.close(); server.close(); console.log(fails ? `\nНе прошло: ${fails}` : '\nПройдено'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
