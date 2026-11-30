// Téléphone générique en 3D (three.js) : un haut de gamme moderne, sans marque ni logo.
// Codes communs à tous les téléphones actuels (tranche plate en métal, bords fins, coins
// arrondis, sans encoche) ; au dos, une pilule verticale à deux objectifs (pas le bloc
// carré à trois objectifs d'un modèle connu). Construit en code, aucun fichier 3D externe.
//  - mountHeroPhone : le téléphone 3D du haut de page, la capture de l'app à l'écran ;
//  - frameOverlay   : le même téléphone vu de face, rendu une fois en image (écran
//                     transparent), posé comme cadre autour des captures et de la vidéo.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// millimètres ; l'écran a le rapport des captures (600 × 1304)
const BW = 71.6, BH = 151.6, BR = 12.2;   // boîtier
const BD = 7.9, EDGE = 1.1;               // épaisseur, arrondi des arêtes (tranche plate)
const SW = 68.0, SH = 147.8, SR = 10.4;   // écran visible
export const PHONE = { BW, BH, SW, SH };

function roundedRect(w, h, r, path = new THREE.Shape()) {
  const x = -w / 2, y = -h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y); path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r); path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h); path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r); path.quadraticCurveTo(x, y, x + r, y);
  return path;
}

function planarUV(geo) {
  geo.computeBoundingBox();
  const b = geo.boundingBox, pos = geo.attributes.position, uv = [];
  for (let i = 0; i < pos.count; i++) {
    uv.push((pos.getX(i) - b.min.x) / (b.max.x - b.min.x), (pos.getY(i) - b.min.y) / (b.max.y - b.min.y));
  }
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

function makeRenderer(canvas, pixelRatio) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !canvas });
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  return renderer;
}

function makeScene(renderer) {
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(-80, 120, 160); scene.add(key);
  const rim = new THREE.PointLight(0x00e5ff, 26000, 0, 2); rim.position.set(110, 40, -90); scene.add(rim);
  const fill = new THREE.PointLight(0xa78bfa, 7000, 0, 2); fill.position.set(-120, -90, -40); scene.add(fill);
  return scene;
}

/**
 * Le téléphone ; `screenTex` : capture à l'écran. `frameOnly` : boîtier percé à l'endroit de
 * l'écran et sans dos, pour le cadre vu de face (l'écran doit rester transparent).
 */
function buildPhone(screenTex, frameOnly = false) {
  const g = new THREE.Group();
  const metal = new THREE.MeshPhysicalMaterial({ color: 0x45484f, metalness: 1, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.25 });
  const glassBlack = new THREE.MeshPhysicalMaterial({ color: 0x030304, metalness: 0, roughness: 0.12, clearcoat: 1 });
  const backGlass = new THREE.MeshPhysicalMaterial({ color: 0x23262b, metalness: 0.2, roughness: 0.55, clearcoat: 0.5 });
  const lensGlass = new THREE.MeshPhysicalMaterial({ color: 0x07080a, metalness: 0.3, roughness: 0.05, clearcoat: 1 });

  // boîtier : tranche plate, arêtes légèrement arrondies
  const outline = roundedRect(BW - 2 * EDGE, BH - 2 * EDGE, BR - EDGE);
  if (frameOnly) outline.holes.push(roundedRect(SW + 0.4, SH + 0.4, SR + 0.2, new THREE.Path()));
  const body = new THREE.ExtrudeGeometry(outline, {
    depth: BD - 2 * EDGE, bevelEnabled: true, bevelThickness: EDGE, bevelSize: EDGE, bevelSegments: 6, curveSegments: 28,
  });
  body.translate(0, 0, -(BD - 2 * EDGE) / 2);
  g.add(new THREE.Mesh(body, metal));
  const front = BD / 2;

  // façade : bord noir fin autour de l'écran (forme percée : l'écran reste libre)
  const bezel = roundedRect(BW - 1.6, BH - 1.6, BR - 0.8);
  bezel.holes.push(roundedRect(SW, SH, SR, new THREE.Path()));
  const face = new THREE.Mesh(new THREE.ShapeGeometry(bezel, 32), glassBlack);
  face.position.z = front + 0.25; g.add(face);

  if (screenTex) {
    const scr = new THREE.Mesh(planarUV(new THREE.ShapeGeometry(roundedRect(SW, SH, SR), 32)),
      new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    // assez loin devant la face du boîtier : sinon les deux se mélangent à l'écran (z-fighting)
    scr.position.z = front + 0.5; g.add(scr);
    // pas d'encoche dessinée : elle faisait trop « iPhone » (2026-11-30)
  }

  if (!frameOnly) addBack(g, metal, backGlass, lensGlass, front);

  // boutons : marche à droite, volume à gauche
  const btn = (h, x, y) => { const m = new THREE.Mesh(new RoundedBoxGeometry(1.4, h, 3.4, 4, 0.6), metal); m.position.set(x, y, 0); g.add(m); };
  btn(18, BW / 2 + 0.35, 28);
  btn(13, -BW / 2 - 0.35, 36);
  btn(13, -BW / 2 - 0.35, 19);
  return g;
}

// dos en verre mat, pilule photo verticale à deux objectifs + flash
function addBack(g, metal, backGlass, lensGlass, front) {
  const back = new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(BW - 1.6, BH - 1.6, BR - 0.8), 32), backGlass);
  back.rotation.y = Math.PI; back.position.z = -front - 0.02; g.add(back);
  const bump = new THREE.Mesh(new RoundedBoxGeometry(17, 38, 2.2, 6, 1.0), backGlass);
  bump.position.set(BW / 2 - 15, BH / 2 - 26, -front - 1.0); g.add(bump);
  for (const dy of [9.5, -4.5]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 1.4, 40), metal);
    ring.rotation.x = Math.PI / 2; ring.position.set(BW / 2 - 15, BH / 2 - 26 + dy, -front - 2.4); g.add(ring);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.4, 40), lensGlass);
    lens.rotation.x = Math.PI / 2; lens.position.set(BW / 2 - 15, BH / 2 - 26 + dy, -front - 3.15); g.add(lens);
  }
  const flash = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.4, 24), new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0x332a10 }));
  flash.rotation.x = Math.PI / 2; flash.position.set(BW / 2 - 15, BH / 2 - 26 - 14.5, -front - 2.25); g.add(flash);
}

