/* ══════════════════════════════════════════════════════════════
   FraudGuard AI — Chart.js helpers
   ══════════════════════════════════════════════════════════════ */

Chart.defaults.color           = '#94a3b8';
Chart.defaults.borderColor     = 'rgba(56,120,220,0.12)';
Chart.defaults.font.family     = "'Inter', system-ui, sans-serif";

// Registry: keyed by canvas id so we can destroy before re-creating
const _charts = {};

function _destroy(id) {
  if (_charts[id]) { _charts[id].destroy(); delete _charts[id]; }
}

/* ── Gauge (doughnut) ────────────────────────────────────────── */
function createGauge(canvasId, probability) {
  _destroy(canvasId);
  const el = document.getElementById(canvasId);
  if (!el) return;

  const pct     = Math.max(0, Math.min(100, probability));
  const rest    = 100 - pct;
  const isFraud = pct >= 50;

  const fillColor = isFraud
    ? `rgba(239,68,68,${0.6 + pct / 250})`
    : `rgba(16,185,129,${0.55 + (100 - pct) / 250})`;

  _charts[canvasId] = new Chart(el, {
    type: 'doughnut',
    data: {
      datasets: [{
        data: [pct, rest],
        backgroundColor: [fillColor, 'rgba(255,255,255,0.05)'],
        borderWidth: 0,
        hoverOffset: 0,
      }]
    },
    options: {
      responsive: false,
      cutout: '72%',
      rotation: -110,
      circumference: 220,
      animation: { duration: 800, easing: 'easeInOutQuart' },
      plugins: { legend: { display: false }, tooltip: { enabled: false } }
    }
  });
}

/* ── Class distribution doughnut ─────────────────────────────── */
function createClassDist(canvasId, legitimate, fraud) {
  _destroy(canvasId);
  const el = document.getElementById(canvasId);
  if (!el) return;

  _charts[canvasId] = new Chart(el, {
    type: 'doughnut',
    data: {
      labels: ['Legitimate', 'Fraud'],
      datasets: [{
        data: [legitimate, fraud],
        backgroundColor: ['rgba(16,185,129,0.75)', 'rgba(239,68,68,0.75)'],
        borderColor:     ['rgba(16,185,129,0.4)',  'rgba(239,68,68,0.4)'],
        borderWidth: 1,
        hoverOffset: 8,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '60%',
      animation: { duration: 900 },
      plugins: {
        legend: {
          position: 'bottom',
          labels: { padding: 16, font: { size: 12 }, usePointStyle: true }
        },
        tooltip: {
          callbacks: {
            label: ctx => {
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const pct   = ((ctx.parsed / total) * 100).toFixed(3);
              return ` ${ctx.label}: ${ctx.parsed.toLocaleString()} (${pct}%)`;
            }
          }
        }
      }
    }
  });
}

/* ── Feature importance horizontal bar ───────────────────────── */
function createFeatImportance(canvasId, featMap) {
  _destroy(canvasId);
  const el = document.getElementById(canvasId);
  if (!el) return;

  const entries = Object.entries(featMap).sort((a, b) => b[1] - a[1]);
  const labels  = entries.map(e => e[0]);
  const values  = entries.map(e => parseFloat((e[1] * 100).toFixed(3)));

  const maxVal  = Math.max(...values);
  const bgColors = values.map(v => {
    const t = v / maxVal;
    const r = Math.round(59  + (139 - 59)  * (1 - t));
    const g = Math.round(130 + (92  - 130) * (1 - t));
    const b = Math.round(246 + (246 - 246) * (1 - t));
    return `rgba(${r},${g},${b},0.75)`;
  });

  _charts[canvasId] = new Chart(el, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Importance (%)',
        data: values,
        backgroundColor: bgColors,
        borderColor:     bgColors.map(c => c.replace('0.75', '1')),
        borderWidth: 1,
        borderRadius: 4,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 900, delay: ctx => ctx.dataIndex * 40 },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: { label: ctx => ` ${ctx.parsed.x.toFixed(3)}%` }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: { font: { size: 11 } }
        },
        y: {
          grid: { display: false },
          ticks: { font: { family: "'JetBrains Mono', monospace", size: 11 } }
        }
      }
    }
  });
}
