// Глава 1 касаниями: разговоры, память об ответах, деньги, лавка, долг, заказы, дневник; закрыть посреди разговора; прежнее сохранение.
// Запуск: node tools/story.js   (снимки — в .work/)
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

  async function play(name, answers, q, dark) {
    const out = [], log = (c, w) => out.push([c, name + ': ' + w]);
    const ctx = await browser.newContext({ viewport: { width: 393, height: 720 }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block', colorScheme: dark ? 'dark' : 'light' });
    const page = await ctx.newPage(), errs = []; page.on('pageerror', (e) => errs.push(String(e)));
    const shot = (n) => page.screenshot({ path: path.join(WORK, `s-${name}-${n}.png`) });
    await page.goto(url); await page.waitForTimeout(250);
    const heard = [];
    // слушать до конца: касание — реплика; в развилках — первый ответ из answers, который предложен
    const talk = async (n) => {
      const taps = { n: 0 };
      for (let i = 0; i < 90; i++) {
        const st = await page.evaluate(() => { const o = [...document.querySelectorAll('#tOpts .btn')].map((b) => b.textContent); return { hid: document.querySelector('#talk').hidden, o, text: document.querySelector('#tLog').innerText, bot: document.querySelector('#tBox').getBoundingClientRect().bottom - innerHeight, wide: document.querySelector('#tBox').scrollWidth - document.querySelector('#tBox').clientWidth, seen: (() => { const l = document.querySelector('#tLog'), e = l.lastElementChild; return !e || e.getBoundingClientRect().bottom <= l.getBoundingClientRect().bottom + 1; })() }; });
        if (st.hid) break;
        if (st.bot > 1 || st.wide > 1 || !st.seen) log(false, `разговор ${n}: реплика не помещается`);
        if (st.o.length) {
          if (st.o[0] === 'Идти') { heard.push(st.text); if (i > 3) await shot(n); await page.click('#tOpts .btn'); continue; }
          const pick = answers.find((a) => st.o.includes(a)) || st.o[st.o.length - 1]; if (n === 'meet' && taps.n < 3) await shot('ask');
          await page.click(`#tOpts .btn >> nth=${st.o.indexOf(pick)}`);
        } else await page.click('#tFace');
        taps.n++;
        if (n === 'meet' && i === 6) { // закрыли игру посреди разговора
          const a = await page.evaluate(() => { __game.saveNow(); return document.querySelector('#tLog').innerText; }); await page.reload(); await page.waitForTimeout(250);
          log(a === await page.evaluate(() => document.querySelector('#tLog').innerText), 'закрыли посреди разговора — продолжается с той же реплики');
        }
      }
    };
    const spot = async (id) => { const p = await page.evaluate((id) => { const { V, ST, go } = __game; go('village'); const s = ST.village.dbg.SPOTS.find((k) => k.id === id); return [V.cx + s.x * V.s, V.cy + (s.y - 20) * V.s]; }, id); await page.waitForTimeout(60); await page.touchscreen.tap(...p); await page.waitForTimeout(60); };
    const make = (k, quality, more) => page.evaluate(([k, q, more]) => { // вещь с настоящей формой: как из-под молота
      const { G, ST } = __game; ST.forge.load(null); ST.forge.want(k); const d = ST.forge.dbg; let s = ''; for (let y = 0; y < d.GH; y += 2) for (let x = 0; x < d.GW; x += 2) s += String.fromCharCode(40 + Math.round(d.mask[y * d.GW + x] * 32));
      G.things.unshift({ k, m: 'iron', q, p: q, s, ...more }); G.made++; }, [k, quality, more || {}]);
    // на картинке в окне — сама вещь: металл есть в середине и нет в углах
    const drawn = () => page.evaluate(() => { const c = document.querySelector('.pick canvas'), q = c.getContext('2d'), a = (x, y) => q.getImageData(x, y, 1, 1).data[3]; return a(360, 200) > 200 && a(30, 30) < 10 && a(650, 370) < 10 && a(340, 14) < 10; });
    const G = (f) => page.evaluate(`(({ G }) => ${f})(__game)`);
    const close = () => page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    log(await G('![G.ore, G.ing, G.things, G.read].some((x) => x.length) && !G.money && !G.coal && !G.cruc && !Object.keys(G.up).length'), 'новая игра: ни металла, ни денег, ни вещей');
    await talk('meet');
    const tabs = () => page.evaluate(() => [...document.querySelectorAll('#nav > button')].filter((b) => b.offsetParent).map((b) => b.dataset.st).join());
    log(await tabs() === 'village,forge', 'пока Брана не рассказала, добычи и плавки нет'); await spot('z'); log(await page.isHidden('#dPlace') && await page.isHidden('#talk'), 'к незнакомым рано'); await spot('o'); log(await page.isHidden('#dPlace'), 'лавка тоже закрыта');
    await page.evaluate(() => { __game.go('forge'); __game.draw(); }); log(!(await page.textContent('#acts')).trim(), 'слиток Браны — только на нож');
    await page.evaluate(() => { __game.G.ing = []; __game.draw(); }); await page.waitForTimeout(60); log((await page.textContent('#acts')).trim() === 'В деревню', 'металла нет — дорога в деревню, а не за рудой'); await spot('b'); await page.click('text=Взять ещё слиток');
    log(await G('G.step === 1 && G.ing.length === 1') && await page.evaluate(() => __game.ST.forge.dbg.F.k) === 'knife', 'после знакомства — слиток и нож в работе');
    await shot('village');
    await spot('b'); log(await page.evaluate(() => /Ждёт: нож/.test(document.querySelector('#pIn').textContent)), 'без ножа Брана ждёт'); await close();
    await make('knife', q); await spot('b'); await page.click('.pick .thing'); await talk('knife'); log(await tabs() === 'village,mine,smelt,forge' && await G('!G.ore.length && !G.ing.filter((x) => x.q !== .76).length'), 'после ножа открылись добыча и плавка, руды нет');
    await G('(G.ing.length = 0, 1)'); log(await G('G.step === 2 && G.coal === 3 && G.cruc === 1 && !G.things.length'), 'нож отдан, получены уголь и тигель');
    await spot('z'); await talk('axe1'); await make('axe', q); await spot('z'); await shot('give'); log(await drawn(), 'в окне «Отдать» нарисована сама вещь'); await page.click('.pick .thing'); await talk('axe2');
    const m1 = await G('G.money'); log(m1 === (q > .62 ? 20 : 10), `топор: ${m1} медяков`);
    await spot('b'); await talk('after'); await spot('u'); await talk('clea1'); await make('cleaver', q); await spot('u'); await page.click('.pick .thing'); await talk('clea2');
    const m2 = await G('G.money'); log(m2 - m1 === (q > .62 ? 24 : 12), `тесак: ${m2 - m1} медяков`);
    await spot('b'); await talk('end'); log(await G('G.step === 8 && G.read.length === 8'), 'глава до конца, все восемь разговоров в дневнике');
    // новинки приносят по одной; следующая — после новой вещи
    await spot('o'); log(await page.isHidden('#talk'), 'масло — только после молота'); await close();
    for (const [w, k] of [['b', 'ham'], ['z', 'slate'], ['o', 'oil'], ['o', 'thin'], ['u', 'sand'], ['z', 'snow'], ['o', 'coal'], ['u', 'scree']]) { await G('(G.made++, 1)'); await spot(w); await talk(k); log(await G(`G.up.${k} === 1`) && await page.isHidden('#talk'), 'новинка: ' + k); }
    // особенную вещь не отдать случайно, треснувшую не предлагают
    await make('knife', .97, { n: 'Стриж', h: .8, f: .4, w: .3 }); await make('knife', .3, { crack: 7 }); await spot('o'); await shot('sell');
    log(await page.evaluate(() => document.querySelectorAll('.own .own_').length === 2), 'треснувшую Осип берёт'); await page.click('.own .named'); await page.click('.sBtns .main'); log(await G('G.things.length === 2') && /Он один такой/.test(await page.textContent('.sTxt')), 'особенную с первого касания не продать'); await close(); await G('(G.things.length = 0, 1)');
    // лавка: купить, не уйти в минус, продать
    await spot('o'); await shot('shop'); await page.click('.ware[data-id=birch]'); await page.click('.sBtns .main'); log(await G(`G.money === ${m2 - 4} && G.coal === 4`), 'уголь куплен');
    await page.click('.ware[data-id=t_clay]'); log(await page.isDisabled('.sBtns .main') && /Не хватает: \d+ медяк/.test(await page.textContent('.sTxt')), 'на что не хватает — не купить, и видно, сколько ещё'); await close();
    await make('knife', .8); await spot('o'); await page.click('.sBtns .main'); log(await G(`G.money === ${m2 - 4 + 13} && !G.things.length && G.shelf.knife.n === 1`), 'нож продан Осипу: такого давно не было, дал больше'); log(await page.isVisible('text=/давно не было/'), 'и сказал почему'); await close();
    // пустой кошелёк: долг и возврат
    await page.evaluate(() => { const { G } = __game; G.money = G.coal = G.cruc = 0; for (const k in G.bag) G.bag[k] = 0; }); await spot('b'); await page.click('text=Мешок угля в долг'); await spot('b'); await page.click('text=Тигель в долг'); log(await G('G.debt === 14 && G.coal === 1 && G.cruc === 1'), 'без денег — уголь и тигель в долг');
    // заказ
    await spot('board'); await shot('board'); await close(); const o = await G('G.orders[0]'); await make(o.k, .95, { h: .8, f: .8, w: { light: .2, heavy: .8 }[o.t] || .5 }); await spot('board'); await page.click('.order .thing');
    log(await G(`G.done === 1 && G.debt === ${Math.max(0, 14 - o.pay)} && G.money === ${Math.max(0, o.pay - 14)} && G.orders.length === 1 && G.nail.order.length === 1`), `заказ сдан, ${o.pay} медяков, долг вычтен, новую записку принесут не сразу`); await close();
    // дневник
    await page.click('#acts .btn'); await shot('diary'); await page.click('#pIn .btn >> nth=0'); log((await page.textContent('#pIn')).includes('Дверь-то закрывай, не май месяц'), 'разговор можно перечитать'); await close();
    log(!errs.length, 'без ошибок ' + errs.slice(0, 3).join('; '));
    await ctx.close(); return { out, all: heard.join('\n') };
  }

  async function words() {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 720 }, serviceWorkers: 'block' }), s = JSON.parse(fs.readFileSync(path.join(__dirname, 'saves.json'), 'utf8')).find((x) => x['что'].startsWith('версия 18: прежние слова'))['данные'];
    await ctx.addInitScript((d) => { for (const k in d) localStorage.setItem('app-' + location.pathname.replace(/[^a-z0-9]+/gi, '-') + ':' + k, JSON.stringify(d[k])); }, s); const p = await ctx.newPage(); await p.goto(url); await p.waitForTimeout(250);
    const out = await p.evaluate(() => { const { G, Voice, flat } = __game, T = G.talk, said = (id, w, t) => flat(id).some((x) => x[0] === w && x[1] === t) && Voice.has(id, w, t); const now = T.log.every((x) => said('knife', x[0], x[1])) && said('knife', 'b', T.q[0][1]) && said('knife', 'b', T.q[1].then[0][1]);
      for (let i = 0; i < 3; i++) document.querySelector('#tFace').click(); const memo = document.querySelector('#tLog').innerText.includes('Поглядел бы сейчас на тебя отец'); const r = G.read[0].log; return [now && memo, r.slice(0, 9).every((x) => typeof x === 'number'), Array.isArray(r[9])]; });
    return { p, out };
  }
  async function legacy() { // у владельца игра уже шла: вещи на полке, сюжет ещё не начинался
    const out = [], ctx = await browser.newContext({ viewport: { width: 393, height: 720 }, serviceWorkers: 'block' });
    const s = JSON.parse(fs.readFileSync(path.join(__dirname, 'saves.json'), 'utf8')).find((x) => /^версия 4/.test(x['что']))['данные'];
    await ctx.addInitScript((d) => { if (!sessionStorage.x) { sessionStorage.x = 1; for (const k in d) localStorage.setItem('app-' + location.pathname.replace(/[^a-z0-9]+/gi, '-') + ':' + k, JSON.stringify(d[k])); } }, s);
    const page = await ctx.newPage(); await page.goto(url); await page.waitForTimeout(250);
    out.push([await page.evaluate((st) => __game.G.st === st && document.querySelector('#talk').hidden && document.querySelector('[data-st=village]').classList.contains('new'), s.game.st), 'прежняя игра: экран тот же, разговор сам не выскакивает, у деревни отметка']);
    await page.evaluate(() => { const { G } = __game; G.step = 8; for (let i = 0; i < 45; i++) G.things.unshift({ k: 'axe', m: 'iron', q: .5, s: '' }); __game.saveNow(); }); await page.reload(); await page.waitForTimeout(200);
    out.push([await page.evaluate(() => { const { G, ST } = __game; const k = G.things.filter((t) => t.keep).length; return k === 1 && G.coal === 2 && G.cruc === 1; }), 'прежняя вещь на полке, помечена как своя; уголь и тигель есть']);
    const p = await page.evaluate(() => { const { V, ST, go } = __game; go('village'); const s = ST.village.dbg.SPOTS.find((k) => k.id === 'o'); return [V.cx + s.x * V.s, V.cy + (s.y - 20) * V.s]; }); await page.mouse.click(...p); await page.waitForTimeout(80);
    out.push([(await page.textContent('#pIn')).includes('Продолжить как есть') && await page.evaluate(() => __game.G.things.length === 46), 'прежней игре предлагают чистое начало, ничего не стирая']); await page.screenshot({ path: path.join(WORK, 's-offer.png') });
    await page.click('text=Продолжить как есть'); await page.mouse.click(...p); await page.waitForTimeout(80);
    out.push([await page.evaluate(() => document.querySelectorAll('.own .own_').length === 45 && document.querySelector('.ware[data-id=k_knife] .cnt').hidden), 'прежние вещи Осипу не предлагаются']);
    // начать с начала: из настроек, с подтверждением
    await page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.querySelector('[data-theme-set=dark]').click(); }); await page.click('#bSet'); await page.click('#bAnew'); await page.screenshot({ path: path.join(WORK, 's-anew.png') });
    await page.click('text=Оставить как есть'); out.push([await page.evaluate(() => __game.G.things.length === 46), 'передумали — всё на месте']);
    await page.click('#bSet'); await page.click('#bAnew'); await page.click('#pIn .btn:text-is("Начать с начала")'); await page.waitForTimeout(80);
    const clean = () => page.evaluate(() => { const { G, ST } = __game; return ![G.ore, G.ing, G.things, G.read, G.orders, G.band].some((x) => x.length) && !G.money && !G.coal && !G.cruc && !G.made && !G.step && !Object.keys(G.up).length && ST.forge.idle() && !ST.smelt.dbg.W.on && G.talk.id === 'meet' && document.documentElement.dataset.theme === 'dark'; });
    out.push([await clean(), 'начали с начала: пусто всё, знакомство с Браной, свет остался как был']); await page.reload(); await page.waitForTimeout(200); out.push([await clean(), 'и после перезапуска так же']);
    await ctx.close(); return { out };
  }

  const [a, b, c] = await Promise.all([
    play('a', ['У вас свет горел. Я и зашёл.', 'Отцовский. Он был кузнецом.', 'А что у вас с рукой?', 'А вторая лежанка чья?', 'Я бы сделал ещё один, получше.', 'Сколько заплатите?', 'Сделаю хороший.', 'Вы Веслава хорошо знали?', 'Вы давно знаете Брану?', 'Что за столб на перевале?', 'Сделаю добрый тесак.', 'Я бы попробовал.'], .7),
    play('b', ['Простите. Перевал замело, мне бы переночевать.', 'Теперь мой.', 'Я могу отработать ночлег.', 'Что дальше?', 'Сделаю, как получится. Я только учусь.', 'Пойду расскажу Бране.', 'А если выйдет плохой?', 'Я и ножи пока с трудом делаю.'], .3, true),
    legacy()]);
  for (const r of [a, b, c]) r.out.forEach(([k, w]) => ok(k, w));
  { // дневник и незаконченный разговор из версии 18: те же реплики, но нынешними словами
    const { p: page, out } = await words(); ok(out[0] && out[1] && out[2], 'прежний дневник и разговор — новыми словами, с голосом ' + JSON.stringify(out)); await page.close(); }
  const mem = { 'Поглядел бы сейчас на тебя отец': [1, 0], 'Ты про молот в первый вечер сказал': [0, 1], 'Обещал ты хороший, и вышел хороший': [1, 0], 'Зато не обманул': [0, 1], 'парень честный': [0, 1], 'ты ей сказал, что на свет': [1, 0], 'Про взгляд я тебя честно предупреждала': [0, 1], 'Ты вот про колокол спрашивал': [1, 0], 'ты сказал, что на свет зашёл': [1, 0], 'Ты ведь просился переночевать': [0, 1], 'сказал, что вы меня не похвалите': [0, 1], 'Ты вроде хотел второй нож': [1, 0] };
  const low = (t) => t.toLowerCase(), miss = Object.entries(mem).filter(([t, [x, y]]) => low(a.all).includes(low(t)) !== !!x || low(b.all).includes(low(t)) !== !!y).map((e) => e[0]);
  ok(!miss.length, 'сказанное вспоминают, и только то, что было сказано' + (miss.length ? ' — не так: ' + miss.join('; ') : ''));
  await browser.close(); server.close(); console.log(fails ? `\nНе прошло: ${fails}` : '\nПройдено'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
