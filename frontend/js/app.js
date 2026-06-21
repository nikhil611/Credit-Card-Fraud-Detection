/* ══════════════════════════════════════════════════════════════
   FraudGuard AI — Main Application
   ══════════════════════════════════════════════════════════════ */

const API = '';  // same-origin when served by Flask

// ── App state ───────────────────────────────────────────────────
const state = {
  currentPage:  'dashboard',
  modelReady:   false,
  metrics:      null,
  sessionTotal: 0,
  sessionFraud: 0,
  vOpen:        false,
  dashGaugeChart: null,
};

// ── Bootstrap ────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  buildVGrid();
  await checkStatus();
  await loadMetrics();
  refreshFeed();
});

// ── Status ───────────────────────────────────────────────────────
async function checkStatus() {
  try {
    const r = await fetch(`${API}/api/status`);
    const d = await r.json();
    state.modelReady = d.model_loaded;
    const dot = document.getElementById('statusDot');
    const val = document.getElementById('statusVal');
    if (d.model_loaded) {
      dot.className = 'status-dot ready';
      val.textContent = 'Ready';
    } else {
      dot.className = 'status-dot error';
      val.textContent = 'Not trained';
      document.getElementById('setupBanner').style.display = 'block';
    }
  } catch {
    document.getElementById('statusVal').textContent = 'Offline';
    document.getElementById('setupBanner').style.display = 'block';
  }
}

// ── Load metrics from API ────────────────────────────────────────
async function loadMetrics() {
  try {
    const r = await fetch(`${API}/api/metrics`);
    if (!r.ok) return;
    state.metrics = await r.json();
    applyMetricsToUI();
  } catch {}
}

function applyMetricsToUI() {
  const m = state.metrics;
  if (!m) return;
  const p = m.performance || {};

  // KPI cards
  setText('kpiAccuracy', p.test_accuracy != null ? p.test_accuracy + '%' : '—');
  setText('kpiF1',       p.f1_score      != null ? p.f1_score      + '%' : '—');
}

// ── Navigation ───────────────────────────────────────────────────
function navigate(page) {
  document.querySelectorAll('.page').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));

  const pageEl = document.getElementById(`page-${page}`);
  if (pageEl) pageEl.classList.add('active');

  const navEl = document.querySelector(`[data-page="${page}"]`);
  if (navEl) navEl.classList.add('active');

  const titles = { dashboard: 'Dashboard', analyzer: 'Analyze Transaction', performance: 'Model Performance', insights: 'Data Insights' };
  setText('pageTitle', titles[page] || page);

  state.currentPage = page;

  if (page === 'performance') renderPerformancePage();
  if (page === 'insights')    renderInsightsPage();
}

// ── Refresh ──────────────────────────────────────────────────────
async function refreshData() {
  await checkStatus();
  await loadMetrics();
  refreshFeed();
  toast('Data refreshed', 'info');
}

// ── Demo transaction ─────────────────────────────────────────────
async function runDemo() {
  if (!state.modelReady) { toast('Model not ready — run python start.py first', 'error'); return; }
  showLoading('Running demo transaction…');
  try {
    const r = await fetch(`${API}/api/demo`);
    if (!r.ok) throw new Error('API error');
    const result = await r.json();
    onTransactionResult(result);
    toast(
      result.status === 'FRAUD'
        ? `Fraud detected! ${result.fraud_probability}% probability`
        : `Legitimate transaction — ${result.legitimate_probability}% confidence`,
      result.status === 'FRAUD' ? 'warning' : 'success'
    );
  } catch (e) {
    toast('Demo failed: ' + e.message, 'error');
  } finally {
    hideLoading();
  }
}

