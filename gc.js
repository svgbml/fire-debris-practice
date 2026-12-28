'use strict';
// Invented chromatograms: which compounds a liquid or a burned material gives, what evaporates and what the detector shows.
// Places are rounded retention indices of an apolar column (a normal alkane with n carbons sits at 100 n).
const Gc = (() => {
  const from = 400, to = 2350;
  // id: [index, kind, Dutch|English]
  const COMPOUNDS = {
    ethanol: [427, 'oxy', 'ethanol'], acetone: [475, 'oxy', 'aceton|acetone'], ipa: [486, 'oxy', '2-propanol'], mek: [585, 'oxy', 'butanon|butanone'], etac: [606, 'oxy', 'ethylacetaat|ethyl acetate'],
    buac: [812, 'oxy', 'butylacetaat|butyl acetate'], butoxy: [905, 'oxy', '2-butoxyethanol'],
    isopentane: [470, 'alk', 'isopentaan|isopentane'], mp2: [569, 'alk', '2-methylpentaan|2-methylpentane'], mp3: [584, 'alk', '3-methylpentaan|3-methylpentane'], mcp: [630, 'cyc', 'methylcyclopentaan|methylcyclopentane'],
    mh2: [667, 'alk', '2-methylhexaan|2-methylhexane'], mh3: [677, 'alk', '3-methylhexaan|3-methylhexane'], iso8: [692, 'alk', 'iso-octaan|isooctane'], mch: [722, 'cyc', 'methylcyclohexaan|methylcyclohexane'], tmp234: [752, 'alk', '2,3,4-trimethylpentaan|2,3,4-trimethylpentane'],
    benzene: [654, 'aro', 'benzeen|benzene'], toluene: [765, 'aro', 'tolueen|toluene'], etbz: [857, 'aro', 'ethylbenzeen|ethylbenzene'], mpxyl: [866, 'aro', 'm- en p-xyleen|m- and p-xylene'], oxyl: [889, 'aro', 'o-xyleen|o-xylene'],
    prbz: [953, 'aro', 'propylbenzeen|propylbenzene'], met: [962, 'aro', '3- en 4-ethyltolueen|3- and 4-ethyltoluene'], tmb135: [970, 'aro', '1,3,5-trimethylbenzeen|1,3,5-trimethylbenzene'], oet: [981, 'aro', '2-ethyltolueen|2-ethyltoluene'], tmb124: [994, 'aro', '1,2,4-trimethylbenzeen|1,2,4-trimethylbenzene'], tmb123: [1023, 'aro', '1,2,3-trimethylbenzeen|1,2,3-trimethylbenzene'],
    indane: [1037, 'ind', 'indaan|indane'], c4a: [1053, 'aro', 'C4-alkylbenzeen|C4-alkylbenzene'], c4b: [1059, 'aro', 'C4-alkylbenzeen|C4-alkylbenzene'], c4c: [1079, 'aro', 'C4-alkylbenzeen|C4-alkylbenzene'], c4d: [1086, 'aro', 'C4-alkylbenzeen|C4-alkylbenzene'], tetra1: [1117, 'aro', '1,2,4,5-tetramethylbenzeen|1,2,4,5-tetramethylbenzene'], tetra2: [1122, 'aro', '1,2,3,5-tetramethylbenzeen|1,2,3,5-tetramethylbenzene'],
    mind1: [1093, 'ind', 'methylindaan|methylindane'], mind2: [1146, 'ind', 'methylindaan|methylindane'], mind3: [1158, 'ind', 'methylindaan|methylindane'],
    naph: [1185, 'pna', 'naftaleen|naphthalene'], mn2: [1296, 'pna', '2-methylnaftaleen|2-methylnaphthalene'], mn1: [1312, 'pna', '1-methylnaftaleen|1-methylnaphthalene'], dmn1: [1409, 'pna', 'dimethylnaftaleen|dimethylnaphthalene'], dmn2: [1424, 'pna', 'dimethylnaftaleen|dimethylnaphthalene'], dmn3: [1441, 'pna', 'dimethylnaftaleen|dimethylnaphthalene'],
    pristane: [1706, 'alk', 'pristaan|pristane'], phytane: [1811, 'alk', 'fytaan|phytane'],
    styrene: [893, 'sty', 'styreen|styrene'], ams: [983, 'ams', 'alfa-methylstyreen|alpha-methylstyrene'], benzald: [960, 'ald', 'benzaldehyde'], phenol: [978, 'oth', 'fenol|phenol'], biphenyl: [1381, 'oth', 'bifenyl|biphenyl'],
    furfural: [833, 'oth', 'furfural'], apinene: [939, 'terp', 'alfa-pineen|alpha-pinene'], camphene: [953, 'terp', 'camfeen|camphene'], bpinene: [979, 'terp', 'beta-pineen|beta-pinene'], carene: [1011, 'terp', '3-careen|3-carene'], limonene: [1031, 'terp', 'limoneen|limonene'], guaiacol: [1089, 'oth', 'guaiacol'], terpineol: [1190, 'terp', 'alfa-terpineol|alpha-terpineol'],
  };
  for (let n = 6; n <= 23; n++) COMPOUNDS[`n${n}`] = [n * 100, 'nalk', `n-C${n}`];
  // How strongly each kind shows up in the extracted ion profiles: alkanes, cycloalkanes, alkylbenzenes, indanes, polynuclear aromatics.
  const PROFILES = ['alk', 'cyc', 'aro', 'ind', 'pna'];
  const IONS = { alk: '43 57 71 85 99', cyc: '55 69 83 97', aro: '91 105 119 92 106 120 133', ind: '117 118 131 132', pna: '128 142 156 170' };
  const SHOWS = {
    nalk: [1, 0.12, 0, 0, 0], alk: [1, 0.12, 0, 0, 0], cyc: [0.12, 1, 0, 0, 0], ene: [0.45, 0.8, 0, 0, 0], aro: [0, 0, 1, 0.02, 0], ind: [0, 0, 0.08, 1, 0], pna: [0, 0, 0, 0.02, 1],
    oxy: [0.5, 0, 0, 0, 0], sty: [0, 0, 0.06, 0, 0], ams: [0, 0, 0.15, 0.8, 0], ald: [0, 0, 0.6, 0, 0], terp: [0.06, 0.08, 0.35, 0, 0], oth: [0, 0, 0, 0, 0],
  };

  // ---------- recipes: lists of [index, kind, amount, name] ----------
  const pick = (o) => Object.entries(o).map(([id, a]) => [COMPOUNDS[id][0], COMPOUNDS[id][1], a, COMPOUNDS[id][2]]);
  const iso = (ri, a) => [ri, 'alk', a, `vertakt alkaan (C${Math.round(ri / 100 + 0.35)})|branched alkane (C${Math.round(ri / 100 + 0.35)})`];
  const cyc = (ri, a) => [ri, 'cyc', a, `cycloalkaan (C${Math.floor(ri / 100)})|cycloalkane (C${Math.floor(ri / 100)})`];
  const bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2) / 2);
  function distillate(lo, hi, c, w, aromatics) {
    const out = [];
    for (let n = lo; n <= hi; n++) out.push([n * 100, 'nalk', 100 * bell(n, c, w), `n-C${n}`]);
    for (let n = lo; n < hi; n++) for (const [d, a, make] of [[18, 13, cyc], [36, 20, iso], [47, 14, cyc], [58, 25, iso], [65, 27, iso], [73, 23, iso]]) out.push(make(n * 100 + d, a * bell(n + d / 100, c, w)));
    return [...out, ...pick(aromatics)];
  }
  const C3 = { prbz: 6, met: 33, tmb135: 14, oet: 11, tmb124: 44, tmb123: 11 }, C4 = { c4a: 5, c4b: 7, c4c: 4, c4d: 6, tetra1: 5, tetra2: 7 };
  const scale = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v * f]));
  const spread = (list, make, lo, hi, step, a, c, w) => { for (let ri = lo, i = 0; ri < hi; ri += step + (i * 7) % 9, i++) if (Math.abs(ri - Math.round(ri / 100) * 100) > 7) list.push(make(ri, a * (0.45 + ((i * 37) % 11) / 18) * bell(ri / 100, c, w))); return list; };
  // Every liquid: class, carbon range (null where the scheme has none) and compounds.
  const LIQUIDS = {
    petrol: { cls: 'gasoline', range: null, list: [...pick({ isopentane: 55, mp2: 26, mp3: 17, n6: 18, mcp: 10, benzene: 7, mh2: 14, mh3: 15, iso8: 34, n7: 12, mch: 6, tmp234: 16, toluene: 100, n8: 6, etbz: 20, mpxyl: 68, oxyl: 27, ...C3, indane: 5, ...C4, mind1: 2, mind2: 3, mind3: 2.5, naph: 6, mn2: 6, mn1: 3, dmn1: 1, dmn2: 1.2, dmn3: 0.7, n9: 2.6, n10: 2.8, n11: 2.4, n12: 1.6 }), iso(965.5, 3), iso(1065, 1.8), iso(1165, 1.4)] },
    lighterFluid: { cls: 'distillate', range: 'light', list: distillate(6, 9, 7.2, 0.8, { toluene: 4 }) },
    whiteSpirit: { cls: 'distillate', range: 'medium', list: distillate(8, 13, 10.3, 0.95, scale(C3, 0.13)) },
    kerosene: { cls: 'distillate', range: 'heavy', list: distillate(9, 17, 12, 1.9, { ...scale(C3, 0.12), naph: 3, mn2: 5, mn1: 3, dmn1: 2, dmn2: 2 }) },
    diesel: { cls: 'distillate', range: 'heavy', list: [...distillate(9, 23, 15.5, 3.2, { tmb124: 3, naph: 2, mn2: 5, mn1: 3, dmn1: 4, dmn2: 5, dmn3: 3 }), ...pick({ pristane: 38, phytane: 28 })], hump: [1550, 330, 9] },
    isoLight: { cls: 'isoparaffinic', range: 'light', list: [...pick({ iso8: 100, tmp234: 42 }), iso(674, 14), iso(735, 18), iso(757, 34), iso(775, 12), iso(786, 9), iso(816, 13), iso(842, 7)] },
    isoMedium: { cls: 'isoparaffinic', range: 'medium', list: spread([], iso, 925, 1190, 9, 100, 10.6, 0.6) },
    isoHeavy: { cls: 'isoparaffinic', range: 'heavy', list: spread([], iso, 1180, 1690, 13, 100, 14, 1.1) },
    napaMedium: { cls: 'naphthenic', range: 'medium', list: [...spread(spread([], cyc, 912, 1290, 17, 100, 10.8, 0.9), iso, 918, 1290, 23, 60, 10.8, 0.9), ...[9, 10, 11, 12].map((n) => [n * 100, 'nalk', 26 * bell(n, 10.8, 0.9), `n-C${n}`])], hump: [1080, 90, 14] },
    napaHeavy: { cls: 'naphthenic', range: 'heavy', list: [...spread(spread([], cyc, 1120, 1790, 21, 100, 14, 1.3), iso, 1130, 1790, 27, 60, 14, 1.3), ...[12, 13, 14, 15, 16].map((n) => [n * 100, 'nalk', 24 * bell(n, 14, 1.3), `n-C${n}`])], hump: [1410, 150, 20] },
    xylenes: { cls: 'aromatic', range: 'light', list: pick({ toluene: 5, etbz: 27, mpxyl: 100, oxyl: 38 }) },
    aroMedium: { cls: 'aromatic', range: 'medium', list: pick({ oxyl: 3, ...scale(C3, 2.2), indane: 6, ...scale(C4, 1.2), naph: 1 }) },
    aroHeavy: { cls: 'aromatic', range: 'heavy', list: pick({ c4a: 6, c4b: 9, c4c: 8, c4d: 12, tetra1: 20, tetra2: 28, mind1: 9, mind2: 18, mind3: 16, naph: 62, mn2: 100, mn1: 52, dmn1: 21, dmn2: 26, dmn3: 15 }) },
    alkMedium: { cls: 'alkane', range: 'medium', list: pick({ n10: 38, n11: 100, n12: 84, n13: 24 }) },
    alkHeavy: { cls: 'alkane', range: 'heavy', list: pick({ n13: 30, n14: 100, n15: 92, n16: 46, n17: 11 }) },
    thinner: { cls: 'oxygenated', range: null, list: pick({ acetone: 100, etac: 48, toluene: 66, buac: 72, etbz: 6, mpxyl: 20, oxyl: 7 }) },
    remover: { cls: 'oxygenated', range: null, list: pick({ ipa: 36, mek: 100, toluene: 40, butoxy: 58 }) },
  };
  const polyethylene = [];
  for (let n = 8; n <= 21; n++) { const a = 100 * bell(n, 12.5, 4); polyethylene.push([n * 100, 'nalk', a * 0.62, `n-C${n}`], [n * 100 - 9, 'ene', a, `1-alkeen (C${n})|1-alkene (C${n})`], [n * 100 - 18, 'ene', a * 0.36, `alkadieen (C${n})|alkadiene (C${n})`]); }
  const MATERIALS = {
    wood: { list: pick({ furfural: 42, apinene: 100, camphene: 12, bpinene: 30, carene: 56, limonene: 34, guaiacol: 30, terpineol: 14, toluene: 7 }) },
    carpet: { list: pick({ benzene: 14, toluene: 44, etbz: 13, styrene: 100, benzald: 13, phenol: 9, ams: 24, naph: 7, biphenyl: 6 }) },
    plastic: { list: polyethylene },
  };

  // The volatile compounds leave first: the rate falls about threefold for every extra carbon atom.
  // Finds the time at which the wanted share of the total is gone.
  const total = (list) => list.reduce((s, c) => s + c[2], 0);
  function evaporate(list, share) {
    if (!share) return list;
    const after = (t) => list.map(([ri, k, a, name]) => [ri, k, a * Math.exp(-t * Math.exp(-(ri - 700) * 0.011)), name]);
    let lo = 0, hi = 1e9;
    for (let i = 0; i < 200; i++) { const mid = lo > 0 ? Math.sqrt(lo * hi) : hi / 1e6; if (total(after(mid)) > total(list) * (1 - share)) lo = mid; else hi = mid; if (hi / Math.max(lo, 1e-12) < 1.0001) break; }
    return after(hi);
  }
  // A sample: parts of liquids and materials, each scaled so that its highest peak has the given height.
  function mix(parts, seed) {
    const rnd = Fire.random(`gc ${seed}`), list = [], humps = [];
    for (const { source, share = 0, height = 1 } of parts) {
      const l = evaporate(source.list, share), top = Math.max(...l.map((c) => c[2]));
      for (const [ri, k, a, name] of l) if (a / top > 0.002) list.push([ri, k, (a / top) * height * (seed === null ? 1 : Math.exp(rnd.between(-0.1, 0.1))), name]);
      if (source.hump) humps.push([source.hump[0], source.hump[1], (source.hump[2] / 100) * height]);
    }
    return { list: list.sort((a, b) => a[0] - b[0]), humps, seed: `${seed}` };
  }
  // The signal of the total ion chromatogram (profile null) or of one extracted ion profile, at n places between two indices.
  function signal(sample, profile, lo, hi, n) {
    const y = new Float64Array(n), step = (hi - lo) / (n - 1), k = PROFILES.indexOf(profile), rnd = Fire.random(`noise ${sample.seed} ${profile}`);
    for (const [ri, kind, a] of sample.list) {
      const h = profile ? a * SHOWS[kind][k] : a, w = 1.25 + ri / 1500;
      if (h < 1e-4) continue;
      for (let i = Math.max(0, Math.ceil((ri - 5 * w - lo) / step)); i < n && lo + i * step < ri + 5 * w; i++) y[i] += h * Math.exp(-(((lo + i * step - ri) / w) ** 2) / 2);
    }
    for (const [c, w, h] of sample.humps) for (let i = 0; i < n; i++) y[i] += h * (profile ? [0.4, 0.6, 0, 0, 0][k] : 1) * Math.exp(-(((lo + i * step - c) / w) ** 2) / 2);
    for (let i = 0; i < n; i++) y[i] += rnd() * 0.004;
    return y;
  }
  const minutes = (ri) => 2 + (ri - 400) / 80;
  return { from, to, COMPOUNDS, PROFILES, IONS, SHOWS, LIQUIDS, MATERIALS, evaporate, mix, signal, minutes, total };
})();
globalThis.Gc = Gc;
