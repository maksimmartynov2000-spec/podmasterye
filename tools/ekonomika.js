// Модель экономики без игры: разные игроки живут по правилам из docs/ekonomika.md, время считается делами.
// Правила, которые уже в игре, берутся прямо из index.html (ECO и Eco, между «eco: начало» и «eco: конец»), остальные — ниже, в RULES: это план.
// OUT — что в какой версии уже вышло: live(игрок, номер, дел, 38) живёт по правилам версии 38, 1 — как было до неё, без числа — весь план.
// Настоящую игру с этой моделью сверяет tools/lavka.js. Цены вещей и угля берутся из index.html, выход каждого дела — из замеров ботами (tools/rock.js, melt.js, craft.js, herbs.js, prep.js, brew.js).
// Запуск: node tools/ekonomika.js [сколько жизней на игрока]
//         node tools/ekonomika.js 60 shake — минут пять: каждое число по очереди на четверть меньше и больше: какие проверки сломаются. Меняете числа в RULES — смотрите, чтобы все проверки внизу остались зелёными.
const fs = require('fs'), path = require('path'), html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const LIVES = +process.argv[2] || 120; let fails = 0;
const ok = (c, w) => { console.log((c ? '  ✓ ' : '  ✗ ') + w); if (!c) fails++; };
const take = (name) => { const m = html.match(new RegExp(`\\b${name} = (\\{[^{}]*\\}|\\[[^\\[\\]]*\\]|\\d+)`)); if (!m) throw new Error('нет в игре: ' + name); return Function('return ' + m[1])(); };
const COST = take('COST'), COAL = take('COAL'), CRUC = take('CRUC'), TIN = take('TIN'), ORE_NEED = take('ORE_NEED');

if (process.argv[3] === 'shake') { // запас прочности
  const { spawn } = require('child_process'), P = 'share less scrap order.wait order.pay ask.wait ask.pay news.last news.every news.hear news.up torg.wait hunt.pay hunt.wait crew.pay crew.full second rich edge soap town.inn.0 town.mill.0 town.bridge.0 town.bath.0 town.forge.0 potion.up herb.out ore.pay debt empty.up empty.after guest.every guest.stay guest.pay torg.up torg.spread torg.near prep.up hunt.find hunt.calm'.split(' ').flatMap((p) => [p + '=.75', p + '=1.25']), all = P.length, bad = [];
  const work = () => { const p = P.shift(); if (!p) return Promise.resolve(); return new Promise((ok_) => { let s = ''; const c = spawn(process.execPath, [__filename, LIVES], { env: { ...process.env, EKO: p } }); c.stdout.on('data', (d) => s += d); c.on('close', () => { for (const x of s.split('\n').filter((x) => x.includes('✗'))) bad.push(`  ${p.replace('=', ' × ')}: ${x.trim()}`); ok_(); }); }).then(work); };
  Promise.all(Array.from({ length: 6 }, work)).then(() => { console.log(`Сдвигов ${all}, не выдержали ${new Set(bad.map((x) => x.split(':')[0])).size}:\n${bad.sort().join('\n')}`); }); return;
}

