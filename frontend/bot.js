'use strict';
/* 7-Day Live-Location Weather Card + OpenStreetMap (Leaflet.js) Autonomous Agri-Bot Control */

async function renderWeatherCard(targetId = 'weatherCard') {
  const box = document.getElementById(targetId);
  if (!box) return;

  const loc = (typeof S !== 'undefined' && S.loc) ? S.loc : {
    lat: (S.user && S.user.latitude) || 13.024078,
    lng: (S.user && S.user.longitude) || 74.966998,
    city: (S.user && S.user.village) || 'Moodbidri',
    district: (S.user && S.user.district) || 'Dakshina Kannada',
    status: 'detecting'
  };

  box.innerHTML = `<div class="card"><div class="small muted">🌤️ Loading 7-day weather around ${esc(loc.city || loc.district || 'your location')}…</div></div>`;

  try {
    const w = await api(`/weather?lat=${encodeURIComponent(loc.lat)}&lon=${encodeURIComponent(loc.lng)}`);
    const cur = w.current || {};
    const days = w.days || [];
    const locLabel = [loc.city, loc.district].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ') || 'Your Location';
    const gpsPill = loc.status === 'live'
      ? '<span class="pill" style="background:#dcfce7;color:#166534">Live GPS</span>'
      : `<button class="btn sm ghost" data-act="open-loc-modal" style="padding:2px 8px;font-size:.75rem">${loc.status === 'detecting' ? 'Detecting…' : 'Enable / Set Location'}</button>`;

    const dayCards = days.map((d, idx) => {
      const dt = new Date(d.date + 'T00:00:00');
      const dayName = idx === 0 ? 'Today' : (isNaN(dt) ? d.date : dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }));
      return `
        <div class="weather-day">
          <div class="wd-name">${esc(dayName)}</div>
          <div class="wd-ic" title="${esc(d.label)}">${d.icon || '🌤️'}</div>
          <div class="wd-temp"><b>${d.temp_max != null ? Math.round(d.temp_max) : '—'}°</b> <span class="muted">${d.temp_min != null ? Math.round(d.temp_min) : '—'}°</span></div>
          <div class="wd-rain">${d.rain_prob ?? 0}%</div>
        </div>`;
    }).join('');

    box.innerHTML = `
      <div class="card weather-card">
        <div class="row between" style="align-items:center;gap:.6rem;flex-wrap:wrap;margin-bottom:.6rem">
          <div style="display:flex;align-items:center;gap:.7rem">
            <span style="font-size:2rem;line-height:1">${cur.icon || '🌤️'}</span>
            <div>
              <div style="font-weight:700;font-size:1.05rem">${esc(locLabel)} · ${cur.temp != null ? Math.round(cur.temp) + '°C' : ''} ${esc(cur.label || '')}</div>
              <div class="small muted">Humidity: ${cur.humidity ?? '—'}% · Wind: ${cur.wind_kmh ?? '—'} km/h ${w.offline ? '· (Offline estimate)' : ''}</div>
            </div>
          </div>
          <div class="row" style="gap:.4rem;align-items:center">${gpsPill}</div>
        </div>
        <div class="weather-strip">${dayCards}</div>
        <div class="banner info small" style="margin-top:.65rem;margin-bottom:0"><b>Agri-Bot Advisory:</b> ${esc(w.advice || '')}</div>
      </div>`;
  } catch (e) {
    box.innerHTML = `<div class="card small muted">Weather unavailable right now (${esc(e.message)}).</div>`;
  }
}

/* ==================================================================
   AUTONOMOUS AGRI-BOT OPENSTREETMAP (LEAFLET.JS) CONTROL
   ================================================================== */
let _botMap = null;
let _botMarker = null;
let _targetMarker = null;
let _routeLine = null;
let _simTimer = null;

function _stopSim() {
  if (_simTimer) {
    clearInterval(_simTimer);
    _simTimer = null;
  }
}

