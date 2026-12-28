// Journée rejouée : une matinée inventée sur les vrais trails de Leogang, rejouée en accéléré comme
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

  // ---- la matinée, écrite par scripts/build_replay.mjs : durées et chiffres du moteur, tracés sur la carte ----
  // <données>
  const START = 36215;
  const DAY = [
    {"type":"lift","dur":313,"name":"Asitzbahn","kind":"gondola","d":"M319.9 430.4L364.5 271.6"},
    {"type":"flat","dur":359},
    {"type":"run","dur":522,"name":"Hang Man II","vmax":42,"drop":483,"km":3,"d":"M364.2 271.5L350.1 260.9L342.6 251.1L341 256.1L344.7 264.9L343.2 266.2L339.9 262.1L334.9 259.4L333.5 260.1L335.7 264.8L333.3 264.6L333.6 266.4L328.4 265.5L329.1 269.2L325.4 269.9L326.4 274.4L329.9 277.9L330.4 280.6L328.4 282.4L319.6 278.1L316.7 280.9L315.3 285.9L313 283.7L311.2 283.8L311.2 292.7L306.7 289.3L302.2 283.1L291.2 265.1L289.1 266.8L287.8 281.8L289.9 290L287.6 303.9L285.4 309.1L285.7 313.6L283.3 316.7L270.4 321.2L265.3 318.9L256.6 320.1L241 318.3L232.7 313.6L225.7 315.8L229.7 321.2L228.3 324.1L234 329.6L230.3 333.1L232.6 338L230.7 346.1L234.5 349.8L233.1 351.6L236.7 354.8L235.9 357.1L240 359.8L238.2 363.9L240.7 365.7L241.1 368L238.2 374.1L238.2 382L243.7 380.8L244.2 390.4L246.7 395.3L246.7 398.8L235 409.6L232.1 418.8L236.5 431.3L236.2 437.1"},
    {"type":"flat","dur":64},
    {"type":"lift","dur":1454,"name":"Asitzbahn","kind":"gondola","d":"M318.8 434.1L363.5 275.2L363.1 270.3L364.6 270.9L359.2 38.1"},
    {"type":"flat","dur":288},
    {"type":"run","dur":889,"name":"Flying Gangster","vmax":41,"drop":917,"km":4.9,"d":"M359.4 37.9L358.8 34L357.1 35.3L350.5 57.2L345 64.8L340.1 77.1L342.6 84.7L345.1 88.2L349.2 90.3L347.1 90.2L348.6 91.8L346.6 92.1L347 98L344.7 97.8L355.1 123.3L357.6 125.6L355.4 130.5L362.7 134.7L357 136.3L359.4 137.9L353.4 139.6L353 143.5L355.9 154.9L360.6 161.3L359.3 163.5L361.9 167.1L360.4 168.3L360.4 170.7L361.7 171.7L360.9 174.3L362.2 174.7L361.1 176.3L362.4 180L364.5 181.6L363.4 183.4L366.3 185.3L364.2 187.2L367.4 189.3L364.8 190.2L364.9 193.6L369.9 199.6L365.1 200.5L367.3 202.9L364.9 204.1L364.9 206.3L362.3 202.7L362.9 213L361.9 213.8L364.3 217.9L369.6 220.3L374.9 218.9L380.2 211.9L386.9 217.5L392.4 217L398.4 212.9L400.1 214.4L395.9 224.5L387.5 228L386.5 230.5L391 240.5L392.8 251.8L385.8 268.1L380.8 273.3L380.2 277.8L376 276.5L383.7 269.1L386.5 263.6L388.8 263.5L386.4 273.1L388.2 278.8L389.9 275.2L391.3 278.9L392.3 276.4L393.4 277L397.6 288L396.3 305L397.8 305.4L402.1 302.4L399.1 307.4L399.9 308L406.1 303.3L406.5 306.3L404.3 313.1L407.1 314.3L405.7 317.7L407.7 317.6L407.6 320.1L406.2 320.9L408.2 321.9L406.8 323.5L408.5 323.4L406.7 325L406.1 327.3L406.9 328.2L407.8 326.8L405.8 331L408.2 330.7L406.7 332.2L408.5 332.7L407.7 335.3L409.4 333.9L409.1 336L411 335.4L410.9 337.7L412.7 336.2L413.8 337.1L413.5 346.2L410.2 355L410.8 359.9L406.4 363.5L398.7 366.2L384.8 367.5L375.5 370.4L364.6 371.6L355.2 370.3L351.9 372L352.5 375L345 377.1L340 377.4L335.3 375.9L337.7 379.2L332.6 380.3L335.3 386L332.3 386.9L327.9 386L326.8 387.2L327.7 394.4L331 397.2L327.2 396.6L329.2 399.6L327.5 399.6L327.2 401.7L323.4 402.6L318.3 397.9L313.8 397.9L312.3 399.4L313.5 401.3L317.8 403L313.2 405.3L312.3 407.7L316.2 411.5L315.7 427.7L318.2 429.3L317.8 433.2L320.7 436.2L319.8 438.8L317.8 435.9"},
    {"type":"flat","dur":549},
    {"type":"lift","dur":314,"name":"Asitzbahn","kind":"gondola","d":"M319.9 430.1L364.6 271.6"},
    {"type":"flat","dur":324},
    {"type":"run","dur":539,"name":"Hang Man II","vmax":37,"drop":483,"km":3,"d":"M364.6 271.3L350.7 261.6L345.7 253.4L341.9 251.2L341.3 258.1L344.3 265.6L343.1 266L340.6 262.1L336.2 259.5L333.5 260.1L336.5 264.8L334 264.6L334 266.4L332.6 266.8L328.9 265.3L329.1 269.3L327.4 268.8L324.9 271L330.1 278.9L330.1 281.3L325.3 281.8L319 277.9L315.9 281L316.2 286L311.4 284.4L312.2 292.3L311 292.3L307.3 289.7L299.6 279.5L293.7 267.8L290.3 265.6L287.6 281.7L289.8 290.1L284.9 315.9L275.9 320.2L270.6 320.9L265.1 319L254.8 320.1L241.1 318.4L233.4 314L227.5 314.2L225.7 315.9L229.7 321.5L227.8 323.6L233.9 329.2L233.4 330.9L230.5 332L232.4 340.5L230.5 345.2L232.7 347.3L232.3 348.9L234.2 349.7L233 351.3L236.5 354L235.3 356.5L240 360.4L237.6 363L241.2 367.5L238.6 372.6L238.3 381.8L243.3 380.5L244.2 390.4L247 397L244.9 401.4L235.7 408.3L232.2 418.5L236.9 432.3L236.4 439.1"},
    {"type":"flat","dur":67},
    {"type":"lift","dur":1037,"name":"Asitzbahn","kind":"gondola","d":"M318.4 434.3L364.4 271.3L359.3 37.9"},
    {"type":"flat","dur":281},
    {"type":"run","dur":1003,"name":"Speedster","vmax":35,"drop":915,"km":4.7,"d":"M358.1 34.8L355.3 39.8L355.1 44.4L350.8 57.2L346.1 62.8L343.5 71.4L339.6 76L341.1 83L349.1 91.1L346.9 90.3L348.7 92.1L346.9 91.8L346.8 97.9L344.6 97.6L354.9 122.8L357.4 125.9L355.4 129.8L357.5 132.8L362.9 134.8L357.3 135.6L357 136.7L359.1 137.9L356.5 138.3L355.7 139.9L353.7 139.3L352.6 141.1L355.2 153.7L360.6 161.4L359.3 163.1L361.7 166.4L360.3 171L362.3 175.3L361 177L362.4 180.2L364.8 181.7L363.3 181.9L363.4 183.1L365.9 184.3L363.8 187.1L367.5 188.7L364.3 190.5L364.5 193L370 198.8L369.2 200.1L364.9 201.1L367.4 203L365 204.1L364.7 206.6L362.8 202.3L362.1 203.5L362.2 214.7L364 218L370.7 220.4L375 218.9L378.1 213.4L381.6 211.7L386.8 217.7L393.7 216.4L397.8 212.7L399.6 213L399.9 216.4L396.8 223.4L386.5 229.2L386.4 232L388.9 234.7L391.5 242.5L392.7 252.3L388 264.5L381.1 273.1L379.6 278L381.7 277.8L384.9 272.5L388.3 280.1L393.2 278.7L394.6 280.3L396.8 289.7L396.3 306.6L399.6 309.1L405 306.3L405.6 309.4L403.9 312.9L408.1 313.8L407.5 316.5L410.2 321.9L408.2 326.5L408.7 331.3L413.5 333.9L414.1 346.4L410.9 355.1L410.9 360.9L407.9 363L398.8 366.7L386.6 367.8L370.2 371.6L353.7 370.8L352.1 371.8L353 375L351.5 376.4L348.7 375.7L344.4 378.1L338.8 377.7L338.2 380.4L334.1 381.8L336 385.1L335.3 386.4L328.2 387.1L329 390.3L327.3 391.7L333.3 399.9L331.5 402.6L326 402.8L323.8 401.2L320 405.7L316.2 425L317.8 435.8"},
    {"type":"flat","dur":402},
  ];
  // </données>
  // durée à l'écran (s) : les runs prennent le temps, les pauses passent vite
  const animDur = (type, real) => ({ lift: 2, run: 3.4, push: 1.6 }[type] || (real > 1200 ? 1.6 : 0.7));
  const HOLD = 6; // pause sur la journée finie avant de recommencer

  const svg = root.querySelector('svg');
  const traceG = svg.querySelector('.rp-trace');
  const dot = svg.querySelector('.rp-dot');
  const halo = svg.querySelector('.rp-halo');

  // ---- segments : temps réel, temps à l'écran, tracé, chiffres ----
  const first = DAY[0].d.slice(1).split('L')[0].split(' ').map(Number);
  let r0 = 0, a0 = 0, last = { x: first[0], y: first[1] }, nRun = 0;
  const SEG = DAY.map(({ type, d, dur: rd, ...more }) => {
    const s = { type, ...more, r0, rd, a0, ad: animDur(type, rd), pos0: last };
    if (d) {
      const el = document.createElementNS(SVGNS, 'path');
      el.setAttribute('d', d);
      el.setAttribute('stroke', COL[type]);
      el.setAttribute('class', `rp-t rp-t-${type}`);
      traceG.appendChild(el);
      s.el = el; s.len = el.getTotalLength();
      s.el.style.strokeDasharray = `${s.len}`;
      const b = el.getPointAtLength(s.len);
      last = { x: b.x, y: b.y };
      if (type === 'run') s.n = ++nRun;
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
    li.innerHTML = `<span class="rp-n">${s.n}</span><span><b>${s.name}</b><span>${clock(s.r0)} · ${mmss(s.rd)} · ↓ ${U ? U.elev(s.drop) : `${nf(s.drop)} m`} · ${U ? U.dist(s.km * 1000) : `${nf(s.km, 1)} km`}</span></span><span class="rp-v">${U ? U.speed(s.vmax)[0] : s.vmax}<small> ${U ? U.speed(s.vmax)[1] : 'km/h'}</small></span>`;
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
    stSub.textContent = s.type === 'lift' ? `${s.name} · ${W[s.kind === 'gondola' ? 'gondola' : 'chair']}`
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
