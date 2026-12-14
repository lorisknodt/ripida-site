// Ripida+ (SITE_PLUS de scripts/build_site.py).
// 1) Entrées : un lien [data-plus-go] contient un « + » (.plus-disc). Au clic, le « + » roule jusqu'au
//    logo de la barre et s'y cale, un voile lumineux s'ouvre depuis le logo, puis la page
//    Ripida+ se charge et le voile se retire (classe plus-arrive posée dans son <head>).
//    Ce sont de vrais liens : sans script, au clic du milieu ou avec Ctrl, ils marchent comme les autres.
//    prefers-reduced-motion : pas de roulade, un simple fondu.
// 2) Page Ripida+ : apparition des sections et démos animées (figées sans animation).
(() => {
  const html = document.documentElement;
  // lu à chaque usage : le réglage peut changer pendant que la page est ouverte
  const mq = { get matches() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } };
  const KEY = 'ripida-plus-in';
  let busy = false;
  let undo = [];

  const veil = (x, y) => {
    const v = document.createElement('div');
    v.className = 'plus-veil';
    v.setAttribute('aria-hidden', 'true');
    v.innerHTML = '<b>RIPIDA<i>+</i></b>';
    document.body.appendChild(v);
    undo.push(() => v.remove());
    return v;
  };

  const go = (a, e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.getAttribute('aria-current') || !document.body.animate) return;
    e.preventDefault();
    if (busy) return;
    busy = true;
    const href = a.href;
    // la page Ripida+ se charge pendant l'animation : à l'arrivée, elle est déjà là
    const pre = document.createElement('link');
    pre.rel = 'prefetch'; pre.href = href;
    document.head.appendChild(pre);
    undo.push(() => pre.remove());
    const leave = () => { try { sessionStorage.setItem(KEY, '1'); } catch (_) {} location.href = href; };
    const brand = document.querySelector('header.top .brand');
    const disc = a.querySelector('.plus-disc');
    if (mq.matches || !brand || !disc) {
      veil().animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, fill: 'forwards' }).onfinish = leave;
      return;
    }
    // mesures avant que le menu du téléphone se referme (ce clic est lu en phase de capture)
    const r = disc.getBoundingClientRect();
    const word = brand.querySelector('span') || brand;
    const b = word.getBoundingClientRect();
    const size = Math.min(r.width, 30);
    const tx = b.right + 4, ty = b.top + b.height / 2 - size / 2;
    const roll = disc.cloneNode(true);
    roll.classList.add('plus-roll');
    Object.assign(roll.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    document.body.appendChild(roll);
    disc.style.visibility = 'hidden';
    undo.push(() => { roll.remove(); disc.style.visibility = ''; });
    const dx = tx - r.left, dy = ty - r.top, k = size / r.width;
    const dist = Math.hypot(dx, dy);
    const turns = dx / (Math.PI * r.width); // il roule : un tour par circonférence parcourue
    const ms = Math.max(650, Math.min(1300, 450 + dist * 0.8));
    if (Math.abs(dy) < 24 && dist > 80) { // sa trace sur la barre
      const t = document.createElement('div');
      t.className = 'plus-trail';
      Object.assign(t.style, { left: Math.min(tx, r.left) + 'px', width: Math.abs(dx) + 'px', top: r.bottom + 2 + 'px' });
      if (dx > 0) t.style.transformOrigin = 'left center';
      document.body.appendChild(t);
      undo.push(() => t.remove());
      t.animate([{ transform: 'scaleX(0)', opacity: 1 }, { transform: 'scaleX(1)', opacity: 1, offset: 0.7 }, { transform: 'scaleX(1)', opacity: 0 }],
        { duration: ms + 250, easing: 'cubic-bezier(.45,0,.15,1)', fill: 'forwards' });
    }
    roll.style.transformOrigin = '0 0';
    const at = (x, y, turn, s) => `translate(${x}px,${y}px) scale(${s}) translate(${r.width / 2}px,${r.height / 2}px) rotate(${turn}turn) translate(${-r.width / 2}px,${-r.height / 2}px)`;
    const bump = dx < 0 ? -7 : 7;
    roll.animate([
      { transform: at(0, 0, 0, 1) },
      { transform: at(dx + bump, dy, turns, k), offset: 0.86, easing: 'ease-out' },
      { transform: at(dx, dy, turns, k) },
    ], { duration: ms, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).onfinish = () => {
      // calé contre le logo, le « + » reste là : le logo ne devient RIPIDA+ qu'après le voile,
      // sur la page Ripida+ (demande de l'utilisateur, 2026-12-14) ; le site s'éclaire depuis le logo
      brand.animate([{ transform: `translateX(${bump * -0.8}px)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
      const cx = tx + size / 2, cy = ty + size / 2;
      const v = veil();
      const far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) + 40;
      v.animate([{ clipPath: `circle(0px at ${cx}px ${cy}px)` }, { clipPath: `circle(${far}px at ${cx}px ${cy}px)` }],
        { duration: 720, delay: 140, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'both' });
      // on ne quitte la page qu'une fois RIPIDA+ affiché en entier : l'arrivée reprend ce même écran
      v.firstChild.animate([{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }],
        { duration: 520, delay: 380, easing: 'ease-out', fill: 'both' }).onfinish = () => setTimeout(leave, 150);
    };
  };

  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[data-plus-go]');
    if (a) go(a, e);
  }, true);
  // retour arrière sur une page gardée en mémoire : tout remettre en place
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    undo.forEach((f) => f());
    undo = [];
    busy = false;
  });
  html.addEventListener('animationend', (e) => {
    if (e.animationName === 'plus-rise' || e.animationName === 'plus-rise-go') html.classList.remove('plus-arrive', 'plus-go');
  });
  // arrivée : le voile ne se retire qu'une fois les polices prêtes (RIPIDA+ ne change jamais de police)
  if (html.classList.contains('plus-arrive')) {
    const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.race([ready, new Promise((r) => setTimeout(r, 1000))])
      .then(() => requestAnimationFrame(() => html.classList.add('plus-go')));
  }

  // ---------- page Ripida+ ----------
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
