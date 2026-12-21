/* Generator tekstur peta (canvas) untuk gaya "Satelit" dan "Atlas Kuno".
   Semua digambar prosedural di browser: tidak ada gambar eksternal. */
(function () {
  'use strict';

  function rng(seed) {
    let a = seed | 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function valueNoise(seed) {
    const r = rng(seed), P = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) P[i] = r();
    const h = (x, y) => P[((x * 374761393) ^ (y * 668265263)) & 1023];
    return function (x, y) {
      const xi = Math.floor(x), yi = Math.floor(y); let xf = x - xi, yf = y - yi;
      xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf);
      const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
      return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
    };
  }
  const hex = c => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };

  const BIOME = {
    city: '#77736a', mountain: '#6e5c49', forest: '#3e6b34', jungle: '#365a2a', desert: '#c9a06a', plains: '#8a9a52',
    toxic: '#4f8f2a', tech: '#6c7480', wasteland: '#9c6a42', dead: '#4b4f45', magic: '#6e2a33', island: '#5f9a4a', wall: '#8f8a80'
  };

  function build(data, geo, style, W) {
    W = W || 2048;
    const S = W / geo.size;
    const cv = document.createElement('canvas'); cv.width = cv.height = W;
    const ctx = cv.getContext('2d');
    const R = rng(data.generator.seed + (style === 'atlas' ? 7 : 3));
    const toC = p => [p[0] * S, (geo.size - p[1]) * S];

    const paths = {};
    for (const d of data.domains) {
      const g = geo.domains[d.id]; if (!g) continue;
      const p = new Path2D();
      for (const ring of g.rings) { ring.forEach((pt, i) => { const [x, y] = toC(pt); i ? p.lineTo(x, y) : p.moveTo(x, y); }); p.closePath(); }
      paths[d.id] = p;
    }
    const land = new Path2D(); Object.values(paths).forEach(p => land.addPath(p));
    const atlas = style === 'atlas';
    if (style === 'political' || style === 'doom') return flat(ctx, cv, data, paths, land, style, S);

    // --- laut
    if (atlas) { ctx.fillStyle = '#d9c79c'; ctx.fillRect(0, 0, W, W); }
    else {
      ctx.fillStyle = OCEAN.satellite; ctx.fillRect(0, 0, W, W);
    }
    // --- garis gelombang / landas kontinen
    ctx.save(); ctx.lineJoin = 'round';
    if (atlas) {
      ctx.strokeStyle = 'rgba(90,62,27,.35)';
      for (let k = 1; k <= 4; k++) { ctx.lineWidth = 1.2; ctx.setLineDash([2 + k * 2, 4 + k]); ctx.save(); ctx.lineWidth = k * 9 * S / 2; ctx.globalAlpha = 0.18; ctx.stroke(land); ctx.restore(); }
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(90,62,27,.25)'; ctx.lineWidth = 1;
      for (let i = 0; i < 260; i++) { const x = R() * W, y = R() * W; ctx.beginPath(); ctx.arc(x, y, 6 + R() * 6, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    } else {
      ctx.strokeStyle = 'rgba(60,170,190,.35)'; ctx.lineWidth = 26 * S; ctx.filter = 'blur(10px)'; ctx.stroke(land);
      ctx.strokeStyle = 'rgba(120,210,215,.45)'; ctx.lineWidth = 9 * S; ctx.filter = 'blur(4px)'; ctx.stroke(land);
      ctx.filter = 'none';
    }
    ctx.restore();

    // --- daratan per domain
    for (const d of data.domains) {
      const p = paths[d.id]; if (!p) continue;
      ctx.fillStyle = atlas ? mix('#efe2bf', d.color, 0.16) : mix(BIOME[d.biome] || '#777', d.color, 0.22);
      ctx.fill(p);
    }
    if (!atlas) { ctx.save(); ctx.strokeStyle = 'rgba(230,214,170,.7)'; ctx.lineWidth = 2.2 * S; ctx.stroke(land); ctx.restore(); }

    // --- dekorasi bioma
    const ink = atlas ? 'rgba(74,47,18,.75)' : null;
    for (const d of data.domains) {
      const p = paths[d.id], g = geo.domains[d.id]; if (!p) continue;
      ctx.save(); ctx.clip(p);
      const xs = [], ys = []; g.rings.forEach(r => r.forEach(pt => { xs.push(pt[0]); ys.push(pt[1]); }));
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const n = Math.round(g.area / 260);
      const pick = () => { const pt = [x0 + R() * (x1 - x0), y0 + R() * (y1 - y0)]; return toC(pt); };
      decorate(ctx, d.biome, n, pick, R, S, atlas, ink, d.color);
      ctx.restore();
    }

    // --- tembok Shield: pola batu bata
    const sh = data.domains.find(d => d.zone === 'shield');
    if (sh && paths[sh.id]) {
      ctx.save(); ctx.clip(paths[sh.id]);
      ctx.fillStyle = atlas ? '#cdbb8f' : '#a39d92'; ctx.fill(paths[sh.id]);
      ctx.strokeStyle = atlas ? 'rgba(74,47,18,.6)' : 'rgba(40,36,30,.55)'; ctx.lineWidth = 1;
      for (let y = 0; y < W; y += 6) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        for (let x = (y / 6) % 2 ? 0 : 6; x < W; x += 12) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 6); ctx.stroke(); } }
      ctx.restore();
    }

    // --- garis pantai
    ctx.save(); ctx.lineJoin = 'round';
    if (atlas) { ctx.strokeStyle = '#4a2f12'; ctx.lineWidth = 2.2; ctx.stroke(land); }
    ctx.restore();

    // --- noise per piksel
    const noise = valueNoise(data.generator.seed);
    const img = ctx.getImageData(0, 0, W, W), px = img.data;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const f = (noise(x / 90, y / 90) * 0.55 + noise(x / 22, y / 22) * 0.3 + noise(x / 5, y / 5) * 0.15);
      const m = atlas ? 0.86 + f * 0.24 : 0.78 + f * 0.44;
      const i = (y * W + x) * 4; px[i] *= m; px[i + 1] *= m; px[i + 2] *= m;
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }

  const OCEAN = { satellite: '#0e3a56', atlas: '#d9c79c', political: '#a8d4ea', doom: '#06100c' };

  function flat(ctx, cv, data, paths, land, style, S) {
    const W = cv.width, doom = style === 'doom';
    ctx.fillStyle = OCEAN[style]; ctx.fillRect(0, 0, W, W);
    for (const d of data.domains) { const p = paths[d.id]; if (!p) continue;
      ctx.fillStyle = doom ? mix('#0b1712', d.color, d.zone === 'shield' ? 0.6 : 0.22) : d.zone === 'shield' ? '#8c8c8c' : d.color; ctx.fill(p);
      ctx.strokeStyle = doom ? d.color : '#ffffff'; ctx.lineWidth = 1.6 * S; ctx.stroke(p); }
    if (!doom) { ctx.strokeStyle = 'rgba(60,110,140,.5)'; ctx.lineWidth = 1.2 * S; ctx.stroke(land); }
    return cv;
  }

  // Tekstur equirectangular 2:1 untuk globe: peta persegi di belahan tengah, sisanya laut.
  function globe(src, oceanHex, size) {
    size = size || 1024;
    const cv = document.createElement('canvas'); cv.width = size * 2; cv.height = size;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = oceanHex; ctx.fillRect(0, 0, size * 2, size);
    // tekstur laut halus agar sisi belakang planet tidak polos
    const nz = valueNoise(77), img = ctx.getImageData(0, 0, size * 2, size), px = img.data;
    for (let y = 0; y < size; y++) for (let x = 0; x < size * 2; x++) { const f = 0.88 + (nz(x / 70, y / 70) * 0.7 + nz(x / 9, y / 9) * 0.3) * 0.24, i = (y * size * 2 + x) * 4; px[i] *= f; px[i + 1] *= f; px[i + 2] *= f; }
    ctx.putImageData(img, 0, 0);
    // tempel peta dengan tepi memudar
    const t = document.createElement('canvas'); t.width = t.height = size; const tc = t.getContext('2d');
    tc.drawImage(src, 0, 0, size, size);
    tc.globalCompositeOperation = 'destination-in';
    const f = size * 0.06;
    const m = document.createElement('canvas'); m.width = m.height = size; const mc = m.getContext('2d');
    mc.fillStyle = '#000'; mc.fillRect(f, f, size - 2 * f, size - 2 * f);
    const m2 = document.createElement('canvas'); m2.width = m2.height = size; const m2c = m2.getContext('2d');
    m2c.filter = `blur(${f / 2}px)`; m2c.drawImage(m, 0, 0);
    tc.drawImage(m2, 0, 0); tc.globalCompositeOperation = 'source-over';
    ctx.drawImage(t, size / 2, 0);
    return cv;
  }

  function decorate(ctx, biome, n, pick, R, S, atlas, ink, color) {
    const stroke = c => (ctx.strokeStyle = ink || c), fill = c => (ctx.fillStyle = ink || c);
    switch (biome) {
      case 'mountain': {
        for (let i = 0; i < n * 0.9; i++) { const [x, y] = pick(), s = (5 + R() * 7) * S;
          if (atlas) { ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x, y - s * 1.3); ctx.lineTo(x + s, y); stroke(); ctx.lineWidth = 1.3; ctx.stroke(); }
          else { ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x, y - s * 1.3); ctx.lineTo(x, y); ctx.fillStyle = 'rgba(235,225,210,.55)'; ctx.fill();
            ctx.beginPath(); ctx.moveTo(x, y - s * 1.3); ctx.lineTo(x + s, y); ctx.lineTo(x, y); ctx.fillStyle = 'rgba(30,22,15,.45)'; ctx.fill(); } }
        break; }
      case 'forest': case 'jungle': case 'island': {
        for (let i = 0; i < n * 2.2; i++) { const [x, y] = pick(), r = (1.6 + R() * 2.4) * S;
          ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
          if (atlas) { stroke(); ctx.lineWidth = 0.9; ctx.stroke(); } else { ctx.fillStyle = biome === 'jungle' ? (R() < .5 ? 'rgba(120,60,160,.45)' : 'rgba(20,50,18,.55)') : 'rgba(20,48,18,.5)'; ctx.fill(); } }
        break; }
      case 'city': case 'tech': {
        for (let i = 0; i < n * 2.4; i++) { const [x, y] = pick(), w = (1.5 + R() * 3) * S, h = (1.5 + R() * 3) * S;
          if (atlas) { if (R() < .3) { stroke(); ctx.lineWidth = .8; ctx.strokeRect(x, y, w, h); } }
          else { ctx.fillStyle = biome === 'tech' ? `rgba(${R() < .3 ? '255,210,120' : '200,210,225'},${.35 + R() * .35})` : `rgba(225,220,205,${.25 + R() * .35})`; ctx.fillRect(x, y, w, h); } }
        if (!atlas) { ctx.strokeStyle = 'rgba(30,30,30,.25)'; ctx.lineWidth = 1; for (let i = 0; i < n * .5; i++) { const [x, y] = pick(); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (R() - .5) * 60 * S, y + (R() - .5) * 60 * S); ctx.stroke(); } }
        break; }
      case 'desert': case 'wasteland': {
        ctx.lineWidth = 1.1;
        for (let i = 0; i < n * 1.2; i++) { const [x, y] = pick(), s = (6 + R() * 8) * S;
          ctx.beginPath(); ctx.moveTo(x - s, y); ctx.quadraticCurveTo(x, y - s * .5, x + s, y);
          ctx.strokeStyle = ink || (biome === 'desert' ? 'rgba(120,80,40,.4)' : 'rgba(60,30,15,.45)'); ctx.stroke(); }
        break; }
      case 'toxic': {
        for (let i = 0; i < n * .8; i++) { const [x, y] = pick(), r = (4 + R() * 9) * S;
          if (atlas) { ctx.beginPath(); ctx.arc(x, y, r * .5, 0, 7); stroke(); ctx.lineWidth = .8; ctx.stroke(); }
          else { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(150,255,80,.55)'); g.addColorStop(1, 'rgba(150,255,80,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); } }
        break; }
      case 'magic': {
        for (let i = 0; i < n * .8; i++) { const [x, y] = pick(), r = (3 + R() * 8) * S;
          if (atlas) { ctx.beginPath(); ctx.moveTo(x, y - r * .6); ctx.lineTo(x + r * .2, y); ctx.lineTo(x, y + r * .6); ctx.lineTo(x - r * .2, y); ctx.closePath(); fill(); ctx.fill(); }
          else { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,90,40,.6)'); g.addColorStop(1, 'rgba(255,90,40,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); } }
        break; }
      case 'dead': {
        for (let i = 0; i < n * 1.3; i++) { const [x, y] = pick(), r = (1 + R() * 3) * S;
          if (atlas) { ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); stroke(); ctx.lineWidth = .8; ctx.stroke(); }
          else { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = R() < .5 ? 'rgba(20,22,18,.5)' : 'rgba(140,150,110,.35)'; ctx.fill(); } }
        break; }
      case 'plains': {
        for (let i = 0; i < n * .9; i++) { const [x, y] = pick(), w = (6 + R() * 10) * S, h = (4 + R() * 7) * S;
          if (atlas) { if (R() < .4) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 3 * S, y - 3 * S); stroke(); ctx.lineWidth = .8; ctx.stroke(); } }
          else { ctx.fillStyle = `rgba(${R() < .5 ? '200,190,110' : '90,120,50'},.28)`; ctx.fillRect(x, y, w, h); } }
        break; }
    }
  }

  window.BWTexture = { build, globe, BIOME, OCEAN };
})();
