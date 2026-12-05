'use strict';
/* Highlight features: fair-price score bar, "money saved" impact card, sell-now-or-wait advisor, live bidding-war demo button,
   live landing-page numbers.  Backend: backend/highlights.py */

/* ---- fair-price score (shown under every bid on the farmer's board) ---- */
function scoreBar(a) {
  if (!a || a.score === undefined) return '';
  const hue = Math.round(a.score * 1.2);                                   // 0 = red ... 120 = green
  return `<div class="fscore" title="How good this bid is against the nearby market price and the 7-day forecast"><span>Fair-price score</span>
    <div class="bar"><i style="width:${a.score}%;background:hsl(${hue} 70% 42%)"></i></div><b style="color:hsl(${hue} 70% 32%)">${a.score} · ${esc(a.score_label)}</b></div>`;
}

/* ---- count-up numbers ---- */
function countUp(el, to, fmt) {
  const from = +el.dataset.v || 0, t0 = performance.now(); el.dataset.v = to;
  (function step(t) { const k = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); })(t0);
}

/* ---- impact card ---- */
async function paintImpact() {
  const box = $('#hiImpact'); if (!box) return;
  let d; try { d = await api('/impact'); } catch (e) { box.remove(); return; }
  if (!$('#hiImpact')) return;
  if (!d.trades) {
    box.innerHTML = `<div class="card hi-impact"><div class="row between"><h3>💰 Money you keep by selling direct</h3><span class="pill amber">Impact</span></div>
      <p class="muted small" style="margin:.3rem 0 0">Close your first sale and this card shows how much more you earned than going through a mandi (about ${d.mandi_cost_pct}% goes to commission and handling there).</p></div>`;
    return;
  }
  const pct = Math.min(100, d.extra_pct * 4);
  box.innerHTML = `<div class="card hi-impact"><div class="row between"><h3>💰 Money you keep by selling direct</h3><span class="pill amber">Impact</span></div>
    <div class="hi-impact-body"><div class="ring" style="--p:${pct}"><div><b id="hiExtra" data-v="0">₹0</b><small>more in your pocket</small></div></div>
      <div class="hi-rows"><div><span>Sales through AgriConnect</span><b>${inr(d.sales_total)}</b></div><div><span>Mandi commission &amp; handling avoided (~${d.mandi_cost_pct}%)</span><b>${inr(d.saved_fees)}</b></div>
      <div><span>Price above nearby market</span><b>${inr(d.premium)}</b></div><div><span>${d.trades} trade${d.trades > 1 ? 's' : ''} · ${d.quintals} quintal</span><b class="ok">+${d.extra_pct}%</b></div></div></div>
    <p class="muted small" style="margin:.5rem 0 0">${esc(d.note)}</p></div>`;
  countUp($('#hiExtra'), d.extra, (v) => inr(Math.round(v)));
}

