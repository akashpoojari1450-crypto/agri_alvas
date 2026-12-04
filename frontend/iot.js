'use strict';
/* Live IoT Crop & Soil Monitoring, Sensor Config, Multi-Photo Crop Proof Upload, Carousel/Lightbox, and Enquiries. */

const GROWTH_STAGES = [
  ['growing', '🌱 Crop at growing stage'],
  ['leaves', '🍃 Leaves & plant condition'],
  ['fruiting', '🍅 Fruits / vegetables on plant'],
  ['harvested', '🧺 Harvested crop'],
  ['field', '🌾 Overall field condition'],
];
const GROWTH_STAGE_LABEL = Object.fromEntries(GROWTH_STAGES);

function fullDateTime(ts) {
  if (!ts) return '—';
  const s = String(ts);
  const d = new Date(s.includes('T') ? s : s.replace(' ', 'T') + 'Z');
  if (isNaN(d)) return s;
  return d.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
}

function renderModeBadge(mon) {
  const mode = (mon && mon.data_mode) || 'none';
  if (mode === 'real') return '<span class="pill" style="background:#dcfce7;color:#166534;border:1px solid #86efac">● REAL SENSOR DATA</span>';
  if (mode === 'demo') return '<span class="pill amber" style="border:1px solid #f59e0b">🧪 DEMO DATA (Simulated)</span>';
  if (mode === 'manual') return '<span class="pill gray">✍️ MANUAL ENTRY</span>';
  return '<span class="pill gray">⚪ NO SENSOR DATA</span>';
}

function renderConnBadge(mon) {
  const ok = !!(mon && mon.connected);
  return ok
    ? '<span class="pill" style="background:#dcfce7;color:#166534">🟢 Connected</span>'
    : '<span class="pill red">🔴 Disconnected</span>';
}

function renderMoistureStatusPill(status) {
  if (status === 'Dry') return '<span class="pill red">🔥 Dry</span>';
  if (status === 'Moderate') return '<span class="pill" style="background:#dcfce7;color:#166534">✓ Moderate</span>';
  if (status === 'Wet') return '<span class="pill blue">💧 Wet</span>';
  return '<span class="pill gray">Uncalibrated</span>';
}

function validateImageFile(file) {
  const okTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!okTypes.includes(file.type) && !['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
    throw new Error(`Unsupported file "${file.name}". Allowed: JPG, JPEG, PNG, WEBP.`);
  }
  if (file.size > 4 * 1024 * 1024) {
    throw new Error(`"${file.name}" exceeds the 4 MB limit.`);
  }
}

function renderSensorCards(mon) {
  const latest = mon && mon.latest;
  const cfg = (mon && mon.config) || {};
  const dryTh = cfg.moisture_dry_threshold ?? 35;
  const wetTh = cfg.moisture_wet_threshold ?? 55;

  if (!latest) {
    return `
      <div class="banner info small" style="margin:.7rem 0">
        No sensor readings have been recorded for this ${mon && mon.config && mon.config.active_listing_id ? 'selection' : 'crop listing'} yet.
        ${S.user && S.user.role === 'farmer' ? 'Connect your ESP32 / Arduino hardware or click <b>Simulate Demo Reading</b> below to preview in Demo Mode.' : ''}
      </div>`;
  }

  const soilCal = !!latest.soil_calibrated;
  const hasMoist = soilCal && latest.moisture_calibrated != null;
  const moistPrimary = hasMoist
    ? `${Number(latest.moisture_calibrated).toFixed(1)}%`
    : (latest.soil_raw != null ? `${latest.soil_raw} ADC` : '—');
  const moistSub = hasMoist
    ? `${latest.soil_raw != null ? `Raw ADC: ${latest.soil_raw} · ` : ''}Thresholds: Dry &lt;${dryTh}% · Moderate ${dryTh}–${wetTh}% · Wet &gt;${wetTh}%`
    : (latest.soil_raw != null ? 'Soil sensor uncalibrated — showing raw ADC only (% disabled)' : 'No soil moisture reading in latest packet');

  const gasCal = !!latest.gas_calibrated;
  const gasPrimary = latest.gas_display != null
    ? `${latest.gas_display} <span class="small muted">${esc(latest.gas_unit || 'raw ADC')}</span>`
    : 'Not reported';

  return `
    ${latest.is_demo ? '<div class="banner" style="margin-bottom:.8rem;border:1px solid #f59e0b"><b>⚠️ DEMO MODE:</b> Values shown below are simulated for testing and do <b>not</b> come from real hardware.</div>' : ''}
    <div class="grid g2" style="gap:.85rem;margin:.6rem 0">
      <div class="card flat" style="margin:0;background:#f0f9ff;border:1px solid #bae6fd">
        <div class="row between" style="margin-bottom:.3rem">
          <span class="small muted" style="font-weight:700">💧 Soil Moisture (${esc(cfg.soil_sensor_model || 'Moisture Sensor')})</span>
          ${hasMoist ? renderMoistureStatusPill(latest.moisture_status) : '<span class="pill gray">Raw ADC</span>'}
        </div>
        <div style="font-size:1.7rem;font-weight:800;color:#0369a1;margin:.15rem 0">${moistPrimary}</div>
        <div class="small muted">${moistSub}</div>
        ${latest.probe_inserted === 0 ? '<div class="small" style="color:#b45309;margin-top:.25rem">⚠️ Soil probe servo is currently lifted</div>' : ''}
      </div>

      <div class="card flat" style="margin:0;background:#fffbeb;border:1px solid #fde68a">
        <div class="row between" style="margin-bottom:.3rem">
          <span class="small muted" style="font-weight:700">🖲️ Gas Sensor (${esc(cfg.gas_sensor_model || 'MQ-series')})</span>
          <span class="pill ${gasCal ? 'ok' : 'amber'}">${gasCal ? 'Calibrated' : 'Raw / Uncalibrated'}</span>
        </div>
        <div style="font-size:1.7rem;font-weight:800;color:#b45309;margin:.15rem 0">${gasPrimary}</div>
        <div class="small muted">${latest.gas_disclaimer ? esc(latest.gas_disclaimer) : `Calibrated unit: ${esc(latest.gas_unit || 'ppm')}`}</div>
      </div>
    </div>
    ${(latest.ph != null || latest.temperature != null) ? `
      <div class="row" style="gap:.5rem;margin-top:.3rem;flex-wrap:wrap">
        ${latest.ph != null ? `<span class="pill">🧪 Soil pH: ${Number(latest.ph).toFixed(2)}</span>` : ''}
        ${latest.temperature != null ? `<span class="pill gray">🌡️ Temperature: ${Number(latest.temperature).toFixed(1)}°C</span>` : ''}
      </div>` : ''}`;
}

