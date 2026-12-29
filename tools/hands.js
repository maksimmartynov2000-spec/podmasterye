// «Руки» для проверок: касания в игре, добыча, плавка и ковка. Выполняется в странице: await page.evaluate(require('./hands')).
// Игру ведём сами: время идёт шагами по 1/60 с, касания — настоящие события.
module.exports = () => {
  const cv = document.querySelector('#cv'), { V, step, ST, G } = window.__game;
  window.raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
  const ev = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: V.cx + x * V.s, clientY: V.cy + y * V.s, bubbles: true }));
  const B = window.B = { t: 0, wait(s) { for (let i = 0; i < s * 60; i++) { step(1 / 60); B.t += 1 / 60; } }, down: (x, y) => ev('pointerdown', x, y), up: () => ev('pointerup', 0, 0), tap(x, y) { B.down(x, y); B.wait(.05); B.up(); } };
  // careful — у руды только зубилом; rough — одной киркой
  B.mine = (max, mode = 'careful') => {
    const m = ST.mine; let n = 0; const tool = (k) => { if (m.dbg.M.tool !== k) { B.tap(m.dbg.TOOLS[k].x, m.dbg.TOOLS[k].y); B.wait(.4); } };
    while (!m.dbg.M.done && n < max) {
      if (m.dbg.fSeen()) { const [x, y] = m.dbg.fAt(); B.tap(m.dbg.CX + x, m.dbg.CY + y); document.querySelectorAll('dialog[open]').forEach((d) => d.close()); B.wait(.3); n++; continue; } // находка
      if (m.dbg.M.lv && m.dbg.M.prop && m.dbg.M.roof < .5) { B.tap(0, -200); B.wait(.3); }
      const { C, CX, CY, crust, cut } = m.dbg, o = C.filter((c) => c.ore && !c.gone).sort((a, b) => crust(a) - crust(b))[0]; if (!o) { const a = m.acts().find((a) => a.label === 'Оставить'); if (a) { a.fn(); B.wait(1); } break; }
      let x = o.x, y = o.y;
      if (mode === 'careful') {
        if (crust(o) > 1.05) tool('pick'); else { tool('chisel'); if (!crust(o)) { const k = o.edges.findIndex((e, i) => cut(o, i) < 1), p = o.edges[k].p; x = (p[0][0] + p[3][0]) / 2; y = (p[0][1] + p[3][1]) / 2; } }
      } else { tool('pick'); if (!crust(o)) { const t = o.nb.map((k) => C[k]).filter((c) => !c.gone && !c.ore).sort((a, b) => (a.max - a.dmg) - (b.max - b.dmg))[0] || o; x = t.x; y = t.y; } }
      B.tap(CX + x, CY + y); B.wait(.33); n++;
    }
    return n;
  };
  // торг (версия 41): careful — смотрит на человека и отпускает, когда тот затих и глядит прямо, с человеческим запозданием; число — всегда тянет до одного места, не глядя
  // лавка (версия 43): вкладка, карточка, кнопка внизу; вещь с именем просят подтвердить. Вернёт, вышло ли
  B.shop = (tab, id, w = 0) => { const $$ = (s) => [...document.querySelectorAll('dialog[open] ' + s)], l_ = $$('.tab_'), t = l_[tab === 'buy' ? 0 : l_.length - 1]; if (!t) return false; if (t.getAttribute('aria-pressed') !== 'true') t.click(); const c = $$('.ware').find((x) => x.dataset.id === id); if (!c) return false; if (c.getAttribute('aria-pressed') !== 'true') c.click(); const b = $$('.sBtns .btn')[w]; if (!b || b.disabled || b.hidden) return false; b.click(); if ($$('.sTxt.got').some((x) => /Он один такой|Имя тут не в цене/.test(x.textContent))) b.click(); return true; };
  B.wares = () => [...document.querySelectorAll('dialog[open] .ware')].map((x) => x.dataset.id);
  B.haggle = (mode = 'careful') => {
    const H = __game.Haggle, t0 = H.t, dt = 1 / 60, go = (s) => { for (let i = 0; i < s * 60 && H.t === t0; i++) H.step(dt); B.t += s; }; if (!t0) return ''; go(.4); H.down(); let x = 1, still = 0, stop = 0; const speed = .06 + Math.random() * .07, late = .18 + Math.random() * .22;
    for (let i = 0; i < 1200 && H.t === t0 && t0.st === 'pull'; i++) {
      if (typeof mode === 'number') { x = Math.min(mode, x + .5 * dt); if (x >= mode) stop = 1; }
      else { const quiet = !t0.m && t0.s > .45 && Math.abs(t0.gx) < .35; still = quiet ? still + dt : 0; if (still > late) stop = 1; else x += speed * dt; } // видно то же, что на экране: молчит, не двигается, смотрит прямо
      if (stop) { H.up(); break; } H.pull(x); H.step(dt); B.t += dt;
    }
    const w = t0.word; go(2); return w;
  };
  B.move = (x, y) => ev('pointermove', x, y);
  // вещь, выкованная точно по контуру: для проверок точила, лавки и рисунка
  B.thing = (k, o) => { const f = ST.forge, w = f.save(); f.load(null); f.want(k); const { mask: t, GW, GH } = f.dbg; let s = ''; for (let y = 0; y < GH; y += 2) for (let x = 0; x < GW; x += 2) { const i = y * GW + x; s += String.fromCharCode(40 + Math.min(80, Math.round((t[i] + t[i + 1] + t[i + GW] + t[i + GW + 1]) * 8))); } f.load(w); return { k, m: 'iron', q: .8, p: .85, h: .6, f: .5, w: .5, s, ...o }; };
  // точило (версия 44): careful — ловкая рука: видит только искры, поправляет наклон с запозданием и чуть дрожит; human — обычная: дрожит сильнее, замечает позже; even — держит одинаково по всей длине; steep, flat — криво; fast — раз туда и обратно; dry — не поливает; lazy — водит как попало
  B.whet = (how = 'careful', t) => {
    const w = __game.ST.whet, d = () => w.dbg, act = (s) => { const a = w.acts().find((x) => x.label === s); if (a) a.fn(); B.wait(.45); }; if (t) { G.up.whet = 1; __game.go('whet'); w.take(t); B.wait(.4); } const th = G.things.find((x) => d().W && x.u === d().W.u), t0 = B.t; let n = 0;
    const side = (s) => { const E = d().E(), px = E.len * d().Z, dir = -E.dir * (s ? -1 : 1), v0 = { steep: .85, flat: .05, lazy: Math.random() * .8 }[how]; let x = 0, y = 0, go = 1, seen = [], wob = Math.random() * 9, i = 0; B.down(0, 0);
      const to = (u, v) => { x += (u - d().W.pos) * px * dir; y -= (v - d().W.v) * 125; B.move(x, y); }; if (v0 !== undefined) to(d().W.pos, v0); else to(d().W.pos, .4); const turns = { fast: 1, lazy: 3, steep: 4, flat: 4 }[how] || 14; let k = 0;
      while (k < turns && i++ < 2400) { const W = d().W; if (!W) return; if (how !== 'dry' && W.wet < .28) { B.up(); B.wait(.15); B.tap(...d().PAIL); B.wait(.7); B.down(x, y); }
        seen.push(d().err); const hu = how === 'human', late = hu ? 26 : 15, e = seen.length > late ? seen[seen.length - late] : 0; let v = W.v + Math.sin(B.t * 5 + wob) * (hu ? .007 : .0022); if (['careful', 'human', 'dry', 'fast'].includes(how) && Math.abs(e) > (hu ? .11 : .07)) v -= Math.sign(e) * .3 / 60; const u = W.pos + go * (how === 'lazy' ? .9 : how === 'fast' ? .8 : .34) / 60; to(u, Math.max(0, Math.min(1, v))); B.wait(1 / 60);
        if (d().W && (d().W.pos >= .995 || d().W.pos <= .005) && Math.sign(d().W.pos - .5) === go) { go = -go; k++; if (['careful', 'human', 'even', 'dry'].includes(how) && d().sideOk(s)) break; } }
      B.up(); B.wait(.1); n += i; };
    side(0); act('Перевернуть'); if (how !== 'lazy' || Math.random() < .5) side(1); B.shot && B.shot(); act('Готово'); document.querySelectorAll('dialog[open]').forEach((x) => x.close()); return { ed: th.ed, v: __game.keen_(th), s: +(B.t - t0).toFixed(1), bl: th.bl ? 1 : 0 };
  };
  B.skim = () => { const w = ST.smelt.dbg, y = w.surf; B.down(-85, y); for (let x = -85; x <= 105; x += 12) { B.move(x, y); B.wait(.025); } B.up(); };
  // как плавить: early — разлить сразу, edge — держать на грани до трещин, greedy — пока тигель не лопнет, lazy — сразу и со шлаком
  B.melt = (mode = 'edge') => {
    let n = 0; B.wearAt = 0;
    while (ST.smelt.dbg.W.ph === 'melt' && n++ < 900) {
      const d = ST.smelt.dbg, w = d.W; if (w.broke) { B.wait(.1); continue; } B.wearAt = w.wear;
      if (w.melt >= 1 && (mode === 'early' || mode === 'lazy' || (mode === 'edge' && (w.wear > .6 || d.pure > .9))) && (mode === 'lazy' || !w.slag.length)) { B.pureAt = d.pure; B.tap(d.POUR.x, d.POUR.y); break; }
      if (mode !== 'lazy' && w.slag.length >= (w.melt >= 1 && mode === 'early' ? 1 : 2)) { B.skim(); continue; }
      if (w.T < (w.melt >= 1 && mode !== 'early' ? d.hi + .01 : d.lo + .07)) { B.down(0, 180); B.wait(.3); B.up(); B.wait(.4); } else B.wait(.08);
    }
    return n;
  };
  B.pour = (how = 'even') => { let n = 0; const d = () => ST.smelt.dbg; while (d().W.ph === 'pour' && n++ < 4000) { const w = d().W, hold = w.fill > .93 ? false : how === 'fast' ? true : how === 'thin' ? w.flow < .12 : w.flow < .46; if (hold !== !!B.h) { if (hold) B.down(0, 0); else B.up(); B.h = hold ? 1 : 0; } B.wait(.03); } if (B.h) B.up(); B.h = 0; };
  B.heat = (to) => { B.down(0, -190); let n = 0; while (ST.forge.dbg.F.T < to && n++ < 600) B.wait(.02); B.up(); B.wait(.35); return n; };
  // бронза: форма горячей, вода, потом холодной; careful — по всей длине, soft — сразу снять, rush — бить в одно место
  B.bronze = (kind, how = 'careful') => {
    const d = () => ST.forge.dbg, t0 = B.t, n0 = __game.G.made; ST.forge.load(null); ST.forge.want(kind); __game.go('forge'); B.heat(.8); d().t.set(d().mask); B.tap(0, 0); B.wait(.3); d().t.set(d().mask); B.tap(0, 0); B.wait(.3); const w = d().baths[0]; B.down(w.x, 190); B.wait(.6); B.up(); B.wait(.6); let n = 0;
    while (__game.G.made === n0 && n++ < 60) { const z = d().F.hz, i = z.indexOf(Math.min(...z)); if (how === 'careful' && z[i] >= .55) { ST.forge.acts()[0].fn(); break; } if (how === 'soft' && n > 1) { ST.forge.acts()[0].fn(); break; } B.tap(how === 'rush' ? 0 : (i - 1) * 62, 0); B.wait(.3); }
    B.wait(.4); document.querySelectorAll('dialog[open]').forEach((k) => k.close()); const x = kind === 'basin' && !(__game.G.things[0] && __game.G.things[0].k === kind && __game.G.things[0].crack) ? { q: __game.G.kit.taz, m: 'copper', k: kind } : __game.G.things[0]; return { q: x.q, h: x.h, f: x.f, crack: x.crack ? 1 : 0, n: x.n || '', m: x.m, k: x.k, hits: n, sec: +(B.t - t0).toFixed(0) };
  };
  B.forge = (max, goal = .92) => {
    let n = 0, heats = 0, worst = 0;
    while (!(ST.forge.dbg.cover > goal) && n < max) {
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
};
// поиск залежи: как в игре, касаниями; нужен готовый window.B
module.exports.seek = () => {
    const { G } = __game, B = window.B;
    B.seek = (mode, h) => { // искать жилу: по следу с проверкой черты; наугад; по первому попавшемуся рыжему следу
      if (h !== undefined) { G.hand = h; __game.ST.seek.load(null); __game.ST.seek.want('lime'); __game.go('seek'); } const d = () => __game.ST.seek.dbg, t0 = B.t, use = (k) => { if (d().W.tool !== k) { B.tap(d().TOOL[k][0], d().TOOL[k][1]); B.wait(.28); }; }; let n = 0;
      const pit = (x, y) => { use('spade'); for (let i = 0; i < 3 && !d().W.got; i++) { B.tap(x, y); B.wait(.28); } }, rub = (x, y) => { use('glove'); B.down(x, y); for (let i = 1; i <= 8; i++) { B.move(clamp_(x + (i % 2 ? 34 : -34), 170), y - i * 3); B.wait(.06); } B.up(); B.wait(.12); }, clamp_ = (v, m) => Math.max(-m, Math.min(m, v));
      if (mode === 'blind') { while (!d().W.got && n++ < 40) pit(Math.random() * 300 - 150, Math.random() * 200 - 130); }
      else { let miss = 0; const skip = {}; while (!d().W.got && n++ < 240) { const W = d().W, seen = W.st.filter((s) => s.t && d().clear(s.x, s.y) && !(mode === 'trail' && s.t === 2 && (s.c || skip[W.st.indexOf(s)] > 3))), s = seen.sort((a, b) => a.y - b.y)[mode === 'greedy' ? 0 : 0]; if (!s) { rub(Math.random() * 300 - 150, 120); continue; } if (mode === 'trail' && !s.c) { const k = W.st.indexOf(s); skip[k] = (skip[k] || 0) + 1; use('glove'); B.tap(s.x, s.y); B.wait(.28); if (s.t === 2) continue; }
        if (s.y !== B.last || miss < 3) { miss = s.y === B.last ? miss + 1 : 0; B.last = s.y; rub(clamp_(s.x + [0, -40, 40, 0][miss], 165), Math.max(-150, s.y - 14)); continue; } pit(s.x + (Math.random() - .5) * 16, Math.max(-160, s.y - 10)); miss = 0; B.last = null; if (!d().W.got && mode === 'greedy') s.t = 9; } }
      B.wait(.5); const W = d().W; return { got: W.got, day: W.day, miss: W.miss, sec: B.t - t0, d: W.got ? Math.hypot(W.got.x - W.v[0], W.got.y - W.v[1]) : 999 }; };
};
// травы (глава 2): careful — как учил Савва, rough — хватать и рвать
module.exports.herbs = () => {
  const { ST } = __game, B = window.B, d = () => ST.glade.dbg, line = (pts, w) => { B.down(...pts[0]); for (const p of pts.slice(1)) { B.move(...p); B.wait(w); } B.up(); };
  B.glade = (mode = 'careful') => {
    const t0 = B.t, ok = mode === 'careful'; let n = 0;
    while (!d().done() && n++ < 1800) {
      const W = d().W, p = W.p.find((k) => !k.end);
      if (!p) { let h = 0, k = 0; while (W.resin.left > 0 && k++ < 3000) { const q = d().drops[0], x = ok && q ? q.x : d().PINE() + 30; if (!h) { B.down(x, -40); h = 1; } else B.move(x, -40); B.wait(.03); } B.up(); B.wait(.3); continue; }
      if (p.k === 'leaf') { const s = p.s.find((k) => !k.c), [x, y] = d().tipOf(p, s, ok ? s.r + .08 : Math.random()); line([-3, -2, -1, 0, 1, 2, 3].map((i) => [x + i * 11, y + i]), ok ? .017 : .05); B.wait(.3); }
      else if (p.k === 'root') { if (ok) { B.down(p.x + 36, p.y); let i = 0; while (p.lo < 1 && i++ < 400) { B.move(p.x + Math.cos(i * .4) * 36, p.y + Math.sin(i * .4) * 26); B.wait(.02); } B.up(); B.wait(.2); } else line([0, 1, 2, 3, 4, 5, 6, 7].map((i) => [p.x + 36 * Math.cos(i), p.y + 26 * Math.sin(i)]), .03);
        const y0 = p.y - 20; let y = y0, i = 0; B.down(p.x, y0); while (!p.end && i++ < 900) { const k = d().pull ? d().pull.k : 0; if (!ok || k < .55) y -= ok ? 1.2 : 6; B.move(p.x, y); B.wait(.02); } B.up(); B.wait(.3); }
      else if (p.k === 'bloom') { const s = p.s.filter((k) => !k.c).sort((a, b) => d().open_(b) - d().open_(a))[0]; if (!ok || d().open_(s) > .9) B.tap(p.x + s.x, p.y + s.y - 6); B.wait(ok ? .1 : 3.8); }
      else { const s = p.s.find((k) => !k.c), [x, y] = d().root_(p, s), t = d().top_(p, s); if (ok) B.tap(x, y - 5); else B.tap((x + t[0]) / 2, (y + t[1]) / 2); B.wait(.35); }
    }
    B.wait(.8); return { sec: +(B.t - t0).toFixed(1), herb: JSON.parse(JSON.stringify(__game.G.alch.herb)), done: d().done() };
  };
};
// опушка (версия 35): careful — снег бережно, ладонь снизу вверх, пяток и в корзину; rough — рвать; greedy — набирать, сколько влезет; above — сверху
module.exports.drift = () => {
  const { ST } = __game, B = window.B, d = () => ST.drift.dbg;
  B.drift = (mode = 'careful') => {
    const t0 = B.t, ok = mode !== 'rough'; let n = 0; const go_ = (x, y, X, Y, v) => { const m = Math.max(2, Math.ceil(Math.hypot(X - x, Y - y) / (v * .02))); for (let i = 1; i <= m; i++) { B.move(x + (X - x) * i / m, y + (Y - y) * i / m); B.wait(.02); } };
    while (!d().done() && n++ < 400) {
      const b = d().W.b.find((k) => !k.end), K = d().K; if (d().snowy(b)) { const i = b.s.findIndex((v) => v > .3), x = b.x + d().CAP[i][0] * K, y = b.y + d().CAP[i][1] * K; B.down(x - 26, y); go_(x - 26, y, x + 26, y, ok ? 330 : 1100); go_(x + 26, y, x - 26, y, ok ? 330 : 1100); B.up(); B.wait(.08); continue; }
      const l = () => b.k.filter((o) => !o.c).sort((p, q) => q.y - p.y), top = mode === 'greedy' ? 99 : d().FULL; let o = l()[0], x = b.x + o.x * K, y = b.y + o.y * K + 60; if (mode === 'above') { B.down(x, y - 100); go_(x, y - 100, x, y - 20, 300); B.up(); B.wait(.1); continue; }
      B.down(x, y); B.wait(.25); let k = 0; while (k++ < 12 && (o = l()[0]) && d().hand && d().hand.n < top) { const X = b.x + o.x * K, Y = b.y + o.y * K; go_(x, y, X, Y + 34, ok ? 170 : 700); B.wait(ok ? .18 : 0); go_(X, Y + 34, X, Y + 8, ok ? 110 : 700); B.wait(ok ? .12 : 0); x = X; y = Y + 8; } B.up(); B.wait(.3);
    }
    B.wait(.8); const h = __game.G.alch.herb.berry || { n: 0, q: 0 }; return { sec: +(B.t - t0).toFixed(1), n: h.n, q: h.q, bad: d().W.b.reduce((a, b) => a + b.bad, 0) };
  };
};
// скала и повязка (версия 37): careful — по середине, в трещинах едва-едва; rough — рвануть вверх; straight — ровно вверх, не глядя на изгибы; even — ровно, но трещин не замечать
module.exports.moss = () => {
  const { ST } = __game, B = window.B, d = () => ST.crag.dbg, P = () => ST.prep.dbg.W, J = () => ST.prep.dbg.JOB.wrap.dbg;
  B.crag = (mode = 'careful') => {
    const t0 = B.t; let n = 0; while (!d().done() && n++ < 60) {
      const o = d().W.r.find((k) => !k.end), x0 = d().X_(o, o.u), y0 = d().Y_(o.u), G_ = d().GRIP; B.wait(.4); B.down(x0, y0 + G_); let t = o.u, i = 0; B.wait(.1);
      while (!o.end && d().knife && i++ < 4000) { const slow = d().crack(o, t + .03) || d().crack(o, t) || d().crack(o, t - .02), v = mode === 'rough' ? 420 : mode === 'careful' && slow ? 34 : 84; if (mode !== 'careful' || o.T < .3) t = Math.min(1.02, t + v * .02 / d().H); B.move((mode === 'straight' ? x0 : d().X_(o, t)) + (mode === 'careful' ? (Math.random() - .5) * 7 : 0), d().Y_(t) + G_); B.wait(.02); } B.up();
    }
    B.wait(1); const h = __game.G.alch.herb.moss || { n: 0, q: 0 }; return { sec: +(B.t - t0).toFixed(1), n: h.n, q: h.q, bits: d().W.r.reduce((a, o) => a + o.l.length, 0) };
  };
  // careful — сбрызнуть, где светло, подождать и скатать ровно; dry — скатать сразу; soggy — залить и скатать; fast — дёрнуть скаток
  B.wrap = (mode = 'careful') => {
    const G = __game.G, t0 = B.t, was = JSON.parse(JSON.stringify(G.alch.brew.wrap || { n: 0, q: 0 })); ST.prep.start('moss'); B.wait(.2); const w = P(), j = J(), dip = () => { B.down(...j.BOWL); B.wait(.08); B.up(); B.wait(.12); }, cells = () => w.w.map((v, i) => [v + w.s[i], i]).filter(([, i]) => j.live(i));
    const pour = (want) => { let n = 0, on = 0; while (n++ < 120) { const l = cells().filter(([v, i]) => v < want && w.s[i] < .5).sort((a, b) => a[0] - b[0]); if (!l.length) break; if (w.d < 1 || !on) { if (on) B.move(...j.BOWL); else B.down(...j.BOWL); on = 1; B.wait(.25); } B.move(j.cx(l[0][1]), j.Y + (n % 2 ? 24 : -24)); B.wait(.13); } if (on) B.up(); B.wait(.1); };
    if (mode === 'soggy') for (let k = 0; k < 12; k++) { dip(); for (let i = 0; i < 8; i++) { B.tap(j.cx(i + (k % 3)), j.Y); B.wait(.06); } } else if (mode !== 'dry') { pour(.86); let n = 0; while (cells().some(([, i]) => j.wet(i)) && n++ < 200) B.wait(.1); }
    let n = 0; while (!w.end && n++ < 40) { let x = w.x + 8, i = 0; B.down(x, j.Y); while (!w.end && i++ < 2000) { x -= (mode === 'fast' ? 420 : 74) * .02; B.move(x, j.Y); B.wait(.02); if (mode === 'careful' && cells().some(([v, k]) => w.w[k] < .53 && j.cx(k) > w.x - 90)) break; if (x < -240) break; } B.up(); B.wait(.1); if (mode === 'careful' && !w.end) { pour(.8); let m = 0; while (cells().some(([, i]) => j.wet(i)) && m++ < 100) B.wait(.1); } }
    B.wait(.5); const b = G.alch.brew.wrap || { n: 0, q: 0 }, k = b.n - was.n; return { sec: +(B.t - t0).toFixed(1), n: k, q: k ? +((b.q * b.n - was.q * was.n) / k).toFixed(2) : 0, lo: w.lo, a: w.a.slice() };
  };
};
// подготовка: сушка, ступка, перегонка; careful — как учили, rough — спешить
module.exports.prep = () => {
  const { ST } = __game, B = window.B, W = () => ST.prep.dbg.W, J = (k) => ST.prep.dbg.JOB[k].dbg, tap = (x, y) => { B.down(x, y); B.wait(.04); B.up(); };
  const to = (x, y0, y1) => { B.down(x, y0); for (let i = 1; i <= 5; i++) { B.move(x, y0 + (y1 - y0) * i / 5); B.wait(.016); } B.up(); };
  B.scrape = () => { const d = J('grind'); B.down(d.C[0] + d.RX * .9, d.C[1]); for (let i = 1; i <= 40; i++) { const a = i / 40 * Math.PI * 2; B.move(d.C[0] + Math.cos(a) * d.RX * .9, d.C[1] + Math.sin(a) * d.RY * .85); B.wait(.03); } B.up(); B.wait(.05); };
  B.job = (k, mode = 'careful', grain = 1) => {
    const ok = mode === 'careful', t0 = B.t, was = JSON.parse(JSON.stringify(__game.G.alch.prep[k] || { n: 0, q: 0 })); ST.prep.start(k); const w = W(); let n = 0; if (B.mort !== undefined && w.job === 'grind' && (w.m || '') !== B.mort) { const d = J('grind'); tap(d.SHELF[d.spare().indexOf(B.mort)], d.SY - 30); B.wait(.2); } if (w.job !== { leaf: 'dry', bloom: 'dry', root: 'grind', salt: 'grind', resin: 'still', berry: 'grind' }[k]) return null;
    if (w.job === 'dry') while (!w.b.every((b) => b.off) && n++ < 900) { const d = J('dry'); w.b.forEach((b, i) => { if (b.off) return; if (ok ? d.ripe(b) : b.s[b.f] < .3 && d.raw_(b) < .36) { tap(d.X[i], b.y); return; } if (!ok) { if (b.y < d.LOW - 9) to(d.X[i], b.y, d.LOW); return; }
        const T = d.heat(b.y), top = d.lim(b) - .06, want = d.crust(b) ? .12 : Math.min(top, b.k === 'leaf' ? .52 : .82); if (b.s[1 - b.f] - b.s[b.f] > .22) { B.down(d.X[i], b.y); B.move(d.X[i] + 20, b.y); B.move(d.X[i] + 42, b.y); B.wait(.03); B.up(); B.wait(.05); } else if (T > want + .07 && b.y > d.TOP + 2) to(d.X[i], b.y, Math.max(d.TOP, b.y - Math.min(90, 26 + (T - want) * 160))); else if (T < want - .07 && b.y < d.LOW) to(d.X[i], b.y, Math.min(d.LOW, b.y + Math.min(90, 14 + (want - T) * 160))); }); B.wait(.12); }
    if (w.job === 'grind') { const d = J('grind'), aim = w.m === 'lipa' && grain === 2 ? 1.74 : [.5, 1.5, 2.45][grain]; while (!w.end && n++ < 500) { const big = w.l.filter((l) => l.r > d.BIG); if (big.length && (ok || n % 3) && k !== 'salt') { tap(big[0].x, big[0].y); B.wait(ok && w.j > .45 ? 1.2 : .18); continue; } if (!ok && k === 'salt' && n < 6) { tap(0, 34); B.wait(.1); }
        if (k === 'berry' ? !big.length && (ok ? d.fine() > .95 : n > 12) : !w.l.length && (ok ? w.gr >= aim : n > 12)) { if (ok && d.wall() > .06) { B.scrape(); } ST.prep.acts()[0].fn(); break; } if (ok && d.wall() > .2) { B.scrape(); continue; } if (ok && w.j > .5) { B.wait(.5); continue; }
        const l = w.l[0] || { x: 52, y: 34 }; let x = l.x, y = l.y; B.down(x, y); for (let i = 0; i < 40 && !w.end; i++) { const c = w.l.slice().sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0], v = ok ? 8 : 21, s = i * (ok ? w.m === 'lipa' ? .26 : .16 : .5); if (c) { x = c.x + Math.cos(i * 1.9) * v; y = c.y + Math.sin(i * 1.9) * v; } else { x = Math.cos(s) * 52; y = 34 + Math.sin(s) * 32; } B.move(x, y); B.wait(ok ? .03 : .017); if (ok && (w.hot > .7 || (!w.l.length && w.gr >= aim))) break; } B.up(); B.wait(ok && w.hot > .5 ? 1.6 : .1); } }
    if (w.job === 'still') { const d = J('still'); while (!w.end && n++ < 2500) { const want = ok ? (w.T < .6 ? .75 : w.T < .72 ? .55 : .35) : 1; if (Math.abs(w.air - want) > .1) { const y = d.DAMP.a + (d.DAMP.b - d.DAMP.a) * w.air; to(d.DAMP.x, y, d.DAMP.a + (d.DAMP.b - d.DAMP.a) * want); } if (w.cool < (ok ? .55 : .1)) { tap(...d.SNOW); B.wait(.1); }
        const q = d.drops[0], i = q ? q.i : w.i, gold = ok ? d.kind(i) > .5 : w.i > 1; if (gold !== !!w.cup) tap(160, 184); B.wait(.08); } }
    B.wait(.6); const p = __game.G.alch.prep[k] || { n: 0, q: 0 }, m = p.n - was.n; return { sec: +(B.t - t0).toFixed(1), n: m, q: m > 0 ? +((p.q * p.n - was.q * was.n) / m).toFixed(2) : 0, end: !ST.prep.busy() };
  };
};
// опыт: careful — сыпать всё медленнее, остановиться на переломе, капать по примете; rough — сыпать до упора
module.exports.exp = () => {
  const { ST, MIX } = __game, B = window.B, d = () => ST.exp.dbg;
  B.mix = (a, b, mode = 'careful') => {
    const t0 = B.t; ST.exp.start(a, b); const w = d().W, [X, Y] = d().VI, ok = mode === 'careful'; let n = 0, y = Y; B.down(X, Y);
    while (w.ph === 'pour' && n++ < 1500) { const r = d().R(), want = ok ? (r > .93 ? 0 : w.kick > .5 ? 0 : r > .7 ? 26 : 50) : mode === 'early' ? (r > .76 ? 0 : 40) : 92; y += Math.max(-9, Math.min(9, Y + want - y)); B.move(X, y); B.wait(.03); if (r > (ok ? .93 : mode === 'early' ? .76 : 9)) { B.up(); B.wait(.3); B.tap(...d().FL); break; } }
    B.up(); B.wait(.2); if (w.ph === 'test') { const order = ok ? [MIX[w.k].t] : ['candle', 'mug', 'nail']; for (const k of order) { if (w.ph !== 'test') break; const t = d().TX.find((x) => x[0] === k); B.down(60, 20); B.move((60 + t[1]) / 2, 100); B.wait(.05); B.move(t[1], t[2] - 10); B.wait(.05); B.up(); B.wait(.4); } }
    const r = { sec: +(B.t - t0).toFixed(1), ph: w.ph, q: w.q, right: !!(d().act && d().act.ok), left: w.left }; B.wait(2.4); return r;
  };
};
// котёл: careful — мешать ровно, держать жар в полосе, класть следующее по ободку; rough — валить всё сразу, жарить и гнать; lazy — не мешать
module.exports.brew = () => {
  const { ST } = __game, B = window.B, d = () => ST.brew.dbg;
  B.cook = (k, mode = 'careful') => {
    const t0 = B.t; ST.brew.start(k); if (B.kett !== undefined && (d().W.m || '') !== B.kett) { B.tap(d().KX[d().spare().indexOf(B.kett)], d().JY + 8); B.wait(.2); } const w = d().W, BR = { get lo() { return d().b.lo; }, get hi() { return d().b.hi; } }, [cx, cy] = d().C, ok = mode === 'careful'; let a = 0, down = false, n = 0;
    const put = () => { if (down) { B.up(); down = false; } B.down(d().JX[w.i], d().JY); B.move(d().JX[w.i] / 2, -60); B.wait(.05); B.move(0, cy); B.wait(.05); B.up(); B.wait(.1); };
    while (!w.end && n++ < 2600) {
      if ((ok ? w.T < BR.lo + .03 && w.wood < .55 : mode === 'rough' && w.wood < .75) || (!ok && mode !== 'rough' && w.T < BR.lo)) { if (down) { B.up(); down = false; } B.tap(...d().WOOD); B.wait(.2); }
      if (w.i < 3 && (!w.i || (ok ? d().ripe() : mode === 'rough' ? w.pr > .3 : w.pr > .95))) { put(); continue; }
      if (w.i > 2 && (ok ? d().ripe() : w.pr > (mode === 'rough' ? .5 : .95))) { B.up(); ST.brew.acts()[0].fn(); break; }
      if (mode === 'lazy') { B.wait(.05); continue; }
      if (ok && w.m === 'taz' && w.i && w.stick < .35 && w.T < BR.lo + .02 && w.wood * 1.12 + .07 > BR.lo) { if (down) { B.up(); down = false; } B.wait(.12); continue; } // медь: замер — согрелась
      a += ok ? .11 : .5; const x = cx + Math.cos(a) * 72, y = cy + Math.sin(a) * 27; if (!down) { B.down(x, y); down = true; } else B.move(x, y); B.wait(ok ? .032 : .03);
    }
    if (down) B.up(); const r = { sec: +(B.t - t0).toFixed(1), q: w.qq, out: w.out, burn: +w.burn.toFixed(2), spill: +w.spill.toFixed(2), sum: w.sum, sw: +(w.sw || 0).toFixed(2), crk: w.crk || 0 }; B.wait(1); return r;
  };
};

