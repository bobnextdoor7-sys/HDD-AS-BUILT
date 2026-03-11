/**
 * HDD As-Built Profile Maker
 * app.js — Main application controller
 */

'use strict';

/* ═══════════════════════════════════════════
   STATE
   ═══════════════════════════════════════════ */
let currentUnit       = 'imperial';
let currentStations   = [];
let currentGroundLine = [];
let currentMeasLine   = [];
let currentStats      = null;
let rowCount          = 0;

/* ═══════════════════════════════════════════
   INIT
   ═══════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('drillDate').value = new Date().toISOString().split('T')[0];

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('btnLoadSample').addEventListener('click', loadSampleData);
  document.getElementById('btnClearAll').addEventListener('click', clearAll);
  document.getElementById('btnPrint').addEventListener('click', () => {
    // Re-capture chart images right before printing in case charts were updated
    refreshReportCharts(() => {
      switchTab('report');
      setTimeout(() => window.print(), 500);
    });
  });

  for (let i = 0; i < 10; i++) addRow();
  updateSummaryStats();
  updateCalcDepths();
});

/* ═══════════════════════════════════════════
   TABS
   ═══════════════════════════════════════════ */
function switchTab(tabId) {
  document.querySelectorAll('.tab-btn').forEach(b  => b.classList.toggle('active', b.dataset.tab === tabId));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));
}

/* ═══════════════════════════════════════════
   UNITS
   ═══════════════════════════════════════════ */
function setUnits(unit) {
  currentUnit = unit;
  document.getElementById('btnImperial').classList.toggle('active', unit === 'imperial');
  document.getElementById('btnMetric').classList.toggle('active',   unit === 'metric');
  const label = unit === 'metric' ? 'm' : 'ft';
  document.querySelectorAll('.unit-label').forEach(el => el.textContent = label);
  showToast(`Units set to ${unit === 'metric' ? 'Metric (m)' : 'Imperial (ft)'}`, 'success');
}

/* ═══════════════════════════════════════════
   ROW MANAGEMENT
   ═══════════════════════════════════════════ */
function addRow(data = {}) {
  rowCount++;
  const tbody      = document.getElementById('surveyBody');
  const defaultLen = document.getElementById('rodLength')?.value  || 10;
  const defaultAzi = document.getElementById('initAzimuth')?.value || 90;

  // Carry forward inc/azi from previous row when adding blank rows
  const rows = tbody.querySelectorAll('tr');
  let lastInc = data.inc !== undefined ? data.inc : '0';
  let lastAzi = data.azi !== undefined ? data.azi : defaultAzi;
  if (rows.length > 0 && data.inc === undefined) {
    const prev = rows[rows.length - 1];
    lastInc = prev.querySelector('.inc-input')?.value  || '0';
    lastAzi = prev.querySelector('.azi-input')?.value  || defaultAzi;
  }

  const tr = document.createElement('tr');
  tr.dataset.row = rowCount;
  tr.innerHTML = `
    <td class="row-num">${rowCount}</td>
    <td><input type="number" class="inc-input"
         value="${data.inc !== undefined ? data.inc : lastInc}"
         step="0.1" min="-90" max="90" placeholder="0.0"
         oninput="onRodInput()"/></td>
    <td><input type="number" class="azi-input"
         value="${data.azi !== undefined ? data.azi : lastAzi}"
         step="0.1" min="0" max="360" placeholder="0.0"
         oninput="onRodInput()"/></td>
    <td><input type="number" class="len-input"
         value="${data.len !== undefined ? data.len : defaultLen}"
         step="0.5" min="0.1" placeholder="10"
         oninput="onRodInput()"/></td>
    <td><input type="number" class="meas-input"
         value="${data.measDepth !== undefined && data.measDepth !== null ? data.measDepth : ''}"
         step="0.01" min="0" placeholder="—"
         oninput="onRodInput()"
         title="Measured depth from ground surface to pipe top at this rod (optional)"/></td>
    <td class="calc-depth-cell">—</td>
    <td class="ground-lvl-cell">—</td>
    <td><input type="text" class="notes-input"
         value="${data.notes || ''}"
         placeholder="Notes…" maxlength="80"/></td>
    <td>
      <button class="btn btn-sm btn-danger" onclick="removeRow(this)" title="Delete row">
        <i class="fas fa-times"></i>
      </button>
    </td>
  `;
  tbody.appendChild(tr);
  updateRowNumbers();
  updateSummaryStats();
  updateCalcDepths();

  // Add Enter key navigation on inclination, azimuth, and measured depth inputs
  tr.querySelector('.inc-input').addEventListener('keydown', (e) => handleFieldEnter(e, '.inc-input'));
  tr.querySelector('.azi-input').addEventListener('keydown', (e) => handleFieldEnter(e, '.azi-input'));
  tr.querySelector('.meas-input').addEventListener('keydown', (e) => handleFieldEnter(e, '.meas-input'));
}

