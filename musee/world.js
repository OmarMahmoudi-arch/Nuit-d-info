// Musée 3D jouable (Three.js) : un gardien de nuit en vue à la 3e personne.
// Le registre (pupitre) ouvre la section #salles ; l'ordinateur ouvre #cyber-escape (en surimpression CRT).
// Le monde écoute 'escape:progress' : cristal rouge → cyan, fissures de la porte 2046, ouverture de l'aile.
(() => { // portée privée (le fichier n'est plus un module, pour fonctionner aussi en file://)
'use strict';
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const $ = s => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* navigation privée */ } },
};
const ui = {
  root: $('#world'), canvas: $('#world-canvas'), start: $('#world-start'), status: $('#world-status'), enter: $('#world-enter'),
  say: $('#hud-say'), progress: $('#hud-progress'), interact: $('#hud-interact'), joystick: $('#joystick'),
  card: $('#exhibit-card'), close: $('#overlay-close'),
};
let T = null, world = null, overlay = null;
const solvedNow = () => (typeof solved !== 'undefined' ? solved : []); // `solved` vient de museum.js
const N = () => solvedNow().length; // nombre de niveaux du Cyber Escape

// ---------- bascule 2D / 3D ----------
async function to3D() {
  store.set('museum_mode', '3d');
  document.body.classList.add('mode-3d');
  ui.root.hidden = false; ui.start.hidden = false; ui.enter.disabled = true;
  ui.status.textContent = 'Chargement du musée…';
  if (!world) {
    try {
      T = await import(THREE_URL);
      await document.fonts?.ready;
      world = build();
    } catch (err) {
      ui.status.textContent = "Le musée 3D n'a pas pu se charger (connexion ou WebGL indisponible). Utilisez la version 2D : le Cyber Escape y reste jouable en secours.";
      document.body.classList.add('no-3d'); // seul cas où le Cyber Escape s'affiche hors 3D
      console.error(err);
      return;
    }
  }
  world.setProgress(solvedNow());
  world.renderOnce();
  ui.status.textContent = 'Le musée est ouvert.';
  ui.enter.disabled = false; ui.enter.focus();
}
function to2D() {
  store.set('museum_mode', '2d');
  closeOverlay(true);
  world?.stop();
  document.body.classList.remove('mode-3d');
  ui.root.hidden = true;
  scrollTo(0, 0);
  $('#to-3d').focus();
}
ui.enter.addEventListener('click', () => {
  ui.start.hidden = true; world.start(); ui.canvas.focus();
  world.say("Bzzt… Bonsoir, gardien. Je suis MNÉMO. Le registre des salles est sur le pupitre du grand hall, droit devant.");
});
$('#world-2d').addEventListener('click', to2D);
$('#to-2d').addEventListener('click', to2D);
$('#to-3d').addEventListener('click', to3D);

// ---------- surimpressions (registre, ordinateur, fiche d'œuvre) ----------
function openOverlay(name) {
  overlay = name; world.stop();
  if (name === 'card') { ui.card.hidden = false; $('#card-close').focus(); return; }
  document.body.classList.add('ov-' + name);
  ui.close.hidden = false;
  if (name === 'salles') { window.fitBook?.(); document.getElementById('salles').scrollTop = 0; }
  if (name === 'escape') { document.getElementById('cyber-escape').scrollTop = 0; document.dispatchEvent(new Event('escape:open')); }
  ui.close.focus();
}
function closeOverlay(silent) {
  if (!overlay) return;
  const was = overlay; overlay = null;
  ui.card.hidden = true; ui.close.hidden = true;
  document.body.classList.remove('ov-salles', 'ov-escape');
  if (silent || !document.body.classList.contains('mode-3d')) return;
  world.start(); ui.canvas.focus();
  if (was === 'escape') world.sayProgress();
}
ui.close.addEventListener('click', () => closeOverlay());
$('#card-close').addEventListener('click', () => closeOverlay());
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && overlay) { e.preventDefault(); closeOverlay(); }
});
document.addEventListener('escape:progress', e => world?.setProgress(e.detail));
// Le Cyber Escape ne vit que dans l'ordinateur du musée 3D : les liens « Restaurer » y mènent.
document.addEventListener('click', async e => {
  if (e.target.closest('[data-go-wing]')) {
    closeOverlay();
    return world?.say("La porte de l'aile 2046 est ouverte : droit au nord, derrière le Cœur de Mémoire.");
  }
  if (!e.target.closest('[data-go-escape]') || document.body.classList.contains('no-3d')) return;
  e.preventDefault();
  if (document.body.classList.contains('mode-3d') && world) { closeOverlay(true); return openOverlay('escape'); }
  await to3D();
  world?.say("L'ordinateur du musée est au fond à gauche du grand hall. C'est là qu'Oubli.exe vous attend.");
});