// ---------- правила, которые предлагаются ----------
const { ECO, Eco } = Function(html.slice(html.indexOf('// eco: начало'), html.indexOf('// eco: конец')) + '\nreturn { ECO, Eco };')(), GRADE = ECO.grade;
let TOWN; const OUT = { 38: ['shelf'], 39: ['shelf', 'folk', 'guest', 'debt'], 40: ['shelf', 'folk', 'guest', 'debt', 'news', 'hunt'], 41: ['shelf', 'folk', 'guest', 'debt', 'news', 'hunt', 'torg'], 44: ['shelf', 'folk', 'guest', 'debt', 'news', 'hunt', 'torg', 'town', 'mill'], 45: ['shelf', 'folk', 'guest', 'debt', 'news', 'hunt', 'torg', 'town', 'mill', 'inn'], 46: ['shelf', 'folk', 'guest', 'debt', 'news', 'hunt', 'torg', 'town', 'mill', 'inn', 'helper'], 47: ['shelf', 'folk', 'guest', 'debt', 'news', 'hunt', 'torg', 'town', 'mill', 'inn', 'helper', 'bridge', 'tin'] }, PLAN = ['shelf', 'folk', 'guest', 'debt', 'news', 'hunt', 'torg', 'tin', 'town', 'helper', ...TOWN = ['mill', 'inn', 'bridge', 'bath', 'forge'], 'two'], has_ = (now) => Object.fromEntries((!now ? PLAN : OUT[now] || []).map((k) => [k, 1]));
const RULES = Object.assign(ECO, {
  // заказы и просьбы: сколько мест на столбе; остальное — в игре
  order: { slots: 2, wait: ECO.wait.order, ...ECO.order }, ask: { slots: 2, wait: ECO.wait.ask, ...ECO.ask },
  town: { bath: [160, 2], forge: [220, 5], ...ECO.town }, second: 1.6, soap: 1.15, // вложения: деньги и слитки; second — во сколько раз дороже вторая очередь; soap — большая баня
  // обоз (когда откроется дорога): room — сколько веса берёт воз, far — во сколько раз дороже вдали, less — насколько и там сбивает цену каждая такая же вещь, days — на сколько дел уходит; wolves — как часто нападают, loss — какую часть груза теряют, guard — плата охране
  road: { room: 20, less: .1, days: 12, wolves: .35, calm: .15, loss: 1 / 3, guard: 25, far: { knife: 1.2, spear: 1.7, axe: 1.2, cleaver: 1.1, buckle: 1.8, jingle: 1.5, warm: 1.7 }, weight: { knife: 1, spear: 2, axe: 3, cleaver: 3, buckle: 1, jingle: 1, warm: 1 } }
});
for (const s of (process.env.EKO || '').split(',').filter(Boolean)) { const [p, v] = s.split('='), l = p.split('.'), k = l.pop(); l.reduce((o, x) => o[x], RULES)[k] *= +v; } // EKO=share=.75,order.wait=1.25 — сдвинуть числа и посмотреть, что сломается
const NAME = { mill: 'мельница', inn: 'трактир', bath: 'баня', bridge: 'мост', forge: 'кузница' };
// кто заказывает: вещь, какая годится, до какой работы хватает кошелька (0 грубая … 4 мастерская)
const FOLK = Function('return ' + /const ORDERS = (\[[\s\S]*?\n  \]);/.exec(html)[1].replace(/^\[ \/\/.*/, '['))().map((o) => [o[1], o[2], o[5], !!o[4]]); // люди из игры: вещь, какая годится, кошелёк, есть ли вкус
const POTIONS = { scare: 11, warm: 12, soap: 10, balm: 16, glow: 14, putty: 12, sour: 16, wrap: 16 }, HERB = [2, 3, 3, 4, 3];
const NEWS = ECO.news.what;
// первая глава (tools/novice.js): сколько платит история и примерно на каком деле, с какого дела на столбе есть заказы; травы, вестей, просьб и охоты ещё нет
const CH1 = { pay: { 4: 20, 7: 24, 14: 50, 15: 15 }, board: 5, len: 22 };
const BLADE = { knife: 1, axe: 1, cleaver: 1, spear: 1 }, BRONZE = { buckle: 1, jingle: 1 };
// herb — пучков с поляны, eat — сколько их уходит на одну ступку: составу нужны две определённые травы, а растёт пять (замер ботом в игре: в дело идёт около трети)
// tg — торг: как часто отпускает вовремя, рано, перетягивает
// lost — сколько кусков раскалывают в одной глыбе: на это смотрит помощник (замер ботом в игре)
// ed — какой край выходит из-под точила: завален, обычный, острый, как бритва
// руки: что выходит из одного дела. ore — куски руды, pure — слиток (0 с примесями, 1 обычный, 2 чистый), lv — работа, taste — угадан ли вкус, name — особенная
const HANDS = {
  fine: { lost: .2, ore: 5.3, pure: [0, .15, .85], burst: .05, lv: [0, 0, .1, .35, .55], taste: .9, name: .12, herb: 14, eat: 7, hq: 1.1, prep: 3.5, brew: 3, bq: 1.08, win: .97, tg: [.85, .1, .05], ed: [0, .05, .3, .65] },
  fair: { lost: .8, ore: 4.3, pure: [.1, .7, .2], burst: .05, lv: [0, .2, .55, .2, .05], taste: .7, name: .01, herb: 13, eat: 8, hq: .95, prep: 3.2, brew: 2.4, bq: .95, win: .85, tg: [.7, .2, .1], ed: [.05, .25, .5, .2] },
  poor: { lost: 2.2, ore: 2.5, pure: [.6, .4, 0], burst: .12, lv: [.4, .45, .15, 0, 0], taste: .4, name: 0, herb: 11.6, eat: 9, hq: .7, prep: 2.4, brew: 1, bq: .62, win: .5, tg: [.35, .3, .35], ed: [.3, .4, .25, .05] }
};

const has_e = (h) => (h.ed || HANDS.fair.ed).reduce((a, p, i) => a + p * ECO.edge[i], 0); // во сколько раз в среднем дороже заточенное
const seeded = (n) => () => { n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const roll = (r, p) => { let x = r(); for (let i = 0; i < p.length; i++) if ((x -= p[i]) < 0) return i; return p.length - 1; };

// ---------- одна жизнь ----------
function live(who, seed, T, now) { // now — нынешние правила игры: цена всегда одна, заказы сразу новые, строить нечего
  const P = has_(now), r = seeded(seed * 7919 + 13), h = typeof who.hands === 'object' ? who.hands : HANDS[who.hands || 'fair'], R = RULES, w = {
    t: 0, money: who.money || 0, debt: who.debt || 0, guest: null, nextGuest: 3, ore: who.ore || 0, low: 0, ing: [0, 0, 0], things: [], herb: 0, prep: 0, pot: {}, coal: 0, tin: R.store.tin.all, dry: 0, shelf: {}, far: {}, wish: null, wi: 0, nextW: 0, orders: [], asks: [], free: { order: [0, 0], ask: [0, 0] }, news: [], hunt: -99, torg: -99, tg: [], br: { k: [0, 0, 0], h: [0, 0, 0], x: [0, 0, 0] }, built: [], put: 0, wage: 0, helper: who.helper && P.helper ? 1 : 0, skill: 0, hore: 0, mate: who.mate || 't', owed: 0, got: 0, by: {}, log: [], glades: 0, broke: 0, idle: 0, worst: 0, first: {}, calm: -1, nail: 0, did: {}, bags: 0, cash: [0], end: 0, nextNews: 4 }; w.built.push(...(who.built || []));
  const has = (k) => w.built.includes(k), rich = () => Eco.rich(w.built.length), hot = (k) => P.news && w.news.some((n) => Eco.hot(n, k, w.t)), ear = () => (has('inn') ? R.news.far : R.news.hear), soon = (k) => P.news && w.news.some((n) => n.at > w.t && Eco.soon(n, w.t, ear()) && NEWS[n.i].includes(k)), can = (k) => k === 'herb' || k === 'ingot' ? true : COST[k] ? !(BRONZE[k] && who.noBronze) : !who.asks || who.asks.includes(k);
  const earn = (n, k, br) => { if (br) w.br[br][1] += n; w.got += n; w.by[k] = (w.by[k] || 0) + n; if (w.debt) { const b = Math.min(w.debt, n); w.debt -= b; n -= b; } w.money += n; };
  const on_ = (br, n = 1) => { w.br[br][0] += n; }; // какая ветка: кузница (k), травы (h), охота (x) — сколько дел, сколько принесла, во что обошлась
  const spend = (n) => { w.br.k[2] += n; if (w.bags && n === COAL) { w.bags--; return; } if (w.money >= n) { w.money -= n; return; } w.broke++; if (!P.debt || !Eco.broke(w.debt, n)) { w.debt += n - w.money; w.money = 0; return; } w.bags = R.work - 1; tick(); }; // нет денег — уголь в долг, как и сейчас; долг уже велик — за работу у мехов
  const on = (k) => Eco.on(w.shelf, k), lies = (x) => far(x) > tag(x) ? wish_(x.k) ? 0 : Eco.on(w.far, x.k) : on(x.k), fill = (k, extra = 0) => Eco.fill(w.shelf, k, w.t, extra)[0]; // много — дешевле, давно не было — дороже
  // цена на ценнике Осипа: сколько даст за вещь прямо сейчас
  const base = (x) => COST[x.k] * GRADE[x.lv] * (x.n ? R.glory.own : 1) * ECO.edge[x.e];
  const tag = (x, extra = 0) => !P.shelf ? Math.round(base(x) * .6) : Eco.thing(w.shelf, x.k, base(x), w.t, rich() * (hot(x.k) ? R.news.up : 1), extra)[0], far = (x) => !has('bridge') ? 0 : Eco.far(w.far, x.k, COST[x.k], x.lv, [0, .5, .8, 1][x.e], w.t, rich(), BLADE[x.k], 0, wish_(x.k))[0], wish_ = (k) => has('bridge') && w.wish && w.wish.k === k ? 1 : 0; // far — сколько дадут за мостом: имя там не в цене, не торгуются
  const met = (k) => { if (!wish_(k)) return 0; if (!--w.wish.n) { w.wish = null; w.nextW = w.t + R.far.want.wait; } return 1; }; // принесли то, чего ждали
  const haggle = (n, words, osip) => { const T_ = R.torg; if (!P.torg || !who.torg || n < T_.from || w.t < w.torg) return n; const cap = Eco.cap(words, r(), osip && r() < .3, osip && has('bridge')), z = who.torg === 'greedy' ? 3 : roll(r, h.tg || HANDS.fair.tg), x = z === 3 ? 1.4 : z === 0 ? cap - r() * T_.near : z === 1 ? 1 + (cap - T_.near - 1) * r() : Math.min(T_.max, cap + .05), [m, word] = Eco.shake(n, x, cap); w.torg = w.t + T_.wait + (word === 'over' ? T_.sulk : 0); w.tg.push(m / n); return m; }; // торгуются с Осипом и с тем, кто заказал; жадный всегда тянет почти до верха
  const sees = (x) => [hot(x.k) ? 'need' : '', x.n ? 'name' : '', Eco.fill(w.shelf, x.k, w.t)[1]].filter(Boolean); // что написано на ценнике
  const push = (k) => { Eco.put(w.shelf, k, w.t); }, goods = (k, worth, up = 1) => P.shelf ? Eco.goods(w.shelf, k, worth, up)[0] : 0;
  const sharp = has_e(h), edge_ = (k) => has('mill') && BLADE[k] ? sharp : 1, guestPay = (k, lv = 2, e) => (COST[k] ? Eco.guest(COST[k], lv, rich() * (e === undefined ? edge_(k) : ECO.edge[e])) : Eco.guestPot(POTIONS[k], h.bq, rich()))[0];
  const sell = (x) => { if (x.n && has('inn') && w.t >= w.nail) { w.nail = w.t + R.glory.wait; w.things.splice(w.things.indexOf(x), 1); const n = Math.round(base(x) * R.glory.pay * rich()); earn(n, 'гвоздь', 'k'); return n; } if (w.guest && w.guest.k === x.k && x.lv > 0) { w.guest = null; w.things.splice(w.things.indexOf(x), 1); const n = guestPay(x.k, x.lv, x.e); earn(n, 'прилавок', 'k'); return n; } const there = far(x), T_ = R.torg; if (there > tag(x) * (P.torg && who.torg && who.torg !== 'greedy' && tag(x) >= T_.from && w.t >= w.torg ? 1.1 : 1)) { w.things.splice(w.things.indexOf(x), 1); met(x.k) || Eco.put(w.far, x.k, w.t); w.over = (w.over || 0) + there; earn(there, 'за мостом', 'k'); return there; } const n = haggle(tag(x), sees(x), 1); w.things.splice(w.things.indexOf(x), 1); push(x.k); earn(n, 'прилавок', 'k'); return n; };
  const ingPay = (p) => goods('ingot', R.ingot.pay[p], hot('ingot') ? R.news.up : 1), potPay = (k) => Math.max(goods('b_' + k, POTIONS[k] * h.bq, hot(k) ? R.news.up : 1), farPot(k)), farPot = (k) => !has('bridge') ? 0 : Eco.farPot(w.far, 'b_' + k, POTIONS[k] * h.bq, rich(), wish_(k))[0], pot_ = (k) => { const f = farPot(k); if (f === potPay(k)) { w.over = (w.over || 0) + f; if (met(k)) return; } Eco.put(f && f === potPay(k) ? w.far : w.shelf, 'b_' + k, w.t); }, // склянку несут туда, где дадут больше
    prepPay = (i) => goods('p_' + i, HERB[i] * h.bq, hot('herb') ? 1.5 : 1);
  const orePay = () => goods('ore', R.ore.pay), herbPay = (i) => P.shelf ? goods('h_' + i, HERB[i] * h.hq, hot('herb') ? R.news.up : 1) : Math.round(HERB[i] * h.hq);

  // одно дело прошло: прилавок пустеет, приходят люди и вести, помощник приносит руду
  function tick(n = 1) {
    while (n-- > 0) {
      w.t++; if (who.ch1 && CH1.pay[w.t]) earn(CH1.pay[w.t], 'история');
      Eco.pass(w.shelf, w.t, (k) => Eco.out(k) / (hot(k.replace(/^b_/, '')) || (k.startsWith('h_') && hot('herb')) ? 2 : 1)); if (has('bridge')) { Eco.pass(w.far, w.t, Eco.slow); while (!w.wish && w.t >= w.nextW) { const k = R.far.want.l[w.wi++ % R.far.want.l.length]; if (can(k) && !(BRONZE[k] && w.tin < 1)) w.wish = { k, n: R.far.want.n }; } }
      if (w.guest && w.t > w.guest.till) w.guest = null; if (P.guest && w.t >= w.nextGuest) { w.nextGuest += R.guest.every / (has('bridge') ? R.far.guest : 1); const l = [...KINDS, ...(who.ch1 ? [] : Object.keys(POTIONS))].filter((k) => !(BRONZE[k] && (who.noBronze || who.ch1 || w.tin < 1))); w.guest = { k: l[r() * l.length | 0], till: w.t + R.guest.stay }; }
      if (P.news && !who.ch1 && w.t >= w.nextNews) { w.nextNews += R.news.every; const last = w.news[w.news.length - 1], l = NEWS.map((_, i) => i).filter((i) => !(last && last.i === i) && NEWS[i].slice(0, 2).every(can)), i = l[r() * l.length | 0]; w.news.push({ at: w.t + R.news.far, i, left: Object.fromEntries(NEWS[i].filter((k) => can(k) && k !== 'herb' && k !== 'ingot').map((k) => [k, R.news.lot])) }); }
      if (w.helper && ++w.owed >= R.crew.every) { w.owed = 0; if (w.hore < R.crew.full && w.money >= R.crew.pay + COAL) { w.money -= R.crew.pay; w.wage += R.crew.pay; w.hore += R.crew.every * Eco.haul(w.mate, w.skill); if (R.crew[w.mate].find && w.t % R.crew[w.mate].find < R.crew.every) w.money += 2; } } // нет денег — сидит на печке, долга не копит; руды много — ждёт
      if (w.money > 330) w.idle++; if (w.built.length > 9 && !w.end) w.end = w.t; w.worst = Math.max(w.worst, w.debt); w.cash[w.t] = w.money; w.log[w.t] = w.money + w.put - w.debt;
    }
    people();
  }
  function people() {
    const S = who.ch1 && w.t < CH1.board ? 0 : !P.shelf ? 2 : R.order.slots + (has('inn') ? 1 : 0), A = who.ch1 ? 0 : !P.shelf ? 2 : R.ask.slots + (has('bath') ? 1 : 0); let g = 0;
    while (w.orders.length < S && g++ < 40) { const i = w.free.order.findIndex((t) => w.t >= t); if (i < 0 && P.shelf && w.free.order.length >= S - w.orders.length) break; const f = FOLK[r() * FOLK.length | 0]; if (w.orders.some((o) => o.k === f[0]) || (BRONZE[f[0]] && (who.noBronze || w.tin < 1))) continue; if (i >= 0) w.free.order.splice(i, 1); w.orders.push({ k: f[0], min: f[1], purse: f[2], t: f[3] }); }
    g = 0; while (w.asks.length < A && g++ < 40) { const i = w.free.ask.findIndex((t) => w.t >= t); if (i < 0 && P.shelf && w.free.ask.length >= A - w.asks.length) break; const l = who.asks || Object.keys(POTIONS), k = l[r() * l.length | 0]; if (w.asks.includes(k)) continue; if (i >= 0) w.free.ask.splice(i, 1); w.asks.push(k); }
  }
  const gone = (k) => { if (P.shelf) w.free[k].push(w.t + R[k].wait); };
  const orderPay = (o, lv, taste, e) => !P.folk ? Math.round(COST[o.k] * GRADE[o.min] * 1.25 * (o.t ? 1.25 : 1)) : Eco.order(COST[o.k] * GRADE[o.min] * R.order.pay, o.min, o.purse, lv, taste && !!o.t, rich() * (hot(o.k) ? R.news.up : 1) * (e === undefined ? edge_(o.k) : ECO.edge[e]))[0];
  const askPay = (k) => Math.round(POTIONS[k] * (P.folk ? R.ask.pay * h.bq * rich() * (has('bath') ? R.soap : 1) * (hot(k) ? R.news.up : 1) : 1.35 * h.bq));

  const lots = () => !P.news ? [] : w.news.filter((n) => w.t >= n.at && w.t < n.at + R.news.last), lotPay = (k, lv = 2, e) => (COST[k] ? Eco.lot(COST[k], lv, rich() * (e === undefined ? edge_(k) : ECO.edge[e])) : Eco.lotPot(POTIONS[k], h.bq, rich()))[0];

  // ----- дела -----
  const mine = () => { on_('k'); if (w.helper) w.skill = Eco.learn(w.mate, w.skill, Eco.seen(h.lost === undefined ? .8 : h.lost, 1)); w.ore += h.ore + (P.hunt && w.t < w.calm ? R.hunt.ore : 0); tick(); }, raw = () => w.ore >= ORE_NEED || w.hore >= ORE_NEED || (!!who.helper && w.ore + w.hore >= ORE_NEED), twin = () => has('forge') && w.ore >= ORE_NEED * 2; // руда помощника лежит отдельно: из неё слиток не чище обычного
  const melt = () => { on_('k'); const n = twin() ? 2 : 1; for (let i = 0; i < n; i++) { spend(COAL); const his = w.ore < ORE_NEED || (w.hore >= ORE_NEED && bars() && w.ing[2] > 0); if (his) { const a = Math.min(w.hore, ORE_NEED); w.hore -= a; w.ore -= ORE_NEED - a; } else w.ore -= ORE_NEED; if (r() < h.burst) { spend(CRUC); if (r() < .5) continue; } const p = roll(r, h.pure); w.ing[his ? Math.min(1, p) : p]++; } tick(); };
  const tin = () => TIN + (!P.tin ? 0 : Eco.third('tin', w.tin));
  const forge = (k) => { on_('k'); if (BRONZE[k]) { spend(tin()); if (!--w.tin) w.dry = w.t; } const p = w.ing[2] ? 2 : w.ing[1] ? 1 : 0; w.ing[p]--; const lv = Math.min(roll(r, h.lv), p === 2 ? 4 : p === 1 ? 3 : 1); w.things.push({ k, lv, taste: r() < h.taste, n: lv > 3 && r() < h.name, e: has('mill') && BLADE[k] ? roll(r, h.ed || HANDS.fair.ed) : 1 }); tick(); }; // точат сразу: это не дело
  const bars = () => w.ing[0] + w.ing[1] + w.ing[2], chain = () => bars() ? 1 : (raw() ? 2 : 2 + (ORE_NEED - Math.max(0, w.ore)) / h.ore) - (has('forge') ? .4 : 0); // сколько дел до готовой вещи
  const toThing = (k) => { if (bars()) forge(k); else if (raw()) melt(); else mine(); };
  const pick = () => { if (w.glades >= 3) { w.glades = 0; if (who.rest) who.rest(w, { mine }); else mine(); } w.herb += h.herb; w.glades++; on_('h'); tick(); }, toBrew = (k) => { if (w.prep >= 3) { w.prep -= 3; w.pot[k] = (w.pot[k] || 0) + h.brew + (has('bath') ? .7 : 0); w.glades = 0; on_('h'); tick(); } else if (w.herb >= eat() + .5) { w.herb -= eat(); w.prep += h.prep; w.glades = 0; on_('h'); tick(); } else pick(); }, brewChain = () => w.prep >= 3 ? 1 : w.herb >= eat() + .5 ? 2.1 : 3;
  function eat() { return h.eat || 3.5; }
  const hunt = () => { const win = r() < h.win; earn(win ? (h.prize || Eco.hunt(4)) + (!P.hunt ? 0 : R.hunt.find) : R.hunt.lose, 'охота', 'x'); on_('x', R.hunt.deeds); tick(R.hunt.deeds); w.hunt = w.t; if (win) w.calm = w.t + R.hunt.calm; }, canHunt = () => !who.ch1 && (!P.hunt || w.t - w.hunt >= R.hunt.wait);
  const plan = (who.order || ['mill', 'inn', 'bridge', 'bath', 'forge']), todo = [...plan.filter((k) => P[k]), ...(P.two ? plan.map((k) => k + '2') : [])], next = () => todo[w.built.length] || null; // сперва всё по разу, потом вторая очередь
  const price = (k) => !k ? null : R.town[k] || R.town[k.slice(0, -1)].map((x) => Math.round(x * R.second));
  const build = () => { const k = next(); if (!P.town || !k) return false; const [m, n] = price(k); if (w.money < m + (who.reserve === undefined ? 12 : who.reserve) || bars() < n) return false; w.money -= m; w.put += m + n * R.ingot.pay[1]; for (let i = 0; i < n; i++) w.ing[w.ing[0] ? 0 : w.ing[1] ? 1 : 2]--; w.built.push(k); w.first[k] = w.t; return true; };
  // сдать всё, что просят на столбе
  const serve = () => { for (const o of w.orders.slice()) { const l = w.things.filter((x) => x.k === o.k && x.lv >= o.min && (P.folk || !o.t || x.taste) && !(x.n && who.hands === 'fine')).sort((a, b) => a.lv - b.lv), x = l.find((y) => y.lv >= o.purse) || l[l.length - 1]; if (!x || (P.shelf && orderPay(o, x.lv, x.taste, x.e) < tag(x))) continue; w.things.splice(w.things.indexOf(x), 1); w.orders.splice(w.orders.indexOf(o), 1); gone('order'); earn(haggle(orderPay(o, x.lv, x.taste, x.e), [hot(o.k) ? 'need' : '', x.taste && o.t ? 'fit' : '', x.lv > o.purse ? 'dear' : ''].filter(Boolean)), 'заказы', 'k'); }
    for (const n of lots()) for (const k in n.left) { let x; while (n.left[k] > 0 && (x = COST[k] ? w.things.filter((y) => y.k === k && y.lv > 0 && !w.orders.some((o) => o.k === k && y.lv >= o.min))[0] : w.pot[k] >= 1)) { n.left[k]--; if (COST[k]) { w.things.splice(w.things.indexOf(x), 1); earn(lotPay(k, x.lv, x.e), 'события', 'k'); } else { w.pot[k]--; earn(lotPay(k), 'события', 'h'); } } }
    for (const k of w.asks.slice()) if (w.pot[k] >= 1) { w.pot[k]--; w.asks.splice(w.asks.indexOf(k), 1); gone('ask'); earn(askPay(k), 'просьбы', 'h'); } };
  const avg = (k) => h.lv.reduce((a, p, lv) => a + p * COST[k] * GRADE[lv], 0) / COST[k]; // что в среднем выходит из рук
  const W = { w, h, R, now, P, r, has, hot, soon: (k) => !who.deaf && soon(k), tin, on, tag, sell, ingPay, potPay, orePay, herbPay, tick, mine, melt, forge, toThing, chain, pick, toBrew, brewChain, hunt, canHunt, build, next, price, serve, avg, orderPay, askPay, lotPay, guestPay, prepPay, fill, rich, edge_, pot_, lies, wishN: (k) => wish_(k) ? w.wish.n : 0, farPlan: (k, mine_) => !has('bridge') ? 0 : COST[k] * h.lv.reduce((a, p, lv) => a + p * GRADE[Math.min(R.far.top, lv)], 0) * R.share * R.far.pay[k] * rich() * (wish_(k) && mine_ < w.wish.n ? R.far.want.up : Math.max(.2, Eco.fill(w.far, k, w.t, mine_)[0])) * (has('mill') && BLADE[k] ? (h.ed || HANDS.fair.ed).reduce((a, p, i) => a + p * R.far.edge[i], 0) : 1), earn, wantLot: (k) => who.deaf ? lots().reduce((a, n) => a + (n.left[k] || 0), 0) : !P.news ? 0 : w.news.filter((n) => Eco.soon(n, w.t, ear())).reduce((a, n) => a + (n.left[k] || 0), 0), spend, push, bars, base, raw };
  people(); let guard = 0; while (w.t < T && guard++ < T * 8) who.turn(W);
  return w;
}

// ---------- игроки ----------
const KINDS = ['knife', 'spear', 'axe', 'cleaver', 'buckle', 'jingle'];
const rawHerbs = (g) => { const { w } = g; let i = 0, n = 0; while (w.herb >= 1 && n < 5) { const p = g.herbPay(i % 5); if (p > 0) { w.herb--; g.push('h_' + i % 5); g.earn(p, 'сырьё', 'h'); n = 0; } else n++; i++; } if (w.herb > 20) w.herb = 20; };
const rawOre = (g, keep = 0) => { const { w } = g; while (w.ore >= ORE_NEED + keep && g.orePay() > 0) { const p = g.orePay(); w.ore -= ORE_NEED; g.push('ore'); g.earn(p, 'сырьё', 'k'); } };
// разумный: берётся за то, что сейчас даст больше всего за одно дело, слушает вести, продаёт на пустой прилавок и держит запас на уголь
function wise(g, o = {}) {
  const { w, R } = g; g.serve(); if (!o.noBuild) while (g.build());
  const helperOk = g.P.helper && !o.noHelp && g.has('inn'); if (helperOk && !w.helper) w.helper = 1;
  for (const x of w.things.slice()) { const wait = w.things.filter((y) => y.k === x.k).length <= g.wantLot(x.k) && w.money > 8, orders = w.orders.some((q) => q.k === x.k && x.lv >= q.min); if (!wait && !orders && (g.now || g.lies(x) < 2 || w.money < 15 || w.things.length > 8)) g.sell(x); }
  for (const k in w.pot) while (w.pot[k] >= 1 && !w.asks.includes(k) && g.potPay(k) >= 4 && (w.pot[k] >= 2 || g.hot(k) || g.wishN(k)) && w.pot[k] - 1 >= g.wantLot(k)) { const p = g.potPay(k); w.pot[k]--; g.pot_(k); g.earn(p, 'прилавок', 'h'); }
  if (w.guest && w.pot[w.guest.k] >= 1) { const k = w.guest.k; w.pot[k]--; w.guest = null; g.earn(g.guestPay(k), 'прилавок', 'h'); }
  if (!g.now && w.prep > 6) for (let i = 0; i < 5 && w.prep > 6; i++) { const p = g.prepPay(i); if (p >= 4) { w.prep--; g.push('p_' + i); g.earn(p, 'прилавок', 'h'); } }
  if (g.now || w.herb > 10) { if (g.now) rawHerbs(g); else { const k = w.herb - 10; w.herb = k; rawHerbs(g); w.herb += 10; } } if (w.ore > 24) rawOre(g, 20);
  const l = [], cost = COAL + 1, c = g.chain(), nx = g.next(), need = nx ? g.price(nx) : null; // список: сколько даст, за сколько дел, что сделать
  if (!o.noBuild && !g.now && need && w.money > need[0] * .75 && g.bars() < need[1]) l.push([99, () => g.raw() ? g.melt() : g.mine()]);
  const free = !need || g.now || o.noBuild || w.money < need[0] * .75 || g.bars() > need[1];
  if (free) {
    for (const q of w.orders) if (!(BRONZE[q.k] && w.tin < 1) && !w.things.some((x) => x.k === q.k && x.lv >= q.min)) { const good = g.h.lv.reduce((a, p, i) => a + (i >= q.min ? p : 0), 0), pay = good * g.orderPay(q, Math.min(4, 2 + (g.h.lv[4] > .3 ? 2 : 0)), g.h.taste > .5) + (1 - good) * COST[q.k] * .4; l.push([(pay - cost - (BRONZE[q.k] ? g.tin() : 0)) / c, () => g.toThing(q.k), 'заказ', 'k']); }
    for (const k of KINDS) { if (BRONZE[k] && w.tin < 1) continue; const mine_ = w.things.filter((x) => x.k === k).length, p = g.now ? COST[k] * g.avg(k) * .6 : w.guest && w.guest.k === k && !mine_ && w.guest.till - w.t >= c - .5 ? g.guestPay(k, 2) : Math.max(g.farPlan(k, mine_), COST[k] * g.avg(k) * R.share * g.rich() * Math.max(.2, g.fill(k, mine_)) * (g.hot(k) ? R.news.up : 1) * g.edge_(k)); l.push([(p - cost - (BRONZE[k] ? g.tin() : 0)) / c, () => g.toThing(k), 'прилавок', 'k']); }
    for (const k of KINDS) if (g.wantLot(k) > w.things.filter((x) => x.k === k).length && !(BRONZE[k] && w.tin < 1)) l.push([(g.lotPay(k, 2) * g.h.lv.slice(1).reduce((a, b) => a + b, 0) - cost - (BRONZE[k] ? g.tin() : 0)) / c, () => g.toThing(k), 'событие', 'k']);
    for (const k in POTIONS) { const n = g.wantLot(k) - Math.floor(w.pot[k] || 0); if (n > 0) l.push([(Math.min(n, g.h.brew) * g.lotPay(k) + Math.max(0, g.h.brew - n) * g.potPay(k)) / g.brewChain(), () => g.toBrew(k), 'событие', 'h']); }
  } else l.push([1, () => w.herb < 8 && w.glades < 3 ? g.pick() : g.mine()]);
  for (const k of w.asks) if (!(w.pot[k] >= 1)) l.push([(g.askPay(k) + g.potPay(k)) / g.brewChain(), () => g.toBrew(k), 'просьба', 'h']);
  for (const k in POTIONS) if (g.wishN(k) && !(w.pot[k] >= 1)) l.push([g.potPay(k) * Math.min(g.wishN(k), g.h.brew) / g.brewChain(), () => g.toBrew(k), 'за мостом', 'h']);
  if (g.canHunt()) l.push([(g.h.win * (R.hunt.pay + (g.now ? 0 : R.hunt.find + 6)) + (1 - g.h.win) * R.hunt.lose) / R.hunt.deeds, () => g.hunt(), 'охота', 'x']);
  const bunch = [0, 1, 2, 3, 4].reduce((a, i) => { const s = g.on('h_' + i); return a + (g.now ? 2.8 * g.herbPay(i) : [0, 1, 2].reduce((b, j) => b + (s + j < R.herb.max ? HERB[i] * g.h.hq * (1 - R.herb.less * (s + j)) : 0), 0)); }, 0); if (!o.ch1 && w.glades < 3 && w.herb < 12) l.push([bunch, () => g.pick(), 'сырьё', 'h']); if (g.orePay()) l.push([g.orePay() * g.h.ore / ORE_NEED, () => g.mine(), 'сырьё', 'k']);
  const l_ = (o.only ? l.filter((x) => x[2] === o.only) : o.br ? l.filter((x) => o.br.includes(x[3])) : l).sort((a, b) => b[0] - a[0])[0]; if (!l_) { g.mine(); return; } if (l_[2]) w.did[l_[2]] = (w.did[l_[2]] || 0) + 1; l_[1]();
}
const PLAYERS = {
  'разумный': { hands: 'fair', torg: 'fair', turn: (g) => wise(g) },
  'разумный, строит с моста': { hands: 'fair', torg: 'fair', order: ['bridge', 'forge', 'mill', 'inn', 'bath'], turn: (g) => wise(g) },
  'всё вкладывает': { hands: 'fair', torg: 'fair', reserve: 0, turn: (g) => wise(g) },
  'не строит, копит': { hands: 'fair', torg: 'fair', save: 1, turn: (g) => wise(g, { noBuild: 1 }) },
  'жадный': { hands: 'fair', torg: 'greedy', save: 1, noBronze: 1, turn: (g) => { // куёт то, у чего на ценнике больше; торгуется до обиды; не строит и не варит
    const { w } = g; g.serve(); for (const x of w.things.slice()) g.sell(x); rawHerbs(g); if (g.canHunt()) return g.hunt(); const k = ['knife', 'spear', 'axe', 'cleaver'].map((k) => [g.tag({ k, lv: 2 }), k]).sort((a, b) => b[0] - a[0])[0][1]; g.toThing(k); } },
  'один тесак без конца': { hands: 'fair', torg: 'fair', save: 1, turn: (g) => { g.w.things.slice().forEach((x) => g.sell(x)); g.toThing('cleaver'); } },
  'ленивый, только сырьё': { hands: 'poor', save: 1, turn: (g) => { rawHerbs(g); rawOre(g); if (g.w.glades < 3) g.pick(); else { g.w.glades = 0; g.mine(); } } },
  'травник: порошки и составы': { hands: 'fair', save: 1, turn: (g) => { const { w } = g; g.serve(); for (let i = 0; i < 5 && w.prep >= 4; i++) { const p = g.prepPay(i); if (p >= 3) { w.prep--; g.push('p_' + i); g.earn(p, 'прилавок', 'h'); } } if (w.herb > 7) { const k = w.herb - 7; w.herb = k; rawHerbs(g); w.herb += 7; } if (w.guest && w.pot[w.guest.k] >= 1) { const k = w.guest.k; w.pot[k]--; w.guest = null; g.earn(g.guestPay(k), 'прилавок', 'h'); } for (const k in w.pot) while (w.pot[k] >= 1 && g.potPay(k) > 0 && !w.asks.includes(k)) { const p = g.potPay(k); w.pot[k]--; g.pot_(k); g.earn(p, 'прилавок', 'h'); } const k = w.asks.find((x) => !(w.pot[x] >= 1)); g.toBrew(k || (w.guest && POTIONS[w.guest.k] ? w.guest.k : Object.keys(POTIONS).sort((a, b) => g.potPay(b) - g.potPay(a))[0])); } },
  'один тесак, потом одумался': { hands: 'fair', torg: 'fair', turn: (g) => { if (g.w.t < 60) { g.w.things.slice().forEach((x) => g.sell(x)); g.toThing('cleaver'); } else wise(g); } },
  'начал с долга Бране': { hands: 'fair', torg: 'fair', debt: RULES.debt, turn: (g) => wise(g) },
  'с нуля, руки ещё кривые': { hands: 'poor', turn: (g) => wise(g) },
  'с нуля, кривые руки и долг': { hands: 'poor', debt: RULES.debt, turn: (g) => wise(g) },
  'мастер': { hands: 'fine', torg: 'fair', turn: (g) => wise(g) }
};
// мастеровой: берётся за то, что просят, остальное несёт Осипу. Так же ведёт себя бот в настоящей игре (tools/lavka.js), их доход и сверяют
const HAND = (g) => { const { w } = g; g.serve(); if (w.guest && w.pot[w.guest.k] >= 1) { const k = w.guest.k; w.pot[k]--; w.guest = null; g.earn(g.guestPay(k), 'прилавок', 'h'); } for (const x of w.things.slice()) if (!(x.lv > 0 && w.things.filter((y) => y.k === x.k).length <= g.wantLot(x.k))) g.sell(x); for (const k in w.pot) while (w.pot[k] - g.wantLot(k) >= 1 && !w.asks.includes(k) && g.potPay(k) >= 4) { const p = g.potPay(k); w.pot[k]--; g.pot_(k); g.earn(p, 'прилавок', 'h'); }
  if (g.P.hunt && g.canHunt()) return g.hunt(); const l = [], c = g.bars() ? 1 : g.raw() ? 2 : 3, b = Math.round(g.brewChain()), put = (n, d, fn) => l.push([n / d, fn]), have = (k) => w.things.filter((x) => x.k === k && x.lv > 0).length; // берётся за то, что даст больше за оставшиеся дела: начатое доводит до конца
  for (const k of w.asks) if (!(w.pot[k] >= 1)) put(g.askPay(k) + g.potPay(k), b, () => g.toBrew(k)); for (const k in POTIONS) if (g.wantLot(k) > (w.pot[k] || 0)) put(g.lotPay(k) + g.potPay(k), b, () => g.toBrew(k)); for (const k in BLADE) if (g.wantLot(k) > have(k)) put(g.lotPay(k, 3) - COAL, c, () => g.toThing(k));
  for (const q of w.orders) if (!BRONZE[q.k]) put(g.orderPay(q, 3, 1) - COAL, c, () => g.toThing(q.k)); for (const k in BLADE) put(g.tag({ k, lv: 3 }) - COAL, c, () => g.toThing(k)); l.sort((x, y) => y[0] - x[0])[0][1](); };
module.exports = { HAND, live, HANDS, RULES, ECO, Eco, OUT, POTIONS, BLADE }; if (require.main !== module) return; // подключили из tools/lavka.js: дальше — отчёт

// торг сам по себе: всегда тянуть до одного места не должно быть выгодно, а слушать человека — должно
const HAG = (pick, n = 6000) => { const r = seeded(5), W_ = [[], ['long'], ['many'], ['need'], ['fit'], ['dear'], [], []]; let s = 0, days = 0; for (let i = 0; i < n; i++) { const words = W_[i % W_.length], cap = Eco.cap(words, r(), i % 2 && r() < .3), [m, w] = Eco.shake(100, pick(cap, r, words), cap); s += m / 100; days += ECO.torg.wait + (w === 'over' ? ECO.torg.sulk : 0); } return [s / n, days / n]; };
const mean = (l) => l.reduce((a, x) => a + x, 0) / (l.length || 1), f0 = (x) => Math.round(x), pad = (s, n) => String(s).padEnd(n), lpad = (s, n) => String(s).padStart(n);
const run = (who, T, now, n = LIVES) => Array.from({ length: n }, (_, i) => live(who, i + 1, T, now)), at = (l, t) => mean(l.map((w) => w.log[Math.min(t, w.log.length - 1)] || 0)), rate = (l, a, b) => (at(l, b) - at(l, a)) / (b - a);
// ветка целиком, от глыбы до проданной вещи и от поляны до склянки: какая доля дел и сколько остаётся с одного дела
const branch = (l) => { const s = (b, i) => l.reduce((a, w) => a + w.br[b][i], 0), all = s('k', 0) + s('h', 0) + s('x', 0); return Object.fromEntries(['k', 'h', 'x'].map((b) => [b, [s(b, 0) / all, (s(b, 1) - s(b, 2)) / (s(b, 0) || 1)]])); };
const when = (l, fn) => { const v = l.map(fn).filter((x) => x !== undefined); return v.length > l.length * .5 ? f0(mean(v)) : '—'; };

console.log(`Модель экономики: ${LIVES} жизней на игрока, время в делах. Одно дело: глыба, плавка, вещь, поляна, ступка, котёл; охота — два.\nБогатство — деньги и всё, что вложено в деревню, минус долг.\n`);
const T = 240, FAR = 320, res = {}; for (const k in PLAYERS) res[k] = run(PLAYERS[k], FAR);
console.log(pad('игрок', 30) + ['за дело 1–40', '40–120', '120–240', 'богатство 120', '240', 'строек всего', 'раз в долг'].map((s) => lpad(s, 14)).join(''));
for (const k in res) { const l = res[k]; console.log(pad(k, 30) + [rate(l, 1, 40).toFixed(1), rate(l, 40, 120).toFixed(1), rate(l, 120, 240).toFixed(1), f0(at(l, 120)), f0(at(l, 240)), mean(l.map((w) => w.built.length)).toFixed(1), mean(l.map((w) => w.broke)).toFixed(1)].map((s) => lpad(s, 14)).join('')); }

console.log('\nСколько дел до цели:'); const goal = (l, n) => when(l, (w) => { const i = w.log.findIndex((x) => x >= n); return i < 0 ? undefined : i; });
console.log(pad('игрок', 30) + ['45 (зубило)', '100', 'стройка 1', 'стройка 2', 'стройка 3', 'все пять', 'все десять'].map((s) => lpad(s, 13)).join('')); for (const k in res) { const l = res[k], b = (n) => when(l, (w) => w.built[n] && w.first[w.built[n]]); console.log(pad(k, 30) + [goal(l, 45), goal(l, 100), b(0), b(1), b(2), b(4), b(9)].map((s) => lpad(s, 13)).join('')); }

console.log('\nОдна и та же вещь подряд, добрая работа, что даёт Осип:'); { const g = {}; for (const k of KINDS) { const l = []; let on = 0, t = 0; for (let i = 0; i < 8; i++) { l.push(Eco.thing({ [k]: { n: on, t: 0, d: 0 } }, k, COST[k], 0)[0]); on++; for (let j = 0; j < 3; j++) if (++t >= RULES.out[k]) { t = 0; if (on) on--; } } g[k] = l; } for (const k in g) console.log('  ' + pad(k, 9) + g[k].join(' ') + `   (сейчас всегда ${Math.round(COST[k] * .6)}, уголь ${COAL})`); }

console.log('\nОткуда деньги у разумного, доля: ' + (() => { const s = {}; let a = 0; for (const w of res['разумный']) for (const k in w.by) { s[k] = (s[k] || 0) + w.by[k]; a += w.by[k]; } return Object.entries(s).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${f0(v / a * 100)}%`).join(', '); })());

console.log('За что разумный берётся, доля дел: ' + (() => { const s = {}; let a = 0; for (const w of res['разумный']) for (const k in w.did) { s[k] = (s[k] || 0) + w.did[k]; a += w.did[k]; } return Object.entries(s).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${f0(v / a * 100)}%`).join(', '); })());
const ways = {}; for (const k of ['заказ', 'прилавок', 'просьба', 'охота', 'сырьё']) ways[k] = run({ hands: 'fair', torg: 'fair', turn: (g) => wise(g, { noBuild: 1, only: k }) }, 120); ways['всё понемногу'] = run(PLAYERS['не строит, копит'], 120);
console.log('Способы по одному, без строек, медяков за дело (дела 20–120): ' + Object.entries(ways).map(([k, l]) => `${k} ${rate(l, 20, 120).toFixed(1)}`).join(', '));

// что даёт каждый столп: тот же разумный, но без одного
const MANY = Math.max(LIVES, 600), W1 = (o, w_ = {}) => at(run({ ...PLAYERS['разумный'], turn: (g) => wise(g, o), ...w_ }, 200, 0, MANY), 200), full = W1({}), less1 = { torg: W1({}, { torg: 0 }), deaf: W1({}, { deaf: 1 }), help: W1({ noHelp: 1 }), town: W1({ noBuild: 1 }) }; // разница в несколько процентов, на 60 жизнях её не видно за случаем (±1%), на 600 погрешность ±0,3%
console.log('Разумный без чего-то одного, богатство через 200 дел: ' + [['как есть', full], ['не торгуется', less1.torg], ['не слушает вестей', less1.deaf], ['без помощника', less1.help], ['не строит', less1.town]].map(([k, v]) => `${k} ${f0(v)}`).join(', ') + `. Олово у Осипа кончается на деле ${when(res['разумный'], (w) => w.dry || undefined)}.`);

// обоз: чем грузить и брать ли охрану
{ const R = RULES.road, sum = (k, n, far) => { let s = 0; for (let i = 0; i < n; i++) s += (COST[k] || POTIONS[k]) * (far ? R.far[k] * Math.max(.3, 1 - R.less * i) : RULES.share * Math.max(.2, 1 - RULES.less * i)); return s; }, l = Object.keys(R.far).map((k) => { const n = Math.floor(R.room / R.weight[k]); return [k, n, sum(k, n, 1)]; });
  const mix = []; let room = R.room; const c = {}; while (room > 0) { const b = Object.keys(R.far).filter((k) => R.weight[k] <= room).map((k) => [(COST[k] || POTIONS[k]) * R.far[k] * Math.max(.3, 1 - R.less * (c[k] || 0)) / R.weight[k], k]).sort((a, b) => b[0] - a[0])[0]; c[b[1]] = (c[b[1]] || 0) + 1; room -= R.weight[b[1]]; mix.push(b[1]); } const all = Object.entries(c).reduce((a, [k, n]) => a + sum(k, n, 1), 0), home = Object.entries(c).reduce((a, [k, n]) => a + sum(k, n, 0), 0);
  console.log('\nОбоз, полный воз одного товара, добрая работа: ' + l.map(([k, n, s]) => `${n} × ${k} ${f0(s)}`).join(', ') + `.\nУмный воз (${Object.entries(c).map(([k, n]) => `${k} ${n}`).join(', ')}): ${f0(all)} вдали, ${f0(home)} дома. Риск без охраны стоит ${f0(all * R.wolves * R.loss)}, после удачной охоты ${f0(all * R.calm * R.loss)}, охрана ${R.guard}: она окупается при возе дороже ${f0(R.guard / R.wolves / R.loss)}, а в спокойное время от ${f0(R.guard / R.calm / R.loss)}.`); }

// порядок строек: все 120
const perms = (l) => l.length < 2 ? [l] : l.flatMap((x, i) => perms([...l.slice(0, i), ...l.slice(i + 1)]).map((p) => [x, ...p])), ord = {}; { const keep = LIVES; for (const o of perms(Object.keys(RULES.town))) { const l = Array.from({ length: Math.min(24, keep) }, (_, i) => live({ ...PLAYERS['разумный'], order: o }, i + 1, 130)); ord[o.join()] = at(l, 130); } }
const os = Object.entries(ord).sort((a, b) => b[1] - a[1]), firsts = {}; for (const [k, v] of os) (firsts[k.split(',')[0]] = firsts[k.split(',')[0]] || []).push(v);
console.log(`\nПорядок строек, богатство через 130 дел: лучший ${os[0][0].split(',').map((k) => NAME[k]).join(' → ')} ${f0(os[0][1])}, худший ${os[119][0].split(',').map((k) => NAME[k]).join(' → ')} ${f0(os[119][1])}; первой была: ` + Object.entries(firsts).map(([k, l]) => `${NAME[k]} ${f0(mean(l))}`).join(', '));

// сохранение владельца: 170 медяков и 80 кусков руды; первые дела по нынешним правилам и по новым
const own = (k, now, T) => run({ ...PLAYERS[k], money: 170, ore: 80 }, T, now), today = run(PLAYERS['разумный'], 60, 1);
{ const smith = { hands: 'fair', torg: 'fair', money: 170, ore: 80, save: 1, turn: (g) => { const { w } = g; g.serve(); for (const x of w.things.slice()) if (!w.orders.some((q) => q.k === x.k && x.lv >= q.min)) g.sell(x); const q = w.orders.find((q) => !w.things.some((x) => x.k === q.k && x.lv >= q.min)); g.toThing(q ? q.k : ['axe', 'cleaver', 'spear', 'knife'].map((k) => [g.tag({ k, lv: 2 }), k]).sort((a, b) => b[0] - a[0])[0][1]); } }; res.smithNow = run(smith, 40, 1); res.smithNew = run(smith, 40); res.own = own('разумный', 0, 130); }
console.log(`\nВаше сохранение (170 медяков, 80 руды), только кузница, 40 дел: по-старому ${f0(at(res.smithNow, 40))}, по-новому ${f0(at(res.smithNew, 40))}. Первая стройка на деле ${when(res.own, (w) => w.first[w.built[0]])}, вторая ${when(res.own, (w) => w.first[w.built[1]])}, третья ${when(res.own, (w) => w.first[w.built[2]])}, все пять ${when(res.own, (w) => w.built[4] && w.first[w.built[4]])}.`);
const herbNow = run(PLAYERS['ленивый, только сырьё'], 60, 1), herbFair = run({ ...PLAYERS['ленивый, только сырьё'], hands: 'fair' }, 60, 1), herbNew = run({ ...PLAYERS['ленивый, только сырьё'], hands: 'fair' }, 60);
console.log(`Лазейка сейчас: сырая трава Осипу, ровные руки — ${rate(herbFair, 1, 60).toFixed(1)} за дело, а у кузнеца ${rate(res.smithNow, 1, 40).toFixed(1)}. По новым правилам трава даёт ${rate(herbNew, 1, 60).toFixed(1)}.`);

{ const l1 = (hands, now, turn) => run({ hands, ch1: 1, noBronze: 1, torg: 0, turn }, CH1.len, now), wise1 = (g) => wise(g, { noBuild: 1, noHelp: 1, ch1: 1 }), only = (g) => { g.w.things.slice().forEach((x) => g.sell(x)); g.toThing("knife"); }; res.ch1 = {}; for (const [k, h, f] of [["кривые руки", "poor", wise1], ["ровные руки", "fair", wise1], ["кривые руки, одни ножи", "poor", only]]) res.ch1[k] = [l1(h, 1, f), l1(h, 0, f)];
  console.log("\nПервая глава, 22 дела, деньги истории те же: " + Object.entries(res.ch1).map(([k, [a, b]]) => `${k} — по-старому ${f0(at(a, CH1.len))}, по-новому ${f0(at(b, CH1.len))}, самый большой долг ${f0(Math.max(...b.map((w) => w.worst)))}`).join("; ") + "."); }
console.log('\nПроверки:'); const wealth = (k) => at(res[k], T), W0 = wealth('разумный');
const one = res['один тесак без конца'], start = rate(one, 1, 12), later = rate(one, 30, 120); ok(later < start * .5 && later < 2.5, `один товар без конца быстро невыгоден: сперва ${start.toFixed(1)} за дело, потом ${later.toFixed(1)}`);
for (const k of ['жадный', 'один тесак без конца', 'ленивый, только сырьё', 'травник: порошки и составы']) ok(W0 > wealth(k) * 1.4, `разумный заметно впереди: ${f0(W0)} против ${f0(wealth(k))} (${k})`);
ok(W0 > wealth('не строит, копит') * 1.1, `строить выгоднее, чем копить: ${f0(W0)} против ${f0(wealth('не строит, копит'))}`);
ok(W0 > wealth('всё вкладывает') * .97, `вкладывать последнее не лучше, чем держать запас: ${f0(W0)} и ${f0(wealth('всё вкладывает'))}`);
for (const k of ['с нуля, руки ещё кривые', 'с нуля, кривые руки и долг', 'ленивый, только сырьё', 'начал с долга Бране', 'один тесак, потом одумался']) { const l = res[k], g = l.map((w) => w.log.findIndex((x) => x >= 60)); ok(!g.includes(-1) && Math.max(...g) < 160, `из нуля выбираются все: ${k}, 60 медяков самое позднее на деле ${Math.max(...g)}`); }
{ const m = Math.max(...Object.values(res).filter(Array.isArray).flatMap((l) => l.map((w) => w.worst))); ok(m <= RULES.debt, `долг Бране не растёт выше ${RULES.debt}: самый большой ${f0(m)}`); }
{ const m = Math.max(...Object.keys(ways).filter((k) => k !== 'всё понемногу').map((k) => rate(ways[k], 20, 120))); ok(rate(ways['всё понемногу'], 20, 120) > m * 1.3, 'ни один способ в одиночку не догоняет всех вместе'); }
{ const l = res['разумный'].filter((w) => w.end), m = mean(l.map((w) => w.log.slice(0, w.end).filter((x, i) => w.cash[i] > 420).length / w.end)); ok(m < .1, `пока есть что строить, деньги не лежат без дела: больше 420 медяков в кармане ${f0(m * 100)}% времени`); }
{ const M_ = 300, solo = (hands, br) => at(run({ hands, torg: 'fair', save: 1, turn: (g) => wise(g, { noBuild: 1, br }) }, 120, 41, M_), 120) / 120, [k, h_, all] = ['k', 'h', 'khx'].map((b) => solo('fair', b)), [k2, h2] = ['k', 'h'].map((b) => solo('fine', b)), day = branch(run(PLAYERS['не строит, копит'], 120, 41, M_)), hand_ = branch(run({ hands: 'fine', torg: 'fair', noBronze: 1, turn: HAND }, 60, 41, M_)), pct = (x) => f0(x * 100) + '%';
  console.log(`\nВетки целиком, медяков за дело. Обычные руки: только кузница ${k.toFixed(1)}, только травы ${h_.toFixed(1)}, всё вместе ${all.toFixed(1)}. Хорошие руки: ${k2.toFixed(1)} и ${h2.toFixed(1)}.\nНа что уходят дела: у разумного кузница ${pct(day.k[0])}, травы ${pct(day.h[0])}, охота ${pct(day.x[0])}; у мастерового ${pct(hand_.k[0])}, ${pct(hand_.h[0])}, ${pct(hand_.x[0])}.`);
  ok(day.k[0] > 1 / 3 && hand_.k[0] > 1 / 3, `кузница занимает не меньше трети дел: ${pct(day.k[0])} и ${pct(hand_.k[0])}`); ok(Math.max(k, h_) / Math.min(k, h_) < 1.25 && Math.max(k2, h2) / Math.min(k2, h2) < 1.35, `ни кузница, ни травы не выгоднее сами по себе: ${k.toFixed(1)} и ${h_.toFixed(1)}, ${k2.toFixed(1)} и ${h2.toFixed(1)}`); ok(all > Math.max(k, h_) * 1.4, `вместе заметно лучше: ${all.toFixed(1)}`); }
{ const T_ = ECO.torg, flat = Array.from({ length: 45 }, (_, i) => 1.03 + i * .01).map((x) => [x, HAG(() => x)[0]]), best = flat.slice().sort((a, b) => b[1] - a[1])[0], eye = HAG((cap, r) => { const z = roll(r, HANDS.fair.tg); return z === 0 ? cap - r() * T_.near : z === 1 ? 1 + (cap - T_.near - 1) * r() : cap + .05; }), word = (d) => HAG((cap, r, w) => d + (w.some((k) => /need|long|fit/.test(k)) ? T_.up : w.some((k) => /many|dear/.test(k)) ? -T_.down : 0))[0], label = Math.max(...Array.from({ length: 30 }, (_, i) => word(1.05 + i * .01)));
  console.log(`\nТорг, сколько выходит от ценника в среднем: слушает человека ×${eye[0].toFixed(3)}; тянет всегда до одного места, лучшее из мест ×${best[1].toFixed(3)} (до ${best[0].toFixed(2)}), до 1.2 ×${HAG(() => 1.2)[0].toFixed(3)}, до 1.4 ×${HAG(() => 1.4)[0].toFixed(3)}; смотрит только на ценник ×${label.toFixed(3)}.`);
  ok(best[1] < 1.04, `всегда тянуть до одного места не выгодно: лучшее ×${best[1].toFixed(3)}`); ok(HAG(() => 1.3)[0] < 1, 'тянуть не глядя далеко — в убыток'); ok(eye[0] > 1.1 && eye[0] < 1.25, `слушать человека выгодно: ×${eye[0].toFixed(3)}`); ok(label < eye[0] - .04, `одного ценника мало: ×${label.toFixed(3)}`); }
{ const p = (x) => (full / x - 1) * 100, [a, b, c] = [p(less1.torg), p(less1.deaf), p(less1.help)]; ok(a > 2.5 && b > 4 && c > 5 && Math.max(a, b, c) < 25, `торг, вести и помощник заметны, но ни один не решает всё: +${a.toFixed(1)}%, +${b.toFixed(1)}%, +${c.toFixed(1)}%`); }
{ const d2 = W0 - wealth('начал с долга Бране'); ok(d2 > 0 && d2 < W0 * .08, `долг не губит: начал с 40 медяков долга, через 240 дел отстал на ${f0(d2)}`); }
ok(os[0][1] > os[119][1] * 1.06 && os[0][1] < os[119][1] * 1.4, `порядок строек важен, но не решает всё: лучший и худший отличаются в ${(os[0][1] / os[119][1]).toFixed(2)} раза`);
{ const v = Object.values(firsts).map(mean); ok(Math.max(...v) < Math.min(...v) * 1.2, `ни одна стройка не обязана быть первой: ${f0(Math.min(...v))}…${f0(Math.max(...v))}`); }
ok(at(res.smithNew, 40) > at(res.smithNow, 40) * .95, 'сохранение владельца не обесценено: кузнец зарабатывает не меньше прежнего');
{ const s = {}; let a = 0; for (const w of res['разумный']) for (const k in w.by) { s[k] = (s[k] || 0) + w.by[k]; a += w.by[k]; } ok(Math.max(...Object.values(s)) < a * .4, 'разумный кормится с нескольких дел сразу'); const p = (k) => (s[k] || 0) / a; ok(p('события') < .29 && p('события') > .18, `события — около четверти дохода: ${f0(p('события') * 100)}%`); ok(p('прилавок') > .15 && p('прилавок') < .24, `прилавок кормит заметно: ${f0(p('прилавок') * 100)}%`); ok(p('охота') > .05, `охота не лишняя: ${f0(p('охота') * 100)}%`); }
for (const [k, [a, b]] of Object.entries(res.ch1)) { const m = Math.max(...b.map((w) => w.worst)); ok(at(b, CH1.len) >= at(a, CH1.len) * .97 && m < 30, `новичок не тонет: первая глава, ${k}, ${f0(at(b, CH1.len))} медяков против ${f0(at(a, CH1.len))} по-старому, долг не больше ${f0(m)}`); }
ok(rate(res['травник: порошки и составы'], 1, 60) > rate(herbNew, 1, 60) * 3 && rate(res['травник: порошки и составы'], 1, 60) < rate(res['разумный'], 40, 120), `вместо сырой травы выгодно то, что из неё сделано: ${rate(res['травник: порошки и составы'], 1, 60).toFixed(1)} за дело против ${rate(herbNew, 1, 60).toFixed(1)}`);
console.log(fails ? `\nНе прошло: ${fails}` : 'Пройдено'); process.exit(fails ? 1 : 0);
