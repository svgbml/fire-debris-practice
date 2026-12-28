// node --test    (only invented data)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
for (const f of ['kit-text', 'kit', 'fire', 'gc', 'exercise', 'draw', 'text']) require(`./${f}.js`);
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, 'utf8');
const codes = (mode, n, levels = [1, 2, 3]) => levels.flatMap((l) => Array.from({ length: n }, (_, i) => `${mode}${l}-${String(i).padStart(4, '0')}`));
const { WALL, ROOM } = Fire;

// Measures the drawn pattern the way a person does: how wide is the dark part at a height?
function widths(ex, field) {
  return (y) => { let n = 0; for (let x = Math.max(0, ex.x - 1.8); x < Math.min(WALL.w, ex.x + 1.8); x += 0.02) if (field(x, y) > 0.68) n += 0.02; return n; };
}
test('wall: the shape can be read back from the drawn heat', () => {
  const seen = {};
  for (const code of codes('W', 120)) {
    const ex = Exercise.build(code), field = Fire.wallField(ex), at = widths(ex, field), mean = (a, b) => { let s = 0; for (let i = 0; i < 5; i++) s += at(a + ((b - a) * i) / 4) / 5; return s; };
    let corner = 0; for (let y = 0.2; y < 1.4; y += 0.2) corner += (field(0.15, y) + field(4.85, y)) / 14;
    const low = mean(0.03, 0.2), middle = mean(0.8, 1.1), high = mean(1.6, 1.85);
    const read = corner > 0.55 ? 'vent' : low < 0.05 ? 'u' : high < 0.05 ? 'cone' : high > low * 1.45 ? 'v' : 'column';
    assert.equal(read, ex.shape, `${code}: ${[low, middle, high, corner].map((v) => v.toFixed(2))}`);
    assert.equal(ex.fuel, { cone: 'near', column: 'near', v: 'near', u: 'far', vent: 'none' }[read]);
    seen[read] = (seen[read] ?? 0) + 1;
    if (ex.object) { // the wall behind the cabinet is lighter on the side away from the fire
      const o = ex.object, y = 0.4, l = field(o.x - 0.1, y), r = field(o.x + o.w + 0.1, y);
      assert.equal(ex.heatFrom, l > r ? 'left' : 'right', code);
      assert.ok(Math.abs(l - r) > 0.1, `${code}: shadow too weak`);
    }
  }
  assert.equal(Object.keys(seen).length, 5);
});

test('room: the quarter follows from the V and the furniture; after a long fire it does not', () => {
  const seen = {};
  for (const code of codes('R', 120)) {
    const ex = Exercise.build(code), { floor, wall } = Fire.roomField(ex);
    seen[ex.state] = (seen[ex.state] ?? 0) + 1;
    assert.equal(ex.quarter === 'none', ex.state === 'long', code);
    if (ex.state === 'long') { // another origin gives exactly the same picture
      const other = Fire.roomField({ ...ex, origin: [ROOM.w - ex.origin[0], ROOM.d - ex.origin[1]], near: Fire.opposite[ex.near], nearU: 1 });
      for (let x = 0.1; x < ROOM.w; x += 0.35) for (let y = 0.1; y < ROOM.d; y += 0.35) assert.equal(floor(x, y), other.floor(x, y), code);
      for (const s of Fire.SIDES) for (let u = 0.1; u < Fire.long(s); u += 0.35) assert.equal(wall(s, u, 1), other.wall(s, u, 1), code);
      continue;
    }
    // The V: low on a wall, away from the openings and from the place opposite the door.
    let best = [0];
    for (const s of Fire.SIDES) {
      if (s === ex.window.side || s === ex.door.side || s === Fire.opposite[ex.door.side]) continue;
      for (let u = 0.3; u < Fire.long(s) - 0.3; u += 0.1) { let h = 0; for (let y = 0.3; y < 1.2; y += 0.1) h += wall(s, u, y); if (h > best[0]) best = [h, s, u]; }
    }
    assert.equal(Fire.quadrant(Fire.onWall(best[1], best[2])), ex.quarter, `${code}: V`);
    // The furniture: in every piece that saw the fire directly, the side facing it is charred most.
    let lit = 0;
    for (const r of ex.furniture) {
      const c = [r.x + r.w / 2, r.y + r.h / 2];
      if (ex.furniture.some((f) => f !== r && Fire.through(ex.origin, c, f))) continue;
      lit++;
      const v = [ex.origin[0] - c[0], ex.origin[1] - c[1]], l = Math.hypot(...v), t = Fire.through(ex.origin, c, r)[0], edge = [c[0] + v[0] * (1 - t) * 0.94, c[1] + v[1] * (1 - t) * 0.94], back = [2 * c[0] - edge[0], 2 * c[1] - edge[1]];
      assert.ok(floor(...edge) > floor(...back) + 0.15, `${code}: ${r.name} ${l.toFixed(1)}`);
    }
    assert.ok(lit >= 2, code);
    assert.notEqual(Fire.quadrant(Fire.onWall(Fire.opposite[ex.door.side], ex.door.u)), ex.quarter, code);
  }
  assert.equal(Object.keys(seen).length, 3);
});