// ---------- construction du monde ----------
function build() {
  const renderer = new T.WebGLRenderer({ canvas: ui.canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene();
  scene.background = new T.Color('#141a3a');
  scene.fog = new T.Fog('#141a3a', 20, 60);
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 120);

  scene.add(new T.HemisphereLight('#fff3dd', '#2a2440', 1.6));
  const moon = new T.DirectionalLight('#cfd8ff', 1.1); moon.position.set(-10, 20, 12); scene.add(moon);

  // textures dessinées dans un canvas (aucune image externe)
  function tex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat, repeat); }
    t.userData = { c }; return t;
  }
  const redraw = (t, draw) => { const c = t.userData.c, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height); t.needsUpdate = true; };
  const marble = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#efe8da'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(120,105,85,${0.08 + Math.random() * 0.18})`; g.lineWidth = 0.6 + Math.random() * 2.4;
      g.beginPath(); g.moveTo(Math.random() * w, 0);
      g.bezierCurveTo(Math.random() * w, h * .3, Math.random() * w, h * .7, Math.random() * w, h); g.stroke();
    }
    g.strokeStyle = 'rgba(90,62,43,.25)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); // joints des dalles
  }, 14);
  const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.75, ...o });
  const M = {
    floor: std('#ffffff', { map: marble, roughness: 0.35 }), hall: std('#ece3d1'), brass: std('#b08d57', { metalness: 0.75, roughness: 0.35 }),
    walnut: std('#5a3e2b'), g2006: std('#d7e6df'), g2016: std('#f7f7f4'), g2026: std('#dce9cf'), g2046: std('#1a2255', { emissive: '#0b1440' }),
    glass: new T.MeshStandardMaterial({ color: '#e8fbff', transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false }),
    marbleWhite: std('#f1ece1', { map: marble, roughness: 0.4 }),
  };

  const colliders = [], rayMeshes = [];
  function box(w, h, d, mat, x, y, z, { solid = true, ray = true } = {}) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); scene.add(m);
    if (solid) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    if (ray) rayMeshes.push(m);
    return m;
  }
  function wall(x1, z1, x2, z2, mat, h = 5) { // mur aligné sur les axes + main courante en laiton
    const t = 0.3, horiz = z1 === z2, len = Math.abs(horiz ? x2 - x1 : z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const w = horiz ? len + t : t, d = horiz ? t : len + t;
    box(w, h, d, mat, cx, h / 2, cz);
    box(w + (horiz ? 0 : .06), .08, d + (horiz ? .06 : 0), M.brass, cx, 1.1, cz, { solid: false, ray: false });
  }
  function lintel(x, z, horiz, mat) { box(horiz ? 4 : .3, 1, horiz ? .3 : 4, mat, x, 4.5, z, { solid: false }); }

  // sol
  const floor = new T.Mesh(new T.PlaneGeometry(70, 70), M.floor); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // grand hall 24×20, galeries ouest (2006), sud (2016), est (2026), aile nord (2046)
  wall(-12, -10, -2, -10, M.hall); wall(2, -10, 12, -10, M.hall);
  wall(-12, 10, -2, 10, M.hall); wall(2, 10, 12, 10, M.hall);
  wall(-12, -10, -12, -2, M.hall); wall(-12, 2, -12, 10, M.hall);
  wall(12, -10, 12, -2, M.hall); wall(12, 2, 12, 10, M.hall);
  wall(-24, -5, -12.2, -5, M.g2006); wall(-24, 5, -12.2, 5, M.g2006); wall(-24, -5, -24, 5, M.g2006);
  wall(12.2, -5, 24, -5, M.g2026); wall(12.2, 5, 24, 5, M.g2026); wall(24, -5, 24, 5, M.g2026);
  wall(-5, 10.2, -5, 22, M.g2016); wall(5, 10.2, 5, 22, M.g2016); wall(-5, 22, 5, 22, M.g2016);
  wall(-6, -22, -6, -10.2, M.g2046); wall(6, -22, 6, -10.2, M.g2046); wall(-6, -22, 6, -22, M.g2046);
  lintel(0, -10, true, M.hall); lintel(0, 10, true, M.hall); lintel(-12, 0, false, M.hall); lintel(12, 0, false, M.hall);

  // tapis de galerie, teinte de l'époque
  function rug(x, z, w, d, color, o = {}) { const m = new T.Mesh(new T.PlaneGeometry(w, d), std(color, o)); m.rotation.x = -Math.PI / 2; m.position.set(x, .01, z); scene.add(m); return m; }
  rug(-18, 0, 11, 9, '#b9d3c8'); rug(0, 16, 9, 11, '#ffffff', { roughness: .9 }); rug(18, 0, 11, 9, '#a9c48c');
  rug(0, 0, 8, 12, '#7a1a2c', { roughness: .95 }); // tapis rouge du hall
  rug(0, -16, 11.6, 11.6, '#0b1033', { emissive: '#0b1440' });
  const grid = new T.GridHelper(11.6, 12, '#3fd8ff', '#1f6f86'); grid.position.set(0, .02, -16); grid.material.transparent = true; grid.material.opacity = 0; scene.add(grid);

  // colonnes
  for (const [x, z] of [[-8, -7], [8, -7], [-8, 6], [8, 6]]) {
    const c = new T.Mesh(new T.CylinderGeometry(.42, .48, 5, 20), M.marbleWhite); c.position.set(x, 2.5, z); scene.add(c);
    box(1.1, .3, 1.1, M.brass, x, .15, z, { ray: false }); box(1.1, .3, 1.1, M.brass, x, 4.85, z, { solid: false, ray: false });
  }

  // lumières d'ambiance
  const light = (color, i, x, y, z, d = 16) => { const l = new T.PointLight(color, i, d, 1.4); l.position.set(x, y, z); scene.add(l); return l; };
  light('#ffd9a0', 30, 0, 4.5, 0, 22); light('#ffe6c4', 18, -18, 4, 0); light('#ffffff', 18, 0, 4, 16); light('#e9ffd0', 18, 18, 4, 0);
  const wingLight = light('#3fd8ff', 0, 0, 4, -16, 18);

  // ---------- textes et panneaux ----------
  const SERIF = "'Cormorant Garamond', Georgia, serif", MONO = "'JetBrains Mono', Consolas, monospace";
  function brassPlate(g, w, h) {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#dcc08c'); gr.addColorStop(.45, '#bf9c62'); gr.addColorStop(.7, '#dcc08c'); gr.addColorStop(1, '#b5935c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = '#6d5330'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  }
  function sign(lines, width, x, y, z, rotY) {
    const t = tex(1024, 200, (g, w, h) => {
      brassPlate(g, w, h); g.fillStyle = '#1f170f'; g.textAlign = 'center';
      g.font = `700 64px ${SERIF}`; g.fillText(lines[0], w / 2, 92);
      if (lines[1]) { g.font = `600 40px ${SERIF}`; g.fillText(lines[1], w / 2, 158); }
    });
    const m = new T.Mesh(new T.PlaneGeometry(width, width * 200 / 1024), new T.MeshBasicMaterial({ map: t })); m.position.set(x, y, z); m.rotation.y = rotY; scene.add(m); return m;
  }
  sign(['SALLE 2006–2016', 'Le monde dans la poche'], 3.6, -11.82, 4.5, 0, Math.PI / 2);
  sign(['SALLE 2026–2036', 'Les années réparation'], 3.6, 11.82, 4.5, 0, -Math.PI / 2);
  sign(['SALLE 2016–2026', 'Voir plus loin'], 3.6, 0, 4.5, 9.82, Math.PI);
  sign(['GRAND HALL', 'Registre · Cœur de Mémoire'], 3.6, 0, 4.5, 10.18, 0);
  function label(text, sub, scale = 1.6) {
    const t = tex(512, 160, (g, w, h) => {
      brassPlate(g, w, h); g.fillStyle = '#3a2a14'; g.textAlign = 'center';
      g.font = `700 34px ${MONO}`; g.fillText(text, w / 2, 58); g.fillStyle = '#1f170f'; g.font = `700 38px ${SERIF}`; g.fillText(sub, w / 2, 118, w - 30);
    });
    const s = new T.Sprite(new T.SpriteMaterial({ map: t })); s.scale.set(scale, scale * 160 / 512, 1); scene.add(s); return s;
  }
  function emoji(ch, color) {
    return tex(128, 128, (g, w, h) => {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `96px 'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif`; g.fillStyle = color || '#000'; g.fillText(ch, w / 2, h / 2 + 6);
    });
  }

  // ---------- interactions ----------
  const interactables = [];
  const addInteract = (x, z, r, label, action) => interactables.push({ x, z, r, label, action });

  // le registre sur son pupitre
  box(.25, 1, .25, M.walnut, -3, .5, -2, { ray: false });
  const lect = new T.Mesh(new T.BoxGeometry(1.1, .08, .8), M.walnut); lect.position.set(-3, 1.08, -2); lect.rotation.x = -.35; scene.add(lect);
  const bookG = new T.Group(); bookG.position.set(-3, 1.16, -2.02); bookG.rotation.x = -.35; scene.add(bookG);
  bookG.add(new T.Mesh(new T.BoxGeometry(1.0, .03, .7), std('#5c1220')));
  for (const s of [-1, 1]) { const p = new T.Mesh(new T.BoxGeometry(.46, .05, .64), std('#fbf7ec')); p.position.set(s * .24, .03, 0); p.rotation.z = s * -.06; bookG.add(p); }
  colliders.push({ minX: -3.6, maxX: -2.4, minZ: -2.5, maxZ: -1.5 });
  light('#ffd98a', 6, -3, 2.2, -2, 4);
  addInteract(-3, -2, 2, 'lire le registre des salles', () => openOverlay('salles'));

  // le Cœur de Mémoire
  const ped = new T.Mesh(new T.CylinderGeometry(.8, .9, 1, 28), M.marbleWhite); ped.position.set(3, .5, -2); scene.add(ped);
  const ring = new T.Mesh(new T.CylinderGeometry(.86, .86, .08, 28), M.brass); ring.position.set(3, 1.02, -2); scene.add(ring);
  const caseG = new T.Mesh(new T.BoxGeometry(1.5, 2, 1.5), M.glass); caseG.position.set(3, 2.05, -2); scene.add(caseG);
  const caseFrame = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.5, 2, 1.5)), new T.LineBasicMaterial({ color: '#b08d57' })); caseFrame.position.copy(caseG.position); scene.add(caseFrame);
  colliders.push({ minX: 2.1, maxX: 3.9, minZ: -2.9, maxZ: -1.1 });
  const crystalMat = new T.MeshStandardMaterial({ color: '#e0405a', emissive: '#e0405a', emissiveIntensity: .9, flatShading: true, roughness: .2, metalness: .1, transparent: true, opacity: .92 });
  const crystal = new T.Mesh(new T.OctahedronGeometry(.45), crystalMat); crystal.scale.y = 1.6; crystal.position.set(3, 2.05, -2); scene.add(crystal);
  const crystalLight = light('#e0405a', 10, 3, 2.2, -2, 8);
  addInteract(3, -2, 2.2, 'examiner le Cœur de Mémoire', () => api.sayProgress(true));

  // souvenirs qui s'échappent du cristal (ou y reviennent)
  const memories = [];
  if (!reduced) {
    const years = ['2007', '2012', '2015', '2019', '2020', '2022', '2029', '2031', '2034', '2039', '2042', '2046', '✦', '✧'];
    years.forEach((y, i) => {
      const t = tex(128, 64, (g, w, h) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 34px ${MONO}`; g.fillStyle = '#ffffff'; g.fillText(y, w / 2, h / 2); });
      const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(.5, .25, 1); scene.add(s);
      memories.push({ s, a: i / years.length * Math.PI * 2, t: Math.random() });
    });
  }

  // l'ordinateur du musée (coin sud-ouest du hall)
  box(1, .8, 2, M.walnut, -11.2, .4, 7);
  box(.8, .75, .85, std('#d9d2bf'), -11.3, 1.2, 7, { solid: false });
  box(.3, .04, .7, std('#cfc7b2'), -10.95, .82, 7, { solid: false, ray: false });
  let blink = true;
  const screenDraw = (g, w, h) => {
    const n = solvedNow().filter(Boolean).length;
    g.fillStyle = '#04140a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5be3a0'; g.font = `700 18px ${MONO}`;
    const lines = ['MNÉMO OS v2046.0.1', '> analyse… Oubli.exe ' + (n === N() ? 'NEUTRALISÉ' : 'DÉTECTÉ'), '> aile 2036-2046 : ' + (n === N() ? 'OUVERTE' : 'CHIFFRÉE'), `> niveaux : ${n}/${N()}`, '', '> appuyez sur E' + (blink ? '_' : '')];
    lines.forEach((l, i) => g.fillText(l, 14, 30 + i * 28));
    for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y, w, 1); }
  };
  const screenTex = tex(320, 220, screenDraw);
  const screen = new T.Mesh(new T.PlaneGeometry(.64, .44), new T.MeshBasicMaterial({ map: screenTex })); screen.position.set(-10.89, 1.22, 7); screen.rotation.y = Math.PI / 2; scene.add(screen);
  light('#5be3a0', 4, -10.4, 1.4, 7, 4);
  label('TERMINAL', 'Ordinateur du musée', 1.4).position.set(-11.1, 2.2, 7);
  addInteract(-10.2, 7, 2, "utiliser l'ordinateur du musée", () => openOverlay('escape'));

  // ---------- vitrines ----------
  const ERA_PED = [() => std('#cfe3da'), i => std(['#D9502F', '#2F6FD1', '#D69A00'][i]), () => std('#7FA35B'), () => std('#0d1440', { emissive: '#1a6c8a', emissiveIntensity: .4 })];
  function vitrine(x, z, era, i, item, corrupted) {
    box(.9, 1, .9, ERA_PED[era](i), x, .5, z, { ray: false });
    if (era === 0) box(.96, .06, .96, M.walnut, x, 1.02, z, { solid: false, ray: false });
    const g = new T.Mesh(new T.BoxGeometry(.8, .9, .8), M.glass); g.position.set(x, 1.5, z); scene.add(g);
    const v = { item, icon: new T.Sprite(new T.SpriteMaterial({ transparent: true })), plate: null, corrupted };
    v.icon.scale.set(.55, .55, 1); v.icon.position.set(x, 1.5, z); scene.add(v.icon);
    v.set = c => {
      v.corrupted = c;
      v.icon.material.map = emoji(c ? '▓' : item.icon, c ? '#A3283C' : null); v.icon.material.needsUpdate = true;
      if (v.plate) scene.remove(v.plate);
      v.plate = label(c ? '20██' : String(item.year), c ? 'DONNÉES CORROMPUES' : item.name); v.plate.position.set(x, 2.35, z);
    };
    v.set(corrupted);
    addInteract(x, z, 1.7, () => `regarder « ${v.corrupted ? 'œuvre corrompue' : item.name} »`, () => showCard(v));
    return v;
  }
  const spots = [
    [[-21, -3], [-21, 0], [-21, 3]],
    [[-3.5, 12.5], [-3.5, 16.5], [3.5, 14.5]],
    [[21, -3], [21, 0], [21, 3]],
  ];
  ROOMS.forEach((room, era) => room.items.forEach((it, i) => vitrine(spots[era][i][0], spots[era][i][1], era, i, it, false)));
  const wingVitrines = WING_2046.map((it, i) => vitrine([-4, 4, -4, 4, 0][i], [-13.5, -13.5, -17.5, -17.5, -20][i], 3, i, it, !solvedNow()[i]));

  function showCard(v) {
    const it = v.item;
    $('#card-icon').textContent = v.corrupted ? '▓' : it.icon;
    $('#card-year').textContent = v.corrupted ? '20██' : it.year;
    $('#card-title').textContent = v.corrupted ? 'Données corrompues' : it.name;
    $('#card-text').textContent = v.corrupted ? "Cette œuvre a été chiffrée par Oubli.exe. L'ordinateur du musée pourrait la restaurer." : it.text;
    $('#card-mnemo').textContent = 'MNÉMO : ' + (v.corrupted ? 'Je ne m\'en souviens plus…' : it.guide);
    openOverlay('card');
  }

  // ---------- la porte de l'aile 2046 ----------
  const doorDraw = (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1b2350'); gr.addColorStop(1, '#0d1236'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b08d57'; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20);
    g.textAlign = 'center'; g.fillStyle = '#ffd15c'; g.font = `700 54px ${SERIF}`; g.fillText('AILE 2036–2046', w / 2, 120);
    g.fillStyle = '#ff7a8a'; g.font = `700 30px ${MONO}`; g.fillText('ACCÈS VERROUILLÉ', w / 2, h / 2); g.fillText('par Oubli.exe', w / 2, h / 2 + 42);
    g.fillStyle = '#8be6ff'; g.font = `24px ${MONO}`; g.fillText('→ ordinateur du musée', w / 2, h - 70);
  };
  const doorMat = std('#ffffff', { map: tex(512, 512, doorDraw), emissive: '#330010', emissiveIntensity: .4 });
  const door = box(4, 4, .25, doorMat, 0, 2, -10);
  const doorCol = colliders[colliders.length - 1];
  const cracks = [[-1.1, 2.6, .5], [.4, 1.5, -.7], [1.2, 3.2, .9], [-.9, 1, 1.3], [1, 2.2, -.3]].map(([x, y, r]) => {
    const m = new T.Mesh(new T.BoxGeometry(1.4, .05, .02), new T.MeshBasicMaterial({ color: '#ff3355' })); m.position.set(x, y, -9.86); m.rotation.z = r; scene.add(m);
    const m2 = m.clone(); m2.scale.x = .55; m2.position.x += .45; m2.position.y -= .35; m2.rotation.z = r - 1.2; scene.add(m2);
    return [m, m2];
  });
  let doorOpen = false, doorTarget = 2;
  addInteract(0, -9, 2.6, () => doorOpen ? null : 'examiner la porte verrouillée',
    () => api.say("Verrouillée par Oubli.exe. Les cinq niveaux du Cyber Escape se trouvent dans l'ordinateur du musée, au fond à gauche du hall."));

  // ---------- le gardien (personnage à la 3e personne) ----------
  const player = new T.Group(); scene.add(player);
  const coat = std('#2b3566'), dark = std('#1a1f3d');
  const body = new T.Mesh(new T.CapsuleGeometry(.28, .55, 4, 12), coat); body.position.y = .9; player.add(body);
  const head = new T.Mesh(new T.SphereGeometry(.21, 20, 14), std('#e6c3a0')); head.position.y = 1.58; player.add(head);
  const cap = new T.Mesh(new T.CylinderGeometry(.22, .23, .12, 20), dark); cap.position.y = 1.74; player.add(cap);
  const brim = new T.Mesh(new T.BoxGeometry(.26, .03, .16), dark); brim.position.set(0, 1.69, .2); player.add(brim);
  const badge = new T.Mesh(new T.BoxGeometry(.08, .08, .02), M.brass); badge.position.set(-.12, 1.12, .27); player.add(badge);
  const legs = [-1, 1].map(s => { const l = new T.Mesh(new T.CylinderGeometry(.08, .08, .5, 10), dark); l.geometry.translate(0, -.25, 0); l.position.set(s * .12, .5, 0); player.add(l); return l; });
  const arm = new T.Group(); arm.position.set(.34, 1.18, 0); player.add(arm);
  const armMesh = new T.Mesh(new T.CylinderGeometry(.06, .06, .42, 8), coat); armMesh.position.y = -.21; arm.add(armMesh);
  const lantern = new T.Mesh(new T.BoxGeometry(.13, .18, .13), new T.MeshStandardMaterial({ color: '#ffcf7a', emissive: '#ffb347', emissiveIntensity: 1.5 })); lantern.position.y = -.5; arm.add(lantern);
  const lanternLight = new T.PointLight('#ffcf7a', 5, 7, 1.6); lanternLight.position.y = -.45; arm.add(lanternLight);
  const shadow = new T.Mesh(new T.CircleGeometry(.4, 20), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .25, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .015; player.add(shadow);
  player.position.set(0, 0, 19); player.rotation.y = Math.PI;

  // ---------- commandes ----------
  const keys = new Set();
  let yaw = 0, joy = { x: 0, y: 0 }, drag = null, running = false;
  const typing = e => e.target.closest?.('input, textarea, select');
  addEventListener('keydown', e => {
    if (!running || overlay || typing(e)) return;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) { keys.add(e.code); e.preventDefault(); }
    if (e.code === 'KeyE' || (e.code === 'Enter' && e.target === ui.canvas)) { e.preventDefault(); near?.action(); }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const capture = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ } };
  ui.canvas.addEventListener('pointerdown', e => { drag = e.clientX; capture(ui.canvas, e); ui.canvas.focus(); });
  ui.canvas.addEventListener('pointermove', e => { if (drag === null) return; yaw -= (e.clientX - drag) * .006; drag = e.clientX; });
  ui.canvas.addEventListener('pointerup', () => { drag = null; });
  ui.interact.addEventListener('click', () => near?.action());
  if (coarse) {
    ui.joystick.hidden = false;
    const knob = ui.joystick.firstElementChild;
    const jmove = e => {
      const r = ui.joystick.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const k = Math.min(1, Math.hypot(dx, dy) / 50) / (Math.hypot(dx, dy) || 1);
      joy = { x: dx * k, y: dy * k }; knob.style.transform = `translate(${joy.x * 40}px, ${joy.y * 40}px)`;
    };
    let jActive = false;
    ui.joystick.addEventListener('pointerdown', e => { jActive = true; capture(ui.joystick, e); jmove(e); });
    ui.joystick.addEventListener('pointermove', e => { if (jActive) jmove(e); });
    const jend = () => { jActive = false; joy = { x: 0, y: 0 }; knob.style.transform = ''; };
    ui.joystick.addEventListener('pointerup', jend); ui.joystick.addEventListener('pointercancel', jend);
  }

  const R = .35;
  const blocked = (x, z) => colliders.some(c => x > c.minX - R && x < c.maxX + R && z > c.minZ - R && z < c.maxZ + R);

  // ---------- boucle ----------
  let last = 0, phase = 0, near = null, clock = 0, frames = 0, fpsT = 0, screenT = 0, inWing = false;
  const ray = new T.Raycaster(), camTarget = new T.Vector3(), camWant = new T.Vector3(), dir = new T.Vector3();
  function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();

  function update(dt) {
    clock += dt;
    // déplacement relatif à la caméra
    if (keys.has('ArrowLeft')) yaw += dt * 2;
    if (keys.has('ArrowRight')) yaw -= dt * 2;
    let fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - joy.y;
    let side = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + joy.x;
    const len = Math.hypot(fwd, side); if (len > 1) { fwd /= len; side /= len; }
    const vx = (-Math.sin(yaw) * fwd + Math.cos(yaw) * side) * 4.5 * dt, vz = (-Math.cos(yaw) * fwd - Math.sin(yaw) * side) * 4.5 * dt;
    const moving = Math.abs(vx) + Math.abs(vz) > 1e-4;
    if (moving) {
      const p = player.position;
      if (!blocked(p.x + vx, p.z)) p.x += vx;
      if (!blocked(p.x, p.z + vz)) p.z += vz;
      const want = Math.atan2(vx, vz); let d = want - player.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); player.rotation.y += d * Math.min(1, dt * 12);
      phase += dt * 9;
    }
    const swing = reduced || !moving ? 0 : Math.sin(phase);
    legs[0].rotation.x = swing * .6; legs[1].rotation.x = -swing * .6; arm.rotation.x = -swing * .35;
    body.position.y = .9 + Math.abs(swing) * .04;

    // caméra à la 3e personne, rapprochée si un mur la masque
    camTarget.set(player.position.x, 1.4, player.position.z);
    camWant.set(camTarget.x + Math.sin(yaw) * 6.5, 3.4, camTarget.z + Math.cos(yaw) * 6.5);
    dir.subVectors(camWant, camTarget); const dist = dir.length(); dir.normalize();
    ray.set(camTarget, dir); ray.far = dist;
    const hit = ray.intersectObjects(rayMeshes, false)[0];
    if (hit) camWant.copy(camTarget).addScaledVector(dir, Math.max(.8, hit.distance - .3));
    if (reduced || dt === 0) camera.position.copy(camWant); else camera.position.lerp(camWant, 1 - Math.exp(-dt * 8));
    camera.lookAt(camTarget);

    // cristal, souvenirs, porte, terminal
    crystal.rotation.y += dt * (reduced ? .2 : .8);
    if (!reduced) crystal.position.y = 2.05 + Math.sin(clock * 1.6) * .08;
    const n = solvedNow().filter(Boolean).length;
    const done = n === N();
    if (!done && !reduced) { crystalMat.emissiveIntensity = Math.random() < .04 ? .3 : .9; doorMat.emissiveIntensity = .3 + Math.random() * .4; }
    for (const m of memories) {
      m.t = (m.t + dt * .18) % 1;
      const out = !done, t = m.t, r = out ? t * 1.6 : (1 - t) * 3.2;
      m.s.position.set(3 + Math.sin(m.a + t) * r, 2.05 + (out ? t * 3 : (1 - t) * 1.5), -2 + Math.cos(m.a + t) * r);
      m.s.material.opacity = out ? (1 - t) * .8 : t * .9;
      m.s.material.color.set(out ? '#ff9aa8' : '#8be6ff');
    }
    door.position.y += (doorTarget - door.position.y) * Math.min(1, dt * 2);
    if ((screenT += dt) > .5) { screenT = 0; blink = !blink; redraw(screenTex, screenDraw); }

    // entrée dans l'aile restaurée
    const nowInWing = player.position.z < -10.5;
    if (nowInWing && !inWing) api.say("Bienvenue en 2046. Tout ce que vous voyez ici, vous l'avez sauvé.");
    inWing = nowInWing;

    // objet le plus proche
    let best = null, bd = Infinity;
    for (const it of interactables) {
      const d = Math.hypot(player.position.x - it.x, player.position.z - it.z);
      const lab = typeof it.label === 'function' ? it.label() : it.label;
      if (lab && d < it.r && d < bd) { best = { action: it.action, lab }; bd = d; }
    }
    if (best?.lab !== near?.lab) {
      near = best; ui.interact.hidden = !near;
      if (near) ui.interact.textContent = (coarse ? 'Interagir : ' : 'E · ') + near.lab;
    }
  }

  function loop(t) {
    if (!running) return;
    const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
    update(dt); renderer.render(scene, camera);
    frames++; fpsT += dt; if (fpsT >= 1) { window.__museumFps = Math.round(frames / fpsT); frames = 0; fpsT = 0; }
    requestAnimationFrame(loop);
  }

  let sayTimer;
  const api = {
    start() { if (running) return; running = true; last = 0; requestAnimationFrame(loop); },
    stop() { running = false; keys.clear(); joy = { x: 0, y: 0 }; },
    renderOnce() { update(0); renderer.render(scene, camera); },
    tick(dt) { update(dt); renderer.render(scene, camera); }, // pour les tests (onglet en arrière-plan = pas de rAF)
    say(text) { ui.say.textContent = text; clearTimeout(sayTimer); sayTimer = setTimeout(() => { ui.say.textContent = ''; }, 7000); },
    sayProgress(fromCrystal) {
      const n = solvedNow().filter(Boolean).length;
      api.say(n === N() ? "Le Cœur de Mémoire brille à nouveau. La porte de l'aile 2046 est ouverte !"
        : fromCrystal ? `Le Cœur de Mémoire est fissuré : ${n}/${N()} souvenirs restaurés. Les niveaux sont dans l'ordinateur du musée.`
          : `Mémoire restaurée : ${n}/${N()}.${n ? ' Une fissure de la porte vient de disparaître.' : ''}`);
    },
    setProgress(arr) {
      const n = arr.filter(Boolean).length;
      const all = n === arr.length;
      ui.progress.textContent = `Mémoire restaurée : ${n}/${arr.length}`;
      const c = new T.Color('#e0405a').lerp(new T.Color('#3fd8ff'), n / arr.length);
      crystalMat.color.copy(c); crystalMat.emissive.copy(c); crystalMat.emissiveIntensity = all ? 1.3 : .9; crystalLight.color.copy(c);
      cracks.forEach((pair, i) => pair.forEach(m => { m.visible = i >= n; }));
      wingVitrines.forEach((v, i) => { if (v.corrupted === !!arr[i]) v.set(!arr[i]); });
      redraw(screenTex, screenDraw);
      const open = all;
      if (open !== doorOpen) {
        doorOpen = open; doorTarget = open ? -2.1 : 2;
        doorMat.emissiveIntensity = open ? 0 : .4;
        const i = colliders.indexOf(doorCol);
        if (open && i >= 0) colliders.splice(i, 1);
        if (!open && i < 0) { colliders.push(doorCol); if (player.position.z < -10) player.position.set(0, 0, -7); }
        wingLight.intensity = open ? 26 : 0; grid.material.opacity = open ? .7 : 0;
      }
    },
    debug: { player, get yaw() { return yaw; }, set yaw(v) { yaw = v; }, keys },
  };
  return api;
}

// démarrage : la 3D par défaut, sauf si le visiteur a choisi la 2D
if (store.get('museum_mode') !== '2d') to3D();
window.__museum = () => world;
})();
