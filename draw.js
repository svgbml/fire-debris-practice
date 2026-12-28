'use strict';
// Turns heat into soot and char, and draws the lines and letters on top. app.js puts the results on the page.
const Draw = (() => {
  const { WALL, ROOM, smooth } = Fire;
  const PAINTS = [[205, 217, 200], [196, 209, 220], [228, 222, 209], [222, 201, 166]], FLOORS = { boards: [186, 150, 108], concrete: [176, 176, 172] };
  // Heat to colour. The first stop is the paint itself.
  const STOPS = [[0.18, null], [0.4, [150, 118, 78]], [0.6, [70, 54, 42]], [0.8, [27, 22, 18]], [0.99, [20, 17, 15]], [1.1, [140, 132, 121]], [1.26, [206, 200, 189]]];
  function colour(heat, paint) {
    if (heat <= STOPS[0][0]) return paint;
    for (let i = 1; i < STOPS.length; i++) if (heat < STOPS[i][0]) {
      const a = STOPS[i - 1], b = STOPS[i], u = (heat - a[0]) / (b[0] - a[0]), from = a[1] ?? paint;
      return [0, 1, 2].map((k) => from[k] + (b[1][k] - from[k]) * u);
    }
    return STOPS.at(-1)[1];
  }
  const svg = (tag, attrs, body = '') => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${typeof v === 'number' ? +v.toFixed(2) : v}"`).join(' ')}>${body}</${tag}>`;
  const text = (x, y, s, cls = '') => svg('text', { x, y, class: cls }, s);
  function pixels(canvas, W, H, at) {
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d'), image = c.createImageData(W, H), d = image.data;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const rgb = at(x + 0.5, y + 0.5);
      if (rgb) { d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255; }
    }
    c.putImageData(image, 0, 0);
  }

  // ---------- one wall ----------
  const M = 160, GROUND = 34; // pixels per metre and the strip of floor below the wall
  const wallSize = [WALL.w * M, WALL.h * M + GROUND];
  function wall(canvas, ex) {
    const field = Fire.wallField(ex), paint = PAINTS[ex.paint], grain = Fire.noise(`${ex.seed} grain`), H = WALL.h * M;
    pixels(canvas, ...wallSize, (px, py) => {
      const x = px / M, y = (H - py) / M, g = grain(px / 3, py / 3) * 5;
      if (y < 0) { const k = 0.5 + 0.5 * smooth(-y / 0.2); return [92 * k + g, 84 * k + g, 76 * k + g]; }
      const o = ex.opening, skirting = y < 0.1;
      if (o && Fire.gap(x, y, o) === 0) { const rim = Math.min(x - o.x, o.x + o.w - x, y - o.y, o.y + o.h - y); return rim < 0.06 ? [44 + g, 36 + g, 30 + g] : [142 + 40 * (y - o.y), 164 + 34 * (y - o.y), 184 + 30 * (y - o.y)]; }
      const b = ex.object;
      if (b && x > b.x && x < b.x + b.w && y < b.h) { // a cabinet, charred on the side of the fire
        const deep = ex.heatFrom === 'left' ? x - b.x : b.x + b.w - x, rim = Math.min(x - b.x, b.x + b.w - x, b.h - y);
        const c = colour(0.95 * Math.exp(-deep / 0.3) + 0.08 * grain(px / 20, py / 20), [168, 128, 88]);
        return c.map((v) => v * (rim < 0.02 || Math.abs(x - b.x - b.w / 2) < 0.008 ? 0.6 : 1) + g);
      }
      return colour(field(x, y), paint).map((v) => (skirting ? v * (y > 0.09 ? 0.65 : 0.92) : v) + g);
    });
  }
  // The outline of the pattern, drawn after the first answer.
  function wallLines(ex, show) {
    const at = (x, y) => `${(x * M).toFixed(1)} ${((WALL.h - y) * M).toFixed(1)}`;
    if (!show) return '';
    if (ex.shape === 'vent') {
      const o = ex.opening;
      return svg('ellipse', { class: 'found', cx: (o ? o.x + o.w / 2 : ex.x) * M, cy: (WALL.h - (o ? o.y + o.h / 2 : 1.15)) * M, rx: (o ? 1.25 : 1.35) * M, ry: (o ? 1.1 : 0.95) * M });
    }
    const left = [], right = [];
    for (let y = 0; y <= WALL.h + 1e-9; y += 0.05) { const h = Fire.halfWidth(ex, y); if (h >= 0) { left.unshift(at(Math.max(0.03, ex.x - h), y)); right.push(at(Math.min(WALL.w - 0.03, ex.x + h), y)); } }
    const lowest = ex.shape === 'u' ? [at(ex.x, ex.bottom)] : [], top = ex.shape === 'cone' ? [at(ex.x, ex.top)] : [];
    return svg('path', { class: 'found', d: `M${[...left, ...lowest, ...right, ...top].join('L')}${ex.shape === 'cone' ? 'Z' : ''}` });
  }

  // ---------- the room ----------
  const R = 90, FOLD = 50, EDGE = ROOM.h * FOLD; // pixels per metre along the floor and up the walls
  const roomSize = [ROOM.w * R + 2 * EDGE, ROOM.d * R + 2 * EDGE];
  const fx = (x) => EDGE + x * R, fy = (y) => EDGE + y * R;
  const wallAt = (side, u, h) => ({ n: [fx(u), EDGE - h * FOLD], s: [fx(u), fy(ROOM.d) + h * FOLD], w: [EDGE - h * FOLD, fy(u)], e: [fx(ROOM.w) + h * FOLD, fy(u)] }[side]);
  function room(canvas, ex) {
    const { floor, wall: onWall } = Fire.roomField(ex), paint = PAINTS[ex.paint], concrete = ex.mark?.kind === 'spall', grain = Fire.noise(`${ex.seed} grain`), chips = Fire.noise(`${ex.seed} chips`);
    pixels(canvas, ...roomSize, (px, py) => {
      const x = (px - EDGE) / R, y = (py - EDGE) / R, inX = x >= 0 && x <= ROOM.w, inY = y >= 0 && y <= ROOM.d, g = grain(px / 2.5, py / 2.5) * 5;
      if (inX && inY) {
        const own = ex.furniture.find((r) => Fire.inRect([x, y], r));
        let base = concrete ? FLOORS.concrete : FLOORS.boards;
        if (own) base = { sofa: [120, 138, 150], bed: [214, 214, 208], cabinet: [150, 108, 72], table: [170, 126, 84], chair: [164, 98, 76] }[own.name];
        else if (!concrete) { const board = Math.floor(y / 0.2), k = 0.94 + 0.12 * Math.abs(Math.sin(board * 37)); base = base.map((v) => v * k * (y % 0.2 < 0.012 ? 0.72 : 1)); }
        let c = colour(floor(x, y), base);
        if (concrete && !own) { const s = 0.5 - Math.hypot(x - ex.mark.x, y - ex.mark.y) + chips(x * 9, y * 9) * 0.42; if (s > 0) c = s < 0.05 ? [84, 80, 76] : [186 + 30 * chips(x * 22, y * 22), 180 + 30 * chips(x * 22, y * 22), 170 + 28 * chips(x * 22, y * 22)]; }
        if (own) { const rim = Math.min(x - own.x, own.x + own.w - x, y - own.y, own.y + own.h - y); if (rim < 0.03) c = c.map((v) => (ex.state === 'long' ? v * 0.5 + 44 : v * 0.55)); }
        return c.map((v) => v + g);
      }
      if (inX === inY) return null; // the corners between two walls
      const [side, u, h] = inX ? (y < 0 ? ['n', x, (EDGE - py) / FOLD] : ['s', x, (py - fy(ROOM.d)) / FOLD]) : x < 0 ? ['w', y, (EDGE - px) / FOLD] : ['e', y, (px - fx(ROOM.w)) / FOLD];
      if (side === ex.door.side && Math.abs(u - ex.door.u) < 0.45 && h < 2.05) return Math.abs(u - ex.door.u) > 0.4 || h > 1.98 ? [60, 48, 38] : [196, 206, 212];
      if (side === ex.window.side && Math.abs(u - ex.window.u) < 0.6 && h > 0.9 && h < 2) return Math.abs(u - ex.window.u) > 0.55 || h < 0.98 || h > 1.92 ? [70, 58, 48] : [150, 178, 196];
      return colour(onWall(side, u, h), paint).map((v) => v * (h < 0.04 ? 0.6 : 1) + g);
    });
  }
  function star(x, y) { return `<g class="origin"><circle cx="${x}" cy="${y}" r="17"/><path d="M${x - 26} ${y}H${x - 9}M${x + 9} ${y}H${x + 26}M${x} ${y - 26}V${y - 9}M${x} ${y + 9}V${y + 26}"/></g>`; }
  // say(key) gives a text; stage 0 = no answer yet, 1 = quarter answered, so the statement and the answer are shown.
  function roomLines(ex, say, stage, given) {
    const out = [], W = ROOM.w, D = ROOM.d;
    ex.furniture.forEach((r) => out.push(text(fx(r.x + r.w / 2), fy(r.y + r.h / 2) + 5, say('f_' + r.name), 'name')));
    const [dx, dy] = wallAt(ex.door.side, ex.door.u, 1), [wx, wy] = wallAt(ex.window.side, ex.window.u, 1.45), turn = (s, x, y) => (s === 'w' || s === 'e' ? ` transform="rotate(-90 ${x} ${y})"` : '');
    out.push(`<text class="opening" x="${dx}" y="${dy + 5}"${turn(ex.door.side, dx, dy)}>${say('door')}</text>`, `<text class="opening" x="${wx}" y="${wy + 5}"${turn(ex.window.side, wx, wy)}>${say('window')}</text>`);
    out.push(`<path class="quarters" d="M${fx(W / 2)} ${fy(0)}V${fy(D)}M${fx(0)} ${fy(D / 2)}H${fx(W)}"/>`);
    'ABCD'.split('').forEach((l, i) => {
      const x = i % 2 ? fx(W) - 20 : fx(0) + 20, y = i > 1 ? fy(D) - 20 : fy(0) + 20;
      out.push(`<g class="quarter${stage && ex.quarter === i ? ' right' : stage && given === i ? ' wrong' : ''}"><circle cx="${x}" cy="${y}" r="14"/>${text(x, y + 6, l)}</g>`);
    });
    if (ex.mark?.kind === 'craze') { // crackled glass
      const rnd = Fire.random(`${ex.seed} craze`), lines = [];
      for (let i = 0; i < 46; i++) { let u = ex.window.u + rnd.between(-0.52, 0.52), h = rnd.between(1, 1.9), d = []; for (let k = 0; k < 4; k++) { d.push(wallAt(ex.window.side, u, h).map((v) => v.toFixed(1)).join(' ')); u = Math.max(ex.window.u - 0.54, Math.min(ex.window.u + 0.54, u + rnd.between(-0.09, 0.09))); h = Math.max(1, Math.min(1.9, h + rnd.between(-0.13, 0.13))); } lines.push(`M${d.join('L')}`); }
      out.push(`<path class="craze" d="${lines.join('')}"/>`);
    }
    if (!stage) return out.join('');
    if (ex.quarter !== 'none') {
      const [ox, oy] = ex.origin;
      for (const r of ex.furniture) { // an arrow from the origin to the side that caught the heat
        const c = [r.x + r.w / 2, r.y + r.h / 2], t = Fire.through(ex.origin, c, r);
        if (!t || ex.furniture.some((f) => f !== r && Fire.through(ex.origin, c, f))) continue;
        const d = Math.hypot(c[0] - ox, c[1] - oy), a = 0.32 / d, b = t[0] - 0.05 / d, p = (u) => [fx(ox + (c[0] - ox) * u), fy(oy + (c[1] - oy) * u)];
        if (b > a) { const [x1, y1] = p(a), [x2, y2] = p(b), k = Math.atan2(y2 - y1, x2 - x1), tip = (s) => `${(x2 - 12 * Math.cos(k + s)).toFixed(1)} ${(y2 - 12 * Math.sin(k + s)).toFixed(1)}`; out.push(`<path class="ray" d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}M${tip(0.5)}L${x2.toFixed(1)} ${y2.toFixed(1)}L${tip(-0.5)}"/>`); }
      }
      out.push(star(fx(ox), fy(oy)));
    }
    const at = markAt(ex);
    if (at) out.push(`<g class="tag"><rect x="${at[0] - 15}" y="${at[1] - 15}" width="30" height="30"/>${text(at[0], at[1] + 7, '1')}</g>`);
    return out.join('');
  }
  function markAt(ex) { // where the numbered tag of the statement stands
    const m = ex.mark;
    if (!m) return null;
    if (m.x !== undefined) return [fx(m.x) + (m.kind === 'pool' ? 34 : 0), fy(m.y) + (m.kind === 'pool' ? 22 : 0)];
    if (m.kind === 'furniture') { const r = ex.furniture[m.piece]; return [fx(r.x + r.w) - 4, fy(r.y) + 4]; }
    if (m.kind === 'v') return wallAt(ex.near, ex.nearU, 1.5);
    if (m.kind === 'craze') return wallAt(ex.window.side, ex.window.u + 0.75, 1.45);
    if (m.kind === 'door') return wallAt(ex.door.side, ex.door.u + 0.62, 1);
    return wallAt(Fire.opposite[ex.door.side], ex.door.u, 1);
  }

  // ---------- chromatograms ----------
  // One big strip for everything and five narrow ones per kind of compound. A reference hangs upside down below the line.
  function chart(ex, { width: W, lo, hi, ref, say, peak, narrow }) {
    const left = narrow ? 8 : 14, right = 8, w = W - left - right, n = Math.max(500, Math.round(w * 1.5)), X = (ri) => left + ((ri - lo) / (hi - lo)) * w;
    const out = [], strips = [null, ...Gc.PROFILES];
    let y = 40;
    out.push(text(left, 12, say('ladder'), 'small')); // where the normal alkanes would sit
    for (let c = Math.ceil(lo / 100); c <= hi / 100; c++) if (c % (narrow && hi - lo > 1000 ? 4 : hi - lo > 1000 ? 2 : 1) === 0) out.push(`<path class="tick" d="M${X(c * 100).toFixed(1)} 30v6"/>`, text(X(c * 100), 27, `C${c}`, 'small mid'));
    const path = (sig, top, high, base, sign) => { let d = ''; for (let i = 0; i < n; i++) d += `${i ? 'L' : 'M'}${(left + (i / (n - 1)) * w).toFixed(1)} ${(base - sign * Math.min(1.02, sig[i] / top) * high).toFixed(1)}`; return d; };
    const whole = Math.max(...Gc.signal(ex.sample, null, Gc.from, Gc.to, 4000)), refWhole = ref && Math.max(...Gc.signal(ref, null, Gc.from, Gc.to, 4000));
    for (const p of strips) {
      const up = p ? 46 : ref ? 128 : 190, down = ref ? (p ? 30 : 92) : 0, head = p ? 19 : 4, base = y + head + up;
      const s = Gc.signal(ex.sample, p, lo, hi, n), top = Math.max(...s), all = p ? Math.max(...Gc.signal(ex.sample, p, Gc.from, Gc.to, 4000)) : whole;
      out.push(`<rect class="paper" x="${left}" y="${y + head}" width="${w}" height="${up + down}"/>`);
      for (let c = Math.ceil(lo / 100); c <= hi / 100; c++) out.push(`<path class="grid" d="M${X(c * 100).toFixed(1)} ${y + head}v${up + down}"/>`);
      if (p) out.push(text(left, y + 14, `${say('p_' + p)}${narrow ? '' : `  m/z ${Gc.IONS[p].replaceAll(' ', ', ')}`}`, 'strip'), text(W - right, y + 14, say('ofTotalPeak', Math.round((all / whole) * 100)), 'small end'));
      if (ref) { const r = Gc.signal(ref, p, lo, hi, n); out.push(`<path class="trace ref" d="${path(r, Math.max(0.03, p ? Math.max(...r) : Math.max(...r)), down - 4, base, -1)}"/>`); }
      out.push(`<path class="trace" d="${path(s, Math.max(0.03, top), up - 4, base, 1)}"/>`, `<path class="base" d="M${left} ${base}h${w}"/>`);
      if (peak) out.push(`<path class="cursor" d="M${X(peak[0]).toFixed(1)} ${y + head}v${up + down}"/>`);
      y = base + down + 5;
    }
    const step = [0.5, 1, 2, 5].find((s) => ((hi - lo) / 80 / s) * (narrow ? 34 : 40) < w) ?? 5;
    for (let m = Math.ceil(Gc.minutes(lo) / step) * step; m <= Gc.minutes(hi); m += step) { const x = X(400 + (m - 2) * 80); out.push(`<path class="tick" d="M${x.toFixed(1)} ${y - 5}v5"/>`, text(x, y + 14, say('n', m), 'small mid')); }
    out.push(text(W - right, y + 30, say('minutes'), 'small end'));
    return { body: out.join(''), height: y + 36, ri: (px) => lo + ((px - left) / w) * (hi - lo) };
  }
  return { colour, wall, wallLines, wallSize, room, roomLines, roomSize, wallAt, fx, fy, chart };
})();
globalThis.Draw = Draw;
