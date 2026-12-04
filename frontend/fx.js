/* Theme animations that need JavaScript: drifting leaves + pollen, mouse parallax, scroll reveals, swaying wheat,
   page-enter stagger. The CSS for the rest lives in styles.css. Animations are ON by default (even if the OS has animations off);
   the small switch at the bottom-left turns them off for visitors who want a calm page. */
(function () {
  const root = document.documentElement;
  /* on/off switch (remembered in the browser) */
  const sw = document.createElement('button'); sw.type = 'button'; sw.className = 'fx-toggle';
  const calm = root.classList.contains('calm'); sw.textContent = calm ? '✨ Animations: OFF' : '✨ Animations: ON'; sw.title = 'Turn page animations on or off';
  sw.addEventListener('click', () => { try { localStorage.setItem('calm', calm ? '0' : '1'); } catch (e) {} location.reload(); });
  document.body.appendChild(sw);
  if (calm) return;
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); if (e.target.matches('.rv-h, .rv-s')) burst(e.target); } }), { threshold: 0.12 }) : null;
  /* little burst of sparkles / leaves that pops out when a heading or stat is revealed */
  function burst(el) {
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    const n = 12, icons = ['✦', '🍃', '✦', '🌾'];
    for (let i = 0; i < n; i++) {
      const d = document.createElement('i'); d.className = 'pop-dot'; d.textContent = icons[i % icons.length]; d.setAttribute('aria-hidden', 'true');
      const a = (i / n) * 6.283 + Math.random() * 0.4, r = 70 + Math.random() * 90;
      d.style.setProperty('--x', Math.cos(a) * r + 'px'); d.style.setProperty('--y', Math.sin(a) * r * 0.7 + 'px'); d.style.setProperty('--s', (0.7 + Math.random() * 0.9).toFixed(2));
      d.style.animationDelay = (Math.random() * 0.25).toFixed(2) + 's'; el.appendChild(d); setTimeout(() => d.remove(), 1600);
    }
  }

  let lastView = null, tm = 0;

  /* drifting leaves + pollen. host = landing hero (absolute canvas) or null for the whole app (fixed canvas behind the page) */
  function leaves(h) {
    const app = !h;
    const c = document.createElement('canvas'); c.className = app ? 'app-fx' : 'lp-fx'; c.setAttribute('aria-hidden', 'true'); (app ? document.body : h).appendChild(c);
    const g = c.getContext('2d'); const dpr = Math.min(devicePixelRatio || 1, 2); let w = 0, hh = 0;
    const size = () => { if (app) { w = innerWidth; hh = innerHeight; } else { const r = h.getBoundingClientRect(); w = r.width; hh = r.height; } c.width = w * dpr; c.height = hh * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size(); addEventListener('resize', size);
    const cols = ['#8fdc66', '#58b043', '#b4e57a', '#3a9a3a'];
    const mk = (init) => ({ x: Math.random() * w, y: init ? Math.random() * hh : -24, s: 6 + Math.random() * 10, vy: 0.25 + Math.random() * 0.6, ph: Math.random() * 6.28, sw: 0.4 + Math.random() * 0.8, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.02, c: cols[(Math.random() * cols.length) | 0], a: (app ? 0.3 : 0.35) + Math.random() * 0.4, pollen: Math.random() < 0.3 });
    const P = Array.from({ length: w < 700 ? 10 : app ? 18 : 28 }, () => mk(true));
    let vis = true; if (!app && io) new IntersectionObserver((e) => { vis = e[0].isIntersecting; }).observe(h);
    (function loop() {
      if (app ? !document.getElementById('main') : !h.isConnected) { if (app) { c.remove(); removeEventListener('resize', size); } return; }
      requestAnimationFrame(loop);
      if (!vis || document.hidden) return;
      g.clearRect(0, 0, w, hh);
      for (const p of P) {
        p.y += p.vy; p.ph += 0.012; p.x += Math.sin(p.ph) * p.sw; p.rot += p.vr;
        if (p.y > hh + 24) { Object.assign(p, mk(false)); p.x = Math.random() * w; }
        g.save(); g.globalAlpha = p.a; g.translate(p.x, p.y);
        if (p.pollen) { g.fillStyle = '#fff3b8'; g.beginPath(); g.arc(0, 0, p.s * 0.2, 0, 6.28); g.fill(); }
        else {
          g.rotate(p.rot); g.fillStyle = p.c; g.beginPath(); g.moveTo(0, -p.s); g.quadraticCurveTo(p.s * 0.7, -p.s * 0.2, 0, p.s); g.quadraticCurveTo(-p.s * 0.7, -p.s * 0.2, 0, -p.s); g.fill();
          g.strokeStyle = 'rgba(0,40,10,.35)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -p.s); g.lineTo(0, p.s); g.stroke();
        }
        g.restore();
      }
    })();
  }

  function parallax(h) {
    h.addEventListener('mousemove', (e) => {
      const r = h.getBoundingClientRect(); const mx = (e.clientX - r.left) / r.width - 0.5, my = (e.clientY - r.top) / r.height - 0.5;
      h.style.setProperty('--px', (-mx * 26).toFixed(1) + 'px'); h.style.setProperty('--py', (-my * 18).toFixed(1) + 'px');
      h.style.setProperty('--cx', (mx * -7).toFixed(1) + 'px'); h.style.setProperty('--cy', (my * -5).toFixed(1) + 'px');
    });
    h.addEventListener('mouseleave', () => { ['--px', '--py', '--cx', '--cy'].forEach((k) => h.style.setProperty(k, '0px')); });
  }

  function wheat(el) {
    const n = innerWidth < 700 ? 46 : 120;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i');
      s.style.insetInlineStart = (i / n) * 100 + Math.random() * (100 / n) + '%'; s.style.height = 40 + Math.random() * 62 + 'px';
      s.style.animationDuration = (2.4 + Math.random() * 1.8).toFixed(2) + 's'; s.style.animationDelay = (-Math.random() * 4).toFixed(2) + 's';
      el.appendChild(s);
    }
  }


  /* ---- animations that play after the visitor scrolls down ---- */
  function scrollShow(h) {
    const L = h.closest('.landing') || document.body;
    /* 1 progress bar */
    const bar = document.createElement('div'); bar.className = 'lp-progress'; L.appendChild(bar);
    /* 2 headings: word-by-word rise */
    document.querySelectorAll('.lp-sec > h2').forEach((h2) => {
      const words = h2.textContent.trim().split(/\s+/);
      h2.textContent = ''; h2.setAttribute('aria-label', words.join(' '));
      words.forEach((w, i) => { const o = document.createElement('span'); o.className = 'w'; o.setAttribute('aria-hidden', 'true'); const n = document.createElement('span'); n.textContent = w; n.style.transitionDelay = i * 90 + 'ms'; o.appendChild(n); h2.appendChild(o); h2.appendChild(document.createTextNode(' ')); });
      h2.classList.add('rv', 'rv-h'); if (io) io.observe(h2); else h2.classList.add('in');
    });
    /* 3 cards: 3D flip-in, staggered by column, then 3D mouse tilt with a moving glare */
    document.querySelectorAll('.lp-grid, .lp-steps').forEach((grid) => {
      const items = [...grid.children]; const cols = Math.max(1, Math.round(grid.getBoundingClientRect().width / (items[0] ? items[0].getBoundingClientRect().width : 1)));
      items.forEach((el, i) => {
        el.classList.add('rv', 'rv-c'); el.style.setProperty('--d', ((i % cols) * 120 + ((i / cols) | 0) * 60) + 'ms');
        el.style.setProperty('--from', (i % cols) % 2 ? '1' : '-1');
        if (io) io.observe(el); else el.classList.add('in');
        setTimeout(() => {}, 0);
        el.addEventListener('transitionend', (e) => { if (e.propertyName === 'transform' && el.classList.contains('in')) el.classList.add('done'); });
        el.addEventListener('pointermove', (e) => {
          if (!el.classList.contains('done')) return;
          const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
          el.style.setProperty('--ry', ((x - 0.5) * 14).toFixed(1) + 'deg'); el.style.setProperty('--rx', ((0.5 - y) * 12).toFixed(1) + 'deg');
          el.style.setProperty('--gx', (x * 100).toFixed(0) + '%'); el.style.setProperty('--gy', (y * 100).toFixed(0) + '%');
        });
        el.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
      });
    });
    /* 4 scroll-linked: progress bar, "how it works" line that draws itself and lights each step */
    const steps = document.querySelector('.lp-steps'); let tick = false;
    const upd = () => {
      tick = false;
      if (!bar.isConnected) { removeEventListener('scroll', onScroll); return; }
      const max = document.documentElement.scrollHeight - innerHeight; bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, scrollY / max) : 0).toFixed(3) + ')';
      if (steps) {
        const r = steps.getBoundingClientRect(); const p = Math.max(0, Math.min(1, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.15)));
        steps.style.setProperty('--line', p.toFixed(3));
        [...steps.children].forEach((li, i, a) => li.classList.toggle('lit', p > (i + 0.4) / a.length));
      }
    };
    const onScroll = () => { if (!tick) { tick = true; requestAnimationFrame(upd); } };
    addEventListener('scroll', onScroll, { passive: true }); upd();
  }

  /* ---- whole-page scroll motion: hero parallax + fade, sections that unfold, counters, side dots, app-page reveals ---- */
  function pageScroll(h) {
    const L = h.closest('.landing') || document.body;
    const secs = [...L.querySelectorAll('.lp-sec')];
    /* side dots */
    const nav = document.createElement('nav'); nav.className = 'lp-dots'; nav.setAttribute('aria-label', 'Sections');
    const targets = [[h, 'Home']].concat(secs.map((s) => [s, (s.querySelector('h2') ? s.querySelector('h2').getAttribute('aria-label') || s.querySelector('h2').textContent : s.getAttribute('aria-label') || '').trim()]));
    const dots = targets.map(([el, label]) => { const b = document.createElement('button'); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.addEventListener('click', () => el.scrollIntoView({ behavior: 'smooth' })); nav.appendChild(b); return b; });
    L.appendChild(nav);
    /* back-to-top with progress ring */
    const top = document.createElement('button'); top.type = 'button'; top.className = 'lp-top-btn'; top.setAttribute('aria-label', 'Back to top'); top.innerHTML = '<svg viewBox="0 0 52 52"><circle class="bg" cx="26" cy="26" r="23"/><circle class="fg" cx="26" cy="26" r="23"/></svg>↑';
    top.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' })); L.appendChild(top);
    /* things that move continuously while scrolling */
    const movers = [...L.querySelectorAll('.lp-grid > *, .lp-steps > *, .lp-sec > h2, .lp-stat, .lp-ticker, .lp-foot > *:not(.lp-wheat)')];
    /* counters */
    const count = (el) => { const to = +el.dataset.to; el.dataset.counted = '1'; el.dataset.v = to; if (!to) { el.textContent = '0'; return; } const t0 = performance.now(); (function step(t) { const k = Math.min(1, (t - t0) / 1600), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e); if (k < 1) requestAnimationFrame(step); })(t0); };
    const cio = io && new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { count(e.target); cio.unobserve(e.target); } }), { threshold: 0.6 });
    L.querySelectorAll('.cnt').forEach((c) => { c.textContent = '0'; cio ? cio.observe(c) : (c.textContent = c.dataset.to); });
    L.querySelectorAll('.lp-foot > *:not(.lp-wheat), .lp-ticker').forEach((x, i) => { x.classList.add('rv', 'rv-pop'); x.style.setProperty('--d', i * 100 + 'ms'); if (io) io.observe(x); else x.classList.add('in'); });
    secs.forEach((s) => { if (s.classList.contains('lp-stats') && io) { s.querySelectorAll('.lp-stat').forEach((x, i) => { x.classList.add('rv', 'rv-s'); x.style.setProperty('--d', i * 120 + 'ms'); io.observe(x); }); } });
    let tick = false;
    const upd = () => {
      tick = false;
      if (!h.isConnected) { removeEventListener('scroll', on); return; }
      const y = scrollY, vh = innerHeight, hp = Math.max(0, Math.min(1, y / (h.offsetHeight * 0.8)));
      h.style.setProperty('--hp', hp.toFixed(3)); h.style.setProperty('--hy', (y * 0.35).toFixed(0) + 'px');
      let cur = 0;
      secs.forEach((s, i) => {
        const r = s.getBoundingClientRect(); const v = Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.55)));
        s.style.setProperty('--sv', v.toFixed(3)); if (r.top < vh * 0.5) cur = i + 1;
      });
      dots.forEach((d, i) => d.classList.toggle('on', i === cur));
      movers.forEach((m) => { const r = m.getBoundingClientRect(); if (r.bottom < -200 || r.top > vh + 200) return; m.style.setProperty('--p', Math.max(-1.4, Math.min(1.4, (r.top + r.height / 2 - vh / 2) / (vh / 2))).toFixed(3)); });
      const mx = document.documentElement.scrollHeight - vh; top.style.setProperty('--sp', (mx > 0 ? Math.min(1, y / mx) : 0).toFixed(3)); top.classList.toggle('show', y > vh * 0.6);
      nav.classList.toggle('show', y > vh * 0.25);
    };
    const on = () => { if (!tick) { tick = true; requestAnimationFrame(upd); } };
    addEventListener('scroll', on, { passive: true }); addEventListener('resize', on); upd();
  }

  /* logged-in pages: cards below the fold slide up as you scroll down to them */
  const sio = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('sr-in'); sio.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
  function appScroll(m) {
    if (!sio) return;
    m.querySelectorAll('.lcard, .card, .grid > *, .row-item, table tr').forEach((el) => {
      if (el.dataset.sr) return; el.dataset.sr = '1';
      if (el.getBoundingClientRect().top < innerHeight * 0.95) return;      // already on screen: leave alone
      el.classList.add('sr'); el.style.setProperty('--sd', ((el.parentElement ? [...el.parentElement.children].indexOf(el) : 0) % 4) * 70 + 'ms'); sio.observe(el);
    });
  }

  /* ---- agriculture picture slideshow: a new picture every 5 seconds, cross-fading (hero + logged-in background) ---- */
  const SLIDES = [];
  const SLIDE_MS = 5000;
  /* Background mode:  'single' = one fixed picture (default)
                       'time'   = ONE picture chosen from the visitor's real clock (sunrise / day / dusk), no switching
                       'slides' = changes every 5 seconds */
  const BG_MODE = 'single';
  const hourPick = () => { const h = new Date().getHours(); return h >= 5 && h < 9 ? 0 : h >= 9 && h < 16 ? 1 : h >= 16 && h < 19 ? 4 : 3; };
  function slideshow(host, cls, tint) {
    if (BG_MODE === 'single') return;
    const fixed = BG_MODE === 'time';
    SLIDES.forEach((u) => { const im = new Image(); im.src = u; });                       // preload so the first cross-fade is smooth
    const box = document.createElement('div'); box.className = cls; box.setAttribute('aria-hidden', 'true');
    const items = SLIDES.map((u, i) => { const el = document.createElement('i'); el.style.backgroundImage = (tint ? tint + ',' : '') + 'url("' + u + '")'; el.style.animationDelay = (-i * 3.1) + 's'; box.appendChild(el); return el; });
    let k = fixed ? hourPick() : 0; items[k].classList.add('on');
    let dots = null;
    if (fixed) { box.classList.add('still'); host.insertBefore(box, host.firstChild); return; }
    if (cls === 'lp-slides') {
      dots = document.createElement('div'); dots.className = 'lp-sdots';
      SLIDES.forEach((_, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Picture ' + (i + 1)); b.innerHTML = '<s></s>'; b.addEventListener('click', () => { show(i); restart(); }); dots.appendChild(b); });
      host.appendChild(dots);
    }
    const show = (n) => { items[k].classList.remove('on'); k = (n + items.length) % items.length; items[k].classList.add('on'); if (dots) [...dots.children].forEach((d, i) => { d.classList.remove('on'); if (i === k) { void d.offsetWidth; d.classList.add('on'); } }); };
    let timer = 0; const restart = () => { clearInterval(timer); timer = setInterval(() => {
      if (!host.isConnected || (cls === 'app-bg' && !document.querySelector('#main'))) { clearInterval(timer); box.remove(); if (dots) dots.remove(); return; }
      show(k + 1); }, SLIDE_MS); };
    host.insertBefore(box, host.firstChild); show(0); restart();
  }

  function landing() {
    const h = document.querySelector('.lp-hero'); if (!h || h.dataset.fx) return;
    h.dataset.fx = '1'; root.classList.add('js-rv');
    slideshow(h, 'lp-slides'); leaves(h); parallax(h);
    scrollShow(h); pageScroll(h);
    const wh = document.querySelector('.lp-wheat'); if (wh && !wh.firstChild) { wheat(wh); wh.querySelectorAll('i').forEach((i) => { i.style.transitionDelay = (Math.random() * 1.1).toFixed(2) + 's'; }); if (io) io.observe(wh); else wh.classList.add('in'); }
    if (typeof S !== 'undefined') S.landingSeen = true;     // later re-renders (role tabs, OTP) skip the entrance sequence
  }

  new MutationObserver(() => {
    landing();
    const m = document.getElementById('main');
    if (m && !document.querySelector('.app-fx')) leaves(null);
    if (m && !document.querySelector('.app-bg')) slideshow(document.body, 'app-bg', 'linear-gradient(rgba(2,26,10,.38), rgba(2,26,10,.58))');
    if (m) appScroll(m);
    if (m && typeof S !== 'undefined' && S.view !== lastView) { lastView = S.view; m.classList.add('enter'); clearTimeout(tm); tm = setTimeout(() => m.classList.remove('enter'), 1200); }
    if (!m) lastView = null;
  }).observe(document.body, { childList: true, subtree: true });
})();