// ── Submit custom transaction ─────────────────────────────────────
async function submitTransaction(e) {
  e.preventDefault();
  if (!state.modelReady) { toast('Model not ready', 'error'); return; }

  const fd   = new FormData(e.target);
  const data = {};
  fd.forEach((v, k) => { data[k] = parseFloat(v) || 0; });

  showLoading('Analyzing transaction…');
  try {
    const r = await fetch(`${API}/api/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!r.ok) throw new Error('API error');
    const result = await r.json();
    onTransactionResult(result);
    renderAnalyzerResult(result);
    toast(
      result.status === 'FRAUD' ? 'FRAUD DETECTED' : 'Transaction appears legitimate',
      result.status === 'FRAUD' ? 'warning' : 'success'
    );
  } catch (err) {
    toast('Analysis failed: ' + err.message, 'error');
  } finally {
    hideLoading();
  }
}

// ── Central result handler ───────────────────────────────────────
function onTransactionResult(result) {
  state.sessionTotal++;
  if (result.prediction === 1) state.sessionFraud++;
  setText('kpiTotal', state.sessionTotal);
  setText('kpiFraud', state.sessionFraud);
  updateDashGauge(result);
  prependFeedItem(result);
}

// ── Dashboard gauge ──────────────────────────────────────────────
function updateDashGauge(result) {
  const pct = result.fraud_probability;
  createGauge('dashGauge', pct);
  setText('dashGaugePct', pct + '%');

  const badgeWrap = document.getElementById('dashResultBadge');
  badgeWrap.innerHTML = `<span class="badge ${result.prediction === 1 ? 'fraud' : 'legit'}">${result.status}</span>`;
}

// ── Feed ─────────────────────────────────────────────────────────
function prependFeedItem(result) {
  const empty = document.getElementById('feedEmpty');
  if (empty) empty.style.display = 'none';

  const feed  = document.getElementById('txFeed');
  const item  = document.createElement('div');
  const isFraud = result.prediction === 1;
  item.className = `tx-item ${isFraud ? 'fraud' : 'legit'}`;

  const ts = new Date(result.timestamp).toLocaleTimeString();

  item.innerHTML = `
    <span class="tx-badge ${isFraud ? 'fraud' : 'legit'}">${result.status}</span>
    <span class="tx-amount">$${result.amount.toFixed(2)}</span>
    <span class="tx-prob">${result.fraud_probability}%</span>
    <span class="tx-time">${ts}</span>
  `;

  if (result.demo) {
    const demo = document.createElement('span');
    demo.style.cssText = 'font-size:0.62rem;color:var(--txt3);';
    demo.textContent = 'demo';
    item.appendChild(demo);
  }

  feed.insertBefore(item, feed.firstChild);
  if (feed.children.length > 30) feed.removeChild(feed.lastChild);
}

async function refreshFeed() {
  try {
    const r = await fetch(`${API}/api/history?limit=20`);
    if (!r.ok) return;
    const items = await r.json();
    if (items.length === 0) return;
    const feed  = document.getElementById('txFeed');
    const empty = document.getElementById('feedEmpty');
    if (empty) empty.style.display = 'none';
    feed.innerHTML = '';
    items.forEach(item => prependFeedItem(item));
  } catch {}
}

async function clearSessionHistory() {
  try { await fetch(`${API}/api/history`, { method: 'DELETE' }); } catch {}
  state.sessionTotal = 0;
  state.sessionFraud = 0;
  setText('kpiTotal', 0);
  setText('kpiFraud', 0);
  const feed = document.getElementById('txFeed');
  feed.innerHTML = '';
  feed.innerHTML = `
    <div class="feed-empty" id="feedEmpty">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="40" height="40"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
      <p>No transactions yet</p>
      <button class="btn btn-primary btn-sm" onclick="runDemo()">Run Demo Analysis</button>
    </div>`;
}

// ── Analyzer result rendering ─────────────────────────────────────
function renderAnalyzerResult(result) {
  document.getElementById('resPH').style.display        = 'none';
  const content = document.getElementById('resContent');
  content.style.display = 'flex';

  const isFraud = result.prediction === 1;

  // Verdict
  document.getElementById('verdictStatus').textContent  = result.status;
  document.getElementById('verdictStatus').className    = 'verdict-status ' + (isFraud ? 'fraud' : 'legit');

  const iconWrap = document.getElementById('verdictIconWrap');
  iconWrap.className = 'verdict-icon-wrap ' + (isFraud ? 'fraud' : 'legit');
  iconWrap.innerHTML = isFraud
    ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="22" height="22"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`
    : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="22" height="22"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>`;

  // Gauge
  createGauge('resGauge', result.fraud_probability);
  const pctLabel = document.getElementById('resGaugePct');
  pctLabel.textContent = result.fraud_probability + '%';
  pctLabel.style.color = isFraud ? 'var(--red)' : 'var(--green)';

  // Prob bars
  setTimeout(() => {
    setText('legitPct', result.legitimate_probability + '%');
    setText('fraudPct', result.fraud_probability + '%');
    document.getElementById('legitFill').style.width = result.legitimate_probability + '%';
    document.getElementById('fraudFill').style.width = result.fraud_probability + '%';
  }, 50);

  // Details
  setText('dAmount', '$' + result.amount.toFixed(2));
  const riskEl = document.getElementById('dRisk');
  riskEl.textContent = result.risk_level;
  riskEl.className   = 'dv risk-' + result.risk_level.toLowerCase();
  setText('dConf',   result.confidence + '%');
  setText('dTime',   new Date(result.timestamp).toLocaleTimeString());

  // Show analyzer page
  if (state.currentPage !== 'analyzer') navigate('analyzer');
}

// ── Performance Page ──────────────────────────────────────────────
function renderPerformancePage() {
  const m = state.metrics;
  if (!m) {
    document.getElementById('perfKpiRow').innerHTML = '<div class="loading-placeholder">No metrics available — train the model first.</div>';
    return;
  }
  const p = m.performance;

  // KPI row
  const kpis = [
    { label: 'Test Accuracy',  value: p.test_accuracy  + '%', color: 'var(--green)',  sub: 'On held-out test set' },
    { label: 'Precision',      value: p.precision      + '%', color: 'var(--blue)',   sub: 'TP / (TP + FP)' },
    { label: 'Recall',         value: p.recall         + '%', color: 'var(--blue)',   sub: 'TP / (TP + FN)' },
    { label: 'F1 Score',       value: p.f1_score       + '%', color: 'var(--purple)', sub: 'Fraud class' },
    { label: 'CV F1 Mean',     value: p.cv_f1_mean     + '%', color: 'var(--amber)',  sub: `±${p.cv_f1_std}%  5-fold` },
  ];

  document.getElementById('perfKpiRow').innerHTML = kpis.map(k => `
    <div class="perf-kpi">
      <div class="perf-kpi-label">${k.label}</div>
      <div class="perf-kpi-value" style="color:${k.color}">${k.value}</div>
      <div class="perf-kpi-sub">${k.sub}</div>
    </div>
  `).join('');

  // Confusion matrix
  const cm = p.confusion_matrix;
  document.getElementById('cmWrap').innerHTML = `
    <div class="cm-labels-row" style="margin-left:72px;margin-bottom:6px;display:flex;gap:0;">
      <div class="cm-label">Predicted<br/>Legit</div>
      <div class="cm-label">Predicted<br/>Fraud</div>
    </div>
    <div class="cm-rows">
      <div style="display:flex;align-items:center;gap:6px;">
        <div style="writing-mode:vertical-rl;transform:rotate(180deg);font-size:0.65rem;color:var(--txt3);text-transform:uppercase;letter-spacing:0.06em;margin-right:4px;">Actual</div>
        <div class="cm-row-labels">
          <div class="cm-row-label">Legit</div>
          <div class="cm-row-label">Fraud</div>
        </div>
        <div class="cm-grid">
          <div class="cm-cell tn">
            <div class="cm-cell-val">${fmtNum(cm.tn)}</div>
            <div class="cm-cell-lbl">True Neg</div>
          </div>
          <div class="cm-cell fp">
            <div class="cm-cell-val">${fmtNum(cm.fp)}</div>
            <div class="cm-cell-lbl">False Pos</div>
          </div>
          <div class="cm-cell fn">
            <div class="cm-cell-val">${fmtNum(cm.fn)}</div>
            <div class="cm-cell-lbl">False Neg</div>
          </div>
          <div class="cm-cell tp">
            <div class="cm-cell-val">${fmtNum(cm.tp)}</div>
            <div class="cm-cell-lbl">True Pos</div>
          </div>
        </div>
      </div>
    </div>
  `;

  // CV scores
  const cvScores = p.cv_scores || [];
  document.getElementById('cvWrap').innerHTML = `
    <div class="cv-score-big">
      <div class="big-num">${p.cv_f1_mean}%</div>
      <div class="big-lbl">Mean F1 ± ${p.cv_f1_std}%</div>
    </div>
    <div class="cv-folds">
      <div class="cv-fold-lbl">Per-fold F1 scores</div>
      <div class="cv-fold-bars">
        ${cvScores.map((s, i) => `
          <div class="cv-fold-row">
            <span class="cv-fold-name">Fold ${i + 1}</span>
            <div class="cv-fold-track"><div class="cv-fold-fill" style="width:${s}%"></div></div>
            <span class="cv-fold-val">${s}%</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  // Model config
  const mc = m.model || {};
  const cfgRows = [
    ['Type',              mc.type || 'XGBClassifier'],
    ['n_estimators',      mc.n_estimators || 500],
    ['max_depth',         mc.max_depth || 4],
    ['learning_rate',     mc.learning_rate || 0.1],
    ['subsample',         mc.subsample || 0.7],
    ['colsample_bytree',  mc.colsample_bytree || 0.7],
    ['reg_alpha (L1)',    mc.reg_alpha || 2],
    ['reg_lambda (L2)',   mc.reg_lambda || 2],
    ['Resampling',        'SMOTE'],
    ['CV Strategy',       '5-Fold StratifiedKFold'],
  ];
  document.getElementById('modelCfgWrap').innerHTML = cfgRows.map(([k, v]) => `
    <div class="cfg-row"><span class="cfg-key">${k}</span><span class="cfg-val">${v}</span></div>
  `).join('');
}

// ── Insights Page ─────────────────────────────────────────────────
function renderInsightsPage() {
  const m = state.metrics;
  if (!m || !m.dataset) {
    document.getElementById('insightsKpiRow').innerHTML = '<div class="loading-placeholder">No data — train the model first.</div>';
    return;
  }
  const ds = m.dataset;

  document.getElementById('insightsKpiRow').innerHTML = `
    <div class="insights-stat">
      <div class="is-label">Total Transactions</div>
      <div class="is-value">${ds.total.toLocaleString()}</div>
      <div class="is-sub">Credit card dataset</div>
    </div>
    <div class="insights-stat">
      <div class="is-label">Legitimate</div>
      <div class="is-value" style="color:var(--green)">${ds.legitimate.toLocaleString()}</div>
      <div class="is-sub">${(100 - ds.fraud_pct).toFixed(2)}% of dataset</div>
    </div>
    <div class="insights-stat">
      <div class="is-label">Fraudulent</div>
      <div class="is-value" style="color:var(--red)">${ds.fraud.toLocaleString()}</div>
      <div class="is-sub">${ds.fraud_pct}% of dataset</div>
    </div>
    <div class="insights-stat">
      <div class="is-label">Features</div>
      <div class="is-value" style="color:var(--blue)">30</div>
      <div class="is-sub">V1–V28 + Time + Amount</div>
    </div>
  `;

  // Charts (small delay so canvas is in DOM)
  setTimeout(() => {
    createClassDist('classDistChart', ds.legitimate, ds.fraud);
    if (m.feature_importance) createFeatImportance('featImpChart', m.feature_importance);
  }, 100);
}

// ── V-features form helpers ───────────────────────────────────────
function buildVGrid() {
  const grid = document.getElementById('vGrid');
  if (!grid) return;
  let html = '';
  for (let i = 1; i <= 28; i++) {
    html += `
      <div class="v-group form-group">
        <label class="flabel v-label">V${i}</label>
        <input type="number" name="V${i}" id="V${i}" class="finput v-input" placeholder="0.0" step="any" />
      </div>`;
  }
  grid.innerHTML = html;
}

function toggleVFeatures() {
  state.vOpen = !state.vOpen;
  const grid  = document.getElementById('vGrid');
  const hint  = document.getElementById('collapseHint');
  const arrow = document.getElementById('collapseArrow');
  grid.style.display = state.vOpen ? 'grid' : 'none';
  hint.textContent   = state.vOpen ? 'Click to collapse' : 'Click to expand';
  if (arrow) arrow.className = 'collapse-arrow' + (state.vOpen ? ' open' : '');
}

// Quick-fill sample data
function fillLegitimate() {
  document.getElementById('fAmount').value = '49.95';
  document.getElementById('fTime').value   = '406';
  const legit = [-1.36,-0.07,2.54,1.38,-0.34,0.46,0.24,0.10,0.36,0.09,-0.55,-0.62,-0.99,-0.31,1.47,-0.47,0.21,0.03,0.40,0.25,-0.01,0.28,0.05,-0.07,-0.38,0.02,0.40,-0.10];
  setVFeatures(legit);
}

function fillFraudulent() {
  document.getElementById('fAmount').value = '1.00';
  document.getElementById('fTime').value   = '150000';
  const fraud = [-2.31,1.95,-1.61,3.99,-0.52,1.80,-0.64,-0.57,-0.17,0.45,-0.20,-0.43,-0.69,-0.09,-0.29,-0.93,-0.26,-0.45,-0.17,-0.29,-0.56,-0.03,-0.37,-0.38,-0.30,0.08,0.01,-0.01];
  setVFeatures(fraud);
}

function setVFeatures(values) {
  if (!state.vOpen) toggleVFeatures();
  values.forEach((v, i) => {
    const el = document.getElementById(`V${i + 1}`);
    if (el) el.value = v;
  });
}

// ── Loading overlay ───────────────────────────────────────────────
function showLoading(msg = 'Loading…') {
  setText('loadingMsg', msg);
  document.getElementById('loadingOverlay').classList.add('show');
}
function hideLoading() {
  document.getElementById('loadingOverlay').classList.remove('show');
}

// ── Toast notifications ───────────────────────────────────────────
function toast(msg, type = 'info') {
  const icons = {
    success: `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    error:   `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
    warning: `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    info:    `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
  };

  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `${icons[type] || icons.info}<span class="toast-msg">${msg}</span>`;
  document.getElementById('toastBox').appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

// ── Utilities ─────────────────────────────────────────────────────
function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function fmtNum(n) {
  if (n === undefined || n === null) return '—';
  return n >= 10000 ? (n / 1000).toFixed(1) + 'k' : n.toLocaleString();
}
