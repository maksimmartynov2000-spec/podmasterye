// Прохождение игры касаниями: добыча → плавка → ковка → вещь на полке; времена, сохранение посреди дела, снимки в .work/.
// Запуск: node tools/play.js [сколько раз]   (время игры ускорено)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), WORK = path.join(ROOT, '.work');
const runs = Number(process.argv[2]) || 1;
let fails = 0;
const ok = (c, w) => { console.log((c ? '  ✓ ' : '  ✗ ') + w); if (!c) fails++; };
(async () => {
  fs.mkdirSync(WORK, { recursive: true });
  const server = http.createServer((q, r) => { const f = q.url.split('?')[0].slice(1) || 'index.html', p = path.join(ROOT, f); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.png') ? 'image/png' : 'text/html; charset=utf-8' }); r.end(fs.readFileSync(p)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 393, height: 720 }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block' });
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForTimeout(300);
  // сюжет проверяет tools/story.js; здесь — только процессы, припасов вдоволь
  await page.evaluate(() => { const { G, go } = __game; G.talk = null; document.querySelector('#talk').hidden = true; G.step = 8; G.coal = G.cruc = 999; go('mine'); });
  // игру ведём сами: время идёт шагами по 1/60 с, касания — настоящие события
  await page.evaluate(() => {
    const cv = document.querySelector('#cv'), { V, step, ST, G } = window.__game;
    window.raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
    const ev = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: V.cx + x * V.s, clientY: V.cy + y * V.s, bubbles: true }));
    const B = window.B = { t: 0, wait(s) { for (let i = 0; i < s * 60; i++) { step(1 / 60); B.t += 1 / 60; } }, down: (x, y) => ev('pointerdown', x, y), up: () => ev('pointerup', 0, 0), tap(x, y) { B.down(x, y); B.wait(.05); B.up(); } };
    // careful — у руды только зубилом; rough — одной киркой
    B.mine = (max, mode = 'careful') => {
      const m = ST.mine; let n = 0; const tool = (k) => { if (m.dbg.M.tool !== k) { B.tap(m.dbg.TOOLS[k].x, m.dbg.TOOLS[k].y); B.wait(.4); } };
      while (!m.dbg.M.done && n < max) {
        if (m.dbg.fSeen()) { const [x, y] = m.dbg.fAt(); B.tap(m.dbg.CX + x, m.dbg.CY + y); document.querySelectorAll('dialog[open]').forEach((d) => d.close()); B.wait(.3); n++; continue; } // находка
        const { C, CX, CY, crust, cut } = m.dbg, o = C.filter((c) => c.ore && !c.gone).sort((a, b) => crust(a) - crust(b))[0]; if (!o) { const a = m.acts().find((a) => a.label === 'Оставить'); if (a) { a.fn(); B.wait(1); } break; }
        let x = o.x, y = o.y;
        if (mode === 'careful') {
          if (crust(o) > 1.05) tool('pick'); else { tool('chisel'); if (!crust(o)) { const k = o.edges.findIndex((e, i) => cut(o, i) < 1), p = o.edges[k].p; x = (p[0][0] + p[3][0]) / 2; y = (p[0][1] + p[3][1]) / 2; } }
        } else { tool('pick'); if (!crust(o)) { const t = o.nb.map((k) => C[k]).filter((c) => !c.gone && !c.ore).sort((a, b) => (a.max - a.dmg) - (b.max - b.dmg))[0] || o; x = t.x; y = t.y; } }
        B.tap(CX + x, CY + y); B.wait(.33); n++;
      }
      return n;
    };
    B.move = (x, y) => ev('pointermove', x, y);
    B.skim = () => { const w = ST.smelt.dbg, y = w.surf; B.down(-85, y); for (let x = -85; x <= 105; x += 12) { B.move(x, y); B.wait(.025); } B.up(); };
    // как плавить: early — разлить сразу, edge — держать на грани до трещин, greedy — пока тигель не лопнет, lazy — сразу и со шлаком
    B.melt = (mode = 'edge') => {
      let n = 0; B.wearAt = 0;
      while (ST.smelt.dbg.W.ph === 'melt' && n++ < 900) {
        const d = ST.smelt.dbg, w = d.W; if (w.broke) { B.wait(.1); continue; } B.wearAt = w.wear;
        if (w.melt >= 1 && (mode === 'early' || mode === 'lazy' || (mode === 'edge' && (w.wear > .6 || d.pure > .9))) && (mode === 'lazy' || !w.slag.length)) { B.pureAt = d.pure; B.tap(d.POUR.x, d.POUR.y); break; }
        if (mode !== 'lazy' && w.slag.length >= (w.melt >= 1 && mode === 'early' ? 1 : 2)) { B.skim(); continue; }
        if (w.T < (w.melt >= 1 && mode !== 'early' ? .81 : .69)) { B.down(0, 180); B.wait(.3); B.up(); B.wait(.4); } else B.wait(.08);
      }
      return n;
    };
    B.pour = () => { let n = 0; while (ST.smelt.dbg.W.ph === 'pour' && n++ < 4000) { const w = ST.smelt.dbg.W; if (w.fill < .84) { if (!B.h) { B.down(0, 0); B.h = 1; } } else if (B.h) { B.up(); B.h = 0; } if (w.fill >= .84 && w.fill < .9 && !ST.smelt.dbg.flow) { B.down(0, 0); for (let i = 0; i < 200 && !ST.smelt.dbg.flow; i++) B.wait(.02); B.wait(.1); B.up(); B.wait(.8); } B.wait(.03); } if (B.h) B.up(); B.h = 0; };
    B.heat = (to) => { B.down(0, -190); let n = 0; while (ST.forge.dbg.F.T < to && n++ < 600) B.wait(.02); B.up(); B.wait(.35); return n; };
    B.forge = (max) => {
      let n = 0, heats = 0, worst = 0;
      while (!(ST.forge.dbg.cover > .92) && n < max) {
        const f = ST.forge.dbg; if (f.F.T < .52) { B.heat(.92); heats++; continue; }
        // бить туда, где лишний металл ближе всего к пустому месту контура
        const need = [], extra = []; for (let i = 0; i < f.t.length; i += 3) { const x = i % f.GW, y = i / f.GW | 0; if (f.mask[i] > .5 && f.t[i] < .45) need.push([x, y]); else if (f.t[i] > (f.mask[i] > .5 ? 1.12 : .4)) extra.push([x, y, f.t[i]]); }
        if (!need.length || !extra.length) break;
        let b = null, bd = 1e9; for (const e of extra) for (let j = 0; j < need.length; j += 4) { const d = Math.hypot(e[0] - need[j][0], e[1] - need[j][1]) - e[2] * 4 + Math.random() * 3; if (d < bd) { bd = d; b = e; } }
        worst = Math.max(worst, f.over);
        B.tap((b[0] + .5 - f.GW / 2) * f.CELL, (b[1] + .5 - f.GH / 2) * f.CELL); B.wait(.38); n++;
      }
      B.worst = worst;
      return [n, heats, +ST.forge.dbg.cover.toFixed(3), +ST.forge.dbg.over.toFixed(3)];
    };
  });
  const run = (f, a) => page.evaluate(`(() => { const t0 = B.t, r = B.${f}(${a === undefined ? '' : a}); __game.draw(); return { r, sec: +(B.t - t0).toFixed(1) }; })()`);
  const st = (k) => page.evaluate((k) => { __game.go(k); B.wait(.1); __game.draw(); }, k);
  const shot = (n) => page.screenshot({ path: path.join(WORK, n + '.png') });
  const D = (e) => page.evaluate(e);
  await shot('p0-start');
  for (let i = 1; i <= runs; i++) {
    console.log(`Прохождение ${i}:`);
    await st('mine'); const a = await run('mine', 9); if (i === 1) await shot('p1-mine');
    const b = await run('mine', 300); await D('B.wait(1); __game.draw()'); if (i === 1) await shot('p2-mined');
    if (i === 1) await D('while (__game.G.ore.length < 4) __game.G.ore.push({ m: "iron", q: .9 })');
    let ore = await D('__game.G.ore.length');
    ok(ore >= 4, `добыча: ${a.r + b.r} ударов, ${(a.sec + b.sec).toFixed(1)} с, руды ${ore}`);
    if (i === 1) { const was = await D('(__game.saveNow(), JSON.stringify(Object.entries(localStorage)))'); ok(/"seed/.test(was.replace(/\\/g, '')), 'добыча записана на устройство'); }
    await st('smelt');
    if (i === 1) { await shot('p3-smelt0'); await D('for (let i = 0; i < 9; i++) { B.down(0,180); B.wait(.3); B.up(); B.wait(.4); } __game.draw()'); await shot('p4-smelt'); }
    if (i === 1) { await D('while (__game.ST.smelt.dbg.W.slag.length < 3) { B.down(0,180); B.wait(.3); B.up(); B.wait(.45); } __game.draw()'); await shot('p4b-slag'); }
    const m = await run('melt', "'edge'"); ok(await D('__game.ST.smelt.dbg.W.ph') === 'pour', `плавка на грани: ${m.sec} с, чистота ${await D('+(B.pureAt || 0).toFixed(2)')}, износ тигля ${await D('+B.wearAt.toFixed(2)')}, лопнул: ${await D('!!__game.ST.smelt.dbg.W.broke')}`);
    await D('B.wait(1)'); if (i === 1) { await D('B.down(0,0); B.wait(1.6); __game.draw()'); await shot('p5-pour'); await D('B.up()'); }
    const p = await run('pour'); const w = await D('(({fill, spill, ph}) => ({fill, spill, ph}))(__game.ST.smelt.dbg.W)'); await D('B.wait(3); __game.draw()'); if (i === 1) await shot('p6-ingot');
    ok(await D('__game.G.ing.length') === 1, `разливка: ${p.sec} с, налито ${w.fill.toFixed(2)}, пролито ${w.spill.toFixed(2)}, качество ${await D('__game.G.ing[0].q')}`);
    await D('__game.ST.smelt.acts()[1].fn()');
    await st('forge'); if (i === 1) await shot('p7-forge0');
    await run('heat', .92); if (i === 1) { await run('forge', 10); await shot('p8-forge'); }
    if (i === 1) { // свернули посреди ковки и открыли заново
      const before = await D('__game.saveNow(), [__game.ST.forge.dbg.cover.toFixed(2), __game.ST.forge.dbg.F.hits].join()');
      const p2 = await ctx.newPage(); await p2.goto(page.url()); await p2.waitForTimeout(200);
      const after = await p2.evaluate('[__game.ST.forge.dbg.cover.toFixed(2), __game.ST.forge.dbg.F.hits].join()'); await p2.close();
      ok(before === after, `открыли заново посреди ковки — заготовка та же (${before} / ${after})`);
    }
    const f = await run('forge', 200), kind = await D('__game.ST.forge.dbg.F.k');
    ok(f.r[2] >= .9, `ковка (${kind}): ударов ${f.r[0]}, нагревов ${f.r[1]}, контур ${f.r[2]}, лишнее ${f.r[3]} (в худший миг ${await D('+B.worst.toFixed(3)')}), ${f.sec} с`);
    if (i === 1) await shot('p9-forged');
    await run('heat', .84); await D('for (let i = 0; i < 400 && __game.ST.forge.dbg.F.T > .72; i++) B.wait(.02); B.down(0,190); B.wait(.8); __game.draw()'); if (i === 1) await shot('p10-quench');
    await D('B.up(); B.wait(1.5); __game.draw()'); await page.waitForTimeout(80);
    ok(await page.isVisible('#dRes'), 'вещь: ' + (await page.textContent('#res h2')) + ', ' + (await page.textContent('#res p')) + ', ' + await D('__game.G.things[0].q')); await shot('thing-' + kind);
    await D("document.querySelector('#dRes').close(); __game.ST.mine.dbg.M.done && __game.go('mine'), __game.ST.mine.step(1), __game.ST.mine.acts().find((a) => a.label === 'Новая глыба').fn(); B.wait(1)");
  }
  // инструменты в добыче: зубило сберегает руду, одна кирка — быстрее, но колет
  const dig = {};
  for (const mode of ['careful', 'rough']) dig[mode] = await page.evaluate((mode) => {
    const { G, ST, go } = __game; let sec = 0, got = 0, lost = 0, q = 0, n = 0; go('mine');
    for (let i = 0; i < 12; i++) { ST.mine.load(null); if (ST.mine.dbg.M.done) continue; G.ore = []; const t = B.t; n += B.mine(400, mode); sec += B.t - t; B.wait(1.2); got += G.ore.length; lost += ST.mine.dbg.M.lost; q += G.ore.reduce((a, o) => a + o.q, 0); }
    return { sec: sec / 12, hits: n / 12, got: got / 12, lost: lost / 12, q: q / Math.max(1, got) };
  }, mode);
  for (const k in dig) console.log(`  · добыча ${k}: ${dig[k].sec.toFixed(0)} с, ударов ${dig[k].hits.toFixed(0)}, цело ${dig[k].got.toFixed(1)}, расколото ${dig[k].lost.toFixed(1)}, чистота ${dig[k].q.toFixed(2)}`);
  ok(dig.careful.lost < .3 && dig.rough.lost > .8 && dig.careful.q > dig.rough.q + .05 && dig.rough.sec < dig.careful.sec, 'зубилом дольше, но целее; одной киркой быстрее, но руда гибнет');
  await page.evaluate(() => { const { G, ST } = __game; G.ore = []; G.seen.chisel = G.seen.carve = 1; ST.mine.load(null); B.mine(26); __game.draw(); }); await shot('p20-chisel');
  await page.evaluate(() => { const { ST } = __game; B.tap(ST.mine.dbg.TOOLS.pick.x, 194); const o = ST.mine.dbg.C.find((c) => c.ore && !c.gone && !ST.mine.dbg.crust(c)) || ST.mine.dbg.C.find((c) => c.ore && !c.gone); for (let i = 0; i < 9 && !o.gone; i++) { const s = ST.mine.dbg.solid(o); if (s < .6) break; B.tap(o.x, o.y + ST.mine.dbg.CY); B.wait(.35); } B.tap(o.x - 60, o.y + ST.mine.dbg.CY - 40); __game.draw(); }); await shot('p21-crack');
  // слиток задаёт потолок: одна и та же безупречная ковка из разных слитков
  const made = await page.evaluate(() => {
    const { G, ST, go } = __game, out = []; go('forge');
    for (const q of [.55, .7, .85, .95]) { G.ing = [{ m: 'iron', q }]; B.down(0, -190); B.wait(.1); B.up(); const d = ST.forge.dbg; d.t.set(d.mask); B.tap(-170, 100); B.heat(.92); d.t.set(d.mask); B.wait(.1); B.tap(0, 0); d.t.set(d.mask); while (ST.forge.dbg.F.T > .72) B.wait(.02); B.down(0, 190); B.wait(2.4); B.up(); out.push([G.things[0].q, document.querySelector('#res p').textContent, document.querySelectorAll('#res p')[1].textContent]); document.querySelector('#dRes').close(); }
    return out;
  });
  made.forEach((m) => console.log('  · ' + m.join(' — ')));
  ok(!/мастер|отлич/.test(made[0][1] + made[1][1]) && /мастерская/.test(made[2][1]) && /мастерская/.test(made[3][1]), 'мастерская работа — только из чистого слитка');
  // выбор в плавке: поспешить, рискнуть, перетянуть — качество должно расти с риском и падать, если тигель лопнул
  const got = {};
  for (const mode of ['lazy', 'early', 'edge', 'greedy']) {
    got[mode] = [];
    for (let i = 0; i < 6; i++) got[mode].push(await page.evaluate((mode) => {
      const { G, ST, go } = __game; G.ore = Array.from({ length: 4 }, () => ({ m: 'iron', q: .9 })); G.ing = []; go('smelt'); const t = B.t; B.melt(mode); B.wait(1); if (mode === 'greedy') __game.draw(); const s = B.t - t; B.pour(); B.wait(3);
      const r = { q: G.ing.length ? G.ing[0].q : -1, s, broke: !!ST.smelt.dbg.W.broke }; ST.smelt.acts()[1].fn(); return r;
    }, mode));
    const l = got[mode]; got[mode] = l.reduce((a, b) => a + b.q, 0) / l.length; ok(l.every((x) => x.q > 0), `плавка ${mode}: качество ${l.map((x) => x.q.toFixed(2) + (x.broke ? ' лопнул' : '')).join(', ')}; ${(l.reduce((a, b) => a + b.s, 0) / l.length).toFixed(0)} с`);
  }
  ok(got.edge > got.early && got.early > got.lazy && got.lazy > got.greedy, 'на грани лучше, чем сразу; лопнувший тигель — хуже всего');
  await page.evaluate(() => { const { G, go, ST } = __game; G.ore = Array.from({ length: 8 }, () => ({ m: 'iron', q: .9 })); go('smelt'); let n = 0; while (ST.smelt.dbg.W.wear < .75 && n++ < 400) { if (ST.smelt.dbg.W.slag.length > 3) B.skim(); if (ST.smelt.dbg.W.T < .82) { B.down(0, 180); B.wait(.3); B.up(); B.wait(.35); } else B.wait(.05); } __game.draw(); });
  await shot('p16-cracks');
  await page.evaluate(() => { const { ST } = __game; const y = ST.smelt.dbg.surf; B.down(-85, y); for (let x = -85; x < 20; x += 12) { B.move(x, y - 6); B.wait(.02); } __game.draw(); }); await shot('p17-skim');
  ok(await page.evaluate(() => { const cv = document.querySelector('#cv'), { V, ST } = __game, e = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 9, clientX: V.cx + x * V.s, clientY: V.cy + y * V.s })); const T = ST.smelt.dbg.W.T; e('pointerdown', 0, 180); B.wait(.3); e('pointerup', 0, 180); const up = ST.smelt.dbg.W.T > T; B.up(); return up; }), 'две руки: одна снимает шлак, другая качает');
  await page.evaluate(() => { let n = 0; while (!__game.ST.smelt.dbg.W.broke && n++ < 300) { B.down(0, 180); B.wait(.3); B.up(); B.wait(.35); } B.wait(.5); __game.draw(); }); await shot('p18-broke');
  await D("B.wait(3); B.pour(); B.wait(3); __game.draw()"); await shot('p19-bad');
  await D("__game.ST.smelt.acts()[1].fn(); __game.G.ing = []");
  // ковка наугад: металл должен сам вылезти за контур, а удары по краю — загнать его обратно
  await D("__game.G.ing.push({ m: 'iron', q: .9 }); __game.go('forge'); while (__game.ST.forge.dbg.F.k !== 'spear') __game.ST.forge.acts()[0].fn(); B.heat(.92)");
  const over = await page.evaluate(() => {
    const f = () => ST_.dbg, ST_ = __game.ST.forge, hit = (k) => { if (f().F.T < .6) B.heat(.92); B.tap((k % f().GW + .5 - f().GW / 2) * f().CELL, ((k / f().GW | 0) + .5 - f().GH / 2) * f().CELL); B.wait(.3); };
    const pick = (ok) => { const a = []; f().t.forEach((v, k) => { if (ok(v, f().mask[k])) a.push(k); }); return a[Math.random() * a.length | 0]; };
    for (let i = 0; i < 45; i++) hit(pick((v) => v > .8));
    const a = f().over; __game.draw();
    return a;
  });
  await shot('p13-over');
  const back = await page.evaluate(() => { const F = () => __game.ST.forge.dbg; for (let i = 0; i < 25; i++) { const a = []; F().t.forEach((v, k) => { if (v > .45 && F().mask[k] < .3) a.push(k); }); if (!a.length) break; if (F().F.T < .6) B.heat(.92); const k = a[Math.random() * a.length | 0]; B.tap((k % F().GW + .5 - F().GW / 2) * F().CELL, ((k / F().GW | 0) + .5 - F().GH / 2) * F().CELL); B.wait(.3); } __game.draw(); return F().over; });
  await shot('p14-tuck');
  ok(over > .08 && back < over * .6, `ковка наугад: за контуром ${over.toFixed(3)}, подбили край — ${back.toFixed(3)}`);
  await D("__game.G.ing.length = 0; __game.G.ore.length = 0; __game.go('smelt')");
  // iPhone сообщает отступ под нижнюю полоску уже после запуска: кнопки не должны заехать под панель
  await D("document.querySelector('#nav').style.paddingBottom = '40px'"); await page.waitForTimeout(150);
  const gap = await D("document.querySelector('#nav').getBoundingClientRect().top - document.querySelector('#acts .btn').getBoundingClientRect().bottom");
  const land = await D("__game.V.cy + __game.V.land * __game.V.s - document.querySelector('#nav').getBoundingClientRect().top");
  ok(gap >= 10 && Math.abs(land) < 1, `панель выросла после запуска — кнопки над ней (${gap.toFixed(0)} px), поле подвинулось`);
  await shot('p15-acts'); await D("document.querySelector('#nav').style.paddingBottom = ''");
  await page.click('#bShelf'); await page.waitForTimeout(100); await shot('p11-shelf'); await D("document.querySelector('#dShelf').close()");
  await page.click('#bSet'); await page.waitForTimeout(100); await shot('p12-set');
  ok(!errs.length, 'без ошибок ' + errs.slice(0, 3).join('; '));
  await browser.close(); server.close(); console.log(fails ? `\nНе прошло: ${fails}` : '\nПройдено'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
