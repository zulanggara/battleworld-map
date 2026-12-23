// Generator geometri peta Battleworld.
// Membaca public/data/<map>.json (titik pusat tiap domain) dan menulis public/data/<map>.geo.json
// berisi poligon wilayah yang organik (Voronoi halus -> penugasan domain -> batas dihaluskan).
// Jalankan: npm run build:map   (deterministik: hasil sama setiap kali)
import { readFileSync, writeFileSync } from 'node:fs';
import { Delaunay } from 'd3-delaunay';
import * as L15 from './layout-2015.mjs';

const MAPS = process.argv.slice(2).length ? process.argv.slice(2) : ['bw2015', 'bw1984', 'bwmcu'];
const SIZE = 1000, PAD = 120;

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function makeNoise(seed) {
  const rnd = mulberry32(seed * 7919), perm = new Float64Array(512);
  for (let i = 0; i < 512; i++) perm[i] = rnd();
  const h = (x, y) => perm[((x * 73856093) ^ (y * 19349663)) & 511];
  const sm = t => t * t * (3 - 2 * t);
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; };
  return (x, y) => { let s = 0, amp = 0.5, f = 1 / 110; for (let o = 0; o < 4; o++) { s += amp * vn(x * f, y * f); amp /= 2; f *= 2; } return s * 2 - 0.94; };
}
const r1 = v => Math.round(v * 10) / 10;

function generate(mapId) {
  const data = JSON.parse(readFileSync(`public/data/${mapId}.json`, 'utf8'));
  if (data.generator.layout) return generateLayout(mapId, data);
  const G = data.generator, rnd = mulberry32(G.seed), noise = makeNoise(G.seed);
  const doms = data.domains.filter(d => d.seed);
  const shieldDom = data.domains.find(d => d.zone === 'shield');
  const shieldY = x => G.shield.y + G.shield.amp * Math.sin(x / G.shield.freq) + 8 * Math.sin(x / 31 + 1.3);

  // 1) titik acak + relaksasi Lloyd -> sel Voronoi seragam
  let pts = [];
  for (let i = 0; i < G.points; i++) pts.push([-PAD + rnd() * (SIZE + 2 * PAD), -PAD + rnd() * (SIZE + 2 * PAD)]);
  const box = [-PAD, -PAD, SIZE + PAD, SIZE + PAD];
  for (let k = 0; k < 2; k++) {
    const vor = Delaunay.from(pts).voronoi(box);
    pts = pts.map((p, i) => { const poly = vor.cellPolygon(i); if (!poly) return p;
      let x = 0, y = 0; for (let j = 0; j < poly.length - 1; j++) { x += poly[j][0]; y += poly[j][1]; } return [x / (poly.length - 1), y / (poly.length - 1)]; });
  }
  const delaunay = Delaunay.from(pts), vor = delaunay.voronoi(box);
  const N = pts.length;

  // 2) penugasan sel -> domain
  const owner = new Array(N);
  for (let i = 0; i < N; i++) {
    const [x, y] = pts[i];
    if (x < 25 || y < 25 || x > SIZE - 25 || y > SIZE - 25) { owner[i] = 'ocean'; continue; }
    const nz = noise(x, y) * G.noise;
    let zone = 'north';
    if (G.shield) { const sy = shieldY(x), dy = y - sy;
      if (Math.abs(dy) < G.shield.half + noise(x + 500, y) * 4) zone = 'shield'; else if (dy < 0) zone = 'south'; }
    let best = null, bestS = Infinity, bestIsland = false;
    for (const d of doms) {
      if (G.shield && d.zone !== zone && zone !== 'shield') continue;
      const dist = Math.hypot(x - d.seed[0], y - d.seed[1]);
      let s = dist / (G.R * d.w) + nz + noise(x * 1.7 + d.seed[0], y * 1.7) * 0.08;
      // benua membulat: makin jauh dari pusat, makin besar peluang jadi laut (pulau dikecualikan)
      if (!d.island) s += Math.max(0, Math.hypot((x - 500) / (G.rx || 430), (y - 500) / (G.ry || 470)) - 0.86) * 3.2;
      if (s < bestS) { bestS = s; best = d; }
    }
    // pulau: sel non-pulau yang terlalu dekat pulau jadi laut (selat)
    let moat = false;
    for (const d of doms) if (d.island && best !== d) {
      const dist = Math.hypot(x - d.seed[0], y - d.seed[1]);
      if (dist < G.R * d.w * 1.25) moat = true;
    }
    if (zone === 'shield') {
      // tembok hanya berdiri di atas daratan: cek apakah ada domain daratan di sekitar
      owner[i] = bestS < 1.05 ? shieldDom.id : 'ocean';
    } else owner[i] = (bestS < 1 && !moat) ? best.id : 'ocean';
    if (best && best.island && bestS < 1) owner[i] = best.id;
  }
  // 3) filter mayoritas (hapus bintik/eksklave kecil)
  const nb = i => [...delaunay.neighbors(i)];
  for (let pass = 0; pass < 3; pass++) {
    const next = owner.slice();
    for (let i = 0; i < N; i++) {
      if (owner[i] === shieldDom?.id) continue;
      const cnt = {}; let same = 0, tot = 0;
      for (const j of nb(i)) { cnt[owner[j]] = (cnt[owner[j]] || 0) + 1; tot++; if (owner[j] === owner[i]) same++; }
      if (same <= 1) { let m = null, mc = -1; for (const k in cnt) if (k !== shieldDom?.id && cnt[k] > mc) { mc = cnt[k]; m = k; } if (m) next[i] = m; }
    }
    for (let i = 0; i < N; i++) owner[i] = next[i];
  }

  build({ mapId, data, pts, vor, owner, nb, doms, shieldDom });
}

