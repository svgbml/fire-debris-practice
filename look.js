// node look.js    (needs Playwright, which is not part of the tool)
// Does exercises of each kind in a real browser, with mouse and keyboard, and saves pictures in shots/.
// Fails on an error in the program, a refused connection, a wrong score or a page that is wider than the screen.
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
const views = [['nl-NL', 'light', 1280, 800], ['en-GB', 'dark', 1280, 800], ['nl-NL', 'dark', 390, 844], ['en-GB', 'light', 390, 844]];
for (const f of ['fire', 'gc', 'exercise']) require(`./${f}.js`);
const find = (start, ok) => { for (let i = 0; i < 9999; i++) { const code = `${start}-${String(i).padStart(4, '0')}`; if (ok(Exercise.build(code))) return code; } throw new Error(start); };
// One of every shape, every statement, every class and every burned material.
const codes = [...['cone', 'column', 'v', 'u'].map((s) => find('W2', (e) => e.shape === s)), find('W3', (e) => e.opening), find('W3', (e) => e.shape === 'vent' && !e.opening),
  ...Object.keys(Exercise.CLAIMS).map((c) => find(Exercise.CLAIMS[c].when.includes('short') ? 'R2' : Exercise.CLAIMS[c].when.includes('pre') ? 'R1' : 'R3', (e) => e.claim === c)), find('R3', (e) => e.claim === 'spall' && e.state === 'long'),
  ...['gasoline', 'distillate', 'isoparaffinic', 'naphthenic', 'aromatic', 'alkane', 'oxygenated'].map((c) => find('C2', (e) => e.cls === c)), ...['wood', 'carpet', 'plastic'].map((m) => find('C3', (e) => !e.liquid && e.material === m)), find('C3', (e) => e.cls === 'gasoline' && e.own), 'C1-0001'];
(async () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const browser = await chromium.launch(), problems = [];
  await Promise.all(views.map(async ([locale, colorScheme, width, height]) => {
    const name = `${locale.slice(0, 2)}-${colorScheme}-${width}`;
    const context = await browser.newContext({ locale, colorScheme, viewport: { width, height }, deviceScaleFactor: 1 });
    await context.route(/^https?:/, (r) => r.abort()); // no real requests during a test
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const check = (ok, what) => { if (!ok) problems.push(`${name}: ${what}`); };
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) problems.push(`${name}: ${m.text()}`); });
    await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
    const shot = async (part) => {
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(over <= 0, `${part}: ${over} px too wide`);
      await page.screenshot({ path: `${__dirname}/shots/${name}-${part}.png`, fullPage: true });
    };
    const open = async (code) => { await page.fill('#code', code); await page.press('#code', 'Enter'); check(await page.evaluate(() => ex.code) === code, `${code} did not open`); };
    for (const code of codes) {
      await open(code);
      await shot(code);
      for (let n = 0; n < 5; n++) { // press the right answer, found through the key
        const target = await page.evaluate(() => {
          const groups = [...document.querySelectorAll('#task .answers')], last = groups.at(-1);
          if (last.querySelector('button:disabled')) return null;
          const key = ex.mode === 'W' ? [['cone', 'column', 'v', 'u', 'vent'].indexOf(ex.shape), ['near', 'far', 'none'].indexOf(ex.fuel), ...(ex.stage ? [['early', 'ceiling', 'full'].indexOf(ex.stage)] : []), ['left', 'right'].indexOf(ex.heatFrom)][groups.length - 1]
            : ex.mode === 'R' ? [ex.quarter === 'none' ? 4 : ex.quarter, ex.claimOk ? 0 : 1][groups.length - 1] : null;
          if (key !== null) return [groups.length - 1, key];
          const want = groups.length === 1 ? t(ex.cls) : groups.length === 2 && ex.range ? t(ex.range) : t('rep_' + ex.report);
          return [groups.length - 1, [...last.querySelectorAll('button')].findIndex((b) => b.textContent === want)];
        });
        if (!target) break;
        await page.locator('#task .answers').nth(target[0]).locator('button').nth(target[1]).click();
      }
      check(await page.locator('#task .bad').count() === 0 && await page.locator('#task .good').count() >= 2, `${code}: not everything was right`);
      if (code[0] === 'C') await page.selectOption('#compare', code[1] === '1' ? 'whiteSpirit' : 'control');
      await shot(`${code}-done`);
    }
    // Peaks: a click on the highest one gives its name; the keyboard moves on; a range can be chosen.
    await open('C1-0001');
    await page.locator('#chart').scrollIntoViewIfNeeded();
    await page.evaluate(() => $('chart').scrollIntoView());
    const spot = await page.evaluate(() => { const c = [...ex.sample.list].sort((a, b) => b[2] - a[2])[0], b = $('chart').getBoundingClientRect(), s = chart.ri(1) - chart.ri(0); return [b.left + (c[0] - chart.ri(0)) / s, b.top + 100, c[3].split('|').at(lang === 'nl' ? 0 : -1)]; });
    await page.mouse.click(spot[0], spot[1]);
    check((await page.locator('#peak').textContent()).startsWith(spot[2]), `peak: ${await page.locator('#peak').textContent()} instead of ${spot[2]}`);
    const before = await page.locator('#peak').textContent();
    await page.focus('#chart'); await page.keyboard.press('ArrowLeft');
    check(await page.locator('#peak').textContent() !== before, 'the keyboard does not move to another peak');
    await page.locator('#zoom input').nth(2).check({ force: true });
    await shot('zoom');
    // A wrong answer, the keyboard, a wrong code and the help.
    await open('W1-0001');
    await page.locator('#task .answers button').nth(await page.evaluate(() => (ex.shape === 'cone' ? 1 : 0))).focus();
    await page.keyboard.press('Enter');
    check(await page.locator('#task .bad').count() === 1, 'a wrong answer was not shown');
    check(await page.evaluate(() => !!document.activeElement.closest('#task')), 'the keyboard lost its place');
    await page.fill('#code', 'X9'); await page.press('#code', 'Enter');
    check((await page.locator('#status').textContent()).includes('C2-4821'), 'no message for a bad code');
    await page.click('#help');
    await shot('help');
    check(await page.locator('#results tr').count() > 9, 'results are missing');
    // The link to the progress page carries the same totals as the table; the feedback link carries no answers.
    const sent = await page.evaluate(() => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob($('progressLink').querySelector('a').href.split('=')[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))));
    const kept = await page.evaluate(() => Object.values(recall('results')).reduce(([r, n], x) => [r + x[1], n + x[0]], [0, 0]));
    check(sent.t === TOOL.id && sent.p.reduce((s, p) => s + p[2], 0) === kept[0] && sent.p.reduce((s, p) => s + p[3], 0) === kept[1] && kept[0] === kept[1] - 1, `progress link: ${JSON.stringify(sent)}`);
    const feedback = decodeURIComponent(await page.locator('#feedback a').getAttribute('href'));
    check(feedback.startsWith(`https://github.com/svgbml/${TOOL.id}/issues/new?body=`) && feedback.includes(TOOL.version) && !/W1-0001|C1-0001/.test(feedback), `feedback link: ${feedback}`);
    await context.close();
  }));
  await browser.close();
  console.log(codes.join(' '));
  console.log(problems.length ? problems.join('\n') : 'No problems. Now look at the pictures in shots/.');
  process.exitCode = problems.length ? 1 : 0;
})();
