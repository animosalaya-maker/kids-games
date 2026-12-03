/* «بلدة بوبو» on the real server: two kids with server names open town/?play=1 (public shard `bobo-town-pub-<n>`),
   both on the same shard; each sees the other with the server name, role, title and position; a house claim, a dance, a gift and
   a bus ride travel across; a friend room (?host) can be joined by number. Only realtime messages, no /api/broadcast, no page errors. */
const { chromium, devices } = require('playwright');
const SITE = process.env.SITE || 'http://localhost:8765/';
const log = (...a) => console.log(...a);
let fails = 0;
const res = (n, c, ...a) => { log('RESULT ' + n + ':', c ? 'PASS' : 'FAIL', ...a); if(!c) fails++; };
const until = async (p, fn, ms = 15000, arg) => { const t0 = Date.now(); while(Date.now() - t0 < ms){ try{ if(await p.evaluate(fn, arg)) return true; }catch(e){} await p.waitForTimeout(400); } return false; };
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'] });
  const errs = [], posts = [];
  const mk = async (n, name) => {
    const ctx = await b.newContext({ ...devices['Pixel 7'], viewport:{ width:800, height:370 }, locale:'ar' }); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(n + ' PAGEERR ' + e.message));
    p.on('request', r => { if(/api\/broadcast/.test(r.url()) && !/bobo-inbox/.test(r.postData() || '')) posts.push(n); });
    await p.goto(SITE + 'friends/'); await p.waitForTimeout(1500);
    const me = await p.evaluate(async nm => { const m = await Friends.me(); const r = await Friends.setName(nm); return { code:m.code, name:r.name }; }, name);
    log(n, JSON.stringify(me));
    await p.goto(SITE + 'town/?play=1');
    return { p, ctx, me };
  };
  const A = await mk('A', 'Sara'), B = await mk('B', 'Samir');
  for(const [n, K] of [['A', A], ['B', B]]) res(n + ' in the public town', await until(K.p, () => window.__town && __town.state === 'play' && __town.pub.active, 40000), JSON.stringify(await K.p.evaluate(() => window.__town && __town.pub)));
  res('same shard', await A.p.evaluate(() => __town.pub.topic) === await B.p.evaluate(() => __town.pub.topic), await A.p.evaluate(() => __town.pub.topic));
  const idA = await A.p.evaluate(() => __town.mp.id), idB = await B.p.evaluate(() => __town.mp.id);
  await A.p.evaluate(() => __town.tp(0, 9, 0));
  await B.p.evaluate(() => { __town.tp(2, 12, Math.PI); __town.role(1); __town.title(1); });
  res('A sees Samir (doctor, title)', await until(A.p, id => __town.remotes.some(r => r.id === id && r.who === 'Samir' && r.vis && r.rl === 1 && r.ti === 1 && Math.abs(r.x - 2) < 1.5), 30000, idB), JSON.stringify(await A.p.evaluate(() => __town.remotes)));
  res('B sees Sara', await until(B.p, id => __town.remotes.some(r => r.id === id && r.who === 'Sara' && r.vis), 30000, idA), JSON.stringify(await B.p.evaluate(() => __town.remotes)));
  res('kids chip says 2', await until(A.p, () => __town.pub.kids === 2, 10000), await A.p.evaluate(() => __town.pub.chip));
  // B dances
  await B.p.evaluate(() => __town.emote(4));
  res('A sees B dance', await until(A.p, id => __town.remotes.some(r => r.id === id && r.a === 4), 10000, idB));
  await B.p.evaluate(() => __town.stand());
  // A gives B an ice cream
  await A.p.evaluate(() => { __town.item(2); __town.tp(1.2, 11, 0); }); await A.p.waitForTimeout(1200);
  await A.p.evaluate(() => __town.doAct());
  res('B got the gift', await until(B.p, () => __town.P.item === 2, 10000), JSON.stringify(await B.p.evaluate(() => __town.P)));
  // B moves into house 3 and locks it: A sees the owner, colour and the closed door
  await B.p.evaluate(() => { __town.moveIn(3); __town.paint(6); __town.lock(1); });
  res('A sees B house locked', await until(A.p, id => { const h = __town.houses[3]; return h.owner === id && h.c === 6 && h.lk === 1 && h.solid; }, 15000, idB), JSON.stringify(await A.p.evaluate(() => __town.houses[3])));
  await B.p.evaluate(id => __town.invite(id), idA);
  res('invited A can pass', await until(A.p, () => !__town.houses[3].solid, 15000));
  // A drives a bus, B rides along
  await A.p.evaluate(() => { __town.tp(0, 30, 0); __town.spawn('bus'); __town.enter(); });
  await B.p.evaluate(() => __town.tp(0, 27, 0));
  res('B sees A driving the bus', await until(B.p, id => __town.remotes.some(r => r.id === id && r.vk === 1 && r.drv === 1 && r.veh), 15000, idA));
  await B.p.evaluate(id => __town.ride(id, 1), idA);
  await A.p.evaluate(() => __town.input(0, -1)); await A.p.waitForTimeout(2500); await A.p.evaluate(() => __town.input(null)); await A.p.waitForTimeout(1500);
  const va = await A.p.evaluate(() => __town.veh), pb = await B.p.evaluate(() => __town.P);
  res('B rides in A bus', Math.hypot(va.x - pb.x, va.z - pb.z) < 4, JSON.stringify(va), JSON.stringify(pb));
  res('A sees B as passenger', await until(A.p, ([id, me]) => __town.remotes.some(r => r.id === id && r.rd === me), 10000, [idB, idA]));
  await A.p.screenshot({ path:'town-live-A.png' }); await B.p.screenshot({ path:'town-live-B.png' });
  // friend room: A hosts, B joins by number
  await A.p.evaluate(() => __town.mpLeave()); await B.p.evaluate(() => __town.mpLeave());
  await A.p.evaluate(() => { __town.mpMenu(); __town.mpCreate(); });
  res('A made a room', await until(A.p, () => __town.mp.active && /^\d{4}$/.test(__town.mp.code || '') && __town.mpScreen === 'lobby', 30000), JSON.stringify(await A.p.evaluate(() => [__town.mp, __town.mpErr])));
  const code = await A.p.evaluate(() => __town.mp.code);
  await B.p.evaluate(c => { __town.mpMenu(); __town.mpJoin(c); }, code);
  res('B joined the room', await until(B.p, () => __town.mp.active && __town.mpScreen === 'lobby', 30000), JSON.stringify(await B.p.evaluate(() => [__town.mp, __town.mpErr])));
  await A.p.evaluate(() => __town.mpGo()); await B.p.evaluate(() => __town.mpGo());
  res('room: A sees Samir', await until(A.p, id => __town.remotes.some(r => r.id === id && r.who === 'Samir' && r.vis), 20000, idB), JSON.stringify(await A.p.evaluate(() => __town.remotes)));
  res('no /api/broadcast for gameplay', posts.length === 0, posts.length);
  res('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