function removeRow(btn) {
  if (document.querySelectorAll('#surveyBody tr').length <= 1) {
    showToast('At least one rod row is required.', 'error');
    return;
  }
  btn.closest('tr').remove();
  updateRowNumbers();
  updateSummaryStats();
  updateCalcDepths();
}

/* ── Helper: called on any rod input change ── */
function onRodInput() {
  updateSummaryStats();
  updateCalcDepths();
}

/* ── Reset column helpers ── */
function resetInclination() {
  document.querySelectorAll('#surveyBody .inc-input').forEach(inp => { inp.value = '0'; });
  updateSummaryStats();
  updateCalcDepths();
  showToast('All inclination values reset to 0.', 'success');
}

function resetAzimuth() {
  const defaultAzi = document.getElementById('initAzimuth')?.value || '90';
  document.querySelectorAll('#surveyBody .azi-input').forEach(inp => { inp.value = defaultAzi; });
  updateSummaryStats();
  updateCalcDepths();
  showToast(`All azimuth values reset to ${defaultAzi}°.`, 'success');
}

function resetMeasDepth() {
  const inputs = document.querySelectorAll('#surveyBody .meas-input');
  if (inputs.length === 0) return;
  inputs.forEach(inp => { inp.value = ''; });
  updateSummaryStats();
  updateCalcDepths();
  showToast('All measured depth values cleared.', 'success');
}

/* ── Enter key → jump to same field on next row (auto-adds row at end) ── */
function handleFieldEnter(e, fieldSelector) {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const allRows = Array.from(document.querySelectorAll('#surveyBody tr'));
  const currentRow = e.target.closest('tr');
  const idx = allRows.indexOf(currentRow);
  if (idx < allRows.length - 1) {
    const next = allRows[idx + 1].querySelector(fieldSelector);
    if (next) { next.focus(); next.select(); }
  } else {
    addRow();
    const newRows = document.querySelectorAll('#surveyBody tr');
    const lastRow = newRows[newRows.length - 1];
    const next = lastRow.querySelector(fieldSelector);
    if (next) { next.focus(); next.select(); }
  }
}

/* ═══════════════════════════════════════════
   DYNAMIC CALCULATED DEPTH
   ═══════════════════════════════════════════ */
