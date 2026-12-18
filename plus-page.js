// Page Ripida+ seule (/<langue>/plus/), chargé après plus.js : inscription, apparition des sections,
// vidéos et démos animées (figées sans animation). Séparé de plus.js le 2026-12-18.
(() => {
  const html = document.documentElement;
  // lu à chaque usage : le réglage peut changer pendant que la page est ouverte
  const mq = { get matches() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } };
  if (!document.body.classList.contains('plus-page')) return;

  // inscription (même Worker que l'accueil, workers/waitlist) : provenance de l'adresse si elle en a une, sinon « plus »
  {
    const form = document.querySelector('[data-plus-waitlist]');
    const nojs = document.querySelector('[data-plus-nojs]');
    if (form) {
      form.hidden = false;
      if (nojs) nojs.hidden = true;
      const msg = document.querySelector('.p-form-msg'), btn = form.querySelector('button');
      const q = (new URLSearchParams(location.search).get('ref') || '').toLowerCase();
      const ref = /^[a-z0-9]{2,16}$/.test(q) ? q : 'plus';
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = form.email.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { msg.textContent = form.dataset.invalid; form.email.focus(); return; }
        btn.disabled = true; msg.textContent = '';
        try {
          const r = await fetch('https://ripida-waitlist.ripida.workers.dev/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, lang: html.lang || 'fr', website: form.website.value, ref }) });
          const data = await r.json().catch(() => ({}));
          if (r.ok && data.ok) { msg.textContent = form.dataset.ok; form.reset(); }
          else if (data.error === 'invalid_email') msg.textContent = form.dataset.invalid;
          else throw new Error(String(r.status));
        } catch (_) {
          msg.textContent = form.dataset.error;
        } finally { btn.disabled = false; }
      });
    }
  }
  html.classList.add('plus-js');
  const seen = new Set();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('in'); seen.add(en.target); } else seen.delete(en.target);
  }), { threshold: 0.18 }) : null;
  document.querySelectorAll('.pr').forEach((el) => (io ? io.observe(el) : el.classList.add('in')));
  // vraies vidéos du simulateur : lues seulement à l'écran, jamais toutes seules sans animation ;
  // un bouton lecture / pause sous chacune (sans script, les commandes du navigateur)
  document.querySelectorAll('video[data-plus-video]').forEach((v) => {
    const btn = v.closest('.p-vid').querySelector('.pv-btn');
    let user = false; // mise en pause à la main : elle ne repart pas toute seule
    const show = () => { btn.classList.toggle('paused', v.paused); btn.setAttribute('aria-label', v.paused ? btn.dataset.play : btn.dataset.pause); };
    v.removeAttribute('controls');
    btn.hidden = false;
    // la montre filmée en même temps (carte 01) suit la vidéo du téléphone
    const w = v.closest('.p-vid').querySelector('video[data-plus-follow]');
    if (w) {
      const sync = () => { if (Math.abs(w.currentTime - v.currentTime) > 0.3) w.currentTime = v.currentTime; };
      v.addEventListener('play', () => { sync(); w.play().catch(() => {}); });
      v.addEventListener('pause', () => w.pause());
      v.addEventListener('timeupdate', sync);
      v.addEventListener('seeked', sync);
    }
    v.addEventListener('play', show); v.addEventListener('pause', show);
    btn.addEventListener('click', () => { if (v.paused) { user = false; v.play().catch(() => {}); } else { user = true; v.pause(); } });
    show();
    if (!io) return;
    new IntersectionObserver(([en]) => {
      if (en.isIntersecting) { if (!user && !mq.matches) v.play().catch(() => {}); } else v.pause();
    }, { threshold: 0.5 }).observe(v);
  });
  if (mq.matches || !io) return; // démos figées sur leur dernier état, celui du HTML

  const $ = (s) => document.querySelector(s);
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const gapText = (g) => (Math.round(g) === 0 ? '0:00' : `${g < 0 ? '−' : '+'}0:${String(Math.abs(Math.round(g))).padStart(2, '0')}`);
  const lerp = (pts, p) => { // pts : [[part, valeur], …]
    for (let i = 1; i < pts.length; i++) if (p <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return va + (vb - va) * (p - a) / (b - a); }
    return pts[pts.length - 1][1];
  };
  const tone = (el, g) => { el.classList.toggle('ok', g <= 0); el.classList.toggle('ko', g > 0); };

  // 01 : un run sur Black Rock en accéléré (8:58 contre un record de 9:00), puis l'arrivée
  const live = $('.pd-live'), chrono = $('[data-chrono]'), gap = $('[data-gap]'), bar = $('[data-bar]'), fin = $('[data-finish]'), wgap = $('[data-wgap]');
  const GAPS = [[0, 0], [0.18, 3], [0.4, 1], [0.62, -3], [0.85, -1], [1, -2]];
  // 04 : deux points sur La Directe, toi (4:57) et le passage du 13 septembre, parti au même instant
  const track = $('[data-track]'), me = $('[data-me]'), ghost = $('[data-ghost]'), rbar = $('[data-rbar]'), rtime = $('[data-rtime]'), rgap = $('[data-rgap]');
  const len = track ? track.getTotalLength() : 0;
  const put = (c, p) => { const q = track.getPointAtLength(len * Math.max(0, Math.min(1, p))); c.setAttribute('cx', q.x); c.setAttribute('cy', q.y); };
  // 05 : le chrono de la vidéo
  const vchrono = $('[data-vchrono]'), video = $('.pd-video');

  const t0 = performance.now();
  const frame = (now) => {
    const t = (now - t0) / 1000;
    if (live && seen.has(live.closest('.pr'))) {
      const p = Math.min(1, (t % 13) / 9); // 9 s de run, 4 s à l'arrivée
      const g = lerp(GAPS, p);
      chrono.textContent = mmss(538 * p);
      gap.textContent = wgap.textContent = gapText(p < 0.04 ? 0 : g);
      tone(gap, Math.round(g)); tone(wgap, Math.round(g));
      bar.style.width = `${p * 100}%`;
      fin.classList.toggle('off', p < 1);
    }
    if (track && seen.has(track.closest('.pr'))) {
      const p = (t % 12) / 10; // 10 s de trail, 2 s à l'arrivée
      const q = Math.min(1, p);
      put(me, q);
      put(ghost, Math.min(1, q * (297 / 310) - 0.02 * Math.sin(q * Math.PI))); // l'ancien passage perd du terrain
      rbar.style.width = `${q * 100}%`;
      rtime.textContent = mmss(297 * q);
      rgap.textContent = gapText(-Math.max(1, 13 * q));
    }
    if (video && seen.has(video.closest('.pr'))) {
      const s = 120 + (t % 40);
      vchrono.textContent = `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();
