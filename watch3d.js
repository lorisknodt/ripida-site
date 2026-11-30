// Montre connectée générique en 3D (three.js), avec la vraie capture de l'app Ripida à l'écran.
// Modèle construit ici (aucun fichier 3D externe, aucune marque) : boîtier métal arrondi, vitre,
// couronne avec une bague cyan, bouton latéral, bracelet sport incurvé.
// Chargé seulement à l'approche de la section (import dynamique depuis index.html).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// dimensions en millimètres (boîtier d'environ 46 mm)
const W = 40, H = 47, R = 10.5;          // boîtier : largeur, hauteur, rayon des coins
const DEPTH = 6, BEVEL = 2.6;            // épaisseur droite + arrondi des bords (avant et arrière)
const SW = 34.4, SH = 41, SR = 8.2;      // écran (rapport de la capture 416 × 496)

function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// UV d'une forme plane : de 0 à 1 sur sa boîte englobante (pour y poser la capture)
function planarUV(geo) {
  geo.computeBoundingBox();
  const b = geo.boundingBox, pos = geo.attributes.position, uv = [];
  for (let i = 0; i < pos.count; i++) {
    uv.push((pos.getX(i) - b.min.x) / (b.max.x - b.min.x), (pos.getY(i) - b.min.y) / (b.max.y - b.min.y));
  }
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

// bracelet : bande qui part sous le boîtier puis s'enroule vers l'arrière autour d'un poignet
// (arc de cercle) : vue de face, elle fuit derrière la montre comme sur une photo produit.
function strap(dir, mat) {
  const len = 70, w = 27, t = 3, wrist = 21;   // longueur, largeur, épaisseur, rayon du poignet (mm)
  const start = H / 2 - 11;                     // départ caché sous le boîtier
  const straight = 9;                            // partie droite avant la courbe
  const geo = new THREE.ExtrudeGeometry(roundedRect(w, len, 6), { depth: t, bevelEnabled: true, bevelThickness: 0.7, bevelSize: 0.7, bevelSegments: 3, curveSegments: 10, steps: 1 });
  // assez de sommets le long de la bande pour une courbe lisse
  const g = geo.toNonIndexed();
  g.translate(0, len / 2, -t / 2);
  const dense = subdivideAlongY(g, 1.2);
  const pos = dense.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), sAlong = pos.getY(i), zl = pos.getZ(i);
    let y, z;
    if (sAlong <= straight) { y = sAlong; z = zl; }
    else {
      const th = (sAlong - straight) / wrist, r = wrist + zl;
      y = straight + r * Math.sin(th); z = -wrist + r * Math.cos(th);
    }
    pos.setXYZ(i, x, dir * (start + y), z - 1.5);
  }
  dense.computeVertexNormals();
  return new THREE.Mesh(dense, mat);
}

// découpe les triangles trop longs le long de Y (la bande extrudée n'a des sommets qu'aux bouts)
function subdivideAlongY(geo, maxLen) {
  const src = geo.attributes.position, out = [];
  const v = (i) => new THREE.Vector3(src.getX(i), src.getY(i), src.getZ(i));
  const split = (a, b, c) => {
    const ab = a.distanceTo(b), bc = b.distanceTo(c), ca = c.distanceTo(a), m = Math.max(ab, bc, ca);
    if (m <= maxLen || Math.max(Math.abs(a.y - b.y), Math.abs(b.y - c.y), Math.abs(c.y - a.y)) < maxLen) { out.push(a, b, c); return; }
    if (m === ab) { const d = a.clone().lerp(b, 0.5); split(a, d, c); split(d, b, c); }
    else if (m === bc) { const d = b.clone().lerp(c, 0.5); split(a, b, d); split(a, d, c); }
    else { const d = c.clone().lerp(a, 0.5); split(a, b, d); split(d, b, c); }
  };
  for (let i = 0; i < src.count; i += 3) split(v(i), v(i + 1), v(i + 2));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.flatMap((p) => [p.x, p.y, p.z]), 3));
  return g;
}

