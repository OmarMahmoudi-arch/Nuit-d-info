// Le Cœur de Mémoire : vitrine 3D (CSS) + fragments de souvenirs 2D (canvas).
// Tant que l'aile 2046 est corrompue, les souvenirs s'échappent du cristal ; une fois restaurée, ils y reviennent.
(() => {
  const box = document.getElementById('showcase'); if (!box) return;
  const vit = box.querySelector('.vitrine'), scene = box.querySelector('.scene');
  const cv = box.querySelector('canvas'), ctx = cv.getContext('2d');
  const status = document.getElementById('core-status');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GLYPHS = ['2007', '2012', '2015', '2019', '2020', '2022', '2029', '2031', '2034', '2039', '2042', '2046', '✦', '◆', '✧'];
  const STATUS = ["fissuré : les souvenirs s'échappent", 'se répare… 1/3', 'se répare… 2/3', 'restauré : les souvenirs reviennent'];

  let ry = -25, rx = -12, drag = null, n = 0, visible = true, W = 0, H = 0, cx = 0, cy = 0, parts = [], tick = 0;
  const pose = () => { vit.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`; };

  // Glisser pour tourner (le défilement vertical reste possible sur mobile grâce à touch-action: pan-y).
  box.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; box.setPointerCapture(e.pointerId); box.classList.add('grabbing'); });
  box.addEventListener('pointermove', e => {
    if (!drag) return;
    ry += (e.clientX - drag.x) * 0.5;
    rx = Math.max(-40, Math.min(20, rx - (e.clientY - drag.y) * 0.3));
    drag = { x: e.clientX, y: e.clientY }; pose();
  });
  const end = () => { drag = null; box.classList.remove('grabbing'); };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);

  function resize() {
    const r = box.getBoundingClientRect(), s = scene.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    W = r.width; H = r.height; cx = s.left - r.left; cy = s.top - r.top;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawn() {
    const g = GLYPHS[Math.random() * GLYPHS.length | 0], size = 10 + Math.random() * 6;
    if (n < 3) { // fuite : du cristal vers le haut, puis effacement
      parts.push({ g, size, x: cx + (Math.random() - .5) * 90, y: cy + (Math.random() - .5) * 70, vx: (Math.random() - .5) * 1.4, vy: -.4 - Math.random() * .7, life: 1, out: true });
    } else {    // retour : depuis les bords vers le cristal
      const a = Math.random() * Math.PI * 2, R = Math.max(W, H) * .55;
      parts.push({ g, size, x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, life: 0, out: false });
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      if (p.out) { p.x += p.vx + Math.sin((p.y + tick) * .03) * .3; p.y += p.vy; p.life -= .005; p.dead = p.life <= 0; }
      else { p.x += (cx - p.x) * .025; p.y += (cy - p.y) * .025; p.life = Math.min(1, p.life + .03); p.dead = Math.hypot(cx - p.x, cy - p.y) < 8; }
      ctx.font = `700 ${p.size}px 'JetBrains Mono', monospace`;
      const fadeIn = p.out ? Math.min(1, (1 - p.life) * 8) : 1; // apparaît doucement au lieu d'encombrer le cristal
      ctx.fillStyle = p.out ? `rgba(90, 62, 43, ${p.life * fadeIn * .85})` : `rgba(31, 111, 134, ${p.life * .9})`;
      ctx.fillText(p.g, p.x, p.y);
    }
    parts = parts.filter(p => !p.dead);
  }

  function frame() {
    if (visible) {
      tick++;
      if (!drag) { ry += .18; pose(); }
      if (tick % 9 === 0 && parts.length < 45) spawn();
      draw();
    }
    requestAnimationFrame(frame);
  }

  document.addEventListener('escape:progress', e => {
    // 4 états visuels (0..3) quel que soit le nombre de niveaux ; 3 = tout restauré
    const k = e.detail.filter(Boolean).length, total = e.detail.length;
    const was = n; n = k === total ? 3 : Math.min(2, Math.round(k * 3 / total));
    box.dataset.n = n; status.textContent = n === 3 || k === 0 ? STATUS[n] : `se répare… ${k}/${total}`;
    if (n === 3 && was < 3) parts = []; // les fuyards repartent dans l'autre sens
  });

  pose();
  if (reduced) return; // vitrine fixe, pas de particules
  resize(); addEventListener('resize', resize);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(box);
  requestAnimationFrame(frame);
})();
