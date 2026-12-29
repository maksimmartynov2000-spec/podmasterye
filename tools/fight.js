// Версия 7: задания 4–5, бой с волками, поломка и починка — касаниями; и тысячи боёв по правилам, чтобы видеть длину и сложность.
// Запуск: node tools/fight.js   (снимки — в .work/)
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

  async function run(name, w, h, dark, o) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block', colorScheme: dark ? 'dark' : 'light' }), page = await ctx.newPage(), errs = [], out = [];
    const log = (c, t) => out.push([c, name + ': ' + t]); page.on('pageerror', (e) => errs.push(String(e))); await page.goto(url); await page.waitForTimeout(200);
    const E = (f, a) => page.evaluate(f, a), shot = async (n) => { await E('__game.draw()'); await page.screenshot({ path: path.join(WORK, `f-${name}-${n}.png`) }); };
    const prep = () => E(() => { // время ведём сами; касания настоящие
      const { V, step } = __game, cv = document.querySelector('#cv'); window.requestAnimationFrame = () => 0; const ev = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: V.cx + x * V.s, clientY: V.cy + y * V.s, bubbles: true }));
      window.B = { t: 0, wait(s) { for (let i = 0; i < s * 60; i++) { step(1 / 60); B.t += 1 / 60; } }, tap(x, y) { ev('pointerdown', x, y); step(1 / 60); ev('pointerup', x, y); }, down: (x, y) => ev('pointerdown', x, y), up: () => ev('pointerup', 0, 0) };
    });
    await E(() => { const { G, go } = __game; G.talk = null; document.querySelector('#talk').hidden = true; G.step = 8; G.unl = 999; G.money = 0; Object.assign(G.up, { ham: 1, oil: 1, snow: 1 }); Object.assign(G.fl, { door: 'light', hammer: 'father', son: 1, wish: 'yes' }); go('village'); }); await prep();
    const make = (k, p) => E(([k, p]) => { const { G, ST } = __game; ST.forge.load(null); ST.forge.want(k); const d = ST.forge.dbg; let s = ''; for (let y = 0; y < d.GH; y += 2) for (let x = 0; x < d.GW; x += 2) s += String.fromCharCode(40 + Math.round(d.mask[y * d.GW + x] * 32)); G.things.unshift({ k, m: 'iron', q: .75, p: .85, s, h: .5, f: .5, w: .5, ...p }); }, [k, p]);
    let heard = '';
    const talk = async (answers, n) => { for (let i = 0; i < 80; i++) { const s = await E(() => ({ hid: document.querySelector('#talk').hidden, o: [...document.querySelectorAll('#tOpts .btn')].map((b) => b.textContent), text: document.querySelector('#tLog').innerText })); if (s.hid) break; if (s.o[0] === 'Идти') { heard += s.text + '\n'; await page.screenshot({ path: path.join(WORK, `f-${name}-${n}.png`) }); } if (s.o.length) { const a = answers.find((x) => s.o.includes(x)) || s.o[s.o.length - 1]; await page.click(`#tOpts .btn >> nth=${s.o.indexOf(a)}`); } else await page.click('#tFace'); } };
    const spot = async (id) => { const p = await E((id) => { const { V, ST, go } = __game; go('village'); const s = ST.village.dbg.SPOTS.find((k) => k.id === id); return [V.cx + s.x * V.s, V.cy + (s.y - 14) * V.s]; }, id); await page.touchscreen.tap(...p); await page.waitForTimeout(40); };

    await shot('camp'); await spot('s'); await talk(o.a, 'hunt1'); log(await E('__game.G.step === 9 && __game.wanted() === "spear"'), 'охотники просят наконечники');
    await spot('s'); log(/пока нет/.test(await page.textContent('#pIn')), 'без наконечников — ждут'); await E("document.querySelector('#dPlace').close()");
    for (const p of o.spears) { await make('spear', p); await spot('s'); if (p === o.spears[1]) await page.screenshot({ path: path.join(WORK, `f-${name}-spears.png`) }); await page.click('.pick .thing'); await E("document.querySelector('#dPlace').open && document.querySelector('#dPlace').close()"); }
    await talk(o.a, 'hunt2'); const m1 = await E('__game.G.money'); log(await E('__game.G.step === 10') && m1 > 20, `три наконечника отданы, ${m1} медяков`);
    if (o.weapon) await make(o.weapon.k, o.weapon); await make('axe', { crack: 5 }); await spot('s'); await page.screenshot({ path: path.join(WORK, `f-${name}-arming.png`) });
    log(await E(() => document.querySelectorAll('.pick .thing').length) === (o.weapon ? 1 : 0), 'треснувшую вещь в бой не берут');
    await page.click(o.weapon ? '.pick .thing' : '#pIn .btn'); await E('__game.draw()'); await prep(); await E('B.wait(.6)');
    log(await E("__game.G.st === 'fight' && document.querySelector('#nav').classList.contains('fight') && [...document.querySelectorAll('#nav > button')].filter((b) => b.offsetParent).length === 4"), 'бой начался, действий четыре'); await shot('t1');
    // ход: bot 'think' перебирает действия, 'bash' только бьёт. Жмём туда, куда жал бы палец
    let turns = 0, sec = 0; const kinds = {};
    while (await E("__game.G.st === 'fight'") && turns < 20) {
      const r = await E((bot) => {
        const { G, Fight, ST } = __game, f = G.fight, d = ST.fight.dbg; let best = null, bs = -1e9; const c = [{ k: 'guard' }]; for (const w of Fight.up(f)) { c.push({ k: 'hit', at: w.id }); if (f.torch) c.push({ k: 'torch', at: w.id }); } for (const p of Fight.folk(f)) if (p !== 'i') c.push({ k: 'help', at: p });
        if (bot === 'bash') best = { k: 'hit', at: Fight.up(f)[0].id }; else for (const a of c) { let s = 0; for (let n = 0; n < 3; n++) { const z = JSON.parse(JSON.stringify(f)); Fight.turn(z, a); s += (z.over === 'won' ? 60 : z.over === 'lost' ? -200 : 0) + Object.values(z.hp).reduce((x, y) => x + y + (y > 0 ? 5 : 0), 0) + Math.min(6, z.hp.i) - Fight.up(z).reduce((x, w) => x + w.hp + 4, 0) + z.torch * 2; } if (s > bs) { bs = s; best = a; } }
        const t = B.t, turn = f.turn, plans = Fight.up(f).map((w) => [w.id, w.plan.k, w.plan.at, w.plan.d].join()); document.querySelector(`[data-f=${best.k}]`).click();
        if (best.k === 'help') B.tap(d.FX[best.at], d.FY - 40); else if (best.k !== 'guard') B.tap(d.slot(f.wolves.find((w) => w.id === best.at)), d.WY); return { k: best.k, turn, plans };
      }, o.bot); kinds[r.k] = (kinds[r.k] || 0) + 1; turns++;
      if (o.shots && turns < 7) { await E('B.wait(.3)'); await shot('a' + turns); }
      const w = await E(() => { const t = B.t; let n = 0; while (__game.G.st === 'fight' && __game.ST.fight.dbg.busy && n++ < 1500) B.wait(1 / 60); return n / 60; }); sec += w; if (o.shots && turns < 7 && await E("__game.G.st === 'fight'")) { await E('B.wait(.4)'); await shot('b' + turns); }
      if (turns === 2) { // закрыли игру посреди боя
        const s1 = await E("(__game.saveNow(), JSON.stringify([__game.G.fight.hp, __game.G.fight.turn, __game.G.fight.wolves.map((w) => [w.hp, w.plan])]))"); await page.reload(); await page.waitForTimeout(200); await prep(); log(s1 === await E("JSON.stringify([__game.G.fight.hp, __game.G.fight.turn, __game.G.fight.wolves.map((w) => [w.hp, w.plan])])") && await E("__game.G.st === 'fight'"), 'закрыли посреди боя — продолжается с того же хода');
      }
    }
    const won = await E('__game.G.fl.won'), per = sec / turns; log(turns >= 3 && turns <= 14, `бой: ${won ? 'победа' : 'поражение'}, ходов ${turns}, показ хода ${per.toFixed(1)} с, с раздумьем по 12 с — ${((sec + turns * 12) / 60).toFixed(1)} мин, действия ${JSON.stringify(kinds)}`);
    const m0 = await E('__game.G.money'); await talk(o.a, 'hunt3'); const got = await E('__game.G.money') - m0; log(await E('__game.G.step === 11 && !__game.G.fight') && (won ? got >= 35 : got === 15), `после боя: ${got} медяков`); if (o.won !== undefined) log(!!won === o.won, 'исход, как ждали');
    if (o.breaks) { // сломалась — чиним на наковальне
      log(await E('__game.G.things.some((t) => t.broke) && __game.G.fl.broke === 1'), 'хрупкая вещь сломалась и лежит на полке'); await page.click('#bShelf'); await page.screenshot({ path: path.join(WORK, `f-${name}-shelf.png`) }); await page.click('#things .link:text("Починить")'); await prep();
      log(await E("__game.G.st === 'forge' && !!__game.G.fix && __game.ST.forge.dbg.weld < .1"), 'сломанная — на наковальне'); await shot('fix0');
      await page.reload(); await page.waitForTimeout(200); await prep(); log(await E("!!__game.G.fix && __game.ST.forge.dbg.F.fx > 0"), 'закрыли посреди починки — вещь на месте');
      const n = await E(() => { const f = () => __game.ST.forge.dbg; let n = 0; while (f().weld < .95 && n < 80) { if (f().F.T < .6) { B.down(0, -190); while (f().F.T < .92) B.wait(.02); B.up(); B.wait(.35); } let b = null, bv = -1; for (let i = 0; i < f().t.length; i++) if (f().inGap(i) && f().t[i] < .5) { const v = Math.random(); if (v > bv) { bv = v; b = i; } } if (b === null) break; B.tap((b % f().GW + .5 - f().GW / 2 + (n % 2 ? 7 : -7)) * f().CELL, ((b / f().GW | 0) + .5 - f().GH / 2) * f().CELL); B.wait(.33); n++; } return n; }); await shot('fix1');
      const fixed = await E(() => { const f = () => __game.ST.forge.dbg, w = f().weld; if (f().F.T < .8) { B.down(0, -190); while (f().F.T < .82) B.wait(.02); B.up(); B.wait(.35); } while (f().F.T > .755) B.wait(.02); B.down(f().baths[1].x, 190); B.wait(.4); B.up(); B.wait(3); const t = __game.G.things[0]; return { w, broke: t.broke, f: t.f, n: t.n, fix: __game.G.fix, text: document.querySelector('#res').innerText }; }); await shot('fixed');
      log(!fixed.broke && !fixed.fix && fixed.f > .7 && /Снова цел/.test(fixed.text), `починили за ${n} ударов, теперь гибкая (${fixed.f}), имя осталось: ${fixed.n || '—'}`); await E("document.querySelector('#dRes').close()");
    }
    await spot('b'); await talk(o.a, 'ask5'); await E("(() => { const G = __game.G; G.things = G.things.filter((t) => t.k !== 'knife'); })()"); await make('knife', { q: .8 }); await spot('b'); log(/мастерская работа/.test(await page.textContent('#pIn')) && await E('__game.G.step === 12'), 'просто отличный нож Брана не берёт'); await E("document.querySelector('#dPlace').close()");
    await make('knife', { q: .95, n: 'Тихий' }); await spot('b'); await page.click('.pick .thing'); await page.click('.pick .thing').catch(() => {}); await talk(o.a, 'son'); log(await E('__game.G.step === 13 && __game.G.up.notes === 1'), 'мастерский нож отдан, записи о сплавах открыты');
    await spot('s'); await page.screenshot({ path: path.join(WORK, `f-${name}-camp2.png`) }); log((await page.textContent('#pIn')).includes('Пойти с ними'), 'на охоту можно сходить ещё'); await E("document.querySelector('#dPlace').close()"); await E('__game.go("village")'); await page.click('#acts .btn'); await page.click('text=Записи о сплавах'); log((await page.textContent('#pIn')).includes('На четыре части меди'), 'записи читаются');
    log(!errs.length, 'без ошибок ' + errs.slice(0, 3).join('; ')); await ctx.close(); return { out, heard };
  }

  async function many() { // правила: думающий почти всегда побеждает, бьющий наугад — нет
    const page = await browser.newPage(); await page.goto(url); const r = await page.evaluate(() => {
      const { Fight } = __game, W = { 'лёгкое копьё': { k: 'spear', q: .7, h: .5, f: .5, w: .24 }, 'тяжёлый топор': { k: 'axe', q: .7, h: .5, f: .5, w: .8 }, 'хрупкий нож': { k: 'knife', q: .8, h: .85, f: .28, w: .24 }, 'грубый нож': { k: 'knife', q: .3, w: .24 }, 'молот': null, 'острый топор': { k: 'axe', q: .7, h: .5, f: .5, w: .8, ed: .8 }, 'острое лёгкое копьё': { k: 'spear', q: .7, h: .5, f: .5, w: .24, ed: .8 } }, band = [{ k: 'spear', q: .7, w: .24 }, { k: 'spear', q: .7 }, { k: 'spear', q: .7, f: .8 }], R = {};
      const think = (f) => { const c = [{ k: 'guard' }]; let b, bs = -1e9; for (const w of Fight.up(f)) { c.push({ k: 'hit', at: w.id }); if (f.torch) c.push({ k: 'torch', at: w.id }); } for (const p of Fight.folk(f)) if (p !== 'i') c.push({ k: 'help', at: p }); for (const a of c) { let s = 0; for (let n = 0; n < 2; n++) { const z = JSON.parse(JSON.stringify(f)); Fight.turn(z, a); s += (z.over === 'won' ? 60 : z.over === 'lost' ? -200 : 0) + Object.values(z.hp).reduce((x, y) => x + y + (y > 0 ? 5 : 0), 0) + Math.min(6, z.hp.i) - Fight.up(z).reduce((x, w) => x + w.hp + 4, 0) + z.torch * 2; } if (s > bs) { bs = s; b = a; } } return b; };
      for (const n in W) { R[n] = {}; for (const [bot, N] of [['bash', 8000], ['think', 60]]) { let won = 0, t = 0, br = 0; for (let i = 0; i < N; i++) { const f = Fight.make(W[n], band, 1); while (!f.over) Fight.turn(f, bot === 'bash' ? { k: 'hit', at: Fight.up(f)[0].id } : think(f)); won += f.over === 'won'; t += f.turn - 1; br += !!f.broke; } R[n][bot] = [won / N, t / N, br / N].map((x) => +x.toFixed(3)); } } return R;
    }); for (const n in r) console.log(`  · ${n}: только бить — победа ${(r[n].bash[0] * 100).toFixed(1)}%, ходов ${r[n].bash[1]}, ломается ${Math.round(r[n].bash[2] * 100)}%; думать — ${Math.round(r[n].think[0] * 100)}%, ходов ${r[n].think[1]}`);
    return { out: [[Object.entries(r).every(([n, x]) => x.think[0] >= (n === 'молот' ? .65 : .85)), 'думая, можно победить с любым оружием'], [r['лёгкое копьё'].bash[0] < .92 && r['грубый нож'].bash[0] < .5, 'если только бить, можно и проиграть'], [r['острый топор'].bash[1] < r['тяжёлый топор'].bash[1] && r['острое лёгкое копьё'].bash[0] > r['лёгкое копьё'].bash[0] && r['острый топор'].think[1] >= 5 && r['острое лёгкое копьё'].bash[0] < .99, 'острый край помогает, но думать всё равно надо'], [['лёгкое копьё', 'тяжёлый топор', 'хрупкий нож'].every((n) => r[n].think[1] >= 6 && r[n].think[1] <= 11), 'бой длится 6–11 ходов'], [r['хрупкий нож'].bash[2] > .9 && r['тяжёлый топор'].bash[2] === 0, 'ломается хрупкое, крепкое — нет']], heard: '' };
  }
  const L = { w: .24, h: .5, f: .5 }, H = { w: .8 }, X = { f: .85 };
  const [a, b, c, d] = await Promise.all([
    run('a', 393, 720, false, { bot: 'think', shots: 1, won: true, weapon: { k: 'axe', q: .8, h: .7, f: .4, w: .75 }, spears: [L, H, X], a: ['Какие вам нужны?', 'Я могу пойти с вами.', 'Сойка, а почему вы Сойка?', 'Вы и Веслава так ждали?', 'Он мог повернуть назад?'] }),
    run('b', 744, 1133, true, { bot: 'bash', shots: 1, breaks: 1, weapon: { k: 'knife', q: .92, h: .85, f: .27, w: .24, n: 'Ледорез' }, spears: [{ q: .5 }, { q: .5 }, { q: .5 }], a: ['А волков обязательно бить?', 'Куда вы дальше?', 'Вы за меня волновались?', 'Вы ведь не знали, что заметёт.'] }),
    run('c', 375, 640, false, { bot: 'think', spears: [{ q: .3 }, { q: .3 }, { q: .3 }], a: ['Я могу пойти с вами.', 'Куда вы дальше?'] }), many()]);
  for (const r of [a, b, c, d]) r.out.forEach(([k, w]) => ok(k, w));
  const has = (r, t) => r.heard.includes(t); ok(has(a, 'Сапоги другие') && !has(b, 'Сапоги другие') && has(b, 'Хочу поглядеть, как вы их отгоните') && has(a, 'Гнётся!') && has(b, 'приноровлюсь') && has(a, 'так же ли я ждала Веслава') && !has(b, 'так же ли я ждала Веслава') && has(b, 'Не вздумай выбросить. Заваришь'), 'помнят ответы, наконечники и обломок');
  await browser.close(); server.close(); console.log(fails ? `\nНе прошло: ${fails}` : '\nПройдено'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(String(e.stack).split('\n').slice(-14).join('\n')); process.exit(1); });