function renderSensorHistoryCharts(mon) {
  const hist = (mon && mon.history) || [];
  if (!hist.length) return '';

  const moistPts = hist
    .map((h, i) => ({ x: i, y: h.soil_calibrated && h.moisture_calibrated != null ? Number(h.moisture_calibrated) : (h.soil_raw != null ? Number(h.soil_raw) : null), t: h.created_at }))
    .filter((p) => p.y != null);
  const gasPts = hist
    .map((h, i) => ({ x: i, y: h.gas_display != null ? Number(h.gas_display) : null, t: h.created_at }))
    .filter((p) => p.y != null);

  if (!moistPts.length && !gasPts.length) return '';
  const moistUnit = hist.some((h) => h.soil_calibrated && h.moisture_calibrated != null) ? '%' : 'raw ADC';
  const gasUnit = (mon.latest && mon.latest.gas_unit) || 'raw ADC';

  return `
    <div class="grid g2" style="gap:.9rem;margin-top:.8rem">
      ${moistPts.length ? `
        <div class="card flat" style="margin:0;background:#fff">
          <div class="row between" style="margin-bottom:.3rem">
            <b class="small">💧 Soil Moisture History (${moistUnit})</b>
            <span class="small muted">${moistPts.length} pts</span>
          </div>
          ${lineChart([{ color: '#0284c7', dots: true, points: moistPts }], {
            h: 150,
            label: 'Soil moisture history',
            xl: moistPts.length > 1 ? [{ x: moistPts[0].x, label: when(moistPts[0].t) }, { x: moistPts[moistPts.length - 1].x, label: when(moistPts[moistPts.length - 1].t) }] : []
          })}
        </div>` : ''}
      ${gasPts.length ? `
        <div class="card flat" style="margin:0;background:#fff">
          <div class="row between" style="margin-bottom:.3rem">
            <b class="small">🖲️ Gas Sensor History (${esc(gasUnit)})</b>
            <span class="small muted">${gasPts.length} pts</span>
          </div>
          ${lineChart([{ color: '#d97706', dots: true, points: gasPts }], {
            h: 150,
            label: 'Gas sensor history',
            xl: gasPts.length > 1 ? [{ x: gasPts[0].x, label: when(gasPts[0].t) }, { x: gasPts[gasPts.length - 1].x, label: when(gasPts[gasPts.length - 1].t) }] : []
          })}
        </div>` : ''}
    </div>`;
}

/* ==================================================================
   FARMER DASHBOARD: LIVE CROP & SOIL MONITORING
   ================================================================== */
S.iot = S.iot || { selectedListingId: 'active', showHistoryTable: false, autoDemoTimer: null };

async function renderFarmerMonitoringSection() {
  const el = $('#soilCard');
  if (!el) return;
  try {
    const qLid = S.iot.selectedListingId && S.iot.selectedListingId !== 'active' ? S.iot.selectedListingId : '';
    const mon = await api('/sensor/monitoring' + (qLid ? '?listing_id=' + encodeURIComponent(qLid) : ''));
    S.iot.lastMon = mon;

    if (S.iot.selectedListingId === 'active' && mon.active_listing_id) {
      S.iot.selectedListingId = String(mon.active_listing_id);
      const scoped = await api('/sensor/monitoring?listing_id=' + encodeURIComponent(S.iot.selectedListingId));
      S.iot.lastMon = scoped;
      return paintFarmerMonitoringUI(el, scoped);
    }
    paintFarmerMonitoringUI(el, mon);
  } catch (err) {
    el.innerHTML = `<div class="banner err">Could not load Live Crop &amp; Soil Monitoring: ${esc(err.message)}</div>`;
  }
}