function updateCalcDepths() {
  const rows = document.querySelectorAll('#surveyBody tr');
  const entryAngle = parseFloat(document.getElementById('entryAngle')?.value) || 0;
  const initAzi    = parseFloat(document.getElementById('initAzimuth')?.value) || 90;

  let cumTVD = 0;
  let prevInc_h = entryAngle;
  let prevAzi   = initAzi;

  rows.forEach((tr, i) => {
    const inc  = parseFloat(tr.querySelector('.inc-input')?.value)  || 0;
    const azi  = parseFloat(tr.querySelector('.azi-input')?.value)  || 0;
    const len  = parseFloat(tr.querySelector('.len-input')?.value)  || 0;
    const measRaw = tr.querySelector('.meas-input')?.value.trim();

    // MCM TVD calculation (same logic as calculations.js)
    const inc1_v = 90 - prevInc_h;
    const inc2_v = 90 - inc;
    const DL = doglegAngleCalc(inc1_v, prevAzi, inc2_v, azi);
    const RF = DL < 1e-6 ? 1.0 : (2 / DL) * Math.tan(DL / 2);
    const dTVD = (len / 2) * (Math.cos(toRadCalc(inc1_v)) + Math.cos(toRadCalc(inc2_v))) * RF;
    cumTVD += dTVD;

    // Calc depth cell
    const calcCell = tr.querySelector('.calc-depth-cell');
    if (calcCell) {
      calcCell.textContent = len > 0 ? cumTVD.toFixed(2) : '—';
    }

    // Ground level cell: ground = measDepth - calcTVD
    const glCell = tr.querySelector('.ground-lvl-cell');
    if (glCell) {
      if (measRaw !== '' && measRaw !== undefined && len > 0) {
        const measDepth = parseFloat(measRaw);
        if (!isNaN(measDepth)) {
          const groundLvl = measDepth - cumTVD;
          glCell.textContent = groundLvl.toFixed(2);
          // Color code: positive = ground higher than entry, negative = lower
          glCell.style.color = groundLvl > 0.01 ? '#16a34a' : groundLvl < -0.01 ? '#ea580c' : '';
        } else {
          glCell.textContent = '—';
          glCell.style.color = '';
        }
      } else {
        glCell.textContent = '—';
        glCell.style.color = '';
      }
    }

    prevInc_h = inc;
    prevAzi   = azi;
  });
}

/* Inline helpers so updateCalcDepths works without depending on calculations.js load order */
function toRadCalc(deg) { return deg * Math.PI / 180; }
function doglegAngleCalc(inc1_v, azi1, inc2_v, azi2) {
  const i1 = toRadCalc(inc1_v), i2 = toRadCalc(inc2_v);
  const a1 = toRadCalc(azi1),   a2 = toRadCalc(azi2);
  const cosA = Math.cos(i2 - i1) -
               Math.sin(i1) * Math.sin(i2) * (1 - Math.cos(a2 - a1));
  return Math.acos(Math.max(-1, Math.min(1, cosA)));
}

function updateRowNumbers() {
  document.querySelectorAll('#surveyBody tr').forEach((tr, i) => {
    const cell = tr.querySelector('.row-num');
    if (cell) cell.textContent = i + 1;
  });
}

function getRodData() {
  const rods = [];
  document.querySelectorAll('#surveyBody tr').forEach(tr => {
    const inc      = parseFloat(tr.querySelector('.inc-input')?.value)  || 0;
    const azi      = parseFloat(tr.querySelector('.azi-input')?.value)  || 0;
    const len      = parseFloat(tr.querySelector('.len-input')?.value)  ||
                     parseFloat(document.getElementById('rodLength').value) || 10;
    const measRaw  = tr.querySelector('.meas-input')?.value.trim();
    const notes    = tr.querySelector('.notes-input')?.value || '';

    rods.push({
      inc,
      azi,
      len,
      surfElev:  null,
      measDepth: measRaw  !== '' ? parseFloat(measRaw)  : null,
      notes
    });
  });
  return rods;
}

function updateSummaryStats() {
  const rods      = getRodData();
  const totalLen  = rods.reduce((s, r) => s + r.len, 0);
  const rodCount  = rods.length;
  const hasMeas   = rods.some(r => r.measDepth !== null);
  const u         = currentUnit === 'metric' ? 'm' : 'ft';

  let extra = '';
  if (hasMeas)  extra += `<div class="stat-item"><span class="stat-label">Meas. Depth Pts:</span><span class="stat-value" style="color:#d97706">${rods.filter(r=>r.measDepth!==null).length}</span></div>`;

  document.getElementById('summaryStats').innerHTML = `
    <div class="stat-item"><span class="stat-label">Rods:</span><span class="stat-value">${rodCount}</span></div>
    <div class="stat-item"><span class="stat-label">Total MD:</span><span class="stat-value">${totalLen.toFixed(1)} ${u}</span></div>
    <div class="stat-item"><span class="stat-label">Avg Rod Len:</span><span class="stat-value">${rodCount ? (totalLen/rodCount).toFixed(1) : '0'} ${u}</span></div>
    ${extra}
  `;
}

