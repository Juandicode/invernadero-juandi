// ===== SENSORS (suscripción + simulador) =====
const Sensors = (() => {
  let handler = null;
  function subscribeReadings(fn){ handler = fn; }
  // API para el simulador:
  function _emit(reading){ if (handler) handler(reading); }
  return { subscribeReadings, _emit };
})();

// ===== Simulador local (para pruebas) =====
const SensorsSim = (() => {
  const rand = (n,m) => +(Math.random()*(m-n)+n).toFixed(1);
  const fakeReading = (i=0) => ({ temp: rand(18,35), hum: rand(25,70), lux: rand(200,900), ts: Date.now()+i*60000 });

  let timer = null;

  function init() {
    const b1 = document.getElementById("btn-sim-1");
    const b10= document.getElementById("btn-sim-10");
    const chk= document.getElementById("chk-sim-auto");

    chk.classList.

    b1 && (b1.onclick  = () => Sensors._emit(fakeReading()));
    b10&& (b10.onclick = () => { for (let i=0;i<10;i++) Sensors._emit(fakeReading(i)); });

    chk && (chk.onchange = (e) => {
      if (e.target.checked) timer = setInterval(() => Sensors._emit(fakeReading()), 3000);
      else { clearInterval(timer); timer = null; }
    });
  }

  return { init };
})();
