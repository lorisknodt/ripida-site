// Carte interactive d'une page de pays (scripts/build_park_pages.mjs --countries --map, interrupteur
// PARK_COUNTRIES de build_site.py) : les bike parks du pays en points sur un fond hébergé par Ripida
// (/country-tiles/<cc>.pmtiles, fait par scripts/build_park_tiles.mjs --countries). Un point : nom au
// survol, chiffres et lien vers la page du park au toucher. Sans ce script, la carte reste cachée et
// la page garde sa liste.
// Aussi la carte du monde de la liste des parks (data-world, build_park_pages.mjs --world) : tous
// les parks, fond /country-tiles/world.pmtiles (zooms 0 à 5, sans routes).
(() => {
  const box = document.getElementById('cmap');
  if (!box || !window.L || !window.protomapsL) return;
  const L = window.L, P = window.protomapsL;
  const T = JSON.parse(box.dataset.t);
  const pm = JSON.parse(box.dataset.tiles);
  const parks = JSON.parse(box.dataset.parks);
  const world = !!box.dataset.world;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // mêmes couleurs que le fond des pages de parks (site/park-map.js)
  const BASE = (() => {
    const road = '#343841', roadHi = '#444953', edge = '#15171A', tunnel = '#23262C';
    const f = {
      background: '#15171A', earth: '#15171A', park_a: '#18221D', park_b: '#19261F', hospital: '#1A1C20', industrial: '#1A1C20',
      school: '#1A1C20', wood_a: '#17231D', wood_b: '#19271F', pedestrian: '#1C1E22', scrub_a: '#181F1C', scrub_b: '#19211D',
      glacier: '#252A31', sand: '#1E1E1D', beach: '#20201E', aerodrome: '#1A1C20', runway: '#2A2D33', water: '#1B2B3A',
      zoo: '#181F1C', military: '#1A1C20', pier: '#2A2D33', buildings: '#2C3037', railway: '#3A3E46', boundaries: '#4A505B',
      other: '#2A2D34', minor_service: '#2A2D34', minor_a: road, minor_b: road, link: road, major: roadHi, highway: '#525863',
      roads_label_minor: '#6F747D', roads_label_major: '#868B94', ocean_label: '#6C8298', subplace_label: '#7B8089',
      city_label: '#A9AEB6', state_label: '#5A5E66', country_label: '#8A8F98', address_label: '#6F747D',
      landcover: { grassland: '#18201C', barren: '#1B1C1D', urban_area: '#1A1C20', farmland: '#181F1B', glacier: '#252A31', scrub: '#181F1C', forest: '#17231D' },
    };
    for (const k of ['other', 'minor', 'link', 'major', 'highway']) {
      f[`tunnel_${k}_casing`] = edge; f[`tunnel_${k}`] = tunnel;
      f[`bridges_${k}_casing`] = edge; f[`bridges_${k}`] = k === 'highway' ? f.highway : k === 'major' ? roadHi : road;
    }
    for (const k of ['minor_service_casing', 'minor_casing', 'link_casing', 'major_casing_late', 'major_casing_early', 'highway_casing_late', 'highway_casing_early']) f[k] = edge;
    for (const k of ['roads_label_minor', 'roads_label_major', 'subplace_label', 'city_label', 'state_label', 'address_label', 'country_label']) f[`${k}_halo`] = '#15171A';
    return f;
  })();
  const names = [`name:${pm.lang || 'en'}`, 'name'];
  const place = (filter, fill, font) => ({
    dataLayer: 'places',
    symbolizer: new P.CenteredTextSymbolizer({ labelProps: names, fill, stroke: '#15171A', width: 2, lineHeight: 1.4, font }),
    filter,
  });
  const labels = [
    ...P.labelRules(BASE, pm.lang || 'en').filter((r) => r.dataLayer === 'water'),
    place((z, f) => f.props.kind === 'country', BASE.country_label, '600 13px Barlow, sans-serif'),
    place((z, f) => f.props.kind === 'locality' && ['city', 'town'].includes(f.props.kind_detail), '#8A8F98', '500 12px Barlow, sans-serif'),
  ];

  box.hidden = false;
  const note = document.querySelector('.cmap-note');
  if (note) note.hidden = false;
  const stage = box.querySelector('.map-stage');
  const view = box.querySelector('.map-view');
  view.classList.add('live', 'base');

  const home = L.latLngBounds(parks.map((x) => [x.a, x.o])).pad(0.08);
  // hauteur de la carte selon la forme du pays : un pays large (Autriche) ne laisse pas de grands
  // vides au-dessus et en dessous sur un téléphone ; entre 320 px et 62 % de l'écran
  const my = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const ratio = (my(home.getNorth()) - my(home.getSouth())) / (((home.getEast() - home.getWest()) * Math.PI) / 180);
  const fitH = () => { view.style.height = `${Math.round(Math.max(320, Math.min(innerHeight * 0.62, 640, view.clientWidth * ratio * 1.15 + 40)))}px`; };
  fitH();
  const map = L.map(view, { zoomControl: false, scrollWheelZoom: false, dragging: !L.Browser.mobile, zoomSnap: 0.25, zoomDelta: 0.5, maxBoundsViscosity: 0.7 });
  // tracés et points de la carte hors de l'ordre du clavier : sans contour visible, ils faisaient des
  // dizaines d'arrêts invisibles avant la liste, qui donne les mêmes liens (contrôle du 2026-12-18)
  map.on('layeradd', (e) => { const el = e.layer.getElement && e.layer.getElement(); if (el) el.setAttribute('tabindex', '-1'); });
  // place à droite pour les boutons : aucun park caché dessous
  const FIT = { maxZoom: 9, paddingTopLeft: [10, 10], paddingBottomRight: [58, 10] };
  // carte du monde : vue de départ sur les parks d'Europe (e: 1), le bouton montre ensuite le monde entier
  const eur = world ? parks.filter((x) => x.e) : [];
  map.fitBounds(eur.length ? L.latLngBounds(eur.map((x) => [x.a, x.o])).pad(0.04) : home, FIT);
  const [s, w, n, e] = pm.b;
  map.setMinZoom(world ? 1 : Math.max(pm.z[0] + 0.5, map.getZoom() - 1));
  map.setMaxZoom(pm.z[1] + 3);
  // du jeu autour du fond : sinon la limite repousse la carte (et la fiche d'un park) sous les boutons
  map.setMaxBounds(world ? [[s, w], [n, e]] : L.latLngBounds([[s, w], [n, e]]).pad(0.6));
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  map.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>');
  // une tuile de zoom z du fichier est dessinée au zoom z + 1 de la carte ; au-delà du dernier, agrandie
  P.leafletLayer({
    url: pm.pm, paintRules: P.paintRules(BASE), labelRules: labels, backgroundColor: BASE.background,
    maxDataZoom: pm.z[1], minZoom: pm.z[0] + 1, attribution: '<a href="https://protomaps.com">Protomaps</a>',
  }).addTo(map);
  map.on('click focus', () => map.scrollWheelZoom.enable());
  map.on('mouseout blur', () => map.scrollWheelZoom.disable());

  // ---- parks : un point par park, plus gros quand il a plus de trails ; les plus petits au-dessus ----
  const max = Math.max(...parks.map((x) => x.t));
  const k = view.clientWidth < 520 ? 0.7 : 1; // points plus petits sur un téléphone
  const rows = new Map([...document.querySelectorAll('.rows.ct li[data-id], .pcards li[data-id], .cols li[data-id]')].map((li) => [li.dataset.id, li]));
  const style = (on) => ({ color: on ? '#F4F4F2' : '#0E0F11', weight: on ? 3 : 2, fillColor: '#00E5FF', fillOpacity: on ? 1 : 0.85 });
  const marks = new Map();
  // carte du monde : points plus petits tant qu'on regarde de loin (sinon l'Europe n'est qu'une tache)
  const zs = () => (world ? Math.max(0.6, Math.min(1, 0.4 + 0.1 * map.getZoom())) : 1);
  for (const x of [...parks].sort((a, b) => b.t - a.t)) {
    const r = k * (5 + 9 * Math.sqrt(x.t / max));
    const m = L.circleMarker([x.a, x.o], { radius: r * zs(), ...style(false) }).addTo(map);
    m.r = r;
    // nom en texte : une chaîne serait lue comme du HTML par Leaflet
    m.bindTooltip(document.createTextNode(x.n), { className: 'tip', direction: 'top', offset: [0, -8] });
    const div = document.createElement('div');
    const b = document.createElement('b'); b.textContent = x.n;
    const t = document.createElement('span'); t.textContent = T.trails.replace('{n}', x.t.toLocaleString(document.documentElement.lang));
    const sub = document.createElement('span'); sub.textContent = x.s;
    // km à part (build_park_pages.mjs --units) : écrits dans l'unité choisie (site/prefs.js) à chaque ouverture
    const subText = () => [x.s, window.RIPIDA_U ? window.RIPIDA_U.total(x.km) : `${x.km.toLocaleString(document.documentElement.lang, { maximumFractionDigits: x.km >= 100 ? 0 : 1, minimumFractionDigits: x.km >= 100 ? 0 : 1 })} km`, x.l].filter(Boolean).join(' · ');
    if (x.km != null) { sub.textContent = subText(); m.on('popupopen', () => { sub.textContent = subText(); }); }
    const a = document.createElement('a'); a.href = `/${document.documentElement.lang}/parks/${x.id}/`; a.textContent = T.open;
    div.append(b, t, sub, a);
    // fiche assez étroite pour ne pas passer sous les boutons de la carte
    m.bindPopup(div, { closeButton: true, maxWidth: Math.min(280, view.clientWidth - 130), autoPanPaddingTopLeft: [12, 12], autoPanPaddingBottomRight: [64, 28] });
    const row = rows.get(x.id);
    // remonté au premier plan seulement depuis la liste : au survol du point lui-même, son élément
    // remplacé entre l'appui et le relâchement ferait perdre le clic
    const on = (v, front) => { m.setStyle(style(v)); if (v && front) m.bringToFront(); if (row) row.classList.toggle('hov', v); };
    m.on('mouseover', () => on(true));
    m.on('mouseout', () => on(false));
    if (row) {
      row.addEventListener('mouseenter', () => on(true, true));
      row.addEventListener('mouseleave', () => on(false));
    }
    marks.set(x.id, m);
  }

  if (world) map.on('zoomend', () => { for (const m of marks.values()) m.setRadius(m.r * zs()); });
  // liste filtrée (build_park_pages.mjs --list-rich) : seuls les parks visibles gardent leur point
  document.addEventListener('ripida-filter', (e) => {
    for (const [id, m] of marks) {
      const on = !e.detail || e.detail.has(id);
      if (on && !map.hasLayer(m)) m.addTo(map); else if (!on && map.hasLayer(m)) m.remove();
    }
  });

  // ---- boutons : zoom et retour à tout le pays ----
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
      L.DomEvent.on(a, 'click', (ev) => {
        L.DomEvent.preventDefault(ev);
        map.closePopup();
        if (still) map.fitBounds(home, FIT); else map.flyToBounds(home, { ...FIT, duration: 0.6 });
      });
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
    view.addEventListener('touchmove', (ev) => {
      if (ev.touches.length !== 1) { hint.classList.remove('show'); return; }
      hint.classList.add('show');
      clearTimeout(timer);
      timer = setTimeout(() => hint.classList.remove('show'), 1100);
    }, { passive: true });
  }
})();
