// Carte interactive d'une page de bike park (scripts/build_park_pages.mjs --map, interrupteur
// PARK_MAP de build_site.py). Sans ce script, la page garde son dessin SVG figé et sa liste.
// Leaflet (site/vendor/leaflet-1.9.4) dessine les trails de /park-data/<id>.json : déplacer, zoomer,
// choisir un trail ou une remontée sur la carte ou dans la liste, filtrer par difficulté.
(() => {
  const box = document.getElementById('map');
  if (!box || !window.L || !box.dataset.src) return;
  const L = window.L;
  const T = JSON.parse(box.dataset.t);
  const tiles = box.dataset.tiles ? JSON.parse(box.dataset.tiles) : null;
  // fond en images d'un autre site (aperçu), ou fond hébergé par Ripida (fichier PMTiles du park)
  const raster = tiles && tiles.url ? tiles : null;
  const pm = tiles && tiles.pm && window.protomapsL ? tiles : null;
  // couleurs du fond Ripida (clés du thème de @protomaps/basemaps) : sombre, peu contrasté, pour
  // que les trails restent devant
  const BASE = (() => {
    const road = '#343841', roadHi = '#444953', edge = '#15171A', tunnel = '#23262C';
    const f = {
      background: '#15171A', earth: '#15171A', park_a: '#18221D', park_b: '#19261F', hospital: '#1A1C20', industrial: '#1A1C20',
      school: '#1A1C20', wood_a: '#17231D', wood_b: '#19271F', pedestrian: '#1C1E22', scrub_a: '#181F1C', scrub_b: '#19211D',
      glacier: '#252A31', sand: '#1E1E1D', beach: '#20201E', aerodrome: '#1A1C20', runway: '#2A2D33', water: '#1B2B3A',
      zoo: '#181F1C', military: '#1A1C20', pier: '#2A2D33', buildings: '#2C3037', railway: '#3A3E46', boundaries: '#3F4550',
      other: '#2A2D34', minor_service: '#2A2D34', minor_a: road, minor_b: road, link: road, major: roadHi, highway: '#525863',
      roads_label_minor: '#6F747D', roads_label_major: '#868B94', ocean_label: '#6C8298', subplace_label: '#7B8089',
      city_label: '#A9AEB6', state_label: '#5A5E66', country_label: '#6F747D', address_label: '#6F747D',
      landcover: { grassland: '#18201C', barren: '#1B1C1D', urban_area: '#1A1C20', farmland: '#181F1B', glacier: '#252A31', scrub: '#181F1C', forest: '#17231D' },
    };
    for (const k of ['other', 'minor', 'link', 'major', 'highway']) {
      f[`tunnel_${k}_casing`] = edge; f[`tunnel_${k}`] = tunnel;
      f[`bridges_${k}_casing`] = edge; f[`bridges_${k}`] = k === 'highway' ? f.highway : k === 'major' ? roadHi : road;
    }
    for (const k of ['minor_service_casing', 'minor_casing', 'link_casing', 'major_casing_late', 'major_casing_early', 'highway_casing_late', 'highway_casing_early']) f[k] = edge;
    for (const k of ['roads_label_minor', 'roads_label_major', 'subplace_label', 'city_label', 'state_label', 'address_label']) f[`${k}_halo`] = '#15171A';
    return f;
  })();
  // noms sur le fond : lacs, villes et villages ; les hameaux seulement de près, en plus discret
  // (les noms de rues et la multitude de lieux-dits couvriraient les trails)
  const baseLabels = (P, lang) => {
    const names = [`name:${lang}`, 'name'];
    const place = (kinds, fill, font, minzoom) => ({
      dataLayer: 'places', minzoom,
      symbolizer: new P.CenteredTextSymbolizer({ labelProps: names, fill, stroke: BASE.city_label_halo, width: 2, lineHeight: 1.4, font }),
      filter: (z, f) => f.props.kind === 'locality' && kinds.includes(f.props.kind_detail),
    });
    return [
      ...P.labelRules(BASE, lang).filter((r) => r.dataLayer === 'water'),
      place(['city', 'town', 'village'], BASE.city_label, '600 13px Barlow, sans-serif', 0),
      place(['hamlet', 'suburb', 'quarter', 'neighbourhood'], BASE.subplace_label, '500 11px Barlow, sans-serif', 15),
    ];
  };
  const COLOR = { green: '#30D158', blue: '#0A84FF', red: '#FF453A', black: '#0B0B0C', double_black: '#0B0B0C' };
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // tracés compactés (« encoded polyline », 5 décimales)
  const dec = (s) => {
    const out = [];
    let i = 0, lat = 0, lon = 0;
    const next = () => {
      let r = 0, sh = 0, b;
      do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32);
      return r & 1 ? ~(r >> 1) : r >> 1;
    };
    while (i < s.length) { lat += next(); lon += next(); out.push([lat / 1e5, lon / 1e5]); }
    return out;
  };

  fetch(box.dataset.src).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).then(start).catch(() => {});

  function start(D) {
    const stage = box.querySelector('.map-stage');
    const view = box.querySelector('.map-view');
    view.textContent = '';
    view.removeAttribute('role');
    view.classList.add('live');
    if (raster && !raster.light) view.classList.add('dark');
    if (pm) view.classList.add('base');
    const light = !!(raster && raster.light);

    const home = L.latLngBounds(D.b);
    const map = L.map(view, {
      zoomControl: false, scrollWheelZoom: false, dragging: !L.Browser.mobile,
      zoomSnap: tiles ? 0.5 : 0.25, zoomDelta: 0.5, maxBoundsViscosity: 0.7,
    });
    map.fitBounds(home);
    if (pm) {
      // le fichier du park ne couvre que ses environs et ses zooms : pas plus loin, pas plus large
      const [s, w, n, e] = pm.b;
      map.setMinZoom(Math.max(pm.z[0] + 0.5, map.getZoom() - 1));
      map.setMaxBounds([[s, w], [n, e]]);
    } else {
      map.setMinZoom(Math.max(1, Math.floor(map.getZoom()) - 2));
      map.setMaxBounds(home.pad(1.5));
    }
    map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    map.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>');
    if (raster) L.tileLayer(raster.url, { maxZoom: raster.max || 19, attribution: raster.attr || '' }).addTo(map);
    if (pm) {
      const P = window.protomapsL;
      // une tuile de zoom z du fichier est dessinée au zoom z + 1 de la carte ; au-delà du dernier, agrandie
      P.leafletLayer({
        url: pm.pm, paintRules: P.paintRules(BASE), labelRules: baseLabels(P, pm.lang || 'en'), backgroundColor: BASE.background,
        maxDataZoom: pm.z[1], minZoom: pm.z[0] + 1, attribution: '<a href="https://protomaps.com">Protomaps</a>',
      }).addTo(map);
    }
    map.setMaxZoom(raster ? raster.max || 19 : pm ? 17 : 18);

    // molette : seulement après un clic dans la carte, sinon elle bloque le défilement de la page
    map.on('click focus', () => map.scrollWheelZoom.enable());
    map.on('mouseout blur', () => map.scrollWheelZoom.disable());

    // ---- lignes ----
    map.createPane('hit').style.zIndex = 450;
    const hitR = L.svg({ pane: 'hit', padding: 0.3 });
    const R = L.svg({ padding: 0.3 });
    const line = (parts, o) => L.polyline(parts, { renderer: R, interactive: false, ...o }).addTo(map);
    if (D.a.length) line(D.a.map(dec), { color: light ? '#7A7F87' : pm ? '#767B84' : '#3A3D44', weight: 2.5, className: 'ln' });
    const items = new Map();
    const add = (key, grade, parts, lines) => {
      const row = document.querySelector(`li[data-k="${key}"]`);
      const name = row ? row.firstElementChild.textContent : '';
      const hit = L.polyline(parts, { renderer: hitR, pane: 'hit', opacity: 0, weight: 22, bubblingMouseEvents: false }).addTo(map);
      const it = { key, g: grade, row, name, bounds: hit.getBounds(), els: lines.map((l) => l.getElement()), hit: hit.getElement() };
      if (name) hit.bindTooltip(name, { sticky: true, direction: 'top', offset: [0, -10], className: 'tip' });
      hit.on('click', () => select(key, false));
      hit.on('mouseover', () => hover(it, true));
      hit.on('mouseout', () => hover(it, false));
      items.set(key, it);
    };
    D.l.forEach((l, i) => {
      const parts = l.p.map(dec);
      add(`l${i}`, 'lift', parts, [line(parts, { color: '#A78BFA', weight: 3, dashArray: '2 7', className: 'ln lift' })]);
    });
    if (D.u.length) line(D.u.map(dec), { color: '#00E5FF', weight: 2.5, opacity: 0.55, className: 'ln' });
    const isDark = (g) => g === 'black' || g === 'double_black';
    // noirs dessinés en dernier, avec un liseré clair (invisibles sur le fond sombre sinon)
    const order = D.t.map((t, i) => [t, i]).sort((a, b) => isDark(a[0].g) - isDark(b[0].g) || b[1] - a[1]);
    for (const [t, i] of order) {
      const parts = t.p.map(dec);
      const lines = [];
      if (isDark(t.g) || light) lines.push(line(parts, { color: isDark(t.g) ? '#C9CDD3' : '#FFFFFF', weight: 6, className: 'ln case' }));
      lines.push(line(parts, { color: t.g ? COLOR[t.g] : '#00E5FF', weight: 3.5, className: 'ln core' }));
      add(`t${i}`, t.g || '', parts, lines);
    }

    // ---- état : un trail choisi, ou un niveau filtré ----
    let sel = null, filter = null;
    const chips = [...box.querySelectorAll('.chip')];
    const pill = document.createElement('div');
    pill.className = 'map-sel';
    pill.hidden = true;
    pill.setAttribute('aria-live', 'polite');
    pill.innerHTML = '<span class="txt"><span class="dot"></span><b></b> <span class="meta"></span></span><button type="button" class="map-all"></button>';
    pill.querySelector('.map-all').textContent = T.all;
    pill.querySelector('.map-all').addEventListener('click', reset);
    stage.appendChild(pill);

    function hover(it, on) { for (const el of it.els) el.classList.toggle('hov', on); }

    function apply() {
      view.classList.toggle('dim', !!sel || filter !== null);
      view.classList.toggle('one', !!sel);
      for (const it of items.values()) {
        // un niveau filtré laisse les remontées visibles : elles disent comment remonter
        const on = sel ? it.key === sel : filter === null || it.g === filter || it.g === 'lift';
        for (const el of it.els) el.classList.toggle('on', on);
        // niveau filtré : les trails pâlis ne prennent plus le clic à ceux qu'on regarde
        it.hit.classList.toggle('off', !sel && !on);
        if (it.row) {
          it.row.classList.toggle('on', it.key === sel);
          it.btn.setAttribute('aria-pressed', it.key === sel ? 'true' : 'false');
        }
      }
      for (const c of chips) c.setAttribute('aria-pressed', (c.dataset.g === '*' ? filter === null : c.dataset.g === filter) ? 'true' : 'false');
      const it = sel && items.get(sel);
      pill.hidden = !it;
      if (it) {
        const dot = pill.querySelector('.dot');
        dot.className = `dot${isDark(it.g) ? ' dark' : ''}`;
        dot.style.setProperty('--c', it.g === 'lift' ? '#A78BFA' : COLOR[it.g] || '#00E5FF');
        pill.querySelector('b').textContent = it.name;
        const v = it.row ? it.row.querySelector('.v') : null;
        pill.querySelector('.meta').textContent = [it.g === 'lift' ? null : T.g[it.g], v && v.textContent].filter(Boolean).join(' · ');
      }
    }

    function fit(b, pad) {
      const o = { paddingTopLeft: [pad, pad + (sel ? 56 : 0)], paddingBottomRight: [pad, pad], maxZoom: 16 };
      if (still) map.fitBounds(b, o); else map.flyToBounds(b, { ...o, duration: 0.6 });
    }

    function select(key, fromList) {
      const it = items.get(key);
      if (!it) return;
      if (sel === key) { sel = null; apply(); return; }
      sel = key;
      if (filter !== null && it.g !== filter) filter = null;
      apply();
      fit(it.bounds, 48);
      if (fromList) {
        const r = stage.getBoundingClientRect();
        if (r.top < 90 || r.bottom > window.innerHeight) stage.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
      }
    }

    function setFilter(g) {
      sel = null;
      filter = g;
      apply();
      let b = null;
      if (g !== null) for (const it of items.values()) if (it.g === g) b = b ? b.extend(it.bounds) : L.latLngBounds(it.bounds.getSouthWest(), it.bounds.getNorthEast());
      fit(b || home, b ? 36 : 0);
    }

    function reset() { sel = null; filter = null; apply(); fit(home, 0); }

    map.on('click', () => { if (sel) { sel = null; apply(); } });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sel) { sel = null; apply(); } });

    // ---- liste : chaque ligne devient un bouton ----
    for (const it of items.values()) {
      if (!it.row) continue;
      const span = it.row.firstElementChild;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pick';
      btn.textContent = it.name;
      btn.setAttribute('aria-label', T.show.replace('{name}', it.name));
      btn.setAttribute('aria-pressed', 'false');
      span.textContent = '';
      span.appendChild(btn);
      it.btn = btn;
      btn.addEventListener('click', () => select(it.key, true));
      btn.addEventListener('focus', () => hover(it, true));
      btn.addEventListener('blur', () => hover(it, false));
      it.row.addEventListener('mouseenter', () => hover(it, true));
      it.row.addEventListener('mouseleave', () => hover(it, false));
    }
    for (const c of chips) c.addEventListener('click', () => setFilter(c.dataset.g === '*' || c.dataset.g === filter ? null : c.dataset.g));
    const bar = box.querySelector('.chips');
    if (bar) bar.hidden = false;

    // ---- boutons de la carte ----
    L.control.zoom({ position: 'topright', zoomInTitle: T.zin, zoomOutTitle: T.zout }).addTo(map);
    const Home = L.Control.extend({
      options: { position: 'topright' },
      onAdd() {
        const div = L.DomUtil.create('div', 'leaflet-bar');
        const a = L.DomUtil.create('a', 'map-home', div);
        a.href = '#';
        a.title = T.all;
        a.setAttribute('role', 'button');
        a.setAttribute('aria-label', T.all);
        a.innerHTML = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        L.DomEvent.disableClickPropagation(div);
        L.DomEvent.on(a, 'click', (e) => { L.DomEvent.preventDefault(e); reset(); });
        return div;
      },
    });
    new Home().addTo(map);

    // au doigt : un doigt fait défiler la page, deux doigts déplacent la carte
    if (!map.dragging.enabled()) {
      const hint = document.createElement('div');
      hint.className = 'map-hint';
      hint.textContent = T.hint;
      hint.setAttribute('aria-hidden', 'true');
      stage.appendChild(hint);
      let timer = 0;
      view.addEventListener('touchmove', (e) => {
        if (e.touches.length !== 1) { hint.classList.remove('show'); return; }
        hint.classList.add('show');
        clearTimeout(timer);
        timer = setTimeout(() => hint.classList.remove('show'), 1100);
      }, { passive: true });
    }

    apply();
    document.documentElement.classList.add('jsmap');
  }
})();
