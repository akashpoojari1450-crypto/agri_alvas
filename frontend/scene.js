/* AgriConnect "living farm" background.
   One canvas, drawn in code (no images): a sky that follows the visitor's local time of day (sunrise, day, sunset, starry night),
   drifting clouds, a sun or moon, rolling hills with a windmill, barn and trees, a swaying wheat field in perspective,
   butterflies and birds by day, fireflies at night. Shown behind the signed-in app only.
   The small buttons at the bottom-left switch the time of day; the existing animation switch (fx.js) freezes the scene. */
(function () {
  if (window.FarmScene) return;
  const root = document.documentElement;
  const calm = root.classList.contains('calm');
  const mobile = Math.min(innerWidth, innerHeight) < 700;

  /* ---------- colour palettes by hour (interpolated) ---------- */
  const NIGHT = { t: [5, 10, 32], b: [30, 46, 96], h1: [28, 46, 78], h2: [20, 52, 66], h3: [16, 54, 50], cl: [74, 88, 138], cr: [30, 78, 58], hd: [150, 140, 84], g0: [14, 44, 34], g1: [30, 24, 20], st: 1 };
  const DAWN = { t: [74, 92, 160], b: [255, 172, 124], h1: [128, 122, 156], h2: [76, 126, 104], h3: [54, 130, 74], cl: [255, 196, 176], cr: [64, 134, 74], hd: [228, 172, 84], g0: [48, 112, 58], g1: [84, 60, 36], st: .12 };
  const DAY = { t: [64, 156, 236], b: [202, 236, 252], h1: [124, 176, 198], h2: [84, 166, 124], h3: [58, 160, 72], cl: [255, 255, 255], cr: [74, 166, 62], hd: [238, 194, 74], g0: [54, 140, 58], g1: [96, 68, 40], st: 0 };
  const DAY2 = { t: [58, 150, 232], b: [196, 230, 250], h1: [118, 172, 196], h2: [80, 162, 120], h3: [56, 156, 68], cl: [255, 255, 255], cr: [70, 160, 60], hd: [240, 188, 66], g0: [52, 136, 56], g1: [92, 64, 38], st: 0 };
  const DUSK = { t: [62, 58, 132], b: [255, 142, 92], h1: [116, 92, 134], h2: [72, 102, 92], h3: [52, 108, 62], cl: [255, 164, 134], cr: [56, 118, 62], hd: [232, 152, 62], g0: [44, 100, 52], g1: [74, 52, 34], st: .2 };
  const KEYS = [[0, NIGHT], [4.8, NIGHT], [6.3, DAWN], [8.6, DAY], [15.5, DAY2], [18, DUSK], [19.6, NIGHT], [24, NIGHT]];
  const lerp = (a, b, f) => a + (b - a) * f;
  const mixc = (a, b, f) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
  const rgb = (c, a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')';
  function palette(h) {
    let i = 0; while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1]; let f = (h - a[0]) / (b[0] - a[0]); f = f * f * (3 - 2 * f);
    const o = {}; Object.keys(a[1]).forEach((k) => { o[k] = k === 'st' ? lerp(a[1].st, b[1].st, f) : mixc(a[1][k], b[1][k], f); }); return o;
  }
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /* ---------- state ---------- */
  let cv = null, ctx = null, W = 0, H = 0, dpr = 1, raf = 0, running = false, last = 0, T = 0;
  let override = null;                       // null = follow the clock
  const mouse = { x: 0, tx: 0 };
  let stars = [], dust = [], clouds = [], flies = [], birds = [], nextBird = 6, cloudSprites = [], spriteKey = '';

  const hourNow = () => { if (override != null) return override; const d = new Date(); return d.getHours() + d.getMinutes() / 60; };

  function build() {
    stars = Array.from({ length: mobile ? 50 : 110 }, (_, i) => ({ x: hash(i * 3 + 1), y: hash(i * 3 + 2) * .55, r: .4 + hash(i * 3 + 3) * 1.2, p: hash(i) * 6.3 }));
    dust = Array.from({ length: mobile ? 22 : 46 }, (_, i) => ({ x: hash(i + 50), y: .45 + hash(i + 90) * .55, s: .4 + hash(i + 7) * .9, r: .8 + hash(i + 13) * 1.8, p: hash(i + 21) * 6.3 }));
    clouds = Array.from({ length: mobile ? 4 : 7 }, (_, i) => ({ x: hash(i * 5 + 4), y: .06 + hash(i * 5 + 5) * .26, sc: .6 + hash(i * 5 + 6) * .9, sp: 5 + hash(i * 5 + 7) * 9, k: i % 3 }));
    flies = [{ a: 0.3, sp: 1, c: [255, 160, 40] }, { a: 2.1, sp: .8, c: [250, 250, 250] }, { a: 4.2, sp: 1.2, c: [110, 170, 255] }];
  }
  /* cloud sprite = a few soft white blobs on a tiny canvas, tinted per palette */
  function makeSprites(col) {
    cloudSprites = [0, 1, 2].map((k) => {
      const c = document.createElement('canvas'); c.width = 360; c.height = 170; const g = c.getContext('2d');
      const blobs = [[90, 100, 46], [138, 80, 56], [190, 92, 52], [240, 100, 42], [170, 106, 50], [120, 108, 40]].map((b, i) => [b[0] + (hash(k * 9 + i) - .5) * 26, b[1] + (hash(k * 7 + i) - .5) * 10, b[2] * (.85 + hash(k + i) * .4)]);
      blobs.forEach((b) => { const r = g.createRadialGradient(b[0], b[1], 0, b[0], b[1], b[2]); r.addColorStop(0, rgb(col, .95)); r.addColorStop(.6, rgb(col, .55)); r.addColorStop(1, rgb(col, 0)); g.fillStyle = r; g.beginPath(); g.arc(b[0], b[1], b[2], 0, 6.3); g.fill(); });
      return c;
    });
  }

  function resize() {
    if (!cv) return;
    dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
    W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (!running) frame(0);
  }

  /* ---------- drawing ---------- */
  function hillY(base, amp, fr, ph, off, x) { return base + Math.sin((x + off) * fr + ph) * amp + Math.sin((x + off) * fr * 2.3 + ph * 1.7) * amp * .35; }
  function hill(base, amp, fr, ph, off, col) {
    ctx.beginPath(); ctx.moveTo(-12, H);
    for (let x = -12; x <= W + 12; x += 10) ctx.lineTo(x, hillY(base, amp, fr, ph, off, x));
    ctx.lineTo(W + 12, H); ctx.closePath(); ctx.fillStyle = rgb(col); ctx.fill();
  }
  function tree(x, y, s, col) {
    ctx.fillStyle = rgb(mixc(col, [30, 20, 10], .55)); ctx.fillRect(x - s * .07, y - s * .35, s * .14, s * .4);
    ctx.fillStyle = rgb(mixc(col, [0, 30, 0], .25));
    [[x, y - s * .62, s * .34], [x - s * .2, y - s * .45, s * .24], [x + s * .21, y - s * .46, s * .25]].forEach((c) => { ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, 6.3); ctx.fill(); });
  }
  function windmill(x, y, s, col, t) {
    ctx.fillStyle = rgb(col); ctx.beginPath(); ctx.moveTo(x - s * .09, y); ctx.lineTo(x + s * .09, y); ctx.lineTo(x + s * .05, y - s * .62); ctx.lineTo(x - s * .05, y - s * .62); ctx.closePath(); ctx.fill();
    const hx = x, hy = y - s * .64; ctx.fillRect(hx - s * .1, y - s * .68, s * .2, s * .1);
    ctx.strokeStyle = rgb(mixc(col, [255, 255, 255], .25)); ctx.lineWidth = Math.max(1.2, s * .025); ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const a = t * .7 + i * Math.PI / 2, ex = hx + Math.cos(a) * s * .5, ey = hy + Math.sin(a) * s * .5; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.fillStyle = rgb(mixc(col, [255, 255, 255], .35)); ctx.save(); ctx.translate(hx + Math.cos(a) * s * .3, hy + Math.sin(a) * s * .3); ctx.rotate(a); ctx.fillRect(-s * .17, -s * .035, s * .34, s * .07); ctx.restore(); }
    ctx.fillStyle = rgb(col); ctx.beginPath(); ctx.arc(hx, hy, s * .035, 0, 6.3); ctx.fill();
  }
  function barn(x, y, s, col, lit) {
    const red = mixc([168, 52, 44], col, .45 + (1 - lit) * .35), roof = mixc([88, 56, 48], col, .5);
    ctx.fillStyle = rgb(red); ctx.fillRect(x, y - s * .34, s * .62, s * .34);
    ctx.fillStyle = rgb(roof); ctx.beginPath(); ctx.moveTo(x - s * .04, y - s * .33); ctx.lineTo(x + s * .31, y - s * .56); ctx.lineTo(x + s * .66, y - s * .33); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgb(mixc([240, 230, 210], col, .55 * (1 - lit) + .1)); ctx.fillRect(x + s * .24, y - s * .2, s * .14, s * .2);
    ctx.fillStyle = rgb(mixc([200, 205, 205], col, .5)); ctx.fillRect(x + s * .7, y - s * .5, s * .15, s * .5); ctx.beginPath(); ctx.arc(x + s * .775, y - s * .5, s * .075, Math.PI, 0); ctx.fill();
  }
  function celestial(h, P, hz) {
    const day = h > 5.6 && h < 18.4;
    const u = day ? (h - 5.6) / 12.8 : (((h - 18.4 + 24) % 24)) / 11.2;
    const x = W * (.1 + .8 * u), y = hz - Math.sin(Math.PI * u) * H * .44 - H * .02;
    if (day) {
      const warm = 1 - Math.sin(Math.PI * u), glow = mixc([255, 244, 200], [255, 150, 70], Math.min(1, warm * 1.4));
      const g = ctx.createRadialGradient(x, y, 0, x, y, H * .42); g.addColorStop(0, rgb(glow, .6)); g.addColorStop(.25, rgb(glow, .2)); g.addColorStop(1, rgb(glow, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, hz + 40);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.rotate(T * .03);
      for (let i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); ctx.fillStyle = rgb(glow, .028 + .014 * Math.sin(T * .8 + i)); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-H * .014, -H * .55); ctx.lineTo(H * .014, -H * .55); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = rgb(mixc([255, 250, 225], glow, .35)); ctx.beginPath(); ctx.arc(x, y, H * .044, 0, 6.3); ctx.fill();
    } else {
      const g = ctx.createRadialGradient(x, y, 0, x, y, H * .3); g.addColorStop(0, 'rgba(190,205,255,.35)'); g.addColorStop(1, 'rgba(190,205,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, hz);
      ctx.fillStyle = 'rgb(236,240,255)'; ctx.beginPath(); ctx.arc(x, y, H * .036, 0, 6.3); ctx.fill();
      ctx.fillStyle = rgb(mixc(P.t, P.b, .35)); ctx.beginPath(); ctx.arc(x + H * .016, y - H * .006, H * .033, 0, 6.3); ctx.fill();
    }
  }
  function field(P, t, hz, par) {
    const top = H * .71, n = mobile ? 7 : 10, lit = 1 - P.st;
    const gg = ctx.createLinearGradient(0, top - 30, 0, H); gg.addColorStop(0, rgb(P.h3)); gg.addColorStop(.18, rgb(P.g0)); gg.addColorStop(1, rgb(P.g1)); ctx.fillStyle = gg; ctx.fillRect(0, top - 30, W, H - top + 30);
    for (let r = 0; r < n; r++) {
      const u = r / (n - 1), k = Math.pow(u, 1.55), y = top + (H - top) * (.03 + .97 * k) + (mobile ? 0 : 6), s = .42 + 1.25 * Math.pow(u, 1.25);
      const hgt = H * .062 * s, sp = Math.max(4, 7.2 * s * 1.7) * (mobile ? 1.35 : 1), amp = hgt * .2, lw = Math.max(1, 1.25 * s);
      const sc = mixc(P.h3, P.cr, .35 + .65 * u), hc = mixc(P.h3, P.hd, .3 + .7 * u), px = par * (8 + u * 46);
      const cnt = Math.ceil(W / sp) + 3, xs = [], ys = [], tips = [];
      ctx.beginPath();
      for (let i = -1; i < cnt; i++) {
        const x = i * sp + (hash(i * 7 + r * 131) - .5) * sp * .95 - px, h2 = hgt * (.78 + .44 * hash(i + r * 19));
        const w = Math.sin(t * 1.25 + x * .006 + r * .6) * .6 + Math.sin(t * 2.6 + x * .017 + r) * .22 + (Math.sin(t * .33 + x * .0016) * .5 + .25);
        const sw = w * amp * (h2 / hgt);
        ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sw * .18, y - h2 * .55, x + sw, y - h2);
        tips.push(x + sw, y - h2, sw / h2);
      }
      ctx.strokeStyle = rgb(sc); ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.stroke();
      ctx.beginPath();
      for (let j = 0; j < tips.length; j += 3) {
        const tx = tips[j], ty = tips[j + 1], rot = tips[j + 2] * .9, rx = 1.5 * s, ry = 4.8 * s;
        ctx.moveTo(tx + rx, ty); ctx.ellipse(tx, ty - ry * .35, rx, ry, rot, 0, 6.3);
      }
      ctx.fillStyle = rgb(hc); ctx.fill();
      if (lit > .3 && u > .35) { ctx.fillStyle = 'rgba(255,255,255,' + (.05 * lit) + ')'; ctx.fillRect(0, y - hgt * 1.05, W, 1); }
    }
  }
  function butterfly(f, t, P) {
    const a = 1 - P.st * 1.4; if (a <= .05) return;
    const x = W * (.5 + .42 * Math.sin(t * .11 * f.sp + f.a)), y = H * (.66 + .1 * Math.sin(t * .29 * f.sp + f.a * 2)) + Math.sin(t * 3 + f.a) * 7;
    const fl = Math.abs(Math.sin(t * 15 + f.a)) * .85 + .15, s = Math.max(5, H * .011), dir = Math.cos(t * .11 * f.sp + f.a) >= 0 ? 1 : -1;
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.globalAlpha = a;
    ctx.fillStyle = rgb(f.c); ctx.beginPath(); ctx.ellipse(-s * .3, -s * .4, s * .9 * fl, s * .8, -.5, 0, 6.3); ctx.ellipse(-s * .3, s * .35, s * .7 * fl, s * .55, .5, 0, 6.3); ctx.fill();
    ctx.fillStyle = 'rgba(40,30,20,.85)'; ctx.fillRect(-s * .2, -s * .15, s * .9, s * .22); ctx.restore();
  }
  function fly(d, t, P) {
    const a = P.st * .9 + (1 - P.st) * .0; const day = 1 - P.st;
    const x = ((d.x + t * .004 * d.s + Math.sin(t * .3 + d.p) * .015) % 1 + 1) % 1 * W, y = H * (d.y - ((t * .006 * d.s) % .45)) + Math.sin(t * .9 + d.p) * 10;
    const yy = ((y % (H * .9)) + H * .9) % (H * .9) + H * .1;
    if (P.st > .35) { const bl = .35 + .65 * (Math.sin(t * 2.2 + d.p * 3) * .5 + .5), g = ctx.createRadialGradient(x, yy, 0, x, yy, 11 * d.r); g.addColorStop(0, 'rgba(240,255,150,' + (.9 * bl * a) + ')'); g.addColorStop(1, 'rgba(240,255,150,0)'); ctx.fillStyle = g; ctx.fillRect(x - 12 * d.r, yy - 12 * d.r, 24 * d.r, 24 * d.r); }
    else { ctx.fillStyle = 'rgba(255,248,200,' + (.5 * day) + ')'; ctx.beginPath(); ctx.arc(x, yy, d.r, 0, 6.3); ctx.fill(); }
  }
  function drawBirds(dt, t, P) {
    if (P.st > .5) { birds.length = 0; return; }
    nextBird -= dt; if (nextBird <= 0 && !birds.length) { const y0 = H * (.1 + Math.random() * .16); birds = Array.from({ length: 5 }, (_, i) => ({ x: -40 - i * 30, y: y0 + Math.abs(i - 2) * 14 + (i % 2) * 6, p: i })); nextBird = 14 + Math.random() * 14; }
    ctx.strokeStyle = 'rgba(30,40,50,.55)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    birds.forEach((b) => { b.x += 62 * dt; const w = Math.sin(t * 8 + b.p) * 6; ctx.beginPath(); ctx.moveTo(b.x - 9, b.y - w); ctx.quadraticCurveTo(b.x - 4, b.y - 4 - w * .4, b.x, b.y); ctx.quadraticCurveTo(b.x + 4, b.y - 4 - w * .4, b.x + 9, b.y - w); ctx.stroke(); });
    birds = birds.filter((b) => b.x < W + 60);
  }

  function frame(now) {
    const dt = Math.min(.05, last ? (now - last) / 1000 : 0); last = now; if (!calm) T += dt;
    const t = T, h = hourNow(), P = palette(h);
    mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 3 + .02); const par = mouse.x;
    const hz = H * .56;
    /* sky */
    const sg = ctx.createLinearGradient(0, 0, 0, hz + 30); sg.addColorStop(0, rgb(P.t)); sg.addColorStop(1, rgb(P.b)); ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
    /* stars */
    if (P.st > .02) stars.forEach((s) => { ctx.fillStyle = 'rgba(255,255,245,' + (P.st * (.45 + .55 * Math.sin(t * 1.8 + s.p))) + ')'; ctx.fillRect(s.x * W - par * 6, s.y * H, s.r, s.r); });
    celestial(h, P, hz);
    /* clouds (tinted sprites rebuilt when the palette shifts) */
    const key = rgb(P.cl.map((v) => Math.round(v / 12) * 12)); if (key !== spriteKey) { spriteKey = key; makeSprites(P.cl); }
    clouds.forEach((c) => { const w = 360 * c.sc, x = ((c.x * (W + w) + t * c.sp) % (W + w)) - w - par * 14; ctx.globalAlpha = .55 + .35 * (1 - P.st * .6); ctx.drawImage(cloudSprites[c.k], x, c.y * H, w, 170 * c.sc); }); ctx.globalAlpha = 1;
    drawBirds(dt, t, P);
    /* hills + farm */
    const lit = 1 - P.st, sc = Math.max(.6, H / 860);
    hill(H * .5, H * .035, .0042, 1.2, -par * 12, P.h1);
    const hx = W * .8, off2 = -par * 26, y2 = hillY(H * .575, H * .03, .0036, 3.1, off2, hx);
    hill(H * .575, H * .03, .0036, 3.1, off2, P.h2);
    windmill(hx, y2 + 4, 150 * sc, mixc(P.h2, [20, 30, 40], .5), t);
    const bx = W * .12; barn(bx, hillY(H * .575, H * .03, .0036, 3.1, off2, bx) + 6, 120 * sc, P.h2, lit);
    for (let i = 0; i < 9; i++) { const tx = W * (.3 + i * .065 + hash(i) * .03), ty = hillY(H * .575, H * .03, .0036, 3.1, off2, tx) + 8; if (Math.abs(tx - hx) > 70 && Math.abs(tx - bx - 60) > 90) tree(tx, ty, (42 + hash(i + 3) * 30) * sc, P.h2); }
    const off3 = -par * 44; hill(H * .64, H * .028, .0052, 5.2, off3, P.h3);
    for (let i = 0; i < 7; i++) { const tx = W * (.05 + i * .16 + hash(i + 40) * .06), ty = hillY(H * .64, H * .028, .0052, 5.2, off3, tx) + 10; tree(tx, ty, (56 + hash(i + 8) * 36) * sc, P.h3); }
    field(P, t, hz, par);
    flies.forEach((f) => butterfly(f, t, P));
    dust.forEach((d) => fly(d, t, P));
    /* soft vignette keeps text panels readable */
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75); vg.addColorStop(0, 'rgba(0,20,8,0)'); vg.addColorStop(1, 'rgba(0,20,8,' + (.28 + P.st * .2) + ')'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }
  function loop(now) { if (!running) return; frame(now); if (calm) { running = false; return; } raf = requestAnimationFrame(loop); }

  /* ---------- mount / unmount ---------- */
  function show() {
    if (!cv) {
      cv = document.createElement('canvas'); cv.className = 'farm-scene'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv); ctx = cv.getContext('2d'); build();
      addEventListener('resize', resize); addEventListener('pointermove', (e) => { mouse.tx = (e.clientX / innerWidth - .5) * 2; }, { passive: true });
      document.addEventListener('visibilitychange', () => { if (document.hidden) { running = false; cancelAnimationFrame(raf); } else if (cv && cv.style.display !== 'none') start(); });
    }
    cv.style.display = ''; root.classList.add('has-scene'); resize(); start(); timeBtn(true);
  }
  function hide(keepBtn) { if (!cv) return; cv.style.display = 'none'; root.classList.remove('has-scene'); running = false; cancelAnimationFrame(raf); if (!keepBtn) timeBtn(false); }
  function start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(loop); }

  /* ---------- time-of-day switch ---------- */
  const MODES = [['photo', null, '📷 Photos'], ['auto', null, '🕒 Auto'], ['dawn', 6.6, '🌅 Dawn'], ['day', 12, '☀️ Day'], ['dusk', 18, '🌇 Dusk'], ['night', 22.5, '🌙 Night']];
  let btn = null, mi = 1, photo = false;
  try { const m = localStorage.getItem('ac_scene'); const k = MODES.findIndex((x) => x[0] === m); if (k >= 0) { mi = k; override = MODES[k][1]; photo = MODES[k][0] === 'photo'; } } catch (e) {}
  const qs = new URLSearchParams(location.search).get('hour'); if (qs != null && !isNaN(+qs)) override = +qs;
  function timeBtn(on) {
    if (!btn) { btn = document.createElement('button'); btn.type = 'button'; btn.className = 'scene-time'; btn.title = 'Change the time of day in the farm background';
      btn.addEventListener('click', () => { mi = (mi + 1) % MODES.length; override = MODES[mi][1]; photo = MODES[mi][0] === 'photo'; btn.textContent = MODES[mi][2]; if (photo) hide(true); else if (document.querySelector('#main')) show(); try { localStorage.setItem('ac_scene', MODES[mi][0]); } catch (e) {} if (!running) frame(0); }); document.body.appendChild(btn); }
    btn.textContent = MODES[mi][2]; btn.style.display = on ? '' : 'none';
  }

  /* the scene belongs to the signed-in app (#main); the landing page keeps its own hero */
  function check() { const inApp = !!document.querySelector('#main'); if (inApp && !photo && (!cv || cv.style.display === 'none')) show(); else if (inApp && photo) { if (!btn || btn.style.display === 'none') timeBtn(true); } else if (!inApp && cv && (cv.style.display !== 'none' || (btn && btn.style.display !== 'none'))) hide(); }
  setInterval(check, 400); check();
  window.FarmScene = { setHour(h) { override = h; if (!running && cv) frame(0); }, show, hide };
})();
