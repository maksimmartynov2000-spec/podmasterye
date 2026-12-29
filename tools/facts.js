// Разговоры по всем веткам: сначала о чём-то сказали, потом на это ссылаются; «воспоминания» — только о том, что было.
// Обходит все сочетания ответов; новинки и подарки — в любой момент, когда они возможны. Запуск: node tools/facts.js  (--read meet end — прочитать все варианты подряд)
const { chromium } = require('playwright'), path = require('path');
// факт: где сказали (или спросили) и где уже считают известным
const FACTS = {
  'отец': [/Отцовский\. Он был кузнецом|Отца\. Он был кузнецом/, /чему же он тебя научил|на тебя отец|Он бы сказал: успеется|Отцовский рядом/],
  'Веслав — сын Браны': [/Сын Браны, Веслав|Сына\. Веслав|Веслава, сына её|Сына Браны\?|сына жду\. Веслава|Веслава ты слыхал\? Сын Браны|Сын у меня, Веслав/, /Веслав/],
  'Веслав ушёл в Гавань, вестей нет': [/Осенью ушёл .*Гавань|ушёл за перевал, в Соляную Гавань/, /Вернётся|так ждали|из Соляной Гавани\?|уйду к морю|Он мог повернуть|не меня ждали/],
  'рука': [/Сломала по осени|руку сломала|Рука срослась криво/, /рука заживёт|про руку спрашивал|Не заживёт она/],
  'колокол на перевале': [/[Кк]олокол там висел|Там колокол висел/, /[Кк]олокол/],
  'вторая лежанка': [/[Лл]ежанк/, /ему на лежанку|Лежанка широкая/],
  'Осип': [/купишь у Осипа\. Он со своим обозом/, /Осип/], 'Ждан': [/Ждан с осени без топора мается/, /Ждан/], 'Умила': [/Умиле нужен тесак/, /Умил/], 'охотники': [/охотники зайдут/, /Гордей|Тимка|Сойка/],
  'мазь для руки': [/Видел я руку вашей наставницы/, /поможет Бране|Для мази берём/], 'царапина Саввы': [/моя собственная царапина/, /Царапина на руке у Саввы/], 'мазь у Браны': [/От нас с Саввой/, /Брана вам миску/], 'тихое свойство': [/Оно унимает/, /мы знаем, чему в ней быть/], 'зелёный дым': [/дым, причём зелёный/, /Помните зелёный дым/], 'синяя капля': [/светилась синяя капля/, /синяя капля в коробе/],
  'ссора': [/Поссорились мы/, /Обещал-то починить он|Хлопнула я тогда дверью/], 'тетрадь матери': [/мать моя писала/, /В тетради|почерк|Мать отлила/]
};
// чего говорить нельзя: спорит с тем, что показано в другом месте
const WRONG = [[/[Лл]ожку держит/, 'ложку больная рука не держит до сцены «Ложка»'], [/барометр|зарядк/, 'слово не из этого мира']];
const OWNWAY = [['seek', 2], ['deep', 4], ['q_fire', 2], ['q_water', 2], ['q_melt', 4], ['q_pour', 4], ['q_lime', 4], ['q_ham', 4], ['q_oil', 6], ['q_slate', 5], ['q_snow', 8], ['q_granite', 12], ['q_ice', 12], ['q_scree', 9], ['q_dry', 20], ['q_grind', 20], ['q_lipa', 20], ['q_gorsh', 27], ['q_bronze', 27], ['q_bron', 27], ['q_taz', 27], ['q_rdy', 27], ['q_bog', 27], ['q_moss', 27], ['q_still', 21], ['q_exp', 24], ['q_drop', 23], ['q_brew', 27], ['stall', 2], ['meadow', 20], ['scales', 20], ['q_price', 2], ['q_grass', 20], ['q_scales', 20], ['folk', 18], ['passer', 18], ['mehi', 3], ['q_folk', 18], ['q_passer', 18], ['vesti', 18], ['ohota', 18], ['q_vesti', 18], ['q_ohota', 18], ['torg', 18], ['sruki', 18], ['q_torg', 18], ['q_sruki', 18], ['mill', 18], ['mill2', 18], ['inn', 18], ['inn2', 18], ['q_nail', 18], ['crew', 18], ['q_crew', 18], ['q_whet', 18], ['zapas', 18], ['most', 18], ['most2', 18], ['dvory', 18], ['q_far', 18], ['q_zapas', 18]]; // разговоры, что начинаются от самого дела: когда самое раннее
// воспоминание: какой ответ обязан быть раньше и какого быть не должно
const son = /вторая лежанка|Вы Веслава хорошо знали|вторая лежанка пустая|Вы и Веслава так ждали/, MEM = [
  [/Ты терпеливый/, null, son], [/[Пп]ро Веслава ты у (Ждана|него) спр/, /Вы Веслава хорошо знали|У Браны вторая лежанка/], [/Ты в первый вечер спросил, чья это лежанка/, /^А вторая лежанка чья/], [/так же ли я ждала Веслава/, /Вы и Веслава так ждали/],
  [/Ты про молот в первый вечер/, /^Теперь мой/], [/Отцовский рядом/, /^Отцовский/], [/Обещал(-то)? ты хороший/, /^Сделаю хороший/], [/«Как получится», говорил|Зато не обманул/, /^Сделаю, как получится/], [/парень честный/, /^Сделаю, как получится/], [/обещает смело/, /^Сделаю хороший/], [/вы меня не похвалите/, /^Пойду расскажу/], [/Ты вроде хотел второй нож/, /^Я бы сделал ещё/],
  [/на свет зашёл|зашёл на свет/, /^У вас свет горел/], [/Ты ведь просился переночевать/, /^Простите\. Перевал/], [/что будет, если выйдет плохой|Про взгляд я тебя честно предупреждала/, /^А если выйдет плохой/], [/Сказал «добрый» и|А ведь говорил: добрый/, /^Сделаю добрый/], [/Ты вот про колокол спрашивал/, /^Что за столб/], [/^Рано тебе\. Но я услышала|Я ведь говорил, что попробовал бы/, /^Я бы попробовал/], [/что и ножи (пока )?с трудом/, /^Я и ножи пока/],
  [/Иду\. Я же говорил/, /^Я могу пойти/], [/Ты спрашивал, обязательно ли бить/, /^А волков обязательно/], [/мог ли он назад повернуть/, /^Он мог повернуть/], [/Скажи ему то, другое/, /^Вы ведь не знали/]
];
(async () => {
  const text_ = require('fs').readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
  const b = await chromium.launch(), p = await b.newPage(); await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(200); const data = await p.evaluate(() => ({ T: JSON.parse(JSON.stringify(__game.TALKS)), S: __game.STEPS.map((s) => s.talk || (s.fight ? 'hunt3' : '')), X: __game.EXTRA, L: Object.fromEntries(Object.keys(__game.TALKS).map((k) => [k, __game.flat(k).map((x) => x[0]).join('')])), F: Object.entries(__game.FINDS).map(([k, v]) => [k, v.at]) })); await b.close();
  const { T, S, X, F, L: FLAT } = data; if (process.argv[2] === '--order') { console.log(JSON.stringify(FLAT)); return; } const ORDER = JSON.parse(require('fs').readFileSync(path.join(__dirname, 'order.json'), 'utf8')), OWN = new Set(); const names = (q, o) => { for (const x of q || []) { if (x.ask) x.ask.forEach((a) => { Object.keys(a.set || {}).forEach((k) => OWN.add(k)); names(a.r); }); if (x.do && x.do[0] === 'know') OWN.add(x.do[1]); if (x.if !== undefined) { names(x.then); names(x.else); } } }; Object.values(T).forEach((t) => names(t.q));
  const bad = new Map(), fk = Object.keys(FACTS), seen_ = new Set(); let shown = 0;
  // условие: известное — точно; чужое (оценка вещи, бой, голос) — пробуем оба исхода
  const test = (c, fl) => { if (!c) return true; let r = true; for (const s of c.split('&')) { const m = /^(!?)(\w+)(?:([=<>])(\w+))?$/.exec(s); if (!OWN.has(m[2])) { r = null; continue; } const v = fl[m[2]], x = !m[3] ? !!v : m[3] === '=' ? String(v) === m[4] : m[3] === '>' ? v > +m[4] : v < +m[4]; if (m[1] ? x : !x) return false; } return r; };
  const hear = (st, w, t, id, opt) => { shown++; const say = (why) => { const k = id + ' | ' + t + ' | ' + why; if (!bad.has(k)) bad.set(k, st.path.join(' → ')); }, told = new Set(st.told), said = opt ? st.said : new Set(st.said); 
    fk.forEach((k) => { const [tell, ref] = FACTS[k]; if (tell.test(t) && (!opt || k.startsWith('вторая'))) told.add(k); /* вариант на экране ещё не сказан вслух */ else if (ref.test(t) && !told.has(k) && !tell.test(t)) say('ещё не сказали: ' + k); });
    MEM.forEach(([rx, need, no], i) => { if (w !== 'i' || !opt) { if (rx.test(t) && ((need && !st.said.has(i)) || (no && st.said.has('no' + i)))) say('такого не было'); } });
    if (w === 'i' && !opt) MEM.forEach(([, need, no], i) => { if (need && need.test(t)) said.add(i); if (no && no.test(t)) said.add('no' + i); }); return { ...st, told, said }; };
  const talk = (id, st0) => { const out = new Map(), stack = [{ q: T[id].q, st: st0, log: [] }]; const done = new Set();
    while (stack.length) { const { q, st, log } = stack.pop(); if (!q.length) { out.set(key(st), st); if (READ) READ.push(log); continue; } const [x, ...rest] = q;
      const k = q.length + JSON.stringify(q[0]).slice(0, 80) + key(st); if (!READ && done.has(k)) continue; done.add(k);
      if (Array.isArray(x)) { stack.push({ q: rest, st: hear(st, x[0], x[1], id), log: [...log, x] }); continue; }
      if (x.if !== undefined) { const r = test(x.if, st.fl); if (r !== false) stack.push({ q: [...(x.then || []), ...rest], st, log }); if (r !== true) stack.push({ q: [...(x.else || []), ...rest], st, log }); continue; }
      if (x.do) { stack.push({ q: rest, st: x.do[0] === 'know' && !st.fl[x.do[1]] ? { ...st, fl: { ...st.fl, [x.do[1]]: 2 } } : st, log }); continue; }
      if (x.ask) { const open = x.ask.filter((a) => test(a.if, st.fl) !== false); let s2 = st; open.forEach((a) => { s2 = hear(s2, 'i', a.t, id, true); });
        open.forEach((a) => { let s = { ...s2, fl: { ...s2.fl, ...(a.set || {}) }, path: [...st.path, a.t] }; s = hear(s, 'i', a.t, id); const left = x.ask.filter((y) => y !== a); stack.push({ q: [...(a.r || []), ...(a.stay ? [{ ask: left }] : []), ...rest], st: s, log: [...log, ['i', '» ' + a.t]] }); }); }
    } return [...out.values()]; };
  // что ещё спросят дальше: остальные ответы на обход не влияют
  const uses = (q, o) => { for (const x of q || []) { if (x.if !== undefined) { x.if.split('&').forEach((s) => o.add(s.replace(/^!?(\w+).*/, '$1'))); uses(x.then, o); uses(x.else, o); } if (x.ask) x.ask.forEach((a) => { if (a.if) o.add(a.if.replace(/^!?(\w+).*/, '$1')); uses(a.r, o); }); } return o; };
  let live = OWN, mem = null; const key = (st) => JSON.stringify([[...live].filter((k) => st.fl[k] !== undefined).sort().map((k) => k + st.fl[k]), [...st.told].sort(), [...st.said].filter((i) => !mem || mem.has(+String(i).replace('no', ''))).sort()]);
  let READ = null, states = [{ fl: {}, told: new Set(), said: new Set(), path: [] }];
  const read = process.argv[2] === '--read' ? process.argv.slice(3) : null;
  for (let n = 0; n < S.length; n++) {
    const side = [...OWNWAY.filter(([, at]) => at <= n).map(([k]) => k), ...X.filter((e) => e.step <= n).map((e) => e.id), ...F.filter(([, at]) => at <= n).map(([k]) => 'f_' + k)], later = [...S.slice(n), ...OWNWAY.map(([k]) => k), ...X.map((e) => e.id), ...F.map(([k]) => 'f_' + k)].concat(n > 15 ? [] : ['hang', 'guest']).filter((k) => T[k]);
    live = new Set(later.reduce((o, k) => uses(T[k].q, o), new Set())); const text = later.map((k) => JSON.stringify(T[k])).join(' '); mem = new Set(MEM.map(([rx], i) => new RegExp(rx.source.replace(/\^/g, '')).test(text) ? i : -1));
    // новинки и подарки в любом порядке: повторяем, пока появляются новые состояния
    let m = new Map(states.map((s) => [key(s), s])), fresh = [...m.values()]; while (fresh.length) { const next = []; for (const s of fresh) for (const id of side) for (const e of talk(id, s)) { const k = key(e); if (!m.has(k)) { m.set(k, e); next.push(e); } } fresh = next; } states = [...m.values()];
    for (const id of [S[n], ...(n === 16 ? ['hang', 'guest'] : [])]) { if (!id || !T[id]) continue; seen_.add(id); const o = new Map(); for (const s of states) for (const e of talk(id, s)) o.set(key(e), e);
      if (read && read.includes(id)) { READ = []; states.slice(0, 40).forEach((s) => talk(id, s)); const t = new Set(READ.map((l) => l.map(([w, x]) => (w === 'n' ? '      ' + x : `  ${w}: ${x}`)).join('\n'))); READ = null; console.log(`\n===== ${id}: вариантов ${t.size}\n` + [...t].join('\n  ---\n')); } states = [...o.values()]; }
  }
  // прочитанное хранится номерами реплик: в вышедших разговорах порядок не менять, новое — только в конец (ORDER: кто говорит, по порядку)
  for (const id in ORDER) if (!(FLAT[id] || '').startsWith(ORDER[id])) bad.set(id + ' | порядок реплик изменился: старые дневники покажут не то', FLAT[id] || 'разговора нет');
  for (const [r, why] of WRONG) if (r.test(text_)) bad.set(why, r.source);
  const lost = Object.keys(T).filter((k) => !seen_.has(k) && !X.some((e) => e.id === k) && !OWNWAY.some(([o]) => o === k) && !k.startsWith('f_'));
  console.log(`Обошли: ${shown} показов реплик, разных исходов в конце ${states.length}`); for (const [k, v] of bad) console.log('  ✗ ' + k + '\n      путь: ' + v.slice(-260));
  if (lost.length) console.log('  ✗ не дошли до разговоров: ' + lost.join(', ')); console.log(bad.size || lost.length ? `\nНе прошло: ${bad.size + lost.length}` : '  ✓ сначала сказали, потом ссылаются; воспоминания верны\nПройдено'); process.exit(bad.size || lost.length ? 1 : 0);
})();