// Merakit poligon, label, tempat, dan ketetanggaan dari penugasan sel. period = dunia menyambung (3 salinan sel).
function build({ mapId, data, pts, vor, owner, nb, doms, shieldDom, period, places = {}, landmarks = {} }) {
  const N = pts.length, inMid = c => !period || (c >= 0 && c < period);
  // 4) kumpulkan tepi batas (tepi Voronoi antara dua pemilik berbeda)
  const key = p => `${p[0].toFixed(3)},${p[1].toFixed(3)}`;
  const vtx = new Map(); // key -> [x,y]
  const edgeMap = new Map(); // "ka|kb" -> {a,b,cells:[]}
  for (let i = 0; i < N; i++) {
    const poly = vor.cellPolygon(i); if (!poly) continue;
    for (let j = 0; j < poly.length - 1; j++) {
      const ka = key(poly[j]), kb = key(poly[j + 1]); vtx.set(ka, poly[j]); vtx.set(kb, poly[j + 1]);
      const ek = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      let e = edgeMap.get(ek); if (!e) { e = { a: ka < kb ? ka : kb, b: ka < kb ? kb : ka, cells: [] }; edgeMap.set(ek, e); }
      e.cells.push(i);
    }
  }
  const bEdges = [];
  for (const e of edgeMap.values()) {
    if (e.cells.length !== 2) continue;
    const o1 = owner[e.cells[0]], o2 = owner[e.cells[1]];
    if (o1 === o2) continue;
    e.pair = [o1, o2].sort(); bEdges.push(e);
  }
  const adj = new Map(); // vertex -> edges
  for (const e of bEdges) { for (const v of [e.a, e.b]) { if (!adj.has(v)) adj.set(v, []); adj.get(v).push(e); } }
  const isJunction = v => adj.get(v).length !== 2;

  // 5) rangkai tepi menjadi rantai antara titik simpul
  const chains = []; const used = new Set();
  const walk = (start, e0) => {
    const path = [start]; let v = start, e = e0;
    while (true) {
      used.add(e); const nv = e.a === v ? e.b : e.a; path.push(nv); v = nv;
      if (isJunction(v) || v === start) break;
      const ne = adj.get(v).find(x => !used.has(x)); if (!ne) break; e = ne;
    }
    return { pts: path.map(k => vtx.get(k)), pair: e0.pair, closed: path[0] === path[path.length - 1] && !isJunction(path[0]), s: path[0], e: path[path.length - 1] };
  };
  for (const [v, es] of adj) if (isJunction(v)) for (const e of es) if (!used.has(e)) chains.push(walk(v, e));
  for (const e of bEdges) if (!used.has(e)) chains.push(walk(e.a, e));

  // 6) haluskan rantai (Chaikin, ujung tetap)
  const chaikin = (p, closed, it = 3) => {
    for (let k = 0; k < it; k++) {
      const out = closed ? [] : [p[0]];
      const n = p.length - 1;
      for (let i = 0; i < n; i++) { const a = p[i], b = p[i + 1];
        out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
      if (closed) out.push(out[0]); else out.push(p[p.length - 1]);
      p = out;
    }
    return p;
  };
  for (const c of chains) c.sm = chaikin(c.pts, c.closed, period ? 2 : 3);

  // 7) rakit cincin poligon per domain
  const ids = [...doms.map(d => d.id), ...(shieldDom ? [shieldDom.id] : [])];
  const geo = { id: mapId, size: SIZE, ...(period ? { period } : {}), domains: {}, adjacency: [], places: [], landmarks: { ...landmarks } };
  const ringArea = r => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return a / 2; };
  for (const id of ids) {
    const mine = chains.filter(c => c.pair.includes(id));
    const rings = []; const done = new Set();
    for (const c of mine) {
      if (done.has(c)) continue; done.add(c);
      if (c.closed) { rings.push(c.sm); continue; }
      let ring = c.sm.slice(), end = c.e, guard = 0;
      while (end !== c.s && guard++ < 5000) {
        const nx = mine.find(o => !done.has(o) && !o.closed && (o.s === end || o.e === end));
        if (!nx) break; done.add(nx);
        if (nx.s === end) { ring.push(...nx.sm.slice(1)); end = nx.e; } else { ring.push(...nx.sm.slice().reverse().slice(1)); end = nx.s; }
      }
      if (period && end !== c.s) continue; // cincin terpotong di tepi salinan terluar
      rings.push(ring);
    }
    const midX = r => r.reduce((t, p) => t + p[0], 0) / r.length;
    const kept = rings.filter(r => Math.abs(ringArea(r)) > (period ? 60 : 120) && inMid(midX(r))).map(r => r.map(p => [r1(p[0]), r1(p[1])]));
    // titik label: sel milik domain yang paling jauh dari batas, condong ke pusat
    const inR = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
    const cells = []; for (let i = 0; i < N; i++) if (owner[i] === id && (!period || kept.some(r => inR(pts[i], r)))) cells.push(i);
    const depth = new Map(); let frontier = cells.filter(i => nb(i).some(j => owner[j] !== id));
    frontier.forEach(i => depth.set(i, 0));
    while (frontier.length) { const nf = []; for (const i of frontier) for (const j of nb(i)) if (owner[j] === id && !depth.has(j)) { depth.set(j, depth.get(i) + 1); nf.push(j); } frontier = nf; }
    const dom = data.domains.find(d => d.id === id);
    let best = cells[0], bs = -Infinity;
    for (const i of cells) { const d0 = depth.get(i) ?? 0; const pen = dom.seed ? Math.hypot(pts[i][0] - dom.seed[0], pts[i][1] - dom.seed[1]) / 60 : 0; const s = Math.min(d0, period ? 99 : 6) - pen * 0.5; if (s > bs) { bs = s; best = i; } }
    let area = 0; for (const r of kept) area += Math.abs(ringArea(r));
    if (!cells.length) { const n = owner.filter(o => o === id).length; console.error(`  !! ${id}: kosong (sel mentah ${n}, cincin ${rings.length})`); continue; }
    const at = pts[best], ax = labelAxis(at, kept, dom, inR);
    geo.domains[id] = { rings: kept, label: [r1(ax.x), r1(ax.y)], rot: ax.rot, len: Math.round(ax.len), hgt: Math.round(ax.hgt), area: Math.round(area), cells: cells.length };
    // tempat & landmark: titik saling berjauhan, tidak menimpa nama domain
    const names = [...(data.landmarks || []).filter(l => l.domain === id && !l.at).map(l => ({ lm: l.id })), ...(places[id] || []).map((n, i) => ({ n, t: i ? 2 : 1 }))];
    if (names.length) {
      const taken = []; for (let k = -2; k <= 2; k++) taken.push([ax.x + Math.cos(ax.rot * Math.PI / 180) * ax.len * k / 5.5, ax.y + Math.sin(ax.rot * Math.PI / 180) * ax.len * k / 5.5]);
      let cand = cells.filter(i => (depth.get(i) ?? 0) >= 1); if (cand.length < names.length) cand = cells;
      for (const nm of names) { let bi = cand[0], bd = -1;
        for (const i of cand) { let m = 1e9; for (const t of taken) m = Math.min(m, Math.hypot((t[0] - pts[i][0]) * 0.75, t[1] - pts[i][1])); m = Math.min(m, 26 + ((i * 7919) % 97) / 40); if (m > bd) { bd = m; bi = i; } }
        const p = [r1(pts[bi][0]), r1(pts[bi][1])]; taken.push(p);
        if (nm.lm) geo.landmarks[nm.lm] = p; else geo.places.push([id, nm.n, p[0], p[1], nm.t]); }
    }
    if (!kept.length) console.warn(`  ! domain ${id} tidak punya wilayah`);
  }
  // 8) ketetanggaan antar domain (untuk fitur rute)
  const adjCount = {};
  for (const e of bEdges) { if (e.pair.includes('ocean') || !inMid(vtx.get(e.a)[0])) continue; const k = e.pair.join('|'); adjCount[k] = (adjCount[k] || 0) + 1; }
  geo.adjacency = Object.entries(adjCount).filter(([, n]) => n >= 2).map(([k, n]) => [...k.split('|'), n]);
  writeFileSync(`public/data/${mapId}.geo.json`, JSON.stringify(geo));
  console.log(`${mapId}: ${Object.keys(geo.domains).length} domain, ${geo.adjacency.length} perbatasan, ${chains.length} rantai`);
  for (const [id, d] of Object.entries(geo.domains)) console.log(`  ${id.padEnd(16)} sel=${String(d.cells).padStart(4)} cincin=${d.rings.length}`);
}

