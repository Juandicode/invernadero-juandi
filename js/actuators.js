// ===== ACTUATORS (estado + UI + alertas + agua) =====
const Actuators = (() => {
  let state = {
    bomba:       { on:false, mode:'manual' },
    ventilador:  { on:false, mode:'manual' },
    luces:       { on:false, mode:'manual' },
  };
  const subs = new Set();

  function getActuators(){ return state; }
  function setActuator(name, patch) {
    state = { ...state, [name]: { ...state[name], ...patch } };
    subs.forEach(fn => fn(state));
  }
  function subscribeActuators(fn){ subs.add(fn); return () => subs.delete(fn); }

  // Auto básico (ejemplo): se activa riego si hum < humMin
  function applyAuto(reading) {
    const th = Thresholds.getThresholds();
    if (state.bomba.mode === 'auto') {
      const should = reading.hum < th.humMin;
      if (!!state.bomba.on !== should) setActuator('bomba', { on: should });
    }
    if (state.ventilador.mode === 'auto') {
      const should = reading.temp > th.tempMax;
      if (!!state.ventilador.on !== should) setActuator('ventilador', { on: should });
    }
    if (state.luces.mode === 'auto') {
      const should = reading.lux < th.luxMin;
      if (!!state.luces.on !== should) setActuator('luces', { on: should });
    }
  }

  return { getActuators, setActuator, subscribeActuators, applyAuto };
})();

// ===== UI Actuadores + Agua + Alertas =====
const ActuatorsUI = (() => {
  let lastIrrigationAt = null;
  let prev = { bombaOn:false };
  let waterPct = 62;

  // ---- helpers ----
  const timeAgo = (ts) => {
    if (!ts) return '—';
    const s = Math.max(0, Math.floor((Date.now()-ts)/1000));
    if (s < 60) return `hace ${s}s`;
    const m = Math.floor(s/60); if (m < 60) return `hace ${m} min`;
    const h = Math.floor(m/60); return `hace ${h} h`;
  };

  // ---- render tiles ----
  function render(state) {
    const s = state || {};
    const lucesOn = !!s.luces?.on;
    const ventOn  = !!s.ventilador?.on;
    const bombaOn = !!s.bomba?.on;

    document.getElementById('tile-luces')?.classList.toggle('active', lucesOn);
    document.getElementById('tile-ventilador')?.classList.toggle('active', ventOn);
    document.getElementById('tile-bomba')?.classList.toggle('active', bombaOn);

    if (!prev.bombaOn && bombaOn) lastIrrigationAt = Date.now();
    prev = { bombaOn };
  }

  function bindEvents() {
    [
      { id:'tile-luces',      key:'luces' },
      { id:'tile-ventilador', key:'ventilador' },
      { id:'tile-bomba',      key:'bomba' },
    ].forEach(t => {
      document.getElementById(t.id)?.addEventListener('click', () => {
        const cur = !!Actuators.getActuators()[t.key]?.on;
        Actuators.setActuator(t.key, { on: !cur });
      });
    });

    document.getElementById('btn-stop-all')?.addEventListener('click', () => {
      ['luces','ventilador','bomba'].forEach(k => Actuators.setActuator(k, { on:false }));
    });
  }

  // ---- agua ----
  function renderWaterLevel(level = 62, label = 'Tanque medio') {
    const pct = Math.max(0, Math.min(100, Number(level)||0));
    waterPct = pct;
    document.getElementById('water-bar').style.width = pct + '%';
    document.getElementById('water-percent').textContent = pct + '%';
    document.getElementById('water-label').textContent = label || '';
  }
  // API pública para backend
  window.setWaterLevel = (pct, label) => {
    renderWaterLevel(pct, label);
    const last = History.getLast(1)[0];
    if (last) Alerts.computeAndRender(last);
  };

  // ---- alertas ----
  const Alerts = (() => {
    function show({pill, message, bullets}) {
      const wrap = document.getElementById('alert-container');
      document.getElementById('alert-pill').textContent = pill || 'Alerta';
      document.getElementById('alert-message').textContent = message || '';
      const ul = document.getElementById('alert-bullets');
      ul.innerHTML = (bullets||[]).map(t => `<li>${t}</li>`).join('');
      wrap.classList.remove('hidden');
    }
    function hide(){ document.getElementById('alert-container').classList.add('hidden'); }

    function evalStatus(reading) {
      const th = Thresholds.getThresholds();
      return {
        water: (waterPct <= 5) ? 'critical' : (waterPct <= 15 ? 'low' : 'ok'),
        temp : (reading.temp > th.tempMax) ? 'high' : 'ok',
        hum  : (reading.hum  < th.humMin)  ? 'low'  : 'ok',
        lux  : (reading.lux  < th.luxMin)  ? 'low'  : 'ok',
      };
    }

    function computeAndRender(reading) {
      const s = evalStatus(reading);
      if (s.water === 'critical') {
        const bombaOn = !!Actuators.getActuators().bomba?.on;
        show({
          pill:'Depósito sin agua',
          message:'El tanque está al 0–5%. Revisa el depósito.',
          bullets:[
            `Nivel actual: ${waterPct}%`,
            `Bomba: ${bombaOn ? 'encendida' : 'detenida'} (protección)`,
            `Último riego: ${timeAgo(lastIrrigationAt)}`
          ]
        }); return;
      }
      if (s.temp === 'high') {
        show({
          pill:'Temperatura alta',
          message:`La temperatura superó el máximo (${Thresholds.getThresholds().tempMax}°C).`,
          bullets:[
            `Actual: ${reading.temp}°C`,
            `Humedad: ${s.hum==='ok' ? 'OK' : 'baja'} (${reading.hum}%)`,
            `Luz: ${s.lux==='ok' ? 'OK' : 'baja'} (${reading.lux} lx)`
          ]
        }); return;
      }
      if (s.hum === 'low') {
        show({
          pill:'Humedad baja',
          message:`La humedad está por debajo del mínimo (${Thresholds.getThresholds().humMin}%).`,
          bullets:[
            `Actual: ${reading.hum}%`,
            `Temperatura: ${s.temp==='ok' ? 'OK' : 'alta'} (${reading.temp}°C)`,
            `Luz: ${s.lux==='ok' ? 'OK' : 'baja'} (${reading.lux} lx)`
          ]
        }); return;
      }
      if (s.lux === 'low') {
        show({
          pill:'Luz insuficiente',
          message:`La luz está por debajo del mínimo (${Thresholds.getThresholds().luxMin} lx).`,
          bullets:[
            `Actual: ${reading.lux} lx`,
            `Temperatura: ${s.temp==='ok' ? 'OK' : 'alta'} (${reading.temp}°C)`,
            `Humedad: ${s.hum==='ok' ? 'OK' : 'baja'} (${reading.hum}%)`
          ]
        }); return;
      }
      hide();
    }

    function init() {
      document.getElementById('btn-alert-actions')?.addEventListener('click', () => { location.hash = '#actuators'; });
      document.getElementById('btn-alert-close')?.addEventListener('click', hide);
    }

    return { init, computeAndRender, hide };
  })();

  function init() {
    render(Actuators.getActuators());
    Actuators.subscribeActuators(render);
    bindEvents();
    Alerts.init();
    renderWaterLevel(62, 'Tanque medio');
  }

  return { init, render, Alerts, renderWaterLevel };
})();
