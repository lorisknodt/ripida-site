// Journée rejouée : une matinée inventée, dans un bike park inventé, rejouée en accéléré comme
// l'écran « Aujourd'hui » de l'app la montre en direct (statut, chiffres, déroulé, derniers runs),
// à côté de la carte où la trace avance. Aucune donnée réelle.
(() => {
  const root = document.querySelector('[data-replay]');
  if (!root) return;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lang = window.RIPIDA_LANG || 'fr';
  const T = (k, fr) => (window.RIPIDA_T ? window.RIPIDA_T(k, fr) : fr);
  const W = T('rp', { run: 'DESCENTE', lift: 'REMONTÉE', flat: 'PAUSE', push: 'MONTÉE', since: 'depuis {d}',
    chair: 'télésiège', gondola: 'télécabine', run1: 'run', lift1: 'remontée', play: 'Reprendre la journée', pause: 'Mettre la journée en pause' });
  const COL = { run: '#00E5FF', lift: '#A78BFA', push: '#FFB020', flat: '#6B7079' };

  // ---- le park (inventé) : deux remontées, trois trails, une liaison à vélo ----
  const LIFTS = {
    col: { name: 'Col Express', kind: 'chair', d: 'M165 405 L255 85' },
    pradel: { name: 'Pradel', kind: 'gondola', d: 'M440 440 L505 60' },
  };
  const TRAILS = {
    flow: { name: 'Flow Express', d: 'M255 85 C215 105 140 115 120 160 S165 230 135 265 S70 320 95 360 S150 395 165 405' },
    rock: { name: 'Black Rock', d: 'M255 85 C295 125 340 140 330 190 S270 255 300 300 S385 335 375 380 S420 430 440 440' },
    directe: { name: 'La Directe', d: 'M505 60 C555 95 600 150 575 200 S505 250 555 300 S610 370 530 405 S460 432 440 440' },
  };
  const PUSH = 'M440 440 C360 462 250 452 165 405';
  const alt = (y) => 1150 + (460 - y) * 2.1; // altitude (m) selon la hauteur sur la carte
  const M_PER_PX = 6;

  // ---- la matinée : [activité, remontée ou trail, durée réelle (s), vitesse max d'un run (km/h)] ----
  const START = 9 * 3600 + 40 * 60;
  const DAY = [
    ['lift', 'col', 690], ['run', 'flow', 492, 33], ['flat', null, 320],
    ['lift', 'col', 690], ['run', 'rock', 512, 31], ['flat', null, 220],
    ['lift', 'pradel', 550], ['run', 'directe', 411, 36], ['flat', null, 2040],
    ['push', null, 450], ['lift', 'col', 690], ['run', 'rock', 485, 34], ['flat', null, 240],
  ];
  // durée à l'écran (s) : les runs prennent le temps, les pauses passent vite
  const animDur = (type, real) => ({ lift: 2, run: 3.4, push: 1.6 }[type] || (real > 1200 ? 1.6 : 0.7));
  const HOLD = 6; // pause sur la journée finie avant de recommencer

  const svg = root.querySelector('svg');
  const traceG = svg.querySelector('.rp-trace');
  const dot = svg.querySelector('.rp-dot');
  const halo = svg.querySelector('.rp-halo');

  // courbes de niveau, pour le relief (décor)
  const relief = svg.querySelector('.rp-relief');
  for (let k = 0; k < 9; k++) {
    const y = 40 + k * 50, a = 14 + (k % 3) * 8;
    const p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', `M-10 ${y} C150 ${y - a} 300 ${y + a} 470 ${y - a / 2} S600 ${y + a} 650 ${y}`);
    relief.appendChild(p);
  }

  // ---- segments : temps réel, temps à l'écran, tracé, chiffres ----
  let r0 = 0, a0 = 0, last = { x: 165, y: 405 }, nRun = 0;
  const SEG = DAY.map(([type, key, rd, vmax]) => {
    const d = type === 'lift' ? LIFTS[key].d : type === 'run' ? TRAILS[key].d : type === 'push' ? PUSH : null;
    const s = { type, key, r0, rd, a0, ad: animDur(type, rd), pos0: last };
    if (d) {
      const el = document.createElementNS(SVGNS, 'path');
      el.setAttribute('d', d);
      el.setAttribute('stroke', COL[type]);
      el.setAttribute('class', `rp-t rp-t-${type}`);
      traceG.appendChild(el);
      s.el = el; s.len = el.getTotalLength();
      s.el.style.strokeDasharray = `${s.len}`;
      const a = el.getPointAtLength(0), b = el.getPointAtLength(s.len);
      last = { x: b.x, y: b.y };
      if (type === 'run') Object.assign(s, { n: ++nRun, vmax, drop: Math.round(alt(a.y) - alt(b.y)), km: (s.len * M_PER_PX) / 1000 });
    }
    r0 += rd; a0 += s.ad;
    return s;
  });
  const TOTAL = a0;

  // ---- panneau « Aujourd'hui » ----
  const st = root.querySelector('.rp-st'), stLabel = st.querySelector('strong'), stSub = st.querySelector('em');
  const out = Object.fromEntries([...root.querySelectorAll('[data-k]')].map((el) => [el.dataset.k, el]));
  // libellés au singulier pour 1 run, 1 remontée (le pluriel vient de la page)
  const unit = (k, one) => { const el = out[k].parentElement.querySelector('span'); const many = el.textContent; return (n) => { el.textContent = n === 1 ? one : many; }; };
  const runsUnit = unit('runs', W.run1), liftsUnit = unit('lifts', W.lift1);
  const bar = root.querySelector('.rp-bar'), nowEl = root.querySelector('.rp-now'), list = root.querySelector('.rp-runs ol');
  const empty = list.querySelector('.rp-empty');
  const bars = SEG.map((s) => { const i = document.createElement('i'); i.style.background = COL[s.type]; bar.appendChild(i); return i; });
  root.querySelector('.rp-start').textContent = clock(0);

  // espace fine insécable du français (U+202F) : presque invisible en Barlow Condensed, espace insécable à la place
  const nf = (n, dec = 0) => n.toLocaleString(lang, { minimumFractionDigits: dec, maximumFractionDigits: dec }).replace(/\u202f/g, '\u00a0');
  function clock(real) { const s = START + real; return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`; }
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const since = (s) => W.since.replace('{d}', s < 60 ? `${Math.max(1, Math.floor(s))} s` : `${Math.floor(s / 60)} min`);
  const dayLen = (s) => (s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)}h${String(Math.floor(s / 60) % 60).padStart(2, '0')}`);

  let curI = -1, shown = 0;
  function runRow(s, fresh) {
    const li = document.createElement('li');
    // miles et pieds si le visiteur les a choisis (site/prefs.js)
    const U = window.RIPIDA_U && window.RIPIDA_U.imp() ? window.RIPIDA_U : null;
    if (fresh) li.className = 'new';
    li.innerHTML = `<span class="rp-n">${s.n}</span><span><b>${TRAILS[s.key].name}</b><span>${clock(s.r0)} · ${mmss(s.rd)} · ↓ ${U ? U.elev(s.drop) : `${nf(s.drop)} m`} · ${U ? U.dist(s.km * 1000) : `${nf(s.km, 1)} km`}</span></span><span class="rp-v">${U ? U.speed(s.vmax)[0] : s.vmax}<small> ${U ? U.speed(s.vmax)[1] : 'km/h'}</small></span>`;
    return li;
  }

  function render(t) {
    let i = SEG.findIndex((s) => t < s.a0 + s.ad);
    if (i < 0) i = SEG.length - 1;
    const s = SEG[i], p = Math.min(1, Math.max(0, (t - s.a0) / s.ad)), inSeg = p * s.rd, real = s.r0 + inSeg;

    // trace sur la carte et point du rider
    SEG.forEach((g, k) => {
      if (!g.el) return;
      const q = k < i ? 1 : k === i ? p : 0;
      g.el.style.strokeDashoffset = `${g.len * (1 - q)}`;
      g.el.style.opacity = q > 0 ? '1' : '0';
    });
    const pos = s.el ? s.el.getPointAtLength(s.len * p) : s.pos0;
    for (const c of [dot, halo]) { c.setAttribute('cx', pos.x.toFixed(1)); c.setAttribute('cy', pos.y.toFixed(1)); }
    dot.setAttribute('stroke', COL[s.type]);
    halo.setAttribute('fill', COL[s.type]);

    // statut
    if (i !== curI) {
      st.style.backgroundColor = COL[s.type];
      st.style.color = s.type === 'flat' ? '#F4F4F2' : ''; // texte clair sur le gris de la pause (sombre : 3,85:1)
      stLabel.textContent = W[s.type];
      stLabel.classList.remove('flip'); void stLabel.offsetWidth; stLabel.classList.add('flip');
      curI = i;
    }
    stSub.textContent = s.type === 'lift' ? `${LIFTS[s.key].name} · ${W[LIFTS[s.key].kind]}`
      : s.type === 'run' ? `${since(inSeg)} · run ${s.n}` : since(inSeg);

    // chiffres : runs et remontées comptés une fois finis, dénivelé au fil du run
    const done = (type) => SEG.filter((g, k) => g.type === type && (k < i || (k === i && p >= 1))).length;
    const runsDone = done('run');
    let drop = SEG.slice(0, i).reduce((a, g) => a + (g.drop || 0), 0);
    if (s.type === 'run') drop += s.drop * p;
    out.runs.textContent = nf(runsDone);
    const liftsDone = done('lift');
    out.lifts.textContent = nf(liftsDone);
    runsUnit(runsDone); liftsUnit(liftsDone);
    const ft = window.RIPIDA_U && window.RIPIDA_U.imp();
    out.drop.textContent = nf(Math.round(ft ? drop * 3.28084 : drop));
    if (out.drop.nextElementSibling && out.drop.nextElementSibling.tagName === 'I') out.drop.nextElementSibling.textContent = ft ? 'ft' : 'm';
    out.day.textContent = dayLen(real);

    // déroulé : toute la largeur = la journée jusqu'ici
    bars.forEach((b, k) => {
      b.style.display = k <= i ? '' : 'none';
      b.style.flexGrow = String(k < i ? SEG[k].rd : Math.max(1, inSeg));
    });
    nowEl.textContent = clock(real);

    // derniers runs (les 3 plus récents en haut)
    if (runsDone < shown) { list.querySelectorAll('li:not(.rp-empty)').forEach((li) => li.remove()); shown = 0; }
    const runs = SEG.filter((g) => g.type === 'run');
    while (shown < runsDone) {
      list.insertBefore(runRow(runs[shown], t > 0 && !reduce), list.firstChild);
      shown++;
      const rows = list.querySelectorAll('li:not(.rp-empty)');
      if (rows.length > 3) rows[rows.length - 1].remove();
    }
    empty.hidden = shown > 0;
  }

  // ---- lecture : seulement à l'écran ; pause / reprise ; rejouer ----
  const playBtn = root.querySelector('.rp-play'), againBtn = root.querySelector('.rp-again');
  let t = reduce ? TOTAL : 0, playing = !reduce, inView = false, prev = 0, raf = 0, holdUntil = 0;
  const paint = () => {
    playBtn.classList.toggle('paused', !playing);
    playBtn.setAttribute('aria-label', playing ? W.pause : W.play);
  };
  function tick(now) {
    raf = 0;
    if (!playing || !inView) return;
    const dt = Math.min(0.1, (now - (prev || now)) / 1000);
    prev = now;
    if (t >= TOTAL) {
      if (!holdUntil) holdUntil = now + HOLD * 1000;
      if (now >= holdUntil) { t = 0; holdUntil = 0; }
    } else t = Math.min(TOTAL, t + dt);
    render(t);
    raf = requestAnimationFrame(tick);
  }
  const go = () => { if (!raf && playing && inView) { prev = 0; raf = requestAnimationFrame(tick); } };
  playBtn.addEventListener('click', () => {
    playing = !playing;
    if (playing && t >= TOTAL) { t = 0; holdUntil = 0; }
    paint(); go();
  });
  againBtn.addEventListener('click', () => { t = 0; holdUntil = 0; playing = true; render(t); paint(); go(); });
  new IntersectionObserver(([en]) => { inView = en.isIntersecting; go(); }, { threshold: 0.25 }).observe(root);
  render(t);
  paint();
})();