/* ═══════════════════════════════════════════
   GENERATE PROFILE
   ═══════════════════════════════════════════ */
function generateProfile() {
  const rods       = getRodData();
  const entryElev  = 0;   // Always start from elevation 0
  const exitElev   = 0;   // Ground level = 0
  const entryAngle = parseFloat(document.getElementById('entryAngle').value)  || 12;
  const entryX     = parseFloat(document.getElementById('entryX').value)      || 0;
  const entryY     = parseFloat(document.getElementById('entryY').value)      || 0;
  const initAzi    = parseFloat(document.getElementById('initAzimuth').value) || 90;

  if (rods.length < 1) {
    showToast('Please enter at least one rod before generating.', 'error');
    return;
  }

  // ── Calculate ──────────────────────────────────────
  currentStations   = calculateProfile(rods, entryElev, entryAngle, entryX, entryY, initAzi);
  currentGroundLine = buildGroundLine(currentStations, entryElev, exitElev);
  currentMeasLine   = buildMeasuredDepthLine(currentStations, currentGroundLine);
  currentStats      = calcStats(currentStations, currentUnit);

  // ── Populate tables ────────────────────────────────
  populateProfileTable(currentStations, currentUnit);
  populatePlanTable(currentStations, currentUnit);

  // ── Make chart tabs temporarily visible (off-screen) so canvases render at full size ──
  const profilePanel  = document.getElementById('tab-profile');
  const planPanel     = document.getElementById('tab-planview');
  const origProfileDisplay = profilePanel.style.display;
  const origPlanDisplay    = planPanel.style.display;

  // Temporarily show chart panels off-screen so Chart.js can size canvases correctly
  [profilePanel, planPanel].forEach(panel => {
    panel.style.display  = 'flex';
    panel.style.position = 'absolute';
    panel.style.left     = '-9999px';
    panel.style.top      = '0';
    panel.style.width    = '1400px';
    panel.style.visibility = 'hidden';
  });

  // ── Render charts ──────────────────────────────────
  renderProfileChart(currentStations, currentGroundLine, currentMeasLine, currentUnit);
  renderPlanChart(currentStations, currentUnit);

  // Wait for Chart.js animations to finish and canvases to paint,
  // then capture chart images for the report.
  setTimeout(() => {
    // ── Build report (chart images now available) ───────
    buildReport(currentStations, currentGroundLine, currentMeasLine, currentStats, currentUnit);

    // Restore original styles on chart panels
    [profilePanel, planPanel].forEach(panel => {
      panel.style.display    = '';
      panel.style.position   = '';
      panel.style.left       = '';
      panel.style.top        = '';
      panel.style.width      = '';
      panel.style.visibility = '';
    });

    const measNote = currentMeasLine.length > 0
      ? ` · ${currentMeasLine.length} ground-level points derived` : '';
    showToast(`Profile generated — ${currentStats.totalRods} rods, ${currentStats.totalHDist} ${currentStats.unit}${measNote}`, 'success');

    switchTab('profile');
  }, 800);
}

/* ═══════════════════════════════════════════
   DATA TABLES
   ═══════════════════════════════════════════ */
