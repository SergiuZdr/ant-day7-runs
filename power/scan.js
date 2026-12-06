// node scan.js START END WORKERS CHUNK -> scan-out/out-W.csv: seed,sapAll,sapIn,sap15,sap25,brownIn,brown15,tanIn,rocksNear,sapDistSum10
const { chromium } = require('playwright-core'); const fs = require('fs');
const [START, END, W, CH] = process.argv.slice(2).map(Number); fs.mkdirSync('scan-out', { recursive: true });
const FN = `(a,b)=>{const C=window.__C;const out=[];
for(let sd=a;sd<b;sd++){const s=new C(sd);const cl=s.terrain.clay,V=160,G=s.nest.grid,P=s.pheromones;const q=s.royal,rx=q.cx/8,ry=(q.cy-228)/8;
 const D=(x,y)=>Math.hypot(x-rx,(y-ry)*1.3);let bi=0,b15=0,ti=0,rk=0;
 for(let i=0;i<cl.length;i++){const x=i%V,y=(i/V)|0;if(cl[i]===1&&G[i]===-1){if(P.contains(x,y))bi++;if(D(x,y)<15)b15++}if(cl[i]===2&&P.contains(x,y))ti++;if(G[i]===-2&&D(x,y)<20)rk++}
 let si=0,s15=0,s25=0;const ds=[];for(const z of s.seeds){const x=(z.cell%1280)>>3,y=((Math.floor(z.cell/1280)-228)>>3);if(P.contains(x,y))si++;const d=D(x,y);if(d<15)s15++;if(d<25)s25++;ds.push(d)}
 ds.sort((a,b)=>a-b);const d10=ds.slice(0,30).reduce((a,b)=>a+b,0);
 out.push([sd,s.seeds.length,si,s15,s25,bi,b15,ti,rk,d10.toFixed(0)].join(','))}
return out.join('\\n')}`;
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const chunks = []; for (let a = START; a < END; a += CH) chunks.push(a); let next = 0;
  async function worker(w) {
    const p = await b.newPage({ viewport: { width: 400, height: 300 } });
    await p.addInitScript(() => { const ok = Object.keys; Object.keys = function (o) { if (o && o.sim && 'instantBuilding' in o && 'sandbox' in o && !window.__C) { window.__C = o.sim.constructor; window.requestAnimationFrame = () => 0 } return ok.call(this, o) } });
    await p.goto('https://beta.antarchitectgame.com/?go=1&simWorker=0&seed=1', { waitUntil: 'load' });
    await p.getByText('Guest play').click({ timeout: 8000 }).catch(() => { });
    for (let i = 0; i < 120 && !(await p.evaluate(() => !!window.__C)); i++) await p.waitForTimeout(500);
    while (next < chunks.length) { const a = chunks[next++]; const r = await p.evaluate(`(${FN})(${a},${Math.min(a + CH, END)})`); fs.appendFileSync(`scan-out/out-${w}.csv`, r + '\n'); if (w === 0) console.log(new Date().toISOString(), a) }
    await p.close() }
  await Promise.all(Array.from({ length: W }, (_, w) => worker(w))); await b.close(); console.log('ALL DONE') })();
