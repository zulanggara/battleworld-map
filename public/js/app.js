/* Battleworld Atlas — peta interaktif ala Google Maps (Leaflet, CRS.Simple) + mode globe. */
(function () {
  'use strict';
  const { t, lang, LANGS } = BWi18n;
  const loc = o => (o && typeof o === 'object' && !Array.isArray(o)) ? (o[lang] ?? o.id ?? '') : (o ?? '');

  const MAPS = [
    { id: 'bw2015', title: 'Battleworld 2015', desc: { id: 'Secret Wars (2015) #1–9 — kerajaan Dewa-Kaisar Doom', en: 'Secret Wars (2015) #1–9 — God Emperor Doom\'s realm' } },
    { id: 'bw1984', title: 'Battleworld 1984', desc: { id: 'Planet Beyonder — Secret Wars (1984) & Battleworld (2023–24)', en: 'The Beyonder\'s planet — Secret Wars (1984) & Battleworld (2023–24)' } },
    { id: 'bwmcu', title: 'Battleworld MCU', spoiler: true, desc: { id: '⚠ Spoiler Avengers: Doomsday (2026)', en: '⚠ Spoilers for Avengers: Doomsday (2026)' } }
  ];
  const BUILTIN_STYLES = [
    { id: 'satellite', name: () => t('styleSatellite'), ocean: '#0e3a56', light: true, thumb: 'linear-gradient(135deg,#365a2a,#77736a 45%,#15567a 46%)' },
    { id: 'political', name: () => t('stylePolitical'), ocean: '#6d8fc4', thumb: 'linear-gradient(135deg,#ecd3c3 0 33%,#cfe6c0 33% 66%,#6d8fc4 66%)' },
    { id: 'atlas', name: () => t('styleAtlas'), ocean: '#d9c79c', thumb: 'linear-gradient(135deg,#efe2bf,#cdbb8f 60%,#a88a55)' },
    { id: 'doom', name: () => t('styleDoom'), ocean: '#06100c', light: true, dark: true, thumb: 'linear-gradient(135deg,#06100c 40%,#2bd67b 41% 44%,#0d1f17 45%)' }
  ];
  // id domain lama → domain resmi yang memuatnya (tautan lama tetap jalan)
  const LEGACY = { timely: 'valley-doom', yinsen: 'city' };
  const MODES = [
    { id: 'walk', key: 'mWalk', icon: '🚶', kmh: 5 }, { id: 'dino', key: 'mDino', icon: '🦖', kmh: 45 },
    { id: 'jet', key: 'mJet', icon: '✈️', kmh: 2200 }, { id: 'thor', key: 'mThor', icon: '⚡', kmh: 60000 }
  ];
  const LM_ICON = { castle: '🏰', arena: '🏟️', hammer: '🔨', sun: '☀️', core: '⚛️', gate: '🛡️', raft: '🛟', mountain: '⛰️', moon: '🌑' };

  // ---------- state ----------
  const S = {
    mapId: localStorage.getItem('bw:map') || 'bw2015',
    style: localStorage.getItem('bw:style') || 'political',
    data: null, geo: null, polys: {}, labels: {}, landmarks: {}, events: [], pins: {},
    layers: { labels: true, landmarks: true, events: true, pins: true, grid: false },
    autoGlobe: localStorage.getItem('bw:autoGlobe') !== '0',
    selected: null, filter: null, issue: 0, playing: null, editMode: false,
    textures: {}, globeTex: {}, route: null, routeLayer: null, routeMode: 'jet', adj: {},
    shared: null, styles: [...BUILTIN_STYLES], customUrls: {}, fitZoom: 0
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
  function hashColor(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return `hsl(${Math.abs(h) % 360} 48% 38%)`; }
  function toast(msg) { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 2600); }
  const fmt = n => n.toLocaleString(lang === 'en' ? 'en-US' : 'id-ID');
  const safeUrl = u => /^https?:\/\//i.test(u) || /^data:image\//i.test(u) || /^blob:/i.test(u) || /^\/images\//.test(u) ? u : '';
  const getJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });

  // ---------- dunia melingkar: peta diulang ke samping (laut antar daratan 20%) ----------
  const KS = innerWidth < 900 ? [-1, 0, 1] : [-2, -1, 0, 1, 2]; // HP: lebih sedikit salinan = lebih ringan
  const offs = () => KS.map(k => k * (S.world ? S.world.P : 0));
  const wrapX = x => S.world ? S.world.x0 + (((x - S.world.x0) % S.world.P) + S.world.P) % S.world.P : x;
  const nearShift = x => S.world ? Math.round((map.getCenter().lng - x) / S.world.P) * S.world.P : 0;
  function computeWorld() {
    let mn = 1e9, mx = -1e9;
    for (const g of Object.values(S.geo.domains)) for (const r of g.rings) for (const p of r) { if (p[0] < mn) mn = p[0]; if (p[0] > mx) mx = p[0]; }
    // peta 2015 sudah melingkar (geo.period); peta lain diberi jeda laut 20%
    const P = S.geo.period || Math.round((mx - mn) / 0.8), cx = S.geo.period ? P / 2 : (mn + mx) / 2;
    S.world = { P, cx, x0: cx - P / 2 }; BWGlobe.setWorld(P, cx);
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
    return `<figure class="slot empty ${opts.cls || ''}"><div><b>🖼️ ${t('imgMissing')}</b><span>${t('imgNeed')}: ${esc(need)}</span><code>images/${kind}/${esc(id)}.jpg</code><a href="${esc(opts.wiki || fandom((opts.alt || need).split(' — ')[0].replace(/\(.*?\)/g, '').trim()))}" target="_blank" rel="noopener">${t('findWiki')} ↗</a></div></figure>`;
  }

  // ---------- map ----------
  const map = L.map('map', {
    crs: L.CRS.Simple, zoomControl: false, attributionControl: false, minZoom: -1.5, maxZoom: 3.5,
    zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 90, maxBoundsViscosity: 0.8
  });
  map.setMaxBounds([[-450, -1e7], [1450, 1e7]]);
  ['texture', 'domains', 'grid', 'route', 'places', 'labels', 'markers'].forEach((p, i) => { map.createPane(p).style.zIndex = 350 + i * 10; });
  map.getPane('labels').style.pointerEvents = 'none';
  map.getPane('places').style.pointerEvents = 'none';
  map.getPane('grid').style.pointerEvents = 'none';
  const groups = {
    texture: L.layerGroup().addTo(map), domains: L.layerGroup().addTo(map), labels: L.layerGroup().addTo(map), places: L.layerGroup().addTo(map),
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
    const c = map.getCenter();
    await refreshGlobeTexture();
    globe.setOverlay(globeOverlay());
    globe.setOffset(...panelOffset());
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
  function globeOverlay() {
    const st = currentStyle(), maxA = Math.max(...Object.values(S.geo.domains).map(g => g.area));
    return {
      domains: S.data.domains.filter(d => S.geo.domains[d.id]).map(d => ({ id: d.id, rings: S.geo.domains[d.id].rings })),
      borders: true, borderColor: st.id === 'political' ? '#3c4260' : st.id === 'atlas' ? '#5a3e1b' : 'rgba(255,255,255,.8)',
      labels: S.layers.labels ? S.data.domains.filter(d => S.geo.domains[d.id]).map(d => { const g = S.geo.domains[d.id]; return { x: (d.labelAt || g.label)[0], y: (d.labelAt || g.label)[1], text: d.name, minor: g.area < maxA * 0.05, scale: Math.max(.8, Math.min(1.25, .7 + Math.sqrt(g.area / maxA))) }; }) : [],
      markers: [
        ...(S.layers.landmarks ? (S.data.landmarks || []).map(l => ({ x: l.at[0], y: l.at[1], emoji: LM_ICON[l.icon] || '📍' })) : []),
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
    globe.setTexture(S.globeTex[k], st.ocean); globe.setDark(!!st.dark);
  }
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const panelOffset = () => $('#panel').hidden ? [0, 0] : innerWidth >= 900 ? [210, 0] : [0, -innerHeight * 0.3];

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
    Object.values(groups).forEach(g => g.clearLayers());
    buildDomains(); buildLabels(); buildLandmarks(); buildEvents(); buildPins(); buildGrid();
    await applyStyle(S.style);
    renderChips(); renderIssues(); renderDrawer();
    $('#timeline').hidden = !(S.data.events || []).length;
    $('#credit').textContent = S.data.credit;
    if (!$('#panel').hidden) closePanel();
    if (!keepView) fitAll(false);
    document.title = `${S.data.title} — Battleworld Atlas`;
    if (globe.active) { await refreshGlobeTexture(); globe.setOverlay(globeOverlay()); }
  }
  function fitAll(animate = true) {
    if (globe.active) return globe.focus(500, 520, 1);
    const pad = innerWidth < 900 ? [10, 10] : [60, 60];
    const [lo, hi] = S.data.view || [0, 1000], half = S.data.view ? 270 : 500, b = [[lo, 500 - half], [hi, 500 + half]];
    S.fitZoom = map.getBoundsZoom(b, false, L.point(pad[0] * 2, pad[1] * 2));
    map.setMinZoom(S.fitZoom - 0.75);
    map.fitBounds(b, { padding: pad, animate });
  }

  // ---------- domains ----------
  const currentStyle = () => S.styles.find(s => s.id === S.style) || S.styles[0];
  function domainStyle(d, state) {
    const st = currentStyle(), sel = state === 'sel', hov = state === 'hov', dim = S.filter && !d.category.includes(S.filter);
    const kind = st.custom ? 'custom' : st.id;
    const base = {
      satellite: { color: '#ffffff', weight: 1.2, opacity: .7, dashArray: '4 4', fillColor: d.color, fillOpacity: .06 },
      custom: { color: st.light ? '#ffffff' : '#222222', weight: 1, opacity: .45, dashArray: '4 4', fillColor: d.color, fillOpacity: .02 },
      political: { color: '#4a4a60', weight: 1.5, opacity: .8, dashArray: '4 4', fillColor: d.color, fillOpacity: .0 },
      atlas: { color: '#5a3e1b', weight: 1.4, opacity: .85, dashArray: '6 3 1 3', fillColor: d.color, fillOpacity: .1 },
      doom: { color: d.color, weight: 1.6, opacity: .95, fillColor: d.color, fillOpacity: .06 }
    }[kind];
    const s = Object.assign({}, base);
    if (hov) { s.fillOpacity = Math.min(1, (s.fillOpacity || 0) + .2); s.weight += 1; s.opacity = 1; }
    if (sel) { s.color = kind === 'atlas' ? '#8b1a1a' : (kind === 'political' ? '#111' : '#ffd84d'); s.weight = 3.5; s.opacity = 1; s.dashArray = null; s.fillOpacity = Math.min(1, (s.fillOpacity || 0) + .12); }
    if (dim) { s.opacity *= .35; s.fillColor = '#000'; s.fillOpacity = .45; }
    return s;
  }
  function buildDomains() {
    S.polys = {};
    for (const d of S.data.domains) {
      const g = S.geo.domains[d.id]; if (!g || !g.rings.length) continue;
      let main;
      const copies = offs().map(dx => {
        const poly = L.polygon(g.rings.map(r => r.map(p => [p[1], p[0] + dx])), Object.assign({ pane: 'domains', smoothFactor: 0.6 }, domainStyle(d)));
        poly.on('mouseover', () => { if (S.selected !== d.id) main.setStyle(domainStyle(d, 'hov')); })
          .on('mouseout', () => { main.setStyle(domainStyle(d, S.selected === d.id ? 'sel' : null)); })
          .on('click', e => { if (S.editMode) return addPinAt(e.latlng); L.DomEvent.stopPropagation(e); selectDomain(d.id); });
        poly.bindTooltip(esc(d.name), { sticky: true, className: 'dom-tip', direction: 'top', offset: [0, -8] });
        poly.addTo(groups.domains); return poly;
      });
      main = copies[KS.indexOf(0)];
      main.setStyle = st => { copies.forEach(c => L.Polygon.prototype.setStyle.call(c, st)); return main; };
      main.bringToFront = () => { copies.forEach(c => L.Polygon.prototype.bringToFront.call(c)); return main; };
      S.polys[d.id] = main;
    }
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
      S.labels[d.id] = offs().map(dx => L.marker(ll([at[0] + dx, at[1]]), { pane: 'labels', interactive: false, keyboard: false, icon: L.divIcon({ className: '', html: `<div class="dom-label" style="--u:${u.toFixed(2)};--rot:${shield ? 0 : -g.rot}deg"><span>${(shield ? one : lines).map(esc).join('<br>')}</span>${d.no ? `<b>${d.no}</b>` : ''}</div>`, iconSize: [0, 0] }) }).addTo(groups.labels));
      S.labels[d.id].u = u;
    }
    updateLabelScale();
  }
  function updateLabelScale() {
    const k = Math.pow(2, map.getZoom());
    document.documentElement.style.setProperty('--z', k.toFixed(4));
    for (const list of Object.values(S.labels)) { const px = list.u * k;
      for (const m of list) { const el = m.getElement()?.firstElementChild; if (!el) continue; el.classList.toggle('tiny', px < 9); el.classList.toggle('huge', px > 54); } }
  }
  // hanya tempat yang terlihat di layar yang dibuat, supaya tetap ringan
  function renderPlaces() {
    groups.places.clearLayers(); const z = map.getZoom(); if (!S.places?.length || !S.layers.labels || z < 0.9) return;
    const b = map.getBounds().pad(0.15);
    for (const p of S.places) { if (p.tier > 1 && z < 1.6) continue;
      for (const dx of offs()) { const at = ll([p.at[0] + dx, p.at[1]]); if (!b.contains(at)) continue;
        L.marker(at, { pane: 'places', interactive: false, keyboard: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="place t${p.tier}"><i></i><span>${esc(p.name)}</span></div>` }) }).addTo(groups.places); } }
  }
  function refreshLabelDim() {
    for (const d of S.data.domains) for (const m of S.labels[d.id] || []) { const el = m.getElement()?.firstElementChild; if (el) el.classList.toggle('dim', !!S.filter && !d.category.includes(S.filter)); }
  }

  // ---------- landmarks / events / pins ----------
  function pinIcon(emoji, custom) {
    return L.divIcon({ className: 'lm-icon', iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28], html: `<div class="lm-pin ${custom ? 'custom' : ''}"><span>${emoji}</span></div>` });
  }
  function buildLandmarks() {
    S.landmarks = {};
    for (const lm of S.data.landmarks || []) {
      S.landmarks[lm.id] = offs().map(dx => { const m = L.marker(ll([lm.at[0] + dx, lm.at[1]]), { pane: 'markers', icon: pinIcon(LM_ICON[lm.icon] || '📍'), title: lm.name, riseOnHover: true });
        m.on('click', e => { L.DomEvent.stopPropagation(e); selectLandmark(lm.id); });
        m.bindTooltip(esc(lm.name), { className: 'dom-tip', direction: 'top', offset: [0, -30] });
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
      const ms = offs().map(dx => { const m = L.marker(ll([p[0] + dx, p[1]]), { pane: 'markers', icon: L.divIcon({ className: '', iconSize: [26, 26], iconAnchor: [13, 13], html: `<div class="ev-badge">${ev.issue}</div>` }), title: `#${ev.issue} ${ev.title}`, zIndexOffset: 500 });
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
      m.getElement()?.firstElementChild?.classList.toggle('on', S.issue !== 0 && ev.issue === S.issue);
    }
    if (globe.active) globe.setOverlay(globeOverlay());
  }
  function getPins() { return store.get(uKey('pins'), []); }
  function setPins(p) { store.set(uKey('pins'), p); buildPins(); }
  function buildPins() {
    groups.pins.clearLayers(); S.pins = {};
    for (const p of getPins()) {
      S.pins[p.id] = offs().map(dx => { const m = L.marker(ll([p.at[0] + dx, p.at[1]]), { pane: 'markers', icon: pinIcon(p.emoji || '📌', true), title: p.name });
        m.on('click', e => { L.DomEvent.stopPropagation(e); showPin(p.id); });
        m.bindTooltip(esc(p.name), { className: 'dom-tip', direction: 'top', offset: [0, -30] });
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
    const st = currentStyle();
    document.body.className = document.body.className.replace(/\bst-[\w-]+/g, '').trim() + ` st-${st.custom ? 'custom' : id}`;
    document.body.classList.toggle('dark', !!st.dark);
    document.body.classList.toggle('light-labels', !!st.light);
    $('#map').style.background = st.ocean;
    groups.texture.clearLayers();
    let url = null;
    if (st.custom) { const cv = await tiledImage(st); url = cv._url || (cv._url = cv.toDataURL('image/jpeg', 0.9)); }
    else if (id === 'satellite' || id === 'atlas') { const cv = await buildTexture(id); url = cv._url || (cv._url = cv.toDataURL('image/jpeg', 0.86)); }
    else { const cv = await buildTexture(id); url = cv._url || (cv._url = cv.toDataURL('image/png')); }
    if (url) for (const dx of offs()) { const b = [[0, S.world.x0 + dx], [1000, S.world.x0 + S.world.P + dx + 0.8]]; /* +0.8: tumpang tindih tipis agar tak ada garis sambungan */ L.imageOverlay(url, b, { pane: 'texture', interactive: false }).addTo(groups.texture); }
    const gridColor = id === 'political' ? '#335' : id === 'atlas' ? '#5a3e1b' : '#fff';
    groups.grid.eachLayer(l => l.setStyle && l.setStyle({ color: gridColor }));
    restyleDomains();
    if (S.routeLayer) drawRoute(S.route, false);
    renderStyleGrid(); updateThumb();
    if (globe.active) { await refreshGlobeTexture(); globe.setOverlay(globeOverlay()); }
  }
  function renderStyleGrid() {
    $('#styleGrid').innerHTML = S.styles.map(s => `<button class="style-opt ${s.id === S.style ? 'on' : ''}" data-style="${esc(s.id)}" title="${esc(typeof s.name === 'function' ? s.name() : loc(s.name))}"><i style="background:${s.custom ? `#333 url('${esc(s.thumbUrl || s.image || '')}') center/cover` : s.thumb}"></i>${esc(typeof s.name === 'function' ? s.name() : loc(s.name))}</button>`).join('') +
      `<button class="style-opt add" data-act="add-style" title="${t('addStyle').replace('+ ', '')}"><i>＋</i>${t('addStyleShort')}</button>`;
    S.styles.filter(s => s.user && !s.thumbUrl).forEach(async s => { s.thumbUrl = await customUrl(s); renderStyleGrid(); });
  }
  function updateThumb() {
    const next = S.styles[(S.styles.findIndex(s => s.id === S.style) + 1) % S.styles.length];
    $('#layersThumb').style.background = next.custom ? `#333 url('${next.thumbUrl || next.image || ''}') center/cover` : next.thumb;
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
        <div class="btn-row"><button class="btn">${t('save')}</button><button type="button" class="btn ghost" data-act="download-template">${t('layoutTpl').replace(/^\S+\s/, '')}</button></div>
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
    const colorOf = c => S.data.domains.find(d => d.category.includes(c))?.color || '#888';
    $('#chips').innerHTML = Object.entries(cats).map(([k, v]) => `<button class="chip ${S.filter === k ? 'on' : ''}" data-cat="${k}"><i style="background:${colorOf(k)}"></i>${esc(v)} <small>${count(k)}</small></button>`).join('');
  }
  function renderIssues() {
    const nums = [...new Set((S.data.events || []).map(e => e.issue))].sort((a, b) => a - b);
    $('#issues').innerHTML = `<button class="issue all ${S.issue === 0 ? 'on' : ''}" data-issue="0">${t('all')}</button>` + nums.map(n => `<button class="issue ${S.issue === n ? 'on' : ''}" data-issue="${n}" title="${t('issue')} #${n}">#${n}</button>`).join('');
  }
  function renderDrawer() {
    $('#mapChoices').innerHTML = MAPS.map(m => `<button class="map-choice ${m.id === S.mapId ? 'on' : ''}" data-map="${m.id}">
      <span class="mc-thumb" style="background:${m.id === 'bw2015' ? 'linear-gradient(135deg,#3f7a45,#5fbf3a 40%,#9a9a9a 41% 47%,#4d5a3e 48%)' : m.id === 'bwmcu' ? 'linear-gradient(135deg,#0f2f1d,#2b7a4b 60%,#d4af37)' : 'linear-gradient(135deg,#2f6fb0,#7a4fa3 50%,#b5652e)'}"></span>
      <span><b>${esc(m.title)}</b><small>${esc(loc(m.desc))}</small></span></button>`).join('');
    $('#langChoices').innerHTML = Object.entries(LANGS).map(([k, v]) => `<a class="lang-choice ${k === lang ? 'on' : ''}" href="${v.path}${location.hash}" hreflang="${k}" data-lang="${k}">${v.short} · ${v.label}</a>`).join('');
  }

  // ---------- emblem domain (bukan gambar karakter) ----------
  const GLYPH = {
    city: '<path d="M-22 18V-6h10v-10h8v-8h8v8h8v10h10v24z"/>', mountain: '<path d="M-26 18 -8 -14l8 12 8-20 20 40z"/>',
    forest: '<path d="M-14 18v-8h-10l14-18h-8l12-16 12 16h-8l14 18H6v8z"/>', jungle: '<path d="M0 18v-16M0 2C-18-4-22-16-24-22 -10-20-2-12 0 2zm0 0C18-4 22-16 24-22 10-20 2-12 0 2z"/>',
    desert: '<path d="M-26 14c10-10 18-10 26 0 8-10 16-10 26 0v6h-52z M8-20a8 8 0 1 0 .1 0z"/>', plains: '<path d="M-26 16h52M-20 8h40M-14 0h28M0-24v24M-8-14 0-24 8-14"/>',
    toxic: '<path d="M0-22a8 8 0 1 1-.1 0zM-16 4a8 8 0 1 1-.1 0zM16 4a8 8 0 1 1-.1 0z"/>', tech: '<path d="M-18-18h36v36h-36zM-8-8h16v16h-16z"/>',
    wasteland: '<path d="M-24 16 -14-4-6 8 2-12 10 4 24-14"/>', dead: '<path d="M-14-18h28v22h-28zM-7-8a3 3 0 1 0 .1 0zM7-8a3 3 0 1 0 .1 0zM-8 4v12h16V4"/>',
    magic: '<path d="M0-24 6-6 24-6 10 4 16 22 0 12-16 22-10 4-24-6-6-6z"/>', island: '<path d="M-26 14c8-6 44-6 52 0M-4 10C-2-6 2-14 8-20"/>',
    wall: '<path d="M-26-10h52v28h-52zM-26 0h52M-26 10h52M-13-10v10M13-10v10M0 0v10"/>'
  };
  function emblem(d) {
    const c = d.color, g = GLYPH[d.biome] || GLYPH.city, stroke = ['plains', 'wasteland', 'tech', 'wall', 'jungle', 'island'].includes(d.biome);
    return `<svg viewBox="0 0 420 190" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="eg-${esc(d.id || 'x')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="#0b0f0d"/></linearGradient></defs>
      <rect width="420" height="190" fill="url(#eg-${esc(d.id || 'x')})"/>
      <g opacity=".14" stroke="#fff" stroke-width="2">${Array.from({ length: 12 }, (_, i) => `<line x1="330" y1="60" x2="${330 + Math.cos(i / 12 * 6.283) * 400}" y2="${60 + Math.sin(i / 12 * 6.283) * 400}"/>`).join('')}</g>
      <g transform="translate(330 70)"><path d="M0-52 44-36v30c0 30-20 48-44 58-24-10-44-28-44-58v-30z" fill="${c}" stroke="#d4af37" stroke-width="4"/>
      <g transform="scale(1.15)" fill="${stroke ? 'none' : '#fff'}" stroke="#fff" stroke-width="${stroke ? 3 : 0}" stroke-linecap="round" stroke-linejoin="round">${g}</g></g></svg>`;
  }

  // ---------- panel ----------
  function openPanel(html) {
    $('#panelBody').innerHTML = html; $('#panel').hidden = false; $('#panelBody').scrollTop = 0;
    document.body.classList.add('panel-open'); globe.setOffset(...panelOffset());
  }
  function closePanel() {
    $('#panel').hidden = true; document.body.classList.remove('panel-open'); globe.setOffset(0, 0);
    if (S.selected) { const d = domById(S.selected); S.selected = null; d && S.polys[d.id]?.setStyle(domainStyle(d)); }
    if (globe.active) globe.setOverlay(globeOverlay());
    history.replaceState(null, '', `#${S.mapId}`);
  }
  function flyToBounds(bounds, maxZoom = 1.5) {
    if (globe.active) { const c = bounds.getCenter(); return globe.focus(c.lng, c.lat, 1.3); }
    const dx = nearShift(bounds.getCenter().lng); if (dx) bounds = L.latLngBounds([bounds.getSouth(), bounds.getWest() + dx], [bounds.getNorth(), bounds.getEast() + dx]);
    const mobile = innerWidth < 900, l = innerWidth >= 900 && !$('#panel').hidden ? 440 : 20;
    map.flyToBounds(bounds, { paddingTopLeft: mobile ? [20, 120] : [l, 90], paddingBottomRight: mobile ? [20, innerHeight * 0.62 + 10] : [40, 90], maxZoom, duration: 0.8 });
  }
  function flyToPoint(p, z) {
    if (globe.active) return globe.focus(p[0], p[1], 1.4);
    const zoom = z ?? Math.max(map.getZoom(), 1.25);
    p = [p[0] + nearShift(p[0]), p[1]];
    const pt = map.project(ll(p), zoom);
    if (innerWidth >= 900 && !$('#panel').hidden) pt.x -= 210; else if (innerWidth < 900 && !$('#panel').hidden) pt.y += innerHeight * 0.28;
    map.flyTo(map.unproject(pt, zoom), zoom, { duration: 0.8 });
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
    return `<ul class="link-list">${links.map(l => `<li>🔗 <a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`).join('')}</ul>`;
  }
  function galleryHtml(kind, id) {
    const imgs = store.get(uKey(`gallery:${kind}:${id}`), []);
    return `<div class="p-section"><h3>${t('myGallery')}</h3><p class="muted">${t('galleryHint')}</p>
      <div class="gallery">${imgs.map((u, i) => `<figure><img src="${esc(safeUrl(u))}" alt="" loading="lazy" data-full="${esc(safeUrl(u))}"><button data-delimg="${i}" data-kind="${kind}" data-id="${id}" aria-label="${t('del')}">✕</button></figure>`).join('')}</div>
      <form class="form" data-addimg data-kind="${kind}" data-id="${id}" style="margin-top:8px;grid-template-columns:1fr auto"><input type="url" name="url" placeholder="https://…/image.jpg" required><button class="btn">${t('add')}</button></form>
      <h3 style="margin-top:14px">${t('myNotes')}</h3><textarea class="note-area" data-note="${kind}:${id}" placeholder="${t('notesPh')}">${esc(store.get(uKey(`note:${kind}:${id}`), ''))}</textarea></div>`;
  }
  const verifyBadge = x => x.verify ? `<span class="badge warn" title="${t('verifyTip')}">${t('verify')}</span>` : '';
  const scenesOf = ev => S.shared.scenes[S.mapId]?.[ev.id] || [];
  function sceneStrip(ev, compact) {
    const sc = scenesOf(ev); if (!sc.length) return '';
    return `<div class="scene-strip ${compact ? 'compact' : ''}">${sc.map((s, i) => `<div class="scene">${slot('scenes', `${ev.id}-${i + 1}`, loc(s.need), { alt: loc(s.cap) })}<p class="scene-cap"><span>${t('issue')} #${ev.issue}</span>${esc(loc(s.cap))}</p></div>`).join('')}</div>`;
  }

  function selectDomain(id, opts = {}) {
    id = domById(id) ? id : LEGACY[id] || id;
    const d = domById(id); if (!d) return;
    if (S.selected && S.selected !== id) { const p = domById(S.selected); S.polys[p.id]?.setStyle(domainStyle(p)); }
    S.selected = id; S.polys[id]?.setStyle(domainStyle(d, 'sel')); S.polys[id]?.bringToFront();
    const g = S.geo.domains[id];
    const neighbors = [...(S.adj[id] || [])].map(domById).filter(Boolean);
    const lms = (S.data.landmarks || []).filter(l => l.domain === id);
    const evs = (S.data.events || []).filter(e => e.loc === id || lmById(e.loc)?.domain === id);
    const saved = store.get(uKey('saved'), []).includes(id);
    const dImg = images('domains', id)[0];
    const areaKm = Math.round(g.area * (kmU() * latCos(g.label[1])) ** 2 / 1000) * 1000;
    openPanel(`
      <div class="hero"><div class="art">${emblem(d)}</div>${dImg ? `<div class="hero-img" style="background-image:url('${esc(dImg)}')"></div>` : ''}
        <div class="hero-text"><h1>${esc(d.name)}</h1><p>${esc(d.origin)}</p></div></div>
      <div class="badges">${d.category.map(c => `<span class="badge">${esc(S.data.categories[c])}</span>`).join('')}${verifyBadge(d)}</div>
      <div class="actions">
        <button class="action" data-act="route-to" data-id="${id}"><span>➜</span>${t('rRoute')}</button>
        <button class="action ${saved ? 'on' : ''}" data-act="save" data-id="${id}"><span>${saved ? '★' : '☆'}</span>${saved ? t('rSaved') : t('rSave')}</button>
        <button class="action" data-act="zoom" data-id="${id}"><span>⤢</span>${t('rZoom')}</button>
        <button class="action" data-act="share" data-id="${id}"><span>⇪</span>${t('rShare')}</button>
      </div>
      <div class="rows">
        ${d.no ? `<div class="row"><span class="ri">🗺️</span><div>${t('officialNo', d.no)}<small>Secret Wars #2</small></div></div>` : ''}
        <div class="row"><span class="ri">👑</span><div>${esc(d.ruler)}<small>${t('ruler')}</small></div></div>
        ${d.series.map(s => `<div class="row"><span class="ri">📚</span><div>${esc(s.title)}<small>${esc(s.creators)}</small></div></div>`).join('')}
        <div class="row"><span class="ri">📐</span><div>± ${fmt(areaKm)} km²<small>${t('area')} · Grid ${gridRef(...g.label)}</small></div></div>
        ${neighbors.length ? `<div class="row"><span class="ri">🧭</span><div>${neighbors.map(n => `<a href="#" data-goto="${n.id}">${esc(n.name)}</a>`).join(', ')}<small>${t('borders')}</small></div></div>` : `<div class="row"><span class="ri">🌊</span><div>${t('separatedBySea')}<small>${t('island')}</small></div></div>`}
      </div>
      <div class="p-section"><h3>${t('about')}</h3><p>${esc(d.desc)}</p></div>
      ${evs.some(e => scenesOf(e).length) ? `<div class="p-section"><h3>${t('scenes')}</h3>${evs.map(e => sceneStrip(e, true)).join('')}</div>` : ''}
      ${S.places.some(p => p.dom === id) ? `<div class="p-section"><h3>${t('places')}</h3><div class="chars">${S.places.filter(p => p.dom === id).map(p => `<button class="place-chip" data-place="${S.places.indexOf(p)}">${esc(p.name)}</button>`).join('')}</div></div>` : ''}
      ${d.characters.length ? `<div class="p-section"><h3>${t('characters')}</h3>${charChips(d.characters)}</div>` : ''}
      <div class="p-section"><h3>${t('artDesc')}</h3>${dImg ? '' : slot('domains', id, `${d.name} — ${d.series[0].title}`, { cls: 'wide', wiki: wikiPage(d) })}<p style="margin-top:8px">${esc(d.art)}</p></div>
      ${lms.length ? `<div class="p-section flush"><h3>${t('landmarks')}</h3>${lms.map(l => `<button class="list-btn" data-lm="${l.id}"><span class="num dark">${LM_ICON[l.icon] || '📍'}</span><span><b>${esc(l.name)}</b><small>${esc(l.desc.slice(0, 80))}…</small></span></button>`).join('')}</div>` : ''}
      ${evs.length ? `<div class="p-section flush"><h3>${t('happenedHere')}</h3>${evs.map(e => `<button class="list-btn" data-ev="${e.id}"><span class="num">${e.issue}</span><span><b>${esc(e.title)}</b><small>${t('issue')} #${e.issue}</small></span></button>`).join('')}</div>` : ''}
      ${galleryHtml('domain', id)}
      <div class="p-section"><h3>${t('refs')}</h3>${refList(`${d.name} Battleworld`, [...(d.wiki ? [{ label: `Marvel Database: ${d.name}`, url: wikiPage(d) }] : []), ...d.series].filter(s => s.url || s.title.includes('(')).map(s => s.url ? s : ({ label: `Fandom: ${s.title}`, url: fandom(s.title.replace(/#.*/, '').trim()) })))}</div>`);
    history.replaceState(null, '', `#${S.mapId}/${id}`);
    if (globe.active) globe.setOverlay(globeOverlay());
    if (opts.fly !== false) flyToBounds(S.polys[id].getBounds());
  }

  function selectLandmark(id) {
    const lm = lmById(id); if (!lm) return;
    if (S.selected) { const p = domById(S.selected); S.selected = null; S.polys[p.id]?.setStyle(domainStyle(p)); }
    const d = lm.domain && domById(lm.domain);
    const evs = (S.data.events || []).filter(e => e.loc === id);
    const img = images('landmarks', id)[0];
    openPanel(`
      <div class="hero"><div class="art">${emblem({ id: 'lm-' + id, name: lm.name, color: d ? d.color : '#1f2a24', biome: lm.icon === 'mountain' ? 'mountain' : lm.icon === 'sun' ? 'magic' : 'city' })}</div>${img ? `<div class="hero-img" style="background-image:url('${esc(img)}')"></div>` : ''}
        <div class="hero-text"><h1>${LM_ICON[lm.icon] || ''} ${esc(lm.name)}</h1><p>${d ? t('landmarkIn', esc(d.name)) : t('landmarkBW')}</p></div></div>
      <div class="badges"><span class="badge">${t('landmark')}</span>${verifyBadge(lm)}</div>
      <div class="actions">${d ? `<button class="action" data-goto-btn="${d.id}"><span>🗺️</span>${t('rDomain')}</button>` : ''}<button class="action" data-act="share-lm" data-id="${id}"><span>⇪</span>${t('rShare')}</button></div>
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
    S.issue = ev.issue; renderIssues(); filterEvents();
    openPanel(`
      <div class="p-section pt">
        <span class="pop-issue">${esc(S.data.title)} · ${t('issue').toUpperCase()} #${ev.issue}</span>
        <h2 class="ev-title">${esc(ev.title)}</h2><p>${esc(ev.desc)}</p>
        <div class="badges" style="padding:10px 0 0">${verifyBadge(ev)}</div></div>
      ${scenesOf(ev).length ? `<div class="p-section"><h3>${t('scenes')}</h3>${sceneStrip(ev)}</div>` : ''}
      <div class="rows"><div class="row"><span class="ri">📍</span><div>${lm ? `<a href="#" data-lm-link="${lm.id}">${esc(lm.name)}</a>` : d ? `<a href="#" data-goto="${d.id}">${esc(d.name)}</a>` : t('outside')}<small>${t('location')}</small></div></div></div>
      <div class="p-section flush"><h3>${t('allIssues')}</h3>${S.data.events.map(e => `<button class="list-btn ${e === ev ? 'cur' : ''}" data-ev="${e.id}"><span class="num">${e.issue}</span><span><b>${esc(e.title)}</b><small>${esc(e.desc.slice(0, 70))}…</small></span></button>`).join('')}</div>
      ${galleryHtml('event', ev.id)}
      <div class="p-section"><h3>${t('refs')}</h3>${refList(`${S.data.id === 'bw2015' ? 'Secret Wars Vol 1' : 'Marvel Super Heroes Secret Wars Vol 1'} ${ev.issue}`)}</div>`);
    if (p) flyToPoint(p, 0.4); else fitAll();
  }

  function charAppearances(id) {
    const inDom = S.data.domains.filter(d => d.characters.includes(id));
    const inLm = (S.data.landmarks || []).filter(l => (l.characters || []).includes(id));
    return { inDom, inLm };
  }
  function showCharacter(id) {
    const c = S.data.characters[id]; if (!c) return;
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
        ${inDom.map(d => `<button class="list-btn" data-goto="${d.id}"><span class="num" style="background:${d.color}">🗺️</span><span><b>${esc(d.name)}</b><small>${t('domainKind')}</small></span></button>`).join('')}
        ${inLm.map(l => `<button class="list-btn" data-lm="${l.id}"><span class="num dark">${LM_ICON[l.icon] || '📍'}</span><span><b>${esc(l.name)}</b><small>${t('landmark')}</small></span></button>`).join('')}</div>` : ''}
      ${galleryHtml('char', id)}
      <div class="p-section"><h3>${t('refs')}</h3>${refList(c.real.split(',')[0])}</div>`);
    if (inDom.length) { const b = L.latLngBounds([]); inDom.forEach(d => b.extend(S.polys[d.id].getBounds())); flyToBounds(b); }
  }

  // ---------- pins ----------
  function addPinAt(latlng) {
    setEdit(false);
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
    const p = getPins().find(x => x.id === id); if (!p) return closePanel();
    const inDom = domainAt(p.at);
    openPanel(`<div class="hero" style="height:${p.img ? 190 : 110}px;background:#4c1d95">${p.img ? `<div class="hero-img" style="background-image:url('${esc(p.img)}')"></div>` : ''}<div class="hero-text"><h1>${esc(p.emoji)} ${esc(p.name)}</h1><p>${t('myPin')}${inDom ? ` · ${esc(inDom.name)}` : ''}</p></div></div>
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
    if (on && globe.active) exitGlobe();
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
    if (S.selected) { const p = domById(S.selected); S.selected = null; S.polys[p.id]?.setStyle(domainStyle(p)); }
    const opts = sel => S.data.domains.filter(d => S.geo.domains[d.id]).sort((x, y) => x.name.localeCompare(y.name)).map(d => `<option value="${d.id}" ${d.id === sel ? 'selected' : ''}>${esc(d.name)}</option>`).join('');
    openPanel(`<div class="p-section pt"><h3>${t('directions')}</h3><form class="form" id="routeForm">
        <label class="muted">${t('from')}</label><select name="from">${opts(from || S.data.domains[0].id)}</select>
        <label class="muted">${t('to')}</label><select name="to">${opts(to || S.data.domains[S.data.domains.length - 1].id)}</select>
        <div class="modes">${MODES.map(m => `<button type="button" class="mode ${m.id === S.routeMode ? 'on' : ''}" data-mode="${m.id}">${m.icon} ${t(m.key)}</button>`).join('')}</div>
        <div class="btn-row"><button class="btn">${t('findRoute')}</button><button type="button" class="btn ghost" data-act="swap">${t('swap')}</button></div></form></div><div id="routeOut"></div>`);
    $('#routeForm').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); computeRoute(f.get('from'), f.get('to')); };
    if (from && to) computeRoute(from, to);
  }
  function computeRoute(a, b) {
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
      <div class="muted">${mode.icon} ${t(mode.key)} · ${t('via', path.length - 2)}</div>
      ${crossesShield ? `<div class="warn-box">${t('shieldWarn')}</div>` : ''}${danger.length ? `<div class="warn-box">${t('danger', danger.map(id => esc(domById(id).name)).join(', '))}</div>` : ''}</div>
      <ol class="route-steps">${path.map((id, i) => { const d = domById(id), r = d.ruler.split('(')[0].trim(); return `<li><span class="dot" style="background:${d.color}"></span><div><a href="#" data-goto="${id}"><b>${esc(d.name)}</b></a><div class="muted">${i === 0 ? t('depart') : i === path.length - 1 ? t('arrive') : `${t('pass')}${r !== '—' ? ' · ' + esc(r) : ''}`}</div></div></li>`; }).join('')}</ol>`;
  }
  function drawRoute(r, fly = true) {
    groups.route.clearLayers(); S.routeLayer = null; if (!r) return;
    // titik berurutan diambil lewat sisi terdekat (boleh melintasi tepi peta), lalu digambar di tiap salinan dunia
    const xy = []; for (const id of r.path) { const p = [...S.geo.domains[id].label], q = xy[xy.length - 1]; if (q) p[0] += Math.round((q[0] - p[0]) / S.world.P) * S.world.P; xy.push(p); }
    const base = xy.map(ll);
    for (const dx of offs()) { const pts = base.map(([y, x]) => [y, x + dx]);
    L.polyline(pts, { pane: 'route', color: S.style === 'political' ? '#fff' : '#0b2a5b', weight: 9, opacity: .9, lineJoin: 'round', interactive: false }).addTo(groups.route);
    S.routeLayer = L.polyline(pts, { pane: 'route', color: '#4c8df6', weight: 5, lineJoin: 'round', dashArray: S.routeMode === 'walk' ? '1 9' : null, lineCap: 'round', interactive: false }).addTo(groups.route);
    L.circleMarker(pts[0], { pane: 'route', radius: 7, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1 }).addTo(groups.route);
    L.circleMarker(pts[pts.length - 1], { pane: 'route', radius: 8, color: '#fff', weight: 3, fillColor: '#d93025', fillOpacity: 1 }).addTo(groups.route); }
    if (fly) flyToBounds(L.latLngBounds(base).pad(0.15));
  }
  function clearRoute() { S.route = null; groups.route.clearLayers(); S.routeLayer = null; }

  // ---------- story playback ----------
  function playStory() {
    if (S.playing) return stopPlay();
    const evs = S.data.events; let i = S.issue ? Math.max(0, evs.findIndex(e => e.issue === S.issue)) : 0;
    $('#playBtn').classList.add('on'); $('#playBtn').textContent = '■';
    const step = () => { if (i >= evs.length) return stopPlay(); showEvent(evs[i++]); S.playing = setTimeout(step, 6000); };
    S.playing = 1; step();
  }
  function stopPlay() { clearTimeout(S.playing); S.playing = null; $('#playBtn').classList.remove('on'); $('#playBtn').textContent = '▶'; }

  // ---------- search ----------
  function searchIndex() {
    const out = [];
    for (const d of S.data.domains) out.push({ t: 'domain', id: d.id, name: d.name, sub: `${t('domainKind')} · ${d.ruler}`, ico: '🗺️', hay: `${d.name} ${d.ruler} ${d.origin} ${d.series.map(s => s.title).join(' ')}` });
    for (const l of S.data.landmarks || []) out.push({ t: 'lm', id: l.id, name: l.name, sub: t('landmark'), ico: LM_ICON[l.icon] || '📍', hay: `${l.name} ${l.desc}` });
    S.places.forEach((p, i) => out.push({ t: 'place', id: i, name: p.name, sub: `${t('placeKind')} · ${domById(p.dom)?.name || ''}`, ico: '📍', hay: p.name }));
    for (const [id, c] of Object.entries(S.data.characters)) out.push({ t: 'char', id, name: c.name, sub: `${t('charKind')} · ${c.real}`, ico: '🦸', hay: `${c.name} ${c.real}` });
    for (const p of getPins()) out.push({ t: 'pin', id: p.id, name: p.name, sub: t('pinKind'), ico: p.emoji, hay: `${p.name} ${p.desc}` });
    for (const e of S.data.events || []) out.push({ t: 'ev', id: e.id, name: `#${e.issue} ${e.title}`, sub: t('eventKind'), ico: '📖', hay: `${e.title} ${t('issue')} ${e.issue} #${e.issue}` });
    for (const term of S.shared.glossary.terms.filter(x => x.map === 'both' || x.map === S.mapId)) out.push({ t: 'term', id: term.id, name: loc(term.term), sub: t('termKind'), ico: '📚', hay: `${loc(term.term)} ${loc(term.def)}` });
    return out;
  }
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let results = [], cursor = 0;
  function runSearch(q) {
    const box = $('#searchResults'); q = norm(q.trim()); if (!q) { box.hidden = true; return; }
    results = searchIndex().map(r => { const n = norm(r.name), h = norm(r.hay); return { ...r, s: n.startsWith(q) ? 3 : n.includes(q) ? 2 : h.includes(q) ? 1 : 0 }; })
      .filter(r => r.s).sort((a, b) => b.s - a.s || a.name.localeCompare(b.name)).slice(0, 9);
    cursor = 0;
    box.innerHTML = results.length ? results.map((r, i) => `<li role="option" data-i="${i}" aria-selected="${i === 0}"><span class="ico">${r.ico}</span><span><b>${esc(r.name)}</b><small>${esc(r.sub)}</small></span></li>`).join('') : `<li><span class="muted">${t('noResult')}</span></li>`;
    box.hidden = false;
  }
  function goPlace(i) { const p = S.places[i]; if (!p) return; selectDomain(p.dom, { fly: false }); flyToPoint(p.at, Math.max(map.getZoom(), p.tier === 1 ? 2 : 2.4)); }
  function pick(r) {
    if (!r) return; $('#searchResults').hidden = true; $('#search').value = r.name; $('#search').blur();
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
          ${c.roles.map(r => `<div class="g-role"><span class="badge">${esc(r.mapTitle)}</span> ${esc(r.desc)}${r.where.length ? `<div class="g-links">${r.where.map(w => `<button class="link" data-g-open="${r.map}|${w.id}">📍 ${esc(w.name)}</button>`).join('')}</div>` : ''}</div>`).join('')}
          ${verifyBadge(c)}</div></article>`; }).join('') || `<p class="muted">${t('noResult')}</p>`}</div>`;
    } else if (G.tab === 'images') {
      const all = imageSlots().filter(s => inMap(s.maps));
      const list = all.filter(s => (!G.missingOnly || !s.filled) && (!q || norm(`${s.title} ${s.need} ${s.id}`).includes(q)));
      const filled = all.filter(s => s.filled).length;
      body = `<div class="g-imgbar"><b>${t('gFilled', filled, all.length)}</b><div class="meter"><i style="width:${all.length ? filled / all.length * 100 : 0}%"></i></div>
        <label class="check"><input type="checkbox" id="gMissing" ${G.missingOnly ? 'checked' : ''}> ⬜ ${t('imgMissing')}</label><button class="btn ghost" data-act="copy-list">${t('ilCopy')}</button></div>
        <p class="muted" style="margin:0 0 12px">${t('ilHint')}</p>` +
        ['sGroupChar', 'sGroupDomain', 'sGroupLandmark', 'sGroupScene'].map(grp => { const items = list.filter(s => s.g === grp); if (!items.length) return '';
          return `<h3 class="g-h">${t(grp)} <small>${items.filter(s => s.filled).length}/${items.length}</small></h3><div class="g-grid imgs">${items.map(s => `<article class="g-img">${slot(s.kind, s.id, s.need, { alt: s.title })}<div><b>${esc(s.title)}</b>${s.cap ? `<small>${esc(s.cap)}</small>` : ''}</div></article>`).join('')}</div>`; }).join('');
    } else {
      const list = S.shared.glossary.terms.filter(x => (G.map === 'all' || x.map === 'both' || x.map === G.map) && (!q || norm(`${loc(x.term)} ${loc(x.def)}`).includes(q)));
      body = `<dl class="g-terms">${list.map(x => `<div class="${G.focus === x.id ? 'focus' : ''}" id="g-${x.id}"><dt>${esc(loc(x.term))} <span class="badge">${x.map === 'both' ? 'Battleworld' : MAPS.find(m => m.id === x.map).title}</span></dt><dd>${esc(loc(x.def))}</dd></div>`).join('')}</dl>`;
    }
    $('#glossaryBody').innerHTML = `
      <header class="g-head"><h2>📚 ${t('gTitle')}</h2>
        <nav class="g-tabs">${tabs.map(([k, v]) => `<button class="${G.tab === k ? 'on' : ''}" data-g-tab="${k}">${v}</button>`).join('')}</nav>
        <div class="g-tools"><input type="search" id="gSearch" placeholder="${t('gSearch')}" value="${esc(G.q)}">
          <select id="gMap"><option value="all">${t('gAllMaps')}</option>${MAPS.map(m => `<option value="${m.id}" ${G.map === m.id ? 'selected' : ''}>${m.title}</option>`).join('')}</select></div>
        <button class="icon-btn g-close" data-act="close-glossary" aria-label="✕">✕</button></header>
      <div class="g-content">${body}</div>
      <p class="g-note muted">${esc(loc(S.shared.glossary.note))}</p>`;
    $('#gSearch').oninput = e => { G.q = e.target.value; const pos = e.target.selectionStart; renderGlossary(); const el = $('#gSearch'); el.focus(); el.setSelectionRange(pos, pos); };
    $('#gMap').onchange = e => { G.map = e.target.value; renderGlossary(); };
    const gm = $('#gMissing'); if (gm) gm.onchange = e => { G.missingOnly = e.target.checked; renderGlossary(); };
    if (G.focus) setTimeout(() => document.getElementById('g-' + G.focus)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
  }
  function copyImageList() {
    const lines = imageSlots().filter(s => !s.filled).map(s => `images/${s.kind}/${s.id}.jpg\t${s.need}`);
    navigator.clipboard?.writeText(lines.join('\n')).then(() => toast(`✓ ${lines.length}`), () => toast(`${lines.length}`));
  }

  // ---------- drawer ----------
  function openDrawer(on) { $('#drawer').hidden = !on; $('#drawerScrim').hidden = !on; }
  function drawerAction(a) {
    openDrawer(false);
    if (a === 'saved') {
      const ids = store.get(uKey('saved'), []);
      openPanel(`<div class="p-section pt"><h3>${t('savedTitle')} · ${esc(S.data.title)}</h3>${ids.length ? '' : `<p class="muted">${t('savedEmpty')}</p>`}</div>
        ${ids.map(domById).filter(Boolean).map(d => `<button class="list-btn" data-goto="${d.id}"><span class="num" style="background:${d.color}">★</span><span><b>${esc(d.name)}</b><small>${esc(d.ruler)}</small></span></button>`).join('')}`);
    } else if (a === 'pins') {
      openPanel(`<div class="p-section pt"><h3>${t('pinsTitle')} · ${esc(S.data.title)}</h3><p class="muted">${t('pinsHint')}</p></div>
        ${getPins().map(p => `<button class="list-btn" data-pin="${p.id}"><span class="num" style="background:#7c3aed">${esc(p.emoji)}</span><span><b>${esc(p.name)}</b><small>${esc((p.desc || '').slice(0, 60))}</small></span></button>`).join('')}`);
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
        <div class="p-section"><h3>${t('refSources')}</h3><ul class="link-list">${S.data.sources.map(s => `<li>🔗 <a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul></div>
        <div class="p-section"><h3>${t('notes')}</h3><p class="muted">${t('sourcesNote')}</p></div>`);
    } else if (a === 'help') {
      openPanel(`<div class="p-section pt"><h3>${t('howTo')}</h3><ul class="help-list">${t('helpList').map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`);
    }
  }

  // ---------- wiring ----------
  map.on('zoomend', updateLabelScale);
  map.on('moveend zoomend', renderPlaces);
  map.on('zoomend moveend', updateScaleBar);
  map.on('mousemove', e => { const p = [wrapX(e.latlng.lng), e.latlng.lat]; const d = p[0] >= 0 && p[0] <= 1000 && p[1] >= 0 && p[1] <= 1000 ? domainAt(p) : null; $('#coords').textContent = `${coordText(p)} · ${gridRef(...p)}${d ? ' · ' + d.name : ''}`; });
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
    $('#scaleBar').innerHTML = `<svg width="${W + 56}" height="30" viewBox="-12 0 ${W + 56} 30" role="img" aria-label="${fmt(step * 5)} km">
      ${[0, 1, 2, 3, 4].map(i => `<rect x="${i * w}" y="19" width="${w}" height="5" class="${i % 2 ? 'b' : 'a'}"/>`).join('')}<path d="${[0, 1, 2, 3, 4, 5].map(i => `M${i * w} 15v9`).join('')}M0 24h${W}"/>
      ${[0, 1, 2, 3, 4, 5].map(i => W < 130 && i % 5 && i !== 5 ? '' : `<text x="${i * w}" y="11" text-anchor="${i === 5 ? 'start' : 'middle'}" ${i === 5 ? 'dx="-9"' : ''}>${fmt(step * i)}${i === 5 ? ' km' : ''}</text>`).join('')}</svg>`;
  }

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-goto],[data-goto-btn],[data-place],[data-lm],[data-lm-link],[data-ev],[data-char],[data-pin],[data-act],[data-cat],[data-issue],[data-style],[data-map],[data-action],[data-mode],[data-delimg],[data-g-tab],[data-g-open],.gallery img,.slot.filled img');
    if (!el) return; const ds = el.dataset;
    if (el.matches('.gallery img, .slot.filled img')) { const lb = Object.assign(document.createElement('div'), { className: 'lightbox' }); lb.innerHTML = `<img src="${esc(ds.full || el.src)}" alt="">`; lb.onclick = () => lb.remove(); document.body.append(lb); return; }
    if (ds.gTab) { G.tab = ds.gTab; G.focus = null; return renderGlossary(); }
    if (ds.gOpen) { const [m, id] = ds.gOpen.split('|'); closeGlossary(); if (m !== S.mapId) loadMap(m).then(() => selectDomain(id)); else selectDomain(id); return; }
    if (ds.goto) { e.preventDefault(); return selectDomain(ds.goto); }
    if (ds.gotoBtn) return selectDomain(ds.gotoBtn);
    if (ds.place) return goPlace(+ds.place);
    if (ds.lm || ds.lmLink) { e.preventDefault(); return selectLandmark(ds.lm || ds.lmLink); }
    if (ds.ev) return showEvent(ds.ev);
    if (ds.char) return showCharacter(ds.char);
    if (ds.pin) return showPin(ds.pin);
    if (ds.cat) { S.filter = S.filter === ds.cat ? null : ds.cat; renderChips(); restyleDomains(); refreshLabelDim();
      if (S.filter) { const b = L.latLngBounds([]); S.data.domains.filter(d => d.category.includes(S.filter)).forEach(d => S.polys[d.id] && b.extend(S.polys[d.id].getBounds())); flyToBounds(b); } return; }
    if (ds.issue !== undefined) { stopPlay(); S.issue = +ds.issue; renderIssues(); filterEvents(); if (S.issue) { const ev = S.data.events.find(x => x.issue === S.issue); ev && showEvent(ev); } else { closePanel(); fitAll(); } return; }
    if (ds.style) { applyStyle(ds.style); return; }
    if (ds.map) { openDrawer(false); if (ds.map !== S.mapId && (!MAPS.find(m => m.id === ds.map).spoiler || confirm(t('spoilerQ')))) loadMap(ds.map); return; }
    if (ds.action) return drawerAction(ds.action);
    if (ds.mode) { S.routeMode = ds.mode; document.querySelectorAll('.mode').forEach(m => m.classList.toggle('on', m.dataset.mode === ds.mode)); if (S.route) { drawRoute(S.route); renderRouteOut(); } return; }
    if (ds.delimg !== undefined) { const k = uKey(`gallery:${ds.kind}:${ds.id}`); const arr = store.get(k, []); arr.splice(+ds.delimg, 1); store.set(k, arr); reopen(ds.kind, ds.id); return; }
    switch (ds.act) {
      case 'route-to': return routeForm(ds.id === S.data.domains[0].id ? S.data.domains[1].id : S.data.domains[0].id, ds.id);
      case 'save': { const k = uKey('saved'); const a = store.get(k, []); const i = a.indexOf(ds.id); i >= 0 ? a.splice(i, 1) : a.push(ds.id); store.set(k, a); toast(i >= 0 ? t('removedFromSaved') : t('addedToSaved')); return selectDomain(ds.id, { fly: false }); }
      case 'zoom': return flyToBounds(S.polys[ds.id].getBounds(), 2);
      case 'share': case 'share-lm': { const url = `${location.origin}${location.pathname}#${S.mapId}/${ds.act === 'share-lm' ? '@' : ''}${ds.id}`; navigator.clipboard?.writeText(url).then(() => toast(t('linkCopied')), () => toast(url)); return; }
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
    e.preventDefault(); if (confirm(t('removeStyle') + '?')) { idb.del(st.id); S.styles = S.styles.filter(s => s !== st); applyStyle('satellite'); } });

  $('#panelClose').onclick = () => { closePanel(); clearRoute(); };
  $('#menuBtn').onclick = () => openDrawer(true);
  $('#drawerClose').onclick = $('#drawerScrim').onclick = () => openDrawer(false);
  $('#routeBtn').onclick = () => routeForm(S.selected || S.data.domains[0].id, null);
  $('#zoomIn').onclick = () => globe.active ? globe.zoomBy(1.3) : map.zoomIn();
  $('#zoomOut').onclick = () => { if (globe.active) return globe.zoomBy(1 / 1.3); if (S.autoGlobe && map.getZoom() <= map.getMinZoom() + 0.01) return enterGlobe(); map.zoomOut(); };
  $('#homeBtn').onclick = () => { closePanel(); clearRoute(); fitAll(); };
  $('#globeBtn').onclick = () => globe.active ? exitGlobe() : enterGlobe();
  $('#editBtn').onclick = () => setEdit(!S.editMode);
  $('#editCancel').onclick = () => setEdit(false);
  $('#playBtn').onclick = playStory;
  $('#layersBtn').onclick = e => { e.stopPropagation(); $('#layersPop').hidden = !$('#layersPop').hidden; };
  $('#glossary').addEventListener('click', e => { if (e.target.id === 'glossary') closeGlossary(); });
  document.addEventListener('click', e => { if (!e.target.closest('.layers-ctl')) $('#layersPop').hidden = true; if (!e.target.closest('.searchbox')) $('#searchResults').hidden = true; });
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
  sInput.addEventListener('input', () => runSearch(sInput.value));
  sInput.addEventListener('focus', () => sInput.value && runSearch(sInput.value));
  sInput.addEventListener('keydown', e => {
    const items = [...document.querySelectorAll('#searchResults li[data-i]')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cursor = (cursor + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length); items.forEach((li, i) => li.setAttribute('aria-selected', i === cursor)); }
    if (e.key === 'Enter') pick(results[cursor]);
    if (e.key === 'Escape') { $('#searchResults').hidden = true; sInput.blur(); }
  });
  $('#searchResults').addEventListener('mousedown', e => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); pick(results[+li.dataset.i]); } });
  $('#searchBtn').onclick = () => results.length ? pick(results[0]) : sInput.focus();
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) { e.preventDefault(); sInput.focus(); }
    if (e.key === 'Escape' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
      if (!$('#glossary').hidden) closeGlossary(); else if (S.editMode) setEdit(false); else if (!$('#drawer').hidden) openDrawer(false); else closePanel(); }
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
