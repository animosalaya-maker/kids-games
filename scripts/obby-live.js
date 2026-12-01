/* «أوبي بوبو» on the real server: two kids with server names open obby/?c=clouds (public shard `bobo-obby-clouds-pub-<n>`),
   both on the same shard, each sees the other on the course with the server name and the flag number; one moves to another
   course and is gone from the other's course. Only realtime messages, nothing through HTTP /api/broadcast, no page errors. */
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
    await p.goto(SITE + 'obby/?q=0&c=clouds');
    return { p, ctx, me };
  };
  const A = await mk('A', 'Sara'), B = await mk('B', 'Samir');
  for(const [n, K] of [['A', A], ['B', B]]) res(n + ' on the public course', await until(K.p, () => window.__obby && __obby.state === 'play' && __obby.pub.active, 40000), JSON.stringify(await K.p.evaluate(() => window.__obby && __obby.pub)));
  res('same shard', await A.p.evaluate(() => __obby.pub.topic) === await B.p.evaluate(() => __obby.pub.topic), await A.p.evaluate(() => __obby.pub.topic));
  await B.p.evaluate(() => __obby.hero('samir'));
  const idA = await A.p.evaluate(() => __obby.mp.id), idB = await B.p.evaluate(() => __obby.mp.id);
  await A.p.evaluate(() => { __obby.restart(); __obby.cp(2); });
  await B.p.evaluate(() => { __obby.restart(); __obby.cp(1); });
  res('A sees Samir', await until(A.p, id => __obby.remotes.some(r => r.id === id && r.who === 'Samir' && r.vis && r.hero === 'samir'), 30000, idB), JSON.stringify(await A.p.evaluate(() => __obby.remotes)));
  res('B sees Sara', await until(B.p, id => __obby.remotes.some(r => r.id === id && r.who === 'Sara' && r.vis), 30000, idA), JSON.stringify(await B.p.evaluate(() => __obby.remotes)));
  res('B sees A at flag 2', await until(B.p, id => __obby.remotes.some(r => r.id === id && r.s === 2), 15000, idA));
  // A walks: B sees A's position follow
  const a0 = await A.p.evaluate(() => __obby.P);
  await A.p.evaluate(() => __obby.cp(3)); await A.p.waitForTimeout(500);
  const a1 = await A.p.evaluate(() => __obby.P);
  res('B sees A move to flag 3', await until(B.p, ([id, x, z]) => __obby.remotes.some(r => r.id === id && Math.hypot(r.x - x, r.z - z) < 1.5 && r.s === 3), 15000, [idA, a1.x, a1.z]), JSON.stringify(a0), JSON.stringify(a1));
  res('kids chip says 2', await until(A.p, () => __obby.pub.kids === 2, 10000), await A.p.evaluate(() => __obby.pub.chip));
  await A.p.waitForTimeout(1500);
  await A.p.screenshot({ path:'obby-live-A.png' }); await B.p.screenshot({ path:'obby-live-B.png' });
  // B goes to another course: A no longer sees B on clouds
  await B.p.evaluate(() => __obby.play('sea'));
  res('B on the sea shard', await until(B.p, () => __obby.pub.active && /bobo-obby-sea-pub-/.test(__obby.pub.topic), 30000), await B.p.evaluate(() => __obby.pub.topic));
  res('A: B gone from clouds', await until(A.p, id => !__obby.remotes.some(r => r.id === id && r.vis), 40000, idB));
  res('no /api/broadcast for gameplay', posts.length === 0, posts.length);
  res('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