function paintFarmerMonitoringUI(el, mon) {
  const cfg = mon.config || {};
  const listings = mon.listings || [];
  const selVal = S.iot.selectedListingId && S.iot.selectedListingId !== 'active' ? String(S.iot.selectedListingId) : 'all';
  const activeId = cfg.active_listing_id ? String(cfg.active_listing_id) : '';
  const selectedListing = listings.find((l) => String(l.id) === selVal);
  const ingestUrl = `http://${mon.lan_ip || location.hostname}:${mon.port || 5000}/api/sensor/ingest`;

  const histRows = (mon.history || []).slice().reverse().slice(0, 20);
  const histTable = S.iot.showHistoryTable ? `
    <div style="margin-top:.8rem">
      ${histRows.length ? `
        <div class="tblwrap"><table class="tbl">
          <thead><tr><th>Time</th><th>Source</th><th>Soil Moisture</th><th>Soil Raw</th><th>Gas</th><th>Status</th></tr></thead>
          <tbody>
            ${histRows.map((h) => `
              <tr>
                <td class="small">${esc(fullDateTime(h.created_at))}</td>
                <td>${h.is_demo ? '<span class="pill amber">DEMO</span>' : h.is_real ? '<span class="pill">REAL</span>' : '<span class="pill gray">MANUAL</span>'}</td>
                <td>${h.soil_calibrated && h.moisture_calibrated != null ? `<b>${Number(h.moisture_calibrated).toFixed(1)}%</b>` : '—'}</td>
                <td class="small muted">${h.soil_raw != null ? h.soil_raw : '—'}</td>
                <td>${h.gas_display != null ? `${h.gas_display} <span class="small muted">${esc(h.gas_unit)}</span>` : '—'}</td>
                <td>${h.soil_calibrated && h.moisture_calibrated != null ? renderMoistureStatusPill(h.moisture_status) : '—'}</td>
              </tr>`).join('')}
          </tbody>
        </table></div>` : '<p class="muted small">No historical readings yet.</p>'}
    </div>` : '';

  el.innerHTML = `
    <div class="card" style="border:1px solid #cce3d4;border-radius:16px">
      <div class="row between" style="align-items:flex-start;gap:.7rem;margin-bottom:.7rem">
        <div>
          <h3 style="margin:0;font-size:1.15rem">📡 Live Crop &amp; Soil Monitoring</h3>
          <div class="small muted">Real-time ESP32 / Arduino moisture &amp; gas telemetry linked to your crop listings</div>
        </div>
        <div class="row" style="gap:.4rem">
          ${renderConnBadge(mon)}
          ${renderModeBadge(mon)}
          <button class="btn sm ghost" data-act="iot-refresh">🔄 Refresh</button>
        </div>
      </div>

      <!-- Listing Association Bar -->
      <div class="card flat" style="padding:.75rem;margin-bottom:.8rem;background:#f8fbf9">
        <div class="row between" style="gap:.6rem;align-items:flex-end">
          <div style="flex:1;min-width:220px">
            <label for="iotListingSelect" class="small" style="font-weight:700">Associate / Inspect Sensor Readings by Crop Listing</label>
            <select id="iotListingSelect" data-change="iot-listing">
              <option value="all" ${selVal === 'all' ? 'selected' : ''}>All my sensor readings</option>
              ${listings.map((l) => {
                const kg = Math.round((l.quantity_qtl || 0) * 100);
                const isAct = String(l.id) === activeId;
                return `<option value="${l.id}" ${selVal === String(l.id) ? 'selected' : ''}>#${l.id} · ${esc(l.crop)} (${num(l.quantity_qtl, 1)} qtl / ${kg} kg)${isAct ? ' ★ Active ESP32 Target' : ''}</option>`;
              }).join('')}
            </select>
          </div>
          <div class="row" style="gap:.4rem">
            ${selVal !== 'all' && selVal !== activeId ? `<button class="btn sm primary" data-act="iot-pin-listing" data-id="${esc(selVal)}">📌 Link ESP32 to This Listing</button>` : ''}
            ${selVal !== 'all' && selVal === activeId ? `<span class="pill">📌 ESP32 actively logging to #${esc(selVal)}</span>` : ''}
          </div>
        </div>
        <div class="small muted" style="margin-top:.35rem">
          Last updated: <b>${esc(fullDateTime(mon.last_updated))}</b>
          ${selectedListing ? ` · Showing data for <b>${esc(selectedListing.crop)} (${Math.round(selectedListing.quantity_qtl * 100)} kg)</b>` : ''}
        </div>
      </div>

      ${renderSensorCards(mon)}
      ${renderSensorHistoryCharts(mon)}

      <!-- Action Bar: History + Demo Mode -->
      <div class="row between" style="margin-top:.9rem;padding-top:.8rem;border-top:1px solid var(--line);gap:.6rem">
        <div class="row" style="gap:.4rem">
          <button class="btn sm" data-act="iot-toggle-history">${S.iot.showHistoryTable ? 'Hide' : 'View'} Sensor History Table</button>
          <button class="btn sm" data-act="nav" data-v="advisor">🧪 Open Soil pH Advisor</button>
        </div>
        <div class="row" style="gap:.4rem">
          <button class="btn sm" style="background:#fef3c7;border-color:#f59e0b;color:#78350f" data-act="iot-demo-once">🧪 Simulate Demo Reading</button>
          <button class="btn sm ghost" data-act="iot-demo-auto">${S.iot.autoDemoTimer ? '⏹ Stop Demo Stream' : '▶ Auto Demo (10s)'}</button>
          ${(mon.data_mode === 'demo' || (mon.history || []).some((h) => h.is_demo)) ? '<button class="btn sm ghost" data-act="iot-demo-clear">Clear Demo</button>' : ''}
          ${(mon.latest || (mon.history || []).length) ? '<button class="btn sm ghost" style="color:var(--red)" data-act="iot-clear-all">🗑 Clear History</button>' : ''}
        </div>
      </div>

      ${histTable}

      <!-- Easy Sensor & Hardware Configuration -->
      <details style="margin-top:.9rem;padding-top:.7rem;border-top:1px dashed var(--line)">
        <summary style="cursor:pointer;font-weight:700;color:var(--g900)">⚙️ Sensor Hardware, Calibration &amp; Threshold Configuration</summary>
        <form data-submit="iot-save-config" style="margin-top:.8rem">
          <div class="form2">
            <div class="field"><label>Soil Moisture Sensor Model</label><input name="soil_sensor_model" value="${esc(cfg.soil_sensor_model || 'Resistive Soil Moisture (GPIO 34)')}"></div>
            <div class="field"><label>Soil ADC Pin (ESP32 GPIO)</label><input name="soil_pin" type="number" min="0" max="40" value="${esc(cfg.soil_pin ?? 34)}"></div>
            <div class="field"><label>Dry Soil Raw ADC (0% calibration)</label><input name="soil_dry_raw" type="number" min="0" max="4095" value="${esc(cfg.soil_dry_raw ?? 3200)}"></div>
            <div class="field"><label>Wet Soil Raw ADC (100% calibration)</label><input name="soil_wet_raw" type="number" min="0" max="4095" value="${esc(cfg.soil_wet_raw ?? 1500)}"></div>
            <div class="field"><label>Dry Threshold % (&lt; Dry)</label><input name="moisture_dry_threshold" type="number" step="0.5" min="0" max="100" value="${esc(cfg.moisture_dry_threshold ?? 35)}"></div>
            <div class="field"><label>Wet Threshold % (&gt; Wet)</label><input name="moisture_wet_threshold" type="number" step="0.5" min="0" max="100" value="${esc(cfg.moisture_wet_threshold ?? 55)}"></div>
            <div class="field"><label>Gas Sensor Model</label><input name="gas_sensor_model" value="${esc(cfg.gas_sensor_model || 'MQ-135 (Uncalibrated)')}"></div>
            <div class="field"><label>Gas ADC Pin (ESP32 GPIO)</label><input name="gas_pin" type="number" min="0" max="40" value="${esc(cfg.gas_pin ?? 35)}"></div>
            <div class="field"><label>Connection Timeout (seconds)</label><input name="connection_timeout_sec" type="number" min="10" max="3600" value="${esc(cfg.connection_timeout_sec ?? 60)}"></div>
            <div class="field"><label>Calibrated Gas Unit (if calibrated)</label><input name="gas_unit" value="${esc(cfg.gas_unit || 'raw ADC')}"></div>
          </div>
          <div class="row" style="gap:1.2rem;margin:.5rem 0 .8rem">
            <label style="display:inline-flex;align-items:center;gap:.4rem;margin:0"><input type="checkbox" name="soil_calibrated" style="width:auto;min-height:0" ${cfg.soil_calibrated ? 'checked' : ''}> Soil moisture calibrated (show %)</label>
            <label style="display:inline-flex;align-items:center;gap:.4rem;margin:0"><input type="checkbox" name="gas_calibrated" style="width:auto;min-height:0" ${cfg.gas_calibrated ? 'checked' : ''}> Gas sensor calibrated (only check after real gas calibration!)</label>
          </div>
          <button class="btn sm primary">Save Sensor Configuration</button>
        </form>

        <div class="card flat" style="margin-top:.9rem;background:#0f172a;color:#e2e8f0;font-size:.82rem">
          <div><b>ESP32 HTTP Ingest URL:</b> <code>${esc(ingestUrl)}</code></div>
          <div style="margin-top:.25rem"><b>Header <code>X-Device-Key</code>:</b> <code>${esc(cfg.device_key || '')}</code></div>
          <div style="margin-top:.25rem;color:#94a3b8">Use <code>docs/esp32_agri_robot_telemetry.ino</code> in your project folder and paste the URL &amp; Device Key above.</div>
        </div>
      </details>
    </div>`;
}

CHG['iot-listing'] = (el) => {
  S.iot.selectedListingId = el.value;
  renderFarmerMonitoringSection();
};
ACT['iot-refresh'] = () => renderFarmerMonitoringSection();
ACT['iot-toggle-history'] = () => {
  S.iot.showHistoryTable = !S.iot.showHistoryTable;
  if (S.iot.lastMon && $('#soilCard')) paintFarmerMonitoringUI($('#soilCard'), S.iot.lastMon);
};
ACT['iot-pin-listing'] = async (el) => {
  const lid = +el.dataset.id;
  await api('/sensor/config', { method: 'PUT', body: { active_listing_id: lid } });
  toast(`ESP32 readings linked to listing #${lid}`, 'ok');
  renderFarmerMonitoringSection();
};
SUB['iot-save-config'] = async (f) => {
  const body = {
    soil_sensor_model: f.soil_sensor_model.value,
    soil_pin: +f.soil_pin.value,
    soil_dry_raw: +f.soil_dry_raw.value,
    soil_wet_raw: +f.soil_wet_raw.value,
    moisture_dry_threshold: +f.moisture_dry_threshold.value,
    moisture_wet_threshold: +f.moisture_wet_threshold.value,
    gas_sensor_model: f.gas_sensor_model.value,
    gas_pin: +f.gas_pin.value,
    connection_timeout_sec: +f.connection_timeout_sec.value,
    gas_unit: f.gas_unit.value,
    soil_calibrated: f.soil_calibrated.checked,
    gas_calibrated: f.gas_calibrated.checked,
  };
  await api('/sensor/config', { method: 'PUT', body });
  toast('Sensor configuration saved', 'ok');
  renderFarmerMonitoringSection();
};
ACT['iot-demo-once'] = async () => {
  const lid = S.iot.selectedListingId && S.iot.selectedListingId !== 'all' && S.iot.selectedListingId !== 'active' ? +S.iot.selectedListingId : null;
  await api('/sensor/demo', { method: 'POST', body: { listing_id: lid } });
  toast('Simulated DEMO reading recorded', 'warn');
  renderFarmerMonitoringSection();
};
ACT['iot-demo-auto'] = () => {
  if (S.iot.autoDemoTimer) {
    clearInterval(S.iot.autoDemoTimer);
    S.iot.autoDemoTimer = null;
    toast('Demo stream stopped');
    if (S.iot.lastMon && $('#soilCard')) paintFarmerMonitoringUI($('#soilCard'), S.iot.lastMon);
    return;
  }
  ACT['iot-demo-once']();
  S.iot.autoDemoTimer = setInterval(() => {
    if (S.view !== 'dashboard' || !S.token) {
      clearInterval(S.iot.autoDemoTimer);
      S.iot.autoDemoTimer = null;
      return;
    }
    ACT['iot-demo-once']();
  }, 10000);
};
ACT['iot-demo-clear'] = async () => {
  const lid = S.iot.selectedListingId && S.iot.selectedListingId !== 'all' && S.iot.selectedListingId !== 'active' ? +S.iot.selectedListingId : '';
  await api('/sensor/demo' + (lid ? '?listing_id=' + lid : ''), { method: 'DELETE' });
  toast('Cleared demo readings');
  renderFarmerMonitoringSection();
};
ACT['iot-clear-all'] = async () => {
  if (!(await confirmBox('Clear stored sensor readings for this view?', 'Clear'))) return;
  const lid = S.iot.selectedListingId && S.iot.selectedListingId !== 'all' && S.iot.selectedListingId !== 'active' ? +S.iot.selectedListingId : '';
  await api('/sensor/readings' + (lid ? '?listing_id=' + lid : ''), { method: 'DELETE' });
  toast('Sensor history cleared');
  renderFarmerMonitoringSection();
};

