// Langue et unités (interrupteur SITE_PREFS de scripts/build_site.py) : menu déroulant de la barre
// du haut (<details class="prefs">, utilisable sans JavaScript), et distances en km ou en miles.
// Le choix des unités est gardé dans le navigateur (« ripida-units »), comme celui de la langue
// (« ripida-lang ») ; par défaut, des miles si le navigateur est réglé aux États-Unis ou au
// Royaume-Uni, comme l'app. Les pages écrivent leurs distances en métrique ; un élément [data-m]
// (valeur en mètres, data-u = sa forme) est réécrit ici en miles et pieds, puis remis tel quel.
(() => {
  const lang = document.documentElement.lang || 'en';
  const FT = 3.28084, MI = 1609.344;
  let units = null;
  try { units = localStorage.getItem('ripida-units'); } catch (e) {}
  if (units !== 'metric' && units !== 'imperial') {
    const nav = (navigator.languages && navigator.languages[0]) || navigator.language || '';
    units = /-(US|GB|LR|MM)$/i.test(nav) ? 'imperial' : 'metric';
  }
  const nf = (n, d = 0) => n.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
  const imp = () => units === 'imperial';
  const ft10 = (m) => nf(Math.round((m * FT) / 10) * 10);
  // dénivelé d'une remontée, l'unité étant dans la phrase (« Höhenmeter »)
  const UP = { fr: '{v} ft de dénivelé', en: '{v} ft vertical', de: '{v} ft Höhenunterschied', it: '{v} ft di dislivello', nl: '{v} ft hoogteverschil', es: '{v} ft de desnivel', pl: '{v} ft przewyższenia', cs: 'převýšení {v} ft', sv: '{v} ft höjdskillnad', nb: '{v} ft høydeforskjell', fi: '{v} ft nousua' };
  const U = {
    imp,
    /** Longueur d'un trail : « 1,2 km », « 380 m » ; « 0,8 mi », « 450 ft ». */
    dist(m) {
      if (!imp()) return m >= 950 ? `${nf(m / 1000, 1)} km` : `${nf(Math.round(m / 10) * 10)} m`;
      const mi = m / MI;
      return mi >= 0.1 ? `${nf(mi, mi >= 100 ? 0 : 1)} mi` : `${ft10(m)} ft`;
    },
    /** Total en km : « 29,1 km », « 312 km » ; « 18,1 mi ». */
    total(km) { const v = imp() ? km / 1.609344 : km; return `${nf(v, v >= 100 ? 0 : 1)} ${imp() ? 'mi' : 'km'}`; },
    /** Altitude arrondie à 10 : « 2 270 m », « 7 450 ft » (espace insécable). */
    alt(m) { return imp() ? `${ft10(m)} ft` : `${nf(Math.round(m / 10) * 10)} m`; },
    /** Altitude d'une courbe de niveau, sans unité. */
    curve(m) { return imp() ? ft10(m) : nf(m); },
    /** Dénivelé et vitesse du rejeu de l'accueil. */
    elev(m) { return imp() ? `${nf(Math.round(m * FT))} ft` : `${nf(Math.round(m))} m`; },
    speed(kmh) { return imp() ? [Math.round(kmh / 1.609344), 'mph'] : [kmh, 'km/h']; },
  };
  const FORM = {
    d: (m) => U.dist(m),
    k1: (m) => `${nf(m / MI, 1)} mi`,
    k0: (m) => `${nf(m / MI, 0)} mi`,
    kt: (m) => U.total(m / 1000),
    n1: (m) => nf(m / MI, 1),
    n0: (m) => nf(m / MI, 0),
    w: (m) => `${nf(Math.round(m * FT))} ft`,
    up: (m) => (UP[lang] || UP.en).replace('{v}', nf(Math.round(m * FT))),
  };
  function convert() {
    for (const el of document.querySelectorAll('[data-u]')) {
      if (el.dataset.o === undefined) el.dataset.o = el.textContent;
      const f = FORM[el.dataset.u];
      el.textContent = !imp() ? el.dataset.o : el.dataset.u === 'lbl' ? el.dataset.o.replace(/^km/, 'mi') : f ? f(+el.dataset.m) : el.dataset.o;
    }
    for (const b of document.querySelectorAll('.prefs [data-units]')) b.setAttribute('aria-pressed', String(b.dataset.units === units));
    for (const s of document.querySelectorAll('.prefs-u')) s.textContent = imp() ? '· mi' : '· km';
  }
  window.RIPIDA_U = U;

  // ---- menu déroulant ----
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const box of document.querySelectorAll('details.prefs')) {
    const sum = box.querySelector('summary');
    const unitsBox = box.querySelector('.prefs-units');
    if (unitsBox) { unitsBox.hidden = false; box.querySelector('.prefs-u').hidden = false; }
    let timer = 0;
    const close = (focus) => {
      if (!box.open || box.classList.contains('closing')) return;
      if (focus) sum.focus();
      if (reduce) { box.open = false; return; }
      box.classList.add('closing');
      timer = setTimeout(() => { box.open = false; box.classList.remove('closing'); }, 130);
    };
    sum.addEventListener('click', (e) => {
      if (box.open) { e.preventDefault(); close(false); }
      else { clearTimeout(timer); box.classList.remove('closing'); }
    });
    // Échap ferme ce menu d'abord (pas le menu du téléphone qui le contient)
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box.open) { e.stopPropagation(); close(true); } }, true);
    document.addEventListener('click', (e) => { if (!box.contains(e.target)) close(false); });
    box.addEventListener('focusout', (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) close(false); });
    // page à une seule adresse (page légale, 404, invitation : data-inplace) : la langue change sur
    // place ; la page l'applique à l'évènement « ripida-lang », le menu se met à jour ici
    const inplace = box.hasAttribute('data-inplace');
    let labels = {};
    try { labels = JSON.parse(box.dataset.labels || '{}'); } catch (e) {}
    const show = (l) => {
      const cur = box.querySelector(`.prefs-langs a[hreflang="${l}"]`);
      if (!cur) return;
      for (const a of box.querySelectorAll('.prefs-langs a')) {
        if (a === cur) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      }
      sum.querySelector('span').textContent = l.toUpperCase();
      sum.setAttribute('aria-label', `${labels[l] || ''} · ${cur.textContent}`);
      box.querySelector('.prefs-h').textContent = labels[l] || '';
    };
    if (inplace) show(lang);
    for (const a of box.querySelectorAll('.prefs-langs a')) {
      a.addEventListener('click', (e) => {
        try { localStorage.setItem('ripida-lang', a.hreflang); } catch (e) {}
        if (inplace) {
          e.preventDefault();
          show(a.hreflang);
          history.replaceState(null, '', `?lang=${a.hreflang}${location.hash}`);
          close(true);
          window.dispatchEvent(new CustomEvent('ripida-lang', { detail: a.hreflang }));
          return;
        }
        if (window.RIPIDA_REF && /^\/[a-z]{2}\/$/.test(a.getAttribute('href'))) a.href = `${a.getAttribute('href')}?ref=${window.RIPIDA_REF}`;
      });
    }
    for (const b of box.querySelectorAll('[data-units]')) {
      b.addEventListener('click', () => {
        units = b.dataset.units;
        try { localStorage.setItem('ripida-units', units); } catch (e) {}
        convert();
        window.dispatchEvent(new Event('ripida-units'));
      });
    }
  }
  convert();
})();
