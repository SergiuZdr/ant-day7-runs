// open the game headless with the sim on the main thread; rAF throttled (render every 2 s) to save CPU
const pw = require('playwright-core');
const fs = require('fs');
const CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
module.exports = async function open(seed = 1, url = process.env.GAME_URL || 'https://beta.antarchitectgame.com/') {
  const o = { headless: true }; if (fs.existsSync(CH) && process.env.CHROME !== 'bundled') o.executablePath = CH;
  const browser = await (process.env.CHROME === 'bundled' ? require('playwright') : pw).chromium.launch(o);
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.error('PAGEERR', e.message));
  page.__build = '';
  page.on('request', q => { const m = q.url().match(/index-[^/?]*\.js/); if (m) page.__build = m[0] });
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => setTimeout(() => raf(cb), 2000);
    const ok = Object.keys;
    Object.keys = function (o) { if (o && o.sim && 'instantBuilding' in o && 'sandbox' in o) { window.__sim = o.sim; window.__rp = o } return ok.call(this, o) };
  });
  for (let k = 0; ; k++) { try { await page.goto(`${url}?go=1&simWorker=0&seed=${seed}`, { waitUntil: 'load', timeout: 120000 }); break } catch (e) { if (k >= 3) throw e; await new Promise(r => setTimeout(r, 10000)) } }
  await page.getByText('Guest play').click({ timeout: 8000 }).catch(() => { });
  await page.getByText('New colony').click({ timeout: 3000 }).catch(() => { });
  await page.waitForFunction(() => window.__sim && window.ants && window.ants.replay, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  return { browser, page };
};