function updateBotMapUI(m) {
  if (!m) return;
  S.bot = m;
  const stEl = $('#botStateBadge');
  const distEl = $('#botDistVal');
  const obsEl = $('#botObsVal');
  const pumpEl = $('#botPumpVal');
  const sprayEl = $('#botSprayVal');
  const disEl = $('#botDiseaseVal');
  const coordEl = $('#botCoordVal');

  if (stEl) {
    const cls = m.state === 'ARRIVED' ? '' : (m.state === 'AVOIDING' ? 'amber' : (m.state === 'GPS_NAV' ? 'blue' : 'gray'));
    stEl.className = `pill ${cls}`;
    stEl.textContent = m.state || 'IDLE';
  }
  if (distEl) distEl.textContent = m.distance_m != null ? `${Number(m.distance_m).toFixed(1)} m` : '—';
  if (obsEl) obsEl.textContent = (m.obstacle_cm != null && m.obstacle_cm < 400) ? `${Math.round(m.obstacle_cm)} cm` : 'Clear';
  if (pumpEl) pumpEl.textContent = m.pump_on ? 'ON (Relay)' : 'OFF';
  if (sprayEl) sprayEl.textContent = m.spray_on ? 'SPRAYING (L298N)' : 'OFF';
  if (disEl) disEl.textContent = m.disease_detected || 'Healthy / None';
  if (coordEl && m.bot_lat != null && m.bot_lon != null) {
    coordEl.textContent = `${Number(m.bot_lat).toFixed(5)}, ${Number(m.bot_lon).toFixed(5)}`;
  }

  if (_botMap && typeof L !== 'undefined') {
    const bLat = Number(m.bot_lat || (S.loc && S.loc.lat) || 13.024078);
    const bLon = Number(m.bot_lon || (S.loc && S.loc.lng) || 74.966998);
    if (_botMarker) {
      _botMarker.setLatLng([bLat, bLon]);
    } else {
      _botMarker = L.marker([bLat, bLon], {
        icon: L.divIcon({ className: 'bot-pin', html: '<div style="font-size:24px;line-height:1"></div>', iconSize: [28, 28], iconAnchor: [14, 14] })
      }).addTo(_botMap).bindPopup('Agri-Bot Live GPS');
    }

    if (m.target_lat != null && m.target_lon != null) {
      const tLat = Number(m.target_lat);
      const tLon = Number(m.target_lon);
      if (_targetMarker) _targetMarker.setLatLng([tLat, tLon]);
      else _targetMarker = L.marker([tLat, tLon]).addTo(_botMap).bindPopup('Target Waypoint');

      if (_routeLine) _routeLine.setLatLngs([[bLat, bLon], [tLat, tLon]]);
      else _routeLine = L.polyline([[bLat, bLon], [tLat, tLon]], { color: '#16a34a', weight: 3, dashArray: '7, 7' }).addTo(_botMap);
    }
  }
}