/**
 * Cadre vu de face : image PNG (écran transparent) et sa position par rapport à l'écran, en %.
 * Plus appelé par la page (trop coûteux au chargement) : sert à régénérer
 * site/shots/phone-frame.png si le modèle change (density 3) ; reporter alors les % dans le CSS
 * de `.shot::before` (index.html).
 */
export function frameOverlay({ screenPx = 260, density = 3 } = {}) {
  const margin = 2.2;                                   // place pour les boutons (mm)
  const fw = BW + 2 * margin, fh = BH + 2 * margin;
  const pxPerMm = (screenPx / SW) * density;
  const canvas = document.createElement('canvas');
  const renderer = makeRenderer(canvas, 1);
  renderer.setSize(Math.round(fw * pxPerMm), Math.round(fh * pxPerMm), false);
  const scene = makeScene(renderer);
  scene.add(buildPhone(null, true));
  const cam = new THREE.OrthographicCamera(-fw / 2, fw / 2, fh / 2, -fh / 2, 300, 500);
  cam.position.set(0, 0, 400);
  renderer.render(scene, cam);
  const url = canvas.toDataURL('image/png');
  renderer.dispose();
  return {
    url,
    // boîte du cadre exprimée en % de l'écran
    left: (-(fw - SW) / 2 / SW) * 100, top: (-(fh - SH) / 2 / SH) * 100,
    width: (fw / SW) * 100, height: (fh / SH) * 100,
  };
}

/** Téléphone 3D du haut de page. `setProgress(0..1)` : défilement du héros. */
export function mountHeroPhone(canvas, { screen, reduce = false, onReady } = {}) {
  const renderer = makeRenderer(canvas, Math.min(window.devicePixelRatio || 1, 2));
  const scene = makeScene(renderer);
  // plage de profondeur serrée autour du téléphone : précision du tampon de profondeur
  const camera = new THREE.PerspectiveCamera(24, 1, 10, 2000);
  const tex = new THREE.TextureLoader().load(screen, () => { draw(); onReady && onReady(); });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const phone = buildPhone(tex);
  scene.add(phone);

  const pxPerMm = 260 / SW;                  // même taille que les téléphones du reste du site
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const dist = (h / pxPerMm) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, 0, dist);
    camera.near = dist - 120; camera.far = dist + 120;
    camera.updateProjectionMatrix();
    draw();
  }

  let target = 0, cur = 0, running = false, visible = true;
  const t0 = performance.now();
  function pose(now) {
    // de trois quarts au départ, il se tourne vers toi en descendant ; léger flottement
    const k = reduce ? 1 : cur;
    const t = reduce ? 0 : (now - t0) / 1000;
    phone.rotation.set(0.1 - 0.06 * k + Math.sin(t * 0.7) * 0.015, -0.42 + 0.36 * k + Math.sin(t * 0.5) * 0.03, 0.09 - 0.09 * k);
    phone.position.y = reduce ? 0 : Math.sin(t * 0.9) * 1.2;
  }
  function draw() { pose(performance.now()); renderer.render(scene, camera); }
  // Économie sans perte visible : pleine cadence quand le défilement fait tourner le téléphone ;
  // sinon il ne reste que le flottement, très lent (cycle de 7 à 12 s) : 30 images/s suffisent,
  // la différence ne se voit pas, et le travail du navigateur est divisé par deux.
  let lastDraw = 0;
  function frame(now) {
    if (!visible) { running = false; return; }
    const moving = Math.abs(target - cur) > 0.0005;
    cur += (target - cur) * 0.12;
    if (moving || now - lastDraw >= 33) { draw(); lastDraw = now; }
    if (!reduce) requestAnimationFrame(frame); else running = false;
  }
  function start() { if (!running && visible) { running = true; requestAnimationFrame(frame); } }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  resize();
  start();
  return { setProgress(p) { target = Math.min(1, Math.max(0, p)); start(); } };
}
