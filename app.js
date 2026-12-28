'use strict';
// The screen. kit.js supplies $, el, t, num, recall, remember and start.
let mode = recall('mode', 'W'), level = recall('level', 1), ex = null, answer = {}, message = null;
let compare = '', zoom = 0, peak = null, chart = null, painted = null; // painted: the code of the picture on the canvas
const ZOOMS = [['zoomAll', Gc.from, Gc.to], ['C4–C9', 400, 930], ['C8–C13', 780, 1330], ['C12–C20', 1180, 2050]];
const REFS = ['petrol', 'petrolOld', 'lighterFluid', 'whiteSpirit', 'kerosene', 'diesel', 'isoMedium', 'napaMedium', 'aroMedium', 'alkMedium', 'thinner'];

function open(code) {
  ({ mode, level } = Exercise.parse(code));
  remember('mode', mode); remember('level', level);
  ex = Exercise.build(code);
  answer = {}; message = null; compare = ''; zoom = 0; peak = null;
  render();
}
const fresh = () => open(Exercise.newCode(mode, level));
function record(what, right) {
  const all = recall('results', {}), r = (all[what] ??= [0, 0]);
  r[0]++; if (right) r[1]++;
  remember('results', all);
}

// ---------- the questions ----------
const words = (key) => TEXT[lang][key]; // for texts that are lists
function question(key, title, list, right, what, why, { before, lines } = {}) {
  const given = answer[key], done = given !== undefined;
  const pick = (k) => { answer[key] = k; record(what, k === right); render(); };
  return el('div', { className: 'cell' }, ...[el('h2', {}, title), before,
    el('div', { className: lines ? 'answers lines' : 'answers', role: 'group', ariaLabel: title }, ...list.map(([k, text]) => el('button', { type: 'button', disabled: done, onclick: () => pick(k), className: !done ? '' : k === right ? 'right' : k === given ? 'wrong' : '' }, text))),
    ...(done ? [el('p', { className: given === right ? 'good' : 'bad' }, given === right ? t('right') : t('wrongWas', { a: list.find(([k]) => k === right)[1].replace(/\.$/, '') })), ...why.filter(Boolean).map((x) => el('p', {}, x))] : [])].filter(Boolean));
}
// Shows the questions one after another: the next one appears after an answer.
const inTurn = (list) => { const open = list.findIndex(([key]) => answer[key] === undefined); return (open < 0 ? list : list.slice(0, open + 1)).map((q) => question(...q)); };
const options = (prefix, keys) => keys.map((k) => [k, t(prefix + k)]);

function formW() {
  const list = [['shape', t('askShape'), options('s_', ['cone', 'column', 'v', 'u', 'vent']), ex.shape, 'shape', [t('whyShape_' + ex.shape)]],
    ['fuel', t('askFuel'), options('fuel_', ['near', 'far', 'none']), ex.fuel, 'fuel', [t('whyFuel_' + ex.fuel)]]];
  if (ex.stage) list.push(['stage', t('askStage'), options('stage_', ['early', 'ceiling', 'full']), ex.stage, 'stage', [t('whyStage_' + ex.stage)]]);
  if (ex.heatFrom) list.push(['heat', t('askHeat'), [['left', t('left')], ['right', t('rightSide')]], ex.heatFrom, 'heat', [t('whyHeat')]]);
  return inTurn(list);
}
function formR() {
  const none = ex.quarter === 'none', why = none ? t('whyQuarter_none') : t('whyQuarter_' + ex.state, { wall: t('wall_' + ex.near), q: 'ABCD'[ex.quarter] });
  const [finding, conclusion, reason] = words('c_' + ex.claim);
  const before = el('dl', { className: 'finding' }, el('dt', {}, t('finding')), el('dd', {}, finding), el('dt', {}, t('conclusion')), el('dd', {}, conclusion));
  return inTurn([['quarter', t('askQuarter'), [...'ABCD'].map((l, i) => [i, l]).concat([['none', t('quarter_none')]]), ex.quarter, none ? 'quarterNone' : 'quarter', [why]],
    ['claim', t('askClaim'), [[true, t('yes')], [false, t('no')]], ex.claimOk, ex.claimOk ? 'claimYes' : 'claimNo', [reason], { before }]]);
}
function formC() {
  const classes = ['gasoline', 'distillate', 'isoparaffinic', ...(level > 1 ? ['naphthenic', 'aromatic'] : []), 'alkane', ...(level > 1 ? ['oxygenated'] : []), 'none'];
  const list = [['cls', t('askClass'), options('', classes), ex.cls, ex.cls === 'none' ? 'classNone' : 'class', [t('whyClass_' + ex.cls), ex.share > 0.1 && t('whyShare', { n: Math.round(ex.share * 20) * 5 }), ex.material && t('whyMat_' + ex.material)]]];
  if (ex.range) list.push(['range', t('askRange'), options('', ['light', 'medium', 'heavy']), ex.range, 'range', [t('whyRange', { r: t(ex.range).toLowerCase().replace(/(\d|\b)c(\d)/g, '$1C$2') })]]);
  const reports = ['found', ...(level > 1 ? ['own'] : []), 'none', 'arson', 'never'];
  list.push(['report', t('askReport'), options('rep_', reports), ex.report, 'report', [t('whyRep_' + (ex.report === 'found' && level === 1 ? 'found1' : ex.report))], { lines: true }]);
  return inTurn(list);
}
function facts() {
  if (mode === 'W') return [t('factPainted'), ex.opening && t('factWindow'), ex.doorOpposite && t('factDoor'), ex.object && t('factObject')];
  if (mode === 'R') return [ex.told ? t('fact_' + ex.state) : t('factUntold'), t('factOpen')];
  return [t('factSample'), t(ex.compared ? 'factControl' : 'factNoControl')];
}

