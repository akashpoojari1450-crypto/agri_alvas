/* AgriConnect landing page, dark premium style.
   Replaces authScreen() from app.js: same login (OTP / buyer / admin) but opened from a slide-in panel.
   Hero = animated golden-hour farm scene drawn in code. If you add frontend/img/hero.jpg it is used instead (real photo).
   All the numbers shown come from the live backend (/api/public/stats and /api/config); the "Farm insights" card and the
   dashboard preview are labelled as samples. */
(function () {
  'use strict';
  const RM = () => document.documentElement.classList.contains('calm');
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  const I = {  // icons (stroke, currentColor)
    leaf: '<path d="M5 19c0-8 5-14 14-14 0 9-6 14-14 14Z"/><path d="M5 19c3-5 6-8 10-10"/>',
    gavel: '<path d="m14 5 5 5"/><path d="m11 8 5 5"/><path d="m8 11 5 5"/><path d="M4 20l7-7"/><path d="m12.5 3.5 8 8-2 2-8-8z"/>',
    drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"/>',
    chart: '<path d="M4 19V5"/><path d="M4 19h16"/><path d="m7 15 4-5 3 3 5-7"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<path d="m5 12 4 4 10-10"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><path d="M16 5a3 3 0 0 1 0 6M18 14c2 .6 3.5 2.6 3.5 5"/>',
    box: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    sprout: '<path d="M12 21v-9"/><path d="M12 12c0-4 3-6 7-6 0 4-3 6-7 6Z"/><path d="M12 15c0-3-2-5-6-5 0 3 2 5 6 5Z"/>',
    play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
    home: '<path d="M3 11l9-7 9 7v9H3z"/>', field: '<path d="M3 18 8 8h8l5 10z"/><path d="M6 14h12"/>', bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'
  };
  const svg = (k, c, w) => `<svg class="${c || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 1.7}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;

  /* ======================================================= hero scene (golden hour, terraced hills) */
  function heroScene(host) {
    const cv = host.querySelector('canvas'); if (!cv) return () => {};
    const ctx = cv.getContext('2d'); let W = 0, H = 0, T = 0, last = 0, raf = 0, alive = true, mx = 0, tmx = 0, my = 0, tmy = 0;
    const mobile = innerWidth < 760;
    const dust = Array.from({ length: mobile ? 26 : 56 }, (_, i) => ({ x: hash(i + 1), y: hash(i + 77), s: .3 + hash(i + 9) * .9, r: .7 + hash(i + 31) * 1.8, p: hash(i + 5) * 6.3 }));
    const clouds = Array.from({ length: 5 }, (_, i) => ({ x: hash(i * 3 + 1), y: .05 + hash(i * 3 + 2) * .2, sc: .7 + hash(i * 3 + 3) * .8, sp: 4 + hash(i + 8) * 6, k: i % 3 }));
    let birds = [], nextBird = 5, sprites = [];
    function makeSprites() {
      sprites = [0, 1, 2].map((k) => {
        const c = document.createElement('canvas'); c.width = 360; c.height = 170; const g = c.getContext('2d');
        [[90, 100, 46], [138, 80, 56], [190, 92, 52], [240, 100, 42], [170, 106, 50], [120, 108, 40]].forEach((b, i) => {
          const x = b[0] + (hash(k * 9 + i) - .5) * 26, y = b[1] + (hash(k * 7 + i) - .5) * 10, r = b[2] * (.85 + hash(k + i) * .4);
          const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,214,160,.9)'); q.addColorStop(.6, 'rgba(255,190,130,.4)'); q.addColorStop(1, 'rgba(255,190,130,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
        }); return c;
      });
    }
    makeSprites();
    function size() { const dpr = Math.min(devicePixelRatio || 1, mobile ? 1.4 : 1.6); W = host.clientWidth || innerWidth; H = host.clientHeight || 600; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (RM()) draw(0); }
    const ridge = (base, amp, fr, ph, off, fill) => { ctx.beginPath(); ctx.moveTo(-10, H); for (let x = -10; x <= W + 10; x += 8) ctx.lineTo(x, base + Math.sin((x + off) * fr + ph) * amp + Math.sin((x + off) * fr * 2.7 + ph * 2) * amp * .35 + Math.sin((x + off) * fr * 6.1) * amp * .08); ctx.lineTo(W + 10, H); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
    function leaf(x, y, len, w, rot, c1, c2) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      const g = ctx.createLinearGradient(0, -w, len, w); g.addColorStop(0, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(len * .25, -w * 1.15, len * .75, -w * .95, len, 0); ctx.bezierCurveTo(len * .75, w * .95, len * .25, w * 1.15, 0, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(190,225,120,.28)'; ctx.lineWidth = Math.max(1, w * .07); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * .5, -w * .08, len * .96, 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(190,225,120,.12)'; ctx.lineWidth = 1; for (let i = 1; i < 6; i++) { const p = i / 6; ctx.beginPath(); ctx.moveTo(len * p, 0); ctx.lineTo(len * (p + .1), -w * .7 * Math.sin(p * 3)); ctx.moveTo(len * p, 0); ctx.lineTo(len * (p + .1), w * .7 * Math.sin(p * 3)); ctx.stroke(); }
      ctx.restore();
    }
    function terraces(t) {
      const u = H / 700, cx = W * .3, topY = (x) => H * .52 - H * .11 * Math.exp(-Math.pow((x - cx) / (W * .24), 2)) + Math.max(0, (x - W * .5)) * .3;
      const step = H * .021; let prev = null;
      for (let k = 0; k < 20; k++) {
        const yk = (x) => topY(x) + k * step * (1 + k * .09) + Math.sin(x * .011 + k * 1.3) * H * .0075 * (1 + k * .15);
        if (yk(0) > H + 40 && yk(W) > H + 40) break;
        ctx.beginPath(); ctx.moveTo(-6, H + 10);
        for (let x = -6; x <= W + 6; x += 10) ctx.lineTo(x, yk(x));
        ctx.lineTo(W + 6, H + 10); ctx.closePath();
        const g = ctx.createLinearGradient(0, topY(cx), 0, H); const f = Math.min(1, k / 12);
        ctx.fillStyle = 'rgb(' + (46 + f * 6 + (k % 2) * 10 | 0) + ',' + (84 - f * 28 + (k % 2) * 14 | 0) + ',' + (36 - f * 12 | 0) + ')'; ctx.fill();
        /* lit upper edge + soft shadow line */
        ctx.strokeStyle = 'rgba(214,226,110,' + (.3 - f * .18) + ')'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let x = -6; x <= W + 6; x += 10) (x < 0 ? ctx.moveTo(x, yk(x)) : ctx.lineTo(x, yk(x))); ctx.stroke();
        /* tea-bush row */
        const sp = (7 + k * 2.4) * (mobile ? 1.3 : 1), by = (x) => yk(x) + step * (1 + k * .09) * .5;
        if (k > 0) {
          ctx.beginPath(); for (let x = -4; x < W + 8; x += sp) { const xx = x + (hash(x * .13 + k) - .5) * sp * .5 + Math.sin(t * .9 + x * .02 + k) * .9, yy = by(xx), rx = sp * .62, ry = sp * .34; ctx.moveTo(xx + rx, yy); ctx.ellipse(xx, yy, rx, ry, 0, 0, 6.3); }
          ctx.fillStyle = 'rgba(28,66,30,.95)'; ctx.fill();
          ctx.beginPath(); for (let x = -4; x < W + 8; x += sp) { const xx = x + (hash(x * .13 + k) - .5) * sp * .5 + Math.sin(t * .9 + x * .02 + k) * .9, yy = by(xx) - sp * .12; ctx.moveTo(xx + sp * .34, yy); ctx.ellipse(xx, yy, sp * .34, sp * .17, 0, 0, 6.3); }
          ctx.fillStyle = 'rgba(122,168,52,' + (.55 - f * .3) + ')'; ctx.fill();
        }
        prev = yk;
      }
      /* trees */
      const tree = (x, s, tall) => { const y = topY(x) + s * .35; ctx.fillStyle = '#1d2a1a'; ctx.fillRect(x - s * .03, y - s * (tall ? .5 : .3), s * .06, s * (tall ? .55 : .35)); ctx.fillStyle = '#25401f'; [[0, -(tall ? .85 : .55), tall ? .2 : .3], [-.17, -(tall ? .62 : .42), .2], [.17, -(tall ? .62 : .42), .2]].forEach((c) => { ctx.beginPath(); ctx.arc(x + c[0] * s, y + c[1] * s, c[2] * s, 0, 6.3); ctx.fill(); }); ctx.fillStyle = 'rgba(170,200,70,.22)'; ctx.beginPath(); ctx.arc(x - s * .06, y - s * (tall ? .9 : .62), s * .1, 0, 6.3); ctx.fill(); };
      tree(W * .38, 74 * u, true); tree(W * .18, 52 * u); tree(W * .5, 46 * u);
      /* little hut */
      const hx = W * .245, hy = topY(hx) + 40 * u; ctx.fillStyle = '#4a3322'; ctx.fillRect(hx, hy - 12 * u, 26 * u, 12 * u); ctx.fillStyle = '#2d2018'; ctx.beginPath(); ctx.moveTo(hx - 3 * u, hy - 12 * u); ctx.lineTo(hx + 13 * u, hy - 22 * u); ctx.lineTo(hx + 29 * u, hy - 12 * u); ctx.closePath(); ctx.fill();
    }
    function farmer(t) {
      const u = H / 560, x = W * (mobile ? .74 : .66) + mx * 6, y0 = H * .86;
      ctx.save(); ctx.translate(x, y0); ctx.scale(u, u);
      const rim = 'rgba(255,196,120,.55)';
      /* torso */
      ctx.fillStyle = '#121c24'; ctx.beginPath(); ctx.moveTo(-96, 900); ctx.lineTo(-96, 20); ctx.bezierCurveTo(-92, -150, -70, -205, -34, -222); ctx.lineTo(34, -222); ctx.bezierCurveTo(70, -205, 96, -150, 104, 20); ctx.lineTo(104, 900); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rim; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(34, -222); ctx.bezierCurveTo(70, -205, 96, -150, 104, 20); ctx.lineTo(104, 400); ctx.stroke();
      ctx.strokeStyle = 'rgba(80,100,110,.25)'; ctx.lineWidth = 1; for (let i = -70; i < 90; i += 22) { ctx.beginPath(); ctx.moveTo(i, -200); ctx.lineTo(i + 6, 300); ctx.stroke(); } for (let j = -180; j < 300; j += 24) { ctx.beginPath(); ctx.moveTo(-92, j); ctx.lineTo(100, j); ctx.stroke(); }
      /* neck + head */
      ctx.fillStyle = '#3a2a22'; ctx.fillRect(-12, -250, 24, 34);
      ctx.fillStyle = '#4a3428'; ctx.beginPath(); ctx.ellipse(0, -276, 27, 32, 0, 0, 6.3); ctx.fill();
      ctx.strokeStyle = rim; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -276, 27, 32, 0, -.9, .9); ctx.stroke();
      /* straw hat */
      const hg = ctx.createLinearGradient(-90, -316, 90, -300); hg.addColorStop(0, '#6d5434'); hg.addColorStop(.6, '#c9a064'); hg.addColorStop(1, '#f0c87e');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(0, -304, 96, 17, -.04, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-40, -306); ctx.bezierCurveTo(-40, -352, 40, -352, 40, -306); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a2a1c'; ctx.beginPath(); ctx.moveTo(-41, -309); ctx.quadraticCurveTo(0, -296, 41, -309); ctx.lineTo(41, -318); ctx.quadraticCurveTo(0, -305, -41, -318); ctx.closePath(); ctx.fill();
      /* arm + tablet */
      ctx.fillStyle = '#16212a'; ctx.beginPath(); ctx.moveTo(-84, -160); ctx.bezierCurveTo(-120, -90, -130, -60, -138, -44); ctx.lineTo(-108, -30); ctx.bezierCurveTo(-96, -70, -82, -96, -58, -140); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.translate(-142, -66); ctx.rotate(-.35);
      ctx.fillStyle = '#0b1115'; ctx.fillRect(-52, -38, 104, 70);
      const sg = ctx.createLinearGradient(-48, -34, 48, 28); sg.addColorStop(0, '#2c4c3a'); sg.addColorStop(1, '#17261f'); ctx.fillStyle = sg; ctx.fillRect(-47, -33, 94, 60);
      ctx.fillStyle = 'rgba(160,220,90,.9)'; for (let i = 0; i < 5; i++) ctx.fillRect(-40 + i * 17, 14 - (8 + 18 * Math.abs(Math.sin(i * 1.7 + t * .5))), 10, 8 + 18 * Math.abs(Math.sin(i * 1.7 + t * .5)));
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(-40, -26, 38, 3); ctx.fillRect(-40, -18, 22, 3);
      const gl = ctx.createRadialGradient(0, 0, 4, 0, 0, 120); gl.addColorStop(0, 'rgba(160,230,110,.28)'); gl.addColorStop(1, 'rgba(160,230,110,0)'); ctx.fillStyle = gl; ctx.globalCompositeOperation = 'lighter'; ctx.fillRect(-130, -110, 260, 220); ctx.globalCompositeOperation = 'source-over';
      ctx.restore();
      ctx.fillStyle = '#4a3428'; ctx.beginPath(); ctx.arc(-120, -40, 11, 0, 6.3); ctx.fill();
      ctx.restore();
    }
    function draw(dt) {
      T += RM() ? 0 : dt; const t = T; mx += (tmx - mx) * .06; my += (tmy - my) * .06;
      const g = ctx.createLinearGradient(0, 0, 0, H * .8); g.addColorStop(0, '#142127'); g.addColorStop(.32, '#47504a'); g.addColorStop(.68, '#c69a5e'); g.addColorStop(1, '#f1c47c'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const sx = W * .64 - mx * 8, sy = H * .22 - my * 4;
      let q = ctx.createRadialGradient(sx, sy, 0, sx, sy, H * .65); q.addColorStop(0, 'rgba(255,226,160,.85)'); q.addColorStop(.18, 'rgba(255,200,120,.45)'); q.addColorStop(1, 'rgba(255,180,100,0)'); ctx.fillStyle = q; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(sx, sy); ctx.rotate(t * .02);
      for (let i = 0; i < 14; i++) { ctx.rotate(Math.PI / 7); ctx.fillStyle = 'rgba(255,214,150,' + (.03 + .015 * Math.sin(t * .7 + i)) + ')'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-H * .02, -H * 1.1); ctx.lineTo(H * .02, -H * 1.1); ctx.closePath(); ctx.fill(); } ctx.restore();
      ctx.fillStyle = 'rgba(255,240,200,.95)'; ctx.beginPath(); ctx.arc(sx, sy, H * .03, 0, 6.3); ctx.fill();
      clouds.forEach((c) => { const w = 360 * c.sc, x = ((c.x * (W + w) + t * c.sp) % (W + w)) - w - mx * 10; ctx.globalAlpha = .7; ctx.drawImage(sprites[c.k], x, c.y * H, w, 170 * c.sc); }); ctx.globalAlpha = 1;
      if (T > nextBird && !birds.length && !RM()) { const y0 = H * (.1 + hash(T) * .12); birds = [0, 1, 2, 3].map((i) => ({ x: -30 - i * 28, y: y0 + Math.abs(i - 1.5) * 12, p: i })); nextBird = T + 12 + hash(T * 3) * 10; }
      ctx.strokeStyle = 'rgba(30,26,20,.6)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      birds.forEach((b) => { b.x += 58 * dt; const w = Math.sin(t * 8 + b.p) * 5; ctx.beginPath(); ctx.moveTo(b.x - 8, b.y - w); ctx.quadraticCurveTo(b.x - 3, b.y - 4 - w * .4, b.x, b.y); ctx.quadraticCurveTo(b.x + 3, b.y - 4 - w * .4, b.x + 8, b.y - w); ctx.stroke(); }); birds = birds.filter((b) => b.x < W + 40);
      ridge(H * .47, H * .07, .0034, 1.2, -mx * 10, 'rgba(126,126,104,.85)');
      ridge(H * .53, H * .06, .0046, 3.4, -mx * 20, 'rgb(74,94,70)');
      ridge(H * .6, H * .045, .0058, 5.1, -mx * 34, 'rgb(44,66,46)');
      ctx.save(); ctx.translate(-mx * 16, -my * 4); terraces(t); ctx.restore();
      /* haze over the distance */
      const hz = ctx.createLinearGradient(0, H * .35, 0, H * .62); hz.addColorStop(0, 'rgba(240,190,120,0)'); hz.addColorStop(1, 'rgba(240,190,120,.14)'); ctx.fillStyle = hz; ctx.fillRect(0, H * .35, W, H * .3);
      /* foreground shadow hill, right side */
      ctx.beginPath(); ctx.moveTo(W * .5, H); ctx.bezierCurveTo(W * .6, H * .82, W * .82, H * .8, W, H * .78); ctx.lineTo(W, H); ctx.closePath(); const fg = ctx.createLinearGradient(0, H * .75, 0, H); fg.addColorStop(0, '#16301a'); fg.addColorStop(1, '#08150b'); ctx.fillStyle = fg; ctx.fill();
      if (!mobile) farmer(t);
      const dk = ctx.createLinearGradient(0, H * .66, 0, H); dk.addColorStop(0, 'rgba(6,16,10,0)'); dk.addColorStop(1, 'rgba(6,16,10,.88)'); ctx.fillStyle = dk; ctx.fillRect(0, H * .66, W, H * .34);
      /* big foreground leaves */
      const L = [[W * .72, H * 1.03, H * .22, H * .055, -1.05], [W * .79, H * 1.05, H * .2, H * .05, -.6], [W * .93, H * 1.02, H * .27, H * .068, -2.2], [W * .99, H * .99, H * .2, H * .05, -2.7], [W * .6, H * 1.05, H * .15, H * .04, -.35], [W * .04, H * 1.03, H * .28, H * .07, -.9], [W * .12, H * 1.04, H * .22, H * .055, -1.6], [W * .86, H * 1.05, H * .2, H * .05, -1.5]];
      L.forEach((l, i) => leaf(l[0] + mx * (12 + i), l[1], l[2], l[3], l[4] + Math.sin(t * .9 + i * 1.4) * .035, '#10311a', '#3f7d2c'));
      /* golden dust */
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      dust.forEach((d) => { const x = (((d.x + t * .003 * d.s + Math.sin(t * .4 + d.p) * .01) % 1) + 1) % 1 * W, y = (((d.y - t * .006 * d.s) % 1) + 1) % 1 * H, a = .25 + .5 * (Math.sin(t * 1.6 + d.p) * .5 + .5); const r = d.r * 3.2; const gr = ctx.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,224,150,' + a + ')'); gr.addColorStop(1, 'rgba(255,224,150,0)'); ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2); });
      ctx.restore();
    }
    function loop(now) { if (!alive) return; const dt = Math.min(.05, last ? (now - last) / 1000 : 0); last = now; if (!document.hidden) draw(dt); if (RM()) return; raf = requestAnimationFrame(loop); }
    size(); addEventListener('resize', size);
    host.addEventListener('pointermove', (e) => { const r = host.getBoundingClientRect(); tmx = (e.clientX - r.left) / r.width - .5; tmy = (e.clientY - r.top) / r.height - .5; }, { passive: true });
    if (RM()) draw(0); else raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); removeEventListener('resize', size); };
  }

  /* ======================================================= dashboard preview: field map */
  function fieldMap(cv) {
    const ctx = cv.getContext('2d'), w = cv.width = 640, h = cv.height = 300;
    const bg = ctx.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#1d3a1e'); bg.addColorStop(1, '#2a4a22'); ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { ctx.fillStyle = 'rgba(' + (30 + hash(i) * 40 | 0) + ',' + (60 + hash(i + 3) * 50 | 0) + ',30,.25)'; ctx.fillRect(hash(i + 5) * w, hash(i + 9) * h, 2, 2); }
    const cols = [['#5fa83a', '#7bc24a'], ['#9fc238', '#c6d84a'], ['#e0b53a', '#f0cd5a'], ['#e57d2c', '#f19a3e'], ['#3f8d3a', '#58a845']];
    let n = 0;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const x = 28 + c * 98 + (r % 2) * 14 + (hash(n) - .5) * 10, y = 26 + r * 66 + (hash(n + 4) - .5) * 8, ww = 88 + hash(n + 2) * 8, hh = 56;
      const k = Math.floor(hash(n + 11) * cols.length), g = ctx.createLinearGradient(x, y, x + ww, y + hh); g.addColorStop(0, cols[k][0]); g.addColorStop(1, cols[k][1]);
      ctx.save(); ctx.transform(1, 0, -.18, 1, hh * .18, 0); ctx.fillStyle = g; ctx.globalAlpha = .88; ctx.fillRect(x, y, ww, hh); ctx.globalAlpha = .18; ctx.strokeStyle = '#08140a'; for (let s = 0; s < ww; s += 7) { ctx.beginPath(); ctx.moveTo(x + s, y); ctx.lineTo(x + s, y + hh); ctx.stroke(); } ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.strokeRect(x, y, ww, hh); ctx.restore(); n++;
    }
  }

  /* ======================================================= landing page */
  function landing() {
    setLangAttrs();
    S.authRole = S.authRole || 'farmer';
    const nLang = S.cfg.languages.length, nCrop = (S.cfg.crops || []).length, nMkt = (S.cfg.markets || []).length;
    const sol = [
      ['gavel', 'Direct Selling & Live Bidding', 'List your crop, receive live bids from verified buyers and keep the share that usually goes to commission.', '#8bd15a', 'rgba(110,170,60,.22)'],
      ['drop', 'Soil & Field Health', 'Connect a pH and moisture sensor, see which crops fit your soil and get fertiliser guidance with the data age shown.', '#4fd1c5', 'rgba(40,150,150,.22)'],
      ['chart', 'Market & Price Insights', 'Mandi prices, seven-day trends and a clear sell-now-or-wait view for your crop and district.', '#f0a35a', 'rgba(190,110,40,.24)'],
      ['mic', 'Voice AI Assistant', 'Ask in your own language and get answers from your listings, prices and soil readings, with a pointer to an expert when it is unsure.', '#b79cff', 'rgba(110,80,200,.24)']
    ];
    const checks = ['Real-time field readings from a low-cost ESP32 sensor node', 'AI recommendations that show where each number comes from', 'Sell-now-or-wait price outlook for every tracked crop', 'Works on web and mobile, installable like an app', 'Clear flags when you should ask an agriculture officer'];
    $('#app').innerHTML = `<div class="zn">
      <header class="zn-nav" id="znNav"><a class="zn-brand" href="#home"><span class="zn-logo">${svg('leaf', '', 1.8)}</span><span><b>AgriConnect</b><small>Farm AI &amp; Market Platform</small></span></a>
        <nav class="zn-links"><a href="#home" class="on">Home</a><a href="#solutions">Solutions</a><a href="#technology">Technology</a><a href="#about">About</a><a href="#znFoot">Contact</a></nav>
        <div class="zn-right">${langSelect()}<button class="zn-btn sm" data-zn="open">Get Started ${svg('arrow')}</button></div></header>
      <section class="zn-hero" id="home">
        <img class="zn-photo" src="img/hero.jpg" alt="" onload="this.parentNode.classList.add('has-photo')" onerror="this.remove()"><canvas class="zn-scene" aria-hidden="true"></canvas><div class="zn-shade"></div>
        <div class="zn-hero-in">
          <div class="zn-copy">
            <span class="zn-pill zn-rise" style="--d:.05s">${svg('sprout')} SMALL-FARM PLANNING &amp; MARKET ASSISTANT</span>
            <h1 class="zn-rise" style="--d:.15s">Plan Smarter.<br><em>Sell Better.</em></h1>
            <p class="zn-rise" style="--d:.3s">AgriConnect brings your soil readings, mandi prices, weather and buyers into one place and turns them into clear, timely actions. It supports your decisions and never replaces your agronomist.</p>
            <div class="zn-cta zn-rise" style="--d:.45s"><button class="zn-btn" data-zn="open">Get Started ${svg('arrow')}</button><a class="zn-play" href="#technology"><span>${svg('play')}</span>See how it works</a></div>
          </div>
          <aside class="zn-insights zn-rise" style="--d:.55s" aria-label="Sample farm insights"><div class="zn-ins-h"><span class="dot"></span><b>Farm insights</b><em>SAMPLE DATA</em></div>
            ${[['Soil moisture', 'Optimal', 68, '68%'], ['Temperature', 'Comfortable', 60, '24°C'], ['Rainfall chance', 'Low', 10, '10%']].map(([a, b, p, v]) => `<div class="zn-ins"><div><span>${a}</span><small>${b}</small></div><b>${v}</b><i style="--p:${p}%"></i></div>`).join('')}
            <p class="zn-ins-f">In the app these values come from your own sensor and a weather feed.</p></aside>
        </div>
        <div class="zn-stats zn-rise" style="--d:.7s">${[['users', 'farmers', 'Farmers on the platform'], ['box', 'open_listings', 'Crop lots open for bids'], ['sprout', 'crops', 'Crops tracked'], ['globe', 'langs', 'Languages supported']].map(([ic, k, l]) => `<div class="zn-stat">${svg(ic)}<div><b data-count="${k}" data-fallback="${k === 'crops' ? nCrop : k === 'langs' ? nLang : 0}">0</b><small>${l}</small></div></div>`).join('')}</div>
        <a class="zn-scroll" href="#solutions" aria-label="Scroll to explore"><i></i><small>Scroll to explore</small></a>
      </section>
      <section class="zn-sec" id="solutions"><svg class="zn-deco" viewBox="0 0 260 300" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M30 290C20 190 70 90 230 20c10 90-30 200-200 270Z"/><path d="M30 290C80 200 140 120 220 40M80 230c30 0 55-10 75-30M60 260c35 4 70-8 100-40M120 160c10-30 30-50 60-70"/></svg>
        <div class="zn-head zn-rv"><div><span class="zn-eyebrow">WHAT WE DO</span><h2>Intelligent Solutions<br>for Every Farm</h2></div><p>From soil to sale, we turn scattered information into decisions a small farmer can act on, in the language they speak.</p></div>
        <div class="zn-cards">${sol.map(([ic, t1, d, c, bg], i) => `<article class="zn-card zn-rv" style="--d:${i * .08}s;--c:${c};--bg:${bg}"><span class="zn-ico">${svg(ic)}</span><h3>${t1}</h3><p>${d}</p><button class="zn-go" data-zn="open" aria-label="Open ${t1}">${svg('arrow')}</button></article>`).join('')}</div>
      </section>
      <section class="zn-sec zn-tech" id="technology">
        <div class="zn-tech-l zn-rv"><span class="zn-eyebrow">OUR TECHNOLOGY</span><h2>Data. AI. IoT.<br>Better Together.</h2><p>We combine live field readings, market data and an AI assistant so every suggestion is backed by something you can check.</p>
          <ul class="zn-checks">${checks.map((c) => `<li>${svg('check')}<span>${c}</span></li>`).join('')}</ul><button class="zn-btn" data-zn="open">Learn More ${svg('arrow')}</button></div>
        <div class="zn-dash zn-rv" style="--d:.12s" aria-label="Dashboard preview (sample data)">
          <aside class="zn-side">${['leaf', 'home', 'field', 'chart', 'bell'].map((k, i) => `<i class="${i === 0 ? 'on' : ''}">${svg(k)}</i>`).join('')}</aside>
          <div class="zn-main"><div class="zn-dh"><b>Farm Overview</b><em>PREVIEW · SAMPLE DATA</em></div>
            <div class="zn-tiles">
              <div class="t"><small>Open lots</small><b data-count="open_listings" data-fallback="4">0</b><small class="mut">live from the market</small></div>
              <div class="t wide"><small>Price outlook (Rice, ₹/qtl)</small><div class="pr"><b>2,197</b><em>+4.5%</em></div><svg viewBox="0 0 160 44" preserveAspectRatio="none"><path class="ar" d="M0 36C20 34 30 30 48 26S80 28 96 18 130 14 160 4V44H0Z"/><path class="ln" d="M0 36C20 34 30 30 48 26S80 28 96 18 130 14 160 4"/></svg></div>
              <div class="t ring"><small>Field health</small><div class="rg" style="--p:85"><svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="17"/><circle class="v" cx="21" cy="21" r="17"/></svg><b>85%</b></div></div>

            </div>
            <div class="zn-row"><div class="zn-map"><canvas id="znMap"></canvas><span class="pin" style="left:26%;top:34%"></span><span class="pin" style="left:62%;top:56%"></span><span class="pin" style="left:44%;top:72%"></span></div>
              <div class="zn-col"><div class="t zn-wx"><small>Weather</small><div><b>24°C</b><span>${svg('sun')}</span></div><small class="mut">Partly cloudy</small><dl><div><dt>Wind</dt><dd>12 km/h</dd></div><div><dt>Humidity</dt><dd>60%</dd></div><div><dt>Rain</dt><dd>0 mm</dd></div></dl></div><div class="t act"><small>Recent activity</small><ul><li><i class="g"></i>New bid received<span>2h</span></li><li><i class="y"></i>Soil pH checked<span>5h</span></li><li><i class="o"></i>Price alert: Onion<span>1d</span></li></ul></div></div></div></div>
        </div>
      </section>
      <section class="zn-band zn-rv" id="about"><svg class="zn-sprout" viewBox="0 0 220 150" aria-hidden="true"><defs><radialGradient id="sg" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#b6f06a" stop-opacity=".55"/><stop offset="1" stop-color="#b6f06a" stop-opacity="0"/></radialGradient><linearGradient id="lf" x1="0" x2="1"><stop offset="0" stop-color="#6fbf3b"/><stop offset="1" stop-color="#2f7d27"/></linearGradient></defs><circle cx="105" cy="60" r="70" fill="url(#sg)"/><path d="M0 150c20-40 70-48 105-40 40-8 90 4 115 40z" fill="#2a1d14"/><path d="M0 150c24-30 64-38 105-30 44-6 84 6 115 30z" fill="#3b2a1d"/><path d="M104 112V70" stroke="#5aa832" stroke-width="3" stroke-linecap="round"/><path d="M104 74c-2-26 14-42 44-44 2 26-14 42-44 44z" fill="url(#lf)"/><path d="M104 88c2-20-12-32-36-32-1 20 12 32 36 32z" fill="url(#lf)"/></svg>
        <div class="zn-band-t"><h3>Together, let's build a<br>greener and richer future.</h3><p>Built for small farmers in Karnataka, with prices, soil and buyers in one place.</p></div>
        <div class="zn-band-r"><div class="zn-av"><i>R</i><i>L</i><i>A</i></div><small>Join farmers and<br>buyers on AgriConnect</small><button class="zn-btn" data-zn="open">Join AgriConnect Today ${svg('arrow')}</button></div></section>
      <footer class="zn-foot" id="znFoot"><div class="zn-foot-in"><div><b>AgriConnect AI</b><span>${esc(t('tagline'))}</span></div><p>Advice here supports your decisions and does not replace an agronomist or your local agriculture office. Sample values are labelled as such, and live data always shows how old it is.</p></div></footer>
      <div class="zn-login" id="znLogin" hidden><div class="zn-back" data-zn="close"></div><aside class="zn-panel" role="dialog" aria-modal="true" aria-label="${esc(t('lp_login'))}"><button class="zn-x" data-zn="close" aria-label="Close">×</button>
        <div class="auth-card" id="login"><h2>${esc(t('lp_login'))}</h2>
          <div class="tabs" role="tablist">${['farmer', 'buyer', 'admin'].map((r) => `<button role="tab" class="${S.authRole === r ? 'on' : ''}" data-act="auth-role" data-v="${r}">${esc(t(r))}</button>`).join('')}</div>
          <div id="authbody"></div>
          ${S.cfg.demo_mode ? `<div class="demo small"><b>Demo logins</b> <span class="muted">(DEMO_MODE on)</span><div class="row" style="margin-top:.5rem">
            <button class="btn sm" data-act="demo" data-k="f1">🌾 Ramesh (farmer)</button><button class="btn sm" data-act="demo" data-k="f2">🌾 Lakshmi (farmer)</button>
            <button class="btn sm" data-act="demo" data-k="b1">🏪 Anand Traders</button><button class="btn sm" data-act="demo" data-k="b2">🏪 FreshMart</button><button class="btn sm" data-act="demo" data-k="b3">🏪 AgroFoods</button>
            <button class="btn sm" data-act="demo" data-k="a">🛠 Admin</button></div></div>` : ''}</div></aside></div>
    </div>`;
    S.landingSeen = true; renderAuthBody(); wire();
  }

  function wire() {
    const root = document.querySelector('.zn'); if (!root) return;
    const login = root.querySelector('#znLogin');
    const open = () => { login.hidden = false; requestAnimationFrame(() => login.classList.add('on')); document.body.classList.add('zn-lock'); setTimeout(() => { const f = login.querySelector('input:not([type=radio]):not([type=checkbox])'); if (f) f.focus({ preventScroll: true }); }, 250); };
    const close = () => { login.classList.remove('on'); document.body.classList.remove('zn-lock'); setTimeout(() => { login.hidden = true; }, 260); };
    root.addEventListener('click', (e) => {
      const z = e.target.closest('[data-zn]'); if (z) { z.dataset.zn === 'open' ? open() : close(); return; }
      const a = e.target.closest('a[href^="#"]'); if (a) { const id = a.getAttribute('href').slice(1); const el = id && document.getElementById(id); if (el) { e.preventDefault(); if (id === 'login') open(); else el.scrollIntoView({ behavior: RM() ? 'auto' : 'smooth', block: 'start' }); } }
    });
    document.addEventListener('keydown', function esc(e) { if (!document.querySelector('.zn')) { document.removeEventListener('keydown', esc); return; } if (e.key === 'Escape' && !login.hidden) close(); });
    /* nav state + active link */
    const nav = root.querySelector('#znNav'), links = [...root.querySelectorAll('.zn-links a')];
    const secs = ['home', 'solutions', 'technology', 'about'].map((id) => document.getElementById(id));
    const onScroll = () => { if (!document.querySelector('.zn')) { removeEventListener('scroll', onScroll); return; } nav.classList.toggle('solid', scrollY > 30); let cur = 0; secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * .4) cur = i; }); links.forEach((a, i) => a.classList.toggle('on', i === cur || (cur === 3 && i === 3))); };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    /* scene + map */
    const stop = heroScene(root.querySelector('.zn-hero')); const mp = document.getElementById('znMap'); if (mp) fieldMap(mp);
    const watch = setInterval(() => { if (!document.querySelector('.zn')) { stop(); clearInterval(watch); } }, 1000);
    /* card spotlight */
    root.querySelectorAll('.zn-card, .zn-insights, .zn-dash').forEach((c) => c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); }, { passive: true }));
    /* reveal + counters */
    const stats = { farmers: 0, open_listings: 0, crops: (S.cfg.crops || []).length, langs: S.cfg.languages.length };
    fetch((typeof API_BASE === 'string' ? API_BASE : '') + '/api/public/stats').then((r) => r.json()).then((d) => { stats.farmers = d.farmers; stats.open_listings = d.open_listings; root.querySelectorAll('[data-count]').forEach((n) => { if (n.dataset.done) count(n); }); }).catch(() => {});
    const count = (n) => { const to = stats[n.dataset.count] || +n.dataset.fallback || 0; n.dataset.done = '1'; if (RM()) { n.textContent = to.toLocaleString('en-IN'); return; } const t0 = performance.now(); (function f(now) { const p = Math.min(1, (now - t0) / 1400), e = 1 - Math.pow(1 - p, 3); n.textContent = Math.round(to * e).toLocaleString('en-IN'); if (p < 1) requestAnimationFrame(f); })(t0); };
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); e.target.querySelectorAll('[data-count]').forEach(count); io.unobserve(e.target); } }), { threshold: .15 }) : null;
    root.querySelectorAll('.zn-rv, .zn-stats, .zn-insights, .zn-dash').forEach((el) => io ? io.observe(el) : el.classList.add('in'));
    root.querySelectorAll('.zn-stats [data-count]').forEach((n) => { if (!io) count(n); });
    setTimeout(() => root.querySelectorAll('.zn-insights, .zn-stats').forEach((el) => el.classList.add('in')), 900);
  }

  window.authScreen = landing; authScreen = landing;
})();
