// Pictures and frame times of any page. The dev server must be running (npm run dev, port 5190).
//   tools/snap PAGE OUT.png [--size=1440x900|phone] [--wait=1500] [--eval="js run in the page"] [--then=800] [--fps]
//   --eval may be repeated: after each one it waits --then ms and saves OUT-1.png, OUT-2.png, ...
//   Chrome is looked for at /usr/bin/google-chrome; set CHROME if yours is somewhere else.
import { chromium } from 'playwright-core';
const [page, out, ...rest] = process.argv.slice(2);
const opt = (n, d) => rest.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const evals = rest.filter((a) => a.startsWith('--eval=')).map((a) => a.slice(7));
const phone = opt('size', '') === 'phone';
const [w, h] = phone ? [390, 844] : opt('size', '1440x900').split('x').map(Number);
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--headless=new', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--no-first-run'] });
try {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
  const p = await c.newPage(); const errs = [];
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text().slice(0, 600)));
  p.on('pageerror', (e) => errs.push(`PAGE ${e.message}`));
  await p.goto(new URL(page, 'http://127.0.0.1:5190/').href, { waitUntil: 'load' });
  await p.waitForTimeout(Number(opt('wait', 1500)));
  const fps = async () => { const r = await p.evaluate(() => new Promise((ok) => { const t = []; let a = performance.now(); const f = (n) => { t.push(n - a); a = n; t.length < 90 ? requestAnimationFrame(f) : ok(t.slice(5).sort((x, y) => x - y)); }; requestAnimationFrame(f); })); return `frame ms: median ${r[42].toFixed(1)}, worst ${r.at(-1).toFixed(1)}`; };
  await p.screenshot({ path: out }); console.log('saved', out, rest.includes('--fps') ? await fps() : '');
  for (const [i, e] of evals.entries()) {
    const r = await p.evaluate(e); if (r !== undefined) console.log(JSON.stringify(r));
    await p.waitForTimeout(Number(opt('then', 800)));
    const o = out.replace(/\.png$/, `-${i + 1}.png`); await p.screenshot({ path: o }); console.log('saved', o, rest.includes('--fps') ? await fps() : '');
  }
  console.log(errs.length ? [...new Set(errs)].join('\n') : 'no console errors');
} finally { await b.close(); }
