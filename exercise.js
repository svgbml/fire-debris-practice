'use strict';
// Turns a code such as C2-4821 into an exercise and holds the right answers. No screen in here.
// W = burn pattern on a wall, R = room, C = chromatogram; then the level (1 to 3) and a number of four digits.
const Exercise = (() => {
  function parse(text) {
    const m = /^\s*([WRC])\s*([1-3])\s*-?\s*(\d{4})\s*$/i.exec(text);
    return m && { mode: m[1].toUpperCase(), level: Number(m[2]), code: `${m[1].toUpperCase()}${m[2]}-${m[3]}` };
  }
  const newCode = (mode, level) => `${mode}${level}-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;
  function build(code) {
    const { mode, level } = parse(code), rnd = Fire.random(`fire ${code}`);
    return { code, mode, level, seed: code, ...{ W: wall, R: room, C: lab }[mode](rnd, level) };
  }

  // ---------- one wall ----------
  function wall(rnd, level) {
    const shape = rnd.pick(level === 3 ? ['cone', 'column', 'v', 'u', 'vent', 'vent'] : ['cone', 'column', 'v', 'u']);
    const ex = { shape, x: rnd.between(1.7, 3.3), rough: [0.5, 0.8, 1.15][level - 1], paint: rnd.pick([0, 1, 2, 3]) };
    if (shape === 'cone') Object.assign(ex, { base: rnd.between(1, 1.4), top: rnd.between(0.9, 1.5), rough: Math.min(ex.rough, 0.8) });
    if (shape === 'column') Object.assign(ex, { base: rnd.between(0.5, 0.75), rough: Math.min(ex.rough, 0.65) });
    if (shape === 'v') Object.assign(ex, { base: rnd.between(0.22, 0.4), slope: rnd.between(0.2, 0.5) });
    if (shape === 'u') Object.assign(ex, { bottom: rnd.between(0.4, 0.75), bend: rnd.between(1.3, 2.4), rough: Math.min(ex.rough, 0.8) });
    ex.smoke = shape === 'cone' ? 0.25 : shape === 'column' ? 0.4 : rnd.between(0.5, 0.62);
    ex.smokeLow = shape === 'cone' || shape === 'column' ? 2.05 : rnd.between(1.65, 1.95) - level * 0.05;
    if (shape === 'vent') { if (rnd() < 0.5) ex.opening = { x: rnd.between(1.2, 2.6), y: 0.9, w: 1.2, h: 1.15 }; }
    else if (level > 1) {
      const side = rnd.pick([-1, 1]), w = rnd.between(0.5, 0.8), near = rnd.between(0.75, 1), x = side > 0 ? ex.x + near : ex.x - near - w;
      if (level === 2 || rnd() < 0.6) ex.object = { x, w, h: rnd.between(0.8, 1.15), shadow: rnd.between(0.35, 0.6) };
    }
    // The fact on the label says nothing by itself: an open door faces plume patterns too.
    ex.doorOpposite = level === 3 && (shape === 'vent' ? !ex.opening : rnd() < 0.4);
    ex.fuel = shape === 'vent' ? 'none' : shape === 'u' ? 'far' : 'near';
    ex.stage = { cone: 'early', v: 'ceiling', u: 'ceiling', vent: 'full' }[shape] ?? null; // the sources disagree about the column
    ex.heatFrom = ex.object ? (ex.object.x > ex.x ? 'left' : 'right') : null;
    return ex;
  }

  // ---------- a room ----------
  const SIZES = [['sofa', 1.7, 0.75], ['bed', 1.8, 0.9], ['cabinet', 0.9, 0.45], ['table', 1.1, 0.7], ['chair', 0.6, 0.6], ['chair', 0.6, 0.6]];
  // when: the states in which a statement can be judged. ok: does the conclusion follow?
  const CLAIMS = {
    pour: { ok: false, when: ['short', 'long'], mark: 'pool' }, labNone: { ok: false, when: ['pre', 'short', 'long'], mark: 'pool' }, arson: { ok: false, when: ['pre'], mark: 'pool' },
    spall: { ok: false, when: ['pre', 'short', 'long'], mark: 'spall' }, craze: { ok: false, when: ['pre', 'short', 'long'], mark: 'craze' }, blister: { ok: false, when: ['short', 'long'], mark: 'door' },
    depth: { ok: false, when: ['short', 'long'], mark: 'door' }, narrow: { ok: false, when: ['pre', 'short'], mark: 'v' }, second: { ok: false, when: ['short', 'long'], mark: 'vent' },
    liquid: { ok: true, when: ['pre'], mark: 'pool' }, air: { ok: true, when: ['short', 'long'], mark: 'vent' }, stood: { ok: true, when: ['pre', 'short', 'long'], mark: 'protected' },
    faced: { ok: true, when: ['pre', 'short'], mark: 'furniture' }, sources: { ok: true, when: ['long'], mark: null },
  };
  function room(rnd, level) {
    const { ROOM } = Fire, u = rnd();
    const state = level === 1 ? 'pre' : level === 2 ? (u < 0.4 ? 'pre' : 'short') : u < 0.45 ? 'long' : u < 0.85 ? 'short' : 'pre';
    for (let k = 0; k < 4000; k++) {
      const near = rnd.pick(Fire.SIDES), L = Fire.long(near), nearU = rnd() < 0.5 ? rnd.between(0.9, L / 2 - 0.65) : rnd.between(L / 2 + 0.65, L - 0.9);
      const off = rnd.between(0.25, 0.4), w = Fire.onWall(near, nearU), origin = [near === 'w' ? off : near === 'e' ? ROOM.w - off : w[0], near === 'n' ? off : near === 's' ? ROOM.d - off : w[1]];
      const door = { side: rnd.pick(Fire.SIDES) }, window = { side: rnd.pick(Fire.SIDES) };
      if (new Set([near, door.side, window.side, Fire.opposite[door.side]]).size < 4) continue; // four different walls
      door.u = rnd.between(0.9, Fire.long(door.side) - 0.9); window.u = rnd.between(1, Fire.long(window.side) - 1);
      const vent = Fire.onWall(Fire.opposite[door.side], door.u);
      if (Fire.quadrant(vent) === Fire.quadrant(origin)) continue; // the clean burn must not sit in the right quarter by chance
      const doorAt = Fire.onWall(door.side, door.u), furniture = [];
      for (let i = 0; i < 90 && furniture.length < 4; i++) {
        const [name, a, b] = SIZES[(i + Math.floor(rnd() * 3)) % SIZES.length], turn = rnd() < 0.5, r = { name, x: 0, y: 0, w: turn ? b : a, h: turn ? a : b };
        r.x = rnd.between(0.08, ROOM.w - r.w - 0.08); r.y = rnd.between(0.08, ROOM.d - r.h - 0.08);
        if (Fire.gap(...origin, r) < 0.55 || Fire.gap(...doorAt, r) < 0.8 || (name !== 'chair' && furniture.some((f) => f.name === name))) continue;
        if (furniture.some((f) => r.x < f.x + f.w + 0.25 && f.x < r.x + r.w + 0.25 && r.y < f.y + f.h + 0.25 && f.y < r.y + r.h + 0.25)) continue;
        furniture.push(r);
      }
      const ok = rnd() < 0.5, claim = rnd.pick(Object.keys(CLAIMS).filter((c) => CLAIMS[c].ok === ok && CLAIMS[c].when.includes(state)));
      // At least two pieces must have caught the heat directly.
      const lit = furniture.filter((r) => { const c = [r.x + r.w / 2, r.y + r.h / 2]; return !furniture.some((f) => f !== r && Fire.through(origin, c, f)); });
      if (furniture.length < 3 || lit.length < 2) continue;
      const kind = CLAIMS[claim].mark; let mark = null;
      if (kind === 'pool' || kind === 'spall' || kind === 'protected') {
        const atOrigin = kind === 'pool' && state === 'pre'; // elsewhere it would look like a second seat of fire
        for (let i = 0; i < 200 && !mark; i++) {
          const p = atOrigin ? origin : [rnd.between(0.8, ROOM.w - 0.8), rnd.between(0.7, ROOM.d - 0.7)];
          if (atOrigin || (furniture.every((r) => Fire.gap(...p, r) > 0.42) && Math.hypot(p[0] - origin[0], p[1] - origin[1]) > 0.9 && Math.hypot(p[0] - origin[0], p[1] - origin[1]) < (state === 'pre' ? 1.5 : 9))) mark = { kind, x: p[0], y: p[1] };
        }
        if (!mark) continue;
      } else if (kind) mark = { kind, piece: kind === 'furniture' ? furniture.indexOf(rnd.pick(lit)) : undefined };
      return { state, near, nearU, origin, door, window, furniture, claim, claimOk: ok, mark, slope: claim === 'narrow' ? 0.16 : rnd.between(0.2, 0.4), smokeLow: rnd.between(1.5, 1.8), paint: rnd.pick([0, 1, 2, 3]),
        told: level < 3, quarter: state === 'long' ? 'none' : Fire.quadrant(origin) };
    }
    throw new Error('no room found');
  }

  // ---------- a chromatogram ----------
  const BY_LEVEL = [['petrol', 'petrol', 'whiteSpirit', 'kerosene', 'diesel', 'isoMedium', 'alkMedium', 'alkHeavy'],
    ['petrol', 'petrol', 'petrol', 'lighterFluid', 'whiteSpirit', 'kerosene', 'diesel', 'isoLight', 'isoMedium', 'isoHeavy', 'napaMedium', 'napaHeavy', 'xylenes', 'aroMedium', 'aroHeavy', 'alkMedium', 'alkHeavy', 'thinner', 'remover']];
  // Combinations in which the material hides what is needed for the answer.
  const CLASH = { wood: [], carpet: ['xylenes', 'thinner', 'remover'], plastic: ['kerosene', 'diesel', 'alkMedium', 'alkHeavy', 'napaMedium', 'napaHeavy', 'isoMedium', 'isoHeavy', 'whiteSpirit'] };
  function lab(rnd, level) {
    const none = rnd() < [0.15, 0.25, 0.35][level - 1];
    const liquid = none ? null : rnd.pick(BY_LEVEL[Math.min(level, 2) - 1]);
    let material = none || level > 1 ? rnd.pick(Object.keys(MATERIAL).filter((m) => none || !CLASH[m].includes(liquid))) : null;
    if (level === 2 && !none && rnd() < 0.35) material = null;
    const share = !liquid ? 0 : liquid === 'petrol' ? rnd.between(...[[0, 0.3], [0.2, 0.7], [0.5, 0.9]][level - 1]) : level === 1 || Gc.LIQUIDS[liquid].cls === 'oxygenated' ? 0 : rnd.between(0, 0.35);
    const own = !!liquid && level > 1 && rnd() < 0.3; // the comparison sample contains the same liquid
    const height = none ? 1 : level === 2 ? rnd.between(0.2, 0.35) : rnd.between(0.6, 1.1);
    const parts = [...(liquid ? [{ source: Gc.LIQUIDS[liquid], share }] : []), ...(material ? [{ source: Gc.MATERIALS[material], height }] : [])];
    const compared = level > 1 ? Gc.mix([...(own ? [{ source: Gc.LIQUIDS[liquid], share, height: 0.55 }] : []), { source: Gc.MATERIALS[material ?? 'wood'], height: height * 0.8 }], `${rnd()}`) : null;
    const { cls, range } = liquid ? Gc.LIQUIDS[liquid] : { cls: 'none', range: null };
    return { liquid, material, share, own, cls, range, sample: Gc.mix(parts, `${rnd()}`), compared, report: none ? 'none' : own ? 'own' : 'found' };
  }
  const MATERIAL = Gc.MATERIALS;
  return { parse, newCode, build, CLAIMS };
})();
globalThis.Exercise = Exercise;