// ---------- the pictures ----------
function drawScene() {
  const wall = mode === 'W', [w, h] = wall ? Draw.wallSize : Draw.roomSize;
  if (painted !== ex.code) { (wall ? Draw.wall : Draw.room)($('paint'), ex); painted = ex.code; }
  $('scene').style.width = `min(100%, calc((100dvh - 9.5rem) * ${(w / h).toFixed(3)}))`;
  $('lines').setAttribute('viewBox', `0 0 ${w} ${h}`);
  $('lines').ariaLabel = t(wall ? 'sceneW' : 'sceneR');
  $('lines').innerHTML = wall ? Draw.wallLines(ex, answer.shape !== undefined) : Draw.roomLines(ex, t, answer.quarter !== undefined, answer.quarter);
}
function reference() {
  if (!compare) return null;
  if (compare === 'control') return ex.compared;
  const material = Gc.MATERIALS[compare];
  return Gc.mix([material ? { source: material } : { source: Gc.LIQUIDS[compare === 'petrolOld' ? 'petrol' : compare], share: compare === 'petrolOld' ? 0.75 : 0 }], `ref ${compare}`);
}
function drawLab() {
  const option = (value, text) => el('option', { value }, text), group = (label, list) => { const g = el('optgroup', { label }); g.append(...list); return g; };
  $('compare').replaceChildren(option('', t('noCompare')), ...(ex.compared ? [group(t('groupCase'), [option('control', t('control'))])] : []),
    group(t('groupLiquids'), REFS.map((r) => option(r, t('ref_' + r)))), group(t('groupMaterials'), Object.keys(Gc.MATERIALS).map((m) => option(m, t('ref_' + m)))));
  $('compare').value = compare;
  const width = Math.max(300, $('chart').clientWidth), [, lo, hi] = ZOOMS[zoom];
  const say = (key, n) => (key === 'n' ? num(n, 1) : key === 'ofTotalPeak' ? t(key, { n: n < 1 ? '< 1' : num(n) }) : t(key));
  chart = Draw.chart(ex, { width, lo, hi, ref: reference(), say, peak, narrow: width < 560 });
  $('chart').setAttribute('viewBox', `0 0 ${width} ${chart.height}`);
  $('chart').style.height = `${chart.height}px`;
  $('chart').innerHTML = chart.body;
  $('chart').ariaLabel = t('chartLabel');
  $('peak').textContent = peak === 'none' ? t('noPeak') : peak ? t('peakAt', { name: peak[3].split('|').at(lang === 'nl' ? 0 : -1), min: num(Gc.minutes(peak[0]), 1) }) : t('peakHint');
}
// Peaks that can be seen in the total: high enough and not hidden beside a much higher one.
const visiblePeaks = () => { const [, lo, hi] = ZOOMS[zoom], top = Math.max(...ex.sample.list.map((c) => c[2])); return ex.sample.list.filter((c) => c[0] >= lo && c[0] <= hi && c[2] > top * 0.012); };
$('chart').onclick = (e) => {
  const box = $('chart').getBoundingClientRect(), ri = chart.ri(e.clientX - box.left), reach = Math.abs(chart.ri(9) - chart.ri(0));
  const near = visiblePeaks().filter((c) => Math.abs(c[0] - ri) < reach);
  // The highest one near the pointer, with more weight for what is close.
  peak = near.sort((a, b) => b[2] * Math.exp(-Math.abs(b[0] - ri) / reach * 2) - a[2] * Math.exp(-Math.abs(a[0] - ri) / reach * 2))[0] ?? 'none';
  drawLab();
};
$('chart').onkeydown = (e) => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key], list = visiblePeaks();
  if (!step || !list.length) return;
  e.preventDefault();
  const i = list.indexOf(peak);
  peak = list[i < 0 ? (step > 0 ? 0 : list.length - 1) : Math.max(0, Math.min(list.length - 1, i + step))];
  drawLab();
};
$('compare').onchange = () => { compare = $('compare').value; render(); };
$('zoom').append(...ZOOMS.map(([key], i) => el('label', {}, el('input', { type: 'radio', name: 'zoom', value: i, onchange: () => { zoom = i; peak = null; drawLab(); } }), el('span', {}, key))));
let lastWidth = 0;
new ResizeObserver(() => { const w = $('chart').clientWidth; if (ex && mode === 'C' && w !== lastWidth) { lastWidth = w; drawLab(); } }).observe($('chart'));

