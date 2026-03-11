/**
 * HDD As-Built Profile Maker
 * charts.js — Chart.js rendering
 *
 * Vertical Profile:  X = horizontal distance,  Y = elevation (up = higher)
 * Plan View:         X = easting,              Y = northing
 *
 * Dataset draw order (profile):
 *   Layer 0 (bottom) — Earth fill (brown, below ground line)
 *   Layer 1          — Ground Surface solid line (dark brown, from interpolated/default data)
 *   Layer 2          — Calculated Drill Path (blue)
 *   Layer 3          — Field-Surveyed Ground Level (green, derived from measDepth vs calcTVD)
 *   Layer 4 (top)    — Entry / Exit markers
 */

'use strict';

let profileChartInst = null;
let planChartInst    = null;

/* ══════════════════════════════════════════════════════════
   VERTICAL PROFILE CHART
   ══════════════════════════════════════════════════════════ */
function renderProfileChart(stations, groundLine, measDepthLine, unit) {
  const canvas = document.getElementById('profileChart');
  if (!canvas) return;
  if (profileChartInst) { profileChartInst.destroy(); profileChartInst = null; }

  const u           = unit === 'metric' ? 'm' : 'ft';
  const hasMeasured = measDepthLine && measDepthLine.length > 0;

  // ── data arrays ──────────────────────────────────────────
  const drillData  = stations.map(s  => ({ x: s.hDist, y: s.elev  }));
  const groundData = groundLine.map(g => ({ x: g.hDist, y: g.elev  }));
  const measData   = hasMeasured ? measDepthLine.map(p => ({ x: p.hDist, y: p.elev, rodNum: p.rodNum, measDepth: p.measDepth, calcTVD: p.calcTVD, diff: p.diff })) : [];

  const entryPt = [drillData[0]];
  const exitPt  = [drillData[drillData.length - 1]];

  // ── Y-axis bounds ────────────────────────────────────────
  // Ground must always sit above the drill path; give generous padding
  const groundElevs = groundLine.map(g => g.elev);
  const drillElevs  = stations.map(s => s.elev);
  const measElevs   = hasMeasured ? measDepthLine.map(p => p.elev) : [];

  const yMax  = Math.max(...groundElevs, ...measElevs) ;
  const yMin  = Math.min(...drillElevs);
  const ySpan = Math.max(yMax - yMin, 5);
  const yTop  = yMax + ySpan * 0.18;          // sky gap above ground
  const yBot  = yMin - ySpan * 0.18;          // gap below drill path

  const maxX  = Math.max(...stations.map(s => s.hDist), 1);
  const xPad  = maxX * 0.03;

  // ── earth fill ───────────────────────────────────────────
  // We draw a filled area dataset whose TOP edge IS the ground line,
  // and we fill DOWNWARD to a fixed bottom value well below the chart.
  // Chart.js "fill: 'origin'" or fill: { target: 'start' } fills to y=0,
  // but we want to fill to the chart bottom, so we use a low fixed value.

  const earthBottom = yBot - 999;   // effectively minus infinity within scale

  // ── datasets ─────────────────────────────────────────────
  const datasets = [

    /* ── Earth fill (filled area below ground line) ── */
    {
      label: '_earth',          // underscore = hidden from legend
      data: groundData,
      borderColor: 'transparent',
      backgroundColor: 'rgba(139, 105, 60, 0.22)',
      borderWidth: 0,
      pointRadius: 0,
      showLine: true,
      tension: 0.1,
      fill: {
        target: { value: earthBottom },
        above:  'rgba(139, 105, 60, 0.22)',
        below:  'rgba(139, 105, 60, 0.22)'
      },
      order: 10
    },

    /* ── Ground Surface solid line ── */
    {
      label: 'Ground Surface',
      data: groundData,
      borderColor: '#7c4d1e',
      backgroundColor: 'transparent',
      borderWidth: 2.5,
      pointRadius: 0,
      pointHoverRadius: 5,
      showLine: true,
      tension: 0.1,
      fill: false,
      order: 9
    },

    /* ── Calculated Drill Path ── */
    {
      label: 'Calculated Drill Path',
      data: drillData,
      borderColor: '#1a6fc4',
      backgroundColor: '#1a6fc4',
      borderWidth: 3,
      pointRadius: 4,
      pointBackgroundColor: '#1a6fc4',
      pointBorderColor: '#ffffff',
      pointBorderWidth: 1.5,
      pointHoverRadius: 8,
      showLine: true,
      tension: 0.3,
      fill: false,
      order: 2
    },

    /* ── Entry Point ── */
    {
      label: 'Entry Point',
      data: entryPt,
      borderColor: '#15803d',
      backgroundColor: '#16a34a',
      pointRadius: 10,
      pointStyle: 'triangle',
      pointHoverRadius: 13,
      showLine: false,
      order: 0
    },

    /* ── Exit Point ── */
    {
      label: 'Exit Point',
      data: exitPt,
      borderColor: '#b91c1c',
      backgroundColor: '#dc2626',
      pointRadius: 10,
      pointStyle: 'rectRot',
      pointHoverRadius: 13,
      showLine: false,
      order: 0
    }
  ];

  /* ── Field-Surveyed Ground Level (derived from measured vs calculated depth) ── */
  if (hasMeasured) {
    datasets.splice(2, 0, {
      label: 'Ground Level (Field Survey)',
      data: measData,
      borderColor: '#16a34a',
      backgroundColor: 'rgba(22, 163, 74, 0.08)',
      borderWidth: 2.5,
      borderDash: [6, 3],
      pointRadius: 5,
      pointBackgroundColor: '#16a34a',
      pointBorderColor: '#ffffff',
      pointBorderWidth: 1.5,
      pointStyle: 'triangle',
      pointHoverRadius: 8,
      showLine: true,
      tension: 0.2,
      fill: false,
      order: 8
    });
  }

  // ── chart instance ────────────────────────────────────────
  profileChartInst = new Chart(canvas, {
    type: 'scatter',
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 600, easing: 'easeInOutQuart' },
      interaction: { mode: 'nearest', intersect: false, axis: 'x' },
      plugins: {
        legend: {
          position: 'top',
          labels: {
            usePointStyle: true,
            padding: 20,
            font: { size: 12, family: 'Inter' },
            // Hide the internal earth-fill dataset from legend
            filter: item => item.text !== '_earth'
          }
        },
        tooltip: {
          backgroundColor: '#0f2d5e',
          borderColor: 'rgba(255,255,255,0.15)',
          borderWidth: 1,
          titleFont: { size: 12.5, family: 'Inter', weight: '600' },
          bodyFont:  { size: 11.5, family: 'Roboto Mono' },
          padding: 12,
          callbacks: {
            title(items) {
              const ds = items[0].dataset.label;
              if (ds === 'Calculated Drill Path') {
                const s = stations[items[0].dataIndex];
                return s ? `Rod #${s.rodNum}` : ds;
              }
              if (ds === 'Ground Level (Field Survey)') {
                const p = measData[items[0].dataIndex];
                return p ? `Rod #${p.rodNum}  ·  Ground Level` : ds;
              }
              return ds;
            },
            label(item) {
              const ds = item.dataset.label;
              if (ds === 'Calculated Drill Path') {
                const s = stations[item.dataIndex];
                if (!s) return '';
                return [
                  ` H. Dist  : ${s.hDist.toFixed(2)} ${u}`,
                  ` Calc Elev: ${s.elev.toFixed(2)} ${u}`,
                  ` TVD      : ${s.tvd.toFixed(2)} ${u}`,
                  ` Incl     : ${s.inc.toFixed(2)}°`,
                  ` Azimuth  : ${s.azi.toFixed(1)}°`
                ];
              }
              if (ds === 'Ground Level (Field Survey)') {
                const p = measData[item.dataIndex];
                if (!p) return '';
                return [
                  ` H. Dist     : ${p.x.toFixed(2)} ${u}`,
                  ` Ground Elev : ${p.y.toFixed(2)} ${u}`,
                  ` Meas. Depth : ${p.measDepth.toFixed(2)} ${u}`,
                  ` Calc. Depth : ${p.calcTVD.toFixed(2)} ${u}`,
                  ` Difference  : ${(p.measDepth - p.calcTVD) >= 0 ? '+' : ''}${(p.measDepth - p.calcTVD).toFixed(2)} ${u}`
                ];
              }
              if (ds === 'Ground Surface') {
                return ` H: ${item.raw.x.toFixed(2)} ${u}   Surf: ${item.raw.y.toFixed(2)} ${u}`;
              }
              return '';   // hide earth fill & markers from tooltip body
            }
          }
        }
      },
      scales: {
        x: {
          type: 'linear',
          title: {
            display: true,
            text: `Horizontal Distance (${u})`,
            font: { size: 12, weight: '600', family: 'Inter' },
            color: '#334155'
          },
          min: 0,
          max: maxX + xPad,
          grid: { color: 'rgba(0,0,0,0.06)', lineWidth: 1 },
          ticks: { font: { size: 11, family: 'Roboto Mono' }, maxTicksLimit: 12, color: '#475569' }
        },
        y: {
          type: 'linear',
          title: {
            display: true,
            text: `Elevation (${u})`,
            font: { size: 12, weight: '600', family: 'Inter' },
            color: '#334155'
          },
          min: yBot,
          max: yTop,
          grid: { color: 'rgba(0,0,0,0.06)', lineWidth: 1 },
          ticks: { font: { size: 11, family: 'Roboto Mono' }, maxTicksLimit: 10, color: '#475569' }
        }
      }
    }
  });

  return profileChartInst;
}

