// ===== THRESHOLDS (estado + UI de Config) =====
const Thresholds = (() => {
  const KEY = 'thresholds';
  const DEFAULTS = { tempMax: 30, humMin: 30, luxMin: 200 };

  function get() {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { ...DEFAULTS, ...saved };
  }
  function set(partial) {
    const next = { ...get(), ...partial };
    ['tempMax','humMin','luxMin'].forEach(k => {
      if (typeof next[k] !== 'number' || Number.isNaN(next[k])) {
        throw new Error(`Valor inválido para ${k}`);
      }
    });
    localStorage.setItem(KEY, JSON.stringify(next));
    return next;
  }
  function reset() { localStorage.removeItem(KEY); }

  // -------- Auto por planta (persistencia + sugeridos) --------
  const AUTO_KEY  = 'autoByPlant';
  const PLANT_KEY = 'plantName';
  function getAutoByPlant(){ return localStorage.getItem(AUTO_KEY) === '1'; }
  function setAutoByPlant(v){ localStorage.setItem(AUTO_KEY, v ? '1' : '0'); }
  function getPlantName(){ return localStorage.getItem(PLANT_KEY) || ''; }
  function setPlantName(name){ localStorage.setItem(PLANT_KEY, String(name||'').trim()); }
  function clearPlantName(){ localStorage.removeItem(PLANT_KEY); }

  // Backend opcional (apagado por ahora)
  const USE_BACKEND = false;
  const API_BASE = '';

  const PRESETS = {
    'albahaca': { tempMax: 30, humMin: 55, luxMin: 15000 },
    'tomate'  : { tempMax: 28, humMin: 60, luxMin: 18000 },
    'menta'   : { tempMax: 26, humMin: 65, luxMin: 12000 },
  };
  const norm = s => String(s||'').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').trim();

  async function suggestThresholds(plantName){
    const name = String(plantName||'').trim();
    if (!name) return null;

    if (USE_BACKEND && API_BASE) {
      try {
        const url = `${API_BASE}/api/plants/thresholds?name=${encodeURIComponent(name)}`;
        const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
        if (res.ok) {
          const data = await res.json(); // { tempMax, humMin, luxMin }
          if ([data?.tempMax, data?.humMin, data?.luxMin].every(v => typeof v === 'number')) return data;
        }
      } catch {}
    }
    return PRESETS[norm(name)] || null;
  }

  // -------- UI de Config (solo wiring) --------
  const UI = {
    init() {
      const msg = document.getElementById("msg-config");
      const inTemp = document.getElementById("in-tempMax");
      const inHum  = document.getElementById("in-humMin");
      const inLux  = document.getElementById("in-luxMin");
      const chk    = document.getElementById("chk-auto-plant");
      const plant  = document.getElementById("in-plantName");
      const btnApply = document.getElementById("btn-apply-suggested");
      const btnSave  = document.getElementById("btn-save-thresholds");
      const btnReset = document.getElementById("btn-reset-thresholds");

      const toggleManual = (enabled) => {
        [inTemp,inHum,inLux].forEach(el => el && (el.disabled = !enabled));
      };

      const fill = () => {
        const th = get();
        if (inTemp) inTemp.value = th.tempMax;
        if (inHum)  inHum.value  = th.humMin;
        if (inLux)  inLux.value  = th.luxMin;

        if (chk)   chk.checked = getAutoByPlant();
        if (plant) plant.value = getPlantName();
        toggleManual(!getAutoByPlant());
      };
      fill();

      chk?.addEventListener('change', async () => {
        setAutoByPlant(chk.checked);
        toggleManual(!chk.checked);
        if (chk.checked && plant?.value) {
          msg.innerText = "Cargando sugeridos…";
          const sug = await suggestThresholds(plant.value);
          if (sug) { inTemp.value = sug.tempMax; inHum.value = sug.humMin; inLux.value = sug.luxMin; msg.innerText = "Sugeridos aplicados (sin guardar)."; }
          else msg.innerText = "No hay sugeridos para esa planta.";
        } else msg.innerText = "";
      });

      btnApply?.addEventListener('click', async () => {
        const name = plant?.value || '';
        setPlantName(name);
        msg.innerText = "Cargando sugeridos…";
        const sug = await suggestThresholds(name);
        if (sug) { inTemp.value = sug.tempMax; inHum.value = sug.humMin; inLux.value = sug.luxMin; msg.innerText = "Sugeridos aplicados (sin guardar)."; }
        else msg.innerText = "No hay sugeridos para esa planta.";
      });

      btnSave?.addEventListener('click', () => {
        try {
          setPlantName(plant?.value || '');
          set({
            tempMax: Number(inTemp.value),
            humMin:  Number(inHum.value),
            luxMin:  Number(inLux.value),
          });
          msg.innerText = "Guardado ✔";
          document.dispatchEvent(new CustomEvent('thresholds:changed', { detail: get() }));
        } catch (e) { msg.innerText = e.message || "Error al guardar"; }
      });

      btnReset?.addEventListener('click', () => {
        reset(); clearPlantName(); setAutoByPlant(false);
        fill();
        msg.innerText = "Valores por defecto";
        document.dispatchEvent(new CustomEvent('thresholds:changed', { detail: get() }));
      });
    }
  };

  return {
    getThresholds: get, setThresholds: set, resetThresholds: reset,
    getAutoByPlant, setAutoByPlant, getPlantName, setPlantName, clearPlantName,
    suggestThresholds,
    UI, // Thresholds.UI.init()
  };
})();