V.agribot = async () => {
  _botMap = null;
  _botMarker = null;
  _targetMarker = null;
  _routeLine = null;

  const res = await api('/bot/status');
  const m = res.mission || {};
  S.bot = m;

  const centerLat = Number(m.bot_lat || (S.loc && S.loc.lat) || 13.024078);
  const centerLon = Number(m.bot_lon || (S.loc && S.loc.lng) || 74.966998);

  $('#main').innerHTML = `
    <div class="row between" style="align-items:center;flex-wrap:wrap;gap:.6rem;margin-bottom:.8rem">
      <div>
        <h2 style="margin:0">Autonomous Agri-Bot Map Control</h2>
        <div class="small muted">Tap anywhere on the OpenStreetMap field below to deploy the bot to that GPS waypoint.</div>
      </div>
      <span id="botStateBadge" class="pill gray">${esc(m.state || 'IDLE')}</span>
    </div>

    <div class="grid g4" style="margin-bottom:.9rem">
      <div class="stat"><div class="l">Distance to Pin</div><div class="v" id="botDistVal" style="font-size:1.3rem">${m.distance_m ? Number(m.distance_m).toFixed(1) + ' m' : '—'}</div></div>
      <div class="stat"><div class="l">Ultrasonic (HC-SR04)</div><div class="v" id="botObsVal" style="font-size:1.3rem">${m.obstacle_cm < 400 ? Math.round(m.obstacle_cm) + ' cm' : 'Clear'}</div></div>
      <div class="stat"><div class="l">Water Pump (Relay)</div><div class="v" id="botPumpVal" style="font-size:1.15rem">${m.pump_on ? 'ON (Relay)' : 'OFF'}</div></div>
      <div class="stat"><div class="l">Pesticide (L298N)</div><div class="v" id="botSprayVal" style="font-size:1.15rem">${m.spray_on ? 'SPRAYING' : 'OFF'}</div></div>
    </div>

    <div class="card" style="padding:.8rem;margin-bottom:1rem">
      <div id="botMap" style="height:380px;border-radius:12px;background:#e5efe8;z-index:1"></div>
      <div class="row between small muted" style="margin-top:.55rem;flex-wrap:wrap;gap:.4rem">
        <span>Bot GPS: <b id="botCoordVal">${centerLat.toFixed(5)}, ${centerLon.toFixed(5)}</b></span>
        <span>ESP32-CAM Status: <b id="botDiseaseVal">${esc(m.disease_detected || 'Healthy / None')}</b></span>
      </div>
    </div>

    <div class="card">
      <h3 style="margin-top:0">Bot Commands &amp; Indoor Demo</h3>
      <div class="row" style="gap:.5rem;flex-wrap:wrap">
        <button class="btn err sm" data-act="bot-cmd" data-cmd="STOP">Emergency Stop</button>
        <button class="btn sm" data-act="bot-cmd" data-cmd="WATER_ON">Water Pump ON</button>
        <button class="btn sm" data-act="bot-cmd" data-cmd="WATER_OFF">Water Pump OFF</button>
        <button class="btn sm" data-act="bot-cmd" data-cmd="SPRAY">Spray Pesticide</button>
        <button class="btn sm" data-act="bot-cmd" data-cmd="PROBE">Soil Probe</button>
        <button class="btn primary sm" data-act="bot-sim">▶ Simulate Autonomous Run (Indoor Demo)</button>
      </div>
      <p class="small muted" style="margin:.6rem 0 0">Tip: On real hardware, the ESP32 polls <code>/api/bot/command</code> and posts live NEO-6M + MPU6050 + HC-SR04 telemetry to <code>/api/bot/telemetry</code> using your <code>X-Device-Key</code>.</p>
    </div>`;

  if (typeof L === 'undefined') {
    $('#botMap').innerHTML = '<div class="center muted" style="padding:2rem">Map library (Leaflet.js) could not load offline. Commands &amp; telemetry still work.</div>';
    return;
  }

  _botMap = L.map('botMap').setView([centerLat, centerLon], 18);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 20,
    attribution: '&copy; OpenStreetMap'
  }).addTo(_botMap);

  updateBotMapUI(m);

  _botMap.on('click', async (ev) => {
    _stopSim();
    const { lat, lng } = ev.latlng;
    try {
      const r = await api('/bot/target', { method: 'POST', body: { target_lat: lat, target_lon: lng } });
      updateBotMapUI(r.mission);
      toast(`Waypoint set (${lat.toFixed(5)}, ${lng.toFixed(5)}) — Bot deploying!`, 'ok');
    } catch (e) {
      toast(e.message, 'err');
    }
  });
};

ACT['bot-cmd'] = async (el) => {
  _stopSim();
  try {
    const cmd = el.dataset.cmd;
    const r = await api('/bot/command', { method: 'POST', body: { command: cmd } });
    updateBotMapUI(r.mission);
    toast(`Command sent: ${cmd}`, 'ok');
  } catch (e) {
    toast(e.message, 'err');
  }
};

ACT['bot-sim'] = async () => {
  _stopSim();
  const m = S.bot || {};
  let bLat = Number(m.bot_lat || (S.loc && S.loc.lat) || 13.024078);
  let bLon = Number(m.bot_lon || (S.loc && S.loc.lng) || 74.966998);
  let tLat = m.target_lat != null ? Number(m.target_lat) : (bLat + 0.00035);
  let tLon = m.target_lon != null ? Number(m.target_lon) : (bLon + 0.00040);

  try {
    const r = await api('/bot/target', { method: 'POST', body: { target_lat: tLat, target_lon: tLon, simulated: true } });
    updateBotMapUI(r.mission);
    toast('▶ Simulating autonomous GPS + MPU6050 + HC-SR04 run…', 'info');
  } catch (e) {
    toast(e.message, 'err');
    return;
  }

  let step = 0;
  const totalSteps = 10;
  _simTimer = setInterval(async () => {
    if (S.view !== 'agribot') { _stopSim(); return; }
    step++;
    const frac = step / totalSteps;
    const curLat = bLat + (tLat - bLat) * frac;
    const curLon = bLon + (tLon - bLon) * frac;
    const remM = Math.max(0, (1 - frac) * 52);
    const avoiding = step === 4 || step === 5;
    const arrived = step >= totalSteps;

    const payload = {
      bot_lat: curLat,
      bot_lon: curLon,
      heading: 48,
      distance_m: arrived ? 1.2 : remM,
      obstacle_cm: avoiding ? 32 : 185,
      state: arrived ? 'ARRIVED' : (avoiding ? 'AVOIDING' : 'GPS_NAV'),
      pump_on: arrived,
      spray_on: arrived,
      disease_detected: arrived ? 'Leaf Blight (ESP32-CAM) → Auto-Sprayed' : ''
    };
    try {
      const resp = await api('/bot/telemetry', { method: 'POST', body: payload });
      updateBotMapUI(resp.mission);
    } catch (_) {}
    if (arrived) {
      _stopSim();
      toast('Bot arrived (<2.0 m): Soil watered (Relay) & disease auto-sprayed (L298N)!', 'ok');
    }
  }, 900);
};