/* ---- sell now or wait ---- */
async function paintSell() {
  const box = $('#hiSell'); if (!box) return;
  const mine = (S.user.crops || '').split(',').map((x) => x.trim()).filter(Boolean).filter((c) => (S.cfg.produce || []).concat(['Rice', 'Wheat', 'Tomato', 'Onion', 'Cotton', 'Sugarcane', 'Maize', 'Potato']).includes(c));
  const crops = [...new Set(mine.concat(['Tomato', 'Onion', 'Potato', 'Rice', 'Wheat', 'Maize', 'Cotton', 'Sugarcane']))].filter((c) => ['Rice', 'Wheat', 'Tomato', 'Onion', 'Cotton', 'Sugarcane', 'Maize', 'Potato'].includes(c));
  S.sellCrop = crops.includes(S.sellCrop) ? S.sellCrop : crops[0];
  let d; try { d = await api('/advisor/sell?crop=' + encodeURIComponent(S.sellCrop) + '&quantity=' + (S.sellQty || 10)); } catch (e) { box.innerHTML = ''; return; }
  if (!$('#hiSell')) return;
  const maxp = Math.max(...d.days.map((x) => x.expected)), minp = Math.min(...d.days.map((x) => x.expected)), span = Math.max(1, maxp - minp);
  const pts = d.days.map((x, i) => ({ x: i, y: x.expected, best: x.date === d.best_date, icon: x.rain_prob >= 60 ? '🌧️' : x.rain_prob >= 35 ? '⛅' : x.tmax >= 35 ? '🔥' : '☀️',
    tip: `${i === 0 ? 'Today' : '+' + i + 'd'} · expected ₹${Math.round(x.expected)}/qtl · rain ${x.rain_prob}% · max ${Math.round(x.tmax)}°C` }));
  const chart = lineChart([{ color: '#1b8a3d', name: 'Expected', points: pts }], { w: 900, h: 270, label: 'Expected price over the next days', hline: { y: d.price_now, label: 'Price today ₹' + Math.round(d.price_now) },
    xl: pts.map((p) => ({ x: p.x, label: p.x === 0 ? 'Today' : '+' + p.x + 'd' })) });
  const sell = d.verdict === 'sell_now';
  box.innerHTML = `<div class="card hi-sell"><div class="row between wrap"><h3>🌦️ Sell now or wait?</h3>
    <div class="row"><select data-input="sell-crop" aria-label="Crop">${crops.map((c) => `<option ${c === S.sellCrop ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <input type="number" min="1" step="1" value="${S.sellQty || 10}" data-input="sell-qty" aria-label="Quantity in quintal" style="width:5.2rem"> <span class="small muted">qtl</span></div></div>
    <div class="hi-verdict ${sell ? 'now' : 'wait'}"><div class="big">${sell ? '✅ Sell now' : `⏳ Wait ${d.wait_days} day${d.wait_days > 1 ? 's' : ''}`}</div>
      <div class="small">${sell ? 'Current price is your best option.' : `Expected <b>+${inr(d.gain_per_qtl)}</b>/qtl (<b>+${inr(d.gain_total)}</b> on ${d.quantity_qtl} qtl)`} · ${esc(d.crop)} @ ${esc(d.market)} ${inr(d.price_now)}/qtl</div></div>
    <div class="sellchart">${chart}</div><div class="legend" style="margin:.2rem 0 .5rem"><span><i style="background:#1b8a3d"></i>expected price after weather &amp; shrinkage risk</span><span><i style="background:#9aa8a0;height:0;border-top:2px dashed #9aa8a0"></i>price today</span></div><ul class="hi-why">${d.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
    <p class="muted small" style="margin:.3rem 0 0">Expected value = forecast price minus weather and shrinkage risk. Weather: ${esc(d.weather_source)}${d.weather_live ? '' : ' (connect to the internet for the live forecast)'} · price model error ≈ ${d.model_mape_pct ?? '–'}%. Advice only, not a guarantee.</p></div>`;
}
INP['sell-crop'] = (el) => { S.sellCrop = el.value; paintSell(); };
INP['sell-qty'] = (el) => { clearTimeout(S._sq); S._sq = setTimeout(() => { S.sellQty = Math.max(1, +el.value || 10); paintSell(); }, 500); };

/* wrap the farmer dashboard: add the two cards above the soil card */
const _farmerDash2 = farmerDash;
farmerDash = async function () {
  await _farmerDash2();
  const soil = $('#soilCard'); if (!soil) return;
  soil.insertAdjacentHTML('beforebegin', '<div id="hiImpact" style="margin-bottom:1rem"></div><div id="hiSell" style="margin-bottom:1rem"></div>');
  paintImpact(); paintSell();
};

/* ---- live bidding-war demo button on the farmer's listing board ---- */
const _renderBoard2 = renderBoard;
renderBoard = function (l) {
  _renderBoard2(l); S.lastBoard = l;
  const el = $('#board'); if (!el || !S.cfg.demo_mode || S.user.role !== 'farmer' || l.farmer_id !== S.user.id || l.status !== 'open') return;
  const live = Date.now() < (S.warUntil || 0);
  el.insertAdjacentHTML('beforeend', `<div class="banner info small hi-war" style="margin-top:.8rem"><div><b>🎬 Demo mode</b> · watch buyers compete live</div>
    <button class="btn primary sm" data-act="demo-war" data-id="${l.id}" ${live ? 'disabled' : ''}>${live ? '⏳ Buyers are bidding…' : '▶ Start live bidding war'}</button></div>`);
};
ACT['demo-war'] = async (el) => {
  el.disabled = true;
  try { const r = await api('/demo/bidwar/' + el.dataset.id, { method: 'POST' }); S.warUntil = Date.now() + (r.rounds * r.every_seconds + 3) * 1000;
    toast('3 buyers are bidding on your crop. Watch the board.'); setTimeout(() => { if (S.lastBoard) renderBoard(S.lastBoard); }, (S.warUntil - Date.now())); el.textContent = '⏳ Buyers are bidding…'; }
  catch (e) { toast(e.message || 'Could not start the demo', 'warn'); el.disabled = false; }
};

/* ---- landing page: real, live numbers ---- */
async function paintLiveStats() {
  const nums = [...document.querySelectorAll('.lp-stat .cnt[data-live]')]; if (!nums.length) return;
  try {
    const r = await fetch(API_BASE + '/api/public/stats'); if (!r.ok) return; const d = await r.json();
    nums.forEach((n) => { const v = d[n.dataset.live]; if (v === undefined) return; if (n.dataset.to !== String(v)) { n.dataset.to = v; if (n.dataset.counted) countUp(n, v, (x) => Math.round(x).toLocaleString('en-IN')); else n.textContent = '0'; } });
  } catch (e) { /* offline: keep the defaults */ }
  setTimeout(() => { if (document.querySelector('.lp-stats')) paintLiveStats(); }, 20000);
}
new MutationObserver(() => { const s = document.querySelector('.lp-stats'); if (s && !s.dataset.live) { s.dataset.live = '1'; paintLiveStats(); } }).observe(document.body, { childList: true, subtree: true });
