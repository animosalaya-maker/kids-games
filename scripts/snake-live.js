/* «ثعابين بوبو» online on the real server: a private room (A makes it with ?host=1&room=<code>, B joins with ?join=<code>):
   names in the lobby, both snakes seen with names, bots run by the lowest id and seen the same on both, a «fly» seen by the
   other, the bots move to the other phone when the runner leaves; then both join the public arena (bobo-snake-pub-<n>) */
const { chromium, devices } = require('playwright');
const SITE = process.env.SITE || 'http://localhost:8765/';
const log = (...a) => console.log(...a);
const res = (n, c, ...a) => log('RESULT ' + n + ':', c ? 'PASS' : 'FAIL', ...a);
const until = async (p, fn, ms = 15000, arg) => { const t0 = Date.now(); while(Date.now() - t0 < ms){ if(await p.evaluate(fn, arg)) return true; await p.waitForTimeout(400); } return false; };
(async () => {
  const b = await chromium.launch();
  const errs = [], posts = [];
  const room = String(1000 + Math.floor(Math.random() * 9000));
  const mk = async (n, name, path) => {
    const ctx = await b.newContext({ ...devices['Pixel 7'], locale:'en' });
    await ctx.addInitScript(() => { try{ localStorage.setItem('bobo_lang', 'en'); }catch(e){} window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(n + ' PAGEERR ' + e.message));
    p.on('console', m => { if(m.type() === 'error') errs.push(n + ' CONSOLE ' + m.text().slice(0, 200)); });
    p.on('response', async r => { if(r.status() >= 400){ let body = ''; try{ body = (await r.text()).slice(0, 160); }catch(e){} log(n, 'HTTP', r.status(), r.url().replace(/apikey=[^&]+/, ''), r.request().postData() ? r.request().postData().replace(/"p_secret":"[^"]+"/, '').slice(0, 120) : '', body); } });
    p.on('request', r => { if(/api\/broadcast/.test(r.url()) && !/bobo-inbox/.test(r.postData() || '')) posts.push(n); });
    await p.goto(SITE + 'friends/'); await p.waitForTimeout(1500);
    const me = await p.evaluate(async nm => { const m = await Friends.me(); const r = await Friends.setName(nm); return { code:m.code, name:r.name }; }, name);
    log(n, JSON.stringify(me));
    await p.goto(SITE + path);
    return { p, ctx, me };
  };
  const sees = (p, nm) => until(p, n => __snake.snakes.some(s => s.kind === 'rp' && s.vis && s.name === n), 20000, nm);
  const A = await mk('A', 'Sara', 'snake/?host=1&room=' + room);
  await until(A.p, () => window.__snake && __snake.mpScreen === 'lobby', 40000);
  const codeA = await A.p.evaluate(() => __snake.mp.code);
  res('room code from ?room', codeA === room, room, codeA);
  const B = await mk('B', 'Samir', 'snake/?join=' + codeA);
  let ok = false;
  for(let i = 0; i < 30 && !ok; i++){ await A.p.waitForTimeout(1000); ok = await A.p.evaluate(() => __snake.mp.players.length === 2) && await B.p.evaluate(() => __snake.mpScreen === 'lobby'); }
  res('join', ok, await B.p.evaluate(() => JSON.stringify(__snake.mp)), 'err:', await B.p.evaluate(() => __snake.mpErr));
  await until(B.p, () => document.querySelector('#card').innerText.includes('Sara'), 20000);
  await until(A.p, () => document.querySelector('#card').innerText.includes('Samir'), 20000);
  const la = await A.p.evaluate(() => document.querySelector('#card').innerText.replace(/\s+/g, ' ')), lb = await B.p.evaluate(() => document.querySelector('#card').innerText.replace(/\s+/g, ' '));
  res('lobby names', la.includes('Samir') && lb.includes('Sara'), la.slice(0, 120), '|', lb.slice(0, 120));
  await A.p.evaluate(() => __snake.mpGo()); await B.p.evaluate(() => __snake.mpGo());
  await Promise.all([A.p.evaluate(() => __snake.input(0.3, false)), B.p.evaluate(() => __snake.input(2.5, false))]);
  const [sa, sb] = await Promise.all([sees(A.p, 'Samir'), sees(B.p, 'Sara')]);
  res('both see each other with names', sa && sb, JSON.stringify(await A.p.evaluate(() => __snake.snakes.filter(s => s.kind === 'rp'))));
  await A.p.waitForTimeout(1500);
  const [am, bview] = await Promise.all([A.p.evaluate(() => __snake.me), B.p.evaluate(() => __snake.snakes.find(s => s.kind === 'rp'))]);
  res('A moves, B sees it close by', !!bview && Math.hypot(am.x - bview.x, am.y - bview.y) < 120, am && JSON.stringify([am.x, am.y]), bview && JSON.stringify([bview.x, bview.y]));
  const hostIsA = await A.p.evaluate(() => __snake.host), H = hostIsA ? A : B, O = hostIsA ? B : A;
  res('exactly one runs the bots', hostIsA !== await B.p.evaluate(() => __snake.host));
  await O.p.waitForTimeout(1000);
  const bh = await H.p.evaluate(() => __snake.snakes.filter(s => s.kind === 'bot').map(s => [s.id, s.x, s.y])), bo = await O.p.evaluate(() => __snake.snakes.filter(s => s.kind === 'rb').map(s => [s.id, s.x, s.y]));
  const dist = bh.map(x => { const y = bo.find(q => q[0] === x[0]); return y ? Math.hypot(x[1] - y[1], x[2] - y[2]) : 9999; });
  res('bots the same on both', bh.length >= 8 && bh.length === bo.length && dist.filter(d => d < 150).length >= bh.length - 1, bh.length, bo.length, JSON.stringify(dist.map(d => Math.round(d))));
  const f0 = await B.p.evaluate(() => __snake.food);
  await A.p.evaluate(() => __snake.grow(60)); await A.p.waitForTimeout(600);
  await A.p.evaluate(() => __snake.fly());
  await B.p.waitForTimeout(900);
  const f1 = await B.p.evaluate(() => __snake.food);
  res('B sees A fly into dots', f1 > f0 + 10, f0, f1);
  await H.p.evaluate(() => __snake.mpLeave());
  res('bots move to the other phone', await until(O.p, () => __snake.host && __snake.snakes.filter(s => s.kind === 'bot').length >= 8, 40000));
  // the public arena
  await O.p.evaluate(() => __snake.mpLeave());
  await A.p.evaluate(() => __snake.play()); await B.p.evaluate(() => __snake.play());
  ok = await until(A.p, () => __snake.pub.active, 30000) && await until(B.p, () => __snake.pub.active, 30000);
  const pa = await A.p.evaluate(() => __snake.pub), pb = await B.p.evaluate(() => __snake.pub);
  res('public shard', ok && /^bobo-snake-pub-\d+$/.test(pa.topic || ''), JSON.stringify(pa), JSON.stringify(pb));
  if(pa.topic === pb.topic){
    const [qa, qb] = await Promise.all([sees(A.p, 'Samir'), sees(B.p, 'Sara')]);
    res('public: both see each other', qa && qb);
  }
  const tr = await A.p.evaluate(() => __snake.mp);
  log('A traffic: sent', tr.tx, 'received', tr.rx);
  res('http broadcast posts', posts.length === 0, posts.length);
  res('csp', (await A.p.evaluate(() => window.__csp.length)) + (await B.p.evaluate(() => window.__csp.length)) === 0);
  res('page errors', errs.length === 0, errs.slice(0, 10).join(' | ') || 'none');
  await b.close();
})();
