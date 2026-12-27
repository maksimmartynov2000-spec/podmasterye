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
