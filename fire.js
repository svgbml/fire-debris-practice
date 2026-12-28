'use strict';
// How hot every spot of a wall or room became. No screen in here: draw.js turns the numbers into soot and char.
// Heat 0 = untouched, 0.35 = discoloured, 0.6 to 0.9 = soot and char, above 1 = clean burn (the soot itself burned away).
// These are shapes that follow the rules in the sources, not a physical simulation. Lengths are in metres.
const Fire = (() => {
  function random(seed) { // the same seed always gives the same numbers
    let a = 2166136261;
    for (const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    const next = () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    next.between = (lo, hi) => lo + (hi - lo) * next();
    next.pick = (list) => list[Math.floor(next() * list.length)];
    return next;
  }
  // Smooth noise between -1 and 1.
  function noise(seed) {
    const rnd = random(seed), grid = Float32Array.from({ length: 4096 }, () => rnd() * 2 - 1);
    const at = (i, j) => grid[((j & 63) << 6) | (i & 63)], ease = (u) => u * u * (3 - 2 * u);
    const one = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
    return (x, y) => one(x, y) * 0.55 + one(x * 2.1 + 9, y * 2.1 + 5) * 0.28 + one(x * 4.6 + 3, y * 4.6 + 17) * 0.17;
  }
  const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
  const gap = (x, y, r) => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h)); // distance to a rectangle

  // ---------- one wall: x from the left, y up from the floor ----------
  const WALL = { w: 5, h: 2.5 };
  // Half the width of the pattern at height y; negative where there is none.
  function halfWidth(p, y) {
    if (p.shape === 'cone') return y < p.top ? (p.base / 2) * (1 - y / p.top) : -1;
    if (p.shape === 'column') return p.base / 2;
    if (p.shape === 'v') return p.base / 2 + y * p.slope + Math.max(0, y - 1.7) ** 2 * 1.5; // spreads out below the ceiling
    if (p.shape === 'u') return y > p.bottom ? Math.sqrt((y - p.bottom) / p.bend) : -1;
    return -1;
  }
  function wallField(ex) {
    const wob = noise(`${ex.seed} edge`), fine = noise(`${ex.seed} fine`), rough = ex.rough;
    return (x, y) => {
      const n = wob(x * 2.2, y * 2.2), f = fine(x * 7, y * 7);
      if (ex.shape === 'vent') { // the whole wall burned; clean where fresh air came in
        const d = ex.opening ? gap(x, y, ex.opening) / 0.62 : Math.hypot((x - ex.x) / 1.15, (y - 1.15) / 0.8);
        return 0.74 + 0.1 * smooth(y / 2) + 0.1 * n + 0.05 * f + 0.5 * smooth((1.25 - d + n * 0.75) * 1.4);
      }
      const dx = x - ex.x, hw = halfWidth(ex, y);
      let s = hw - Math.abs(dx);
      if (ex.shape === 'cone') s = (ex.base / 2) * (1 - y / ex.top) - Math.abs(dx);
      if (ex.shape === 'u') { const v = y - ex.bottom - ex.bend * dx * dx; s = v / Math.hypot(1, 2 * ex.bend * dx); }
      const soft = ex.shape === 'u' ? 0.4 : 0.2;
      s += n * rough * 0.16 + f * 0.03;
      let h = Math.max((0.84 + 0.16 * wob(x * 4 + 30, y * 1.6) + 0.05 * f) * smooth(s / soft + 0.6), 0.42 * Math.exp(-Math.max(0, -s) / (soft * 0.8))); // char with a brown halo
      if (ex.shape === 'v' || ex.shape === 'column') h += 0.6 * Math.exp(-(dx * dx) / 0.05 - (y - 0.7) ** 2 / 0.4 + 1.3 * wob(x * 5 + 7, y * 3)) * smooth(s / 0.12) * 0.75;
      const smoke = ex.smoke * smooth((y - ex.smokeLow) / 0.55 + 0.25 * n);
      let rad = 0;
      if (ex.object) {
        rad = 0.62 * Math.exp(-Math.hypot(dx, y - 0.6) / 1.9);
        const o = ex.object, away = Math.sign(o.x + o.w / 2 - ex.x), from = away > 0 ? o.x : o.x + o.w, far = (x - from) * away;
        if (far > 0 && far < o.w + o.shadow && y < o.h + far * 0.12) { rad *= 0.12; if (y < o.h) h *= 0.2; }
      }
      return Math.max(h, smoke, rad) + 0.05 * f * (Math.max(h, smoke, rad) + 0.15);
    };
  }

  // ---------- a room seen from above, 5 by 4 metres; the walls are folded outwards ----------
  const ROOM = { w: 5, d: 4, h: 2.4 };
  const SIDES = ['n', 'e', 's', 'w'];
  const long = (side) => (side === 'n' || side === 's' ? ROOM.w : ROOM.d);
  const onWall = (side, u) => (side === 'n' ? [u, 0] : side === 's' ? [u, ROOM.d] : side === 'w' ? [0, u] : [ROOM.w, u]);
  const opposite = { n: 's', s: 'n', e: 'w', w: 'e' };
  const quadrant = ([x, y]) => (y < ROOM.d / 2 ? 0 : 2) + (x < ROOM.w / 2 ? 0 : 1); // 0 and 1 above, 2 and 3 below
  // The part of the line from p to q that lies inside a rectangle, as [start, end] between 0 and 1.
  function through(p, q, r) {
    let a = 0, b = 1;
    for (const [s, d, lo, hi] of [[p[0], q[0] - p[0], r.x, r.x + r.w], [p[1], q[1] - p[1], r.y, r.y + r.h]]) {
      if (Math.abs(d) < 1e-9) { if (s < lo || s > hi) return null; continue; }
      const [u, v] = [(lo - s) / d, (hi - s) / d].sort((m, n) => m - n);
      a = Math.max(a, u); b = Math.min(b, v);
    }
    return a < b ? [a, b] : null;
  }
  const inRect = (p, r) => p[0] >= r.x && p[0] <= r.x + r.w && p[1] >= r.y && p[1] <= r.y + r.h;

  // state: pre = put out before flashover, short = shortly after it, long = minutes after it.
  // In "long" the origin is not used anywhere, so nobody can read it from the picture.
  function roomField(ex) {
    const wob = noise(`${ex.seed} edge`), fine = noise(`${ex.seed} fine`), { state, origin: o } = ex, post = state !== 'pre';
    const [doorX, doorY] = onWall(ex.door.side, ex.door.u), inward = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] }[ex.door.side];
    const shaded = (p, own) => ex.furniture.some((r) => r !== own && through(o, p, r));
    const jet = (x, y) => { // fresh air from the open door, along the floor
      if (!post) return 0;
      const a = (x - doorX) * inward[0] + (y - doorY) * inward[1], b = Math.abs((x - doorX) * inward[1] - (y - doorY) * inward[0]);
      return a < 0 ? 0 : 0.34 * smooth(1.6 - b / (0.4 + a * 0.16)) * Math.exp(-a / 1.7);
    };
    function mark(x, y, h, n) { // what lies on the floor
      const m = ex.mark;
      if (!m || !['pool', 'protected'].includes(m.kind)) return h;
      if (m.kind === 'protected') return x > m.x - 0.45 && x < m.x + 0.45 && y > m.y - 0.3 && y < m.y + 0.3 ? h * 0.12 : h;
      const s = 0.55 - Math.hypot(x - m.x, (y - m.y) * 1.25) + wob(x * 3.4 + 40, y * 3.4) * 0.5;
      return s > 0 ? Math.max(h, 0.7) + 0.32 * smooth(s / 0.07) : Math.max(h, 0.8 * smooth(1 + s / 0.06));
    }
    function floor(x, y) {
      const n = wob(x * 2, y * 2), f = fine(x * 6, y * 6), p = [x, y];
      const own = ex.furniture.find((r) => inRect(p, r));
      if (state === 'long') {
        if (own) { const edge = Math.min(x - own.x, own.x + own.w - x, y - own.y, own.y + own.h - y); return 0.58 + 0.34 * Math.exp(-edge / 0.1) + 0.08 * n; }
        return mark(x, y, 0.68 + 0.12 * n + 0.05 * f + jet(x, y) * 1.4, n);
      }
      const d = Math.hypot(x - o[0], y - o[1]), base = state === 'short' ? 0.46 : 0;
      if (own) { // charred on the side that faced the fire
        const t = through(o, p, own), deep = t ? (1 - t[0]) * d : 0;
        return base * 0.75 + (state === 'short' ? 0.62 : 0.95 * Math.exp(-d / 5)) * Math.exp(-deep / 0.24) * (shaded(p, own) ? 0.35 : 1) + 0.05 * f;
      }
      const near = (state === 'short' ? 0.6 : 1.12) * Math.exp(-((d / 1.05) ** 1.3)) * (shaded(p) ? 0.25 : 1);
      return mark(x, y, base + near + 0.1 * n * (base + near + 0.1) + jet(x, y) * 0.8, n);
    }
    function wall(side, u, h) {
      const n = wob(u * 2.3 + SIDES.indexOf(side) * 20, h * 2.3), f = fine(u * 6, h * 6 + SIDES.indexOf(side) * 9);
      let v = state === 'long' ? 0.69 + 0.1 * n + 0.04 * f : state === 'short' ? 0.44 + 0.2 * smooth(h / 1.6) + 0.07 * n + 0.04 * f : 0.62 * smooth((h - ex.smokeLow) / 0.45 + 0.25 * n);
      if (post && side === opposite[ex.door.side]) { // clean burn opposite the door
        const d = Math.hypot((u - ex.door.u) / 0.72, (h - 1) / 0.75);
        v += 0.62 * smooth((1.15 - d + n * 0.8) * 1.5);
      }
      if (post && side === ex.window.side) v += 0.55 * smooth((1.1 - gap(u, h, { x: ex.window.u - 0.6, w: 1.2, y: 0.9, h: 1.1 }) / 0.3 + n * 0.7) * 1.4);
      if (state === 'long') return v;
      const p = onWall(side, u), d = Math.hypot(p[0] - o[0], p[1] - o[1]);
      if (state === 'pre' && !(h < 0.9 && shaded(p))) v = Math.max(v, 0.55 * Math.exp(-Math.hypot(d, h - 0.6) / 1.1));
      if (side === ex.near) {
        const s = 0.16 + h * ex.slope + Math.max(0, h - 2) * 1.6 - Math.abs(u - ex.nearU) + n * 0.1;
        v = Math.max(v, 0.92 * smooth(s / 0.12 + 0.5)) + 0.36 * smooth(s / 0.14) * Math.exp(-((h - 0.7) ** 2) / 0.4 + n);
      }
      return v;
    }
    return { floor, wall };
  }
  return { WALL, ROOM, SIDES, random, noise, smooth, halfWidth, wallField, roomField, long, onWall, opposite, quadrant, through, inRect, gap };
})();
globalThis.Fire = Fire;
