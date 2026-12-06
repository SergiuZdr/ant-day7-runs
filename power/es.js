// es.js: elite search for nnsbot (one small net per day). Score = power at tick 63000 (what the power board records).
// Generation 0 has zero output weights, so it plays exactly like the base sbot config.
// Each generation mutates one day's net (sometimes two adjacent days), plays POP candidates, keeps the best if >= current.
// node es.js <seed> '<cfg json>' <outdir> [par] [pop] [sigma]   env: RS (random seed), MAXMIN (stop after N minutes), START (pol file)
const { spawn } = require('child_process'); const fs = require('fs'), path = require('path');
const [seed, cfgS, out, par = '4', pop = '8', sig0 = '0.1'] = process.argv.slice(2);
const PAR = +par, POP = +pop, SIG = +sig0, D = 7, T0 = Date.now();
const I = 20, H = 10, O = 13, NP = H * I + H + O * H + O, HID = H * I + H;
fs.mkdirSync(out, { recursive: true });
let rs = +(process.env.RS || 4242); const rnd = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff };
const gauss = () => { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()) };
const net = t => ({ W1: t.slice(0, H * I), b1: t.slice(H * I, HID), W2: t.slice(HID, HID + O * H), b2: t.slice(HID + O * H) });
const log = o => { const l = JSON.stringify(Object.assign({ t: new Date().toTimeString().slice(0, 8) }, o)); fs.appendFileSync(path.join(out, 'log.jsonl'), l + '\n'); console.log(l) };
let nTmp = 0;
function play(pol, rep) { return new Promise(res => {
  const nf = path.join(out, `net-${process.pid}-${nTmp++}.json`); fs.writeFileSync(nf, JSON.stringify(pol.map(net)));
  const args = [path.join(__dirname, 'run.js'), seed, cfgS, '63000', ...(rep ? [rep] : [])];
  const ch = spawn('node', args, { env: { ...process.env, BOT: 'nnsbot', NET: nf }, stdio: ['ignore', 'pipe', 'ignore'] }); let o = '';
  ch.stdout.on('data', d => o += d);
  ch.on('close', () => { fs.rmSync(nf, { force: true }); try { const r = JSON.parse(o.trim().split('\n').pop()); res({ end: r.tick >= 63000 && !r.err ? r.power : 0, err: r.err, n: r.n }) } catch (e) { res({ end: 0, err: 'noparse' }) } }) }) }
async function pool(c) { const r = new Array(c.length); let k = 0; await Promise.all(Array.from({ length: PAR }, async () => { while (k < c.length) { const i = k++; r[i] = await play(c[i]) } })); return r }
(async () => {
  const stF = path.join(out, 'state.json');
  let st = fs.existsSync(stF) ? JSON.parse(fs.readFileSync(stF, 'utf8')) : null;
  if (!st) { let pol = process.env.START ? JSON.parse(fs.readFileSync(process.env.START, 'utf8')).pol
      : Array.from({ length: D }, () => Array.from({ length: NP }, (_, i) => i < H * I ? gauss() * 0.3 : 0));
    const r = await play(pol); log({ init: r.end, err: r.err }); if (r.err || !r.end) process.exit(1); st = { gen: 0, pol, best: r.end, init: r.end, lastImp: 0 } }
  if (st.rs) rs = st.rs;
  while (true) {
    const t0 = Date.now(), cands = [], tags = [];
    for (let k = 0; k < POP; k++) { const d = Math.floor(rnd() * D), two = rnd() < 0.3 && d < D - 1, sg = SIG * [0.5, 1, 2][k % 3], outOnly = k % 2;
      const pol = st.pol.map(t => t.slice());
      for (const dd of two ? [d, d + 1] : [d]) for (let i = 0; i < NP; i++) { if (outOnly && i < HID) continue; if (rnd() > 0.3) continue; pol[dd][i] += sg * (i < HID ? 1 : 3) * gauss() }
      cands.push(pol); tags.push('d' + (d + 1) + (two ? '+' : '')) }
    const res = await pool(cands); const f = res.map(r => r.end);
    const errs = res.filter(r => r.err).length;
    if (errs > POP / 2) { log({ skip: true, errs, err: String(res.find(r => r.err).err).slice(0, 150) }); await new Promise(r => setTimeout(r, 30000)); continue }
    const gi = f.indexOf(Math.max(...f)); st.gen++; let acc = '';
    if (f[gi] > st.best) { const rp = path.join(out, `tmp-rep.json`); const v = await play(cands[gi], rp);
      if (v.end > st.best) { st.best = v.end; st.pol = cands[gi]; st.lastImp = st.gen; acc = 'NEW ' + v.end;
        fs.renameSync(rp, path.join(out, `s${seed}-nn-b${v.end}.json`)); fs.writeFileSync(path.join(out, `pol-b${v.end}.json`), JSON.stringify({ pol: st.pol, best: st.best, seed, cfg: JSON.parse(cfgS) })) }
      else { acc = 'norepeat ' + v.end; fs.rmSync(rp, { force: true }) } }
    else if (f[gi] === st.best) st.pol = cands[gi];
    st.rs = rs; fs.writeFileSync(stF, JSON.stringify(st));
    const s2 = [...f].sort((a, b) => b - a);
    log({ gen: st.gen, max: s2[0], med: s2[POP >> 1], day: tags[gi], best: st.best, acc, errs, sec: Math.round((Date.now() - t0) / 1000) });
    if (fs.existsSync(path.join(out, 'STOP'))) break;
    if (process.env.MAXMIN && Date.now() - T0 > +process.env.MAXMIN * 60000) { log({ stop: 'time', best: st.best }); break }
  }
})();
