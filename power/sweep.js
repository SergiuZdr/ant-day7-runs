// node sweep.js OUT.jsonl "1 2 3" cfgfile [P]
const { spawn } = require('child_process'); const fs = require('fs');
const [OUT, SEEDS, CF, P = '6'] = process.argv.slice(2);
const jobs = []; for (const l of fs.readFileSync(CF, 'utf8').split('\n')) { if (!l.trim()) continue; for (const s of SEEDS.split(/\s+/)) jobs.push([s, l.trim()]) }
let i = 0, live = 0; fs.mkdirSync(__dirname + '/logs', { recursive: true });
const next = () => { while (live < +P && i < jobs.length) { const [s, c] = jobs[i++]; live++;
  const ch = spawn('node', ['run.js', s, c], { cwd: __dirname, stdio: ['ignore', 'pipe', fs.openSync('logs/' + s + '-' + i + '.err', 'w')], env: { ...process.env, V: '1' } }); let o = '';
  ch.stdout.on('data', d => o += d); ch.on('close', () => { live--; const l = o.trim().split('\n').pop();
    try { const r = JSON.parse(l); fs.appendFileSync(OUT, JSON.stringify({ cfg: JSON.parse(c), r }) + '\n'); console.error(s, r.power, c) } catch (e) { console.error('FAIL', s, c) }
    if (i >= jobs.length && live === 0) process.exit(0); next() }) } };
next();