// болото: нащупать дно шестом, черпать медленно, полоскать, поднять ('careful'); не полоскать ('muddy'); вслепую и рывком ('rough')
module.exports.bog = () => {
  const B = window.B, d = () => __game.ST.mine.dbg;
  B.bog = (mode = 'careful', max = 400) => {
    let n = 0; const D = d().M.d, o = d().BOG, tool = (k) => { if (d().M.tool !== k) { B.down(d().TOOLS[k].x, d().TOOLS[k].y); B.up(); B.wait(.25); } }, CX = d().CX, CY = d().CY, S = () => o.sc, live = () => D.o.filter((k) => !k.g);
    let X = 0, Y = 0; const go = (x, y, v) => { const L = Math.hypot(x - X, y - Y), m = Math.max(1, Math.ceil(L / v / .025)), x0 = X, y0 = Y; for (let i = 1; i <= m && !d().M.done; i++) { B.move(CX + (X = x0 + (x - x0) * i / m), CY + 30 + (Y = y0 + (y - y0) * i / m)); B.wait(.025); } };
    if (mode !== 'rough') { tool('pole'); X = -148; Y = 70; B.down(CX + X, CY + Y); go(148, 70, 260); B.up(); B.wait(.3); }
    tool('scoop');
    while (!d().M.done && n++ < Math.min(max, 70)) {
      X = S().x; Y = S().y; B.down(CX + X, CY + Y + 30); B.wait(.05); if (Y < -90) go(D.hx, -60, 260);
      if (mode === 'rough') { for (let i = 0; i < 3 && !d().M.done; i++) { go(-150, 84, 620); B.wait(.12); go(150, 84, 620); B.wait(.12); } go(D.hx, 40, 520); go(D.hx, -160, 520); B.wait(.4); B.up(); B.wait(.2); continue; }
      const first = live().sort((a, b) => a.x - b.x)[0]; if (first) { // кучка руды: опуститься слева от неё и вести вправо, корягу обойти поверху
        const l = live().filter((k) => k.x - first.x < 64), a = first.x - 14, b = l[l.length - 1].x + 16, bad = (x) => D.t.some((t) => Math.abs(t - x) < 13); go(a, 30, 300); let up = true;
        for (let x = a, k = 0; x < b + 30 && k < 60 && o.load().length < o.FULL && !d().M.done; k++, x += 5) { if (x > 152) break; const y = bad(x) ? 44 : 90; if ((y < 60) !== up) { go(x, y, 260); up = y < 60; } else go(x, y, 150); if (!live().some((q) => Math.abs(q.x - x) < 20) && x > b) break; } }
      go(D.hx, 20, 260); if (mode === 'careful') for (let i = 0; i < 40 && D.u > .06 && !d().M.done; i++) go(D.hx + (i % 2 ? 44 : -44), 0, 210);
      go(D.hx, 0, 260); go(D.hx, -160, 260); B.wait(.4); B.up(); B.wait(.2);
    }
    return n;
  };
};
