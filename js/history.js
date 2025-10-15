// ===== HISTORY (datos + export + charts) =====
const History = (() => {
  let rows = []; // { temp, hum, lux, humSoil?, ts }

  function pushReading(r){ rows.push(r); }
  function getLast(n){ return n ? rows.slice(-n) : rows.slice(); }
  function clearHistory(){ rows = []; }

  function exportCSV(){
    const header = "ts,temp,hum,lux,humSoil\n";
    const body = rows.map(r => [r.ts,r.temp,r.hum,r.lux,(r.humSoil ?? '')].join(",")).join("\n");
    return header + body;
  }
  function exportJSON(){ return JSON.stringify(rows, null, 2); }

  return { pushReading, getLast, clearHistory, exportCSV, exportJSON };
})();

// ===== Charts (24h en dashboard + 72h en historial) =====
const HistoryUI = (() => {
  function drawLineChart(canvasId, values, color) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;

    ctx.clearRect(0,0,w,h);
    if (!values?.length) return;

    const pad = 20, x0 = pad, y0 = h - pad, x1 = w - pad, y1 = pad;
    const plotW = x1-x0, plotH = y0-y1;
    const minV = Math.min(...values), maxV = Math.max(...values);
    const span = (maxV === minV) ? 1 : (maxV-minV);

    ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 1; ctx.beginPath();
    for (let i=0;i<=4;i++){ const y=y1+(plotH*i/4); ctx.moveTo(x0,y); ctx.lineTo(x1,y); }
    ctx.stroke();

    ctx.beginPath();
    values.forEach((v,i)=>{
      const x = x0 + (plotW*(i/((values.length-1)||1)));
      const y = y1 + plotH*(1-((v-minV)/span));
      i? ctx.lineTo(x,y) : ctx.moveTo(x,y);
    });
    ctx.lineWidth = 2; ctx.strokeStyle = color || "#2f6b31"; ctx.stroke();

    ctx.fillStyle = ctx.strokeStyle;
    values.forEach((v,i)=>{
      const x = x0 + (plotW*(i/((values.length-1)||1)));
      const y = y1 + plotH*(1-((v-minV)/span));
      ctx.beginPath(); ctx.arc(x,y,2,0,Math.PI*2); ctx.fill();
    });
  }

  function seriesHours(field, hours){
    const now = Date.now(), from = now - hours*3600*1000;
    const data = History.getLast().filter(r => r.ts >= from).sort((a,b)=>a.ts-b.ts);
    return data.map(r => Number(r[field])).filter(v => !Number.isNaN(v));
  }

  function renderDashboard24h() {
    const s = seriesHours('temp', 24);
    if (s.length) drawLineChart('chart-24h', s, '#2f6b31');
  }

  function renderHistory72h() {
    const t = seriesHours('temp', 72);
    const h = seriesHours('hum', 72);
    const hs= seriesHours('humSoil', 72);

    if (t.length)  drawLineChart('chart-temp-72h', t, '#d24b43');
    if (h.length)  drawLineChart('chart-hum-72h',  h, '#1f66e5');

    const note = document.getElementById('note-humsoil');
    if (hs.length) { drawLineChart('chart-humsoil-72h', hs, '#2f6b31'); note?.classList.add('hidden'); }
    else { const c = document.getElementById('chart-humsoil-72h'); c?.getContext('2d').clearRect(0,0,c.width,c.height); note?.classList.remove('hidden'); }
  }

  function init(){ renderHistory72h(); }

  return { init, renderDashboard24h, renderHistory72h };
})();