test('statements: every one occurs, in a room where it makes sense', () => {
  const seen = {};
  for (const code of codes('R', 400)) {
    const ex = Exercise.build(code), c = Exercise.CLAIMS[ex.claim];
    assert.equal(ex.claimOk, c.ok);
    assert.ok(c.when.includes(ex.state), code);
    if (ex.mark?.kind === 'pool' && ex.state === 'pre') assert.equal(Fire.quadrant([ex.mark.x, ex.mark.y]), ex.quarter, code);
    seen[ex.claim] = (seen[ex.claim] ?? 0) + 1;
  }
  assert.deepEqual(Object.keys(seen).sort(), Object.keys(Exercise.CLAIMS).sort());
  for (const T of [TEXT.nl, TEXT.en]) for (const c of Object.keys(Exercise.CLAIMS)) assert.equal(T['c_' + c].length, 3, c);
});

// The criteria of OSAC 2022-S-0005, measured on the peaks after evaporation, without looking at the answer.
const sum = (list, kinds, lo = 0, hi = 9999) => list.filter((c) => kinds.includes(c[1]) && c[0] >= lo && c[0] <= hi).reduce((s, c) => s + c[2], 0);
const top = (list, kinds, lo = 0, hi = 9999) => Math.max(0, ...list.filter((c) => kinds.includes(c[1]) && c[0] >= lo && c[0] <= hi).map((c) => c[2]));
function classify(list) {
  const all = Gc.total(list), alkanes = sum(list, ['nalk', 'alk']), aromatics = sum(list, ['aro', 'ind', 'pna']), peak = (ri) => list.find((c) => c[0] === ri)?.[2] ?? 0;
  if (sum(list, ['oxy']) > all * 0.4) return 'oxygenated';
  if (aromatics > all * 0.97) return 'aromatic';
  if (sum(list, ['aro'], 750, 1250) > sum(list, ['nalk', 'alk'], 750, 1250) && peak(994) > peak(962) && peak(1117) && peak(1122) > peak(1117)) return 'gasoline';
  const n = top(list, ['nalk']), beside = top(list, ['alk', 'cyc']);
  if (!beside && list.filter((c) => c[1] === 'nalk').length >= 3) return 'alkane';
  if (n > beside * 1.5) return 'distillate';
  return sum(list, ['cyc']) > all * 0.2 ? 'naphthenic' : alkanes > all * 0.95 ? 'isoparaffinic' : 'none';
}
test('liquids: each one meets the criteria of its class, fresh and evaporated', () => {
  for (const [id, l] of Object.entries(Gc.LIQUIDS)) for (const share of id === 'petrol' ? [0, 0.3, 0.5, 0.75, 0.9] : [0, 0.2, 0.35]) {
    const list = Gc.evaporate(l.list, share);
    assert.equal(classify(list), l.cls, `${id} ${share}`);
    assert.ok(Math.abs(1 - Gc.total(list) / Gc.total(l.list) - share) < 0.01, `${id}: ${share} evaporated`);
    if (!l.range) continue;
    const high = Math.max(...list.map((c) => c[2])), large = list.filter((c) => c[2] > high * 0.25).map((c) => c[0]);
    const [lo, hi] = { light: [400, 950], medium: [790, 1310], heavy: [890, 2400] }[l.range];
    assert.ok(large.every((ri) => ri >= lo && ri <= hi), `${id} ${share}: ${Math.min(...large)} to ${Math.max(...large)}`);
    if (l.range === 'heavy') assert.ok(large.some((ri) => ri > 1290), id); // otherwise it would be medium
  }
});
test('burned materials meet no class, and evaporation moves the weight to the right', () => {
  assert.ok(sum(Gc.MATERIALS.carpet.list, ['sty']) > sum(Gc.MATERIALS.carpet.list, ['aro']));
  assert.equal(sum(Gc.MATERIALS.wood.list, ['nalk', 'alk', 'cyc']), 0);
  assert.ok(top(Gc.MATERIALS.plastic.list, ['ene']) > top(Gc.MATERIALS.plastic.list, ['nalk']));
  const middle = (share) => { const l = Gc.evaporate(Gc.LIQUIDS.petrol.list, share); return l.reduce((s, c) => s + c[0] * c[2], 0) / Gc.total(l); };
  assert.ok(middle(0) < middle(0.5) && middle(0.5) < middle(0.9));
});
test('chromatograms: the sample contains what the answer says, and the comparison sample too', () => {
  const seen = {};
  for (const code of codes('C', 400)) {
    const ex = Exercise.build(code), kinds = new Set(ex.sample.list.map((c) => c[1]));
    seen[ex.cls] = (seen[ex.cls] ?? 0) + 1;
    assert.equal(ex.cls === 'none', !ex.liquid, code);
    assert.equal(ex.report, !ex.liquid ? 'none' : ex.own ? 'own' : 'found');
    if (ex.material) assert.ok(kinds.has({ wood: 'terp', carpet: 'sty', plastic: 'ene' }[ex.material]), code);
    if (!ex.compared || !ex.liquid) continue;
    // Every compound of the liquid that the material does not have is in the comparison sample only if the answer says so.
    const own = new Set(Gc.MATERIALS[ex.material ?? 'wood'].list.map((c) => c[0])), extra = ex.compared.list.filter((c) => !own.has(c[0]));
    assert.equal(extra.length > 0, ex.own, code);
  }
  assert.equal(Object.keys(seen).length, 8);
});
test('the drawn signal has its peaks where the compounds are', () => {
  const s = Gc.mix([{ source: Gc.LIQUIDS.alkMedium }], 'x'), y = Gc.signal(s, null, 900, 1400, 5001), tops = [];
  for (let i = 1; i < 5000; i++) if (y[i] > 0.1 && y[i] > y[i - 1] && y[i] >= y[i + 1] && !tops.some((t) => Math.abs(t - i / 10) < 8)) tops.push(i / 10);
  assert.deepEqual(tops.map((t) => Math.round((900 + t) / 10) * 10), [1000, 1100, 1200, 1300]);
});

