// node run.js SEED '{cfg}' [end] [replayOut]
const open = require('./open'); const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const seed = +process.argv[2] || 1, cfg = JSON.parse(process.argv[3] || '{}'), end = +(process.argv[4] || 63000);
  const { browser, page } = await open(seed); const t0 = Date.now(); setTimeout(() => { console.error('TIMEOUT'); process.exit(2) }, +(process.env.TMO || 600000)).unref();
  await page.locator('button[aria-label="Pause"]').first().click({ timeout: 5000 }).catch(e => console.error('nopause'));
  { const a = await page.evaluate(() => window.__sim.tick); await page.waitForTimeout(1500); const b = await page.evaluate(() => window.__sim.tick); if (a !== b) console.error('NOT PAUSED', a, b) }
  await page.evaluate(async (S0) => { const R = window.ants.replay; let n = 0; while (window.__sim.tick < S0 && n++ < 3000) { const t = window.__sim.tick; await R.step(Math.min(150, S0 - t)); if (window.__sim.tick === t) await new Promise(r => setTimeout(r, 100)) } }, +(process.env.BOTSTART || 600));
  console.error('build', page.__build, 'start', await page.evaluate(() => window.__sim.tick));
  if (process.env.NET) await page.evaluate(n => { window.__NN = n }, JSON.parse(fs.readFileSync(process.env.NET, 'utf8')));
  await page.evaluate(`(()=>{${fs.readFileSync(__dirname + '/' + (process.env.BOT || 'sbot') + '.js', 'utf8')}})()`);
  await page.evaluate(([c, e]) => { window.__C2.cfg = Object.assign(window.__C2.cfg, c); window.__runC2(e) }, [cfg, end]);
  let last = 0;
  for (;;) { await sleep(2000); const r = await page.evaluate(() => ({ d: window.__C2.done, e: window.__C2.err, t: window.__sim.tick, p: window.__sim.stats().power, w: window.__sim.stats().workers }));
    if (process.env.V && r.t - last >= 9000) { last = r.t; console.error('t', r.t, 'power', r.p, 'workers', r.w, ((Date.now() - t0) / 1000 | 0) + 's') }
    if (r.d || r.e) break }
  const st = await page.evaluate(() => window.__stC2()); st.sec = ((Date.now() - t0) / 1000 | 0); st.seed = seed; st.build = page.__build; const ts = st.ts; delete st.ts; if (!process.env.LEDGER) delete st.ledger;
  console.log(JSON.stringify(st));
  if (process.env.TS) for (const r of ts || []) console.log(r.join('\t'));
  if (process.env.LOG) console.log(JSON.stringify(await page.evaluate(() => window.__C2.log.slice(-150))));
  if (process.argv[5]) { const rep = await page.evaluate(() => { const x = window.ants.replay.export(); return typeof x === 'string' ? x : JSON.stringify(x) }); fs.writeFileSync(process.argv[5], rep) }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1) });
