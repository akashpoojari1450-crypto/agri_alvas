'use strict';
/* Robot tab: control the ESP32 bot (smart_agri_robot_web2.ino) from inside AgriConnect.
   Mirrors the bot's own page: drive, soil-probe servo, soil moisture, pH, DHT22 temperature + humidity, MQ-3 gas, spray,
   automatic irrigation status - plus bot info (IP, Wi-Fi),
   a saved-bots table with an IP address column, and an auto patrol mission.
   The browser talks to the bot directly, so the bot and this device must be on the same network. */
(function () {
  const KEY = 'ac_bot_ip', LIST = 'ac_bots';

  /* ------------------------------------------------------------ storage */
  const ls = {
    get(k) { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } },
    set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (_) {} },
  };
  const clean = (v) => String(v || '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  const valid = (h) => /^[A-Za-z0-9.\-]+(:\d{1,5})?$/.test(h || '');
  const secure = () => location.protocol === 'https:';
  const active = () => ls.get(KEY);
  const base = () => (active() ? 'http://' + active() : '');
  const getList = () => { try { const a = JSON.parse(ls.get(LIST) || '[]'); return Array.isArray(a) ? a.filter((b) => b && valid(b.ip)) : []; } catch (_) { return []; } };
  const setList = (a) => ls.set(LIST, JSON.stringify(a));
  function upsert(ip, name) {
    const l = getList(); const i = l.findIndex((b) => b.ip === ip);
    if (i >= 0) { if (name) l[i].name = name; } else l.push({ ip, name: name || 'Smart Agri Robot' });
    setList(l);
  }
  // keep a bot that was connected with an older version of this tab
  if (active() && !getList().some((b) => b.ip === active())) upsert(active(), '');

  /* ------------------------------------------------------------ network helpers */
  function getFrom(ip, path, ms = 3000, opts = {}) {
    const c = new AbortController(); const tm = setTimeout(() => c.abort(), ms);
    return fetch('http://' + ip + path, Object.assign({ signal: c.signal, cache: 'no-store' }, opts)).finally(() => clearTimeout(tm));
  }
  const get = (path, ms, opts) => getFrom(active(), path, ms, opts);
  /* read JSON from the bot: directly if the browser is allowed to, otherwise through the AgriConnect server */
  const NAMES = { '/soil': 'soil', '/environment': 'environment', '/info': 'info' };
  async function jget(path, ms = 2500) {
    const ip = active();
    if (!secure() && S._rbVia !== 'server') {
      try { const d = await getFrom(ip, path, ms).then((r) => r.json()); S._rbVia = 'direct'; return d; }
      catch (_) { if (!NAMES[path]) throw _; }
    }
    try { const d = await api(`/bot/read?ip=${encodeURIComponent(ip)}&path=${NAMES[path]}`); S._rbVia = 'server'; S._rbErr = null; return d; }
    catch (e) { if (NAMES[path] !== 'info') S._rbErr = { status: e.status || 0, msg: String(e.message || '') }; throw e; }
  }
  /* plain-words reason why no sensor data is arriving, with the fix */
  function why() {
    const ip = esc(active() || ''), e = S._rbErr;
    if (!e) return `Waiting for the first reading from ${ip}…`;
    if (e.status === 0) return `The AgriConnect server is not answering. Check that <b>python app.py</b> is still running, then refresh this page.`;
    if (e.status === 404 && !/^Bot answered/.test(e.msg)) return `Your AgriConnect server is the <b>old version</b> (it has no bot relay). Stop it and start it again from the new project folder with <b>python app.py</b>, then refresh the page.`;
    if (e.status === 404) return `The bot at <b>${ip}</b> answers, but has no <b>/soil</b> or <b>/environment</b> page. It is not running the sensor sketch. Upload the sketch with the extra sensors.`;
    if (e.status === 502) return `The AgriConnect server cannot reach the bot at <b>${ip}</b>. The PC running <b>python app.py</b> must be on the same Wi-Fi as the bot. Check the IP address (it shows on the bot's LCD or in the Arduino Serial Monitor) and that the bot is on.`;
    if (e.status === 400) return `<b>${ip}</b> is not a valid bot address on your local network. Use the bot's IP, for example 192.168.1.45.`;
    return `Could not read the bot: ${esc(e.msg)}`;
  }
  // "no-cors" resolves (opaque) whenever the bot answers at all, and rejects when it does not
  async function ping(ip) { try { await getFrom(ip, '/', 2500, { mode: 'no-cors' }); return true; } catch (_) { return false; } }

  let warned = 0;
  // fire-and-forget command. The bot executes it on arrival; we do not need to read the reply.
  function sendCmd(path, ms = 2500) {
    if (!base()) { toast('Enter Bot IP address above and click Connect first.', 'warn'); return; }
    if (secure()) { toast('Open AgriConnect over http:// to control the bot.', 'warn'); return; }
    get(path, ms, { mode: 'no-cors' }).catch(() => {
      if (Date.now() - warned > 4000) { warned = Date.now(); toast('Command not delivered: the bot is not reachable. Use its power switch if it is moving.', 'err'); }
    });
  }

  /* ------------------------------------------------------------ painting */
  const RUNNING = ['DRIVE', 'SETTLE', 'SAMPLE', 'RETURN'];
  const SC = { DRIVE: 'go', RETURN: 'go', SETTLE: 'wait', SAMPLE: 'wait', DONE: 'ok', ABORT: 'bad', IDLE: 'idle' };
  const hostOnly = (ip) => String(ip || '').replace(/:\d+$/, '');
  const sig = (r) => (r > -60 ? 'strong' : r > -75 ? 'fair' : 'weak');
  const upt = (s) => { s = Number(s) || 0; const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} h ${m} min` : m ? `${m} min ${s % 60} s` : `${s} s`; };
  let sensorOk = 0, infoOk = false, frameLoaded = '';

  function lockPad(on) {
    const pad = $('#rbPad'); if (!pad) return;
    pad.classList.toggle('lock', on);
    pad.querySelectorAll('[data-drive]').forEach((b) => { if (b.dataset.drive !== 'stop') b.disabled = on; });
    const m = $('#rbLockMsg'); if (m) m.hidden = !on;
    document.querySelectorAll('.rb-spray [data-v]:not([data-v=spray_stop])').forEach((b) => { b.disabled = on; });
    const sm = $('#rbSprayLock'); if (sm) sm.hidden = !on;
  }

  function setLink(up) {
    const el = $('#rbLink'); if (!el) return;
    el.className = 'rb-link ' + (up ? 'ok' : 'bad');
    el.querySelector('span').textContent = up ? 'Connected to ' + active() : 'Bot not reachable at ' + active();
    const bots = document.querySelector(`#rbBots tr[data-ip="${active()}"] .rb-st`);
    if (bots) { bots.className = 'rb-st ' + (up ? 'ok' : 'bad'); bots.innerHTML = `<i></i>${up ? 'Connected' : 'Offline'}`; }
    const own = $('#rbOwn'), box = $('#rbFrame');
    if (up && own && own.open && box && frameLoaded !== active()) {
      frameLoaded = active();
      box.innerHTML = `<iframe src="${esc(base())}/" title="Bot control" referrerpolicy="no-referrer"></iframe>`;
    }
  }

  /* ---- shared builders (used by the Robot tab and the Soil advisor) ---- */
  const SOILS = (m) => (m < 30 ? ['DRY', '#e6892e'] : m > 70 ? ['WET', '#4aa3ff'] : ['MODERATE', '#9bd85b']);
  const PHS = { ACIDIC: ['#e6892e', 'Below pH 6.5'], NEUTRAL: ['#9bd85b', 'pH 6.5 to 7.5'], BASIC: ['#4aa3ff', 'Above pH 7.5'] };
  function sensorsHtml(soil, env) {
    let soilTile;
    if (!soil) soilTile = `<div class="rb-gauge"><span class="rb-gl">Soil moisture</span><div class="rb-big">--</div><span class="muted small">No reading</span></div>`;
    else if (!soil.probeInserted) soilTile = `<div class="rb-gauge"><span class="rb-gl">Soil moisture</span><div class="rb-big">--</div><span class="rb-chip s-wait">PROBE LIFTED</span><span class="muted small">Insert the probe (servo 120° or more) to read the soil.</span></div>`;
    else if (!soil.valid) soilTile = `<div class="rb-gauge"><span class="rb-gl">Soil moisture</span><div class="rb-big">--</div><span class="rb-chip s-idle">WAITING</span><span class="muted small">Probe is settling. First reading in about a second.</span></div>`;
    else { const [st, col] = SOILS(soil.moisture); soilTile = `<div class="rb-gauge"><span class="rb-gl">Soil moisture · D34</span><div class="rb-big" style="color:${col}">${soil.moisture}<small>%</small></div>
          <div class="rb-bar"><i style="width:${Math.max(0, Math.min(100, soil.moisture))}%;background:${col}"></i></div><span class="rb-row2"><span class="rb-chip" style="background:${col}33;color:${col}">${st}</span><span class="muted small">raw ${soil.raw}</span></span></div>`; }
    if (!env) return soilTile + `<div class="rb-gauge" style="grid-column:span 2"><span class="rb-gl">Environment</span><p class="muted small">No pH, temperature, humidity or gas data. The bot must run the updated sketch.</p></div>`;
    const [pc, pr] = PHS[env.phCondition] || ['#9fb3a4', ''];
    const phTile = `<div class="rb-gauge"><span class="rb-gl">Soil pH · D35</span><div class="rb-big" style="color:${pc}">${Number(env.ph).toFixed(2)}</div>
        <span class="rb-row2"><span class="rb-chip" style="background:${pc}33;color:${pc}">${esc(env.phCondition)}</span><span class="muted small">${env.phVoltage} V</span></span>
        <span class="rb-warn">Uses the sketch's default calibration. Calibrate with buffer solutions (pH 4 and 7) before trusting it.</span></div>`;
    const t = env.dhtValid;
    const tempTile = `<div class="rb-gauge"><span class="rb-gl">Temperature · DHT22</span><div class="rb-big">${t ? Number(env.temperature).toFixed(1) + '<small>°C</small>' : '--'}</div>${t ? '' : '<span class="rb-chip s-bad">SENSOR ERROR</span>'}</div>`;
    const humTile = `<div class="rb-gauge"><span class="rb-gl">Humidity · DHT22</span><div class="rb-big">${t ? Number(env.humidity).toFixed(0) + '<small>%</small>' : '--'}</div>${t ? '' : '<span class="rb-chip s-bad">SENSOR ERROR</span>'}</div>`;
    const gp = Math.round(env.gasRaw * 100 / 4095);
    const gasTile = `<div class="rb-gauge"><span class="rb-gl">Gas · MQ-3 · pin 36</span><div class="rb-big" style="font-size:1.7rem">${env.gasRaw}</div>
        <div class="rb-bar"><i style="width:${gp}%"></i></div><span class="muted small">${env.gasVoltage} V · ${gp}% of scale. The bot sets no alarm level.</span></div>`;
    return soilTile + phTile + tempTile + humTile + gasTile;
  }

  /* every value the bot reports, grouped like the sketch */
  function allValuesHtml(i, soil, env) {
    const yn = (v) => (v ? 'Yes' : 'No'), onoff = (v) => (v ? 'ON' : 'OFF'), v = (x, u) => (x == null || x === '' ? '-' : x + (u || ''));
    const G = [];
    if (soil) G.push(['Soil sensor (pin ' + (i && i.pins ? i.pins.soil : 34) + ')', [
      ['Probe', soil.probeInserted ? 'Inserted' : 'Lifted'], ['Reading valid', yn(soil.valid)], ['Raw value', v(soil.raw)], ['Moisture', soil.valid ? soil.moisture + '%' : '-'],
      ...(i && i.soil_cal ? [['Dry / wet raw', i.soil_cal.dry_raw + ' / ' + i.soil_cal.wet_raw], ['Settle time', i.soil_cal.settle_ms + ' ms'], ['Read every', i.soil_cal.read_ms + ' ms']] : [])]]);
    if (env) G.push(['Temperature, humidity, gas, pH', [
      ['DHT22 working', yn(env.dhtValid)], ['Temperature', env.dhtValid ? Number(env.temperature).toFixed(1) + ' °C' : '-'], ['Humidity', env.dhtValid ? Number(env.humidity).toFixed(1) + ' %' : '-'],
      ['MQ-3 gas raw', env.gasRaw], ['MQ-3 gas voltage', env.gasVoltage + ' V'], ['pH raw', env.phRaw], ['pH voltage', env.phVoltage + ' V'], ['pH value', Number(env.ph).toFixed(2)], ['pH condition', env.phCondition],
      ...(i && i.ph_cal ? [['pH 7 voltage (calibration)', i.ph_cal.ph7_v + ' V'], ['Volts per pH (calibration)', i.ph_cal.v_per_ph]] : [])]]);
    if (i) {
      G.push(['Movement and probe servo', [['Motion', i.motion], ['Servo angle', i.servo + '°'], ['Probe inserted at', (i.probe_angle || 120) + '° or more']]]);
      G.push(['Spray system', [['Mode', i.spray], ['Spraying now', yn(i.spraying)], ['Time left', i.spraying ? (i.spray_ms_left / 1000).toFixed(1) + ' s' : '-'], ['Run time set', i.spray_ms_total != null ? i.spray_ms_total / 1000 + ' s' : '-'],
        ['Spray pump', i.spray_pump != null ? onoff(i.spray_pump) : '-'], ...(i.leds ? [['Red LED', onoff(i.leds.red)], ['Yellow LED', onoff(i.leds.yellow)], ['Green LED', onoff(i.leds.green)]] : [])]]);
      if (i.irrigation) G.push(['Automatic irrigation', [['Pump commanded', onoff(i.irrigation.pump)], ['Starts below', i.irrigation.dry_below + '%'], ['Stops at', i.irrigation.wet_at + '%'], ['Irrigation board', i.irrigation.c3_ip]]]);
      G.push(['Bot and network', [['Name', i.name], ['IP address', i.ip], ['Wi-Fi', i.ssid], ['Signal', i.rssi + ' dBm (' + sig(i.rssi) + ')'], ['MAC address', v(i.mac)], ['LCD found', i.lcd != null ? yn(i.lcd) : '-'],
        ['Free memory', i.free_heap != null ? Math.round(i.free_heap / 1024) + ' KB' : '-'], ['Uptime', upt(i.uptime_s)]]]);
      if (i.pins) G.push(['Pins', Object.entries(i.pins).map(([k, x]) => [({ servo: 'Servo', soil: 'Soil', dht: 'DHT22', gas: 'MQ-3 gas', ph: 'pH', lcd_sda: 'LCD SDA', lcd_scl: 'LCD SCL' })[k] || k, x])]);
    }
    if (!G.length) return '<p class="muted small">No values yet.</p>';
    return `<div class="rb-all">${G.map(([h, rows]) => `<div class="rb-grp"><h4>${esc(h)}</h4><dl>${rows.map(([k, x]) => `<div><dt>${esc(k)}</dt><dd>${esc(String(x))}</dd></div>`).join('')}</dl></div>`).join('')}</div>`;
  }
  function irrigationHtml(info, soil) {
    const ir = info && info.irrigation;
    if (!ir) return '<p class="muted small">Irrigation status appears once the bot runs the updated sketch (<b>smart_agri_robot_web2.ino</b>).</p>';
    const cur = soil && soil.probeInserted && soil.valid ? soil.moisture : null;
    return `<div class="rb-ir"><span class="rb-chip ${ir.pump ? 's-go' : 's-idle'}">PUMP ${ir.pump ? 'ON' : 'OFF'}</span><span class="muted small">as commanded by the bot · irrigation controller ${esc(ir.c3_ip)}</span></div>
      <div class="rb-irbar" aria-hidden="true"><i class="z" style="left:0;width:${ir.dry_below}%"></i><i class="z2" style="left:${ir.dry_below}%;width:${ir.wet_at - ir.dry_below}%"></i>${cur != null ? `<b style="left:${cur}%"></b>` : ''}</div>
      <div class="rb-irlbl"><span>0%</span><span>pump starts below ${ir.dry_below}%</span><span>stops at ${ir.wet_at}%</span><span>100%</span></div>
      <p class="muted small">${cur == null ? 'Automatic irrigation only runs while the soil probe is inserted and has a reading.' : `Soil is at ${cur}% now. The bot switches the pump on below ${ir.dry_below}% and off again at ${ir.wet_at}%.`}</p>`;
  }
  async function readAll() {
    const j = (p) => jget(p, 2500).catch(() => null);
    const [soil, env, info] = await Promise.all([j('/soil'), j('/environment'), j('/info')]);
    return { soil, env, info, up: !!(soil || env || info) };
  }
  function paintAll() { const el = $('#rbAll'); if (el && S._rbLastInfo) el.innerHTML = allValuesHtml(S._rbLastInfo, S._rbLastSoil, S._rbLastEnv); }
  function paintSensors(soil, env) {
    const box = $('#rbSens'); if (!box) return;
    box.classList.remove('stale'); box.innerHTML = sensorsHtml(soil, env);
  }

  function paintInfo(d) {
    const box = $('#rbInfo'); if (!box) return;
    const mot = d.motion === 'stopped' ? 'Stopped' : d.motion === 'forward' ? 'Moving forward' : d.motion === 'backward' ? 'Moving backward' : 'Turning ' + d.motion;
    const probe = d.servo >= (d.probe_angle || 120) ? 'Inserted' : 'Lifted';
    box.innerHTML = `<div class="rb-ipbox"><span class="rb-gl">IP address</span><code class="rb-ip">${esc(d.ip)}</code><span class="muted small">${esc(d.name || 'Smart Agri Robot')}</span></div>
      <dl class="rb-dl">
        <div><dt>Wi-Fi</dt><dd>${esc(d.ssid)} <span class="rb-sig ${sig(d.rssi)}">${sig(d.rssi)} · ${d.rssi} dBm</span></dd></div>
        <div><dt>Motion</dt><dd>${esc(mot)}</dd></div>
        <div><dt>Soil probe</dt><dd>${probe} · ${d.servo}°</dd></div>
        <div><dt>Spray</dt><dd>${esc(d.spray)}</dd></div>
        <div><dt>Irrigation pump</dt><dd>${d.irrigation ? (d.irrigation.pump ? 'ON' : 'OFF') : '-'}</dd></div>
        <div><dt>Uptime</dt><dd>${upt(d.uptime_s)}</dd></div></dl>`;
    S._rbLastInfo = d; paintAll();
    const ir = $('#rbIrr'); if (ir) ir.innerHTML = irrigationHtml(d, S._rbLastSoil);
    // remember the name the bot reports for this address, unless the user typed their own
    const l = getList(), i = l.findIndex((b) => b.ip === active());
    if (i >= 0 && d.name && (!l[i].name || l[i].name === 'Smart Agri Robot') && l[i].name !== d.name) { l[i].name = d.name; setList(l); const c = document.querySelector(`#rbBots tr[data-ip="${active()}"] .rb-nm`); if (c) c.textContent = d.name; }
  }

  function paintPatrol(d) {
    const box = $('#rbStatus'); if (!box) return;
    const n = (d.readings || []).length;
    const pct = d.state === 'DONE' ? 100 : (d.stops ? Math.round((n / d.stops) * 100) : 0);
    box.innerHTML = `<div class="rb-state"><span class="rb-chip s-${SC[d.state] || 'idle'}">${esc(d.state)}</span>
        <span>Stop <b>${d.state === 'IDLE' ? 0 : d.stop}</b> of ${d.stops}</span><span class="rb-soil">Soil now <b>${d.soil_now}%</b></span></div>
      <div class="rb-bar"><i style="width:${pct}%"></i></div>
      ${d.message ? `<p class="rb-msg ${d.state === 'ABORT' ? 'bad' : ''}">${esc(d.message)}</p>` : ''}
      ${n ? `<table class="rb-tab"><tr><th>Stop</th><th>Soil moisture</th><th>Status</th></tr>${d.readings.map((r) => `<tr><td>${r.stop}</td><td>${r.soil}%</td><td><span class="rb-chip s-${r.status === 'DRY' ? 'wait' : r.status === 'WET' ? 'go' : 'ok'}">${esc(r.status)}</span></td></tr>`).join('')}</table>` : '<p class="muted small">No readings yet. Start a patrol to collect them.</p>'}
      ${n && d.advice ? `<p class="rb-adv">💡 ${esc(d.advice)}</p>` : ''}`;
  }

  /* ------------------------------------------------------------ polling */
  async function readSensors() {
    try {
      const [a, b] = await Promise.all([jget('/soil'), jget('/environment')]);
      S._rbLastSoil = a; paintSensors(a, b); sensorOk = Date.now();
      S._rbLastEnv = b; const ir = $('#rbIrr'); if (ir && S._rbLastInfo) ir.innerHTML = irrigationHtml(S._rbLastInfo, a);
      paintAll(); return true;
    } catch (_) {
      const box = $('#rbSens'); if (!box) return false;
      if (sensorOk && Date.now() - sensorOk < 15000) { box.classList.add('stale'); return false; }   // brief gaps (e.g. while spraying): keep last values
      box.classList.remove('stale');
      box.innerHTML = `<p class="rb-msg" style="grid-column:1/-1">No sensor data yet. ${why()}</p>`;
      return false;
    }
  }
  async function readInfo() {
    try { const d = await jget('/info'); infoOk = true; paintInfo(d); return true; }
    catch (_) { const box = $('#rbInfo'); if (box && !infoOk) box.innerHTML = '<p class="muted small">The sensor readings work with your current sketch. The IP, Wi-Fi and status details here need the updated sketch (<b>smart_agri_robot_web2.ino</b>).</p>'; return false; }
  }
  const noPatrol = {};   // bots with no auto patrol code: asked once, not polled again
  async function readPatrol() {
    const ip = active(); if (noPatrol[ip]) return false;
    try { const d = await get('/auto_status', 2500).then((r) => r.json()); const c = $('#rbPatrolCard'); if (c) c.hidden = false; paintPatrol(d); lockPad(RUNNING.includes(d.state)); return true; }
    catch (_) { lockPad(false); const c = $('#rbPatrolCard'); if (c) c.hidden = true; if (await ping(ip)) noPatrol[ip] = 1; return false; }   // reachable but no patrol: stop asking
  }
  async function poll() {
    if (!base()) return;
    const r = await Promise.all([readSensors(), readInfo(), readPatrol()]);
    setLink(r.some(Boolean) || await ping(active()));
  }
  function startPolling() {
    clearInterval(S._rbTimer);
    S._rbTimer = setInterval(() => { if (S.view !== 'robot' || !$('#rbStatus')) { clearInterval(S._rbTimer); return; } poll(); }, 1500);
    poll();
  }


  /* ------------------------------------------------------------ Soil advisor: live bot panel */
  function advHtml(r) {
    const ip = active();
    if (!ip) return `<h3>🤖 Live from your bot</h3><p class="muted small">Connect the bot to see its soil moisture, pH, temperature, humidity, gas level and irrigation here.</p><button class="btn primary" data-act="nav" data-v="robot">Connect your bot</button>`;
        if (!r) return `<h3>🤖 Live from your bot</h3><p class="muted small">Connecting to ${esc(ip)}…</p>`;
    if (!r.up) return `<h3>🤖 Live from your bot</h3><div class="banner warn small">${why()}</div><button class="btn" data-act="nav" data-v="robot">Open Robot tab</button>`;
    const i = r.info, ph = r.env && r.env.ph != null;
    return `<div class="row between"><h3 style="margin:0">🤖 Live from your bot</h3><span class="rb-link ok" style="margin:0"><i></i><span>${esc(i ? i.ip : ip)}${i ? ' · ' + esc(i.ssid) : ''}</span></span></div>
      <div class="rb-sens rb-sens-adv">${sensorsHtml(r.soil, r.env)}</div>
      <h4 style="margin:.9rem 0 .3rem">💧 Automatic irrigation</h4>${irrigationHtml(i, r.soil)}
      <div class="rb-spray" style="margin-top:.8rem"><button class="btn primary" data-act="bot-probe" data-v="120">Insert soil probe</button><button class="btn" data-act="bot-probe" data-v="90">Lift probe</button>${ph ? '<button class="btn" data-act="bot-use-advice">Use these readings for crop advice</button>' : ''}</div>
      <details style="margin-top:.8rem"><summary class="small"><b>All bot values</b> (every reading, setting and pin)</summary>${allValuesHtml(i, r.soil, r.env)}</details>
      <p class="muted small">"Use these readings" saves the bot's pH${r.soil && r.soil.valid ? ', moisture' : ''}${r.env && r.env.dhtValid ? ' and temperature' : ''} as your latest soil reading, which drives the crop and fertilizer advice below. Guidance only.</p>`;
  }
  function paintAdv(r) { const el = $('#advBot'); if (el) { S._abLast = r; el.innerHTML = advHtml(r); } }
  window.advBotStart = function () {
    clearInterval(S._abTimer); paintAdv(null);
    if (!base()) return;
    const tick = async () => { if (S.view !== 'advisor' || !$('#advBot')) { clearInterval(S._abTimer); return; } paintAdv(await readAll()); };
    S._abTimer = setInterval(tick, 2500); tick();
  };
  ACT['bot-probe'] = (el) => { sendCmd('/servo?angle=' + el.dataset.v); toast(Number(el.dataset.v) >= 120 ? 'Probe moving down…' : 'Probe moving up…', 'ok'); };
  ACT['bot-use-advice'] = async () => {
    const r = S._abLast; if (!r || !r.env) return;
    if (!S.adv || !S.adv.device) { toast('Still loading your device key, try again in a moment.', 'warn'); return; }
    const b = { ph: Number(r.env.ph) };
    if (r.soil && r.soil.probeInserted && r.soil.valid) b.moisture = r.soil.moisture;
    if (r.env.dhtValid) b.temperature = Number(r.env.temperature);
    try {
      const res = await fetch('/api/sensor/ingest', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Device-Key': S.adv.device }, body: JSON.stringify(b) });
      if (!res.ok) throw new Error('rejected');
      toast('Saved. Crop advice updated with the bot readings.', 'ok'); if (typeof syncSensor === 'function') syncSensor();
    } catch (_) { toast('Could not save the readings.', 'err'); }
  };

  /* ------------------------------------------------------------ Dashboard: pH, humidity, gas at a glance */
  function dashHtml(r) {
    const head = (extra) => `<div class="row between"><h3 style="margin:0">🤖 Bot sensors · live</h3>${extra}</div>`;
    const ip = active();
    if (!ip) return head('<button class="btn sm" data-act="nav" data-v="robot">Connect bot</button>') + '<p class="muted small" style="margin:.4rem 0 0">Connect your bot to see its soil pH, humidity and gas level here.</p>';
    if (!r || !r.env) return head('<button class="btn sm" data-act="nav" data-v="robot">Open</button>') + `<p class="muted small" style="margin:.4rem 0 0">${r ? why() : 'Connecting…'}</p>`;
    const e = r.env, [pc] = PHS[e.phCondition] || ['#9fb3a4'], gp = Math.round(e.gasRaw * 100 / 4095);
    const tile = (l, big, sub, col) => `<div class="rb-gauge"><span class="rb-gl">${l}</span><div class="rb-big" style="${col ? 'color:' + col : ''}">${big}</div><span class="muted small">${sub}</span></div>`;
    return head('<button class="btn sm" data-act="nav" data-v="advisor">All readings</button>') + `<div class="rb-sens rb-sens-adv">
      ${tile('Soil pH', Number(e.ph).toFixed(2), esc(e.phCondition) + ' · ' + e.phVoltage + ' V', pc)}
      ${tile('Humidity', e.dhtValid ? Number(e.humidity).toFixed(0) + '<small>%</small>' : '--', e.dhtValid ? 'Air, DHT22' : 'DHT22 not reading')}
      ${tile('Gas (MQ-3)', e.gasRaw, e.gasVoltage + ' V · ' + gp + '% of scale')}
      ${tile('Temperature', e.dhtValid ? Number(e.temperature).toFixed(1) + '<small>°C</small>' : '--', e.dhtValid ? 'Air, DHT22' : 'DHT22 not reading')}</div>`;
  }
  function dashStart() {
    clearInterval(S._dbTimer); const el = $('#botCard'); if (!el) return;
    const paint = (r) => { const e = $('#botCard'); if (e) e.innerHTML = `<div class="card">${dashHtml(r)}</div>`; };
    paint(null); if (!base()) return;
    const tick = async () => { if (S.view !== 'dashboard' || !$('#botCard')) { clearInterval(S._dbTimer); return; } const j = (p) => jget(p, 2500).catch(() => null); const [env, soil] = await Promise.all([j('/environment'), j('/soil')]); paint({ env, soil, up: !!(env || soil) }); };
    S._dbTimer = setInterval(tick, 2500); tick();
  }
  if (typeof farmerDash === 'function') {
    const _fd3 = farmerDash;
    farmerDash = async function () { await _fd3(); const soil = $('#soilCard'); if (soil) { soil.insertAdjacentHTML('beforebegin', '<div id="botCard" style="margin-bottom:1rem"></div>'); dashStart(); } };
  }

  /* ------------------------------------------------------------ saved bots table */
  async function renderBots() {
    const box = $('#rbBots'); if (!box) return;
    const list = getList();
    box.innerHTML = list.length ? list.map((b) => `<tr data-ip="${esc(b.ip)}" class="${b.ip === active() ? 'cur' : ''}">
        <td class="rb-nm">${esc(b.name)}</td><td><code>${esc(b.ip)}</code></td>
        <td><span class="rb-st idle"><i></i>${b.ip === active() ? 'Checking…' : 'Not checked'}</span></td>
        <td class="rb-act">${b.ip === active() ? '<span class="rb-chip s-ok">IN USE</span>' : `<button class="btn sm" data-act="robot-use" data-v="${esc(b.ip)}">Use</button>`}<button class="btn sm" data-act="robot-remove" data-v="${esc(b.ip)}" aria-label="Remove">✕</button></td></tr>`).join('')
      : '<tr><td colspan="4" class="muted small">No bots saved yet. Enter an IP address above and press Connect.</td></tr>';
    list.forEach(async (b) => {
      const up = b.ip === active() ? null : await ping(b.ip);
      if (up === null) return;
      const c = box.querySelector(`tr[data-ip="${b.ip}"] .rb-st`); if (c) { c.className = 'rb-st ' + (up ? 'ok' : 'bad'); c.innerHTML = `<i></i>${up ? 'Online' : 'Offline'}`; }
    });
  }

  /* ------------------------------------------------------------ drive pad + keyboard */
  function wirePad() {
    const pad = $('#rbPad'); if (!pad) return;
    let held = false;
    const halt = () => { if (held) { held = false; S._rbHeld = false; sendCmd('/stop'); pad.querySelectorAll('.on').forEach((b) => b.classList.remove('on')); } };
    pad.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-drive]'); if (!b || b.disabled) return;
      e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {}
      if (b.dataset.drive === 'stop') { sendCmd('/stop'); return; }
      held = true; S._rbHeld = true; b.classList.add('on'); sendCmd('/' + b.dataset.drive);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => pad.addEventListener(ev, halt));
    const sv = $('#rbServo'); if (sv) { sv.addEventListener('input', () => { $('#rbServoV').textContent = sv.value + '°'; }); sv.addEventListener('change', () => sendCmd('/servo?angle=' + sv.value)); }
    const sp = $('#rbSpeed'); if (sp) { sp.addEventListener('input', () => { $('#rbSpeedV').textContent = sp.value + '%'; }); sp.addEventListener('change', () => sendCmd('/speed?pct=' + sp.value)); }
    if (!window._rbKeys) {
      window._rbKeys = true;
      const KM = { ArrowUp: 'forward', w: 'forward', ArrowDown: 'backward', s: 'backward', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
      document.addEventListener('keydown', (e) => {
        if (S.view !== 'robot' || e.repeat || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) return;
        const p = $('#rbPad'); if (!p) return;
        if (e.key === ' ') { e.preventDefault(); sendCmd('/stop'); return; }   // space always stops, even while locked
        if (p.classList.contains('lock')) return;
        const m = KM[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!m) return;
        e.preventDefault(); const b = p.querySelector(`[data-drive=${m}]`); if (b) b.classList.add('on'); S._rbKey = m; sendCmd('/' + m);
      });
      document.addEventListener('keyup', (e) => {
        if (S.view !== 'robot' || !S._rbKey) return;
        const m = KM[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!m || m !== S._rbKey) return;
        S._rbKey = null; document.querySelectorAll('#rbPad .on').forEach((b) => b.classList.remove('on')); sendCmd('/stop');
      });
      const safe = () => { if (S._rbKey || S._rbHeld) { S._rbKey = null; S._rbHeld = false; if (S.view === 'robot') { sendCmd('/stop'); document.querySelectorAll('#rbPad .on').forEach((b) => b.classList.remove('on')); } } };
      window.addEventListener('blur', safe); document.addEventListener('visibilitychange', () => { if (document.hidden) safe(); });
    }
  }

  /* ------------------------------------------------------------ page */
  function render() {
    const ip = active();
    $('#main').innerHTML = `<section class="rb-head ah-rise"><div><span class="ah-pill"><i></i> Field robot</span>
        <h2>Robot control</h2><p class="muted">Drive the bot, read its sensors and run a self-driving patrol from here. Spraying is always your own decision.</p></div>
        <div class="rb-conn"><label for="rbIp">Bot IP address</label>
          <div class="rb-row"><input id="rbIp" inputmode="url" autocomplete="off" placeholder="e.g. 192.168.1.45" value="${esc(ip)}"><input id="rbName" class="rb-nameIn" autocomplete="off" placeholder="Name (optional)"><button class="btn primary" data-act="robot-connect">${ip ? 'Reconnect' : 'Connect'}</button>${ip ? '<button class="btn" data-act="robot-forget">Disconnect</button>' : ''}</div>
          <div id="rbLink" class="rb-link ${ip ? 'bad' : 'idle'}"><i></i><span>${ip ? 'Checking…' : 'Not connected'}</span></div></div></section>
      ${secure() ? `<div class="banner warn">This page is opened over HTTPS, so the browser blocks the bot (it only speaks plain HTTP). Open AgriConnect with <b>http://</b> on the same Wi-Fi as the bot to control it.</div>` : ''}
      <section class="card rb-saved"><h3>My bots</h3><table class="rb-tab rb-bots"><thead><tr><th>Name</th><th>IP address</th><th>Status</th><th></th></tr></thead><tbody id="rbBots"></tbody></table></section>
      ${ip ? '' : `<div class="card rb-help"><h3>Connect your bot</h3><ol>
          <li>Power on the bot with the USB cable connected. Open the Arduino Serial Monitor (115200) and note the line <b>IP Address: 192.168.x.x</b>.</li>
          <li>Make sure this computer or phone is on the <b>same Wi-Fi</b> as the bot (a phone hotspot is the safest at a venue).</li>
          <li>Type the IP above and press <b>Connect</b>. The controls and sensor readings appear below.</li></ol></div>`}
      <div class="rb-grid ${ip ? '' : 'rb-off'}">
        <div class="rb-col">
          <section class="card rb-pane"><h3>Live sensors</h3><div id="rbSens" class="rb-sens"><p class="muted small" style="grid-column:1/-1">Waiting for the bot…</p></div></section>
          <section class="card rb-pane"><h3>Drive</h3>
            <p class="muted small">Press and hold to move; letting go stops the bot. Keyboard: arrow keys or W A S D, space to stop.</p>
            <div id="rbPad" class="rb-pad">
              <button data-drive="forward" class="u" aria-label="Forward">▲</button>
              <button data-drive="left" class="l" aria-label="Left">◀</button>
              <button data-drive="stop" class="s" aria-label="Stop">■</button>
              <button data-drive="right" class="r" aria-label="Right">▶</button>
              <button data-drive="backward" class="d" aria-label="Backward">▼</button></div>
            <label class="rb-speed">Speed <b id="rbSpeedV">78%</b><input id="rbSpeed" type="range" min="30" max="100" step="1" value="78"></label>
            <p id="rbLockMsg" class="rb-msg" hidden>Auto patrol is running, so manual driving is locked. Use <b>Stop now</b> to end it.</p>
</section>
          <section class="card rb-pane"><h3>Soil probe servo · pin 14</h3>
            <p class="muted small">The soil reading only works while the probe is inserted (servo at 120° or more).</p>
            <label class="rb-speed">Angle <b id="rbServoV">90°</b><input id="rbServo" type="range" min="0" max="180" step="1" value="90"></label>
            <div class="rb-spray"><button class="btn primary" data-act="robot-servo" data-v="120">Insert probe (120°)</button><button class="btn" data-act="robot-servo" data-v="90">Lift probe (90°)</button><button class="btn" data-act="robot-servo" data-v="0">0°</button><button class="btn" data-act="robot-servo" data-v="180">180°</button></div></section></div>
        <div class="rb-col">
          <section class="card rb-pane"><h3>Bot status</h3><div id="rbInfo" class="rb-info"><p class="muted small">Waiting for the bot…</p></div></section>
          <section class="card rb-pane"><h3>Automatic irrigation</h3><div id="rbIrr"><p class="muted small">Waiting for the bot…</p></div></section>
          <section class="card rb-pane"><h3>All bot values</h3><div id="rbAll"><p class="muted small">Waiting for the bot…</p></div></section>
          <section class="card rb-pane"><h3>Spray control</h3>
            <p class="muted small">Check the leaves first. Spray only what the crop needs and follow the product label. Each button runs the bot's spray sequence for the time shown.</p>
            <div class="rb-spray"><button class="btn sp-n" data-act="robot-spray" data-v="spray_normal">Normal<small>2 sec</small></button><button class="btn sp-m" data-act="robot-spray" data-v="spray_moderate">Moderate<small>4 sec</small></button><button class="btn sp-h" data-act="robot-spray" data-v="spray_high">High<small>6 sec</small></button><button class="btn danger" data-act="robot-spray" data-v="spray_stop">Stop spray</button></div>
            <p id="rbSprayLock" class="rb-msg" hidden>Spraying is disabled while the patrol is running.</p></section>
          <section class="card rb-pane" id="rbPatrolCard" hidden><h3>Auto patrol</h3>
            <p class="muted small">The bot drives a short leg, stops, reads soil moisture, then repeats. It never sprays by itself and stops on a gas alarm or if you take manual control.</p>
            <div class="rb-form"><label>Stops<input id="rbStops" type="number" min="1" max="10" value="5"></label>
              <label>Drive time per leg (ms)<input id="rbDrive" type="number" min="500" max="6000" step="100" value="2000"></label></div>
            <label class="rb-chk"><input id="rbBack" type="checkbox"> Drive back to the start at the end</label>
            <label class="rb-chk"><input id="rbClear" type="checkbox"> The path ahead is clear and the bot is on the ground</label>
            <div class="rb-btns"><button class="btn primary" data-act="robot-start">▶ Start patrol</button><button class="btn danger" data-act="robot-stop">■ Stop now</button></div>
            <div id="rbStatus" class="rb-status"><p class="muted small">Waiting for the bot…</p></div></section>
          <section class="card rb-pane"><details class="rb-det" id="rbOwn"><summary>Open the bot's own control page <a class="rb-ext" href="${esc(base() || '#')}" target="_blank" rel="noopener">new tab ↗</a></summary>
            <div id="rbFrame" class="rb-frame"><div class="rb-empty">Waiting for the bot…<small>The bot's own page loads here once it is connected.</small></div></div></details></section></div></div>`;
    wirePad(); renderBots();
    const own = $('#rbOwn'); if (own) own.addEventListener('toggle', () => { if (own.open) setLink(!!document.querySelector('#rbLink.ok')); });
    const inp = $('#rbIp'); if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ACT['robot-connect'](); });
  }

  V.robot = async () => {
    frameLoaded = ''; sensorOk = 0; infoOk = false;
    render();
    if (base() && !secure()) startPolling(); else clearInterval(S._rbTimer);
  };

  /* ------------------------------------------------------------ actions */
  ACT['robot-connect'] = () => {
    const ip = clean(($('#rbIp') || {}).value);
    if (!ip || !valid(ip)) { toast('Enter the bot IP address, for example 192.168.1.45', 'warn'); return; }
    upsert(ip, (($('#rbName') || {}).value || '').trim());
    ls.set(KEY, ip); V.robot();
  };
  ACT['robot-forget'] = () => { ls.set(KEY, ''); clearInterval(S._rbTimer); V.robot(); };
  ACT['robot-use'] = (el) => { if (valid(el.dataset.v)) { ls.set(KEY, el.dataset.v); V.robot(); } };
  ACT['robot-remove'] = (el) => {
    setList(getList().filter((b) => b.ip !== el.dataset.v));
    if (active() === el.dataset.v) { ls.set(KEY, ''); clearInterval(S._rbTimer); }
    V.robot();
  };
  ACT['robot-servo'] = (el) => {
    const a = el.dataset.v; const sl = $('#rbServo'); if (sl) { sl.value = a; $('#rbServoV').textContent = a + '°'; } sendCmd('/servo?angle=' + a);
    if (el.dataset.toast) toast(a >= 120 ? 'Probe moving down…' : 'Probe moving up…', 'ok');
  };
  // the bot's spray sequence runs for several seconds before it answers, so wait longer than for a drive command
  ACT['robot-spray'] = (el) => {
    if (!base()) { toast('Connect to the bot first.', 'warn'); return; }
    sendCmd('/' + el.dataset.v, 9000);
    toast(el.dataset.v === 'spray_stop' ? 'Spray stopped' : 'Spray command sent', 'ok');
  };

  ACT['robot-start'] = async () => {
    if (!base()) { toast('Connect to the bot first.', 'warn'); return; }
    if (secure()) { toast('Open AgriConnect over http:// to control the bot.', 'warn'); return; }
    if (!($('#rbClear') || {}).checked) { toast('Tick the box to confirm the path is clear first.', 'warn'); return; }
    const stops = Math.min(10, Math.max(1, parseInt($('#rbStops').value, 10) || 5));
    const drive = Math.min(6000, Math.max(500, parseInt($('#rbDrive').value, 10) || 2000));
    try {
      const d = await get(`/auto_start?stops=${stops}&drive=${drive}&back=${$('#rbBack').checked ? 1 : 0}`, 4000).then((r) => r.json());
      if (d.ok) { toast('Patrol started', 'ok'); poll(); } else toast(d.error || 'The bot refused to start', 'warn');
    } catch (_) { toast('The bot did not answer. Is it online and running smart_agri_robot_web2.ino?', 'err'); }
  };

  ACT['robot-stop'] = async () => {
    if (!base()) return;
    let done = false;
    try { const r = await get('/auto_stop', 2500); done = r.ok; } catch (_) {}
    // fallback: the original /stop route halts the motors even without the patrol code
    if (!done) { try { await get('/stop', 2500, { mode: 'no-cors' }); done = true; } catch (_) {} }
    toast(done ? 'Stop sent' : 'Could not reach the bot. Use its power switch if it is moving.', done ? 'ok' : 'err');
    poll();
  };
})();
