/* Battleworld Atlas — peta interaktif ala Google Maps (Leaflet, CRS.Simple) + mode globe. */
(function () {
  'use strict';
  const { t, lang, LANGS } = BWi18n;
  const loc = o => (o && typeof o === 'object' && !Array.isArray(o)) ? (o[lang] ?? o.id ?? '') : (o ?? '');

  const MAPS = [
    { id: 'bw2015', title: 'Battleworld 2015', desc: { id: 'Secret Wars (2015) #1–9 — kerajaan Dewa-Kaisar Doom', en: 'Secret Wars (2015) #1–9 — God Emperor Doom\'s realm' } },
    { id: 'bw1984', title: 'Battleworld 1984', desc: { id: 'Planet Beyonder — Secret Wars (1984) & Battleworld (2023–24)', en: 'The Beyonder\'s planet — Secret Wars (1984) & Battleworld (2023–24)' } },
    { id: 'bwmcu', title: 'Battleworld MCU', spoiler: true, desc: { id: 'Spoiler Avengers: Doomsday (2026)', en: 'Spoilers for Avengers: Doomsday (2026)' } }
  ];
  const BUILTIN_STYLES = [
    { id: 'satellite', name: () => t('styleSatellite'), ocean: '#0e3a56', light: true, thumb: 'linear-gradient(135deg,#365a2a,#77736a 45%,#15567a 46%)' },
    { id: 'political', name: () => t('stylePolitical'), ocean: '#22366B', thumb: 'linear-gradient(135deg,#F0C24B 0 33%,#E8765A 33% 66%,#22366B 66%)' },
    { id: 'atlas', name: () => t('styleAtlas'), ocean: '#d9c79c', thumb: 'linear-gradient(135deg,#efe2bf,#cdbb8f 60%,#a88a55)' },
    { id: 'doom', name: () => t('styleDoom'), ocean: '#06100c', light: true, dark: true, thumb: 'linear-gradient(135deg,#06100c 40%,#2bd67b 41% 44%,#0d1f17 45%)' }
  ];
  // id domain lama → domain resmi yang memuatnya (tautan lama tetap jalan)
  const LEGACY = { timely: 'valley-doom', yinsen: 'city' };
  const MODES = [
    { id: 'walk', key: 'mWalk', kmh: 5 }, { id: 'dino', key: 'mDino', kmh: 45 },
    { id: 'jet', key: 'mJet', kmh: 2200 }, { id: 'thor', key: 'mThor', kmh: 60000 }
  ];
  // tinta datar untuk wilayah; tetangga selalu beda warna (lihat assignInks)
  const INK = ['#F0C24B', '#E8765A', '#6FB3A6', '#9DBFE6', '#D9A066', '#9CBF6B', '#EFB3BC', '#E9E4D4', '#B4B9C6'];
  const FIXED_INK = { doomstadt: 5, 'mcu-doomstadt': 5, 'doom-citadel': 5, 'the-shield': 8 };
  // ikon landmark: siluet satu warna, viewBox 24
  const LM_PATH = {
    castle: 'M4 21V7h3v3h3V7h4v3h3V7h3v14h-6v-5h-4v5z', arena: 'M3 9C3 3 21 3 21 9v7c0 6-18 6-18 0zM7 9.5c0 3 10 3 10 0s-10-3-10 0z', hammer: 'M4 4h16v7H4zM10.5 11h3v10h-3z',
    sun: 'M12 7a5 5 0 1 0 .01 0zM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4z', core: 'M12 2l9 10-9 10L3 12zM12 8l-3.5 4 3.5 4 3.5-4z', gate: 'M3 4h18v17h-6v-6a3 3 0 0 0-6 0v6H3z',
    raft: 'M3 15h18l-3 6H6zM10.5 3h2v10h-2zM13.5 4l6 9h-6z', mountain: 'M1 20 9 5l4 7 2-3 8 11z', moon: 'M15 3a9 9 0 1 0 6 12A8 8 0 0 1 15 3z', _: 'M12 3l9 9-9 9-9-9z'
  };
  const lmSvg = icon => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${LM_PATH[icon] || LM_PATH._}"/></svg>`;

  // ---------- state ----------
  const S = {
    mapId: localStorage.getItem('bw:map') || 'bw2015',
    style: localStorage.getItem('bw:style') || 'political',
    data: null, geo: null, polys: {}, labels: {}, landmarks: {}, events: [], pins: {},
    layers: { labels: true, landmarks: true, events: true, pins: true, grid: false },
    autoGlobe: localStorage.getItem('bw:autoGlobe') !== '0',
    selected: null, filter: null, issue: 0, playing: null, editMode: false,
    textures: {}, globeTex: {}, route: null, routeLayer: null, routeMode: 'jet', adj: {},
    hover: null, k: 0, panel: false, stay: false, shared: null, styles: [...BUILTIN_STYLES], customUrls: {}, fitZoom: 0
  };

  // ---------- helpers ----------
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ll = p => [p[1], p[0]];
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  };
  const uKey = k => `bw:${S.mapId}:${k}`;
  const wikiHost = () => S.mapId === 'bwmcu' ? 'marvelcinematicuniverse' : 'marvel';
  const fandom = q => `https://${wikiHost()}.fandom.com/wiki/Special:Search?query=${encodeURIComponent(q)}`;
  const wikiPage = d => d.wiki ? `https://marvel.fandom.com/wiki/${encodeURI(d.wiki)}` : null;
  const initials = s => String(s).replace(/\(.*?\)/g, '').split(/[\s-]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  function hashColor(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return INK[Math.abs(h) % INK.length]; }
  function toast(msg) { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 2600); }
  const fmt = n => n.toLocaleString(lang === 'en' ? 'en-US' : 'id-ID');
  const safeUrl = u => /^https?:\/\//i.test(u) || /^data:image\//i.test(u) || /^blob:/i.test(u) || /^\/images\//.test(u) ? u : '';
  const getJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });

  // ---------- dunia melingkar: peta diulang ke samping (laut antar daratan 20%) ----------
  const KS = innerWidth < 900 ? [-1, 0, 1] : [-2, -1, 0, 1, 2]; // HP: lebih sedikit salinan = lebih ringan
  const offs = () => KS.map(k => k * (S.world ? S.world.P : 0));
  const wp = () => S.world.P * (1 + S.k); // keliling dunia saat wilayah sedang diurai
  const wrapX = x => { if (!S.world) return x; const P = wp(), x0 = S.world.cx - P / 2; return x0 + (((x - x0) % P) + P) % P; };
  const nearShift = x => S.world ? Math.round((map.getCenter().lng - x) / wp()) * wp() : 0;
  function computeWorld() {
    let mn = 1e9, mx = -1e9, y0 = 1e9, y1 = -1e9;
    for (const g of Object.values(S.geo.domains)) for (const r of g.rings) for (const p of r) { if (p[0] < mn) mn = p[0]; if (p[0] > mx) mx = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    // peta 2015 sudah melingkar (geo.period); peta lain diberi jeda laut 20%
    const P = S.geo.period || Math.round((mx - mn) / 0.8), cx = S.geo.period ? P / 2 : (mn + mx) / 2;
    S.world = { P, cx, x0: cx - P / 2, y0, y1, my: (y0 + y1) / 2, w: mx - mn }; BWGlobe.setWorld(P, cx);
  }

  // jarak nyata di permukaan bola (peta datar = Mercator, jadi skala mengecil ke arah kutub)
  const kmU = () => S.data.kmPerUnit || 12;
  const latCos = y => Math.cos(BWGlobe.toLL(0, y)[1] * Math.PI / 180);
  function distKm(a, b) {
    const D = Math.PI / 180, [o1, l1] = BWGlobe.toLL(...a), [o2, l2] = BWGlobe.toLL(...b);
    const h = Math.sin((l2 - l1) * D / 2) ** 2 + Math.cos(l1 * D) * Math.cos(l2 * D) * Math.sin((o2 - o1) * D / 2) ** 2;
    return 2 * Math.asin(Math.min(1, Math.sqrt(h))) * S.world.P * kmU() / (2 * Math.PI);
  }

  // ---------- gambar (manifest dari folder images/) ----------
  const gid = cid => S.shared?.glossary.aliases[cid] || cid;
  function images(kind, id) {
    const files = S.shared?.images.files || [];
    const re = new RegExp(`^${kind}/${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(-\\d+)?\\.[a-z]+$`, 'i');
    return files.filter(f => re.test(f)).sort().map(f => '/images/' + f);
  }
  function slot(kind, id, need, opts = {}) {
    const list = images(kind, id);
    if (list.length) return list.slice(0, opts.max || 1).map(src => `<figure class="slot filled ${opts.cls || ''}"><img src="${esc(src)}" alt="${esc(opts.alt || need)}" loading="lazy" data-full="${esc(src)}"></figure>`).join('');
    return `<figure class="slot empty ${opts.cls || ''}"><div><b>${t('imgMissing')}</b><span>${t('imgNeed')}: ${esc(need)}</span><code>images/${kind}/${esc(id)}.jpg</code><a href="${esc(opts.wiki || fandom((opts.alt || need).split(' — ')[0].replace(/\(.*?\)/g, '').trim()))}" target="_blank" rel="noopener">${t('findWiki')}</a></div></figure>`;
  }

  // ---------- map ----------
  const map = L.map('map', {
    crs: L.CRS.Simple, zoomControl: false, attributionControl: false, minZoom: -1.5, maxZoom: 3.5,
    zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 90, maxBoundsViscosity: 0.8
  });
  map.setMaxBounds([[-450, -1e7], [1450, 1e7]]);
  ['texture', 'halo', 'domains', 'lift', 'grid', 'route', 'places', 'labels', 'markers'].forEach((p, i) => { map.createPane(p).style.zIndex = 350 + i * 10; });
  map.getPane('labels').style.pointerEvents = 'none';
  map.getPane('places').style.pointerEvents = 'none';
  map.getPane('grid').style.pointerEvents = 'none';
  const groups = {
    texture: L.layerGroup().addTo(map), halo: L.layerGroup().addTo(map), domains: L.layerGroup().addTo(map), lift: L.layerGroup().addTo(map), labels: L.layerGroup().addTo(map), places: L.layerGroup().addTo(map),
    landmarks: L.layerGroup().addTo(map), events: L.layerGroup().addTo(map), pins: L.layerGroup().addTo(map),
    grid: L.layerGroup(), route: L.layerGroup().addTo(map)
  };

  // ---------- globe ----------
  const globe = BWGlobe.create($('#globe'), {
    onPick: (x, y) => { const d = domainAt([x, y]); if (d) selectDomain(d.id); },
    onHover: (x, y) => { const d = domainAt([x, y]); return d ? { id: d.id, name: d.name } : null; },
    onExit: (x, y) => exitGlobe([x, y]),
    onBackground: () => {}
  });
  async function enterGlobe() {
    if (globe.active) return;
    setSpread(0); const c = map.getCenter();
    await refreshGlobeTexture();
    globe.setOverlay(globeOverlay());
    globe.show([wrapX(c.lng), Math.min(1000, Math.max(0, c.lat))]);
    document.body.classList.add('globe-on'); $('#globeBtn').classList.add('on'); $('#globeBtn').title = t('flat');
    $('#globeHint').hidden = false; setTimeout(() => ($('#globeHint').hidden = true), 4000);
  }
  function exitGlobe(xy) {
    if (!globe.active) return;
    xy = xy || globe.centerXY();
    globe.hide(); document.body.classList.remove('globe-on'); $('#globeBtn').classList.remove('on'); $('#globeBtn').title = t('globe');
    map.setView(ll(xy), S.fitZoom + 0.75, { animate: false });
  }
  const GP = {};
  function globeOverlay() {
    const st = currentStyle(), maxA = Math.max(...Object.values(S.geo.domains).map(g => g.area));
    return {
      domains: S.data.domains.filter(d => S.geo.domains[d.id]).map(d => ({ id: d.id, rings: S.geo.domains[d.id].rings })),
      ink: st.id === 'political', borders: st.id !== 'political', borderColor: st.id === 'political' ? '#12172A' : st.id === 'atlas' ? '#5a3e1b' : 'rgba(255,255,255,.8)',
      labels: S.layers.labels ? S.data.domains.filter(d => S.geo.domains[d.id]).map(d => { const g = S.geo.domains[d.id]; return { x: (d.labelAt || g.label)[0], y: (d.labelAt || g.label)[1], text: d.name, minor: g.area < maxA * 0.05, scale: Math.max(.8, Math.min(1.25, .7 + Math.sqrt(g.area / maxA))) }; }) : [],
      markers: [
        ...(S.layers.landmarks ? (S.data.landmarks || []).map(l => ({ x: l.at[0], y: l.at[1], path: (GP[l.icon] ||= new Path2D(LM_PATH[l.icon] || LM_PATH._)) })) : []),
        ...(S.layers.events ? (S.data.events || []).filter(e => eventPos(e) && (!S.issue || e.issue === S.issue)).map(e => { const p = eventPos(e); return { x: p[0] + 18, y: p[1] - 18, issue: e.issue, on: e.issue === S.issue }; }) : [])
      ],
      selected: S.selected
    };
  }
  async function refreshGlobeTexture() {
    const st = currentStyle(), k = `${S.mapId}:${st.id}`;
    if (!S.globeTex[k]) {
      const src = st.custom ? await tiledImage(st) : await buildTexture(st.id);
      const span = { x0: S.world.x0, w: S.world.P };
      S.globeTex[k] = BWTexture.globe(src, span, st.ocean, innerWidth < 900 ? 768 : 1024, S.world);
    }
    globe.setTexture(S.globeTex[k], st.ocean); globe.setFlat(st.id === 'political');
  }
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });


  // ---------- loading ----------
  async function loadShared() {
    const [glossary, scenes, imagesM, styles, en] = await Promise.all([
      getJSON('/data/glossary.json'), getJSON('/data/scenes.json'),
      getJSON('/data/images.json').catch(() => ({ files: [] })), getJSON('/data/styles.json').catch(() => []),
      lang === 'en' ? getJSON('/data/i18n/en.json') : Promise.resolve(null)
    ]);
    S.shared = { glossary, scenes, images: imagesM, en };
    for (const st of styles) S.styles.push({ ...st, custom: true, repo: true });
    for (const st of await idb.all()) S.styles.push({ ...st, custom: true, user: true });
  }
  function localize(data) {
    const tr = S.shared.en?.[data.id]; if (!tr) return data;
    for (const k of ['title', 'subtitle', 'credit', 'intro']) if (tr[k]) data[k] = tr[k];
    if (tr.categories) Object.assign(data.categories, tr.categories);
    for (const d of data.domains) Object.assign(d, tr.domains?.[d.id] || {});
    for (const l of data.landmarks || []) Object.assign(l, tr.landmarks?.[l.id] || {});
    for (const e of data.events || []) Object.assign(e, tr.events?.[e.id] || {});
    for (const [id, c] of Object.entries(data.characters)) Object.assign(c, tr.characters?.[id] || {});
    (tr.sources || []).forEach((label, i) => data.sources[i] && (data.sources[i].label = label));
    return data;
  }
  async function loadMap(id, keepView) {
    S.mapId = id; localStorage.setItem('bw:map', id);
    const [data, geo] = await Promise.all([getJSON(`/data/${id}.json`), getJSON(`/data/${id}.geo.json`)]);
    S.data = localize(data); S.geo = geo; computeWorld();
    for (const l of S.data.landmarks || []) l.at = l.at || geo.landmarks?.[l.id] || [500, 500];
    S.places = (geo.places || []).map(([dom, name, x, y, tier]) => ({ dom, name, at: [x, y], tier }));
    S.selected = null; S.filter = null; S.issue = 0; stopPlay(); clearRoute();
    S.adj = {};
    for (const [a, b] of geo.adjacency) { (S.adj[a] ||= new Set()).add(b); (S.adj[b] ||= new Set()).add(a); }
    assignInks(); S.hover = null; setSpread(0);
    Object.values(groups).forEach(g => g.clearLayers());
    buildDomains(); buildLabels(); buildLandmarks(); buildEvents(); buildPins(); buildGrid();
    await applyStyle(S.style);
    renderChips(); renderIndex(); renderStory(); renderDrawer();
    $('#credit').textContent = S.data.credit;
    showOverview(); history.replaceState(null, '', `#${id}`);
    if (!keepView) fitAll(false);
    updateLabelScale(); refreshLabelDim(); filterEvents(); // nama baru punya elemen setelah peta tampil
    document.title = `${S.data.title} — Battleworld Atlas`;
    if (globe.active) { await refreshGlobeTexture(); globe.setOverlay(globeOverlay()); }
  }
  function fitAll(animate = true) {
    if (globe.active) return globe.focus(500, 520, 1);
    // peta 2015 melingkar penuh, jadi cukup tinggi daratannya yang dipaskan; peta lain dipaskan seluruh daratannya
    const { cx, my, y0, y1, w } = S.world, box = k => { const hh = (y1 - y0) / 2 * (1 + k) + 8, hw = S.geo.period ? 1 : w / 2 * (1 + k); return [[my - hh, cx - hw], [my + hh, cx + hw]]; };
    S.fitZoom = map.getBoundsZoom(box(0), false, L.point(24, 24));
    map.setMinZoom(S.fitZoom - 0.75);
    map.fitBounds(box(S.k), { padding: [12, 12], animate });
  }

  // ---------- domains ----------
  const currentStyle = () => S.styles.find(s => s.id === S.style) || S.styles[0];
  function domainStyle(d, state) {
    const st = currentStyle(), sel = state === 'sel', hov = state === 'hov', dim = S.filter && !d.category.includes(S.filter);
    const kind = st.custom ? 'custom' : st.id;
    const base = {
      satellite: { color: '#ffffff', weight: 1.2, opacity: .7, dashArray: '4 4', fillColor: d.color, fillOpacity: .06 },
      custom: { color: st.light ? '#ffffff' : '#222222', weight: 1, opacity: .45, dashArray: '4 4', fillColor: d.color, fillOpacity: .02 },
      political: { color: '#12172A', weight: 1.2, opacity: 1, fillColor: d.ink, fillOpacity: 1 },
      atlas: { color: '#5a3e1b', weight: 1.4, opacity: .85, dashArray: '6 3 1 3', fillColor: d.color, fillOpacity: .1 },
      doom: { color: d.color, weight: 1.6, opacity: .95, fillColor: d.color, fillOpacity: .06 }
    }[kind];
    const s = Object.assign({}, base);
    if (kind === 'political') { if (dim) s.fillColor = '#4A5F98'; return s; } // sorot & pilihan digambar terangkat, lihat renderLift
    if (hov) { s.fillOpacity = Math.min(1, (s.fillOpacity || 0) + .2); s.weight += 1; s.opacity = 1; }
    if (sel) { s.color = kind === 'atlas' ? '#8b1a1a' : '#FFCF33'; s.weight = 3.5; s.opacity = 1; s.dashArray = null; s.fillOpacity = Math.min(1, (s.fillOpacity || 0) + .12); }
    if (dim) { s.opacity *= .35; s.fillColor = '#000'; s.fillOpacity = .45; }
    return s;
  }
  function assignInks() {
    const D = S.data.domains, col = {}; D.forEach((d, i) => { d.num = d.no ?? i + 1; if (d.id in FIXED_INK) col[d.id] = FIXED_INK[d.id]; });
    const deg = d => S.adj[d.id]?.size || 0, use = i => Object.values(col).filter(c => c === i).length;
    for (const d of [...D].sort((a, b) => deg(b) - deg(a))) { if (d.id in col) continue;
      const taken = new Set([...(S.adj[d.id] || [])].map(n => col[n])), free = [0, 1, 2, 3, 4, 5, 6, 7].filter(i => !taken.has(i));
      col[d.id] = (free.length ? free : [0]).sort((a, b) => use(a) - use(b))[0]; }
    for (const d of D) d.ink = INK[col[d.id]];
  }

  // ---------- urai wilayah: tiap potongan digeser menjauh dari pusat lewat CSS (--sx, --sy dalam unit peta × --k × --z) ----------
  const isPrint = () => currentStyle().id === 'political';
  const anchor = id => domById(id)?.labelAt || S.geo.domains[id]?.label;
  const shiftVars = (at, dx) => `--sx:${(at[0] - S.world.cx + dx).toFixed(1)};--sy:${(S.world.my - at[1]).toFixed(1)}`;
  const moveEl = (poly, at, dx) => { poly._sx = [(at[0] - S.world.cx + dx).toFixed(1), (S.world.my - at[1]).toFixed(1)]; poly._applyShift(); return poly; };
  // saat terurai potongan bisa datang dari luar layar, jadi jangan dipangkas Leaflet
  const Piece = L.Polygon.extend({
    onAdd() { L.Polygon.prototype.onAdd.call(this); this._applyShift(); }, // bisa baru terpasang setelah peta punya tampilan
    _applyShift() { if (this._path && this._sx) { this._path.style.setProperty('--sx', this._sx[0]); this._path.style.setProperty('--sy', this._sx[1]); } },
    _clipPoints() { if (S.k) this._parts = this._rings; else L.Polygon.prototype._clipPoints.call(this); }
  });
  let spreadT = 0;
  function setSpread(k, fit) {
    if (!isPrint()) k = 0; if (k === S.k) return;
    const was = S.k; S.k = k; $('#spread').value = Math.round(k * 100);
    if (k && S.route) clearRoute();
    const b = document.body.classList; b.add('spreading'); b.toggle('spread-far', !!fit); clearTimeout(spreadT);
    if (k) b.add('spread-on');
    if (k && !was) for (const l of [groups.halo, groups.domains, groups.lift]) l.eachLayer(p => p.redraw());
    void document.body.offsetWidth; document.documentElement.style.setProperty('--k', k);
    spreadT = setTimeout(() => { b.remove('spreading', 'spread-far'); if (!S.k) b.remove('spread-on'); }, 760);
    renderPlaces(); if (fit) fitAll();
  }
  function domBounds(id) {
    const b = S.polys[id].getBounds(); if (!S.k) return b;
    const a = anchor(id), x = (a[0] - S.world.cx) * S.k, y = (a[1] - S.world.my) * S.k;
    return L.latLngBounds([b.getSouth() + y, b.getWest() + x], [b.getNorth() + y, b.getEast() + x]);
  }
  // wilayah yang disorot/dipilih digambar ulang sebagai potongan yang terangkat dari peta
  function renderLift() {
    groups.lift.clearLayers();
    const ids = isPrint() ? [...new Set([S.selected, S.hover])].filter(id => id && S.polys[id]) : [];
    for (const id of ids) for (const dx of offs()) { const d = domById(id);
      moveEl(new Piece(S.geo.domains[id].rings.map(r => r.map(p => [p[1], p[0] + dx])), { pane: 'lift', interactive: false, className: 'pc lifted', color: '#fff', weight: 2.5, fillColor: d.ink, fillOpacity: 1, smoothFactor: 0.6 }).addTo(groups.lift), anchor(id), dx); }
    for (const [id, list] of Object.entries(S.labels)) for (const m of list) m.getElement()?.querySelector('.dom-label')?.classList.toggle('up', ids.includes(id));
  }
  function hoverDomain(id) {
    if (S.hover === id) return; const old = S.hover; S.hover = id;
    if (isPrint()) renderLift(); else for (const x of [old, id]) if (x && S.polys[x]) S.polys[x].setStyle(domainStyle(domById(x), S.selected === x ? 'sel' : x === id ? 'hov' : null));
    document.querySelectorAll('.hov[data-hover]').forEach(e => e.classList.remove('hov'));
    if (id) document.querySelectorAll(`[data-hover="${CSS.escape(id)}"]`).forEach(e => e.classList.add('hov'));
  }

  function buildDomains() {
    S.polys = {};
    if (isPrint()) buildHalo();
    for (const d of S.data.domains) {
      const g = S.geo.domains[d.id]; if (!g || !g.rings.length) continue;
      let main;
      const copies = offs().map(dx => {
        const poly = new Piece(g.rings.map(r => r.map(p => [p[1], p[0] + dx])), Object.assign({ pane: 'domains', className: 'pc', smoothFactor: 0.6 }, domainStyle(d)));
        poly.on('mouseover', () => hoverDomain(d.id)).on('mouseout', () => hoverDomain(null))
          .on('click', e => { if (S.editMode) return addPinAt(e.latlng); L.DomEvent.stopPropagation(e); goDomain(d.id); });
        poly.bindTooltip(esc(d.name), { sticky: true, className: 'dom-tip', direction: 'top', offset: [0, -8] });
        return moveEl(poly.addTo(groups.domains), anchor(d.id), dx);
      });
      main = copies[KS.indexOf(0)];
      main.setStyle = st => { copies.forEach(c => L.Polygon.prototype.setStyle.call(c, st)); return main; };
      main.bringToFront = () => { copies.forEach(c => L.Polygon.prototype.bringToFront.call(c)); return main; };
      S.polys[d.id] = main;
    }
  }
  // garis kedalaman laut di sekeliling daratan (dua pita warna datar)
  function buildHalo() {
    groups.halo.clearLayers();
    for (const [cls, color] of [['h1', '#3B5597'], ['h2', '#6F8CCB']]) for (const d of S.data.domains) { const g = S.geo.domains[d.id]; if (!g?.rings.length) continue;
      for (const dx of offs()) moveEl(new Piece(g.rings.map(r => r.map(p => [p[1], p[0] + dx])), { pane: 'halo', interactive: false, className: `pc halo ${cls}`, color, weight: 10, fill: false, smoothFactor: 1.6 }).addTo(groups.halo), anchor(d.id), dx); }
  }
  function restyleDomains() { for (const d of S.data.domains) S.polys[d.id]?.setStyle(domainStyle(d, S.selected === d.id ? 'sel' : null)); }

  // ---------- labels ----------
  // Nama wilayah ala peta Azgaar: ukuran huruf menempel pada peta (ikut membesar saat zoom), miring mengikuti
  // bentuk wilayah. Yang belum terbaca diganti nomor resminya; nama tempat muncul bertahap saat zoom.
  const splitName = n => { const w = n.split(' '); if (w.length < 2) return [n]; let best = 1, bd = 1e9; for (let i = 1; i < w.length; i++) { const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length); if (d < bd) { bd = d; best = i; } } return [w.slice(0, best).join(' '), w.slice(best).join(' ')]; };
  function buildLabels() {
    S.labels = {};
    for (const d of S.data.domains) {
      const g = S.geo.domains[d.id]; if (!g) continue;
      const fit = lines => Math.min(g.len * 0.9 / (Math.max(...lines.map(l => l.length)) * 0.56), g.hgt * 0.8 / lines.length);
      const one = [d.name], two = splitName(d.name), lines = fit(two) > fit(one) * 1.12 ? two : one;
      const shield = d.zone === 'shield', u = shield ? 7 : Math.max(5, Math.min(S.data.domains.length > 20 ? 21 : 44, fit(lines)));
      const at = shield && !S.geo.period ? [880, 255] : (d.labelAt || g.label);
      S.labels[d.id] = offs().map(dx => L.marker(ll([at[0] + dx, at[1]]), { pane: 'labels', interactive: false, keyboard: false, icon: L.divIcon({ className: '', html: `<div class="pc" style="${shiftVars(anchor(d.id), dx)}"><div class="dom-label" style="--u:${u.toFixed(2)};--rot:${shield ? 0 : -g.rot}deg"><span>${(shield ? one : lines).map(esc).join('<br>')}</span><b>${d.num}</b></div></div>`, iconSize: [0, 0] }) }).addTo(groups.labels));
      S.labels[d.id].u = u;
    }
    updateLabelScale();
  }
  function updateLabelScale() {
    const k = Math.pow(2, map.getZoom());
    document.documentElement.style.setProperty('--z', k.toFixed(4));
    for (const list of Object.values(S.labels)) { const px = list.u * k;
      for (const m of list) { const el = m.getElement()?.querySelector('.dom-label'); if (!el) continue; el.classList.toggle('tiny', px < 7.5); el.classList.toggle('huge', px > 54); } }
  }
  // hanya tempat yang terlihat di layar yang dibuat, supaya tetap ringan
  function renderPlaces() {
    groups.places.clearLayers(); const z = map.getZoom(); if (!S.places?.length || !S.layers.labels || S.k || z < 0.9) return;
    const b = map.getBounds().pad(0.15);
    for (const p of S.places) { if (p.tier > 1 && z < 1.6) continue;
      for (const dx of offs()) { const at = ll([p.at[0] + dx, p.at[1]]); if (!b.contains(at)) continue;
        L.marker(at, { pane: 'places', interactive: false, keyboard: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="place t${p.tier}"><i></i><span>${esc(p.name)}</span></div>` }) }).addTo(groups.places); } }
  }
  function refreshLabelDim() {
    for (const d of S.data.domains) for (const m of S.labels[d.id] || []) { const el = m.getElement()?.querySelector('.dom-label'); if (el) el.classList.toggle('dim', !!S.filter && !d.category.includes(S.filter)); }
  }

  // ---------- landmarks / events / pins ----------
  function pinIcon(inner, vars, custom) {
    return L.divIcon({ className: 'lm-icon', iconSize: [26, 26], iconAnchor: [13, 13], html: `<div class="pc" style="${vars}"><div class="lm-pin ${custom ? 'custom' : ''}">${inner}</div></div>` });
  }
  function buildLandmarks() {
    S.landmarks = {};
    for (const lm of S.data.landmarks || []) {
      S.landmarks[lm.id] = offs().map(dx => { const m = L.marker(ll([lm.at[0] + dx, lm.at[1]]), { pane: 'markers', icon: pinIcon(lmSvg(lm.icon), shiftVars(anchor(lm.domain) || lm.at, dx)), title: lm.name, riseOnHover: true });
        m.on('click', e => { L.DomEvent.stopPropagation(e); selectLandmark(lm.id); });
        m.bindTooltip(esc(lm.name), { className: 'dom-tip', direction: 'top', offset: [0, -14] });
        return m.addTo(groups.landmarks); });
    }
  }
  const lmById = id => (S.data.landmarks || []).find(l => l.id === id);
  const domById = id => S.data.domains.find(d => d.id === id);
  function eventPos(ev) {
    if (!ev.loc) return null;
    const lm = lmById(ev.loc); if (lm) return lm.at;
    const g = S.geo.domains[ev.loc]; return g ? (domById(ev.loc)?.labelAt || g.label) : null;
  }
  function buildEvents() {
    S.events = []; const seen = {};
    for (const ev of S.data.events || []) {
      let p = eventPos(ev); if (!p) { S.events.push({ ev, ms: [] }); continue; }
      const k = p.join(','); const n = seen[k] = (seen[k] || 0) + 1;
      const onDomain = !lmById(ev.loc);
      const ang = onDomain ? -1.75 + (n - 1) * 0.6 : -0.6 + (n - 1) * 0.9, rad = onDomain ? 46 : 30;
      p = [p[0] + Math.cos(ang) * rad, p[1] + Math.sin(ang) * rad];
      const ms = offs().map(dx => { const m = L.marker(ll([p[0] + dx, p[1]]), { pane: 'markers', icon: L.divIcon({ className: '', iconSize: [22, 22], iconAnchor: [11, 11], html: `<div class="pc" style="${shiftVars(anchor(lmById(ev.loc)?.domain || ev.loc) || p, dx)}"><div class="ev-badge">${ev.issue}</div></div>` }), title: `#${ev.issue} ${ev.title}`, zIndexOffset: 500 });
        m.on('click', e => { L.DomEvent.stopPropagation(e); showEvent(ev); }); return m.addTo(groups.events); });
      S.events.push({ ev, ms });
    }
    filterEvents();
  }
  function filterEvents() {
    for (const { ev, ms } of S.events) for (const m of ms) {
      const vis = S.layers.events && (S.issue === 0 || ev.issue === S.issue);
      if (vis && !groups.events.hasLayer(m)) groups.events.addLayer(m);
      if (!vis && groups.events.hasLayer(m)) groups.events.removeLayer(m);
      m.getElement()?.querySelector('.ev-badge')?.classList.toggle('on', S.issue !== 0 && ev.issue === S.issue);
    }
    if (globe.active) globe.setOverlay(globeOverlay());
  }
  function getPins() { return store.get(uKey('pins'), []); }
  function setPins(p) { store.set(uKey('pins'), p); buildPins(); }
  function buildPins() {
    groups.pins.clearLayers(); S.pins = {};
    for (const p of getPins()) {
      S.pins[p.id] = offs().map(dx => { const m = L.marker(ll([p.at[0] + dx, p.at[1]]), { pane: 'markers', icon: pinIcon(`<span>${esc(p.emoji || '')}</span>`, shiftVars(anchor(domainAt(p.at)?.id) || p.at, dx), true), title: p.name });
        m.on('click', e => { L.DomEvent.stopPropagation(e); showPin(p.id); });
        m.bindTooltip(esc(p.name), { className: 'dom-tip', direction: 'top', offset: [0, -14] });
        return m.addTo(groups.pins); });
    }
  }
  function buildGrid() {
    groups.grid.clearLayers();
    for (const dx of offs()) for (let i = 0; i <= 1000; i += 100) {
      L.polyline([[0, i + dx], [1000, i + dx]], { pane: 'grid', color: '#fff', weight: .6, opacity: .35, interactive: false }).addTo(groups.grid);
      L.polyline([[i, dx], [i, 1000 + dx]], { pane: 'grid', color: '#fff', weight: .6, opacity: .35, interactive: false }).addTo(groups.grid);
      if (i < 1000) {
        L.marker([1008, i + 50 + dx], { pane: 'grid', interactive: false, icon: L.divIcon({ className: 'grid-label', html: String.fromCharCode(65 + i / 100), iconSize: [10, 10] }) }).addTo(groups.grid);
        L.marker([1000 - i - 50, -12 + dx], { pane: 'grid', interactive: false, icon: L.divIcon({ className: 'grid-label', html: String(i / 100 + 1), iconSize: [10, 10] }) }).addTo(groups.grid);
      }
    }
  }
  const gridRef = (x, y) => `${String.fromCharCode(65 + Math.min(9, Math.max(0, Math.floor(x / 100))))}${Math.min(10, Math.max(1, Math.floor((1000 - y) / 100) + 1))}`;

  // ---------- styles ----------
  async function buildTexture(id) {
    const k = `${S.mapId}:${id}`;
    if (!S.textures[k]) { await new Promise(r => setTimeout(r, 0)); S.textures[k] = BWTexture.build(S.data, S.geo, id, innerWidth < 900 ? 1536 : 2048, { x0: S.world.x0, w: S.world.P }); }
    return S.textures[k];
  }
  async function customUrl(st) {
    if (st.image) return st.image;
    if (!S.customUrls[st.id]) { const rec = await idb.get(st.id); S.customUrls[st.id] = URL.createObjectURL(rec.blob); }
    return S.customUrls[st.id];
  }
  // gambar gaya kustom menutupi satu putaran dunia; 6% tepi kanan dibaurkan dengan cerminan tepi kiri agar sambungan halus
  async function tiledImage(st) {
    if (S.tiled?.[st.id]) return S.tiled[st.id];
    const img = await loadImg(await customUrl(st)), k = Math.min(1, 2560 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k), e = Math.round(w * 0.06);
    const mk = (a, b) => Object.assign(document.createElement('canvas'), { width: a, height: b }), cv = mk(w, h), c = cv.getContext('2d');
    c.drawImage(img, 0, 0, w, h);
    const s = mk(e, h), x = s.getContext('2d'); x.translate(e, 0); x.scale(-1, 1); x.drawImage(cv, 0, 0, e, h, 0, 0, e, h); x.setTransform(1, 0, 0, 1, 0, 0);
    const g = x.createLinearGradient(0, 0, e, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, e, h);
    c.drawImage(s, w - e, 0); return ((S.tiled ||= {})[st.id] = cv);
  }
  async function applyStyle(id) {
    if (!S.styles.some(s => s.id === id)) id = 'political';
    S.style = id; localStorage.setItem('bw:style', id);
    const st = currentStyle(); if (!isPrint()) setSpread(0); $('#spreadCtl').hidden = !isPrint();
    document.body.className = document.body.className.replace(/\bst-[\w-]+/g, '').trim() + ` st-${st.custom ? 'custom' : id}`;
    document.body.classList.toggle('light-labels', !!st.light);
    $('#map').style.background = st.ocean;
    groups.texture.clearLayers();
    let url = null;
    if (st.custom) { const cv = await tiledImage(st); url = cv._url || (cv._url = cv.toDataURL('image/jpeg', 0.9)); }
    else if (id === 'political') url = null; // gaya komik digambar sebagai potongan vektor
    else if (id === 'satellite' || id === 'atlas') { const cv = await buildTexture(id); url = cv._url || (cv._url = cv.toDataURL('image/jpeg', 0.86)); }
    else { const cv = await buildTexture(id); url = cv._url || (cv._url = cv.toDataURL('image/png')); }
    if (url) for (const dx of offs()) { const b = [[0, S.world.x0 + dx], [1000, S.world.x0 + S.world.P + dx + 0.8]]; /* +0.8: tumpang tindih tipis agar tak ada garis sambungan */ L.imageOverlay(url, b, { pane: 'texture', interactive: false }).addTo(groups.texture); }
    const gridColor = id === 'atlas' ? '#5a3e1b' : '#fff';
    groups.grid.eachLayer(l => l.setStyle && l.setStyle({ color: gridColor }));
    if (isPrint()) buildHalo(); else groups.halo.clearLayers();
    restyleDomains(); renderLift();
    if (S.routeLayer) drawRoute(S.route, false);
    renderStyleGrid();
    if (globe.active) { await refreshGlobeTexture(); globe.setOverlay(globeOverlay()); }
  }
  function renderStyleGrid() {
    $('#styleGrid').innerHTML = S.styles.map(s => `<button class="style-opt ${s.id === S.style ? 'on' : ''}" data-style="${esc(s.id)}" title="${esc(typeof s.name === 'function' ? s.name() : loc(s.name))}"><i style="background:${s.custom ? `#333 url('${esc(s.thumbUrl || s.image || '')}') center/cover` : s.thumb}"></i>${esc(typeof s.name === 'function' ? s.name() : loc(s.name))}</button>`).join('') +
      `<button class="style-opt add" data-act="add-style" title="${t('addStyle').replace('+ ', '')}"><i>+</i>${t('addStyleShort')}</button>`;
    S.styles.filter(s => s.user && !s.thumbUrl).forEach(async s => { s.thumbUrl = await customUrl(s); renderStyleGrid(); });
  }
  // ---------- IndexedDB untuk gaya dari gambar ----------
  const idb = (() => {
    const open = () => new Promise((res, rej) => { const r = indexedDB.open('bw-atlas', 1); r.onupgradeneeded = () => r.result.createObjectStore('styles', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const s = db.transaction('styles', mode).objectStore('styles'); const r = fn(s); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); };
    return {
      all: () => tx('readonly', s => s.getAll()).then(list => list.map(({ blob, ...rest }) => rest)).catch(() => []),
      get: id => tx('readonly', s => s.get(id)), put: rec => tx('readwrite', s => s.put(rec)), del: id => tx('readwrite', s => s.delete(id))
    };
  })();
  function addStyleForm() {
    openPanel(`<div class="p-section pt"><h3>${t('addStyle').replace('+ ', '')}</h3><p class="muted" style="margin-bottom:10px">${t('styleHint')}</p>
      <form class="form" id="styleForm">
        <input name="name" placeholder="${t('styleName')}" required maxlength="40">
        <label class="muted">${t('styleUpload')}</label><input type="file" name="file" accept="image/*" required>
        <label class="muted">${t('styleOcean')}</label><input type="color" name="ocean" value="#0e3a56">
        <label class="check"><input type="checkbox" name="light" checked> ${t('styleDark')}</label>
        <div class="btn-row"><button class="btn">${t('save')}</button><button type="button" class="btn ghost" data-act="download-template">${t('layoutTpl')}</button></div>
      </form></div>`);
    $('#styleForm').onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target); const file = f.get('file'); if (!file?.size) return;
      const rec = { id: 'u' + Date.now().toString(36), name: f.get('name').trim(), ocean: f.get('ocean'), light: !!f.get('light'), dark: !!f.get('light'), blob: file };
      await idb.put(rec); const { blob, ...st } = rec; S.styles.push({ ...st, custom: true, user: true });
      toast(t('styleAdded')); closePanel(); applyStyle(rec.id);
    };
  }
  function downloadTemplate() {
    const src = BWTexture.build(S.data, S.geo, 'political', 2048, { x0: S.world.x0, w: S.world.P }), cv = Object.assign(document.createElement('canvas'), { width: 2048, height: 2048 });
    const ctx = cv.getContext('2d'), k = 2048 / 1000, px = x => (x - S.world.x0) / S.world.P * 2048; ctx.drawImage(src, 0, 0, 2048, 2048);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `700 ${S.data.domains.length > 20 ? 20 : 34}px Arial Narrow, Arial, sans-serif`;
    for (const d of S.data.domains) { const g = S.geo.domains[d.id]; if (!g) continue; const p = d.labelAt || g.label;
      ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.strokeText(d.name.toUpperCase(), px(p[0]), (1000 - p[1]) * k); ctx.fillStyle = '#111'; ctx.fillText(d.name.toUpperCase(), px(p[0]), (1000 - p[1]) * k); }
    cv.toBlob(b => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(b), download: `${S.mapId}-layout-template.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });
  }

  // ---------- chips, issues, drawer ----------
  function renderChips() {
    const cats = S.data.categories;
    const count = c => S.data.domains.filter(d => d.category.includes(c)).length;
    document.querySelectorAll('.chips').forEach(el => { el.innerHTML = Object.entries(cats).map(([k, v]) => `<button class="chip ${S.filter === k ? 'on' : ''}" data-cat="${k}" aria-pressed="${S.filter === k}"><span>${esc(v)}</span><small>${count(k)}</small></button>`).join(''); });
  }
  function renderIndex() {
    const all = S.data.domains.filter(d => S.geo.domains[d.id]), list = all.filter(d => !S.filter || d.category.includes(S.filter));
    $('#indexCount').textContent = list.length === all.length ? t('regions', all.length) : t('regionsOf', list.length, all.length);
    $('#indexRows').innerHTML = [...list].sort((a, b) => a.num - b.num).map(d => `<button class="index-row" data-goto="${d.id}" data-hover="${d.id}"><b>${d.num}</b><i style="background:${d.ink}"></i><span>${esc(d.name)}</span></button>`).join('');
    markIndex();
  }
  function markIndex(scroll) {
    document.querySelectorAll('.index-row').forEach(el => { const on = el.dataset.goto === S.selected; el.classList.toggle('on', on); el.setAttribute('aria-pressed', on);
      if (on && scroll && innerWidth >= 900) { const box = $('#indexRows'), y = el.offsetTop - box.offsetTop; if (y < box.scrollTop || y > box.scrollTop + box.clientHeight - 40) box.scrollTop = y - box.clientHeight / 3; } });
  }
  function renderStory() {
    const evs = S.data.events || []; $('#storyCtl').hidden = !evs.length;
    $('#issues').innerHTML = evs.map(e => `<button class="cell" data-issue="${e.issue}"><span class="cell-h"><b>${e.issue}</b><span>${esc(e.title)}</span></span><span class="cell-x">${esc(e.desc)}</span></button>`).join('') || `<p>${t('noStory')}</p>`;
    renderIssues();
  }
  function renderIssues() {
    document.querySelectorAll('.cell').forEach(el => { const on = +el.dataset.issue === S.issue; el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); });
    $('.story .all').classList.toggle('on', !S.issue);
  }
  function renderDrawer() {
    $('#mapTabs').innerHTML = MAPS.map(m => `<button class="tab ${m.id === S.mapId ? 'on' : ''}" data-map="${m.id}" aria-pressed="${m.id === S.mapId}">${esc(m.title)}</button>`).join('');
    $('#langSwitch').innerHTML = Object.entries(LANGS).map(([k, v]) => `<a class="${k === lang ? 'on' : ''}" href="${v.path}${location.hash}" hreflang="${k}" data-lang="${k}" title="${v.label}" ${k === lang ? 'aria-current="true"' : ''}>${v.short}</a>`).join('');
    $('#mapChoices').innerHTML = MAPS.map(m => `<button class="map-choice ${m.id === S.mapId ? 'on' : ''}" data-map="${m.id}"><b>${esc(m.title)}</b><small>${esc(loc(m.desc))}</small></button>`).join('');
    $('#langChoices').innerHTML = Object.entries(LANGS).map(([k, v]) => `<a class="lang-choice ${k === lang ? 'on' : ''}" href="${v.path}${location.hash}" hreflang="${k}" data-lang="${k}">${v.label}</a>`).join('');
  }

  // ---------- kepala berkas ----------
  // siluet wilayah dipotong dari peta, dengan nomor resminya
  function cutout(d) {
    const rings = S.geo.domains[d.id].rings, pts = rings.flat(), xs = pts.map(p => p[0]), ys = pts.map(p => -p[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, sh = Math.max(w, h) * 0.035;
    const path = rings.map(r => 'M' + r.map(p => `${p[0].toFixed(1)} ${(-p[1]).toFixed(1)}`).join('L') + 'Z').join('');
    return `<svg class="cutout" viewBox="${[x0 - w * .04, y0 - h * .04, w * 1.08, h * 1.12].map(n => n.toFixed(1)).join(' ')}" aria-hidden="true"><path d="${path}" transform="translate(0 ${sh.toFixed(1)})" fill="#12172A"/><path d="${path}" fill="${d.ink}" stroke="#fff" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
  }
  function worldCut() {
    const { y0, y1, x0, P } = S.world;
    return `<svg class="worldcut" viewBox="${x0} ${-y1 - 20} ${P} ${y1 - y0 + 40}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${S.data.domains.map(d => `<path fill="${d.ink}" stroke="#12172A" stroke-width="2" d="${[-P, 0, P].map(dx => S.geo.domains[d.id].rings.map(r => 'M' + r.filter((_, i) => i % 3 === 0).map(p => `${(p[0] + dx).toFixed(0)} ${(-p[1]).toFixed(0)}`).join('L') + 'Z').join('')).join('')}"/>`).join('')}</svg>`;
  }
  const head = (num, art, img) => `<div class="hero">${img ? `<div class="hero-img" style="background-image:url('${esc(img)}')"></div>` : art}${num !== '' ? `<span class="hero-no">${num}</span>` : ''}</div>`;
  const facts = rows => `<dl class="facts">${rows.filter(x => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;

  // ---------- panel ----------
  function openPanel(html) {
    $('#panelBody').innerHTML = html; S.panel = true; $('#panelBody').scrollTop = 0; $('#panel').scrollTop = 0;
    document.body.classList.add('panel-open'); if (!S.stay) revealPanel();
  }
  // HP: peta menempel di atas, berkas digulir sampai tepat di bawahnya
  function revealPanel() { if (innerWidth < 900) $('#app').scrollTo({ top: $('#panel').offsetTop - $('#stage').offsetHeight, behavior: 'smooth' }); }
  const quietly = fn => { S.stay = true; try { fn(); } finally { S.stay = false; } };
  function deselect() { const id = S.selected; S.selected = null; if (id) S.polys[id]?.setStyle(domainStyle(domById(id))); renderLift(); markIndex(); }
  // tanpa pilihan, panel berisi pengantar peta
  function showOverview() {
    quietly(() => openPanel(`${head('', worldCut())}<div class="p-head"><h2>${esc(S.data.title)}</h2><p class="muted">${esc(S.data.subtitle || '')}</p></div>
      <div class="p-section"><p>${esc(S.data.intro)}</p></div>
      <div class="p-section btn-row">${(S.data.events || []).length ? `<button class="btn" data-act="play">${t('playStory')}</button>` : ''}<button class="btn ghost" data-action="glossary">${t('gTitle')}</button><button class="btn ghost" data-action="help">${t('howTo')}</button></div>`));
    S.panel = false; document.body.classList.remove('panel-open');
  }
  function closePanel() {
    deselect(); stopPlay(); if (S.issue) { S.issue = 0; renderIssues(); filterEvents(); } S.routeFrom = null; showOverview();
    if (globe.active) globe.setOverlay(globeOverlay());
    history.replaceState(null, '', `#${S.mapId}`);
  }
  function flyToBounds(bounds, maxZoom = 1.5) {
    if (globe.active) { const c = bounds.getCenter(); return globe.focus(c.lng, c.lat, 1.3); }
    const dx = nearShift(bounds.getCenter().lng); if (dx) bounds = L.latLngBounds([bounds.getSouth(), bounds.getWest() + dx], [bounds.getNorth(), bounds.getEast() + dx]);
    const pad = innerWidth < 900 ? [24, 24] : [90, 70];
    // jangan lebih jauh dari tampilan utuh, dan jangan sampai separuh layar cuma laut di atas/bawah daratan
    const z = Math.max(S.fitZoom, Math.min(maxZoom, map.getBoundsZoom(bounds, false, L.point(pad[0] * 2, pad[1] * 2)))), c = bounds.getCenter();
    const hh = map.getSize().y / 2 / Math.pow(2, z), land = (S.world.y1 - S.world.y0) / 2 * (1 + S.k) + 40, room = Math.max(0, land - hh);
    map.flyTo([Math.min(S.world.my + room, Math.max(S.world.my - room, c.lat)), c.lng], z, { duration: 0.8 });
  }
  function flyToPoint(p, z) {
    if (globe.active) return globe.focus(p[0], p[1], 1.4);
    const zoom = z ?? Math.max(map.getZoom(), 1.25);
    p = [p[0] + nearShift(p[0]), p[1]];
    map.flyTo(ll(p), zoom, { duration: 0.8 });
  }
  function avatar(cid, cls = '') {
    const img = images('characters', gid(cid))[0], c = S.data.characters[cid];
    return img ? `<span class="avatar img ${cls}" style="background-image:url('${esc(img)}')"></span>` : `<span class="avatar ${cls}" style="background:${hashColor(cid)}">${esc(initials(c?.name || cid))}</span>`;
  }
  function charChips(ids) {
    return `<div class="chars">${(ids || []).map(id => { const c = S.data.characters[id]; if (!c) return '';
      return `<button class="char" data-char="${id}">${avatar(id)}${esc(c.name)}</button>`; }).join('')}</div>`;
  }
  function refList(q, extra = []) {
    const links = [{ label: t('searchFandom', q), url: fandom(q) }, ...extra];
    return `<ul class="link-list">${links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`).join('')}</ul>`;
  }
  function galleryHtml(kind, id) {
    const imgs = store.get(uKey(`gallery:${kind}:${id}`), []);
    return `<div class="p-section"><h3>${t('myGallery')}</h3><p class="muted">${t('galleryHint')}</p>
      <div class="gallery">${imgs.map((u, i) => `<figure><img src="${esc(safeUrl(u))}" alt="" loading="lazy" data-full="${esc(safeUrl(u))}"><button data-delimg="${i}" data-kind="${kind}" data-id="${id}" aria-label="${t('del')}">×</button></figure>`).join('')}</div>
      <form class="form" data-addimg data-kind="${kind}" data-id="${id}" style="margin-top:8px;grid-template-columns:1fr auto"><input type="url" name="url" placeholder="https://…/image.jpg" required><button class="btn">${t('add')}</button></form>
      <h3 style="margin-top:14px">${t('myNotes')}</h3><textarea class="note-area" data-note="${kind}:${id}" placeholder="${t('notesPh')}">${esc(store.get(uKey(`note:${kind}:${id}`), ''))}</textarea></div>`;
  }
  const verifyBadge = x => x.verify ? `<span class="badge warn" title="${t('verifyTip')}">${t('verify')}</span>` : '';
  const scenesOf = ev => S.shared.scenes[S.mapId]?.[ev.id] || [];
  function sceneStrip(ev, compact) {
    const sc = scenesOf(ev); if (!sc.length) return '';
    return `<div class="scene-strip ${compact ? 'compact' : ''}">${sc.map((s, i) => `<div class="scene">${slot('scenes', `${ev.id}-${i + 1}`, loc(s.need), { alt: loc(s.cap) })}<p class="scene-cap"><span>${t('issue')} #${ev.issue}</span>${esc(loc(s.cap))}</p></div>`).join('')}</div>`;
  }

  // selama menunggu tujuan rute, klik wilayah berarti memilih tujuannya
  function goDomain(id) { if (S.routeFrom && $('#routeForm')) { const f = $('#routeForm'); f.to.value = id; return computeRoute(f.from.value, id); } selectDomain(id); }
  function selectDomain(id, opts = {}) {
    id = domById(id) ? id : LEGACY[id] || id;
    const d = domById(id); if (!d) return;
    if (S.selected && S.selected !== id) { const p = domById(S.selected); S.polys[p.id]?.setStyle(domainStyle(p)); }
    S.selected = id; S.polys[id]?.setStyle(domainStyle(d, 'sel')); if (!isPrint()) S.polys[id]?.bringToFront();
    renderLift(); markIndex(true);
    const g = S.geo.domains[id];
    const neighbors = [...(S.adj[id] || [])].map(domById).filter(Boolean);
    const lms = (S.data.landmarks || []).filter(l => l.domain === id);
    const evs = (S.data.events || []).filter(e => e.loc === id || lmById(e.loc)?.domain === id);
    const saved = store.get(uKey('saved'), []).includes(id);
    const dImg = images('domains', id)[0];
    const areaKm = Math.round(g.area * (kmU() * latCos(g.label[1])) ** 2 / 1000) * 1000;
    openPanel(`
      ${head(d.num, cutout(d), dImg)}
      <div class="p-head"><h2>${esc(d.name)}</h2><p class="muted">${esc(d.origin)}</p>${verifyBadge(d)}</div>
      <div class="p-section"><p class="lead">${esc(d.desc)}</p>
        <div class="btn-row"><button class="btn" data-act="route-to" data-id="${id}">${t('rRoute')}</button><button class="btn ghost ${saved ? 'on' : ''}" data-act="save" data-id="${id}" aria-pressed="${saved}">${saved ? t('rSaved') : t('rSave')}</button><button class="btn ghost" data-act="zoom" data-id="${id}">${t('rZoom')}</button><button class="btn ghost" data-act="share" data-id="${id}">${t('rShare')}</button>${wikiPage(d) ? `<a class="btn ghost" href="${esc(wikiPage(d))}" target="_blank" rel="noopener">${t('wikiBtn')}</a>` : ''}</div></div>
      ${facts([[t('ruler'), `<b>${esc(d.ruler)}</b>`], [t('comics'), d.series.map(x => `${esc(x.title)}${x.creators ? `<small>${esc(x.creators)}</small>` : ''}`).join('')], [t('theme'), d.category.map(c => esc(S.data.categories[c])).join(', ')], [t('area'), `± ${fmt(areaKm)} km²<small>Grid ${gridRef(...g.label)}</small>`]])}
      <div class="p-section"><h3>${t('borders')}</h3>${neighbors.length ? `<div class="chars">${neighbors.sort((a, b) => a.num - b.num).map(n => `<button class="char" data-goto="${n.id}" data-hover="${n.id}"><b>${n.num}</b>${esc(n.name)}</button>`).join('')}</div>` : `<p>${t('noNeighbors')}</p>`}</div>
      ${evs.some(e => scenesOf(e).length) ? `<div class="p-section"><h3>${t('scenes')}</h3>${evs.map(e => sceneStrip(e, true)).join('')}</div>` : ''}
      ${S.places.some(p => p.dom === id) ? `<div class="p-section"><h3>${t('places')}</h3><div class="chars">${S.places.filter(p => p.dom === id).map(p => `<button class="place-chip" data-place="${S.places.indexOf(p)}">${esc(p.name)}</button>`).join('')}</div></div>` : ''}
      ${d.characters.length ? `<div class="p-section"><h3>${t('characters')}</h3>${charChips(d.characters)}</div>` : ''}
      <div class="p-section"><h3>${t('artDesc')}</h3>${dImg ? '' : slot('domains', id, `${d.name} — ${d.series[0].title}`, { cls: 'wide', wiki: wikiPage(d) })}<p style="margin-top:8px">${esc(d.art)}</p></div>
      ${lms.length ? `<div class="p-section flush"><h3>${t('landmarks')}</h3>${lms.map(l => `<button class="list-btn" data-lm="${l.id}"><span class="num dark">${lmSvg(l.icon)}</span><span><b>${esc(l.name)}</b><small>${esc(l.desc.slice(0, 80))}…</small></span></button>`).join('')}</div>` : ''}
      ${evs.length ? `<div class="p-section flush"><h3>${t('happenedHere')}</h3>${evs.map(e => `<button class="list-btn" data-ev="${e.id}"><span class="num">${e.issue}</span><span><b>${esc(e.title)}</b><small>${t('issue')} #${e.issue}</small></span></button>`).join('')}</div>` : ''}
      ${galleryHtml('domain', id)}
      <div class="p-section"><h3>${t('refs')}</h3>${refList(`${d.name} Battleworld`, [...(d.wiki ? [{ label: `Marvel Database: ${d.name}`, url: wikiPage(d) }] : []), ...d.series].filter(s => s.url || s.title.includes('(')).map(s => s.url ? s : ({ label: `Fandom: ${s.title}`, url: fandom(s.title.replace(/#.*/, '').trim()) })))}</div>`);
    history.replaceState(null, '', `#${S.mapId}/${id}`);
    if (globe.active) globe.setOverlay(globeOverlay());
    if (opts.fly !== false) flyToBounds(domBounds(id));
  }

  function selectLandmark(id) {
    const lm = lmById(id); if (!lm) return;
    deselect(); setSpread(0);
    const d = lm.domain && domById(lm.domain);
    const evs = (S.data.events || []).filter(e => e.loc === id);
    const img = images('landmarks', id)[0];
    openPanel(`
      ${head('', `<div class="hero-glyph">${lmSvg(lm.icon)}</div>`, img)}
      <div class="p-head"><h2>${esc(lm.name)}</h2><p class="muted">${d ? t('landmarkIn', esc(d.name)) : t('landmarkBW')}</p>${verifyBadge(lm)}</div>
      <div class="p-section btn-row">${d ? `<button class="btn" data-goto-btn="${d.id}">${esc(d.name)}</button>` : ''}<button class="btn ghost" data-act="share-lm" data-id="${id}">${t('rShare')}</button></div>
      <div class="p-section"><h3>${t('about')}</h3>${img ? '' : slot('landmarks', id, lm.name, { cls: 'wide' })}<p style="margin-top:8px">${esc(lm.desc)}</p></div>
      ${evs.some(e => scenesOf(e).length) ? `<div class="p-section"><h3>${t('scenes')}</h3>${evs.map(e => sceneStrip(e, true)).join('')}</div>` : ''}
      <div class="p-section"><h3>${t('relatedChars')}</h3>${charChips(lm.characters)}</div>
      ${evs.length ? `<div class="p-section flush"><h3>${t('happenedHere')}</h3>${evs.map(e => `<button class="list-btn" data-ev="${e.id}"><span class="num">${e.issue}</span><span><b>${esc(e.title)}</b><small>${t('issue')} #${e.issue}</small></span></button>`).join('')}</div>` : ''}
      ${galleryHtml('landmark', id)}
      <div class="p-section"><h3>${t('refs')}</h3>${refList(lm.name.replace(/\(.*\)/, '').trim())}</div>`);
    history.replaceState(null, '', `#${S.mapId}/@${id}`);
    flyToPoint(lm.at, 1.25);
  }

  function showEvent(ev) {
    if (typeof ev === 'string') ev = S.data.events.find(e => e.id === ev);
    if (!ev) return;
    const p = eventPos(ev), lm = ev.loc && lmById(ev.loc), d = ev.loc && (domById(ev.loc) || (lm && domById(lm.domain)));
    deselect(); S.issue = ev.issue; renderIssues(); filterEvents();
    openPanel(`
      <div class="caption"><b>${ev.issue}</b><div><small>${esc(S.data.title)}, ${t('issue').toLowerCase()} #${ev.issue}</small><h2>${esc(ev.title)}</h2></div></div>
      <div class="p-section"><p class="lead">${esc(ev.desc)}</p>${verifyBadge(ev)}</div>
      ${scenesOf(ev).length ? `<div class="p-section"><h3>${t('scenes')}</h3>${sceneStrip(ev)}</div>` : ''}
      ${facts([[t('location'), lm ? `<a href="#" data-lm-link="${lm.id}">${esc(lm.name)}</a>` : d ? `<a href="#" data-goto="${d.id}">${esc(d.name)}</a>` : t('outside')]])}
      <div class="p-section flush"><h3>${t('allIssues')}</h3>${S.data.events.map(e => `<button class="list-btn ${e === ev ? 'cur' : ''}" data-ev="${e.id}"><span class="num">${e.issue}</span><span><b>${esc(e.title)}</b><small>${esc(e.desc.slice(0, 70))}…</small></span></button>`).join('')}</div>
      ${galleryHtml('event', ev.id)}
      <div class="p-section"><h3>${t('refs')}</h3>${refList(`${S.data.id === 'bw2015' ? 'Secret Wars Vol 1' : 'Marvel Super Heroes Secret Wars Vol 1'} ${ev.issue}`)}</div>`);
    // awal & akhir cerita: dunia dijahit lalu terurai kembali
    const evs = S.data.events, k = S.mapId === 'bw2015' && isPrint() && !globe.active && (ev === evs[0] || ev === evs[evs.length - 1]) ? 0.3 : 0;
    if (k !== S.k) setSpread(k); if (k || !p) fitAll(); else flyToPoint(p, S.fitZoom + 0.75);
  }

  function charAppearances(id) {
    const inDom = S.data.domains.filter(d => d.characters.includes(id));
    const inLm = (S.data.landmarks || []).filter(l => (l.characters || []).includes(id));
    return { inDom, inLm };
  }
  function showCharacter(id) {
    const c = S.data.characters[id]; if (!c) return; deselect();
    const g = S.shared.glossary.characters[gid(id)];
    const { inDom, inLm } = charAppearances(id);
    const imgs = images('characters', gid(id));
    openPanel(`
      <div class="char-hero">${slot('characters', gid(id), `${c.name} (${c.real})`, { cls: 'portrait', alt: c.name })}
        <div><h2>${esc(c.name)}</h2><div class="muted">${esc(c.real)}</div>${verifyBadge(c)}</div></div>
      ${imgs.length > 1 ? `<div class="p-section"><div class="gallery">${imgs.slice(1).map(src => `<figure><img src="${esc(src)}" alt="" loading="lazy" data-full="${esc(src)}"></figure>`).join('')}</div></div>` : ''}
      <div class="p-section"><h3>${t('roleIn', esc(S.data.title))}</h3><p>${esc(c.desc)}</p></div>
      ${g?.lore ? `<div class="p-section"><h3>${t('lore')}</h3><p>${esc(loc(g.lore))}</p></div>` : ''}
      ${inDom.length + inLm.length ? `<div class="p-section flush"><h3>${t('appearsIn')}</h3>
        ${inDom.map(d => `<button class="list-btn" data-goto="${d.id}"><span class="num" style="background:${d.ink}">${d.num}</span><span><b>${esc(d.name)}</b><small>${t('domainKind')}</small></span></button>`).join('')}
        ${inLm.map(l => `<button class="list-btn" data-lm="${l.id}"><span class="num dark">${lmSvg(l.icon)}</span><span><b>${esc(l.name)}</b><small>${t('landmark')}</small></span></button>`).join('')}</div>` : ''}
      ${galleryHtml('char', id)}
      <div class="p-section"><h3>${t('refs')}</h3>${refList(c.real.split(',')[0])}</div>`);
    if (inDom.length) { const b = L.latLngBounds([]); inDom.forEach(d => b.extend(domBounds(d.id))); flyToBounds(b); }
  }

  // ---------- pins ----------
  function addPinAt(latlng) {
    setEdit(false); deselect();
    const at = [Math.round(wrapX(latlng.lng) * 10) / 10, Math.round(latlng.lat * 10) / 10], inDom = domainAt(at);
    openPanel(`<div class="p-section pt"><h3>${t('newPin')}</h3><p class="muted" style="margin-bottom:10px">${t('coords')} ${coordText(at)}${inDom ? ` · ${esc(inDom.name)}` : ''}</p>
      <form class="form" id="pinForm"><input name="name" placeholder="${t('pinName')}" required maxlength="80">
        <select name="emoji">${['📌', '⭐', '⚔️', '💀', '🏰', '🔥', '💎', '🕷️', '🧪', '🗿'].map(e => `<option>${e}</option>`).join('')}</select>
        <textarea name="desc" placeholder="${t('pinDesc')}"></textarea><input name="img" type="url" placeholder="${t('pinImg')}">
        <div class="btn-row"><button class="btn">${t('savePin')}</button><button type="button" class="btn ghost" data-act="close">${t('cancel')}</button></div></form></div>`);
    $('#pinForm').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target);
      const p = { id: 'p' + Date.now().toString(36), at, name: f.get('name').trim(), emoji: f.get('emoji'), desc: f.get('desc').trim(), img: safeUrl(f.get('img').trim()) };
      setPins([...getPins(), p]); toast(t('pinSaved')); showPin(p.id); };
  }
  function showPin(id) {
    const p = getPins().find(x => x.id === id); if (!p) return closePanel(); deselect(); setSpread(0);
    const inDom = domainAt(p.at);
    openPanel(`${head('', `<div class="hero-glyph">${esc(p.emoji)}</div>`, p.img)}<div class="p-head"><h2>${esc(p.name)}</h2><p class="muted">${t('myPin')}${inDom ? `, ${esc(inDom.name)}` : ''}</p></div>
      <div class="p-section"><p>${esc(p.desc) || `<span class="muted">${t('noDesc')}</span>`}</p><p class="muted" style="margin-top:8px">${t('coords')} ${coordText(p.at)}</p></div>
      <div class="p-section btn-row"><button class="btn ghost" data-act="edit-pin" data-id="${p.id}">${t('edit')}</button><button class="btn danger" data-act="del-pin" data-id="${p.id}">${t('del')}</button></div>`);
    flyToPoint(p.at, 1);
  }
  function editPin(id) {
    const p = getPins().find(x => x.id === id); if (!p) return;
    openPanel(`<div class="p-section pt"><h3>${t('editPin')}</h3><form class="form" id="pinForm"><input name="name" value="${esc(p.name)}" required maxlength="80"><textarea name="desc">${esc(p.desc)}</textarea>
      <input name="img" type="url" value="${esc(p.img)}" placeholder="${t('pinImg')}"><div class="btn-row"><button class="btn">${t('save')}</button></div></form></div>`);
    $('#pinForm').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target);
      setPins(getPins().map(x => x.id === id ? { ...x, name: f.get('name').trim(), desc: f.get('desc').trim(), img: safeUrl(f.get('img').trim()) } : x)); showPin(id); };
  }
  function setEdit(on) {
    if (on && globe.active) exitGlobe(); if (on) setSpread(0);
    S.editMode = on; $('#editBtn').classList.toggle('on', on); $('#editHint').hidden = !on; $('#map').classList.toggle('crosshair', on);
  }

  // ---------- geometry ----------
  function domainAt(pt) {
    const inRing = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
    for (const d of S.data.domains) { const g = S.geo.domains[d.id]; if (!g) continue;
      for (const dx of [0, S.world.P, -S.world.P]) { let c = false; for (const r of g.rings) if (inRing([pt[0] + dx, pt[1]], r)) c = !c; if (c) return d; } }
    return null;
  }
  function coordText([x, y]) {
    const [lon, lat] = BWGlobe.toLL(x, y);
    return `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? (lang === 'en' ? 'N' : 'U') : 'S'} ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? (lang === 'en' ? 'E' : 'T') : (lang === 'en' ? 'W' : 'B')}`;
  }

  // ---------- route ----------
  function shortestPath(a, b) {
    const pos = id => S.geo.domains[id].label, dist = { [a]: 0 }, prev = {}, Q = new Set(Object.keys(S.geo.domains));
    while (Q.size) {
      let u = null; for (const q of Q) if (dist[q] !== undefined && (u === null || dist[q] < dist[u])) u = q;
      if (u === null || u === b) break; Q.delete(u);
      for (const v of S.adj[u] || []) { const nd = dist[u] + distKm(pos(u), pos(v)); if (dist[v] === undefined || nd < dist[v]) { dist[v] = nd; prev[v] = u; } }
    }
    if (dist[b] === undefined) return null;
    const path = [b]; while (path[0] !== a) path.unshift(prev[path[0]]); return path;
  }
  function routeForm(from, to) {
    if (globe.active) exitGlobe();
    deselect(); setSpread(0);
    const opts = sel => S.data.domains.filter(d => S.geo.domains[d.id]).sort((x, y) => x.name.localeCompare(y.name)).map(d => `<option value="${d.id}" ${d.id === sel ? 'selected' : ''}>${esc(d.name)}</option>`).join('');
    openPanel(`<div class="p-section pt"><h3>${t('directions')}</h3><form class="form" id="routeForm">
        <label class="muted">${t('from')}</label><select name="from">${opts(from)}</select>
        <label class="muted">${t('to')}</label><select name="to" required>${to ? '' : `<option value="" disabled selected>${t('pickTo')}</option>`}${opts(to)}</select>
        <div class="modes">${MODES.map(m => `<button type="button" class="mode ${m.id === S.routeMode ? 'on' : ''}" data-mode="${m.id}">${t(m.key)}</button>`).join('')}</div>
        <div class="btn-row"><button class="btn">${t('findRoute')}</button><button type="button" class="btn ghost" data-act="swap">${t('swap')}</button></div></form></div><div id="routeOut"></div>`);
    $('#routeForm').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); computeRoute(f.get('from'), f.get('to')); };
    S.routeFrom = to ? null : from; if (from && to) computeRoute(from, to);
  }
  function computeRoute(a, b) {
    S.routeFrom = null;
    if (a === b) { $('#routeOut').innerHTML = `<div class="p-section"><p>${t('youAreThere')}</p></div>`; return; }
    const path = shortestPath(a, b);
    if (!path) { const isl = [a, b].map(domById).find(d => d.island); $('#routeOut').innerHTML = `<div class="p-section"><p>${t('noLand')} ${isl ? t('islandHint', `<b>${esc(isl.name)}</b>`) : ''}</p></div>`; drawRoute(null); return; }
    S.route = { path, a, b }; drawRoute(S.route); renderRouteOut();
  }
  function renderRouteOut() {
    const { path } = S.route, pos = id => S.geo.domains[id].label;
    let sum = 0; for (let i = 1; i < path.length; i++) sum += distKm(pos(path[i]), pos(path[i - 1]));
    const km = Math.round(sum / 10) * 10, mode = MODES.find(m => m.id === S.routeMode), hrs = km / mode.kmh;
    const time = hrs < 1 / 60 ? t('instant') : hrs < 1 ? t('minutes', Math.round(hrs * 60)) : hrs < 48 ? t('hours', hrs.toFixed(1)) : t('days', Math.round(hrs / 24));
    const crossesShield = path.some(id => domById(id).zone === 'shield');
    const danger = path.filter(id => domById(id).category.includes('bahaya') && domById(id).zone !== 'shield');
    $('#routeOut').innerHTML = `<div class="p-section"><div class="route-summary">${time} <span>(${fmt(km)} km)</span></div>
      <div class="muted">${t(mode.key)}, ${t('via', path.length - 2)}</div>
      ${crossesShield ? `<div class="warn-box">${t('shieldWarn')}</div>` : ''}${danger.length ? `<div class="warn-box">${t('danger', danger.map(id => esc(domById(id).name)).join(', '))}</div>` : ''}</div>
      <ol class="route-steps">${path.map((id, i) => { const d = domById(id), r = d.ruler.split('(')[0].trim(); return `<li><span class="dot" data-hover="${id}" style="background:${d.ink}"></span><div><a href="#" data-goto="${id}"><b>${esc(d.name)}</b></a><div class="muted">${i === 0 ? t('depart') : i === path.length - 1 ? t('arrive') : `${t('pass')}${r !== '—' ? ', ' + esc(r) : ''}`}</div></div></li>`; }).join('')}</ol>`;
  }
  function drawRoute(r, fly = true) {
    groups.route.clearLayers(); S.routeLayer = null; if (!r) return;
    // titik berurutan diambil lewat sisi terdekat (boleh melintasi tepi peta), lalu digambar di tiap salinan dunia
    const xy = []; for (const id of r.path) { const p = [...S.geo.domains[id].label], q = xy[xy.length - 1]; if (q) p[0] += Math.round((q[0] - p[0]) / S.world.P) * S.world.P; xy.push(p); }
    const base = xy.map(ll);
    for (const dx of offs()) { const pts = base.map(([y, x]) => [y, x + dx]);
    L.polyline(pts, { pane: 'route', color: '#fff', weight: 9, opacity: 1, lineJoin: 'round', interactive: false }).addTo(groups.route);
    S.routeLayer = L.polyline(pts, { pane: 'route', color: '#C92A25', weight: 5, lineJoin: 'round', dashArray: S.routeMode === 'walk' ? '1 9' : null, lineCap: 'round', interactive: false }).addTo(groups.route);
    L.circleMarker(pts[0], { pane: 'route', radius: 7, color: '#fff', weight: 3, fillColor: '#12172A', fillOpacity: 1 }).addTo(groups.route);
    L.circleMarker(pts[pts.length - 1], { pane: 'route', radius: 8, color: '#fff', weight: 3, fillColor: '#C92A25', fillOpacity: 1 }).addTo(groups.route); }
    if (fly) flyToBounds(L.latLngBounds(base).pad(0.15));
  }
  function clearRoute() { S.route = null; groups.route.clearLayers(); S.routeLayer = null; }

  // ---------- story playback ----------
  function playStory() {
    if (S.playing) return stopPlay();
    const evs = S.data.events; let i = S.issue ? Math.max(0, evs.findIndex(e => e.issue === S.issue)) : 0;
    $('#playBtn').classList.add('on'); $('#playBtn').textContent = t('pause');
    const step = () => { if (i >= evs.length) return stopPlay(); quietly(() => showEvent(evs[i++])); S.playing = setTimeout(step, 6000); };
    S.playing = 1; step();
  }
  function stopPlay() { clearTimeout(S.playing); S.playing = null; $('#playBtn').classList.remove('on'); $('#playBtn').textContent = t('play'); }

  // ---------- search ----------
  function searchIndex() {
    const out = [];
    for (const d of S.data.domains) out.push({ t: 'domain', id: d.id, name: d.name, sub: `${t('domainKind')}, ${d.ruler}`, hay: `${d.name} ${d.ruler} ${d.origin} ${d.series.map(s => s.title).join(' ')}` });
    for (const l of S.data.landmarks || []) out.push({ t: 'lm', id: l.id, name: l.name, sub: t('landmark'), hay: `${l.name} ${l.desc}` });
    S.places.forEach((p, i) => out.push({ t: 'place', id: i, name: p.name, sub: `${t('placeKind')}, ${domById(p.dom)?.name || ''}`, hay: p.name }));
    for (const [id, c] of Object.entries(S.data.characters)) out.push({ t: 'char', id, name: c.name, sub: `${t('charKind')}, ${c.real}`, hay: `${c.name} ${c.real}` });
    for (const p of getPins()) out.push({ t: 'pin', id: p.id, name: p.name, sub: t('pinKind'), hay: `${p.name} ${p.desc}` });
    for (const e of S.data.events || []) out.push({ t: 'ev', id: e.id, name: `#${e.issue} ${e.title}`, sub: t('eventKind'), hay: `${e.title} ${t('issue')} ${e.issue} #${e.issue}` });
    for (const term of S.shared.glossary.terms.filter(x => x.map === 'both' || x.map === S.mapId)) out.push({ t: 'term', id: term.id, name: loc(term.term), sub: t('termKind'), hay: `${loc(term.term)} ${loc(term.def)}` });
    return out;
  }
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let results = [], cursor = 0;
  function runSearch(q) {
    const box = $('#searchResults'); q = norm(q.trim()); if (!q) { box.hidden = true; return; }
    results = searchIndex().map(r => { const n = norm(r.name), h = norm(r.hay); return { ...r, s: n.startsWith(q) ? 3 : n.includes(q) ? 2 : h.includes(q) ? 1 : 0 }; })
      .filter(r => r.s).sort((a, b) => b.s - a.s || a.name.localeCompare(b.name)).slice(0, 9);
    cursor = 0;
    box.innerHTML = results.length ? results.map((r, i) => `<li role="option" data-i="${i}" aria-selected="${i === 0}"><span><b>${esc(r.name)}</b><small>${esc(r.sub)}</small></span></li>`).join('') : `<li><span class="muted">${t('noResult')}</span></li>`;
    box.hidden = false;
  }
  function goPlace(i) { const p = S.places[i]; if (!p) return; selectDomain(p.dom, { fly: false }); flyToPoint(p.at, Math.max(map.getZoom(), p.tier === 1 ? 2 : 2.4)); }
  function pick(r) {
    if (!r) return; $('#searchResults').hidden = true; $('#search').value = ''; $('#search').blur();
    ({ domain: selectDomain, place: goPlace, lm: selectLandmark, char: showCharacter, pin: showPin, ev: showEvent, term: id => openGlossary('lore', id) })[r.t](r.id);
  }

  // ---------- glosarium & daftar gambar ----------
  const G = { tab: 'chars', q: '', map: 'all', missingOnly: false, maps: {} };
  async function allMapsData() {
    for (const m of MAPS) if (!G.maps[m.id]) G.maps[m.id] = m.id === S.mapId ? S.data : localize(await getJSON(`/data/${m.id}.json`));
    return MAPS.map(m => G.maps[m.id]);
  }
  async function openGlossary(tab, focusId) {
    openDrawer(false); G.tab = tab || G.tab; G.focus = focusId || null;
    $('#glossary').hidden = false; document.body.classList.add('modal-open');
    await allMapsData(); renderGlossary();
  }
  function closeGlossary() { $('#glossary').hidden = true; document.body.classList.remove('modal-open'); }
  function glossaryChars() {
    const out = {};
    for (const m of MAPS) { const d = G.maps[m.id];
      for (const [cid, c] of Object.entries(d.characters)) { const id = gid(cid);
        const e = out[id] ||= { id, name: c.name, real: c.real, roles: [], maps: new Set(), verify: c.verify };
        e.maps.add(m.id); e.roles.push({ map: m.id, mapTitle: d.title, cid, desc: c.desc, where: d.domains.filter(x => x.characters.includes(cid)).map(x => ({ id: x.id, name: x.name })) }); } }
    return Object.values(out).sort((a, b) => a.name.localeCompare(b.name));
  }
  function imageSlots() {
    const slots = [];
    for (const c of glossaryChars()) slots.push({ g: 'sGroupChar', kind: 'characters', id: c.id, title: c.name, need: `${c.name} (${c.real}) — ${c.roles.map(r => r.where.map(w => w.name).join(', ') || r.mapTitle).join(' · ')}`, maps: c.maps });
    for (const m of MAPS) { const d = G.maps[m.id];
      for (const x of d.domains) slots.push({ g: 'sGroupDomain', kind: 'domains', id: x.id, title: x.name, need: `${x.name} — ${x.series.map(s => s.title).join(', ')}`, maps: new Set([m.id]) });
      for (const l of d.landmarks || []) slots.push({ g: 'sGroupLandmark', kind: 'landmarks', id: l.id, title: l.name, need: `${l.name} — ${l.desc.split('.')[0]}`, maps: new Set([m.id]) });
      for (const e of d.events) (S.shared.scenes[m.id]?.[e.id] || []).forEach((s, i) => slots.push({ g: 'sGroupScene', kind: 'scenes', id: `${e.id}-${i + 1}`, title: `#${e.issue} ${e.title}`, need: loc(s.need), cap: loc(s.cap), maps: new Set([m.id]) })); }
    return slots.map(s => ({ ...s, filled: images(s.kind, s.id).length > 0 }));
  }
  function renderGlossary() {
    const q = norm(G.q), inMap = set => G.map === 'all' || set.has(G.map);
    const tabs = [['chars', t('gChars')], ['images', t('gImages')], ['lore', t('gLore')]];
    let body = '';
    if (G.tab === 'chars') {
      const list = glossaryChars().filter(c => inMap(c.maps) && (!q || norm(`${c.name} ${c.real}`).includes(q)));
      body = `<div class="g-grid">${list.map(c => { const lore = S.shared.glossary.characters[c.id]?.lore;
        return `<article class="g-card ${G.focus === c.id ? 'focus' : ''}" id="g-${c.id}">${slot('characters', c.id, `${c.name} (${c.real})`, { cls: 'portrait', alt: c.name })}
          <div class="g-body"><h4>${esc(c.name)}</h4><div class="muted">${esc(c.real)}</div>${lore ? `<p>${esc(loc(lore))}</p>` : ''}
          ${c.roles.map(r => `<div class="g-role"><span class="badge">${esc(r.mapTitle)}</span> ${esc(r.desc)}${r.where.length ? `<div class="g-links">${r.where.map(w => `<button class="link" data-g-open="${r.map}|${w.id}">${esc(w.name)}</button>`).join('')}</div>` : ''}</div>`).join('')}
          ${verifyBadge(c)}</div></article>`; }).join('') || `<p class="muted">${t('noResult')}</p>`}</div>`;
    } else if (G.tab === 'images') {
      const all = imageSlots().filter(s => inMap(s.maps));
      const list = all.filter(s => (!G.missingOnly || !s.filled) && (!q || norm(`${s.title} ${s.need} ${s.id}`).includes(q)));
      const filled = all.filter(s => s.filled).length;
      body = `<div class="g-imgbar"><b>${t('gFilled', filled, all.length)}</b><div class="meter"><i style="width:${all.length ? filled / all.length * 100 : 0}%"></i></div>
        <label class="check"><input type="checkbox" id="gMissing" ${G.missingOnly ? 'checked' : ''}> ${t('imgMissing')}</label><button class="btn ghost" data-act="copy-list">${t('ilCopy')}</button></div>
        <p class="muted" style="margin:0 0 12px">${t('ilHint')}</p>` +
        ['sGroupChar', 'sGroupDomain', 'sGroupLandmark', 'sGroupScene'].map(grp => { const items = list.filter(s => s.g === grp); if (!items.length) return '';
          return `<h3 class="g-h">${t(grp)} <small>${items.filter(s => s.filled).length}/${items.length}</small></h3><div class="g-grid imgs">${items.map(s => `<article class="g-img">${slot(s.kind, s.id, s.need, { alt: s.title })}<div><b>${esc(s.title)}</b>${s.cap ? `<small>${esc(s.cap)}</small>` : ''}</div></article>`).join('')}</div>`; }).join('');
    } else {
      const list = S.shared.glossary.terms.filter(x => (G.map === 'all' || x.map === 'both' || x.map === G.map) && (!q || norm(`${loc(x.term)} ${loc(x.def)}`).includes(q)));
      body = `<dl class="g-terms">${list.map(x => `<div class="${G.focus === x.id ? 'focus' : ''}" id="g-${x.id}"><dt>${esc(loc(x.term))} <span class="badge">${x.map === 'both' ? 'Battleworld' : MAPS.find(m => m.id === x.map).title}</span></dt><dd>${esc(loc(x.def))}</dd></div>`).join('')}</dl>`;
    }
    $('#glossaryBody').innerHTML = `
      <header class="g-head"><h2>${t('gTitle')}</h2>
        <nav class="g-tabs">${tabs.map(([k, v]) => `<button class="${G.tab === k ? 'on' : ''}" data-g-tab="${k}">${v}</button>`).join('')}</nav>
        <div class="g-tools"><input type="search" id="gSearch" placeholder="${t('gSearch')}" value="${esc(G.q)}">
          <select id="gMap"><option value="all">${t('gAllMaps')}</option>${MAPS.map(m => `<option value="${m.id}" ${G.map === m.id ? 'selected' : ''}>${m.title}</option>`).join('')}</select></div>
        <button class="g-close" data-act="close-glossary" aria-label="${t('close')}">×</button></header>
      <div class="g-content">${body}</div>
      <p class="g-note muted">${esc(loc(S.shared.glossary.note))}</p>`;
    $('#gSearch').oninput = e => { G.q = e.target.value; const pos = e.target.selectionStart; renderGlossary(); const el = $('#gSearch'); el.focus(); el.setSelectionRange(pos, pos); };
    $('#gMap').onchange = e => { G.map = e.target.value; renderGlossary(); };
    const gm = $('#gMissing'); if (gm) gm.onchange = e => { G.missingOnly = e.target.checked; renderGlossary(); };
    if (G.focus) setTimeout(() => document.getElementById('g-' + G.focus)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
  }
  function copyImageList() {
    const lines = imageSlots().filter(s => !s.filled).map(s => `images/${s.kind}/${s.id}.jpg\t${s.need}`);
    navigator.clipboard?.writeText(lines.join('\n')).then(() => toast(`${t('ilCopy')}: ${lines.length}`), () => toast(`${lines.length}`));
  }

  // ---------- drawer ----------
  function openDrawer(on) { $('#drawer').hidden = !on; $('#drawerScrim').hidden = !on; }
  function drawerAction(a) {
    openDrawer(false);
    if (a === 'saved') {
      const ids = store.get(uKey('saved'), []);
      openPanel(`<div class="p-section pt"><h3>${t('savedTitle')} · ${esc(S.data.title)}</h3>${ids.length ? '' : `<p class="muted">${t('savedEmpty')}</p>`}</div>
        ${ids.map(domById).filter(Boolean).map(d => `<button class="list-btn" data-goto="${d.id}"><span class="num" style="background:${d.ink}">${d.num}</span><span><b>${esc(d.name)}</b><small>${esc(d.ruler)}</small></span></button>`).join('')}`);
    } else if (a === 'pins') {
      openPanel(`<div class="p-section pt"><h3>${t('pinsTitle')} · ${esc(S.data.title)}</h3><p class="muted">${t('pinsHint')}</p></div>
        ${getPins().map(p => `<button class="list-btn" data-pin="${p.id}"><span class="num" style="background:#E9E4D4">${esc(p.emoji)}</span><span><b>${esc(p.name)}</b><small>${esc((p.desc || '').slice(0, 60))}</small></span></button>`).join('')}`);
    } else if (a === 'story') { if (S.data.events[0]) showEvent(S.data.events[0]); else toast(t('noStory')); }
    else if (a === 'glossary') openGlossary('chars');
    else if (a === 'images') openGlossary('images');
    else if (a === 'template') downloadTemplate();
    else if (a === 'export') {
      const dump = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('bw:')) dump[k] = localStorage.getItem(k); }
      const a2 = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify({ app: 'battleworld-atlas', v: 1, data: dump }, null, 2)], { type: 'application/json' })), download: 'battleworld-atlas-data.json' });
      a2.click(); URL.revokeObjectURL(a2.href); toast(t('exported'));
    } else if (a === 'sources') {
      openPanel(`<div class="p-section pt"><h3>${t('aboutMap')}</h3><p>${esc(S.data.intro)}</p></div>
        <div class="p-section"><h3>${t('comicCredit')}</h3><p>${esc(S.data.credit)}</p></div>
        <div class="p-section"><h3>${t('refSources')}</h3><ul class="link-list">${S.data.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul></div>
        <div class="p-section"><h3>${t('notes')}</h3><p class="muted">${t('sourcesNote')}</p></div>`);
    } else if (a === 'help') {
      openPanel(`<div class="p-section pt"><h3>${t('howTo')}</h3><ul class="help-list">${t('helpList').map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`);
    }
  }

  // ---------- wiring ----------
  map.on('zoomend', updateLabelScale);
  map.on('moveend zoomend', renderPlaces);
  map.on('zoomend moveend', updateScaleBar);
  map.on('mousemove', e => { if (S.k) { $('#coords').textContent = ''; return; } const p = [wrapX(e.latlng.lng), e.latlng.lat]; const d = p[0] >= 0 && p[0] <= 1000 && p[1] >= 0 && p[1] <= 1000 ? domainAt(p) : null; $('#coords').textContent = `${coordText(p)}  ${gridRef(...p)}`; });
  map.on('click', e => { if (S.editMode) addPinAt(e.latlng); });
  // pindah diam-diam ke salinan utama saat melewati batas satu putaran dunia (tampilan identik)
  map.on('moveend', () => { if (!S.world) return; const c = map.getCenter(), w = wrapX(c.lng); if (Math.abs(w - c.lng) > 1) map.setView([c.lat, w], map.getZoom(), { animate: false }); });
  // zoom out melewati batas → globe
  let wheelAcc = 0, wheelT = 0;
  $('#map').addEventListener('wheel', e => {
    if (!S.autoGlobe || globe.active) return;
    if (map.getZoom() <= map.getMinZoom() + 0.01 && e.deltaY > 0) { if (performance.now() - wheelT > 700) wheelAcc = 0; wheelT = performance.now(); wheelAcc += e.deltaY; if (wheelAcc > 220) { wheelAcc = 0; enterGlobe(); } }
    else wheelAcc = 0;
  }, { passive: true });
  // skala bersegmen seperti Azgaar; memperhitungkan lintang di tengah layar
  function updateScaleBar() {
    if (!S.data) return;
    const y = Math.max(20, Math.min(980, map.getCenter().lat)), perPx = kmU() * latCos(y) / Math.pow(2, map.getZoom()), max = innerWidth < 900 ? 150 : 210;
    const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000].filter(n => n * 5 / perPx <= max).pop() || 1, w = step / perPx, W = w * 5;
    $('#scaleBar').innerHTML = `<svg width="${W + 68}" height="30" viewBox="-12 0 ${W + 68} 30" role="img" aria-label="${fmt(step * 5)} km">
      ${[0, 1, 2, 3, 4].map(i => `<rect x="${i * w}" y="19" width="${w}" height="5" class="${i % 2 ? 'b' : 'a'}"/>`).join('')}<path d="${[0, 1, 2, 3, 4, 5].map(i => `M${i * w} 15v9`).join('')}M0 24h${W}"/>
      ${[0, 1, 2, 3, 4, 5].map(i => w < 46 && i % 5 ? '' : `<text x="${i * w}" y="11" text-anchor="${i === 5 ? 'start' : 'middle'}" ${i === 5 ? 'dx="-9"' : ''}>${fmt(step * i)}${i === 5 ? ' km' : ''}</text>`).join('')}</svg>`;
  }

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-goto],[data-goto-btn],[data-place],[data-lm],[data-lm-link],[data-ev],[data-char],[data-pin],[data-act],[data-cat],[data-issue],[data-style],[data-map],[data-action],[data-mode],[data-delimg],[data-g-tab],[data-g-open],.gallery img,.slot.filled img');
    if (!el) return; const ds = el.dataset;
    if (el.matches('.gallery img, .slot.filled img')) { const lb = Object.assign(document.createElement('div'), { className: 'lightbox' }); lb.innerHTML = `<img src="${esc(ds.full || el.src)}" alt="">`; lb.onclick = () => lb.remove(); document.body.append(lb); return; }
    if (ds.gTab) { G.tab = ds.gTab; G.focus = null; return renderGlossary(); }
    if (ds.gOpen) { const [m, id] = ds.gOpen.split('|'); closeGlossary(); if (m !== S.mapId) loadMap(m).then(() => selectDomain(id)); else selectDomain(id); return; }
    if (ds.goto) { e.preventDefault(); return el.matches('.index-row') ? goDomain(ds.goto) : selectDomain(ds.goto); }
    if (ds.gotoBtn) return selectDomain(ds.gotoBtn);
    if (ds.place) return goPlace(+ds.place);
    if (ds.lm || ds.lmLink) { e.preventDefault(); return selectLandmark(ds.lm || ds.lmLink); }
    if (ds.ev) return showEvent(ds.ev);
    if (ds.char) return showCharacter(ds.char);
    if (ds.pin) return showPin(ds.pin);
    if (ds.cat) { S.filter = S.filter === ds.cat ? null : ds.cat; renderChips(); renderIndex(); restyleDomains(); refreshLabelDim(); return fitAll(); }
    if (ds.issue !== undefined) { stopPlay(); S.issue = +ds.issue; renderIssues(); filterEvents(); if (S.issue) { const ev = S.data.events.find(x => x.issue === S.issue); ev && quietly(() => showEvent(ev)); } else { closePanel(); setSpread(0); fitAll(); } return; }
    if (ds.style) { applyStyle(ds.style); return; }
    if (ds.map) { openDrawer(false); if (ds.map === S.mapId) return; if (MAPS.find(m => m.id === ds.map).spoiler) { $('#spoiler').hidden = false; $('#spoiler').dataset.to = ds.map; $('#app').scrollTop = 0; $('#spoilerYes').focus(); return; } loadMap(ds.map); return; }
    if (ds.action) return drawerAction(ds.action);
    if (ds.mode) { S.routeMode = ds.mode; document.querySelectorAll('.mode').forEach(m => m.classList.toggle('on', m.dataset.mode === ds.mode)); if (S.route) { drawRoute(S.route); renderRouteOut(); } return; }
    if (ds.delimg !== undefined) { const k = uKey(`gallery:${ds.kind}:${ds.id}`); const arr = store.get(k, []); arr.splice(+ds.delimg, 1); store.set(k, arr); reopen(ds.kind, ds.id); return; }
    switch (ds.act) {
      case 'route-to': return routeForm(ds.id, null);
      case 'save': { const k = uKey('saved'); const a = store.get(k, []); const i = a.indexOf(ds.id); i >= 0 ? a.splice(i, 1) : a.push(ds.id); store.set(k, a); toast(i >= 0 ? t('removedFromSaved') : t('addedToSaved')); return selectDomain(ds.id, { fly: false }); }
      case 'zoom': return flyToBounds(domBounds(ds.id), 2);
      case 'share': case 'share-lm': { const url = `${location.origin}${location.pathname}#${S.mapId}/${ds.act === 'share-lm' ? '@' : ''}${ds.id}`; navigator.clipboard?.writeText(url).then(() => toast(t('linkCopied')), () => toast(url)); return; }
      case 'play': return playStory();
      case 'close': return closePanel();
      case 'close-glossary': return closeGlossary();
      case 'copy-list': return copyImageList();
      case 'add-style': $('#layersPop').hidden = true; return addStyleForm();
      case 'download-template': return downloadTemplate();
      case 'swap': { const f = $('#routeForm'); const a = f.from.value; f.from.value = f.to.value; f.to.value = a; f.requestSubmit(); return; }
      case 'edit-pin': return editPin(ds.id);
      case 'del-pin': if (confirm(t('delPinQ'))) { setPins(getPins().filter(p => p.id !== ds.id)); closePanel(); toast(t('pinDeleted')); } return;
    }
  });
  function reopen(kind, id) { ({ domain: x => selectDomain(x, { fly: false }), landmark: selectLandmark, char: showCharacter, event: showEvent })[kind](id); }
  document.addEventListener('submit', e => {
    const f = e.target; if (!f.matches('[data-addimg]')) return; e.preventDefault();
    const u = safeUrl(new FormData(f).get('url').trim()); if (!u) return toast(t('urlHttp'));
    const k = uKey(`gallery:${f.dataset.kind}:${f.dataset.id}`); store.set(k, [...store.get(k, []), u]); reopen(f.dataset.kind, f.dataset.id); toast(t('imgAdded'));
  });
  document.addEventListener('input', e => { const n = e.target.dataset?.note; if (n) store.set(uKey(`note:${n}`), e.target.value); });
  document.addEventListener('contextmenu', e => { const b = e.target.closest('.style-opt[data-style]'); if (!b) return; const st = S.styles.find(s => s.id === b.dataset.style); if (!st?.user) return;
    e.preventDefault(); if (confirm(t('removeStyle') + '?')) { idb.del(st.id); S.styles = S.styles.filter(s => s !== st); applyStyle('political'); } });

  $('#panelClose').onclick = () => { closePanel(); clearRoute(); };
  document.addEventListener('mouseover', e => { const el = e.target.closest?.('[data-hover]'); if (el) hoverDomain(el.dataset.hover); });
  document.addEventListener('mouseout', e => { const el = e.target.closest?.('[data-hover]'); if (el && !el.contains(e.relatedTarget)) hoverDomain(null); });
  document.addEventListener('focusin', e => { const el = e.target.closest?.('[data-hover]'); if (el?.matches(':focus-visible')) hoverDomain(el.dataset.hover); });
  $('#spread').oninput = e => { if (globe.active) exitGlobe(); setSpread(+e.target.value / 100); };
  $('#spoilerYes').onclick = () => { $('#spoiler').hidden = true; loadMap($('#spoiler').dataset.to); };
  $('#spoilerNo').onclick = () => { $('#spoiler').hidden = true; };
  $('#searchJump').onclick = () => $('#search').focus();
  new ResizeObserver(() => map.invalidateSize({ animate: false })).observe($('#map'));
  $('#menuBtn').onclick = () => openDrawer(true);
  $('#drawerClose').onclick = $('#drawerScrim').onclick = () => openDrawer(false);
  $('#routeBtn').onclick = () => routeForm(S.selected || S.data.domains.find(d => d.id in FIXED_INK).id, null);
  $('#zoomIn').onclick = () => globe.active ? globe.zoomBy(1.3) : map.zoomIn();
  $('#zoomOut').onclick = () => { if (globe.active) return globe.zoomBy(1 / 1.3); if (S.autoGlobe && map.getZoom() <= map.getMinZoom() + 0.01) return enterGlobe(); map.zoomOut(); };
  $('#homeBtn').onclick = () => { closePanel(); clearRoute(); setSpread(0); fitAll(); };
  $('#globeBtn').onclick = () => globe.active ? exitGlobe() : enterGlobe();
  $('#editBtn').onclick = () => setEdit(!S.editMode);
  $('#editCancel').onclick = () => setEdit(false);
  $('#playBtn').onclick = playStory;
  $('#layersBtn').onclick = e => { e.stopPropagation(); $('#layersPop').hidden = !$('#layersPop').hidden; };
  $('#glossary').addEventListener('click', e => { if (e.target.id === 'glossary') closeGlossary(); });
  document.addEventListener('click', e => { if (!e.target.closest('.layers-ctl')) $('#layersPop').hidden = true; if (!e.target.closest('.search-field')) $('#searchResults').hidden = true; });
  document.querySelectorAll('[data-layer]').forEach(cb => cb.onchange = () => {
    const k = cb.dataset.layer; S.layers[k] = cb.checked;
    if (k !== 'events') { cb.checked ? groups[k].addTo(map) : groups[k].remove(); }
    if (k === 'events') filterEvents();
    if (k === 'labels') { cb.checked ? groups.places.addTo(map) : groups.places.remove(); updateLabelScale(); refreshLabelDim(); renderPlaces(); }
    if (globe.active) globe.setOverlay(globeOverlay());
  });
  const ag = $('#autoGlobe'); ag.checked = S.autoGlobe; ag.onchange = () => { S.autoGlobe = ag.checked; localStorage.setItem('bw:autoGlobe', ag.checked ? '1' : '0'); };
  $('#importFile').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try { const j = JSON.parse(await file.text()); if (j.app !== 'battleworld-atlas') throw 0; Object.entries(j.data).forEach(([k, v]) => k.startsWith('bw:') && localStorage.setItem(k, v)); buildPins(); toast(t('imported')); openDrawer(false); }
    catch { toast(t('badFile')); }
    e.target.value = '';
  };
  const sInput = $('#search');
  // HP: saat mengetik, lepas peta yang menempel supaya hasil pencarian terlihat di atas papan ketik
  sInput.addEventListener('focus', () => { if (innerWidth < 900) { document.body.classList.add('searching'); $('#app').scrollTop = $('#index').offsetTop; } });
  sInput.addEventListener('blur', () => document.body.classList.remove('searching'));
  sInput.addEventListener('input', () => runSearch(sInput.value));
  sInput.addEventListener('focus', () => sInput.value && runSearch(sInput.value));
  sInput.addEventListener('keydown', e => {
    const items = [...document.querySelectorAll('#searchResults li[data-i]')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cursor = (cursor + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length); items.forEach((li, i) => li.setAttribute('aria-selected', i === cursor)); }
    if (e.key === 'Enter') pick(results[cursor]);
    if (e.key === 'Escape') { $('#searchResults').hidden = true; sInput.blur(); }
  });
  $('#searchResults').addEventListener('mousedown', e => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); pick(results[+li.dataset.i]); } });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) { e.preventDefault(); sInput.focus(); }
    if (e.key === 'Escape' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
      if (!$('#spoiler').hidden) $('#spoiler').hidden = true; else if (!$('#glossary').hidden) closeGlossary(); else if (S.editMode) setEdit(false); else if (!$('#drawer').hidden) openDrawer(false); else closePanel(); }
  });

  // ---------- teks statis (i18n) ----------
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); el.setAttribute('aria-label', t(el.dataset.i18nTitle)); });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });

  // ---------- boot ----------
  function fromHash() {
    const m = location.hash.slice(1).split('/');
    return { map: MAPS.some(x => x.id === m[0]) ? m[0] : null, target: m[1] ? decodeURIComponent(m[1]) : null };
  }
  const h = fromHash();
  loadShared().then(() => loadMap(h.map || S.mapId)).then(() => {
    updateScaleBar();
    if (h.target) setTimeout(() => h.target.startsWith('@') ? selectLandmark(h.target.slice(1)) : selectDomain(h.target), 350);
  });
  window.addEventListener('hashchange', () => { const x = fromHash(); if (x.map && x.map !== S.mapId) loadMap(x.map); });
})();