// Sumbu label ala peta Azgaar: arah terpanjang yang masih muat di dalam wilayah, dibatasi ±25°.
function labelAxis(at, rings, dom, inR) {
  const inside = p => rings.some(r => inR(p, r)); let best = { score: -1 };
  const run = (p, dx, dy) => { let d = 0; while (d < 400 && inside([p[0] + dx * d, p[1] + dy * d])) d += 2; return d; };
  const cands = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const p = [at[0] + i * 7, at[1] + j * 7]; if (inside(p)) cands.push(p); }
  if (!cands.length) cands.push(at);
  for (const p of cands) for (let a = -25; a <= 25; a += 5) {
    const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), f = run(p, c, s), b = run(p, -c, -s), u = run(p, -s, c), d = run(p, s, -c);
    const len = 2 * Math.min(f, b) + Math.abs(f - b) * 0.3, hgt = 2 * Math.min(u, d), score = Math.min(len, hgt * 3.4) + len * 0.12 - Math.abs(a) * 0.7;
    if (score > best.score) best = { score, x: p[0], y: p[1], rot: a, len: 2 * Math.min(f, b), hgt };
  }
  return best;
}

// Peta 2015: penugasan sel dari tata letak resmi, di dunia silinder (tepi kiri menyambung ke kanan).
function generateLayout(mapId, data) {
  const G = data.generator, P = L15.PERIOD, n = G.points, rnd = mulberry32(G.seed), raw = makeNoise(G.seed);
  const noise = (x, y) => { x = ((x % P) + P) % P; const t = x < P - 160 ? 0 : (x - P + 160) / 160, k = t * t * (3 - 2 * t); return k ? raw(x, y) * (1 - k) + raw(x - P, y) * k : raw(x, y); };
  let base = Array.from({ length: n }, () => [rnd() * P, rnd() * SIZE]);
  const tile = b => [-P, 0, P].flatMap(dx => b.map(p => [p[0] + dx, p[1]])), box = [-P, 0, 2 * P, SIZE];
  for (let k = 0; k < 2; k++) { const v = Delaunay.from(tile(base)).voronoi(box);
    base = base.map((p, i) => { const c = v.cellPolygon(n + i); let x = 0, y = 0; for (let j = 0; j < c.length - 1; j++) { x += c[j][0]; y += c[j][1]; } return [((x / (c.length - 1)) % P + P) % P, y / (c.length - 1)]; }); }
  const pts = tile(base), delaunay = Delaunay.from(pts), vor = delaunay.voronoi(box), nbs = pts.map((_, i) => [...delaunay.neighbors(i)]), nb = i => nbs[i];
  const doms = data.domains.filter(d => L15.LAYOUT[d.id]), shieldDom = data.domains.find(d => d.zone === 'shield');
  const shieldY = x => L15.SHIELD.y + L15.SHIELD.amp * Math.cos((x - 500) / P * 2 * Math.PI);
  const score = (x, y, zone) => { let id = null, s = Infinity, isl = Infinity;
    const wx = x + noise(x + 300, y + 90) * 16, wy = y + noise(x + 70, y + 400) * 16;
    for (const d of doms) { if (zone && d.zone !== zone) continue; let m = Infinity;
      for (const b of L15.LAYOUT[d.id]) { let dx = Math.abs(wx - b.x); if (dx > P / 2) dx = P - dx; m = Math.min(m, Math.hypot(dx * Math.max(b.sx, .6), wy - b.y) - b.r); }
      if (m < s) { s = m; id = d.id; } if (L15.ISLANDS.includes(d.id)) isl = Math.min(isl, m); }
    return { id, s, isl }; };
  const mid = base.map(([x, y]) => {
    if (y < 150 || y > 850) return 'ocean';
    const dy = y - shieldY(x);
    if (Math.abs(dy) < L15.SHIELD.half) { const q = score(x, y); return q.s < 9 ? shieldDom.id : 'ocean'; }
    const q = score(x, y, dy < 0 ? 'south' : 'north'), coast = 6 + noise(x * 2.2, y * 2.2) * 9;
    if (q.s > coast) return 'ocean';
    if (!L15.ISLANDS.includes(q.id) && q.isl < 11) return 'ocean';
    return q.id; });
  let owner = pts.map((_, i) => mid[i % n]);
  const sync = o => { for (let i = 0; i < n; i++) o[i] = o[2 * n + i] = o[n + i]; return o; };
  for (let pass = 0; pass < 3; pass++) { const next = owner.slice();
    for (let i = n; i < 2 * n; i++) { if (owner[i] === shieldDom.id) continue; const cnt = {}; let same = 0;
      for (const j of nb(i)) { cnt[owner[j]] = (cnt[owner[j]] || 0) + 1; if (owner[j] === owner[i]) same++; }
      if (same <= 1) { const m = Object.entries(cnt).filter(([k]) => k !== shieldDom.id).sort((a, b) => b[1] - a[1])[0]; if (m) next[i] = m[0]; } }
    owner = sync(next); }
  // gumpalan kecil (danau liar / eksklave) dilebur ke tetangga terbanyak
  const seen = new Set();
  for (let i = n; i < 2 * n; i++) { if (seen.has(i % n)) continue; const comp = [i], id = owner[i], border = {}; seen.add(i % n);
    for (let q = 0; q < comp.length; q++) for (const j of nb(n + comp[q] % n)) { if (owner[j] === id) { if (!seen.has(j % n)) { seen.add(j % n); comp.push(j); } } else border[owner[j]] = (border[owner[j]] || 0) + 1; }
    if (comp.length < (id === 'ocean' ? 40 : 9) && id !== shieldDom.id) { const m = Object.entries(border).filter(([k]) => k !== shieldDom.id).sort((a, b) => b[1] - a[1])[0]; if (m) comp.forEach(c => { owner[n + c % n] = m[0]; }); } }
  sync(owner);
  build({ mapId, data, pts, vor, owner, nb, doms, shieldDom, period: P, places: L15.PLACES, landmarks: L15.LANDMARKS });
}
for (const m of MAPS) generate(m);