/* ==================================================================
   FARMER: CROP PHOTO UPLOADER (MULTIPLE, CAMERA, STAGE, DESCRIPTION)
   ================================================================== */
S.photoStageQueue = S.photoStageQueue || [];

async function stageFilesIntoQueue(files, queue, renderFn) {
  for (const file of [...files]) {
    try {
      validateImageFile(file);
      const dataUrl = await fileToDataURL(file, 1200);
      queue.push({ id: Math.random().toString(36).slice(2), dataUrl, stage: 'growing', description: '', name: file.name });
    } catch (e) {
      toast(e.message, 'err');
    }
  }
  renderFn();
}

function renderPhotoQueue(container, queue, prefix) {
  if (!container) return;
  if (!queue.length) {
    container.innerHTML = '<div class="small muted">No photos queued yet. Select multiple photos or capture from mobile camera.</div>';
    return;
  }
  container.innerHTML = `<div class="grid g2" style="gap:.7rem;margin-top:.5rem">${queue.map((item, idx) => `
    <div class="card flat" style="padding:.6rem;margin:0;background:#fff" data-qidx="${idx}">
      <div class="row" style="align-items:flex-start;gap:.6rem;flex-wrap:nowrap">
        <img src="${esc(item.dataUrl)}" alt="Preview" style="width:76px;height:76px;object-fit:cover;border-radius:8px;flex-shrink:0">
        <div style="flex:1;min-width:0">
          <select class="small" style="min-height:34px;padding:.25rem .4rem;margin-bottom:.35rem" data-qstage="${prefix}:${idx}">
            ${GROWTH_STAGES.map(([k, lbl]) => `<option value="${k}" ${item.stage === k ? 'selected' : ''}>${esc(lbl)}</option>`).join('')}
          </select>
          <input class="small" style="min-height:34px;padding:.25rem .4rem" maxlength="200" placeholder="Short description (e.g. leaves, fruit size)" value="${esc(item.description)}" data-qdesc="${prefix}:${idx}">
          <div class="row" style="gap:.35rem;margin-top:.35rem">
            <label class="btn sm ghost" style="margin:0;cursor:pointer;min-height:28px;padding:.15rem .5rem">
              Replace<input type="file" accept="image/jpeg,image/png,image/webp" hidden data-qreplace="${prefix}:${idx}">
            </label>
            <button type="button" class="btn sm ghost" style="min-height:28px;padding:.15rem .5rem;color:var(--red)" data-qremove="${prefix}:${idx}">Remove</button>
          </div>
        </div>
      </div>
    </div>`).join('')}</div>`;
}

