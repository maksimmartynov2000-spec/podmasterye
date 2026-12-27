// Породы и инструменты добычи касаниями: бережно и напролом; сколько длится, сколько руды цело; выбор глыбы, новинки, клин; закрыть посреди глыбы.
// Запуск: node tools/rock.js   (снимки — в .work/)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), WORK = path.join(ROOT, '.work');
let fails = 0;
const ok = (c, w) => { console.log((c ? '  ✓ ' : '  ✗ ') + w); if (!c) fails++; };
(async () => {
  fs.mkdirSync(WORK, { recursive: true });
  const server = http.createServer((q, r) => { const f = q.url.split('?')[0].slice(1) || 'index.html', p = path.join(ROOT, f); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.png') ? 'image/png' : 'text/html; charset=utf-8' }); r.end(fs.readFileSync(p)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`, browser = await chromium.launch();

  const open = async (w, h, dark) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block', colorScheme: dark ? 'dark' : 'light' }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', (e) => errs.push(String(e))); await page.goto(url); await page.waitForTimeout(200);
    await page.evaluate(() => { const { G, go } = __game; G.talk = null; document.querySelector('#talk').hidden = true; G.step = 13; G.unl = 999; Object.assign(G.up, { ham: 1, oil: 1, snow: 1, slate: 1, thin: 1, sledge: 1 }); G.wedge = { k: 'wedge', m: 'iron', q: .7, p: .8, h: .6, f: .5, w: .5, s: '' }; go('mine'); });
    return { ctx, page, errs };
  };
  // время ведём сами; касания — настоящие события
  const prep = (page) => page.evaluate(() => {
    const { V, step, ST, G } = __game, cv = document.querySelector('#cv'); window.requestAnimationFrame = () => 0;
    const ev = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: V.cx + x * V.s, clientY: V.cy + y * V.s, bubbles: true }));
    const B = window.B = { t: 0, wait(s) { for (let i = 0; i < s * 60; i++) { step(1 / 60); B.t += 1 / 60; } }, down: (x, y) => ev('pointerdown', x, y), move: (x, y) => ev('pointermove', x, y), up: () => ev('pointerup', 0, 0), tap(x, y) { B.down(x, y); B.wait(.05); B.up(); B.wait(.28); } };
    const D = () => ST.mine.dbg, tool = (k) => { if (D().M.tool !== k) B.tap(D().TOOLS[k].x, D().TOOLS[k].y); };
    const at = (x, y) => B.tap(D().CX + x, D().CY + y);
    B.slate = (mode, max) => { let n = 0; while (!D().M.done && n++ < max) { const d = D(), S = d.M.d, p = (u) => { const [x, y] = d.turnTo(u * d.PL.L, d.seamY(), S.a); at(x, y); };
      if (mode === 'rough') { tool('pick'); at(0, d.PL.y + (S.at + .5) * d.PL.h); continue; } tool('wedge');
      if (mode === 'one') { p(.1); continue; } // бить только в один клин
      if (S.w.length < 3) { const base = [-.66, 0, .66][S.w.length], ore = S.ore.filter((o) => o.s === S.at && !o.g), far = (u) => Math.min(9, ...ore.map((o) => Math.abs(o.u - u))); const c = [0, .08, -.08, .16, -.16, .24, -.24].map((k) => base + k).filter((u) => Math.abs(u) < .9); p(c.find((u) => far(u) > .24) || c.sort((a, b) => far(b) - far(a))[0]); continue; }
      p(S.w.slice().sort((a, b) => a.p - b.p)[0].u); } return n; };
    B.granite = (mode, max) => { let n = 0, seen = 0; while (!D().M.done && n++ < max) { const d = D(), w = d.weak(), live = d.C.filter((c) => !c.gone && !c.ore), o = d.C.find((c) => c.ore && !c.gone && !d.crust(c));
      if (mode === 'rough' || !w) { if (!live.length || !w) { tool('chisel'); const c = o || d.C.find((c) => c.ore && !c.gone); if (!c) break; const k = c.edges.findIndex((e, i) => d.cut(c, i) < 1); if (d.crust(c) || k < 0) { at(c.x, c.y); continue; } const p = c.edges[k].p; at((p[0][0] + p[3][0]) / 2, (p[0][1] + p[3][1]) / 2); continue; } tool('sledge'); const c = live[Math.random() * live.length | 0]; at(c.x, c.y); continue; }
      // искать, как человек: пробы, потом к самой звонкой
      const K = d.M.d.k; if (d.M.d.h) { tool('sledge'); at(...w); continue; } const best = K.slice().sort((a, b) => b[2] - a[2])[0]; if (best && best[2] > .875) { tool('sledge'); at(best[0], best[1]); continue; }
      tool('knock'); const c = live[Math.random() * live.length | 0]; if (!best || K.length < 3) at(c.x, c.y); else { const R = (1 - best[2]) * 225, a = Math.random() * 6.3; at(best[0] + Math.cos(a) * R, best[1] + Math.sin(a) * R); } } return n; };
    B.lime = (mode, max) => { let n = 0; while (!D().M.done && n++ < max) { const d = D(), o = d.C.filter((c) => c.ore && !c.gone).sort((a, b) => d.crust(a) - d.crust(b))[0]; if (!o) break; if (d.crust(o)) { tool(d.crust(o) > 1.05 ? 'pick' : 'chisel'); at(o.x, o.y); continue; } tool(mode === 'thin' ? 'thin' : 'chisel'); const k = o.edges.findIndex((e, i) => d.cut(o, i) < 1), p = o.edges[k].p; at((p[0][0] + p[3][0]) / 2, (p[0][1] + p[3][1]) / 2); } return n; };
    B.dig = (r, mode, o = '', N = 8) => { let s = 0, got = 0, lost = 0, q = 0, n = 0, stuck = 0, worst = 0; for (let i = 0; i < N; i++) { G.ore = []; ST.mine.take({ r, o, seed: 1000 + i * 7919 }); B.wait(1); const t = B.t; n += B[r](mode, 220); s += B.t - t; worst = Math.max(worst, B.t - t); if (!D().M.done) { stuck++; B.why = JSON.stringify([D().M, D().weak(), D().C.filter((c) => c.ore && !c.gone).map((c) => [c.i, D().crust(c), c.edges.map((e, k) => +D().cut(c, k).toFixed(2))])]); } B.wait(1.5); got += G.ore.length; lost += D().M.lost; q += G.ore.reduce((a, x) => a + x.q, 0); } return { sec: s / N, worst, hits: n / N, got: got / N, lost: lost / N, q: q / Math.max(1, got), stuck }; };
  });
  const stat = (n, d) => `${n}: ${d.sec.toFixed(0)} с (дольше всего ${d.worst.toFixed(0)}), ударов ${d.hits.toFixed(0)}, цело ${d.got.toFixed(1)}, потеряно ${d.lost.toFixed(1)}, чистота ${d.q.toFixed(2)}${d.stuck ? ', НЕ КОНЧИЛ ' + d.stuck : ''}`;

  async function numbers() {
    const out = [], { ctx, page, errs } = await open(393, 720), log = (c, w) => out.push([c, w]); await prep(page);
    const dig = (r, m, o) => page.evaluate(([r, m, o]) => B.dig(r, m, o), [r, m, o]), R = {};
    for (const [r, m, o] of [['slate', 'careful'], ['slate', 'rough'], ['slate', 'one'], ['granite', 'careful'], ['granite', 'rough'], ['lime', 'chisel'], ['lime', 'thin'], ['slate', 'careful', 'pure'], ['slate', 'careful', 'tough'], ['slate', 'careful', 'rich']]) { const k = r + ' ' + m + (o ? ' ' + o : ''); R[k] = await dig(r, m, o); console.log('  · ' + stat(k, R[k])); }
    log(Object.values(R).every((x) => !x.stuck), 'любую глыбу можно закончить');
    for (const r of ['slate', 'granite']) { const c = R[r + ' careful'], b = R[r + ' rough']; log(c.sec > 14 && c.sec < 62 && c.got >= 3.6 && c.lost < .6, `${r}: бережно — руда цела, до минуты`); log(b.lost > c.lost + .5 || b.q < c.q - .1, `${r}: напролом — руда страдает`); }
    log(R['slate one'].lost + (1 - R['slate one'].q) > R['slate careful'].lost + (1 - R['slate careful'].q) + .2, 'один клин вместо трёх — плиту перекашивает'); log(R['lime thin'].q > R['lime chisel'].q + .02 && R['lime thin'].sec > R['lime chisel'].sec, 'тонким зубилом дольше, но чище');
    log(R['slate careful pure'].q > R['slate careful tough'].q + .1 && R['slate careful rich'].got > R['slate careful'].got + 1, 'руда бывает разная: чистая, крепкая, богатая');
    log(!errs.length, 'без ошибок ' + errs.slice(0, 3).join('; ')); await ctx.close(); return out;
  }
  async function look(name, w, h, dark) {
    const out = [], { ctx, page, errs } = await open(w, h, dark), log = (c, t) => out.push([c, name + ': ' + t]), shot = async (n) => { await page.evaluate('__game.draw()'); await page.screenshot({ path: path.join(WORK, `r-${name}-${n}.png`) }); };
    await page.evaluate(() => { __game.ST.mine.take({ r: 'lime', seed: 5 }); const m = __game.ST.mine.dbg.M; m.done = true; }); await page.waitForTimeout(900);
    await page.click('text=Выбрать глыбу'); await page.screenshot({ path: path.join(WORK, `r-${name}-offer.png`) }); const names = await page.$$eval('.rock b', (l) => l.map((b) => b.textContent));
    log(names.length === 3 && new Set(names).size === 3, 'на выбор разные глыбы: ' + names.join(', ')); await page.click('text=Уйти'); await page.click('text=Выбрать глыбу'); log(names.join() === (await page.$$eval('.rock b', (l) => l.map((b) => b.textContent))).join(), 'закрыли и открыли — глыбы те же');
    await page.click('.rock:has-text("Сланец")'); await page.waitForTimeout(500); await prep(page); await shot('slate0'); await page.evaluate("B.slate('careful', 6)"); await shot('slate1'); await page.evaluate("B.slate('careful', 26)"); await shot('slate2');
    const key = () => page.evaluate(() => JSON.stringify([__game.ST.mine.save(), __game.G.ore])); await page.evaluate('__game.saveNow()'); const a = await key(); await page.reload(); await page.waitForTimeout(200); log(a === await key(), 'закрыли посреди сланца — всё на месте'); await prep(page);
    await page.evaluate("__game.ST.mine.take({ r: 'granite', seed: 77 }); B.wait(1); B.granite('careful', 5)"); await shot('gran1'); await page.evaluate("(() => { let n = 0; while (!__game.ST.mine.dbg.M.d.h && n++ < 40) B.granite('careful', 1); })()"); await shot('gran2'); await page.evaluate("B.granite('careful', 8)"); await shot('gran3');
    await page.evaluate('__game.saveNow()'); const b = await key(); await page.reload(); await page.waitForTimeout(200); log(b === await key(), 'закрыли посреди гранита — всё на месте');
    const box = await page.evaluate(() => { const d = __game.ST.mine.dbg; return d.kit.every((k) => Math.abs(d.TOOLS[k].x) + 30 < __game.V.w / 2 + 1); }); log(box, 'инструменты помещаются');
    log(!errs.length, 'без ошибок ' + errs.slice(0, 3).join('; ')); await ctx.close(); return out;
  }
  async function people() { // новинки приносят люди, клин Ивор куёт сам
    const out = [], { ctx, page, errs } = await open(393, 852), log = (c, w) => out.push([c, w]);
    await page.evaluate(() => { const { G, go } = __game; G.up = { ham: 1 }; G.wedge = null; G.unl = -1; G.step = 4; G.fl.son = G.fl.asked = 1; go('village'); });
    const talk = async (n) => { for (let i = 0; i < 60; i++) { const s = await page.evaluate(() => ({ hid: document.querySelector('#talk').hidden, o: [...document.querySelectorAll('#tOpts .btn')].map((b) => b.textContent) })); if (s.hid) break; if (s.o[0] === 'Идти') await page.screenshot({ path: path.join(WORK, `r-talk-${n}.png`) }); if (s.o.length) await page.click('#tOpts .btn'); else await page.click('#tFace'); } };
    const spot = async (id) => { const p = await page.evaluate((id) => { const { V, ST, go } = __game; go('village'); const s = ST.village.dbg.SPOTS.find((k) => k.id === id); return [V.cx + s.x * V.s, V.cy + (s.y - 14) * V.s]; }, id); await page.touchscreen.tap(...p); await page.waitForTimeout(50); };
    await spot('z'); await talk('slate'); log(await page.evaluate("__game.G.up.slate === 1 && !__game.G.wedge"), 'Ждан рассказал про сланец'); await page.evaluate('__game.offer()'); log(await page.isHidden('#dPlace'), 'без клина выбора нет: только известняк');
    // куём клин: форму заполняем разом, калим настоящим касанием
    await page.evaluate(() => { const { G, ST, go } = __game; G.ing = [{ m: 'iron', q: .85 }]; go('forge'); let n = 0; while (ST.forge.dbg.F.k !== 'wedge' && n++ < 9) ST.forge.acts()[0].fn(); }); await prep(page);
    await page.evaluate(() => { const f = () => __game.ST.forge.dbg, heat = (T) => { B.down(0, -190); while (f().F.T < T) B.wait(.02); B.up(); B.wait(.35); }; heat(.92); f().t.set(f().mask); B.tap(0, 0); f().t.set(f().mask); __game.draw(); }); await page.screenshot({ path: path.join(WORK, 'r-wedge0.png') });
    await page.evaluate(() => { const f = () => __game.ST.forge.dbg; while (f().F.T > .72) B.wait(.02); B.down(f().baths[0].x, 190); B.wait(3); B.up(); }); await page.screenshot({ path: path.join(WORK, 'r-wedge.png') });
    log(await page.evaluate("!!__game.G.wedge && !__game.G.things.length") && /рядом с киркой/.test(await page.textContent('#res')), 'клин выкован и лежит у кирки'); await page.click('text=К сланцу');
    await page.evaluate(() => { const { G, ST } = __game; document.querySelectorAll('dialog[open]').forEach((d) => d.close()); G.step = 6; G.made += 3; G.up.oil = 1; }); await spot('o'); await talk('thin'); log(await page.evaluate("__game.G.up.thin === 1"), 'тонкое зубило — от Осипа');
    await page.evaluate(() => { const { G } = __game; G.step = 13; G.made += 3; G.up.snow = 1; }); await spot('s'); await talk('sledge'); log(await page.evaluate("__game.G.up.sledge === 1"), 'молот для гранита — от Гордея');
    log(!errs.length, 'без ошибок ' + errs.slice(0, 3).join('; ')); await ctx.close(); return out;
  }
  for (const l of await Promise.all([numbers(), look('a', 393, 720), look('b', 744, 1133, true), people()])) l.forEach(([k, w]) => ok(k, w));
  await browser.close(); server.close(); console.log(fails ? `\nНе прошло: ${fails}` : '\nПройдено'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(String(e.stack).split('\n').slice(-14).join('\n')); process.exit(1); });
