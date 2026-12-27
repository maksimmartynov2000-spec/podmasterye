// Глава 2 подряд, с пустыми банками: сбор, подготовка, опыты, варка, просьбы — всё, что нужно, добывается касаниями. Застрять негде.
// Запуск: node tools/alch.js
const { chromium } = require('playwright'), path = require('path'), hands = require('./hands');
let fails = 0; const ok = (c, w) => { console.log((c ? '  ✓ ' : '  ✗ ') + w); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [], url = 'file://' + path.resolve(__dirname, '../index.html');
  const run = async (mode) => {
    const c = await b.newContext({ viewport: { width: 393, height: 720 }, hasTouch: true, serviceWorkers: 'block' }), p = await c.newPage(); p.on('pageerror', (e) => errs.push(String(e.stack).slice(0, 300))); await p.goto(url); await p.waitForTimeout(200); for (const f of [hands, hands.herbs, hands.prep, hands.exp, hands.brew]) await p.evaluate(f);
    const r = await p.evaluate((mode) => {
      const { G, ST, go, STEPS, HERBS, MIX, BREW, brew, herb, mixed, board } = __game, $ = (s) => document.querySelector(s), prep = (k) => G.alch.prep[k] || { n: 0 }, shut = () => document.querySelectorAll('dialog[open]').forEach((d) => d.close()), n = { поляна: 0, подготовка: 0, опыт: 0, котёл: 0, другое: 0 }, log = []; let last = 0;
      G.talk = null; $('#talk').hidden = true; Object.assign(G, { step: 17, unl: 999, money: 0 }); G.fl.savva = 'box'; G.bell = { t: 1, air: 0, seam: 0, crack: 0, w: 'home' }; go('village');
      const talk = () => { for (let i = 0; i < 150 && !$('#talk').hidden; i++) { const o = document.querySelectorAll('#tOpts .btn'); if (o.length) o[0].click(); else $('#tFace').click(); } };
      const visit = (w) => { shut(); if (w === 'a') { go('lab'); const [x, y] = ST.lab.dbg.SAV; B.tap(x, y - 40); } else { go('village'); const s = ST.village.dbg.SPOTS.find((k) => k.id === w); B.tap(s.x, s.y - 14); } B.wait(.1); talk(); shut(); };
      const pick = () => { go('glade'); B.wait(.2); if (ST.glade.dbg.done()) { const a = ST.glade.acts()[0]; if (/Дальше/.test(a.label)) a.fn(); else { G.deeds++; n.другое++; go('glade'); } } B.glade(mode); n.поляна++; };
      const make = (k, need) => { let i = 0; while (prep(k).n < need && i++ < 12) { if (!herb(k).n || (k === 'resin' && herb(k).n < 1)) { pick(); continue; } B.job(k, mode); n.подготовка++; } }, cook = (k) => { for (const x of BREW[k].of) make(x, BREW[k].of.filter((y) => y === x).length); B.cook(k, mode); n.котёл++; };
      const test = (k) => { let i = 0; const [a, c] = k.split('+'); while (!mixed(k) && i++ < 10) { make(a, 1); make(c, 1); B.mix(a, c, i > 1 || mode === 'careful' ? 'careful' : 'rough'); n.опыт++; shut(); } };
      let guard = 0; const t0 = B.t, T0 = Date.now(); while (G.step < 29 && guard++ < 260) { if (Date.now() - T0 > 70000) { log.push(['время вышло на шаге', G.step]); break; }
        const s = STEPS[G.step]; if (G.step !== last) { log.push([G.step, Math.round((B.t - t0) / 60)]); last = G.step; }
        if (!s.need || s.need()) { visit(s.who); continue; }
        if (G.step === 18 || G.step === 19) pick(); else if (G.step === 20) for (const k of ['leaf', 'bloom', 'root', 'salt']) make(k, 2); else if (G.step === 21) make('resin', 2); else if (G.step === 22 || G.step === 25) pick(); else if (G.step === 23) test(Object.keys(MIX).filter((k) => !mixed(k))[2]); else if (G.step === 24) test('leaf+bloom'); else if (G.step === 26 || G.step === 27) cook('balm');
        else { shut(); board(); const give = [...document.querySelectorAll('#pIn .btn')].find((x) => /^Отдать, /.test(x.textContent)); if (give) { give.click(); shut(); continue; } const names = [...document.querySelectorAll('#pIn .order .muted')].map((x) => Object.keys(BREW).find((k) => x.textContent.startsWith(BREW[k].name + '.'))).filter(Boolean), k = names.find((x) => mixed(BREW[x].key)); shut(); if (k) cook(k); else if (names.length) test(BREW[names[0]].key); }
      }
      return { step: G.step, min: Math.round((B.t - t0) / 60), n, log, money: G.money, know: Object.keys(G.alch.know).length };
    }, mode); console.log(`  · ${mode}: ${r.min} минут чистой работы, ${JSON.stringify(r.n)}, свойств ${r.know}, медяков ${r.money}; шаги по минутам ${r.log.map((x) => x.join(':')).join(' ')}`); ok(r.step === 29, `${mode}: глава пройдена до конца`); await c.close();
  };
  await Promise.all(['careful', 'rough'].map((m) => run(m).catch((e) => ok(false, String(e.stack).slice(0, 400))))); ok(!errs.length, 'без ошибок ' + errs.slice(0, 2).join('; ')); await b.close(); console.log(fails ? `\nНе прошло: ${fails}` : 'Пройдено'); process.exit(fails ? 1 : 0);
})();
