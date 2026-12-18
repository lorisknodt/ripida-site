// Ripida+ (SITE_PLUS de scripts/build_site.py).
// 1) Entrées : un lien [data-plus-go] contient un « + » (.plus-disc). Au clic, le « + » roule jusqu'au
//    logo de la barre et s'y cale, un voile lumineux s'ouvre depuis le logo, puis la page
//    Ripida+ se charge et le voile se retire (classe plus-arrive posée dans son <head>).
//    Ce sont de vrais liens : sans script, au clic du milieu ou avec Ctrl, ils marchent comme les autres.
//    prefers-reduced-motion : pas de roulade, un simple fondu.
// 2) La page Ripida+ elle-même : plus-page.js (seulement sur /<langue>/plus/).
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
})();