function renderResults() {
  const all = recall('results', {}), rows = ['shape', 'fuel', 'stage', 'heat', 'quarter', 'quarterNone', 'claimYes', 'claimNo', 'class', 'classNone', 'range', 'report'].filter((k) => all[k]);
  $('results').replaceChildren(...(rows.length ? rows.map((k) => el('tr', {}, el('th', { scope: 'row' }, t('r_' + k)), el('td', {}, t('ofTotal', { n: num(all[k][1]), total: num(all[k][0]) })))) : [el('tr', {}, el('td', {}, t('noResults')))]));
  showProgress($('results'), rows.map((k) => [...bothNames('r_' + k), all[k][1], all[k][0]])); // stored as [total, right]
  $('clear').hidden = !rows.length;
}
function render() {
  document.querySelectorAll('#modes button').forEach((b) => b.setAttribute('aria-current', b.dataset.mode === mode));
  document.querySelectorAll('#levels input').forEach((i) => { i.checked = Number(i.value) === level; });
  for (const k of ['rulesW', 'rulesC', 'sources']) $(k).replaceChildren(...words(k).map((x) => el('li', {}, Array.isArray(x) ? el('a', { href: x[1], target: '_blank', rel: 'noreferrer' }, x[0]) : x)));
  $('status').textContent = message ? t(message) : '';
  renderResults();
  if (!ex) return;
  $('code').value = ex.code;
  $('facts').replaceChildren(...facts().filter(Boolean).map((x) => el('li', {}, x)));
  $('scene').hidden = mode === 'C'; $('lab').hidden = mode !== 'C';
  $('caption').textContent = mode === 'C' && compare ? `${t('captionRef')} ${t('captionC')}` : { W: t('captionW'), R: t('captionR'), C: t('captionC') }[mode];
  if (mode === 'C') {
    document.querySelectorAll('#zoom input').forEach((i) => { i.checked = Number(i.value) === zoom; });
    document.querySelector('#zoom span').textContent = t('zoomAll');
    drawLab();
  } else drawScene();
  const held = document.activeElement?.closest('#task') && [...$('task').querySelectorAll('button')].indexOf(document.activeElement);
  $('task').replaceChildren(...{ W: formW, R: formR, C: formC }[mode]());
  if (typeof held === 'number' && held >= 0) ([...$('task').querySelectorAll('button')].slice(held).find((b) => !b.disabled) ?? $('next')).focus({ preventScroll: true }); // the form was built again: keep the keyboard where it was
}

document.querySelectorAll('#modes button').forEach((b) => { b.onclick = () => { if (b.dataset.mode !== mode) open(Exercise.newCode(b.dataset.mode, level)); }; });
document.querySelectorAll('#levels input').forEach((i) => { i.onchange = () => open(Exercise.newCode(mode, Number(i.value))); });
$('codeForm').onsubmit = (e) => {
  e.preventDefault();
  const c = Exercise.parse($('code').value);
  if (c) open(c.code); else { message = 'badCode'; $('status').textContent = t(message); }
};
$('next').onclick = () => { fresh(); if ($('view').getBoundingClientRect().top < 0) $('view').scrollIntoView(); };
start();
$('clear').onclick = () => { remember('results', {}); render(); };
fresh();