/* ==================================================================
   FARM LOGBOOK, INPUT EXPENSES, CROP TASKS & KVK EXPERT REFERRAL
   ================================================================== */
V.logbook = async () => {
  const data = await api('/farm/logbook');
  const s = data.summary || {};
  const recs = data.records || [];
  const tasks = data.tasks || [];
  const crops = S.cfg.crops || ['Rice', 'Tomato', 'Onion', 'Cotton', 'Wheat', 'Maize', 'Sugarcane', 'Potato'];
  const defaultCrop = (S.user && S.user.crops ? S.user.crops.split(',')[0].trim() : '') || crops[0];
  const profitCls = (s.net_profit || 0) >= 0 ? 'up' : 'down';

  $('#main').innerHTML = `
    <div class="row between" style="align-items:center;flex-wrap:wrap;gap:.6rem;margin-bottom:.8rem">
      <div>
        <h2 style="margin:0">Farm Logbook &amp; Crop Tasks</h2>
        <div class="small muted">Track input costs, harvest yield, net profit, and weekly crop tasks for your ${s.farm_size_acres || 0} acre farm.</div>
      </div>
      <button class="btn primary sm" data-act="task-auto" data-crop="${esc(defaultCrop)}">Auto-Generate Weekly Plan (${esc(defaultCrop)})</button>
    </div>

    <div class="grid g4" style="margin-bottom:1rem">
      <div class="stat"><div class="l">Input Expenses</div><div class="v" style="font-size:1.3rem;color:#dc2626">${inr(s.total_expense || 0)}</div></div>
      <div class="stat"><div class="l">Harvest + Market Sales</div><div class="v" style="font-size:1.3rem;color:#16a34a">${inr((s.harvest_revenue || 0) + (s.marketplace_revenue || 0))}</div></div>
      <div class="stat"><div class="l">Estimated Net Profit</div><div class="v ${profitCls}" style="font-size:1.3rem">${inr(s.net_profit || 0)}</div></div>
      <div class="stat"><div class="l">Logged Yield</div><div class="v" style="font-size:1.3rem">${Number(s.total_yield_qtl || 0).toFixed(1)} qtl</div></div>
    </div>

    <div class="grid g2" style="gap:1rem;margin-bottom:1rem">
      <div class="card">
        <h3 style="margin-top:0">Weekly Crop Tasks</h3>
        <form data-submit="task-add" class="row" style="gap:.45rem;margin-bottom:.8rem;flex-wrap:wrap">
          <select name="crop" style="max-width:130px">${crops.map((c) => `<option value="${c}" ${c === defaultCrop ? 'selected' : ''}>${esc(cropName(c))}</option>`).join('')}</select>
          <input name="title" placeholder="e.g. Apply Urea / Check leaf spot" required maxlength="140" style="flex:1;min-width:160px">
          <input name="due_date" type="date" value="${new Date().toISOString().slice(0, 10)}" style="max-width:145px">
          <button class="btn primary sm">＋ Add</button>
        </form>
        <div class="stack" style="gap:.4rem">
          ${tasks.length ? tasks.map((tk) => `
            <div class="row between" style="padding:.55rem .75rem;border:1px solid rgba(255,255,255,.14);border-radius:10px;background:${tk.done ? 'rgba(155,216,91,.08)' : 'rgba(255,255,255,.06)'};color:#e8f1e9">
              <label style="display:flex;align-items:center;gap:.65rem;cursor:pointer;flex:1;margin:0;color:#e8f1e9;text-decoration:${tk.done ? 'line-through' : 'none'};opacity:${tk.done ? .65 : 1}">
                <input type="checkbox" ${tk.done ? 'checked' : ''} data-act="task-toggle" data-id="${tk.id}" style="width:18px;height:18px;min-height:0;flex:none;accent-color:#9bd85b">
                <span><b>[${esc(tk.crop)}]</b> ${esc(tk.title)} <span class="small muted">· ${esc(tk.due_date)}</span></span>
              </label>
              <button class="btn sm ghost" data-act="task-del" data-id="${tk.id}" title="Delete">✕</button>
            </div>`).join('') : '<p class="small muted">No tasks yet. Add one or click "Auto-Generate Weekly Plan".</p>'}
        </div>
      </div>

      <div class="card">
        <h3 style="margin-top:0">Log Input Expense or Harvest</h3>
        <form data-submit="record-add" class="form2">
          <div class="field"><label>Type</label><select name="category"><option value="expense">Input Expense (Seeds/Fertilizer/Labor)</option><option value="harvest">Harvest / Sale Record</option></select></div>
          <div class="field"><label>Crop</label><select name="crop">${crops.map((c) => `<option value="${c}" ${c === defaultCrop ? 'selected' : ''}>${esc(cropName(c))}</option>`).join('')}</select></div>
          <div class="field"><label>Item / Description</label><input name="item" placeholder="e.g. DAP Fertilizer 2 bags" required maxlength="100"></div>
          <div class="field"><label>Amount (₹)</label><input name="amount_rs" type="number" min="0" step="1" required placeholder="1200"></div>
          <div class="field"><label>Yield (qtl, if harvest)</label><input name="yield_qtl" type="number" min="0" step="0.1" value="0"></div>
          <div class="field"><label>Date</label><input name="record_date" type="date" value="${new Date().toISOString().slice(0, 10)}"></div>
          <button class="btn primary" style="grid-column:1 / -1">Save Record</button>
        </form>
      </div>
    </div>

    <div class="card" style="margin-bottom:1rem">
      <h3 style="margin-top:0">Farm Expense &amp; Harvest History</h3>
      ${recs.length ? `<div class="tblwrap"><table class="tbl"><thead><tr><th>Date</th><th>Crop</th><th>Type</th><th>Item</th><th>Yield</th><th>Amount</th><th></th></tr></thead><tbody>
        ${recs.map((r) => `<tr>
          <td>${esc(r.record_date)}</td>
          <td>${esc(r.crop)}</td>
          <td>${r.category === 'expense' ? '<span class="pill red">Expense</span>' : '<span class="pill">Harvest</span>'}</td>
          <td>${esc(r.item)}</td>
          <td>${r.yield_qtl ? `${Number(r.yield_qtl).toFixed(1)} qtl` : '—'}</td>
          <td><b>${r.category === 'expense' ? '−' : '+'}${inr(r.amount_rs)}</b></td>
          <td><button class="btn sm ghost" data-act="record-del" data-id="${r.id}">✕</button></td>
        </tr>`).join('')}
      </tbody></table></div>` : '<p class="small muted">No farm records logged yet.</p>'}
    </div>

    <div class="banner warn small">
      <b>Expert Guidance Notice:</b> AgriConnect AI combines your soil sensor readings, 7-day weather forecast, and mandi price trends to support decisions—it <b>does not replace certified agricultural experts</b>. For severe crop disease or soil anomalies, consult your local <b>Krishi Vigyan Kendra (KVK)</b> or call the Toll-Free <b>Kisan Call Centre (1800-180-1551)</b>.
    </div>`;
};

