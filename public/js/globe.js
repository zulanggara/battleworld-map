/* Mode Globe: proyeksi ortografik tekstur peta ke bola, dirender per piksel di canvas 2D.
   Koordinat peta (x,y ∈ 0..1000) dipetakan ke satu belahan bumi: lon −90..90, lat −90..90. */
(function () {
  'use strict';
  const D = Math.PI / 180;
  // Dunia berbentuk silinder: peta datar = proyeksi Mercator, keliling P unit (= 360°), bujur 0 di x = cx.
  const W = { P: 1250, cx: 500 };
  const setWorld = (P, cx) => { W.P = P; W.cx = cx; };
  const toLL = (x, y) => { const R = W.P / (2 * Math.PI); let lon = (x - W.cx) / W.P * 360; lon = ((lon + 540) % 360 + 360) % 360 - 180;
    return [lon, Math.atan(Math.sinh((y - 500) / R)) / D]; };
  const toXY = (lon, lat) => { const R = W.P / (2 * Math.PI); lon = ((lon + 540) % 360 + 360) % 360 - 180;
    return [W.cx + lon / 360 * W.P, 500 + R * Math.asinh(Math.tan(Math.max(-89, Math.min(89, lat)) * D))]; };

  function create(host, cb) {
    const cv = document.createElement('canvas'); cv.className = 'globe-canvas'; host.appendChild(cv);
    const ctx = cv.getContext('2d');
    const tip = document.createElement('div'); tip.className = 'globe-tip'; tip.hidden = true; host.appendChild(tip);
    const buf = document.createElement('canvas'), bctx = buf.getContext('2d');
    const S = { active: false, lon0: 0, lat0: 12, R: 300, Rbase: 300, w: 0, h: 0, dpr: 1, tex: null, texW: 0, texH: 0, ocean: [10, 38, 56],
      overlay: null, dirty: true, moving: 0, auto: true, drag: null, vel: [0, 0], tween: null, cache: null, stars: null, hoverXY: null, offsetX: 0, offsetY: 0, dark: true };

    function setTexture(canvas, oceanHex) {
      S.texW = canvas.width; S.texH = canvas.height;
      S.tex = new Uint32Array(canvas.getContext('2d').getImageData(0, 0, S.texW, S.texH).data.buffer);
      if (oceanHex) { const n = parseInt(oceanHex.slice(1), 16); S.ocean = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
      S.dirty = true;
    }
    function resize() {
      const r = host.getBoundingClientRect(); S.dpr = Math.min(2, devicePixelRatio || 1);
      S.w = r.width; S.h = r.height; cv.width = S.w * S.dpr; cv.height = S.h * S.dpr; cv.style.width = S.w + 'px'; cv.style.height = S.h + 'px';
      const base = Math.min(S.w, S.h) * 0.42; S.R = S.R / (S.Rbase || base) * base; S.Rbase = base; if (!S.R || !isFinite(S.R)) S.R = base;
      S.stars = Array.from({ length: 260 }, () => [Math.random() * S.w, Math.random() * S.h, Math.random() * 1.3 + 0.2, Math.random()]);
      S.cache = null; S.dirty = true;
    }
    // cache normal per piksel untuk radius & kualitas tertentu
    function geom(Rpx) {
      if (S.cache && S.cache.R === Rpx) return S.cache;
      const n = Rpx * 2, N = new Float32Array(n * n * 3), L = new Float32Array(n * n), M = new Uint8Array(n * n);
      const lx = -0.45, ly = 0.55, lz = 0.70;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const nx = (i + 0.5 - Rpx) / Rpx, ny = (Rpx - j - 0.5) / Rpx, d = nx * nx + ny * ny; const k = j * n + i;
        if (d > 1) continue; const nz = Math.sqrt(1 - d); M[k] = 1; N[k * 3] = nx; N[k * 3 + 1] = ny; N[k * 3 + 2] = nz;
        const lam = Math.max(0, nx * lx + ny * ly + nz * lz); L[k] = 0.38 + 0.78 * lam + 0.12 * Math.pow(1 - nz, 3);
      }
      return (S.cache = { R: Rpx, n, N, L, M });
    }
    function renderSphere(q) {
      const Rpx = Math.max(40, Math.round(S.R / q)); const G = geom(Rpx), n = G.n;
      if (buf.width !== n) { buf.width = buf.height = n; }
      const img = bctx.createImageData(n, n), out = new Uint32Array(img.data.buffer);
      const cT = Math.cos(S.lat0 * D), sT = Math.sin(S.lat0 * D), l0 = S.lon0 * D, tw = S.texW, th = S.texH, T = S.tex;
      const [or, og, ob] = S.ocean;
      for (let k = 0, N = n * n; k < N; k++) {
        if (!G.M[k]) continue;
        const x = G.N[k * 3], yv = G.N[k * 3 + 1], zv = G.N[k * 3 + 2];
        const py = yv * cT + zv * sT, pz = -yv * sT + zv * cT;
        const lat = Math.asin(py > 1 ? 1 : py < -1 ? -1 : py); let lon = l0 + Math.atan2(x, pz);
        lon = ((lon + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        let r, g, b;
        if (T) { const tx = ((lon / Math.PI + 1) * 0.5 * tw) | 0, ty = ((0.5 - lat / Math.PI) * th) | 0;
          const c = T[(ty < 0 ? 0 : ty >= th ? th - 1 : ty) * tw + (tx >= tw ? tw - 1 : tx)]; r = c & 255; g = (c >> 8) & 255; b = (c >> 16) & 255; }
        else { r = or; g = og; b = ob; }
        const s = G.L[k]; r = Math.min(255, r * s); g = Math.min(255, g * s); b = Math.min(255, b * s);
        out[k] = 0xff000000 | (b << 16) | (g << 8) | r;
      }
      bctx.putImageData(img, 0, 0);
    }
    function project(x, y) {
      const [lon, lat] = toLL(x, y); const dl = (lon - S.lon0) * D, la = lat * D;
      const px = Math.cos(la) * Math.sin(dl), py = Math.sin(la), pz = Math.cos(la) * Math.cos(dl);
      const cT = Math.cos(S.lat0 * D), sT = Math.sin(S.lat0 * D);
      const yy = py * cT - pz * sT, zz = py * sT + pz * cT;
      return [S.w / 2 + S.offsetX + S.R * px, S.h / 2 + S.offsetY - S.R * yy, zz];
    }
    function unproject(sx, sy) {
      const nx = (sx - S.w / 2 - S.offsetX) / S.R, ny = (S.h / 2 + S.offsetY - sy) / S.R, d = nx * nx + ny * ny; if (d > 1) return null;
      const nz = Math.sqrt(1 - d), cT = Math.cos(S.lat0 * D), sT = Math.sin(S.lat0 * D);
      const py = ny * cT + nz * sT, pz = -ny * sT + nz * cT;
      let lon = S.lon0 + Math.atan2(nx, pz) / D; lon = ((lon + 540) % 360) - 180;
      const lat = Math.asin(Math.max(-1, Math.min(1, py))) / D;
      const [x, y] = toXY(lon, lat); return { x, y };
    }

    function draw() {
      const moving = S.drag || S.tween || Math.abs(S.vel[0]) + Math.abs(S.vel[1]) > 0.01 || (S.auto && !S.overlay?.selected);
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
      const bg = ctx.createRadialGradient(S.w / 2, S.h / 2, 0, S.w / 2, S.h / 2, Math.max(S.w, S.h) * 0.75);
      bg.addColorStop(0, S.dark ? '#0b1022' : '#16203d'); bg.addColorStop(1, '#02030a'); ctx.fillStyle = bg; ctx.fillRect(0, 0, S.w, S.h);
      for (const [x, y, r, a] of S.stars) { ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      // matahari (Johnny Storm / bintang)
      const sx = S.w * 0.86, sy = S.h * 0.16, sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 120);
      sg.addColorStop(0, '#fffbe6'); sg.addColorStop(0.15, '#ffd25a'); sg.addColorStop(0.45, 'rgba(255,140,40,.35)'); sg.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, 120, 0, 7); ctx.fill();
      // atmosfer
      const cx = S.w / 2 + S.offsetX, cy = S.h / 2 + S.offsetY;
      const at = ctx.createRadialGradient(cx, cy, S.R * 0.96, cx, cy, S.R * 1.16);
      at.addColorStop(0, 'rgba(120,190,255,.55)'); at.addColorStop(1, 'rgba(120,190,255,0)'); ctx.fillStyle = at; ctx.beginPath(); ctx.arc(cx, cy, S.R * 1.16, 0, 7); ctx.fill();
      // bola
      if (S.dirty || moving || !buf.width) { renderSphere(moving ? 2 : 1); S.dirty = false; S.lastQ = moving ? 2 : 1; }
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(buf, cx - S.R, cy - S.R, S.R * 2, S.R * 2);
      // overlay
      const o = S.overlay; if (o) drawOverlay(o);
      // kilau tepi
      const rim = ctx.createRadialGradient(cx - S.R * 0.35, cy - S.R * 0.4, S.R * 0.1, cx, cy, S.R);
      rim.addColorStop(0, 'rgba(255,255,255,.10)'); rim.addColorStop(0.6, 'rgba(255,255,255,0)'); rim.addColorStop(1, 'rgba(0,0,0,.25)');
      ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(cx, cy, S.R, 0, 7); ctx.fill();
    }
    function drawOverlay(o) {
      ctx.lineJoin = 'round';
      for (const d of o.domains) {
        const sel = d.id === o.selected, hov = d.id === o.hover;
        if (!(o.borders || sel || hov)) continue;
        ctx.beginPath();
        for (const ring of d.rings) {
          let pen = false;
          for (let i = 0; i < ring.length; i += 2) { const [X, Y, Z] = project(ring[i][0], ring[i][1]);
            if (Z < 0.02) { pen = false; continue; } if (pen) ctx.lineTo(X, Y); else { ctx.moveTo(X, Y); pen = true; } }
        }
        ctx.strokeStyle = sel ? '#ffd84d' : hov ? '#ffffff' : o.borderColor; ctx.lineWidth = sel ? 3 : hov ? 2 : 0.8; ctx.globalAlpha = sel || hov ? 1 : 0.65; ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (o.labels) {
        const fs = Math.max(9, Math.min(17, S.R / 26));
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (const l of o.labels) { const [X, Y, Z] = project(l.x, l.y); if (Z < 0.3) continue;
          if (l.minor && S.R < S.Rbase * 1.25) continue;
          ctx.globalAlpha = Math.min(1, (Z - 0.3) * 3); ctx.font = `700 ${fs * (l.scale || 1)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(l.text.toUpperCase(), X, Y); ctx.fillStyle = '#fff'; ctx.fillText(l.text.toUpperCase(), X, Y); }
        ctx.globalAlpha = 1;
      }
      for (const m of o.markers || []) { const [X, Y, Z] = project(m.x, m.y); if (Z < 0.15) continue;
        ctx.globalAlpha = Math.min(1, Z * 2);
        if (m.issue != null) { ctx.fillStyle = m.on ? '#fff' : '#d4af37'; ctx.strokeStyle = '#1b1400'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, Y, 10, 0, 7); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#1b1400'; ctx.font = '700 12px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(m.issue, X, Y + 0.5); }
        else { ctx.font = '15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(m.emoji, X, Y); } }
      ctx.globalAlpha = 1;
    }

    function loop(t) {
      if (!S.active) return;
      if (S.tween) { const k = Math.min(1, (t - S.tween.t0) / S.tween.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        S.lon0 = S.tween.a[0] + (S.tween.b[0] - S.tween.a[0]) * e; S.lat0 = S.tween.a[1] + (S.tween.b[1] - S.tween.a[1]) * e;
        S.R = S.tween.a[2] + (S.tween.b[2] - S.tween.a[2]) * e; S.offsetX = S.tween.a[3] + (S.tween.b[3] - S.tween.a[3]) * e;
        if (k >= 1) { S.tween = null; S.dirty = true; } }
      else if (!S.drag) {
        if (Math.abs(S.vel[0]) + Math.abs(S.vel[1]) > 0.01) { S.lon0 += S.vel[0]; S.lat0 = clampLat(S.lat0 + S.vel[1]); S.vel[0] *= 0.93; S.vel[1] *= 0.93; if (Math.abs(S.vel[0]) + Math.abs(S.vel[1]) <= 0.01) S.dirty = true; }
        else if (S.auto && !S.overlay?.selected) S.lon0 += 0.06;
      }
      draw(); requestAnimationFrame(loop);
    }
    const clampLat = v => Math.max(-75, Math.min(75, v));

    // ---------- input ----------
    let downAt = null;
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); S.drag = { x: e.clientX, y: e.clientY }; downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; S.vel = [0, 0]; S.auto = false; S.tween = null; });
    cv.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      if (S.drag) { const dx = e.clientX - S.drag.x, dy = e.clientY - S.drag.y; S.drag = { x: e.clientX, y: e.clientY };
        const k = 57.3 / S.R; S.lon0 -= dx * k; S.lat0 = clampLat(S.lat0 + dy * k); S.vel = [-dx * k, dy * k]; tip.hidden = true; return; }
      const p = unproject(mx, my);
      const name = p && !p.ocean ? cb.onHover?.(p.x, p.y) : null;
      if (S.overlay) S.overlay.hover = name ? name.id : null;
      if (name) { tip.textContent = name.name; tip.hidden = false; tip.style.left = mx + 14 + 'px'; tip.style.top = my - 10 + 'px'; cv.style.cursor = 'pointer'; }
      else { tip.hidden = true; cv.style.cursor = 'grab'; }
    });
    const up = e => { if (!S.drag) return; S.drag = null; S.dirty = true;
      if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5 && performance.now() - downAt.t < 400) {
        S.vel = [0, 0]; const r = cv.getBoundingClientRect(); const p = unproject(e.clientX - r.left, e.clientY - r.top);
        if (p && !p.ocean) cb.onPick?.(p.x, p.y); else if (!p) cb.onBackground?.();
      } downAt = null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { tip.hidden = true; if (S.overlay) S.overlay.hover = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    let pinch = null;
    cv.addEventListener('touchstart', e => { if (e.touches.length === 2) pinch = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }, { passive: true });
    cv.addEventListener('touchmove', e => { if (e.touches.length === 2 && pinch) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); zoomBy(d / pinch); pinch = d; } }, { passive: true });
    addEventListener('resize', () => S.active && resize());

    function zoomBy(f) {
      S.tween = null; S.R = Math.max(S.Rbase * 0.55, S.R * f); S.cache = null; S.dirty = true;
      if (S.R > S.Rbase * 2.1) { const c = centerXY(); cb.onExit?.(c[0], c[1]); }
    }
    function centerXY() { const [x, y] = toXY(S.lon0, S.lat0); return [x, Math.max(40, Math.min(960, y))]; }

    return {
      get active() { return S.active; },
      show(fromXY) {
        S.active = true; host.hidden = false; resize();
        if (fromXY) { const [lon, lat] = toLL(fromXY[0], fromXY[1]); S.lon0 = lon; S.lat0 = clampLat(lat); }
        const target = S.Rbase; S.R = S.Rbase * 1.9; S.tween = { t0: performance.now(), dur: 700, a: [S.lon0, S.lat0, S.R, S.offsetX], b: [S.lon0, S.lat0, target, S.offsetX] };
        requestAnimationFrame(() => host.classList.add('on')); requestAnimationFrame(loop);
      },
      hide() { S.active = false; host.classList.remove('on'); tip.hidden = true; setTimeout(() => { if (!S.active) host.hidden = true; }, 350); },
      setTexture, centerXY,
      setOverlay(o) { S.overlay = o; },
      setOffset(px, py) { S.offsetX = px || 0; S.offsetY = py || 0; S.dirty = true; },
      focus(x, y, zoom) { const [lon, lat] = toLL(x, y); let a = S.lon0; while (lon - a > 180) a += 360; while (a - lon > 180) a -= 360;
        S.auto = false; S.vel = [0, 0]; S.tween = { t0: performance.now(), dur: 900, a: [a, S.lat0, S.R, S.offsetX], b: [lon, clampLat(lat), zoom ? S.Rbase * zoom : Math.max(S.R, S.Rbase), S.offsetX] }; },
      zoomBy, setDark(v) { S.dark = v; }
    };
  }
  window.BWGlobe = { create, toLL, toXY, setWorld, world: W };
})();