export function mountWatch(canvas, { screen, anchor, reduce = false, onReady } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));   // écran net sur Retina
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(26, 1, 1, 1000);
  camera.position.set(0, 0, 250);

  // lumières : principale chaude, contre-jour cyan (couleur de Ripida) pour détacher la silhouette
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-60, 80, 120); scene.add(key);
  const rim = new THREE.PointLight(0x00e5ff, 9000, 0, 2); rim.position.set(70, 30, -60); scene.add(rim);
  const fill = new THREE.PointLight(0xa78bfa, 2500, 0, 2); fill.position.set(-80, -60, -30); scene.add(fill);

  const watch = new THREE.Group();
  scene.add(watch);

  const metal = new THREE.MeshPhysicalMaterial({ color: 0x3a3d44, metalness: 1, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const black = new THREE.MeshPhysicalMaterial({ color: 0x050506, metalness: 0, roughness: 0.15, clearcoat: 1 });
  const band = new THREE.MeshPhysicalMaterial({ color: 0x17191c, metalness: 0, roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.6, side: THREE.DoubleSide });

  // boîtier
  const caseGeo = new THREE.ExtrudeGeometry(roundedRect(W - 2 * BEVEL, H - 2 * BEVEL, R - BEVEL), {
    depth: DEPTH, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 10, curveSegments: 24,
  });
  caseGeo.translate(0, 0, -DEPTH / 2);
  watch.add(new THREE.Mesh(caseGeo, metal));
  const front = DEPTH / 2 + BEVEL;

  // dos (capteur arrondi)
  const back = new THREE.Mesh(new THREE.SphereGeometry(15, 48, 24, 0, Math.PI * 2, 0, Math.PI / 5), black);
  back.rotation.x = -Math.PI / 2; back.scale.set(1, 0.35, 1); back.position.z = -front + 0.6;
  watch.add(back);

  // vitre noire (bord de l'écran) puis l'écran lui-même
  const glassGeo = new THREE.ShapeGeometry(roundedRect(W - 3.2, H - 3.2, R - 1.6), 24);
  const glass = new THREE.Mesh(glassGeo, black); glass.position.z = front + 0.2; watch.add(glass);

  const tex = new THREE.TextureLoader().load(screen, () => { render(); onReady && onReady(); });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const scr = new THREE.Mesh(planarUV(new THREE.ShapeGeometry(roundedRect(SW, SH, SR), 24)),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  // assez loin devant la vitre : sinon les deux se mélangent à l'écran (z-fighting)
  scr.position.z = front + 0.45; watch.add(scr);

  // reflet : une bande claire et discrète passe une fois sur la vitre après l'arrivée
  // (pas de voile fixe devant l'écran : il reflétait la scène et délavait la capture)
  const band2d = document.createElement('canvas'); band2d.width = 512; band2d.height = 512;
  const g2 = band2d.getContext('2d');
  const grad = g2.createLinearGradient(0, 512, 512, 0);
  grad.addColorStop(0.40, 'rgba(255,255,255,0)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.12)'); grad.addColorStop(0.60, 'rgba(255,255,255,0)');
  g2.fillStyle = grad; g2.fillRect(0, 0, 512, 512);
  const sweepTex = new THREE.CanvasTexture(band2d);
  sweepTex.wrapS = sweepTex.wrapT = THREE.ClampToEdgeWrapping;
  const sweep = new THREE.Mesh(planarUV(glassGeo.clone()), new THREE.MeshBasicMaterial({ map: sweepTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  sweep.position.z = front + 0.7; watch.add(sweep);

  // couronne (molette striée) + bague cyan, bouton latéral
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 4.2, 40), metal);
  crown.rotation.z = Math.PI / 2; crown.position.set(W / 2 + 1.6, 9, 0); watch.add(crown);
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.42, 0.12, 6, 40), black);
    ring.rotation.y = Math.PI / 2; ring.position.set(W / 2 + 0.2 + i * 0.6, 9, 0); watch.add(ring);
  }
  const accent = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.5, 12, 40), new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 0.6, roughness: 0.3 }));
  accent.rotation.y = Math.PI / 2; accent.position.set(W / 2 + 3.75, 9, 0); watch.add(accent);
  const side = new THREE.Mesh(new RoundedBoxGeometry(1.6, 11, 3.2, 4, 0.7), metal);
  side.position.set(W / 2 + 0.3, -7, 0); watch.add(side);

  // bracelet
  watch.add(strap(1, band));
  watch.add(strap(-1, band));

  // ---------- taille fixe en pixels : la caméra suit la taille du canevas ----------
  // un boîtier de 46 mm ≈ 180 px de haut, quelle que soit la fenêtre
  const pxPerMm = 3.85;
  let restX = 0, restY = 0, offX = 120;   // repos (centre de `anchor`) et départ hors écran, en mm
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = (h / pxPerMm) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // plage de profondeur serrée (la montre bouge d'au plus ~150 mm en profondeur avec le bracelet)
    camera.near = Math.max(1, camera.position.z - 200); camera.far = camera.position.z + 200;
    camera.updateProjectionMatrix();
    const c = canvas.getBoundingClientRect();
    if (anchor) {
      const a = anchor.getBoundingClientRect();
      restX = (a.left + a.width / 2 - (c.left + c.width / 2)) / pxPerMm;
      restY = -(a.top + a.height / 2 - (c.top + c.height / 2)) / pxPerMm;
    }
    // départ : juste au-delà du bord droit de l'écran (bracelet compris)
    offX = (window.innerWidth - (c.left + w / 2)) / pxPerMm + 60 - restX;
    pose(performance.now());
    render();
  }

  // ---------- mouvement ----------
  // Entrée jouée UNE fois (durée fixe, pas liée au défilement) : depuis la droite de l'écran, un
  // tour sur elle-même, freinée à la fin. Ensuite seulement le défilement compte : légère
  // inclinaison, puis départ en fondu vers le haut, sans nouvelle rotation.
  const ENTER_MS = 1400, ENTER_AT = 0.08;      // durée de l'entrée ; progression qui la déclenche
  let target = reduce ? 0.5 : 0, cur = target, running = false, visible = false;
  let enterStart = reduce ? -Infinity : null;  // null : pas encore entrée
  const outQuart = (x) => 1 - Math.pow(1 - x, 4);
  const ease = (x) => x * x * (3 - 2 * x);
  const lerp = THREE.MathUtils.lerp;
  const rest = { ry: -0.23, rx: 0.1, rz: -0.02 };   // presque de face : écran bien lisible
  function pose(now) {
    let x = restX, y = restY, o = 1;
    // inclinaison douce selon le défilement (quelques degrés)
    const t = reduce ? 0 : cur - 0.5;
    let ry = rest.ry + t * 0.45, rx = rest.rx - t * 0.16, rz = rest.rz;
    let e = 1;                                    // avancement de l'entrée (1 = posée)
    // avant l'entrée : hors de l'écran ET invisible (aucune image ne peut apparaître avant l'animation)
    if (enterStart === null) { x = restX + offX; e = 0; o = 0; }
    else if (now - enterStart < ENTER_MS) {
      e = outQuart((now - enterStart) / ENTER_MS);
      x = restX + lerp(offX, 0, e); y = restY + lerp(-8, 0, e); o = Math.min(1, e * 6);
      ry += lerp(2 * Math.PI, 0, e); rz += lerp(0.22, 0, e);
    }
    // départ : fondu et petite montée
    if (!reduce && cur > 0.72) { const k = ease((cur - 0.72) / 0.28); y += lerp(0, 28, k); o = 1 - k; }
    watch.position.set(x, y, 0); watch.rotation.set(rx, ry, rz); canvas.style.opacity = String(o);
    // reflet : un seul passage, juste après l'arrivée
    let off = 2;
    if (enterStart !== null && !reduce) {
      const ph = (now - enterStart - ENTER_MS * 0.8) / 1100;
      if (ph > 0 && ph < 1) off = lerp(-1, 1, ph);
    }
    sweepTex.offset.set(-off, off);
  }
  function render() { renderer.render(scene, camera); }
  // Rendu à la demande : la montre ne bouge que pendant son entrée (et le passage du reflet) ou
  // quand on défile. Le reste du temps, l'image est déjà juste : on arrête de redessiner (aucune
  // différence à l'écran), et setProgress relance au moindre défilement.
  const SWEEP_END = ENTER_MS * 0.8 + 1100;
  function frame(now) {
    if (!visible) { running = false; return; }
    const moving = Math.abs(target - cur) > 0.0005;
    const animating = enterStart !== null && now - enterStart < SWEEP_END + 50;
    cur += (target - cur) * (reduce ? 1 : 0.12);
    if (enterStart === null && !moving) { running = false; return; }   // pas encore entrée : invisible
    pose(now);
    render();
    if (moving || animating) requestAnimationFrame(frame); else running = false;
  }
  function start() { if (!running && visible) { running = true; requestAnimationFrame(frame); } }

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }, { rootMargin: '100px' }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  resize();
  pose(performance.now());
  render();

  return {
    setProgress(p) {
      if (reduce) return;
      target = Math.min(1, Math.max(0, p));
      if (enterStart === null && target > ENTER_AT) enterStart = performance.now();
      start();
    },
    /** arrivée en milieu de section (lien, rechargement) : la montre est déjà posée */
    jump(p) {
      if (reduce) return;
      target = cur = Math.min(1, Math.max(0, p));
      if (enterStart === null && cur > ENTER_AT) enterStart = -Infinity;
      pose(performance.now()); render(); start();
    },
    /** état courant (vérifications dans la console) */
    state() { return { x: +watch.position.x.toFixed(1), restX: +restX.toFixed(1), offX: +offX.toFixed(1), cur: +cur.toFixed(3), target, entered: enterStart, visible, opacity: canvas.style.opacity, w: canvas.clientWidth }; },
    /** rejoue l'entrée (vérifications) */
    replay() { enterStart = performance.now(); start(); },
  };
}
