// Réveil 2046 · bande-annonce animée en temps réel (canvas 2D + Web Audio).
// Classic script on purpose: the page also works when opened by double-click (file://).
(() => {
  'use strict';
  const W = 1280, H = 720, DURATION = 82;
  const cv = document.getElementById('screen');
  const ctx = cv.getContext('2d');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ------------------------------------------------------------ helpers
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const TAU = Math.PI * 2;
  function rr(g, x, y, w, h, r, fill) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); }
  function circle(g, x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); }
  function text(g, s, x, y, { size = 32, color = '#fff', font = 'Segoe UI, system-ui, sans-serif', weight = 600, align = 'center', alpha = 1, spacing = 0, glow = 0 } = {}) {
    g.save(); g.globalAlpha *= alpha; g.font = `${weight} ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle';
    if ('letterSpacing' in g) g.letterSpacing = `${spacing}px`;
    if (glow) { g.shadowColor = color; g.shadowBlur = glow; }
    g.fillStyle = color; g.fillText(s, x, y); g.restore();
  }
  const MONO = 'Cascadia Mono, Consolas, monospace';

  // ------------------------------------------------------------ pre-rendered skylines (drawn once)
  function makeLayer(seed, { w = 2600, minH, maxH, baseY, col, win, green, winP = 0.45 }) {
    const c = document.createElement('canvas'); c.width = w; c.height = H;
    const g = c.getContext('2d'); const r = rng(seed);
    for (let x = 0; x < w;) {
      const tw = 40 + r() * 90, th = minH + r() * (maxH - minH), y = baseY - th;
      const top = r() < 0.4 ? tw / 2 : 6;
      rr(g, x, y, tw, H - y, [top, top, 0, 0], col);
      if (win) { g.fillStyle = win; for (let wy = y + 16; wy < baseY - 8; wy += 16) for (let wx = x + 8; wx < x + tw - 10; wx += 12) if (r() < winP) g.fillRect(wx, wy, 5, 7); }
      if (green && r() < 0.6) { g.fillStyle = '#5fbf7a'; for (let ty = y + 34; ty < baseY - 40; ty += 70 + r() * 60) { g.beginPath(); g.ellipse(x + tw / 2, ty, tw / 2 + 6, 7, 0, 0, TAU); g.fill(); } }
      x += tw + 4 + r() * 30;
    }
    return c;
  }
  const FAR = makeLayer(11, { minH: 200, maxH: 430, baseY: 560, col: '#d9b9dc' });
  const MID = makeLayer(22, { minH: 160, maxH: 380, baseY: 610, col: '#7d5a9e', win: 'rgba(190,245,255,.85)', green: true });
  const NEAR = makeLayer(33, { minH: 110, maxH: 290, baseY: 720, col: '#3d2556', win: 'rgba(255,225,160,.9)', green: true });
  const NIGHT = makeLayer(44, { w: 1400, minH: 60, maxH: 220, baseY: 720, col: '#1e1230', win: 'rgba(255,200,120,.75)', winP: 0.25 });
  const GRAIN = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const d = g.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return c; })();
  const BUF = document.createElement('canvas'); BUF.width = W; BUF.height = H; const bctx = BUF.getContext('2d');

  // ------------------------------------------------------------ tiny 3D engine (canvas 2D, no library)
  // y is up; camera = {x, y, z, yaw, pitch}; faces are depth-sorted (painter's algorithm).
  const FOCAL = 760, NEAR_Z = 4;
  function toCam(p, c) {
    const x = p[0] - c.x, y = p[1] - c.y, z = p[2] - c.z;
    const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    const x1 = x * cy - z * sy, z1 = x * sy + z * cy;
    return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
  }
  const scr = (v) => [W / 2 + (v[0] * FOCAL) / v[2], H / 2 - (v[1] * FOCAL) / v[2]];
  function clipNear(vs) { // Sutherland–Hodgman against the near plane
    const out = [];
    for (let i = 0; i < vs.length; i++) {
      const a = vs[i], b = vs[(i + 1) % vs.length], ina = a[2] >= NEAR_Z, inb = b[2] >= NEAR_Z;
      if (ina) out.push(a);
      if (ina !== inb) { const k = (NEAR_Z - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, NEAR_Z]); }
    }
    return out;
  }
  const LIGHT = [-0.5, 0.75, -0.45];
  const shade = (rgb, k, fog, fogRgb) => `rgb(${rgb.map((c, i) => Math.round(lerp(c * k, fogRgb[i], fog))).join(',')})`;
  // box {x, y?, z, w, d, h, rgb, win?}: pushes its visible faces into items
  function pushBox(items, cam, b, fogRgb, fogDist) {
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2, y0 = b.y || 0, y1 = y0 + b.h;
    const faces = [
      [[0, 1, 0], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]],
      [[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]],
      [[0, 0, -1], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]],
      [[0, 0, 1], [[x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1]]],
      [[-1, 0, 0], [[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]]],
      [[1, 0, 0], [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]]],
    ];
    for (const [n, q] of faces) {
      const c = q[0];
      if (n[0] * (c[0] - cam.x) + n[1] * (c[1] - cam.y) + n[2] * (c[2] - cam.z) >= 0) continue; // back face
      const v = clipNear(q.map((p) => toCam(p, cam)));
      if (v.length < 3) continue;
      const depth = v.reduce((s, p) => s + p[2], 0) / v.length;
      const k = 0.5 + 0.5 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
      items.push({ z: depth, pts: v.map(scr), fill: shade(b.rgb, k, clamp(depth / fogDist) * 0.85, fogRgb), win: b.win && n[1] === 0 && depth < 2200 ? q : null });
    }
  }
  function drawItems(g, items, cam) {
    items.sort((a, b) => b.z - a.z);
    for (const it of items) {
      if (it.draw) { it.draw(g); continue; }
      g.beginPath(); it.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
      g.fillStyle = it.fill; g.fill();
      if (!it.win) continue;
      const q = it.win; // lit window rows, interpolated across the face
      g.strokeStyle = `rgba(255,214,170,${0.75 * (1 - it.z / 2200)})`; g.lineWidth = clamp(900 / it.z, 0.6, 4);
      for (let f = 0.12; f < 0.95; f += 0.09) {
        const a = toCam([lerp(q[0][0], q[3][0], f), lerp(q[0][1], q[3][1], f), lerp(q[0][2], q[3][2], f)], cam);
        const b = toCam([lerp(q[1][0], q[2][0], f), lerp(q[1][1], q[2][1], f), lerp(q[1][2], q[2][2], f)], cam);
        if (a[2] < NEAR_Z || b[2] < NEAR_Z) continue;
        const A2 = scr(a), B2 = scr(b), m = 0.15;
        g.beginPath(); g.moveTo(lerp(A2[0], B2[0], m), lerp(A2[1], B2[1], m)); g.lineTo(lerp(A2[0], B2[0], 1 - m), lerp(A2[1], B2[1], 1 - m)); g.stroke();
      }
    }
  }
  // a camera-facing element placed in the 3D world (billboards, labels, glows)
  function sprite(items, cam, p, fn) { const v = toCam(p, cam); if (v[2] < NEAR_Z * 4) return; const [x, y] = scr(v); items.push({ z: v[2] - 1, draw: (g) => fn(g, x, y, FOCAL / v[2]) }); }

  const PAL3 = [[92, 58, 130], [122, 78, 150], [70, 44, 104], [150, 100, 170], [196, 132, 160]];
  const CITY = (() => {
    const r = rng(5), out = [];
    for (let z = 300; z < 6000; z += 170 + r() * 90) for (const side of [-1, 1]) {
      const w = 90 + r() * 80;
      out.push({ x: side * (210 + w / 2 + r() * 40), z, w, d: 90 + r() * 60, h: 120 + r() * 520, rgb: PAL3[(r() * 5) | 0], win: true });
      if (r() < 0.75) { const w2 = 120 + r() * 120; out.push({ x: side * (560 + r() * 320), z: z + 60, w: w2, d: 120 + r() * 80, h: 300 + r() * 1000, rgb: PAL3[(r() * 5) | 0], win: true }); }
    }
    // the 2046 gate at the end of the avenue (echo of the logo)
    const gate = [196, 120, 150];
    out.push({ x: -190, z: 6200, w: 70, d: 90, h: 440, rgb: gate }, { x: 190, z: 6200, w: 70, d: 90, h: 440, rgb: gate }, { x: 0, y: 440, z: 6200, w: 450, d: 100, h: 80, rgb: [110, 66, 140] });
    return out;
  })();
  const CARS3D = (() => { const r = rng(9); return Array.from({ length: 34 }, (_, i) => ({ x: (r() - 0.5) * 340, y: 180 + r() * 420, z0: r() * 7000, v: (i % 2 ? 1 : -1) * (300 + r() * 500), col: i % 3 ? '255,190,150' : '215,175,255' })); })();
  const SPHERE = Array.from({ length: 280 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 280, rad = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * rad, y, Math.sin(a) * rad]; });
  function sky3D(g, hy) {
    const gr = g.createLinearGradient(0, 0, 0, hy); gr.addColorStop(0, '#2e1a47'); gr.addColorStop(0.55, '#8d5a9e'); gr.addColorStop(1, '#f7b78f');
    g.fillStyle = gr; g.fillRect(0, 0, W, Math.max(0, hy));
    g.save(); g.shadowColor = '#ffd2a8'; g.shadowBlur = 80; circle(g, W / 2, hy - 30, 90, '#ffe0c0'); g.restore();
    const gg = g.createLinearGradient(0, hy, 0, H); gg.addColorStop(0, '#a9709f'); gg.addColorStop(0.08, '#4a2d63'); gg.addColorStop(1, '#22123a');
    g.fillStyle = gg; g.fillRect(0, hy, W, H - hy);
  }
  function quad3D(g, cam, pts, fill) { const v = clipNear(pts.map((p) => toCam(p, cam))); if (v.length < 3) return; g.beginPath(); v.map(scr).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); }
  // the "IF? then" wordmark, drawn (not loaded) so the canvas stays exportable
  function wordmark(g, x, y, size, alpha = 1) {
    g.save(); g.globalAlpha *= alpha; g.textBaseline = 'alphabetic';
    g.font = `900 ${size}px Segoe UI, system-ui, sans-serif`; const wIF = g.measureText('IF').width;
    g.font = `700 ${size * 0.62}px Segoe UI, system-ui, sans-serif`; const wThen = g.measureText('then').width;
    const total = wIF + size * 0.42 + wThen, x0 = x - total / 2;
    g.strokeStyle = '#f6b38a'; g.lineWidth = size * 0.07; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0 - size * 0.4, y + size * 0.18); g.quadraticCurveTo(x, y + size * 0.42, x0 + total + size * 0.3, y + size * 0.08); g.stroke();
    g.font = `900 ${size}px Segoe UI, system-ui, sans-serif`; g.fillStyle = '#fbf0e3'; g.textAlign = 'left'; g.fillText('IF', x0, y);
    g.fillStyle = '#f6b38a'; g.fillText('?', x0 + wIF - size * 0.08, y - size * 0.12);
    g.font = `700 ${size * 0.62}px Segoe UI, system-ui, sans-serif`; g.fillStyle = '#fbf0e3'; g.fillText('then', x0 + wIF + size * 0.42, y);
    g.restore();
  }

  // ------------------------------------------------------------ skies
  function skyDay(g, x, y, w, h) {
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#5b3a8a'); gr.addColorStop(0.6, '#c99bd6'); gr.addColorStop(1, '#f8c49a');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
  }
  function skyNight(g, x, y, w, h) {
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#140a24'); gr.addColorStop(1, '#3a2152'); g.fillStyle = gr; g.fillRect(x, y, w, h);
  }
  function skyMorning(g, x, y, w, h) {
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#7fa3d6'); gr.addColorStop(1, '#f3d1b0'); g.fillStyle = gr; g.fillRect(x, y, w, h);
  }

  // ------------------------------------------------------------ characters & machines
  // Sami, seated behind the desk. lift: 0 = asleep on the desk, 1 = upright.
  function samiSeated(g, lift, eyes, t) {
    const hy = lerp(420, 335, ease(lift)), ty = lerp(425, 382, ease(lift));
    rr(g, 540, ty, 120, 120, [30, 30, 8, 8], '#6c3f8f');         // hoodie
    rr(g, 580, ty - 6, 40, 16, 6, '#e0b48f');                     // neck
    if (lift < 0.5) { g.beginPath(); g.ellipse(600, 446, 85, 16, 0, 0, TAU); g.fillStyle = '#5a3478'; g.fill(); }
    else { circle(g, 548, 452, 13, '#e0b48f'); circle(g, 652, 452, 13, '#e0b48f'); }
    head(g, 600, hy, 1, eyes, lift < 0.5 ? 0.35 : Math.sin(t * 1.3) * 0.04);
  }
  function head(g, x, y, s, eyes, tilt = 0) {
    g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s);
    circle(g, 0, 0, 40, '#e0b48f');
    g.beginPath(); g.arc(0, -6, 42, Math.PI * 1.05, Math.PI * 1.95); g.lineTo(30, -20); g.quadraticCurveTo(0, -34, -32, -18); g.fillStyle = '#2b1d14'; g.fill();
    g.strokeStyle = '#2b1d14'; g.lineWidth = 3; g.lineCap = 'round';
    if (eyes === 'closed') { g.beginPath(); g.moveTo(-20, 4); g.lineTo(-8, 6); g.moveTo(8, 6); g.lineTo(20, 4); g.stroke(); }
    else if (eyes === 'half') { g.beginPath(); g.moveTo(-20, 4); g.lineTo(-8, 4); g.moveTo(8, 4); g.lineTo(20, 4); g.stroke(); circle(g, -14, 7, 3, '#2b1d14'); circle(g, 14, 7, 3, '#2b1d14'); }
    else if (eyes === 'wide') { circle(g, -14, 2, 9, '#fff'); circle(g, 14, 2, 9, '#fff'); circle(g, -14, 2, 4, '#2b1d14'); circle(g, 14, 2, 4, '#2b1d14'); g.beginPath(); g.ellipse(0, 22, 7, 9, 0, 0, TAU); g.fillStyle = '#7a3b2e'; g.fill(); }
    else { circle(g, -14, 3, 4, '#2b1d14'); circle(g, 14, 3, 4, '#2b1d14'); g.beginPath(); g.arc(0, 16, 8, 0.2, Math.PI - 0.2); g.stroke(); }
    g.restore();
  }
  function samiWalking(g, x, y, s, phase, look) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.globalAlpha *= 0.25; g.beginPath(); g.ellipse(20, 4, 46, 9, 0, 0, TAU); g.fillStyle = '#000'; g.fill(); g.globalAlpha /= 0.25;
    const sw = Math.sin(phase) * 18;
    g.strokeStyle = '#2a2f45'; g.lineWidth = 16; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-8, -70); g.lineTo(-8 + sw, 0); g.moveTo(8, -70); g.lineTo(8 - sw, 0); g.stroke();
    rr(g, -30, -160, 60, 98, 22, '#6c3f8f');
    g.strokeStyle = '#6c3f8f'; g.lineWidth = 14;
    g.beginPath(); g.moveTo(-26, -140); g.lineTo(-30 - sw * 0.6, -80); g.moveTo(26, -140); g.lineTo(30 + sw * 0.6, -80); g.stroke();
    g.restore();
    head(g, x + look * 4 * s, y - 196 * s, s * 0.85, 'wide');
  }
  // ARIA, the floating AI assistant.
  function aria(g, x, y, r, t, speaking, visor = 1) {
    g.save();
    if (speaking) for (let i = 0; i < 3; i++) { const k = (t * 0.9 + i / 3) % 1; g.beginPath(); g.arc(x, y, r * (1.1 + k * 1.4), 0, TAU); g.strokeStyle = `rgba(205,160,255,${0.5 * (1 - k)})`; g.lineWidth = 2; g.stroke(); }
    g.shadowColor = '#cda0ff'; g.shadowBlur = r * 0.8;
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#c9dbe3');
    circle(g, x, y, r, gr); g.shadowBlur = 0;
    rr(g, x - r * 0.7, y - r * 0.28, r * 1.4, r * 0.5, r * 0.25, '#14202b');
    g.globalAlpha *= visor; rr(g, x - r * 0.45, y - r * 0.12, r * 0.9, r * 0.16, r * 0.08, '#cda0ff');
    g.restore();
    circle(g, x, y + r * 1.25, r * 0.22, 'rgba(205,160,255,.5)');
  }
  function robot(g, x, y, s, phase, shadowDir) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.globalAlpha *= 0.22; g.beginPath(); g.ellipse(shadowDir * 46, 4, 50, 8, 0, 0, TAU); g.fillStyle = '#000'; g.fill(); g.globalAlpha /= 0.22;
    const sw = Math.sin(phase) * 16;
    g.strokeStyle = '#8b98a8'; g.lineWidth = 12; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-10, -70); g.lineTo(-10 + sw, 0); g.moveTo(10, -70); g.lineTo(10 - sw, 0); g.stroke();
    rr(g, -32, -150, 64, 86, 14, '#e7edf2');
    rr(g, -12, -130, 24, 24, 6, '#cda0ff');
    g.beginPath(); g.moveTo(-30, -140); g.lineTo(-36 - sw * 0.5, -90); g.moveTo(30, -140); g.lineTo(36 + sw * 0.5, -90); g.stroke();
    rr(g, -24, -196, 48, 40, 12, '#e7edf2'); rr(g, -18, -184, 36, 10, 5, '#14202b'); rr(g, -12, -181, 24, 4, 2, '#cda0ff');
    g.restore();
  }
  function flyCar(g, x, y, s, dir, color) {
    g.save(); g.translate(x, y); g.scale(s * dir, s);
    const tr = g.createLinearGradient(-120, 0, -20, 0); tr.addColorStop(0, 'rgba(255,255,255,0)'); tr.addColorStop(1, 'rgba(255,255,255,.55)');
    g.fillStyle = tr; g.fillRect(-120, -3, 100, 6);
    rr(g, -30, -12, 64, 24, 12, color); rr(g, 0, -9, 22, 11, 5, '#f6d9c6'); circle(g, 34, 0, 3, '#fff6c0');
    g.restore();
  }
  function plane(g, x, y, s, nose) {
    g.save(); g.translate(x, y); g.scale(s * nose, s);
    g.fillStyle = '#f4f7fb';
    g.beginPath(); g.moveTo(70, 0); g.quadraticCurveTo(60, -10, 0, -8); g.lineTo(-60, -6); g.lineTo(-74, -26); g.lineTo(-62, -26); g.lineTo(-46, -7); g.lineTo(-60, 6); g.lineTo(60, 8); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(10, 0); g.lineTo(-24, 34); g.lineTo(-10, 34); g.lineTo(30, 2); g.closePath(); g.fillStyle = '#d9e2ec'; g.fill();
    g.fillStyle = '#cda0ff'; for (let i = 0; i < 6; i++) g.fillRect(36 - i * 14, -4, 6, 3);
    g.restore();
  }
  function drone(g, x, y, s, t) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.strokeStyle = '#2c3a59'; g.lineWidth = 4; g.beginPath(); g.moveTo(-26, -6); g.lineTo(26, -6); g.stroke();
    for (const px of [-26, 26]) { g.beginPath(); g.ellipse(px, -10, 16 * Math.abs(Math.sin(t * 30)) + 4, 2, 0, 0, TAU); g.fillStyle = 'rgba(40,50,70,.6)'; g.fill(); }
    rr(g, -12, -10, 24, 12, 4, '#e7edf2'); rr(g, -10, 4, 20, 16, 2, '#c58b4f');
    g.restore();
  }

  // ------------------------------------------------------------ rooms
  function room(g, mode, t, o = {}) {
    const future = mode === '2046';
    // wall + floor
    const wall = g.createLinearGradient(0, 0, 0, 540);
    if (future) { wall.addColorStop(0, '#f2f8f9'); wall.addColorStop(1, '#cfe5ea'); }
    else if (mode === 'morning') { wall.addColorStop(0, '#5b6478'); wall.addColorStop(1, '#4a5163'); }
    else { wall.addColorStop(0, '#1c2233'); wall.addColorStop(1, '#151a28'); }
    g.fillStyle = wall; g.fillRect(0, 0, W, 540);
    g.fillStyle = future ? '#dde9ec' : mode === 'morning' ? '#3d3b40' : '#13151d'; g.fillRect(0, 540, W, 180);
    // window
    g.save(); g.beginPath(); g.rect(780, 70, 400, 320); g.clip();
    if (future) {
      skyDay(g, 780, 70, 400, 320);
      g.drawImage(MID, 300 + (t * 20) % 600, 0, 1000, H, 780, 120, 400, 288);
      for (let i = 0; i < 4; i++) flyCar(g, 780 + ((t * (40 + i * 18) + i * 130) % 520) - 60, 130 + i * 34, 0.35, 1, ['#e85d5d', '#f6c453', '#7ad1a1', '#9b8cf2'][i]);
    } else if (mode === 'morning') {
      skyMorning(g, 780, 70, 400, 320); g.globalAlpha = 0.55; g.drawImage(NIGHT, 0, 0, 900, H, 780, 180, 400, 320); g.globalAlpha = 1;
    } else {
      skyNight(g, 780, 70, 400, 320); g.drawImage(NIGHT, 0, 0, 900, H, 780, 180, 400, 320);
      circle(g, 1100, 130, 18, '#e9e4cf');
    }
    g.restore();
    g.strokeStyle = future ? '#ffffff' : '#0b0d14'; g.lineWidth = 12; g.strokeRect(780, 70, 400, 320);
    if (!future) { g.lineWidth = 6; g.beginPath(); g.moveTo(980, 70); g.lineTo(980, 390); g.stroke(); }
    // old digital clock (still there in 2046: dream anomaly)
    rr(g, 110, 110, 180, 70, 10, '#0c0d10');
    text(g, o.clock || '07:59', 200, 146, { size: 40, color: '#ff4a3d', font: MONO, weight: 700, glow: 8 });
    if (future) {
      // hologram panel replaces the poster + hologram calendar
      g.save(); g.globalAlpha = 0.85; rr(g, 330, 90, 170, 190, 12, 'rgba(205,160,255,.16)'); g.strokeStyle = 'rgba(205,160,255,.8)'; g.lineWidth = 2; g.strokeRect(330, 90, 170, 190);
      for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(205,160,255,.7)'; g.fillRect(348, 120 + i * 24, 40 + ((i * 37 + t * 40) % 100), 6); }
      g.restore();
      text(g, '04 DÉC. 2046', 980, 430, { size: 22, color: '#1e7f99', font: MONO, weight: 700 });
      text(g, '07:12', 980, 458, { size: 18, color: '#1e7f99', font: MONO });
      // plants
      for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(60 + i * 26, 520 - (i % 2) * 14, 20, 34, 0, 0, TAU); g.fillStyle = i % 2 ? '#5fbf7a' : '#48a866'; g.fill(); }
    } else {
      rr(g, 330, 90, 140, 180, 4, mode === 'morning' ? '#d9b44a' : '#8a6d1f');
      text(g, "NUIT DE", 400, 140, { size: 18, color: '#141414', weight: 800 });
      text(g, "L'INFO", 400, 164, { size: 18, color: '#141414', weight: 800 });
      text(g, '2026', 400, 214, { size: 34, color: '#141414', weight: 900 });
    }
    // desk
    rr(g, 300, 450, 600, 20, 6, future ? '#ffffff' : mode === 'morning' ? '#7a5a3e' : '#3a2b20');
    rr(g, 320, 470, 560, 90, 4, future ? '#eaf2f4' : mode === 'morning' ? '#6a4c33' : '#2e2219');
  }
  function laptop(g, t, glow, lines, chat) {
    rr(g, 360, 440, 160, 10, 3, '#9aa3ad');
    g.save(); g.shadowColor = '#7ab8ff'; g.shadowBlur = glow;
    rr(g, 372, 346, 136, 94, 6, '#0e1726'); g.restore();
    for (let i = 0; i < lines; i++) { g.fillStyle = ['#7ad1a1', '#f6c453', '#9bb8ff'][i % 3]; g.fillRect(382 + (i % 3) * 8, 358 + i * 10, 40 + ((i * 53) % 60), 4); }
    if (chat) { rr(g, 380, 380, 120, 46, 8, '#e8f0ff'); text(g, 'Inès : RÉVEILLE-TOI', 440, 395, { size: 10, color: '#1a2a44', weight: 800 }); text(g, 'Rendu dans 1 min !!!', 440, 412, { size: 10, color: '#c0392b', weight: 800 }); }
  }

  // ------------------------------------------------------------ scenes (lt = local time in seconds)
  const SCENES = [
    { a: 0, b: 6, draw: intro },
    { a: 6, b: 10.6, draw: sleep },
    { a: 10.6, b: 13, draw: tunnel },
    { a: 13, b: 22, draw: wake },
    { a: 22, b: 34, draw: city },
    { a: 34, b: 46, draw: street },
    { a: 46, b: 54, draw: montage },
    { a: 54, b: 60, draw: glitch },
    { a: 60, b: 70, draw: reality },
    { a: 70, b: 75, draw: twist },
    { a: 75, b: 82, draw: endCard },
  ];

  function intro(g, lt) {
    g.fillStyle = '#0d0716'; g.fillRect(0, 0, W, H);
    // 3D drift of code particles toward the viewer
    const r = rng(3);
    for (let i = 0; i < 180; i++) {
      const x = (r() - 0.5) * 2400, y = (r() - 0.5) * 1400, z = ((r() * 2000 - lt * 160) % 2000 + 2000) % 2000 + 40;
      const s = FOCAL / z; circle(g, W / 2 + x * s * 0.5, H / 2 + y * s * 0.5, Math.max(0.6, 2.4 * s * 0.5), `rgba(${i % 4 ? '205,160,255' : '246,179,138'},${0.7 * (1 - z / 2040) * prog(lt, 0, 1)})`);
    }
    text(g, '3 DÉCEMBRE 2026 · 23:59', W / 2, 300, { size: 24, color: '#c9a6e0', font: MONO, spacing: 6, alpha: prog(lt, 0.4, 1.4) });
    text(g, "Nuit de l'Info.", W / 2, 360, { size: 46, weight: 300, alpha: prog(lt, 1.6, 2.6) });
    text(g, 'Sami code depuis des heures…', W / 2, 420, { size: 26, weight: 300, color: '#c9d3e6', alpha: prog(lt, 3, 4) });
    if (lt > 0.4 && Math.floor(lt * 2) % 2) g.fillRect(W / 2 + 190, 288, 12, 24);
  }
  function sleep(g, lt) {
    // ends by diving into the laptop screen: the way into the time tunnel
    const z = lerp(1, 1.12, ease(prog(lt, 0, 3.6))) * lerp(1, 7, Math.pow(prog(lt, 3.6, 4.6), 2));
    g.save(); g.translate(440, 393); g.scale(z, z); g.translate(-440, -393);
    const clock = lt > 3.1 && lt < 3.4 ? '20:46' : '07:59'; // a one-frame hint
    room(g, 'night', lt, { clock });
    laptop(g, lt, 30, 8);
    samiSeated(g, 1 - ease(prog(lt, 0.5, 2.2)), lt < 1.6 ? 'half' : 'closed', lt);
    if (lt > 2.3) for (let i = 0; i < 3; i++) text(g, 'z', 660 + i * 26 + Math.sin(lt * 2 + i) * 4, 370 - i * 26 - ((lt * 10) % 10), { size: 22 + i * 6, color: '#c9a6e0', alpha: 0.7 });
    g.restore();
    g.fillStyle = `rgba(18,8,31,${prog(lt, 4, 4.6)})`; g.fillRect(0, 0, W, H);
  }
  // 3D time tunnel: gates shaped like the logo's portal rush past while the year counts up
  function tunnel(g, lt) {
    g.fillStyle = '#12081f'; g.fillRect(0, 0, W, H);
    const travel = lt * 1100 + lt * lt * 500, D = 2400;
    const r = rng(12);
    for (let i = 0; i < 140; i++) { // speed streaks
      const a = r() * TAU, rad = 260 + r() * 500, z = ((r() * D - travel * 1.4) % D + D) % D + 30;
      const s1 = FOCAL / z, s2 = FOCAL / (z + 120);
      g.strokeStyle = `rgba(${i % 3 ? '205,160,255' : '255,200,160'},${0.8 * (1 - z / D)})`; g.lineWidth = 2 * s1 * 0.4 + 0.5;
      g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * rad * s1, H / 2 + Math.sin(a) * rad * s1); g.lineTo(W / 2 + Math.cos(a) * rad * s2, H / 2 + Math.sin(a) * rad * s2); g.stroke();
    }
    const rings = [];
    for (let i = 0; i < 24; i++) rings.push({ i, z: ((i * 100 - travel) % D + D) % D + 40 });
    rings.sort((a, b) => b.z - a.z).forEach(({ i, z }) => {
      const s = FOCAL / z, w = 560 * s, h = 680 * s;
      g.save(); g.translate(W / 2 + Math.sin(z * 0.002 + lt) * 30, H / 2 + 40 * s);
      g.rotate(reduceMotion ? 0 : Math.sin(z * 0.0015 + lt * 0.8) * 0.35);
      g.beginPath(); g.moveTo(-w / 2, h / 2); g.lineTo(-w / 2, -h / 2 + w / 2); g.arc(0, -h / 2 + w / 2, w / 2, Math.PI, 0); g.lineTo(w / 2, h / 2);
      g.strokeStyle = i % 2 ? '#f6b38a' : '#c9a6e0'; g.globalAlpha = clamp(1.2 - z / D); g.lineWidth = Math.max(1, 10 * s); g.shadowColor = g.strokeStyle; g.shadowBlur = 20 * s;
      g.stroke(); g.restore();
    });
    const year = Math.round(lerp(2026, 2046, ease(prog(lt, 0.2, 1.9))));
    text(g, String(year), W / 2, H / 2, { size: 150, weight: 900, color: '#fbf0e3', glow: 40, spacing: 8 });
    text(g, 'VOYAGE DANS LE TEMPS', W / 2, H / 2 + 100, { size: 18, font: MONO, color: '#f6b38a', spacing: 8, alpha: prog(lt, 0.2, 0.6) });
    g.fillStyle = `rgba(255,255,255,${prog(lt, 1.9, 2.4)})`; g.fillRect(0, 0, W, H);
  }
  function wake(g, lt) {
    const z = lerp(1.08, 1, ease(prog(lt, 0, 9)));
    g.save(); g.translate(600, 380); g.scale(z, z); g.translate(-600, -380);
    room(g, '2046', lt, { clock: '08:01' });
    // floating hologram screen instead of the laptop
    g.save(); g.globalAlpha = 0.8; rr(g, 380, 330, 130, 90, 8, 'rgba(205,160,255,.18)'); g.strokeStyle = '#cda0ff'; g.lineWidth = 2; g.strokeRect(380, 330, 130, 90); g.restore();
    const lift = ease(prog(lt, 0.4, 2));
    const eyes = lt < 1.6 ? 'closed' : lt < 2.6 ? 'open' : 'wide';
    samiSeated(g, lift, eyes, lt);
    if (lt > 2.7) text(g, '?!', 600, 260 + Math.sin(lt * 6) * 3, { size: 44, weight: 900, color: '#ff8a3d', alpha: prog(lt, 2.7, 3) });
    const ax = lerp(1350, 760, ease(prog(lt, 3.4, 4.6)));
    aria(g, ax, 300 + Math.sin(lt * 2) * 8, 34, lt, lt > 4.6 && lt < 8.6);
    g.restore();
    g.fillStyle = `rgba(255,255,255,${1 - prog(lt, 0, 1.2)})`; g.fillRect(0, 0, W, H);
  }
  // 3D fly-through of the 2046 avenue, ending through the gate
  function city(g, lt) {
    const p = prog(lt, 0, 12);
    const cam = { x: Math.sin(lt * 0.55) * 60, y: lerp(150, 330, Math.sin(p * Math.PI)) + 40 * p, z: lerp(-300, 6450, p), yaw: reduceMotion ? 0 : Math.sin(lt * 0.45) * 0.12, pitch: -0.06 - 0.08 * Math.sin(p * Math.PI) };
    const hy = H / 2 + FOCAL * Math.tan(cam.pitch);
    sky3D(g, hy);
    plane(g, lerp(-200, 1500, prog(lt, 1, 9)), hy - 250, 1.0, 1);
    plane(g, lerp(-150, 1450, prog(lt, 4, 12)), hy - 190, 0.5, -1); // flies tail-first: dream anomaly
    // road + lane dashes
    quad3D(g, cam, [[-200, 0, cam.z], [200, 0, cam.z], [200, 0, 9000], [-200, 0, 9000]], '#3a2250');
    for (let z = Math.floor(cam.z / 160) * 160; z < cam.z + 4000; z += 160) quad3D(g, cam, [[-6, 0.5, z], [6, 0.5, z], [6, 0.5, z + 80], [-6, 0.5, z + 80]], 'rgba(246,179,138,.7)');
    const fog = [214, 150, 170], items = [];
    for (const b of CITY) if (b.z > cam.z - 300 && b.z < cam.z + 7000) pushBox(items, cam, b, fog, 6500);
    // hologram billboard ("31 février": dream anomaly)
    sprite(items, cam, [-150, 420, 2600], (gg, x, y, s) => {
      gg.save(); gg.globalAlpha = 0.92; gg.shadowColor = '#cda0ff'; gg.shadowBlur = 20 * s;
      rr(gg, x - 160 * s, y - 50 * s, 320 * s, 100 * s, 10 * s, 'rgba(46,26,71,.6)'); gg.restore();
      text(gg, 'BIENVENUE EN 2046', x, y - 16 * s, { size: 26 * s, color: '#f1defe', weight: 800, glow: 10 });
      text(gg, "Aujourd'hui : 31 février · 22 °C", x, y + 22 * s, { size: 16 * s, color: '#f1defe', font: MONO });
    });
    // gate glow + label
    sprite(items, cam, [0, 220, 6210], (gg, x, y, s) => { const gr = gg.createRadialGradient(x, y, 0, x, y, 260 * s); gr.addColorStop(0, 'rgba(255,226,190,.9)'); gr.addColorStop(1, 'rgba(255,226,190,0)'); gg.fillStyle = gr; gg.fillRect(x - 260 * s, y - 260 * s, 520 * s, 520 * s); });
    sprite(items, cam, [0, 480, 6140], (gg, x, y, s) => text(gg, '2046', x, y, { size: 44 * s, weight: 900, color: '#fbf0e3', glow: 12 }));
    // flying cars: light trails
    for (const c of CARS3D) {
      const z = ((c.z0 + lt * c.v) % 7000 + 7000) % 7000 + cam.z - 400;
      const a = toCam([c.x, c.y, z], cam), b = toCam([c.x, c.y, z - Math.sign(c.v) * 140], cam);
      if (a[2] < 160 || b[2] < 160) continue; // skip cars grazing the lens
      items.push({ z: a[2], draw: (gg) => { const A2 = scr(a), B2 = scr(b), s = FOCAL / a[2]; gg.strokeStyle = `rgba(${c.col},.85)`; gg.lineWidth = Math.max(1, 8 * s); gg.lineCap = 'round'; gg.beginPath(); gg.moveTo(...A2); gg.lineTo(...B2); gg.stroke(); circle(gg, A2[0], A2[1], Math.max(1.5, 9 * s), '#fff'); } });
    }
    drawItems(g, items, cam);
    g.fillStyle = `rgba(255,255,255,${Math.max(1 - prog(lt, 0, 0.8), prog(lt, 11.4, 12))})`; g.fillRect(0, 0, W, H);
  }
  function street(g, lt) {
    const cam = lt * 40;
    skyDay(g, 0, 0, W, H);
    g.drawImage(FAR, -200 - cam * 0.2, -60); g.drawImage(MID, -400 - cam * 0.5, 0);
    g.fillStyle = '#c9d3dc'; g.fillRect(0, 560, W, 160);
    g.fillStyle = '#b5c0ca'; for (let x = -((cam) % 120); x < W; x += 120) g.fillRect(x, 600, 60, 4);
    for (let i = 0; i < 2; i++) drone(g, ((lt * 120 + i * 640) % (W + 200)) - 100, 160 + i * 70, 1.1, lt);
    const bots = [[150, 0.9, 1], [430, 1, 1], [820, 0.85, 1], [1080, 1.05, -1], [1240, 0.95, 1]]; // [x, scale, shadow side]
    bots.forEach(([x0, s, sh], i) => {
      const x = ((x0 + lt * (30 + i * 12) * (i % 2 ? -1 : 1)) % (W + 200) + W + 200) % (W + 200) - 100;
      robot(g, x, 660 + (i % 2) * 20, s, lt * 6 + i, sh);
    });
    const sx = lerp(-80, 470, ease(prog(lt, 0, 6)));
    samiWalking(g, sx, 690, 1, lt < 6 ? lt * 7 : 0, Math.sin(lt * 1.5));
    if (lt > 5.4) {
      const a = prog(lt, 5.4, 6.4);
      g.save(); g.globalAlpha = 0.25 * a; g.fillStyle = '#cda0ff';
      g.beginPath(); g.moveTo(960, 700); g.lineTo(890, 330); g.lineTo(1150, 330); g.closePath(); g.fill(); g.restore();
      g.save(); g.globalAlpha = a; aria(g, 1020, 300, 80, lt, lt > 6 && lt < 11.6); g.restore();
    }
    g.fillStyle = `rgba(255,255,255,${1 - prog(lt, 0, 0.7)})`; g.fillRect(0, 0, W, H); // out of the gate
  }
  function montage(g, lt) {
    const i = Math.min(3, Math.floor(lt / 2)), k = lt % 2;
    const cards = [
      ['Des avions électriques', (gg) => { skyDay(gg, 0, 0, W, H); for (let c = 0; c < 5; c++) { gg.globalAlpha = 0.8; gg.beginPath(); gg.ellipse(((c * 300 - lt * 80) % 1600 + 1600) % 1600 - 160, 140 + c * 90, 120, 30, 0, 0, TAU); gg.fillStyle = '#fff'; gg.fill(); gg.globalAlpha = 1; } plane(gg, 640 + k * 40, 330, 3, 1); }],
      ['Des robots qui soignent', (gg) => { gg.fillStyle = '#e9f4f6'; gg.fillRect(0, 0, W, H); rr(gg, 760, 200, 160, 160, 30, '#ff6b6b'); gg.fillStyle = '#fff'; gg.fillRect(822, 225, 36, 110); gg.fillRect(785, 262, 110, 36); robot(gg, 470, 620, 2.2, k * 2, 1); }],
      ['Une IA dans chaque objet', (gg) => { // rotating 3D globe of connected points
        gg.fillStyle = '#1a0e2b'; gg.fillRect(0, 0, W, H);
        const ry = lt * 0.7, rx = 0.35, R = 230, cx = W / 2, cy = 290;
        const pts = SPHERE.map(([x, y, z]) => { const x1 = x * Math.cos(ry) - z * Math.sin(ry), z1 = x * Math.sin(ry) + z * Math.cos(ry); const y1 = y * Math.cos(rx) - z1 * Math.sin(rx), z2 = y * Math.sin(rx) + z1 * Math.cos(rx); const s = 700 / (700 + z2 * R); return [cx + x1 * R * s, cy - y1 * R * s, z2, s]; });
        gg.lineWidth = 1;
        for (let a = 0; a < pts.length; a += 3) { const b = (a + 21) % pts.length; if (pts[a][2] < 0 && pts[b][2] < 0) { gg.strokeStyle = 'rgba(205,160,255,.35)'; gg.beginPath(); gg.moveTo(pts[a][0], pts[a][1]); gg.lineTo(pts[b][0], pts[b][1]); gg.stroke(); } }
        pts.sort((a, b) => b[2] - a[2]).forEach(([x, y, z, s], n) => circle(gg, x, y, 2.6 * s, z < 0 ? (n % 9 ? '#cda0ff' : '#f6b38a') : 'rgba(205,160,255,.25)'));
        for (let o = 0; o < 5; o++) { const a = lt * (0.8 + o * 0.25) + o * 1.3, ex = Math.cos(a) * (R + 70 + o * 18), ez = Math.sin(a); const s = 700 / (700 + ez * R); circle(gg, cx + ex * s, cy + Math.sin(a + o) * 60 * s, 7 * s, '#f6b38a'); }
      }],
      ['Des villes qui respirent', (gg) => { skyDay(gg, 0, 0, W, H); gg.drawImage(MID, -300 - k * 40, 0); for (let w = 0; w < 3; w++) { const x = 300 + w * 330, y = 300; gg.fillStyle = '#f4f7fb'; gg.fillRect(x - 4, y, 8, 320); gg.save(); gg.translate(x, y); gg.rotate(lt * 2 + w); for (let b = 0; b < 3; b++) { gg.rotate(TAU / 3); gg.fillRect(-4, -110, 8, 110); } gg.restore(); circle(gg, x, y, 10, '#dfe6ee'); } }],
    ];
    cards[i][1](g);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, H - 170, W, 170);
    text(g, cards[i][0].toUpperCase(), W / 2, H - 90, { size: 52, weight: 900, spacing: 4, alpha: prog(k, 0.1, 0.4) });
    g.fillStyle = `rgba(255,255,255,${(1 - prog(k, 0, 0.25)) * 0.8})`; g.fillRect(0, 0, W, H); // soft cut, 0.5 Hz: no strobing
  }
  function glitch(g, lt) {
    street(bctx, 11.9);
    const amp = reduceMotion ? 0 : ease(prog(lt, 0, 5)) * 80;
    const r = rng(1 + Math.floor(lt * 3)); // changes 3 times per second at most
    g.drawImage(BUF, 0, 0);
    for (let y = 0; y < H; y += 24) { const dx = (r() - 0.5) * amp * (r() < 0.5 ? 1 : 0); if (dx) g.drawImage(BUF, 0, y, W, 24, dx, y, W, 24); }
    g.fillStyle = `rgba(200,20,40,${0.35 * prog(lt, 0.5, 5)})`; g.fillRect(0, 0, W, H);
    for (let n = 0; n < amp / 4; n++) { g.fillStyle = r() < 0.5 ? 'rgba(205,160,255,.6)' : 'rgba(255,60,80,.6)'; g.fillRect(r() * W, r() * H, r() * 160, r() * 18); }
    if (lt > 1) {
      const off = reduceMotion ? 0 : 6;
      text(g, 'ERREUR', W / 2 - off, 250, { size: 110, weight: 900, color: 'rgba(205,160,255,.8)' });
      text(g, 'ERREUR', W / 2 + off, 250, { size: 110, weight: 900, color: 'rgba(255,60,80,.8)' });
      text(g, 'CE FUTUR N\'EST PAS ENCORE ÉCRIT', W / 2, 340, { size: 26, font: MONO, color: '#fff', spacing: 4, alpha: prog(lt, 2, 2.6) });
    }
    g.fillStyle = `rgba(255,255,255,${prog(lt, 5.3, 6)})`; g.fillRect(0, 0, W, H);
  }
  function reality(g, lt) {
    room(g, 'morning', lt, { clock: lt < 6 ? '08:00' : '08:01' });
    laptop(g, lt, 14, 6, lt > 4);
    // phone ringing on the desk
    const shake = lt < 2.6 && !reduceMotion ? Math.sin(lt * 70) * 4 : 0;
    rr(g, 760 + shake, 432, 50, 18, 4, '#111'); if (lt < 2.6) rr(g, 766 + shake, 435, 38, 12, 2, '#f6c453');
    aria(g, 850, 432, 13, lt, false, 0); // tiny ARIA, switched off, on the desk
    samiSeated(g, ease(prog(lt, 3, 4.6)), lt < 3.4 ? 'closed' : 'half', lt);
    if (lt < 2.6) text(g, 'DRIIIIING !', W / 2 + shake * 2, 120, { size: 64, weight: 900, color: '#f6c453', spacing: 6 });
    g.fillStyle = `rgba(255,255,255,${1 - prog(lt, 0, 0.5)})`; g.fillRect(0, 0, W, H);
  }
  function twist(g, lt) {
    const z = lerp(1, 3.2, ease(prog(lt, 0, 3)));
    g.save(); g.translate(850, 432); g.scale(z, z); g.translate(-850, -432);
    room(g, 'morning', 10, { clock: '08:01' }); laptop(g, 10, 14, 6, true);
    samiSeated(g, 1, 'half', lt);
    const visor = lt > 3.2 && lt < 4.2 ? 1 : 0; // it wakes up, once
    aria(g, 850, 432, 13, lt, false, visor);
    g.restore();
    g.fillStyle = `rgba(0,0,0,${prog(lt, 4.4, 5)})`; g.fillRect(0, 0, W, H);
  }
  function endCard(g, lt) {
    // the logo's 2046 gate, in 3D, under a slow orbiting camera
    const a = reduceMotion ? 0.3 : 0.6 * Math.sin(lt * 0.5) + 0.2, R = 1500;
    const cam = { x: Math.sin(a) * R, y: 260, z: -Math.cos(a) * R, yaw: -a, pitch: -0.02 };
    sky3D(g, H / 2 + FOCAL * Math.tan(cam.pitch));
    const items = [], fog = [214, 150, 170], gate = [196, 120, 150];
    for (const b of [{ x: -190, z: 0, w: 70, d: 90, h: 440, rgb: gate }, { x: 190, z: 0, w: 70, d: 90, h: 440, rgb: gate }, { x: 0, y: 440, z: 0, w: 450, d: 100, h: 80, rgb: [110, 66, 140] }]) pushBox(items, cam, b, fog, 9000);
    sprite(items, cam, [0, 220, 10], (gg, x, y, s) => { const gr = gg.createRadialGradient(x, y, 0, x, y, 300 * s); gr.addColorStop(0, 'rgba(255,226,190,.95)'); gr.addColorStop(1, 'rgba(255,226,190,0)'); gg.fillStyle = gr; gg.fillRect(x - 300 * s, y - 300 * s, 600 * s, 600 * s); });
    const r = rng(7);
    for (let i = 0; i < 26; i++) { const p = [(r() - 0.5) * 3000, r() * 900, (r() - 0.5) * 3000]; sprite(items, cam, p, (gg, x, y, s) => { const al = 0.6 * (0.5 + 0.5 * Math.sin(lt * 2 + i)); circle(gg, x, y, 30 * s, `rgba(246,179,138,${al})`); }); }
    drawItems(g, items, cam);
    g.fillStyle = 'rgba(26,14,43,.55)'; g.fillRect(0, 0, W, H);
    wordmark(g, W / 2, 190, 96, prog(lt, 0.2, 1.2));
    text(g, 'MUSÉE DES NEAR-MISSES PRÉSENTE', W / 2, 262, { size: 16, font: MONO, spacing: 6, color: '#f6b38a', alpha: prog(lt, 0.8, 1.6) });
    text(g, 'RÉVEIL 2046', W / 2, 370, { size: 100, weight: 900, spacing: 14, color: '#fbf0e3', glow: 30, alpha: prog(lt, 1.4, 2.4) });
    text(g, 'Le futur se construit cette nuit.', W / 2, 460, { size: 30, weight: 300, color: '#f6d9c6', alpha: prog(lt, 2.4, 3.2) });
    text(g, "NUIT DE L'INFO 2026 · BANDE-ANNONCE", W / 2, 610, { size: 16, font: MONO, spacing: 6, color: '#c9a6e0', alpha: prog(lt, 3.2, 4) });
  }

  // ------------------------------------------------------------ subtitles (also the page transcript)
  const SUBS = [
    [6.6, 10.4, 'Sami', 'Juste… cinq minutes…'],
    [14.2, 17.2, 'Sami', 'Hein ? Où… où suis-je ?'],
    [17.6, 21.6, 'ARIA', 'Bonjour Sami ! Nous sommes le 4 décembre 2046.'],
    [22.8, 27.6, 'Sami', '2046 ?! Mais hier, on était en 2026 !'],
    [28.2, 33.4, 'ARIA', 'Vingt ans ont passé. Regardez dehors.'],
    [35, 39.4, 'Sami', 'Des robots… partout.'],
    [40, 45.6, 'ARIA', "Ici, l'IA est partout : elle soigne, elle enseigne, elle pilote les avions."],
    [54.6, 59.4, 'ARIA', 'Erreur… ce futur… n’est pas… encore… écrit…'],
    [60.3, 62.8, '', '[Le réveil sonne]'],
    [64.4, 69.4, 'Inès (hors champ)', 'Réveille-toi ! On rend le projet dans une minute !'],
    [70.6, 74.6, 'Sami', '…Ce n’était qu’un rêve ?'],
  ];
  function drawSubs(g, t) {
    const s = SUBS.find(([a, b]) => t >= a && t < b);
    if (!s) return;
    const line = s[2] ? `${s[2]} : ${s[3]}` : s[3];
    g.save(); g.font = '600 30px Segoe UI, system-ui, sans-serif';
    const w = g.measureText(line).width + 40;
    rr(g, W / 2 - w / 2, H - 86, w, 50, 8, 'rgba(0,0,0,.62)'); g.restore();
    text(g, line, W / 2, H - 61, { size: 30, color: s[2] === 'ARIA' ? '#f1defe' : '#fff' });
  }

  // ------------------------------------------------------------ frame
  const state = { t: 0, playing: false, subs: true };
  function render(t) {
    const sc = SCENES.find((s) => t >= s.a && t < s.b) || SCENES.at(-1);
    ctx.save(); sc.draw(ctx, t - sc.a); ctx.restore();
    // film look: grain + vignette
    ctx.save(); ctx.globalAlpha = 0.05; const gx = (Math.random() * 256) | 0, gy = (Math.random() * 256) | 0;
    for (let x = -gx; x < W; x += 256) for (let y = -gy; y < H; y += 256) ctx.drawImage(GRAIN, x, y); ctx.restore();
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 0.95); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    if (state.subs) drawSubs(ctx, t);
  }

  // ------------------------------------------------------------ soundtrack (synthesised, follows the timeline)
  let A = null;
  function initAudio() {
    if (A) { A.ctx.resume(); return; }
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const master = ac.createGain(); master.gain.value = 0.8;
    const speakers = ac.createGain(); master.connect(speakers).connect(ac.destination);
    const rec = ac.createMediaStreamDestination(); master.connect(rec);
    const padGain = ac.createGain(); padGain.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    padGain.connect(lp).connect(master);
    const pads = [0, 1, 2].map(() => { const o = ac.createOscillator(); o.type = 'triangle'; o.connect(padGain); o.start(); return o; });
    const noise = ac.createBufferSource(); const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noise.buffer = nb; noise.loop = true; const noiseGain = ac.createGain(); noiseGain.gain.value = 0; noise.connect(noiseGain).connect(master); noise.start();
    A = { ctx: ac, master, speakers, rec, padGain, lp, pads, noiseGain, lastBeat: -1 };
  }
  // ------------------------------------------------------------ character voices (browser speech synthesis, French)
  // shortcut: speechSynthesis plays outside Web Audio, so voices are not in the .webm export; pre-recorded clips would fix that.
  const synth = window.speechSynthesis;
  const VOICES = { Sami: { male: true }, ARIA: {}, 'Inès (hors champ)': { prefer: /julie|denise|eloise/i } }; // who sounds like whom
  let spoken = -1, voiceRun = 0;
  function pickVoice(male, prefer) {
    const fr = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith('fr'));
    const p = prefer && fr.find((v) => prefer.test(v.name)); if (p) return p;
    const m = fr.find((v) => /paul|henri|claude|thomas|mathieu|daniel|male/i.test(v.name) && !/female/i.test(v.name));
    const f = fr.find((v) => /hortense|julie|denise|eloise|amélie|amelie|audrey|marie|female|google/i.test(v.name));
    return (male ? m || fr[0] : f || fr.find((v) => v !== m) || fr[0]) || null;
  }
  // Emotional delivery, by SUBS index: each line is split into phrases [text, pitch, rate, volume, pause after in ms].
  // Phrase-level pitch/speed/volume changes and real pauses give the prosody that one flat utterance cannot.
  const DELIVERY = {
    0: [['Juste', 0.8, 0.7, 0.7, 450], ['cinq minutes', 0.7, 0.6, 0.45]],                                   // Sami, falling asleep
    1: [['Hein ?', 1.35, 1.0, 1, 350], ['Où', 1.1, 0.85, 0.9, 280], ['où suis-je ?', 1.3, 1.15, 1]],          // confused, scared
    2: [['Bonjour Sami !', 1.95, 1.05, 1, 220], ['Nous sommes le 4 décembre 2046.', 1.7, 0.95, 0.9]],     // ARIA, warm and bright
    3: [['2046 ?!', 1.55, 1.2, 1, 200], ['Mais hier,', 1.2, 1.15, 1, 60], ['on était en 2026 !', 1.4, 1.3, 1]], // shocked
    4: [['Vingt ans ont passé.', 1.55, 0.85, 0.85, 400], ['Regardez dehors.', 1.75, 0.9, 0.9]],             // calm, gentle
    5: [['Des robots', 1.1, 0.8, 0.8, 500], ['partout.', 0.9, 0.7, 0.7]],                                  // awe
    6: [["Ici, l'IA est partout :", 1.7, 1.0, 1, 200], ['elle soigne,', 1.75, 1.05, 1, 90], ['elle enseigne,', 1.8, 1.05, 1, 90], ['elle pilote les avions.', 1.9, 1.0, 1]], // proud
    7: [['Erreur', 1.4, 0.9, 1, 250], ['ce fu', 1.2, 1.3, 0.8, 60], ['ce futur', 1.0, 0.8, 0.8, 250], ["n'est pas", 0.7, 0.7, 0.7, 300], ['encore', 0.45, 0.6, 0.6, 350], ['écrit', 0.1, 0.5, 0.5]], // ARIA breaking down
    9: [['Réveille-toi !', 1.45, 1.3, 1, 120], ['On rend le projet dans une minute !', 1.35, 1.4, 1]],      // Inès, urgent
    10: [['Ce n’était', 0.9, 0.8, 0.65, 350], ['qu’un rêve ?', 1.15, 0.75, 0.65]],                          // wistful, unsure
  };
  function sayLine(i) {
    const run = ++voiceRun, cfg = VOICES[SUBS[i][2]], chunks = DELIVERY[i];
    const jitter = () => 1 + (Math.random() - 0.5) * 0.06; // small natural variation between plays
    const next = (k) => {
      if (run !== voiceRun || k >= chunks.length) return;
      const [txt, pitch, rate, vol = 1, pause = 120] = chunks[k];
      const u = new SpeechSynthesisUtterance(txt);
      u.lang = 'fr-FR'; u.voice = pickVoice(cfg.male, cfg.prefer);
      u.pitch = clamp(pitch * jitter(), 0, 2); u.rate = rate * jitter(); u.volume = vol;
      u.onend = () => setTimeout(() => next(k + 1), pause);
      synth.speak(u);
    };
    synth.cancel(); next(0);
  }
  function updateVoices(t) {
    if (!synth) return;
    const muted = A && A.speakers.gain.value === 0;
    if (!state.playing || muted) { voiceRun++; if (synth.speaking || synth.pending) synth.cancel(); return; } // also stops a chain waiting in a pause
    const i = SUBS.findIndex(([a, b]) => t >= a && t < b - 0.8);
    if (i < 0 || i === spoken || !DELIVERY[i]) return;
    spoken = i; sayLine(i);
  }
  const CHORDS = { night: [110, 130.8, 164.8], future: [261.6, 329.6, 392], glitch: [233.1, 277.2, 349.2], morning: [174.6, 220, 261.6], end: [130.8, 196, 329.6] };
  function blip(freq, when, dur, type = 'triangle', vol = 0.12) {
    const o = A.ctx.createOscillator(), gn = A.ctx.createGain();
    o.type = type; o.frequency.value = freq; gn.gain.setValueAtTime(vol, when); gn.gain.exponentialRampToValueAtTime(0.001, when + dur);
    o.connect(gn).connect(A.master); o.start(when); o.stop(when + dur + 0.05);
  }
  function kick(when) {
    const o = A.ctx.createOscillator(), gn = A.ctx.createGain();
    o.frequency.setValueAtTime(130, when); o.frequency.exponentialRampToValueAtTime(45, when + 0.18);
    gn.gain.setValueAtTime(0.5, when); gn.gain.exponentialRampToValueAtTime(0.001, when + 0.25);
    o.connect(gn).connect(A.master); o.start(when); o.stop(when + 0.3);
  }
  function updateAudio(t) {
    if (!A) return;
    const now = A.ctx.currentTime, on = state.playing;
    const part = t < 13 ? 'night' : t < 54 ? 'future' : t < 60 ? 'glitch' : t < 75 ? 'morning' : 'end';
    CHORDS[part].forEach((f, i) => A.pads[i].frequency.setTargetAtTime(f / 2, now, 0.3));
    A.padGain.gain.setTargetAtTime(on ? (part === 'night' ? 0.05 : part === 'future' ? 0.07 : 0.06) : 0, now, 0.2);
    A.lp.frequency.setTargetAtTime(part === 'glitch' ? 300 + Math.random() * 2000 : 1200, now, 0.05);
    A.noiseGain.gain.setTargetAtTime(on && part === 'glitch' ? 0.04 + 0.1 * prog(t, 54, 59.5) : 0, now, 0.05);
    const beat = Math.floor(t / 0.25);
    if (on && beat !== A.lastBeat) {
      A.lastBeat = beat;
      if (t >= 13 && t < 54) { const ch = CHORDS.future; blip(ch[beat % 3] * (beat % 8 < 4 ? 2 : 1), now, 0.22); if (t >= 22 && beat % 2 === 0) kick(now); }
      if (t >= 60 && t < 62.6) blip(beat % 2 ? 1320 : 1046, now, 0.12, 'square', 0.06);  // alarm
      if (t >= 46 && t < 54 && beat % 8 === 0) blip(880, now, 0.5, 'sawtooth', 0.04);
      if (t >= 75 && beat % 4 === 0) blip(CHORDS.end[(beat / 4) % 3] * 2, now, 1.2, 'sine', 0.08);
    }
  }

  // ------------------------------------------------------------ player
  const $ = (id) => document.getElementById(id);
  const seek = $('seek'), playBtn = $('play'), big = $('bigplay'), timeEl = $('time');
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  seek.max = DURATION;
  function setPlaying(p) {
    state.playing = p;
    if (p) { initAudio(); if (state.t >= DURATION) state.t = 0; }
    playBtn.textContent = p ? '❚❚' : '▶'; playBtn.setAttribute('aria-label', p ? 'Pause' : 'Lecture');
    big.hidden = p;
  }
  function jump(t) { state.t = clamp(t, 0, DURATION); if (A) A.lastBeat = -1; spoken = -1; voiceRun++; synth?.cancel(); }
  playBtn.addEventListener('click', () => setPlaying(!state.playing));
  big.addEventListener('click', () => setPlaying(true));
  cv.addEventListener('click', () => setPlaying(!state.playing));
  seek.addEventListener('input', () => jump(Number(seek.value)));
  $('cc').addEventListener('click', (e) => { state.subs = !state.subs; e.currentTarget.setAttribute('aria-pressed', String(state.subs)); });
  $('mute').addEventListener('click', (e) => {
    initAudio(); const m = A.speakers.gain.value > 0; A.speakers.gain.value = m ? 0 : 1;
    e.currentTarget.textContent = m ? '🔇' : '🔊'; e.currentTarget.setAttribute('aria-label', m ? 'Activer le son' : 'Couper le son');
  });
  $('fs').addEventListener('click', () => { const p = $('player'); document.fullscreenElement ? document.exitFullscreen() : p.requestFullscreen?.(); });
  for (const b of document.querySelectorAll('[data-seek]')) b.addEventListener('click', () => { jump(Number(b.dataset.seek)); setPlaying(true); $('player').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  $('player').addEventListener('keydown', (e) => {
    if (e.target.matches('input')) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'k') { e.preventDefault(); setPlaying(!state.playing); }
    else if (k === 'arrowright') jump(state.t + 5);
    else if (k === 'arrowleft') jump(state.t - 5);
    else if (k === 'f') $('fs').click();
    else if (k === 'm') $('mute').click();
    else if (k === 'c') $('cc').click();
  });

  // transcript in the page, from the same subtitles
  $('transcript').innerHTML = '';
  for (const [a, , who, line] of SUBS) {
    const li = document.createElement('li');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ts'; b.textContent = fmt(a);
    b.addEventListener('click', () => { jump(a); setPlaying(true); });
    li.append(b, document.createTextNode(` ${who ? who + ' : ' : ''}${line}`));
    $('transcript').append(li);
  }

  // ------------------------------------------------------------ export to a real video file
  const exp = $('export'), expStatus = $('export-status');
  let recorder = null;
  exp.addEventListener('click', () => {
    if (!window.MediaRecorder || !cv.captureStream) { expStatus.textContent = "Votre navigateur ne permet pas l'export vidéo. Utilisez Chrome ou Edge."; return; }
    initAudio();
    const stream = new MediaStream([...cv.captureStream(30).getVideoTracks(), ...A.rec.stream.getAudioTracks()]);
    const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
    const chunks = [];
    recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6e6 });
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      const url = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
      expStatus.innerHTML = '';
      const a = document.createElement('a'); a.href = url; a.download = 'reveil-2046-bande-annonce.webm'; a.textContent = 'Télécharger la vidéo (.webm)';
      expStatus.append('Vidéo prête : ', a); a.click();
      exp.disabled = false; recorder = null;
    };
    jump(0); setPlaying(true); recorder.start(1000); exp.disabled = true;
  });

  // ------------------------------------------------------------ loop
  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (state.playing) {
      state.t += dt;
      if (state.t >= DURATION) { state.t = DURATION; setPlaying(false); big.hidden = false; if (recorder) recorder.stop(); }
    }
    render(Math.min(state.t, DURATION - 0.001));
    updateAudio(state.t);
    updateVoices(state.t);
    if (document.activeElement !== seek) seek.value = state.t;
    timeEl.textContent = `${fmt(state.t)} / ${fmt(DURATION)}`;
    if (recorder) expStatus.textContent = `Enregistrement en cours… ${Math.round((state.t / DURATION) * 100)} % (laissez la page ouverte)`;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