test('codes: the same code gives the same exercise, a wrong code is refused', () => {
  for (const code of ['W3-0012', 'R3-0100', 'C3-0100']) assert.deepEqual(Exercise.build(code), Exercise.build(code));
  assert.equal(Exercise.parse(' c2 4821 ').code, 'C2-4821');
  for (const bad of ['', 'W4-0001', 'Q1-0001', 'C1-001', 'C1-00010']) assert.equal(Exercise.parse(bad), null);
});

// ---------- the same in every tool: keep these ----------

test('tables: separators, quotes and numbers', () => {
  assert.deepEqual(Kit.parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi"""\r\n\r\n'), [['a', 'b'], ['x;1', 'say "hi"']]);
  assert.deepEqual(Kit.parseCsv('a,b\n1,\n'), [['a', 'b'], ['1', '']]);
  assert.deepEqual(['12,4', '1.234,5', '1,234.5', '1.234.567', '-0.5', '1e-3', 'A1', '', '1,2,3'].map(Kit.number), [12.4, 1234.5, 1234.5, 1234567, -0.5, 0.001, null, null, null]);
  assert.equal(Kit.toCsv([['a;b', 1.5, '=1+1', '-3', null]], 'nl'), `\uFEFF"a;b";1,5;'=1+1;-3;\r\n`);
  assert.ok(Kit.isNewer('1.10.0', '1.9.3') && !Kit.isNewer('1.0.0', '1.0.0') && !Kit.isNewer('0.9.9', '1.0.0'));
});

test('Dutch and English have the same texts, and every text that is used exists', () => {
  const gaps = (s) => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const T of [TEXT, KIT_TEXT]) {
    assert.deepEqual(Object.keys(T.nl).sort(), Object.keys(T.en).sort());
    for (const k of Object.keys(T.nl)) {
      assert.deepEqual(gaps(T.nl[k]), gaps(T.en[k]), k);
      assert.equal(Array.isArray(T.nl[k]) && T.nl[k].length, Array.isArray(T.en[k]) && T.en[k].length, k);
    }
  }
  const source = read('index.html') + read('app.js') + read('kit.js');
  for (const [, k] of source.matchAll(/(?:data-t="|\bt\(')(\w+)["']/g)) if (!k.endsWith('_')) assert.ok(k in TEXT.nl || k in KIT_TEXT.nl, k);
});

test('every element that the code asks for is on the page', () => {
  const html = read('index.html') + ['files', 'hint'].map((id) => ` id="${id}"`).join(''); // this tool opens no files, so it leaves those two out
  for (const [, id] of (read('app.js') + read('kit.js')).matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test('the build is one file that loads nothing from elsewhere', () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const html = read(`dist/${TOOL.file}`);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href="(?!data:)|@import/);
  assert.ok(html.includes(read('barlow-LICENSE.txt'))); // the font licence asks that its text travels with every copy
});