function populateProfileTable(stations, unit) {
  const u     = unit === 'metric' ? 'm' : 'ft';
  const tbody = document.getElementById('profileDataBody');
  tbody.innerHTML = '';

  stations.forEach((s, i) => {
    const prevInc = i > 0 ? stations[i-1].inc : s.inc;
    const prevAzi = i > 0 ? stations[i-1].azi : s.azi;
    const dls     = i > 0 ? calcDLS(prevInc, prevAzi, s.inc, s.azi, s.rodLen, unit) : '—';

    // Ground level from measured depth: ground = measDepth - TVD
    let groundLvl = '—';
    let depthDiff = '—';
    if (s.measDepth !== null && !isNaN(s.measDepth)) {
      groundLvl = (s.measDepth - s.tvd).toFixed(2);
      const d = s.measDepth - s.tvd;
      depthDiff = (d >= 0 ? '+' : '') + d.toFixed(2);
    }

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${s.rodNum}</td>
      <td>${s.md.toFixed(2)}</td>
      <td>${s.hDist.toFixed(2)}</td>
      <td>${s.tvd.toFixed(2)}</td>
      <td>${s.elev.toFixed(2)}</td>
      <td>${s.inc.toFixed(2)}</td>
      <td>${s.azi.toFixed(1)}</td>
      <td>${dls}</td>
      <td>${s.measDepth !== null ? s.measDepth.toFixed(2) : '—'}</td>
      <td class="${groundLvl !== '—' ? (parseFloat(groundLvl) > 0 ? 'diff-pos' : parseFloat(groundLvl) < 0 ? 'diff-neg' : '') : ''}">${groundLvl}</td>
      <td class="${depthDiff !== '—' ? (parseFloat(depthDiff) > 0 ? 'diff-pos' : parseFloat(depthDiff) < 0 ? 'diff-neg' : '') : ''}">${depthDiff}</td>
    `;
    tbody.appendChild(tr);
  });
}

function populatePlanTable(stations, unit) {
  const tbody = document.getElementById('planDataBody');
  tbody.innerHTML = '';

  stations.forEach(s => {
    const latDev = Math.sqrt(
      Math.pow(s.easting  - stations[0].easting,  2) +
      Math.pow(s.northing - stations[0].northing, 2)
    );
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${s.rodNum}</td>
      <td>${s.easting.toFixed(2)}</td>
      <td>${s.northing.toFixed(2)}</td>
      <td>${s.azi.toFixed(1)}</td>
      <td>${latDev.toFixed(2)}</td>
    `;
    tbody.appendChild(tr);
  });
}

/* ═══════════════════════════════════════════
   CSV IMPORT / EXPORT
   ═══════════════════════════════════════════ */
function importCSV() {
  document.getElementById('csvFileInput').click();
}

function handleCSVFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const lines = e.target.result.trim().split('\n');
      const header = lines[0].toLowerCase().replace(/\r/g, '');
      const hasHeader = header.includes('rod') || header.includes('inc') || header.includes('azi');
      const dataLines = hasHeader ? lines.slice(1) : lines;

      document.getElementById('surveyBody').innerHTML = '';
      rowCount = 0;
      let imported = 0;

      dataLines.forEach(line => {
        const cols = line.replace(/\r/g, '').split(',');
        if (cols.length < 2) return;
        addRow({
          inc:       parseFloat(cols[1]) || 0,
          azi:       parseFloat(cols[2]) || 0,
          len:       parseFloat(cols[3]) || 10,
          measDepth: cols[4]?.trim() !== '' ? parseFloat(cols[4]) : null,
          notes:     cols[5]?.trim() || ''
        });
        imported++;
      });

      showToast(`Imported ${imported} rods from CSV`, 'success');
    } catch(err) {
      showToast('CSV import failed. Check file format.', 'error');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

function exportCSV() {
  const rods = getRodData();
  const u    = currentUnit === 'metric' ? 'm' : 'ft';
  let csv    = `Rod #,Inclination (°),Azimuth (°),Rod Length (${u}),Meas. Depth (${u}),Notes\n`;
  rods.forEach((r, i) => {
    csv += `${i+1},${r.inc},${r.azi},${r.len},${r.measDepth ?? ''},${r.notes}\n`;
  });
  downloadTextFile(csv, 'hdd_survey_data.csv', 'text/csv');
  showToast('Survey data exported as CSV', 'success');
}

function exportFullCSV() {
  if (!currentStations || currentStations.length < 2) {
    showToast('Generate profile first before exporting.', 'error');
    return;
  }
  const u   = currentUnit === 'metric' ? 'm' : 'ft';
  let   csv = `Rod #,Rod Length (${u}),Meas. Depth MD (${u}),H. Distance (${u}),TVD (${u}),Elevation (${u}),Inclination (°),Azimuth (°),Easting (${u}),Northing (${u}),Meas. Depth from Surface (${u}),Ground Level (${u})\n`;
  currentStations.forEach(s => {
    const groundLvl = s.measDepth !== null ? (s.measDepth - s.tvd).toFixed(3) : '';
    csv += `${s.rodNum},${s.rodLen},${s.md},${s.hDist},${s.tvd},${s.elev},${s.inc},${s.azi},${s.easting},${s.northing},${s.measDepth ?? ''},${groundLvl}\n`;
  });
  downloadTextFile(csv, 'hdd_asbuilt_profile.csv', 'text/csv');
  showToast('Full as-built profile exported as CSV', 'success');
}

function downloadTextFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

/* ═══════════════════════════════════════════
   SAMPLE DATA
   ═══════════════════════════════════════════ */
function loadSampleData() {
  document.getElementById('projectName').value  = 'Main Street Gas Crossing';
  document.getElementById('contractor').value   = 'Precision Boring Inc.';
  document.getElementById('client').value       = 'City Gas Utility';
  document.getElementById('operator').value     = 'J. Anderson';
  document.getElementById('drillDate').value    = new Date().toISOString().split('T')[0];
  document.getElementById('pipeDesc').value     = '6" HDPE DR11 Gas Main';
  document.getElementById('rigModel').value     = 'Vermeer D24x40 S3';
  document.getElementById('jobNumber').value    = 'HDD-2024-047';

  document.getElementById('entryAngle').value   = '12';
  document.getElementById('exitAngle').value    = '10';
  document.getElementById('entryX').value       = '0';
  document.getElementById('entryY').value       = '0';
  document.getElementById('initAzimuth').value  = '90';
  document.getElementById('rodLength').value    = '10';

  // Typical HDD S-curve bore:
  //   Rods 1–5:  steep entry curve diving down
  //   Rods 6–12: flat section under obstacle (near 0° inclination)
  //   Rods 13–18: rise back up to exit
  // measDepth = locator depth-from-surface reading at each rod station
  // Ground level is derived: ground_elev = measDepth - calcTVD
  //   If measDepth > calcTVD → ground is above entry datum (hill)
  //   If measDepth < calcTVD → ground is below entry datum (dip)
  const sampleRods = [
    { inc:  12.0, azi: 90.0, len: 10, measDepth:  2.4, notes: 'Entry rod' },
    { inc:  16.0, azi: 90.2, len: 10, measDepth:  5.6, notes: '' },
    { inc:  20.0, azi: 90.1, len: 10, measDepth:  8.1, notes: '' },
    { inc:  22.0, azi: 90.0, len: 10, measDepth: 11.0, notes: '' },
    { inc:  20.0, azi: 90.1, len: 10, measDepth: 12.8, notes: 'Max depth zone' },
    { inc:  14.0, azi: 90.2, len: 10, measDepth: 12.5, notes: '' },
    { inc:   6.0, azi: 90.3, len: 10, measDepth: 11.8, notes: 'Levelling off' },
    { inc:   2.0, azi: 90.4, len: 10, measDepth: 11.9, notes: '' },
    { inc:   0.5, azi: 90.5, len: 10, measDepth: 12.3, notes: 'Under road' },
    { inc:   0.5, azi: 90.4, len: 10, measDepth: 13.0, notes: 'Road crown' },
    { inc:   0.5, azi: 90.3, len: 10, measDepth: 12.4, notes: '' },
    { inc:   2.0, azi: 90.2, len: 10, measDepth: 11.6, notes: '' },
    { inc:   5.0, azi: 90.1, len: 10, measDepth: 10.5, notes: 'Rising' },
    { inc:  10.0, azi: 90.0, len: 10, measDepth:  8.8, notes: '' },
    { inc:  14.0, azi: 89.9, len: 10, measDepth:  6.5, notes: '' },
    { inc:  17.0, azi: 89.8, len: 10, measDepth:  4.2, notes: '' },
    { inc:  18.0, azi: 90.0, len: 10, measDepth:  2.3, notes: 'Exit approach' },
    { inc:  18.0, azi: 90.0, len: 10, measDepth:  0.8, notes: 'Exit rod' }
  ];

  document.getElementById('surveyBody').innerHTML = '';
  rowCount = 0;
  sampleRods.forEach(r => addRow(r));

  showToast('Sample data loaded! Click "Generate Profile" to view.', 'success');
}

/* ═══════════════════════════════════════════
   CLEAR ALL
   ═══════════════════════════════════════════ */
function clearAll() {
  if (!confirm('Clear all project data and survey rows?')) return;

  ['projectName','contractor','client','operator','pipeDesc','rigModel','jobNumber']
    .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });

  document.getElementById('entryAngle').value  = '12';
  document.getElementById('exitAngle').value   = '10';
  document.getElementById('entryX').value      = '0';
  document.getElementById('entryY').value      = '0';
  document.getElementById('initAzimuth').value = '90';
  document.getElementById('rodLength').value   = '10';
  document.getElementById('drillDate').value   = new Date().toISOString().split('T')[0];

  document.getElementById('surveyBody').innerHTML      = '';
  document.getElementById('profileDataBody').innerHTML = '';
  document.getElementById('planDataBody').innerHTML    = '';
  document.getElementById('reportContainer').innerHTML = '';
  rowCount = 0;
  for (let i = 0; i < 10; i++) addRow();

  currentStations = []; currentGroundLine = []; currentMeasLine = [];

  if (profileChartInst) { profileChartInst.destroy(); profileChartInst = null; }
  if (planChartInst)    { planChartInst.destroy();    planChartInst    = null; }

  switchTab('input');
  showToast('All data cleared.', 'success');
}

