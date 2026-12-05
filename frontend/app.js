'use strict';
/* Core: boot, auth, shell/navigation, live stream, notifications, listings + live bidding. */
const _ic = (p) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const NAVIC = {
  dashboard: _ic('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
  robot: _ic('<rect x="3" y="9" width="18" height="7" rx="2"/><circle cx="8" cy="18.5" r="1.8"/><circle cx="16" cy="18.5" r="1.8"/><path d="M12 9V5"/><path d="M9.5 5h5"/><path d="M7 12.5h2M15 12.5h2"/>'),
  logbook: _ic('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M8 7h8M8 11h8"/>'),
  listings: _ic('<path d="M12 21V9"/><path d="M12 9c0-3 2-5 5-5 0 3-2 5-5 5z"/><path d="M12 13c0-3-2-5-5-5 0 3 2 5 5 5z"/><path d="M12 17c0-2.5 1.6-4 4-4 0 2.5-1.6 4-4 4z"/>'),
  schemes: _ic('<path d="M3 21h18M5 21V10M19 21V10M3 10l9-7 9 7M9 21v-6h6v6"/>'),
  market: _ic('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
  advisor: _ic('<path d="M9 3h6"/><path d="M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2.2h12.4a1.5 1.5 0 0 0 1.3-2.2L14 9V3"/><path d="M7.5 15h9"/>'),
  shop: _ic('<path d="M6 6h15l-1.6 8.5a2 2 0 0 1-2 1.5H8.6a2 2 0 0 1-2-1.6L4.5 3H2"/><circle cx="9" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/>'),
  rewards: _ic('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/><path d="M12 8C10 8 8 7 8 5.5S9.5 3 11 4c.8.5 1 2 1 4zM12 8c2 0 4-1 4-2.5S14.5 3 13 4c-.8.5-1 2-1 4z"/>'),
  assistant: _ic('<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4"/><circle cx="12" cy="3.5" r="1"/><circle cx="9" cy="14" r="1.2"/><circle cx="15" cy="14" r="1.2"/>'),
  profile: _ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>'),
  nearby: _ic('<path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>'),
  marketplace: _ic('<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>'),
  mybids: _ic('<path d="M14 4l6 6-3 3-6-6z"/><path d="M11 7L4 14l3 3 7-7"/><path d="M3 21h9"/>'),
  wallet: _ic('<path d="M3 7a2 2 0 0 1 2-2h13v4"/><rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="16.5" cy="13.5" r="1.2"/>'),
  transactions: _ic('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
  overview: _ic('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
  users: _ic('<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><path d="M17 5a3 3 0 0 1 0 6M19 14c2 .6 3 2.5 3 5"/>'),
  alistings: _ic('<path d="M12 21V9"/><path d="M12 9c0-3 2-5 5-5 0 3-2 5-5 5z"/><path d="M12 13c0-3-2-5-5-5 0 3 2 5 5 5z"/>'),
  abids: _ic('<path d="M14 4l6 6-3 3-6-6z"/><path d="M11 7L4 14l3 3 7-7"/>'),
  atx: _ic('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
  aorders: _ic('<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'),
};
const initialOf = (n) => (String(n || 'U').trim()[0] || 'U').toUpperCase();
const NAV = {
  farmer: [['dashboard', '', 'dashboard'], ['robot', '', 'Robot Control'], ['logbook', '', 'Farm Logbook'], ['listings', '', 'my_listings'], ['schemes', '', 'schemes'], ['wallet', '', 'wallet'], ['market', '', 'market'], ['advisor', '', 'soil_advisor'], ['shop', '', 'shop'], ['rewards', '', 'rewards'], ['assistant', '', 'assistant'], ['profile', '', 'profile']],
  buyer: [['dashboard', '', 'dashboard'], ['nearby', '', 'Nearby farmers'], ['marketplace', '', 'marketplace'], ['mybids', '', 'my_bids'], ['wallet', '', 'wallet'], ['advisor', '', 'soil_advisor'], ['transactions', '', 'transactions'], ['market', '', 'market'], ['assistant', '', 'assistant']],
  admin: [['overview', '', 'dashboard'], ['users', '', 'Users'], ['alistings', '', 'Listings'], ['abids', '', 'Bids'], ['atx', '', 'transactions'], ['aorders', '', 'orders']],
};
const QUALITY = { A: 'Grade A (premium)', B: 'Grade B (standard)', C: 'Grade C (fair)' };

/* ------------------------------------------------------------------ boot / session */
async function boot() {
  S.cfg = await fetch('/api/config').then((r) => r.json());
  if (S.token) {
    try { const d = await api('/me'); S.user = d.user; startSession(); return; } catch (_) { S.token = null; localStorage.removeItem('ac_token'); }
  }
  authScreen();
}
function setLangAttrs() { document.documentElement.lang = S.lang; document.documentElement.dir = RTL.includes(S.lang) ? 'rtl' : 'ltr'; }
function startSession() {
  if (S.user.role !== 'admin' && S.user.language && !localStorage.getItem('ac_lang_manual')) S.lang = S.user.language;
  shell();
  try { connectStream(); } catch (e) { console.warn('stream error', e); }
  try { refreshUnread(); } catch (e) { console.warn('unread error', e); }
  try {
    if (typeof initLiveLocation === 'function') initLiveLocation();
  } catch (e) {
    console.warn('location error', e);
  }
  go(S.user.role === 'admin' ? 'overview' : 'dashboard');
  ensureTranslations();
}
function setSession(d) { S.token = d.token; S.user = d.user; localStorage.setItem('ac_token', d.token); startSession(); }
function logout() {
  if (S.es) S.es.close();
  if (typeof stopAutoAdvisor === 'function') stopAutoAdvisor();
  S.adv = {}; const lc = $('#locConsent'); if (lc) lc.remove();
  S.token = null; S.user = null; S.chat = []; localStorage.removeItem('ac_token'); closeModal(); authScreen();
}
async function ensureTranslations() {
  if (S.lang === 'en' || !S.token) return;
  if (S.cfg.ai_mode !== 'claude') {
    if (!TR[S.lang] && !S.warnedLang) { S.warnedLang = 1; toast('Interface text for this language is shown in English. Set ANTHROPIC_API_KEY to translate all 22 languages automatically. Voice and the assistant already use your language.', 'warn'); }
    return;
  }
  if (TR[S.lang] || DYN[S.lang]) return;
  try {
    const r = await api('/i18n/translate', { method: 'POST', body: { lang: S.lang, strings: EN } });
    if (Object.keys(r.strings || {}).length) { DYN[S.lang] = r.strings; shell(); go(S.view); }
    else if (!S.warnedLang) { S.warnedLang = 1; toast('Interface text for this language is shown in English. Set ANTHROPIC_API_KEY to translate all 22 languages. Voice and the assistant already use your language.', 'warn'); }
  } catch (_) { /* keep English */ }
}

/* ------------------------------------------------------------------ auth */
const langSelect = () => `<select data-change="lang" aria-label="${esc(t('language'))}">${S.cfg.languages.map((l) => `<option value="${l.code}" ${l.code === S.lang ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>`;
const districtOpts = (sel) => S.cfg.districts.map((d) => `<option ${d === sel ? 'selected' : ''}>${esc(d)}</option>`).join('');
const cropChecks = (sel = []) => `<div class="seg">${S.cfg.crops.map((c) => `<label><input type="checkbox" name="crops" value="${c}" ${sel.includes(c) ? 'checked' : ''}> ${CROP_ICON[c]} ${esc(cropName(c))}</label>`).join('')}</div>`;

function authScreen() {
  setLangAttrs();
  S.authRole = S.authRole || 'farmer';
  const feats = [['🔨', 'f1'], ['', 'f2'], ['', 'f3'], ['', 'f4'], ['🎙️', 'f5'], ['', 'f6']];
  const steps = ['s1', 's2', 's3', 's4'];
  const ticker = `<span> Tomato <b>₹2,540</b> <em class="up">▲ 4%</em></span><span> Rice <b>₹2,359</b> <em class="up">▲ 3%</em></span><span> Maize <b>₹2,183</b> <em class="dn">▼ 1.5%</em></span><span> Onion <b>₹2,277</b> <em class="up">▲ 3.4%</em></span><span> Potato <b>₹1,980</b> <em class="up">▲ 1.2%</em></span><span> Wheat <b>₹2,961</b> <em class="up">▲ 2.1%</em></span><span> Banana <b>₹1,640</b> <em class="dn">▼ 0.8%</em></span><span> Mango <b>₹4,120</b> <em class="up">▲ 5%</em></span>`;
  $('#app').innerHTML = `<div class="landing${S.landingSeen ? ' seen' : ''}"> <section class="lp-hero"><div class="lp-frame" aria-hidden="true"></div> <header class="lp-top"><div class="brand"><span class="mark"></span> ${esc(t('app_name'))}</div> <nav class="lp-links"><a href="#features">${esc(t('lp_features'))}</a><a href="#how">${esc(t('lp_howt'))}</a><a href="#about">About us</a><a href="#login">${esc(t('lp_start'))}</a></nav> ${langSelect()}<a class="lp-burger" href="#login" aria-label="${esc(t('lp_start'))}"><i></i><i></i></a></header> <div class="lp-cards" id="cards"> <a class="lp-svc on" href="#features"><span class="ic">🔨</span><b>Live bidding</b><dl><dt>For</dt><dd>Farmers and buyers</dd><dt>Cost</dt><dd>Free to join</dd></dl><span class="more">More info <i>→</i></span></a> <a class="lp-svc" href="#features"><span class="ic"></span><b>Soil &amp; IoT</b><dl><dt>For</dt><dd>Live moisture &amp; gas</dd><dt>Cost</dt><dd>Free</dd></dl><span class="more">More info <i>→</i></span></a> <a class="lp-svc" href="#features"><span class="ic"></span><b>Price AI</b><dl><dt>For</dt><dd>7-day market forecast</dd><dt>Cost</dt><dd>Free</dd></dl><span class="more">More info <i>→</i></span></a> </div> <div class="lp-login" id="login"><div class="auth-card"><h2>${esc(t('lp_login'))}</h2> <div class="tabs" role="tablist">${['farmer', 'buyer', 'admin'].map((r) => `<button role="tab" class="${S.authRole === r ? 'on' : ''}" data-act="auth-role" data-v="${r}">${esc(t(r))}</button>`).join('')}</div> <div id="authbody"></div> ${S.cfg.demo_mode ? `<div class="demo small"><b>Demo logins</b> <span class="muted">(DEMO_MODE on)</span> <div class="row" style="margin-top:.5rem"> <button class="btn sm" data-act="demo" data-k="f1"> Ramesh (farmer)</button><button class="btn sm" data-act="demo" data-k="f2"> Lakshmi (farmer)</button> <button class="btn sm" data-act="demo" data-k="b1"> Anand Traders</button><button class="btn sm" data-act="demo" data-k="b2"> FreshMart</button><button class="btn sm" data-act="demo" data-k="b3"> AgroFoods</button> <button class="btn sm" data-act="demo" data-k="a"> Admin</button></div></div>` : ''}</div></div> <div class="lp-copy"><span class="lp-scroll"><i></i> Scroll down</span> <div class="lp-big"><h1><span class="ln"><span>Sell direct.</span></span><span class="ln"><span>Grow together.</span></span></h1> <div class="lp-about" id="about"><b>About us</b><p>${esc(t('lp_sub'))}</p><p>Register free with your mobile number, list your crop with live IoT sensor readings and growth photos, and let verified buyers compete for it.</p></div></div> </div> </section> <div class="lp-ticker" data-notrans aria-hidden="true"><div class="track">${ticker}${ticker}</div></div> <section class="lp-sec" id="features"><h2>${esc(t('lp_feat'))}</h2><div class="lp-grid">${feats.map(([ic, k]) => `<div class="lp-feat"><div class="ic">${ic}</div><h3>${esc(t(k + 't'))}</h3><p>${esc(t(k + 'd'))}</p></div>`).join('')}</div></section> <section class="lp-sec lp-stats" id="stats" aria-label="AgriConnect live numbers" data-live="1"><span class="lp-live"><i></i> LIVE</span><div class="lp-stat"><b><span class="cnt" data-live="farmers" data-to="3">3</span></b><span>farmers on the platform</span></div><div class="lp-stat"><b><span class="cnt" data-live="buyers" data-to="3">3</span></b><span>verified buyers</span></div><div class="lp-stat"><b><span class="cnt" data-live="open_listings" data-to="4">4</span></b><span>crop listings open right now</span></div><div class="lp-stat"><b><span class="cnt" data-to="22">22</span></b><span>languages with voice</span></div></section> <section class="lp-sec alt" id="how"><h2>${esc(t('lp_howt'))}</h2><ol class="lp-steps">${steps.map((k, i) => `<li><span class="n">${i + 1}</span><h3>${esc(t(k + 't'))}</h3><p>${esc(t(k + 'd'))}</p></li>`).join('')}</ol></section> <footer class="lp-foot"><div class="lp-wheat" aria-hidden="true"></div><div>${esc(t('lp_foot'))} · ${esc(t('tagline'))}</div><div class="muted small">${esc(t('lp_note'))}</div></footer></div>`;
  renderAuthBody();
}

function renderAuthBody() {
  const b = $('#authbody'); if (!b) return;
  if (S.authRole === 'farmer') {
    const o = S.otp;
    b.innerHTML = !o ? `<form data-submit="otp-request"><div class="field"><label for="mob">${esc(t('mobile'))}</label><input id="mob" name="mobile" inputmode="numeric" maxlength="10" placeholder="9876543210" required autocomplete="tel"></div><button class="btn primary" style="width:100%">${esc(t('get_otp'))}</button></form>`
      : `<form data-submit="otp-verify"> <p class="small">OTP sent to <b>${esc(o.mobile)}</b>. ${o.demo ? `<span class="banner info" style="display:inline-block;padding:.2rem .5rem">Demo OTP: <b>${esc(o.demo)}</b> <a href="#" data-act="fill-otp">fill</a></span>` : 'Check your SMS inbox.'}</p> <div class="field"><label for="otp">${esc(t('otp'))}</label><input id="otp" name="otp" inputmode="numeric" maxlength="6" required autocomplete="one-time-code"></div> ${o.is_new ? `<h3>Create your free farmer profile</h3> <div class="form2"><div class="field"><label>${esc(t('name'))}</label><input name="name" required maxlength="80"></div> <div class="field"><label>${esc(t('district'))}</label><select name="district">${districtOpts('Shivamogga')}</select></div> <div class="field"><label>${esc(t('farm_size'))}</label><input name="farm_size_acres" type="number" step="0.1" min="0"></div> <div class="field"><label>${esc(t('language'))}</label><select name="language">${S.cfg.languages.map((l) => `<option value="${l.code}" ${l.code === S.lang ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div></div> <div class="field"><label>${esc(t('crops'))}</label>${cropChecks()}</div>` : ''}
          <div class="row"><button class="btn primary" style="flex:1">${esc(t('verify'))}</button><button type="button" class="btn ghost" data-act="otp-back">←</button></div> <div style="margin-top:.6rem;text-align:center"> <button type="button" class="btn sm ghost" id="resendBtn" data-act="otp-resend" disabled>Resend OTP (<span id="resendCountdown">30</span>s)</button> </div> </form>`;
    // Start resend countdown if otp panel is freshly shown
    if (o && !o._timerStarted) { o._timerStarted = true; _startResendTimer(); }
  } else if (S.authRole === 'buyer') {
    const reg = S.buyerMode === 'register';
    b.innerHTML = `<div class="seg" style="margin-bottom:.8rem"><label><input type="radio" name="bm" ${!reg ? 'checked' : ''} data-act="buyer-mode" data-v="login"> ${esc(t('login'))}</label><label><input type="radio" name="bm" ${reg ? 'checked' : ''} data-act="buyer-mode" data-v="register"> ${esc(t('register'))}</label></div>` + (reg
      ? `<form data-submit="buyer-register"><div class="form2"> <div class="field"><label>${esc(t('name'))}</label><input name="name" required></div><div class="field"><label>${esc(t('org'))}</label><input name="org_name"></div> <div class="field"><label>${esc(t('mobile'))}</label><input name="mobile" inputmode="numeric" maxlength="10" required></div><div class="field"><label>${esc(t('email'))}</label><input name="email" type="email"></div> <div class="field"><label>Buyer type</label><select name="buyer_type"><option value="retailer">Retailer</option><option value="wholesaler">Wholesaler</option><option value="company">Agri company</option><option value="consumer">Consumer</option></select></div> <div class="field"><label>${esc(t('district'))}</label><select name="district">${districtOpts('Bengaluru')}</select></div></div> <div class="field"><label>${esc(t('password'))} (min 6)</label><input name="password" type="password" minlength="6" required autocomplete="new-password"></div> <button class="btn primary" style="width:100%">${esc(t('register'))}</button></form>`
      : `<form data-submit="login"><div class="field"><label>${esc(t('mobile'))}</label><input name="login" inputmode="numeric" maxlength="10" required autocomplete="username"></div><div class="field"><label>${esc(t('password'))}</label><input name="password" type="password" required autocomplete="current-password"></div><button class="btn primary" style="width:100%">${esc(t('login'))}</button></form>`);
  } else {
    b.innerHTML = `<form data-submit="login"><div class="field"><label>Admin username</label><input name="login" required autocomplete="username"></div><div class="field"><label>${esc(t('password'))}</label><input name="password" type="password" required autocomplete="current-password"></div><button class="btn primary" style="width:100%">${esc(t('login'))}</button></form>`;
  }
}

ACT['auth-role'] = (el) => { S.authRole = el.dataset.v; S.otp = null; authScreen(); };
ACT['buyer-mode'] = (el) => { S.buyerMode = el.dataset.v; renderAuthBody(); };
ACT['otp-back'] = () => { S.otp = null; _clearResendTimer(); renderAuthBody(); };
ACT['fill-otp'] = () => { const i = $('#otp'); if (i) i.value = S.otp.demo; };

/* ---- Resend OTP: 30-second countdown ---- */
let _resendTimer = null;
function _clearResendTimer() { if (_resendTimer) { clearInterval(_resendTimer); _resendTimer = null; } }
function _startResendTimer() {
  _clearResendTimer();
  let secs = 30;
  const tick = () => {
    const btn = $('#resendBtn'); const cd = $('#resendCountdown');
    if (!btn) { _clearResendTimer(); return; }
    secs--;
    if (cd) cd.textContent = secs;
    if (secs <= 0) {
      _clearResendTimer();
      btn.disabled = false;
      btn.textContent = 'Resend OTP';
    }
  };
  _resendTimer = setInterval(tick, 1000);
}
ACT['otp-resend'] = async (el) => {
  el.disabled = true;
  el.textContent = 'Sending…';
  try {
    const r = await api('/auth/farmer/otp', { method: 'POST', body: { mobile: S.otp.mobile } });
    S.otp = { ...S.otp, demo: r.demo_otp || null, _timerStarted: false };
    renderAuthBody();
    toast('OTP resent!', 'ok');
  } catch (e) {
    toast(e.message, 'err');
    el.disabled = false;
    el.textContent = 'Resend OTP';
  }
};

ACT.demo = async (el) => {
  const k = el.dataset.k;
  try {
    if (k[0] === 'f') {
      const mobile = k === 'f1' ? '9000000001' : '9000000002';
      const o = await api('/auth/farmer/otp', { method: 'POST', body: { mobile } });
      setSession(await api('/auth/farmer/verify', { method: 'POST', body: { mobile, otp: o.demo_otp } }));
    } else {
      const login = k === 'a' ? 'admin' : { b1: '9100000001', b2: '9100000002', b3: '9100000003' }[k];
      setSession(await api('/auth/login', { method: 'POST', body: { login, password: k === 'a' ? 'admin123' : 'buyer123' } }));
    }
  } catch (e) { toast(e.message, 'err'); }
};
const formData = (f) => { const o = {}; new FormData(f).forEach((v, k) => { if (k !== 'crops') o[k] = v; }); o.crops = $$('input[name=crops]:checked', f).map((c) => c.value); return o; };
SUB['otp-request'] = async (f) => {
  const mobile = f.mobile.value.trim();
  if (!/^[6-9]\d{9}$/.test(mobile)) { toast('Enter a valid 10-digit Indian mobile number starting with 6–9', 'err'); return; }
  try {
    const r = await api('/auth/farmer/otp', { method: 'POST', body: { mobile } });
    S.otp = { mobile, is_new: r.is_new, demo: r.demo_otp || null };
    renderAuthBody();
  } catch (e) { toast(e.message, 'err'); }
};
SUB['otp-verify'] = async (f) => {
  const d = formData(f); const body = { mobile: S.otp.mobile, otp: d.otp };
  if (S.otp.is_new) body.profile = { name: d.name, district: d.district, farm_size_acres: d.farm_size_acres, language: d.language, crops: d.crops };
  try {
    const r = await api('/auth/farmer/verify', { method: 'POST', body });
    S.otp = null; _clearResendTimer(); setSession(r);
    if (body.profile) { S.lang = body.profile.language; localStorage.setItem('ac_lang', S.lang); shell(); go('dashboard'); }
  } catch (e) { toast(e.message, 'err'); }
};
SUB.login = async (f) => { try { setSession(await api('/auth/login', { method: 'POST', body: formData(f) })); } catch (e) { toast(e.message, 'err'); } };
SUB['buyer-register'] = async (f) => { try { setSession(await api('/auth/buyer/register', { method: 'POST', body: formData(f) })); } catch (e) { toast(e.message, 'err'); } };

/* ------------------------------------------------------------------ shell / navigation */
function shell() {
  setLangAttrs();
  const items = NAV[S.user.role].map(([id, ic, label]) => `<button data-act="nav" data-v="${id}" class="${S.view === id ? 'on' : ''}"><i class="ni">${NAVIC[id] || ic}</i><span>${esc(t(label))}</span></button>`).join('');
  $('#app').innerHTML = `<header class="top"><div class="brand"><span class="mark"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19C5 10 10 4 20 4c0 10-6 15-15 15z"/><path d="M5 19c3-5 6-8 10-10"/></svg></span><span class="bt"><b>AGRICONNECT</b><small>Farm AI &amp; Market Platform</small></span></div>${langSelect()}
    <button class="btn sm" id="headerLocBtn" data-act="open-loc-modal" style="display:flex;align-items:center;gap:.35rem;border-radius:20px;padding:3px 10px;background:rgba(255,255,255,0.15);color:#fff;border:1px solid rgba(255,255,255,0.25);cursor:pointer" title="Click to view or change location"> <span id="headerLocDot" style="width:8px;height:8px;border-radius:50%;background:#f59e0b;display:inline-block"></span> <span id="headerLocText">Detecting location…</span> </button> <button class="btn sm" data-act="bell" aria-label="${esc(t('notifications'))}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg><span class="badge" id="badge" ${S.unread ? '' : 'hidden'}>${S.unread}</span></button> <span class="chip-user"><i class="av">${esc(initialOf(S.user.name))}</i><span>${esc(S.user.name)}</span></span><button class="btn sm" data-act="logout">${esc(t('logout'))}</button></header> <nav class="nav">${items}</nav><main id="main" class="main"></main> <button class="fab no-print" data-act="fab-mic" aria-label="${esc(t('speak'))}" title="${esc(t('speak'))}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></svg></button>`;
  try {
    if (typeof updateHeaderLocationUI === 'function') updateHeaderLocationUI();
  } catch (e) { console.warn('header loc UI error', e); }
}
function go(view) {
  S.view = view;
  $$('.nav button').forEach((b) => b.classList.toggle('on', b.dataset.v === view));
  const m = $('#main'); if (!m) return;
  m.innerHTML = '<p class="loading">…</p>';
  Promise.resolve().then(() => V[view]()).catch((err) => { m.innerHTML = `<div class="banner err">${esc(err.message)}</div>`; });
  window.scrollTo(0, 0);
}
ACT.nav = (el) => go(el.dataset.v);
ACT.logout = logout;
ACT.close = closeTop;
CHG.lang = (el) => {
  S.lang = el.value; localStorage.setItem('ac_lang', S.lang); localStorage.setItem('ac_lang_manual', '1');
  if (!S.token) { authScreen(); return; }
  if (S.user.role !== 'admin') api('/me', { method: 'PUT', body: { language: S.lang } }).catch(() => {});
  shell(); go(S.view); ensureTranslations();
};
ACT['fab-mic'] = (el) => {
  go('assistant');
  setTimeout(() => listen((txt) => { const i = $('#chatin'); if (i) { i.value = txt; sendChat(); } }, el), 250);
};

/* ------------------------------------------------------------------ notifications + live stream */
async function refreshUnread() {
  try { const d = await api('/notifications'); S.unread = d.unread; S.notes = d.items; const b = $('#badge'); if (b) { b.textContent = S.unread; b.hidden = !S.unread; } } catch (_) { /* ignore */ }
}
ACT.bell = async () => {
  const d = await api('/notifications');
  modal(`<h2> ${esc(t('notifications'))}</h2>${d.items.length ? d.items.map((n) => `<div class="card flat ${n.ref === 'schemes' ? 'click' : ''}" ${n.ref === 'schemes' ? 'data-act="go-schemes"' : ''} style="margin-bottom:.4rem;${n.is_read ? '' : 'border-color:var(--g600)'}">${esc(n.message)}<div class="small muted">${when(n.created_at)} ${n.ref === 'schemes' ? '· <b style="color:var(--g600)">Tap to view schemes →</b>' : ''}</div></div>`).join('') : '<p class="muted">Nothing yet.</p>'}`);
  await api('/notifications/read', { method: 'POST' }); S.unread = 0; const b = $('#badge'); if (b) b.hidden = true;
};
ACT['go-schemes'] = () => { closeTop(); go('schemes'); };
const softRefresh = debounce(() => { if (REFRESH[S.view]) REFRESH[S.view](); }, 350);
function connectStream() {
  if (S.es) S.es.close();
  S.es = new EventSource('/api/stream?token=' + encodeURIComponent(S.token));
  S.es.addEventListener('notification', (e) => {
    const d = JSON.parse(e.data); toast(d.message, d.kind); S.unread++; const b = $('#badge'); if (b) { b.textContent = S.unread; b.hidden = false; }
    if (d.kind === 'reward' || d.kind === 'wallet' || d.kind === 'sale') softRefresh();
  });
  const live = (e) => {
    const d = JSON.parse(e.data);
    if (S.open && S.open.id === d.listing_id) refreshBoard();
    softRefresh();
  };
  S.es.addEventListener('bid_update', live);
  S.es.addEventListener('listing_changed', live);
  S.es.addEventListener('bot_update', (e) => {
    try {
      const m = JSON.parse(e.data);
      if (typeof updateBotMapUI === 'function') updateBotMapUI(m);
    } catch (_) {}
  });
  S.es.addEventListener('sensor_reading', (e) => {
    try {
      const d = JSON.parse(e.data);
      if (d.ph != null) { S.adv = S.adv || {}; S.adv.ph = d.ph; }
      if (d.source === 'sensor') {
        const parts = [];
        if (d.moisture != null) parts.push(`Moisture ${Number(d.moisture).toFixed(1)}%`);
        else if (d.soil_raw != null) parts.push(`Soil ADC ${d.soil_raw}`);
        if (d.gas_ppm != null) parts.push(`Gas ${Number(d.gas_ppm).toFixed(1)}`);
        else if (d.gas_raw != null) parts.push(`Gas ADC ${d.gas_raw}`);
        if (d.ph != null) parts.push(`pH ${Number(d.ph).toFixed(1)}`);
        toast(` Real Sensor Reading: ${parts.join(' · ') || 'updated'}`, 'ok');
      }
      // Auto-update Farmer Live Monitoring without re-rendering whole dashboard
      if (S.user && S.user.role === 'farmer' && S.view === 'dashboard' && typeof renderFarmerMonitoringSection === 'function') {
        renderFarmerMonitoringSection();
      } else if (S.view === 'advisor') {
        softRefresh();
      }
      // Auto-update open Crop Listing Detail Page if reading belongs to that listing
      if (S.open && d.listing_id && S.open.id === d.listing_id) {
        refreshBoard();
      }
    } catch (_) {}
  });
}

/* ------------------------------------------------------------------ listing cards / detail / live bidding */
function listingCard(l) {
  const displayImg = l.image_url || l.crop_proof_image;
  const img = displayImg ? `style="background-image:url('${esc(displayImg)}')"` : '';
  const stat = l.status === 'open' ? '' : `<span class="pill ${l.status === 'sold' ? 'blue' : 'gray'}">${esc(l.status)}</span>`;
  const s = l.sensor;
  const modePill = l.sensor_mode === 'real'
    ? '<span class="pill sm" style="font-size:.7rem;padding:1px 6px;background:#dcfce7;color:#166534">● REAL SENSOR</span>'
    : l.sensor_mode === 'demo'
      ? '<span class="pill sm amber" style="font-size:.7rem;padding:1px 6px"> DEMO DATA</span>'
      : '<span class="pill sm gray" style="font-size:.7rem;padding:1px 6px"> No sensor</span>';
  const moistChip = s && s.soil_calibrated && s.moisture_calibrated != null
    ? `<span class="pill sm" style="font-size:.7rem;padding:1px 6px;background:#e0f2fe;color:#0369a1"> ${Number(s.moisture_calibrated).toFixed(1)}% (${esc(s.moisture_status)})</span>`
    : (s && s.soil_raw != null ? `<span class="pill sm" style="font-size:.7rem;padding:1px 6px;background:#e0f2fe;color:#0369a1"> ${s.soil_raw} ADC</span>` : '');
  const gasChip = s && s.gas_display != null
    ? `<span class="pill sm" style="font-size:.7rem;padding:1px 6px;background:#fef3c7;color:#92400e"> ${s.gas_display} ${esc(s.gas_unit || 'raw')}</span>`
    : '';
  const photoChip = l.image_count ? `<span class="pill sm gray" style="font-size:.7rem;padding:1px 6px"> ${l.image_count} farmer photo${l.image_count > 1 ? 's' : ''}</span>` : '';
  const sensorPill = `<div class="row" style="gap:.3rem;margin-top:.35rem;flex-wrap:wrap">${modePill}${moistChip}${gasChip}${photoChip}</div>`;
  const kg = Math.round((l.quantity_qtl || 0) * 100);
  return `<div class="card lcard" data-act="open-listing" data-id="${l.id}" tabindex="0" role="button" aria-label="${esc(l.crop)}"> <div class="img" ${img}>${displayImg ? '' : CROP_ICON[l.crop] || ''}</div> <div class="bd"><div class="row between"><h3 style="margin:0">${esc(cropName(l.crop))}${l.variety ? ` <span class="muted small">${esc(l.variety)}</span>` : ''}</h3><span class="pill">Grade ${esc(l.quality)}</span></div> <div class="small muted">${num(l.quantity_qtl, 1)} qtl (${num(kg)} kg) ·  ${esc(l.district || '')} · ${esc(l.farmer?.name || '')}</div> ${sensorPill}
      <div class="row between" style="margin-top:.4rem"><div><div class="small muted">Min ${inr(l.min_price)}/qtl</div><div class="price">${l.top_bid ? inr(l.top_bid) : '—'} <span class="small muted">${l.top_bid ? 'top bid' : 'no bids'}</span></div></div> <div class="right">${stat}<div class="small muted">${l.bid_count} bid${l.bid_count === 1 ? '' : 's'}</div></div></div></div></div>`;
}
ACT['open-listing'] = (el) => openListing(+el.dataset.id);

async function openListing(id) {
  const l = await api('/listings/' + id);
  modal('<div id="lhead"></div><div id="board"></div><div id="bidform"></div><div id="enqwrap"></div>', 'wide');
  S.open = { id, seen: {}, role: S.user.role, listing: l, photoIdx: 0 };
  renderHead(l); renderBoard(l);
  if (S.user.role === 'buyer') { S.open.wallet = (await api('/wallet')); renderBidForm(l); }
  const ew = $('#enqwrap');
  if (ew && typeof renderEnquirySection === 'function') ew.innerHTML = renderEnquirySection(l);
}
async function refreshBoard() {
  if (!S.open) return;
  try {
    const l = await api('/listings/' + S.open.id);
    S.open.listing = l;
    renderHead(l); renderBoard(l);
    if (S.user.role === 'buyer') { S.open.wallet = await api('/wallet'); renderBidForm(l, true); }
    const ew = $('#enqwrap');
    if (ew && typeof renderEnquirySection === 'function') ew.innerHTML = renderEnquirySection(l);
  } catch (_) { /* modal closed meanwhile */ }
}
function renderHead(l) {
  const el = $('#lhead'); if (!el) return;
  const mon = l.sensor_monitoring || { connection_status: l.sensor_status || 'disconnected', connected: l.sensor_status === 'connected', data_mode: l.sensor_mode || 'none', latest: l.sensor, history: [] };
  const kg = Math.round((l.quantity_qtl || 0) * 100);
  const f = l.farmer || {};

  const sensorTransparency = `
    <div class="card flat" style="border:1px solid #cce3d4;border-radius:14px;padding:.95rem;margin:.8rem 0;background:#f9fcfa"> <div class="row between" style="align-items:flex-start;gap:.5rem;margin-bottom:.4rem"> <div> <h3 style="margin:0"> IoT Soil &amp; Gas Sensor Transparency</h3> <div class="small muted">Linked specifically to <b>${esc(f.name || 'Farmer')}</b> · Listing #${l.id} (${esc(l.crop)}) · Last updated: <b>${esc(fullDateTime(mon.last_updated))}</b></div> </div> <div class="row" style="gap:.4rem"> ${renderConnBadge(mon)}
          ${renderModeBadge(mon)}
        </div> </div> ${renderSensorCards(mon)}
      ${renderSensorHistoryCharts(mon)}
    </div>`;

  const gallerySection = typeof renderPhotoGallerySection === 'function' ? renderPhotoGallerySection(l) : '';

  el.innerHTML = `
    <div class="row between" style="align-items:flex-start;gap:.6rem;margin-bottom:.6rem;padding-right:1.8rem"> <div> <h2 style="margin:0">${CROP_ICON[l.crop] || ''} ${esc(cropName(l.crop))} ${l.variety ? `<span class="muted small">(${esc(l.variety)})</span>` : ''}</h2> <div class="small muted" style="margin-top:.2rem"> 👨‍ <b>${esc(f.name || 'Farmer')}</b>${f.verified ? ' <span class="pill" style="font-size:.7rem">Verified Farmer</span>' : ''}${f.rating ? ` ·  ${Number(f.rating).toFixed(1)}` : ''}
          ·  ${esc(f.village ? f.village + ', ' : '')}${esc(l.district || f.district || '')}
        </div> </div> <span class="pill ${l.status === 'open' ? '' : l.status === 'sold' ? 'blue' : 'gray'}">${l.status === 'open' ? '● LIVE LISTING' : esc(l.status)}</span> </div> <div class="grid g4" style="margin:.7rem 0"> <div class="stat"><div class="v">${num(l.quantity_qtl, 1)} qtl</div><div class="l">${num(kg)} kg · Grade ${esc(l.quality)}</div></div> <div class="stat"><div class="v">${inr(l.min_price)}</div><div class="l">minimum / qtl</div></div> <div class="stat"><div class="v">${l.top_bid ? inr(l.top_bid) : '—'}</div><div class="l">top bid / qtl</div></div> <div class="stat"><div class="v">${l.bid_count}</div><div class="l">active bids</div></div> </div> <div class="card flat" style="margin:.6rem 0;padding:.75rem"> <div class="small"><b>Crop Description &amp; Growing Information:</b> ${esc(l.description || 'No description provided.')}</div> <div class="small muted" style="margin-top:.25rem">Harvest date: <b>${esc(l.harvest_date || '—')}</b>${l.expected_price ? ` · Expected price: <b>${inr(l.expected_price)}/qtl</b>` : ''}</div> </div> ${sensorTransparency}
    ${gallerySection}`;
}
const adviceBadge = (a) => {
  if (!a) return '';
  const txt = { accept: 'good offer', consider: 'near market', wait: 'below market – consider waiting', unknown: 'no market data' }[a.verdict];
  const cls = { accept: '', consider: 'blue', wait: 'amber', unknown: 'gray' }[a.verdict];
  return `<span class="pill ${cls}"> ${txt}${a.vs_market_pct !== undefined ? ` (${sign(a.vs_market_pct)} vs ${esc(a.market)} ${inr(a.market_price)})` : ''}</span>`;
};
function renderBoard(l) {
  const el = $('#board'); if (!el) return;
  const farmerView = S.user.role !== 'buyer';
  const open = l.status === 'open';
  const seen = S.open.seen; const flashIds = [];
  l.bids.forEach((b) => { const key = b.id + ':' + b.price; if (S.open.init && !seen[key]) flashIds.push(b.id); seen[key] = 1; });
  S.open.init = true;
  const ref = l.market_ref ? `<div class="banner info small"> Nearby market price <b>${inr(l.market_ref.price)}</b>/qtl (${esc(l.market_ref.market)}) · 7-day forecast <b>${sign(l.market_ref.forecast_change_pct)}</b></div>` : '';
  const rows = l.bids.map((b, i) => {
    const cls = `bid ${i === 0 ? 'lead' : ''} ${b.mine ? 'mine' : ''} ${flashIds.includes(b.id) ? 'flash' : ''}`;
    if (farmerView) {
      const who = b.buyer ? esc(b.buyer.org || b.buyer.name) : '';
      const gainOverMin = (b.price - l.min_price) * b.quantity_qtl;
      const gainPct = l.min_price > 0 ? Math.round(((b.price - l.min_price) / l.min_price) * 100) : 0;
      const gainHtml = gainOverMin > 0 ? `<div class="small up" style="font-weight:600"> Farmer Gain: +${inr(gainOverMin)} (+${gainPct}% above minimum)</div>` : `<div class="small muted">At base reserve price</div>`;
      return `<div class="${cls}"><div class="rk">#${b.rank}</div><div><b>${who}</b> ${b.buyer?.type ? `<span class="pill gray">${esc(b.buyer.type)}</span>` : ''}
        <div class="small muted">${num(b.quantity_qtl, 1)} qtl · total ${inr(b.total)} · 🚚 ${esc(b.delivery || 'not specified')} · ${when(b.updated_at)}</div>${gainHtml}<div class="small">${adviceBadge(b.advice)}</div></div> <div class="act right"><div class="p">${inr(b.price)}</div>${open && S.user.role === 'farmer' ? `<div class="row end"><button class="btn primary sm" data-act="accept" data-id="${b.id}">${esc(t('accept'))}</button><button class="btn ghost sm" data-act="reject" data-id="${b.id}">${esc(t('reject'))}</button></div>` : ''}</div></div>`;
    }
    const mktRef = l.market_ref?.price || l.min_price || 0;
    const diff = (mktRef - b.price) * b.quantity_qtl;
    const gainStr = diff > 0 ? `<span class="small up">▲ +${inr(diff)} saved</span>` : diff < 0 ? `<span class="small muted">▼ −${inr(Math.abs(diff))} premium</span>` : '';
    return `<div class="${cls}"><div class="rk">#${b.rank}</div><div><b>${esc(b.label)}</b>${b.mine ? ' <span class="pill amber">you</span>' : ''}<div class="small muted">${num(b.quantity_qtl, 1)} qtl${b.mine && b.delivery ? ' · ' + esc(b.delivery) : ''} · total ${inr(b.price * b.quantity_qtl)} ${gainStr ? '· ' + gainStr : ''}</div></div><div class="p right">${inr(b.price)}</div></div>`;
  }).join('');
  const hist = l.history.length > 1 ? `<h3 style="margin-top:1rem">Bid price history</h3>${lineChart([{ color: '#1b6b3a', dots: true, points: l.history.map((h, i) => ({ x: i, y: h.price })) }], { h: 150, label: 'Bid history', xl: [{ x: 0, label: when(l.history[0].created_at) }, { x: l.history.length - 1, label: when(l.history[l.history.length - 1].created_at) }] })}` : '';
  el.innerHTML = `${ref}<h3 style="margin-top:.8rem">${farmerView ? esc(t('bids')) : 'Live market depth'} <span class="pill">${l.bids.length}</span></h3> ${open ? '' : `<div class="banner ok">This listing is ${esc(l.status)} – bidding is closed.</div>`}
    ${rows || `<p class="muted">No bids yet. ${farmerView ? 'Buyers can see your listing live.' : 'Be the first to bid.'}</p>`}${hist}`;
}
function renderBidForm(l, keep) {
  const el = $('#bidform'); if (!el) return;
  if (l.status !== 'open') { el.innerHTML = ''; return; }
  const mine = l.bids.find((b) => b.mine); const top = l.bids[0];
  S.open.mineHold = mine ? mine.price * mine.quantity_qtl : 0;
  S.open.listing = l;
  if (keep && $('#bf')) { $('#bfhint').innerHTML = bidHint(l, mine, top); INP.bidcalc(); return; }
  const start = mine ? mine.price + 10 : top ? top.price + 10 : l.min_price;
  el.innerHTML = `<form id="bf" data-submit="bid" data-lid="${l.id}" class="card" style="margin-top:1rem"> <h3>${mine ? 'Raise your bid' : esc(t('place_bid'))}</h3><p id="bfhint" class="small muted">${bidHint(l, mine, top)}</p> <div class="form2"><div class="field"><label>${esc(t('price'))} (₹/qtl)</label><input name="price" type="number" step="1" min="${l.min_price}" value="${start}" data-input="bidcalc" required></div> <div class="field"><label>${esc(t('quantity'))}</label><input name="quantity_qtl" type="number" step="0.1" min="0.1" max="${l.quantity_qtl}" value="${mine ? mine.quantity_qtl : l.quantity_qtl}" data-input="bidcalc" required></div></div> <div class="row" style="margin-bottom:.6rem"><button type="button" class="btn sm" data-act="bump" data-v="10">+₹10</button><button type="button" class="btn sm" data-act="bump" data-v="50">+₹50</button><button type="button" class="btn sm" data-act="bump" data-v="100">+₹100</button></div> <div class="field"><label>${esc(t('delivery'))}</label><input name="delivery" maxlength="200" placeholder="e.g. pickup at farm / deliver to Bengaluru in 3 days" value="${esc(mine?.delivery || '')}"></div> <div id="bidcalc"></div><div id="bferr"></div> <div class="row" style="margin-top:.8rem"><button class="btn primary">${mine ? 'Update bid' : esc(t('place_bid'))}</button><button type="button" class="btn ghost" data-act="topup">＋ Add purse funds</button>${mine ? `<button type="button" class="btn ghost" data-act="withdraw" data-id="${mine.id}">Withdraw</button>` : ''}</div></form>`;
  INP.bidcalc();
}
const bidHint = (l, mine, top) => `Minimum ${inr(l.min_price)}/qtl · ${top ? `highest bid ${inr(top.price)}${mine && top.mine ? ' (<b>you lead</b>)' : ''}` : 'no bids yet'}. Funds for your bid are reserved from your wallet and released if you are outbid, withdraw or lose.`;
INP.bidcalc = () => {
  const f = $('#bf'); if (!f || !S.open?.wallet) return;
  const l = S.open.listing || {};
  const price = +f.price.value || 0;
  const qty = +f.quantity_qtl.value || 0;
  const total = price * qty;
  const totalPurse = S.open.wallet.balance;
  const mine = S.open.mineHold || 0;
  const avail = S.open.wallet.available + mine;
  const remainingPurse = avail - total;

  const mktPrice = l.market_ref?.price || l.min_price || 0;
  const mktTotal = mktPrice * qty;
  const diff = mktTotal - total;
  const diffPerQtl = mktPrice - price;

  let gainHtml = '';
  if (mktPrice > 0 && total > 0) {
    if (diff > 0) {
      gainHtml = `<span class="up" style="font-weight:700">▲ Gain / Saved: +${inr(diff)} (+${inr(diffPerQtl)}/qtl vs Mandi rate ${inr(mktPrice)})</span>`;
    } else if (diff < 0) {
      gainHtml = `<span class="muted" style="font-weight:600">▼ Premium to lead: −${inr(Math.abs(diff))} (${inr(Math.abs(diffPerQtl))}/qtl over Mandi rate ${inr(mktPrice)})</span>`;
    } else {
      gainHtml = `<span class="muted" style="font-weight:600">● Equal to Mandi rate (${inr(mktPrice)}/qtl)</span>`;
    }
  }

  const isLow = remainingPurse < 0;
  $('#bidcalc').innerHTML = `
    <div style="background:#f4f9f6;border:1px solid ${isLow ? '#f5c6cb' : '#c3e6cb'};border-radius:10px;padding:.8rem;margin-top:.5rem"> <div class="row between" style="margin-bottom:.4rem"> <b style="color:#1b6b3a"> Purse & Bidding Status</b> <span class="pill ${isLow ? 'red' : ''}">${isLow ? ' Low Purse Balance' : '✓ Purse Ready'}</span> </div> <div class="grid g3" style="text-align:center;gap:.4rem;margin-bottom:.4rem"> <div class="card" style="margin:0;padding:.4rem"><div class="small muted">Total Purse</div><div class="v" style="font-size:1.05rem"><b>${inr(totalPurse)}</b></div></div> <div class="card" style="margin:0;padding:.4rem"><div class="small muted">This Bid (Locked)</div><div class="v" style="font-size:1.05rem;color:#0b5ed7"><b>${inr(total)}</b></div></div> <div class="card" style="margin:0;padding:.4rem"><div class="small muted">Remaining Purse</div><div class="v" style="font-size:1.05rem;color:${isLow ? '#dc3545' : '#1b6b3a'}"><b>${inr(remainingPurse)}</b></div></div> </div> <div class="small" style="display:flex;justify-content:space-between;align-items:center;padding-top:.4rem;border-top:1px dashed #d0e7da;flex-wrap:wrap;gap:.3rem"> <div>${gainHtml}</div> ${isLow ? `<div class="down" style="font-weight:700">Need +${inr(Math.abs(remainingPurse))} top-up in purse</div>` : `<div class="small muted">Safe in purse if outbid</div>`}
      </div> </div> `;
};
ACT.bump = (el) => { const f = $('#bf'); f.price.value = (+f.price.value || 0) + (+el.dataset.v); INP.bidcalc(); };
ACT.topup = () => walletTopupModal(() => refreshBoard());
SUB.bid = async (f) => {
  $('#bferr').innerHTML = '';
  try {
    const r = await api(`/listings/${f.dataset.lid}/bids`, { method: 'POST', body: { price: f.price.value, quantity_qtl: f.quantity_qtl.value, delivery: f.delivery.value } });
    toast('Bid placed ✔', 'reward'); S.open.wallet = await api('/wallet'); refreshBoard();
  } catch (e) {
    $('#bferr').innerHTML = `<div class="banner err" style="margin-bottom:.6rem">${esc(e.message)}</div>`;
  }
};
ACT.withdraw = async (el) => {
  if (!(await confirmBox('Withdraw your bid? Reserved funds will be released.', 'Withdraw'))) return;
  try { await api(`/bids/${el.dataset.id}/withdraw`, { method: 'POST' }); toast('Bid withdrawn'); S.open ? openListing(S.open.id) : softRefresh(); } catch (e) { toast(e.message, 'err'); }
};
ACT.accept = async (el) => {
  const row = el.closest('.bid'); const who = row.querySelector('b').textContent; const price = row.querySelector('.p').textContent;
  if (!(await confirmBox(`Accept ${who}'s bid of ${price}/qtl? The listing will close, other bids are released and the sale is recorded.`, 'Accept bid'))) return;
  try {
    const r = await api(`/bids/${el.dataset.id}/accept`, { method: 'POST' });
    const tx = r.transaction;
    const minP = S.open?.listing?.min_price || tx.price;
    const gainOverMin = (tx.price - minP) * tx.quantity_qtl;
    const gainTxt = gainOverMin > 0 ? `<div style="margin-top:.4rem;font-weight:700;color:#0f5132"> Profit Gained: +${inr(gainOverMin)} above base price</div>` : '';
    modal(`<div class="center"><div style="font-size:3rem"></div><h2>Sale Recorded & Purse Settled</h2> <p><b>${num(tx.quantity_qtl, 1)} qtl ${esc(tx.crop)}</b> at ${inr(tx.price)}/qtl = <b>${inr(tx.total)}</b></p> <div class="banner ok">${gainTxt}<div style="margin-top:.2rem">+${r.points_earned} reward points · balance <b>${r.points_balance}</b> points</div></div> <p class="small muted">Receipt ${esc(tx.receipt_no)} ·  Buyer's purse debited ${inr(tx.total)} · all competing purse locks released.</p> <div class="row" style="justify-content:center"><button class="btn primary" data-act="close">OK</button><button class="btn" data-act="to-tx">${esc(t('transactions'))}</button><button class="btn" data-act="to-shop">${esc(t('shop'))}</button></div></div>`, 'narrow');
    softRefresh();
  } catch (e) { toast(e.message, 'err'); }
};
ACT['to-tx'] = () => { closeModal(); go('transactions'); };
ACT['to-shop'] = () => { closeModal(); go('shop'); };
ACT.reject = async (el) => {
  if (!(await confirmBox('Decline this bid?', 'Decline'))) return;
  try { await api(`/bids/${el.dataset.id}/reject`, { method: 'POST' }); refreshBoard(); } catch (e) { toast(e.message, 'err'); }
};

/* ------------------------------------------------------------------ farmer: create listing */
ACT['new-listing'] = () => {
  const today = new Date().toISOString().slice(0, 10);
  S.newListingPhotos = [];
  modal(`<h2> ${esc(t('new_listing'))}</h2> <form data-submit="listing-create"> <div class="form2"> <div class="field"><label>${esc(t('crop'))}</label><select name="crop" data-change="crop-hint">${S.cfg.crops.map((c) => `<option value="${c}">${CROP_ICON[c]} ${esc(cropName(c))}</option>`).join('')}<option value="__other">Other…</option></select></div> <div class="field"><label>Variety (optional)</label><input name="variety" maxlength="60"></div> <div class="field"><label>${esc(t('quantity'))}</label><input name="quantity_qtl" type="number" step="0.1" min="0.1" required data-input="crop-hint"></div> <div class="field"><label>${esc(t('harvest_date'))}</label><input name="harvest_date" type="date" max="${new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10)}" value="${today}"></div> <div class="field"><label>${esc(t('min_price'))}</label><input name="min_price" type="number" min="1" required></div> <div class="field"><label>${esc(t('expected_price'))}</label><input name="expected_price" type="number" min="1"></div></div> <div id="crophint"></div> <div class="field"><label>${esc(t('quality'))}</label><div class="seg">${Object.entries(QUALITY).map(([k, v], i) => `<label><input type="radio" name="quality" value="${k}" ${i === 0 ? 'checked' : ''}> ${v}</label>`).join('')}</div></div> <div class="field" id="othercrop" hidden><label>Crop name</label><input name="crop_other" maxlength="40"></div> <div class="field"><label>${esc(t('district'))}</label><select name="district">${districtOpts(S.user.district)}</select></div> <div class="field"><label>${esc(t('description'))}</label><div class="withmic"><textarea name="description" maxlength="500" placeholder="Moisture, size, how it was grown…"></textarea><button type="button" class="btn" data-act="dictate" data-target="description" aria-label="${esc(t('speak'))}"></button></div></div> <div class="field"><label>${esc(t('photo'))} (+ more points when photo, description and date are filled)</label><input name="photo" type="file" accept="image/jpeg,image/png,image/webp" capture="environment"><img id="prev" alt="" style="max-height:120px;margin-top:.4rem;border-radius:8px" hidden><div id="aiListingDiag" hidden></div></div> <div class="card flat" style="margin-bottom:.8rem;padding:.75rem"> <div class="small" style="font-weight:700;margin-bottom:.4rem"> Additional Crop Growth Stage Photos (Optional · JPG, PNG, WEBP)</div> <div class="row" style="gap:.4rem;margin-bottom:.4rem"> <label class="btn sm" style="margin:0;cursor:pointer">📁 Add Multiple Photos<input type="file" id="newMultiPhotos" accept="image/jpeg,image/png,image/webp" multiple hidden></label> <label class="btn sm" style="margin:0;cursor:pointer"> Mobile Camera<input type="file" id="newCamPhoto" accept="image/jpeg,image/png,image/webp" capture="environment" hidden></label> </div> <div id="newPhotoQueue"></div> </div> <div id="lerr"></div><button class="btn primary" style="width:100%">${esc(t('create'))}</button></form>`, 'wide');
  CHG['crop-hint']($('[name=crop]'));
  $('[name=photo]').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const url = await fileToDataURL(f);
    const p = $('#prev'); p.src = url; p.hidden = false; p.dataset.url = url;
    const diag = $('#aiListingDiag');
    if (diag) {
      diag.hidden = false;
      diag.innerHTML = '<div class="small muted" style="margin-top:.4rem"><span class="loading"></span> AI inspecting crop health & grading…</div>';
      try {
        const cropVal = $('[name=crop]').value;
        const res = await api('/advisor/leaf', { method: 'POST', body: { image: url, crop: cropVal } });
        const isHealthy = res.label === 'healthy';
        const grade = isHealthy ? 'A' : 'B';
        diag.innerHTML = `<div class="banner ${isHealthy ? 'ok' : 'warn'}" style="margin-top:.5rem;padding:.5rem .8rem;font-size:.85rem;border-radius:8px"> <b>${isHealthy ? ' AI Leaf Check: Looks Healthy' : ' AI Detection: ' + esc(res.title)}</b> <div class="small">${esc(res.reason || res.advice)}</div> <div class="muted small" style="margin-top:.2rem">Confidence: <b>${Math.round(res.confidence * 100)}%</b> · Engine: ${esc(res.engine)} · Suggested: <b>Grade ${grade}</b></div> </div>`;
        const rad = $(`input[name=quality][value="${grade}"]`);
        if (rad) rad.checked = true;
      } catch (_) { diag.hidden = true; }
    }
  });
  if (typeof stageFilesIntoQueue === 'function') {
    $('#newMultiPhotos')?.addEventListener('change', (e) => stageFilesIntoQueue(e.target.files, S.newListingPhotos, () => renderPhotoQueue($('#newPhotoQueue'), S.newListingPhotos, 'new')));
    $('#newCamPhoto')?.addEventListener('change', (e) => stageFilesIntoQueue(e.target.files, S.newListingPhotos, () => renderPhotoQueue($('#newPhotoQueue'), S.newListingPhotos, 'new')));
  }
};
CHG['crop-hint'] = async () => {
  const f = $('form[data-submit=listing-create]'); if (!f) return;
  const crop = f.crop.value; $('#othercrop').hidden = crop !== '__other';
  const box = $('#crophint'); if (crop === '__other') { box.innerHTML = ''; return; }
  try {
    const recs = await api(`/market/recommend?crop=${crop}&quantity=${f.quantity_qtl.value || 10}&district=${encodeURIComponent(f.district.value)}`);
    const avg = recs.slice(0, 3).reduce((a, r) => a + r.modal, 0) / Math.min(3, recs.length);
    const sug = Math.round(avg * 0.97 / 10) * 10;
    box.innerHTML = `<div class="banner info small"> <b>AI price hint:</b> best market today ${inr(recs[0].modal)}/qtl at ${esc(recs[0].market)} (7-day ${sign(recs[0].change_7d_pct)}). Suggested minimum price <b>${inr(sug)}</b>. <a href="#" data-act="use-min" data-v="${sug}">Use this</a></div>`;
  } catch (_) { box.innerHTML = ''; }
};
INP['crop-hint'] = debounce(() => CHG['crop-hint'](), 500);
ACT['use-min'] = (el) => { const f = $('form[data-submit=listing-create]'); f.min_price.value = el.dataset.v; };
SUB['listing-create'] = async (f) => {
  const body = {
    crop: f.crop.value === '__other' ? f.crop_other.value : f.crop.value,
    variety: f.variety.value,
    quantity_qtl: f.quantity_qtl.value,
    quality: f.quality.value,
    harvest_date: f.harvest_date.value,
    min_price: f.min_price.value,
    expected_price: f.expected_price.value || null,
    district: f.district.value,
    description: f.description.value,
    image: $('#prev').dataset.url || null,
    images: (S.newListingPhotos || []).map((q) => ({ image: q.dataUrl, growth_stage: q.stage, description: q.description }))
  };
  try {
    await api('/listings', { method: 'POST', body });
    S.newListingPhotos = [];
    closeModal();
    toast(`Listed! Buyers can bid now. +reward points`, 'reward');
    if (S.view === 'listings') loadMyListings(); else go('listings');
    refreshUnread();
  } catch (e) { $('#lerr').innerHTML = `<div class="banner err" style="margin-bottom:.6rem">${esc(e.message)}</div>`; }
};
ACT.dictate = (el) => { const t0 = $(`[name=${el.dataset.target}]`); listen((txt) => { t0.value = (t0.value ? t0.value + ' ' : '') + txt; }, el); };

/* ------------------------------------------------------------------ farmer: listings view / dashboard */
const statCard = (v, l) => `<div class="stat"><div class="v">${v}</div><div class="l">${esc(l)}</div></div>`;
async function loadMyListings() {
  const box = $('#lst'); if (!box) return;
  const st = S.lstatus || 'open';
  const ls = await api('/listings?mine=1&status=' + st);
  box.innerHTML = ls.length ? `<div class="grid g3">${ls.map(listingCard).join('')}</div>` : `<div class="card center muted">No ${st} listings. ${st === 'open' ? 'Tap “New listing” to sell your crop.' : ''}</div>`;
}
V.listings = async () => {
  S.lstatus = S.lstatus || 'open';
  $('#main').innerHTML = `<div class="row between"><h2> ${esc(t('my_listings'))}</h2><button class="btn primary" data-act="new-listing">＋ ${esc(t('new_listing'))}</button></div> <div class="seg" style="margin:.6rem 0">${['open', 'sold', 'cancelled'].map((s) => `<label><input type="radio" name="ls" ${S.lstatus === s ? 'checked' : ''} data-act="lstatus" data-v="${s}"> ${s}</label>`).join('')}</div><div id="lst"></div>`;
  await loadMyListings();
};
ACT.lstatus = (el) => { S.lstatus = el.dataset.v; loadMyListings(); };
REFRESH.listings = loadMyListings;

V.dashboard = async () => (S.user.role === 'farmer' ? farmerDash() : buyerDash());
async function activityCard() {
  const d = await api('/notifications');
  return `<div class="card"><h3>Recent activity</h3>${d.items.slice(0, 6).map((n) => `<div class="small" style="padding:.3rem 0;border-bottom:1px solid #eef2ef">${esc(n.message)} <span class="muted">· ${when(n.created_at)}</span></div>`).join('') || '<p class="muted">No activity yet.</p>'}</div>`;
}
async function farmerDash() {
  const [ls, txs, rw, act, ov] = await Promise.all([api('/listings?mine=1&status=open'), api('/transactions'), api('/rewards'), activityCard(), api('/market/overview')]);
  const sales = txs.filter((x) => x.status !== 'cancelled');
  $('#main').innerHTML = `<h2>${esc(S.user.name)}</h2><div class="grid g4">${statCard(ls.length, 'open listings')}${statCard(ls.reduce((a, l) => a + l.bid_count, 0), 'live bids on your crops')}${statCard(inr(sales.reduce((a, x) => a + x.total, 0)), `${sales.length} sales`)}
    <div class="hero"><div class="small">${esc(t('rewards'))}</div><div class="v">${rw.points}</div><div class="small">≈ ${inr(rw.value_rs)} off in the shop</div></div></div> <div class="card" style="background:linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%);border:1px solid #86efac;margin:1rem 0;border-radius:14px;padding:1rem"> <div class="row between" style="align-items:center;gap:1rem;flex-wrap:wrap"> <div style="display:flex;align-items:center;gap:.8rem"> <div> <div style="font-weight:700;color:#166534;font-size:1.05rem">Central Crop Insurance (PMFBY) &amp; Govt Schemes Alert</div> <div class="small muted">Subsidized premiums from 1.5% - 2% · PM-KISAN ₹6,000/yr · SMAM machinery subsidies</div> </div> </div> <button class="btn primary sm" data-act="nav" data-v="schemes" style="font-weight:700">Explore Schemes &amp; Calculate Premium →</button> </div> </div> <div class="row" style="margin:1rem 0"><button class="btn primary" data-act="new-listing">＋ ${esc(t('new_listing'))}</button><button class="btn" data-act="nav" data-v="robot">Robot Control</button><button class="btn" data-act="nav" data-v="schemes">${esc(t('schemes'))}</button><button class="btn" data-act="nav" data-v="market">${esc(t('market'))}</button><button class="btn" data-act="nav" data-v="assistant">${esc(t('assistant'))}</button></div> <div id="weatherCard" style="margin-bottom:1rem"></div> <div id="soilCard" style="margin-bottom:1rem"></div> <div id="farmerPhotosCard" style="margin-bottom:1rem"></div> <div class="grid g2"><div class="stack"><h3>Your open listings</h3>${ls.length ? `<div class="grid g2">${ls.slice(0, 4).map(listingCard).join('')}</div>` : '<div class="card muted">No open listings yet.</div>'}</div> <div class="stack">${act}<div class="card"><h3>Market snapshot</h3>${[...ov.filter((o) => (S.user.crops || '').includes(o.crop)), ...ov.filter((o) => !(S.user.crops || '').includes(o.crop))].slice(0, 4).map((o) => `<div class="row between small" style="padding:.25rem 0"><span>${CROP_ICON[o.crop]} ${esc(cropName(o.crop))}</span><span><b>${inr(o.price)}</b> <span class="${o.change_7d_pct >= 0 ? 'up' : 'down'}">${sign(o.change_7d_pct)}</span></span></div>`).join('')}</div></div></div>`;
  if (typeof renderWeatherCard === 'function') renderWeatherCard('weatherCard');
  if (typeof renderFarmerMonitoringSection === 'function') await renderFarmerMonitoringSection();
  if (typeof renderFarmerPhotoUploadCard === 'function') await renderFarmerPhotoUploadCard(ls);
}
REFRESH.dashboard = () => V.dashboard();
