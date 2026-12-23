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

  // span = { x0, w }: rentang horizontal (unit peta) yang digambar — satu periode dunia, agar bisa diulang ke samping.
  function build(data, geo, style, W, span) {
    W = W || 2048; span = span || { x0: 0, w: geo.size };
    const S = W / geo.size, WX = Math.round(span.w * S);
    const cv = document.createElement('canvas'); cv.width = WX; cv.height = W;
    const ctx = cv.getContext('2d');
    const R = rng(data.generator.seed + (style === 'atlas' ? 7 : 3));
    const toC = p => [(p[0] - span.x0) * S, (geo.size - p[1]) * S];

    const paths = {};
    for (const d of data.domains) {
      const g = geo.domains[d.id]; if (!g) continue;
      const p = new Path2D();
      // dunia melingkar: gambar juga salinan ±satu putaran supaya wilayah di tepi menyambung
      for (const sh of [-span.w, 0, span.w]) for (const ring of g.rings) {
        if (sh && !ring.some(pt => { const x = pt[0] + sh - span.x0; return x > -60 && x < span.w + 60; })) continue;
        ring.forEach((pt, i) => { const [x, y] = toC([pt[0] + sh, pt[1]]); i ? p.lineTo(x, y) : p.moveTo(x, y); }); p.closePath(); }
      paths[d.id] = p;
    }
    const land = new Path2D(); Object.values(paths).forEach(p => land.addPath(p));
    const atlas = style === 'atlas';
    if (style === 'political' || style === 'doom') return flat(ctx, cv, data, paths, land, style, S);

    // --- laut
    if (atlas) { ctx.fillStyle = '#d9c79c'; ctx.fillRect(0, 0, WX, W); }
    else {
      ctx.fillStyle = OCEAN.satellite; ctx.fillRect(0, 0, WX, W);
    }
    // --- garis gelombang / landas kontinen
    ctx.save(); ctx.lineJoin = 'round';
    if (atlas) {
      ctx.strokeStyle = 'rgba(90,62,27,.35)';
      for (let k = 1; k <= 4; k++) { ctx.lineWidth = 1.2; ctx.setLineDash([2 + k * 2, 4 + k]); ctx.save(); ctx.lineWidth = k * 9 * S / 2; ctx.globalAlpha = 0.18; ctx.stroke(land); ctx.restore(); }
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(90,62,27,.25)'; ctx.lineWidth = 1;
      for (let i = 0; i < 260 * WX / W; i++) { const x = R() * WX, y = R() * W; ctx.beginPath(); ctx.arc(x, y, 6 + R() * 6, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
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
      const pick = () => { const pt = [x0 + R() * (x1 - x0), y0 + R() * (y1 - y0)]; const c = toC(pt); c[0] = ((c[0] % WX) + WX) % WX; return c; };
      decorate(ctx, d.biome, n, pick, R, S, atlas, ink, d.color);
      ctx.restore();
    }

    // --- tembok Shield: pola batu bata
    const sh = data.domains.find(d => d.zone === 'shield');
    if (sh && paths[sh.id]) {
      ctx.save(); ctx.clip(paths[sh.id]);
      ctx.fillStyle = atlas ? '#cdbb8f' : '#a39d92'; ctx.fill(paths[sh.id]);
      ctx.strokeStyle = atlas ? 'rgba(74,47,18,.6)' : 'rgba(40,36,30,.55)'; ctx.lineWidth = 1;
      for (let y = 0; y < W; y += 6) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WX, y); ctx.stroke();
        for (let x = (y / 6) % 2 ? 0 : 6; x < WX; x += 12) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 6); ctx.stroke(); } }
      ctx.restore();
    }

    // --- garis pantai
    ctx.save(); ctx.lineJoin = 'round';
    if (atlas) { ctx.strokeStyle = '#4a2f12'; ctx.lineWidth = 2.2; ctx.stroke(land); }
    ctx.restore();

    // --- noise per piksel
    const noise = valueNoise(data.generator.seed);
    // noise yang menyambung di tepi kiri-kanan (tileable) supaya sambungan antar-periode tidak terlihat
    const F = (x, y) => noise(x / 90, y / 90) * 0.55 + noise(x / 22, y / 22) * 0.3 + noise(x / 5, y / 5) * 0.15;
    const img = ctx.getImageData(0, 0, WX, W), px = img.data;
    for (let y = 0; y < W; y++) for (let x = 0; x < WX; x++) {
      const t = x / WX, s = t < 0.85 ? 0 : (t - 0.85) / 0.15, b = s * s * (3 - 2 * s);
      const f = b ? F(x, y) * (1 - b) + F(x - WX, y) * b : F(x, y);
      const m = atlas ? 0.86 + f * 0.24 : 0.78 + f * 0.44;
      const i = (y * WX + x) * 4; px[i] *= m; px[i + 1] *= m; px[i + 2] *= m;
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }

  const OCEAN = { satellite: '#0e3a56', atlas: '#d9c79c', political: '#6d8fc4', doom: '#06100c' };

  function flat(ctx, cv, data, paths, land, style, S) {
    const doom = style === 'doom';
    ctx.fillStyle = OCEAN[style]; ctx.fillRect(0, 0, cv.width, cv.height);
    // halo pantai berlapis (kedalaman laut) seperti peta fantasi
    ctx.lineJoin = 'round';
    for (const [w, a] of doom ? [[26, .05], [12, .08]] : [[58, .13], [34, .15], [14, .2]]) { ctx.strokeStyle = doom ? `rgba(60,255,150,${a})` : `rgba(214,226,246,${a})`; ctx.lineWidth = w * S; ctx.stroke(land); }
    for (const d of data.domains) { const p = paths[d.id]; if (!p) continue;
      ctx.fillStyle = doom ? mix('#0b1712', d.color, d.zone === 'shield' ? 0.6 : 0.22) : d.zone === 'shield' ? '#a49a86' : mix(d.color, '#fff6e6', 0.56); ctx.fill(p);
      if (doom) { ctx.strokeStyle = d.color; ctx.lineWidth = 1.2 * S; ctx.stroke(p); } }
    if (!doom) { ctx.globalCompositeOperation = 'destination-over'; ctx.strokeStyle = 'rgba(52,66,104,.75)'; ctx.lineWidth = 2.4 * S; ctx.globalCompositeOperation = 'source-over';
      reliefDots(ctx, data, paths, S); }
    return cv;
  }

  // tekstur kertas halus + garis tepi pantai: tepi darat digelapkan dari dalam, tanpa mengganggu batas domain
  function reliefDots(ctx, data, paths, S) {
    const R = rng(data.generator.seed + 11), w = ctx.canvas.width, h = ctx.canvas.height;
    ctx.fillStyle = 'rgba(70,60,50,.05)';
    for (let i = 0; i < 5200; i++) ctx.fillRect(R() * w, R() * h, 1 + R() * 2.4 * S, 1);
  }

  // Tekstur equirectangular 2:1 untuk globe. Peta datar diperlakukan sebagai proyeksi Mercator
  // satu periode dunia (world.P unit = 360°), jadi globe menyambung penuh tanpa sisi kosong.
  //   src  : canvas/gambar peta datar, mencakup span {x0, w} (unit peta) × tinggi 0..1000
  //   world: { P, cx } — keliling dunia & pusat bujur 0
  function globe(src, span, oceanHex, size, world) {
    size = size || 1024;
    const OW = size * 2, OH = size, R = world.P / (2 * Math.PI);
    const sw = Math.min(src.width || src.naturalWidth, 3072), sh = Math.round(sw * ((src.height || src.naturalHeight) / (src.width || src.naturalWidth)));
    const sc = document.createElement('canvas'); sc.width = sw; sc.height = sh; sc.getContext('2d').drawImage(src, 0, 0, sw, sh);
    const sp = new Uint32Array(sc.getContext('2d').getImageData(0, 0, sw, sh).data.buffer);
    const cv = document.createElement('canvas'); cv.width = OW; cv.height = OH;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(OW, OH), out = new Uint32Array(img.data.buffer);
    const [or, og, ob] = hex(oceanHex), nz = valueNoise(77), wrapSpan = Math.abs(span.w - world.P) < 1;
    const col = new Float32Array(OW);
    for (let i = 0; i < OW; i++) { const lon = (i + 0.5) / OW * 360 - 180; let u = (world.cx + lon / 360 * world.P - span.x0) / span.w; if (wrapSpan) u -= Math.floor(u); col[i] = u; }
    for (let j = 0; j < OH; j++) {
      const lat = 90 - (j + 0.5) / OH * 180, la = Math.abs(lat);
      const y = la > 89.5 ? 1e9 * Math.sign(lat) : 500 + R * Math.asinh(Math.tan(lat * Math.PI / 180)), v = 1 - y / 1000;
      const sy = Math.floor(v * sh), rowOk = v >= 0 && v < 1, ice = la > 84 ? Math.min(1, (la - 84) / 3) : 0;
      for (let i = 0; i < OW; i++) {
        const u = col[i], k = j * OW + i;
        if (rowOk && u >= 0 && u < 1) { out[k] = sp[sy * sw + Math.floor(u * sw)] | 0xff000000; continue; }
        const f = 0.9 + (nz(i / 60, j / 60) * 0.7 + nz(i / 9, j / 9) * 0.3) * 0.2;
        let r = or * f, g = og * f, b = ob * f;
        if (ice) { r += (235 - r) * ice; g += (242 - g) * ice; b += (248 - b) * ice; }
        out[k] = 0xff000000 | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | Math.min(255, r);
      }
    }
    ctx.putImageData(img, 0, 0);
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