SUB['task-add'] = async (f) => {
  try {
    await api('/farm/tasks', { method: 'POST', body: formData(f) });
    toast('Task added', 'ok');
    V.logbook();
  } catch (e) { toast(e.message, 'err'); }
};
ACT['task-auto'] = async (el) => {
  try {
    await api('/farm/tasks', { method: 'POST', body: { crop: el.dataset.crop || 'Rice', generate_defaults: true } });
    toast('Weekly crop plan generated!', 'ok');
    V.logbook();
  } catch (e) { toast(e.message, 'err'); }
};
ACT['task-toggle'] = async (el) => {
  try {
    await api(`/farm/tasks/${el.dataset.id}/toggle`, { method: 'POST' });
    V.logbook();
  } catch (e) { toast(e.message, 'err'); }
};
ACT['task-del'] = async (el) => {
  try {
    await api(`/farm/tasks/${el.dataset.id}`, { method: 'DELETE' });
    V.logbook();
  } catch (e) { toast(e.message, 'err'); }
};
SUB['record-add'] = async (f) => {
  try {
    await api('/farm/records', { method: 'POST', body: formData(f) });
    toast('Farm record saved', 'ok');
    V.logbook();
  } catch (e) { toast(e.message, 'err'); }
};
ACT['record-del'] = async (el) => {
  try {
    await api(`/farm/records/${el.dataset.id}`, { method: 'DELETE' });
    V.logbook();
  } catch (e) { toast(e.message, 'err'); }
};