/* ═══════════════════════════════════════════
   REFRESH REPORT CHARTS
   ═══════════════════════════════════════════ */
function refreshReportCharts(callback) {
  if (!currentStations || currentStations.length < 2) {
    // No data — just proceed
    if (callback) callback();
    return;
  }

  const profilePanel = document.getElementById('tab-profile');
  const planPanel    = document.getElementById('tab-planview');

  // Temporarily show chart panels off-screen so canvases render at full size
  [profilePanel, planPanel].forEach(panel => {
    panel.style.display    = 'flex';
    panel.style.position   = 'absolute';
    panel.style.left       = '-9999px';
    panel.style.top        = '0';
    panel.style.width      = '1400px';
    panel.style.visibility = 'hidden';
  });

  // Force chart re-render
  renderProfileChart(currentStations, currentGroundLine, currentMeasLine, currentUnit);
  renderPlanChart(currentStations, currentUnit);

  // Wait for charts to fully render, then capture images and rebuild report
  setTimeout(() => {
    // Recalculate stats if needed
    if (!currentStats) currentStats = calcStats(currentStations, currentUnit);

    buildReport(currentStations, currentGroundLine, currentMeasLine, currentStats, currentUnit);

    // Restore chart panels
    [profilePanel, planPanel].forEach(panel => {
      panel.style.display    = '';
      panel.style.position   = '';
      panel.style.left       = '';
      panel.style.top        = '';
      panel.style.width      = '';
      panel.style.visibility = '';
    });

    if (callback) callback();
  }, 800);
}

/* ═══════════════════════════════════════════
   TOAST
   ═══════════════════════════════════════════ */
function showToast(message, type = '') {
  const toast   = document.getElementById('toast');
  toast.textContent = message;
  toast.className   = `toast ${type} show`;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { toast.className = 'toast'; }, 3500);
}