async function renderFarmerPhotoUploadCard(listings) {
  const box = $('#farmerPhotosCard');
  if (!box) return;
  const list = listings || (await api('/listings?mine=1&status=open'));
  if (!list.length) {
    box.innerHTML = `<div class="card"><h3>📸 Crop Photos &amp; Growing Condition Proof</h3><p class="small muted">Create a crop listing first, then upload multi-stage crop photos for buyers.</p></div>`;
    return;
  }
  const selId = S.photoUploadListingId && list.some((l) => l.id === +S.photoUploadListingId) ? +S.photoUploadListingId : list[0].id;
  S.photoUploadListingId = selId;
  const activeL = list.find((l) => l.id === selId);
  const existing = (activeL && activeL.images) || [];

  box.innerHTML = `
    <div class="card" style="border-radius:16px">
      <div class="row between" style="margin-bottom:.6rem">
        <div>
          <h3 style="margin:0">📸 Upload Crop Growing Condition Photos</h3>
          <div class="small muted">Add multiple photos across growth stages (JPG, JPEG, PNG, WEBP · max 4 MB each).</div>
        </div>
      </div>
      <div class="field">
        <label>Select Crop Listing</label>
        <select id="dashPhotoListing" data-change="dash-photo-listing">
          ${list.map((l) => `<option value="${l.id}" ${l.id === selId ? 'selected' : ''}>#${l.id} · ${esc(l.crop)} (${num(l.quantity_qtl, 1)} qtl / ${Math.round(l.quantity_qtl * 100)} kg)</option>`).join('')}
        </select>
      </div>
      <div class="row" style="gap:.5rem;margin-bottom:.5rem">
        <label class="btn sm primary" style="margin:0;cursor:pointer">
          📁 Select Photos (Multiple)<input type="file" id="dashPhotoFiles" accept="image/jpeg,image/png,image/webp" multiple hidden>
        </label>
        <label class="btn sm" style="margin:0;cursor:pointer">
          📷 Take Camera Photo<input type="file" id="dashPhotoCam" accept="image/jpeg,image/png,image/webp" capture="environment" hidden>
        </label>
        ${S.photoStageQueue.length ? `<button type="button" class="btn sm primary" data-act="dash-upload-photos">⬆ Upload ${S.photoStageQueue.length} Queued Photo${S.photoStageQueue.length > 1 ? 's' : ''}</button>` : ''}
      </div>
      <div id="dashPhotoQueue"></div>
      ${existing.length ? `
        <div style="margin-top:.9rem;padding-top:.7rem;border-top:1px solid var(--line)">
          <div class="small" style="font-weight:700;margin-bottom:.5rem">Uploaded Photos for #${selId} ${esc(activeL.crop)} (${existing.length})</div>
          <div class="photo-grid">${existing.map((im) => `
            <div class="card flat" style="padding:.5rem;margin:0">
              <img src="${esc(im.url)}" alt="${esc(im.description || activeL.crop)}" style="width:100%;height:110px;object-fit:cover;border-radius:8px;cursor:pointer" data-act="zoom-photo" data-url="${esc(im.url)}" data-cap="${esc((GROWTH_STAGE_LABEL[im.growth_stage] || im.growth_stage) + (im.description ? ' — ' + im.description : ''))}" data-dt="${esc(fullDateTime(im.created_at))}">
              <div class="small" style="font-weight:600;margin-top:.3rem">${esc(GROWTH_STAGE_LABEL[im.growth_stage] || im.growth_stage)}</div>
              <div class="small muted">${esc(im.description || 'No description')}</div>
              ${im.id ? `<div class="row" style="gap:.3rem;margin-top:.35rem">
                <label class="btn sm ghost" style="margin:0;cursor:pointer;min-height:28px;padding:.1rem .45rem">Replace<input type="file" accept="image/jpeg,image/png,image/webp" hidden data-replace-img="${selId}:${im.id}"></label>
                <button type="button" class="btn sm ghost" style="min-height:28px;padding:.1rem .45rem;color:var(--red)" data-act="del-listing-img" data-lid="${selId}" data-id="${im.id}">Delete</button>
              </div>` : ''}
            </div>`).join('')}</div>
        </div>` : ''}
    </div>`;

  renderPhotoQueue($('#dashPhotoQueue'), S.photoStageQueue, 'dash');
  $('#dashPhotoFiles')?.addEventListener('change', (e) => stageFilesIntoQueue(e.target.files, S.photoStageQueue, () => renderFarmerPhotoUploadCard(list)));
  $('#dashPhotoCam')?.addEventListener('change', (e) => stageFilesIntoQueue(e.target.files, S.photoStageQueue, () => renderFarmerPhotoUploadCard(list)));
}

CHG['dash-photo-listing'] = (el) => {
  S.photoUploadListingId = +el.value;
  renderFarmerPhotoUploadCard();
};

ACT['dash-upload-photos'] = async () => {
  const lid = S.photoUploadListingId;
  if (!lid || !S.photoStageQueue.length) return;
  await api(`/listings/${lid}/images`, {
    method: 'POST',
    body: {
      images: S.photoStageQueue.map((q) => ({ image: q.dataUrl, growth_stage: q.stage, description: q.description }))
    }
  });
  S.photoStageQueue = [];
  toast('Crop photos uploaded to listing!', 'ok');
  if (S.open && S.open.id === lid) refreshBoard();
  renderFarmerPhotoUploadCard();
};

ACT['del-listing-img'] = async (el) => {
  const lid = +el.dataset.lid, id = +el.dataset.id;
  if (!(await confirmBox('Remove this photo from the listing?', 'Remove'))) return;
  await api(`/listings/${lid}/images/${id}`, { method: 'DELETE' });
  toast('Photo removed');
  if (S.open && S.open.id === lid) refreshBoard();
  if ($('#farmerPhotosCard')) renderFarmerPhotoUploadCard();
};

/* ==================================================================
   CROP PHOTO GALLERY / CAROUSEL + LIGHTBOX (BUYER & LISTING DETAIL)
   ================================================================== */
function renderPhotoGallerySection(l) {
  const imgs = l.images || [];
  const canEdit = S.user && S.user.role === 'farmer' && S.user.id === l.farmer_id;

  let galleryHtml = '';
  if (!imgs.length) {
    galleryHtml = '<p class="muted small">The farmer has not uploaded photographs for this listing yet.</p>';
  } else {
    const idx = Math.min(imgs.length - 1, Math.max(0, (S.open && S.open.photoIdx) || 0));
    const cur = imgs[idx];
    galleryHtml = `
      <div class="carousel-box">
        <div class="carousel-main">
          <img src="${esc(cur.url)}" alt="${esc(cur.description || l.crop)}" data-act="zoom-photo" data-url="${esc(cur.url)}" data-cap="${esc((GROWTH_STAGE_LABEL[cur.growth_stage] || cur.growth_stage) + (cur.description ? ' — ' + cur.description : ''))}" data-dt="${esc(fullDateTime(cur.created_at))}">
          ${imgs.length > 1 ? `
            <button type="button" class="car-btn prev" data-act="car-step" data-d="-1" aria-label="Previous photo">‹</button>
            <button type="button" class="car-btn next" data-act="car-step" data-d="1" aria-label="Next photo">›</button>` : ''}
          <span class="car-badge">${idx + 1} / ${imgs.length} · Click to enlarge</span>
        </div>
        <div class="car-meta">
          <div class="row between" style="gap:.4rem">
            <span class="pill">${esc(GROWTH_STAGE_LABEL[cur.growth_stage] || cur.growth_stage)}</span>
            <span class="pill gray">Farmer-uploaded photograph</span>
          </div>
          <div style="margin-top:.35rem;font-weight:600">${esc(cur.description || 'No description provided')}</div>
          <div class="small muted">Uploaded: ${esc(fullDateTime(cur.created_at))}</div>
        </div>
        ${imgs.length > 1 ? `
          <div class="car-thumbs">
            ${imgs.map((im, i) => `
              <button type="button" class="car-thumb ${i === idx ? 'on' : ''}" data-act="car-pick" data-i="${i}">
                <img src="${esc(im.url)}" alt="Thumb ${i + 1}">
              </button>`).join('')}
          </div>` : ''}
      </div>`;
  }

  return `
    <div class="card flat" style="margin:.8rem 0;background:#fbfdfb;border:1px solid var(--line)">
      <div class="row between" style="margin-bottom:.5rem">
        <h3 style="margin:0">📸 Crop Photos &amp; Growing Condition</h3>
        <span class="pill gray">Farmer-uploaded · Tap to inspect</span>
      </div>
      ${galleryHtml}
      ${canEdit ? `
        <div style="margin-top:.7rem;padding-top:.6rem;border-top:1px dashed var(--line)">
          <div class="row" style="gap:.4rem">
            <label class="btn sm primary" style="margin:0;cursor:pointer">
              ＋ Add Photos<input type="file" id="detailAddPhotos" accept="image/jpeg,image/png,image/webp" multiple hidden>
            </label>
            <label class="btn sm" style="margin:0;cursor:pointer">
              📷 Camera<input type="file" id="detailCamPhoto" accept="image/jpeg,image/png,image/webp" capture="environment" hidden>
            </label>
          </div>
        </div>` : ''}
    </div>`;
}

ACT['car-step'] = (el) => {
  if (!S.open || !S.open.listing) return;
  const n = (S.open.listing.images || []).length;
  if (!n) return;
  S.open.photoIdx = ((S.open.photoIdx || 0) + (+el.dataset.d) + n) % n;
  renderHead(S.open.listing);
};
ACT['car-pick'] = (el) => {
  if (!S.open || !S.open.listing) return;
  S.open.photoIdx = +el.dataset.i;
  renderHead(S.open.listing);
};
ACT['zoom-photo'] = (el) => {
  modal(`
    <div class="center">
      <img src="${esc(el.dataset.url)}" alt="Crop photograph" style="max-width:100%;max-height:72vh;border-radius:12px;object-fit:contain">
      <div style="margin-top:.6rem;font-weight:700">${esc(el.dataset.cap || '')}</div>
      <div class="small muted">Farmer-uploaded photograph · ${esc(el.dataset.dt || '')}</div>
    </div>`, 'wide', !!S.open);
};

/* ==================================================================
   BUYER ENQUIRY SECTION ON LISTING DETAIL
   ================================================================== */
function renderEnquirySection(l) {
  const enqs = l.enquiries || [];
  const isBuyer = S.user && S.user.role === 'buyer';
  const isOwner = S.user && S.user.role === 'farmer' && S.user.id === l.farmer_id;

  return `
    <div id="enquiryBox" class="card" style="margin-top:1rem">
      <h3 style="margin:0 0 .5rem">💬 Buyer Enquiries &amp; Farmer Responses</h3>
      ${isBuyer ? `
        <form data-submit="send-enquiry" data-lid="${l.id}" style="margin-bottom:.8rem">
          <div class="row" style="gap:.5rem;align-items:flex-end">
            <div class="field" style="flex:1;margin:0">
              <label>Ask ${esc(l.farmer?.name || 'the farmer')} about harvest, moisture, packaging, or pickup</label>
              <input name="message" maxlength="500" placeholder="Type your enquiry message…" required>
            </div>
            <button class="btn primary">Send Enquiry</button>
          </div>
        </form>` : ''}
      ${enqs.length ? enqs.map((e) => `
        <div class="card flat" style="padding:.65rem;margin-bottom:.5rem">
          <div class="row between small">
            <b>${esc(e.buyer_org || e.buyer_name || 'Buyer')}</b>
            <span class="muted">${esc(fullDateTime(e.created_at))}</span>
          </div>
          <div style="margin:.25rem 0">${esc(e.message)}</div>
          ${e.reply ? `<div class="banner ok small" style="margin-top:.35rem"><b>Farmer reply:</b> ${esc(e.reply)} <span class="muted">· ${esc(fullDateTime(e.replied_at))}</span></div>`
            : (isOwner ? `
              <form data-submit="reply-enquiry" data-eid="${e.id}" class="row" style="gap:.4rem;margin-top:.4rem">
                <input name="reply" maxlength="500" placeholder="Reply to buyer…" style="flex:1;min-height:36px" required>
                <button class="btn sm primary">Reply</button>
              </form>` : '<div class="small muted">Awaiting farmer reply</div>')}
        </div>`).join('') : '<p class="small muted" style="margin:0">No enquiries on this listing yet.</p>'}
    </div>`;
}

SUB['send-enquiry'] = async (f) => {
  await api(`/listings/${f.dataset.lid}/enquiries`, { method: 'POST', body: { message: f.message.value } });
  toast('Enquiry sent to farmer', 'ok');
  refreshBoard();
};
SUB['reply-enquiry'] = async (f) => {
  await api(`/enquiries/${f.dataset.eid}/reply`, { method: 'POST', body: { reply: f.reply.value } });
  toast('Reply sent', 'ok');
  refreshBoard();
};

/* Global delegation for staged photo queue inputs and image replacements */
document.addEventListener('change', async (e) => {
  const t0 = e.target;
  if (t0.dataset.qstage) {
    const [pref, idx] = t0.dataset.qstage.split(':');
    const q = pref === 'new' ? S.newListingPhotos : S.photoStageQueue;
    if (q && q[+idx]) q[+idx].stage = t0.value;
  } else if (t0.dataset.qreplace) {
    const [pref, idx] = t0.dataset.qreplace.split(':');
    const q = pref === 'new' ? S.newListingPhotos : S.photoStageQueue;
    const f = t0.files && t0.files[0];
    if (f && q && q[+idx]) {
      try {
        validateImageFile(f);
        q[+idx].dataUrl = await fileToDataURL(f, 1200);
        if (pref === 'new') renderPhotoQueue($('#newPhotoQueue'), S.newListingPhotos, 'new');
        else renderPhotoQueue($('#dashPhotoQueue'), S.photoStageQueue, 'dash');
      } catch (err) { toast(err.message, 'err'); }
    }
  } else if (t0.dataset.replaceImg) {
    const [lid, imgId] = t0.dataset.replaceImg.split(':');
    const f = t0.files && t0.files[0];
    if (f) {
      try {
        validateImageFile(f);
        const dataUrl = await fileToDataURL(f, 1200);
        await api(`/listings/${lid}/images/${imgId}`, { method: 'PUT', body: { image: dataUrl } });
        toast('Photo replaced', 'ok');
        if ($('#farmerPhotosCard')) renderFarmerPhotoUploadCard();
        if (S.open && S.open.id === +lid) refreshBoard();
      } catch (err) { toast(err.message, 'err'); }
    }
  } else if (t0.id === 'detailAddPhotos' || t0.id === 'detailCamPhoto') {
    if (!S.open || !S.open.id || !t0.files.length) return;
    const items = [];
    for (const f of [...t0.files]) {
      try {
        validateImageFile(f);
        items.push({ image: await fileToDataURL(f, 1200), growth_stage: 'growing', description: '' });
      } catch (err) { toast(err.message, 'err'); }
    }
    if (items.length) {
      await api(`/listings/${S.open.id}/images`, { method: 'POST', body: { images: items } });
      toast(`Uploaded ${items.length} photo(s)`, 'ok');
      refreshBoard();
    }
  }
});

document.addEventListener('input', (e) => {
  const t0 = e.target;
  if (t0.dataset.qdesc) {
    const [pref, idx] = t0.dataset.qdesc.split(':');
    const q = pref === 'new' ? S.newListingPhotos : S.photoStageQueue;
    if (q && q[+idx]) q[+idx].description = t0.value;
  }
});

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-qremove]');
  if (!b) return;
  const [pref, idx] = b.dataset.qremove.split(':');
  const q = pref === 'new' ? S.newListingPhotos : S.photoStageQueue;
  if (q) {
    q.splice(+idx, 1);
    if (pref === 'new') renderPhotoQueue($('#newPhotoQueue'), S.newListingPhotos, 'new');
    else renderFarmerPhotoUploadCard();
  }
});

/* Periodic connection status check while viewing Farmer Dashboard */
setInterval(() => {
  if (S.token && S.user && S.user.role === 'farmer' && S.view === 'dashboard' && $('#soilCard')) {
    renderFarmerMonitoringSection();
  }
}, 20000);
