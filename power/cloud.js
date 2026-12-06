// cloud job: run a slice of (seed x cfg) games, PAR at a time. env JOBS, JOB, SEEDS (space list), CFGS (JSON array), PAR, OUT
const { spawn } = require('child_process'); const fs = require('fs');
const seeds = process.env.SEEDS.split(/[\s,]+/).filter(Boolean), cfgs = JSON.parse(process.env.CFGS);
const all = []; for (const c of cfgs) for (const s of seeds) all.push([s, JSON.stringify(c)]);
const J = +process.env.JOBS, j = +process.env.JOB - 1; const mine = all.filter((_, i) => i % J === j);
fs.mkdirSync(process.env.OUT, { recursive: true }); const OUT = process.env.OUT + '/res.jsonl';
let i = 0, live = 0; const PAR = +(process.env.PAR || 2);
const next = () => { if (i >= mine.length && live === 0) process.exit(0);
  while (live < PAR && i < mine.length) { const [s, c] = mine[i++]; live++; const k = i;
    const rep = process.env.KEEP ? `${process.env.OUT}/rep-${s}-${k}.json` : '';
    const ch = spawn('node', [__dirname + '/run.js', s, c, '63000', ...(rep ? [rep] : [])], { env: { ...process.env, CHROME: 'bundled' } }); let o = '';
    ch.stdout.on('data', d => o += d); ch.stderr.on('data', d => process.stderr.write(d));
    ch.on('close', () => { live--; const l = o.trim().split('\n').pop();
      try { const r = JSON.parse(l); r.rep = rep; fs.appendFileSync(OUT, JSON.stringify({ cfg: JSON.parse(c), r }) + '\n'); console.log(s, r.power, c);
        if (rep && r.power < +process.env.KEEP) fs.rmSync(rep, { force: true }) } catch (e) { console.log('FAIL', s, c) }
      next() }) } };
next();