/* ══════════════════════════════════════════════════════════
   PLAN VIEW CHART
   ══════════════════════════════════════════════════════════ */
function renderPlanChart(stations, unit) {
  const canvas = document.getElementById('planChart');
  if (!canvas) return;
  if (planChartInst) { planChartInst.destroy(); planChartInst = null; }

  const u = unit === 'metric' ? 'm' : 'ft';

  const pathData     = stations.map(s => ({ x: s.easting,  y: s.northing }));
  const entryPt      = [pathData[0]];
  const exitPt       = [pathData[pathData.length - 1]];
  const straightLine = [pathData[0], pathData[pathData.length - 1]];

  // Equal-aspect axis bounds
  const allE = stations.map(s => s.easting);
  const allN = stations.map(s => s.northing);
  const minE = Math.min(...allE), maxE = Math.max(...allE);
  const minN = Math.min(...allN), maxN = Math.max(...allN);
  const span = Math.max(maxE - minE, maxN - minN, 1);
  const pad  = span * 0.20 + 2;
  const cE   = (minE + maxE) / 2;
  const cN   = (minN + maxN) / 2;
  const half = span / 2 + pad;

  planChartInst = new Chart(canvas, {
    type: 'scatter',
    data: {
      datasets: [
        {
          label: 'Straight-Line Reference',
          data: straightLine,
          borderColor: '#f59e0b',
          borderWidth: 2,
          borderDash: [8, 5],
          pointRadius: 0,
          showLine: true,
          fill: false,
          order: 3
        },
        {
          label: 'Drill Path (Plan View)',
          data: pathData,
          borderColor: '#1a6fc4',
          backgroundColor: '#1a6fc4',
          borderWidth: 3,
          pointRadius: 4,
          pointBackgroundColor: '#1a6fc4',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5,
          pointHoverRadius: 8,
          showLine: true,
          tension: 0.3,
          fill: false,
          order: 1
        },
        {
          label: 'Entry Point',
          data: entryPt,
          borderColor: '#15803d',
          backgroundColor: '#16a34a',
          pointRadius: 10,
          pointStyle: 'triangle',
          pointHoverRadius: 13,
          showLine: false,
          order: 0
        },
        {
          label: 'Exit Point',
          data: exitPt,
          borderColor: '#b91c1c',
          backgroundColor: '#dc2626',
          pointRadius: 10,
          pointStyle: 'rectRot',
          pointHoverRadius: 13,
          showLine: false,
          order: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 600, easing: 'easeInOutQuart' },
      interaction: { mode: 'nearest', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          labels: { usePointStyle: true, padding: 20, font: { size: 12, family: 'Inter' } }
        },
        tooltip: {
          backgroundColor: '#0f2d5e',
          borderColor: 'rgba(255,255,255,0.15)',
          borderWidth: 1,
          titleFont: { size: 12.5, family: 'Inter', weight: '600' },
          bodyFont:  { size: 11.5, family: 'Roboto Mono' },
          padding: 12,
          callbacks: {
            title(items) {
              const ds = items[0].dataset.label;
              if (ds === 'Drill Path (Plan View)') {
                const s = stations[items[0].dataIndex];
                return s ? `Rod #${s.rodNum}` : ds;
              }
              return ds;
            },
            label(item) {
              if (item.dataset.label !== 'Drill Path (Plan View)') {
                return ` E: ${item.raw.x.toFixed(2)} ${u}   N: ${item.raw.y.toFixed(2)} ${u}`;
              }
              const s = stations[item.dataIndex];
              if (!s) return '';
              const latDev = Math.sqrt(
                Math.pow(s.easting  - stations[0].easting,  2) +
                Math.pow(s.northing - stations[0].northing, 2)
              );
              return [
                ` Easting  : ${s.easting.toFixed(2)} ${u}`,
                ` Northing : ${s.northing.toFixed(2)} ${u}`,
                ` Azimuth  : ${s.azi.toFixed(1)}°`,
                ` Lat. Dev : ${latDev.toFixed(2)} ${u}`
              ];
            }
          }
        }
      },
      scales: {
        x: {
          type: 'linear',
          title: {
            display: true,
            text: `Easting (${u})`,
            font: { size: 12, weight: '600', family: 'Inter' },
            color: '#334155'
          },
          min: cE - half, max: cE + half,
          grid: { color: 'rgba(0,0,0,0.06)' },
          ticks: { font: { size: 11, family: 'Roboto Mono' }, maxTicksLimit: 10, color: '#475569' }
        },
        y: {
          type: 'linear',
          title: {
            display: true,
            text: `Northing (${u})`,
            font: { size: 12, weight: '600', family: 'Inter' },
            color: '#334155'
          },
          min: cN - half, max: cN + half,
          grid: { color: 'rgba(0,0,0,0.06)' },
          ticks: { font: { size: 11, family: 'Roboto Mono' }, maxTicksLimit: 10, color: '#475569' }
        }
      }
    }
  });

  return planChartInst;
}

/* ══════════════════════════════════════════════════════════
   UTILITIES
   ══════════════════════════════════════════════════════════ */
function downloadChart(canvasId, filename) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const a = document.createElement('a');
  a.download = filename + '.png';
  a.href = canvas.toDataURL('image/png');
  a.click();
  showToast('Chart saved as PNG', 'success');
}

function getChartImages() {
  const profileCanvas = document.getElementById('profileChart');
  const planCanvas    = document.getElementById('planChart');

  let profileImg = null;
  let planImg    = null;

  // Only capture if the canvas has a non-zero size (i.e., visible/rendered)
  if (profileCanvas && profileCanvas.width > 0 && profileCanvas.height > 0) {
    try { profileImg = profileCanvas.toDataURL('image/png'); } catch(e) { /* CORS / tainted canvas */ }
  }
  if (planCanvas && planCanvas.width > 0 && planCanvas.height > 0) {
    try { planImg = planCanvas.toDataURL('image/png'); } catch(e) { /* CORS / tainted canvas */ }
  }

  return { profile: profileImg, plan: planImg };
}
