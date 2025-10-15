// ===== MAIN (sólo arranque + router + glue pequeño) =====
let uiThresholds = Thresholds.getThresholds();

function formatTime(ms){ return new Date(ms).toLocaleTimeString(); }

// --- Dashboard mínimo (pinta tarjetas y hora) ---
const DashboardUI = {
  paint(reading){
    document.getElementById("card-temp-value").innerText = `${Number(reading.temp ?? NaN).toFixed(0)}°C`;
    document.getElementById("card-hum-value").innerText  = `${Number(reading.hum  ?? NaN).toFixed(0)}%`;
    const soil = document.getElementById("card-humsoil-value");
    if (soil && reading.humSoil != null) soil.innerText = `${Number(reading.humSoil).toFixed(0)}%`;

    document.getElementById("last-ts").innerText = formatTime(reading.ts);

    const humCard = document.getElementById("card-hum-card");
    if (humCard) {
      if (reading.hum < uiThresholds.humMin) humCard.classList.add("alert");
      else humCard.classList.remove("alert");
    }
  }
};

// --- Router + Topbar ---
function updateTopbarForView(name) {
  const back = document.getElementById('btn-back');
  const menu = document.getElementById('btn-menu');
  const title = document.getElementById('topbar-title');
  const titles = { dashboard:'Invernadero', actuators:'Actuadores', history:'Historial', config:'Config', sim:'Simulación' };
  const plant = Thresholds.getPlantName?.() || '';
  title.textContent = (name === 'dashboard' && plant) ? `Invernadero · ${plant}` : (titles[name] || 'Invernadero');

  if (name === 'dashboard') { back.classList.add('hidden'); menu.classList.remove('hidden'); }
  else { back.classList.remove('hidden'); menu.classList.add('hidden'); }
}
function setActiveTab(name) {
  const ids = { dashboard:"tab-dashboard", actuators:"tab-actuators", history:"tab-history", config:"tab-config" };
  Object.values(ids).forEach(id => document.getElementById(id)?.classList.remove("active"));
  document.getElementById(ids[name])?.classList.add("active");
}
function showView(name) {
  ["dashboard","actuators","history","config","sim"].forEach(v => {
    const el = document.getElementById(`view-${v}`); if (el) el.classList.toggle("hidden", v !== name);
  });
  if (name === "history") HistoryUI.renderHistory72h();
  if (name === "actuators") ActuatorsUI.renderWaterLevel();
  setActiveTab(name);
  updateTopbarForView(name);
}
function initRouter() {
  const go = () => {
    if (!location.hash) { location.replace('#dashboard'); return; }
    showView(location.hash.slice(1));
  };
  window.addEventListener("hashchange", go);
  go();
}
function initMenu() {
  const btn = document.getElementById('btn-menu');
  const drawer = document.getElementById('nav-drawer');
  const backdrop = document.getElementById('menu-backdrop');
  if (!btn || !drawer || !backdrop) return;
  const open  = () => { 
    drawer.classList.add('open');  
    backdrop.classList.remove('hidden');
    btn.setAttribute('aria-expanded','true'); 
  };
  const close = () => { drawer.classList.remove('open'); backdrop.classList.add('hidden');   btn.setAttribute('aria-expanded','false'); };
  btn.addEventListener('click', () => drawer.classList.contains('open') ? close() : open());
  backdrop.addEventListener('click', close);
  drawer.querySelectorAll('a').forEach(a => a.addEventListener('click', close));
  window.addEventListener('hashchange', close);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}
function initBackButton() {
  const back = document.getElementById('btn-back');
  back?.addEventListener('click', () => { if (history.length > 1) history.back(); else location.hash = '#dashboard'; });
}

// --- Lecturas de sensores ---
function onReading(reading) {
  DashboardUI.paint(reading);
  History.pushReading(reading);
  HistoryUI.renderDashboard24h();
  if ((location.hash || '#dashboard').slice(1) === 'history') HistoryUI.renderHistory72h();

  Actuators.applyAuto(reading);
  ActuatorsUI.Alerts.computeAndRender(reading);
}
function initSensors(){ Sensors.subscribeReadings(onReading); }

// --- Responder cambios de umbrales (para repintar) ---
document.addEventListener('thresholds:changed', (e) => {
  uiThresholds = e.detail || Thresholds.getThresholds();
  const last = History.getLast(1)[0];
  if (last) { DashboardUI.paint(last); ActuatorsUI.Alerts.computeAndRender(last); }
});

// --- Ajuste de altura móvil ---
function setVhUnit(){ const vh = window.innerHeight * 0.01; document.documentElement.style.setProperty('--vh', `${vh}px`); }
window.addEventListener('resize', setVhUnit);

// ===== Arranque =====
function initApp() {
  setVhUnit();
  initRouter();
  initMenu();
  initBackButton();

  Thresholds.UI.init();     // Config
  ActuatorsUI.init();       // Tiles, agua y alertas
  HistoryUI.init();         // Gráficas 72h
  SensorsSim.init();        // Botones de simulación (opcional)
  initSensors();            // Suscripción a lecturas
}
document.addEventListener("DOMContentLoaded", initApp);
