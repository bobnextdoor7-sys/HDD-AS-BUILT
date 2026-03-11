/**
 * HDD As-Built Profile Maker
 * report.js — Printable as-built report generator
 */

'use strict';

function buildReport(stations, groundLine, measDepthLine, stats, unit) {
  const container = document.getElementById('reportContainer');
  if (!container) return;

  const u    = unit === 'metric' ? 'm' : 'ft';
  const proj = val('projectName') || 'Untitled Project';
  const contractor = val('contractor') || '—';
  const client     = val('client')     || '—';
  const operator   = val('operator')   || '—';
  const drillDate  = val('drillDate')  || '—';
  const pipeDesc   = val('pipeDesc')   || '—';
  const rigModel   = val('rigModel')   || '—';
  const jobNum     = val('jobNumber')  || '—';
  const entryAngle = val('entryAngle') || '—';
  const exitAngle  = val('exitAngle')  || '—';
  const initAzi    = val('initAzimuth')|| '—';

  const generatedDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric'
  });

  // Get chart images
  const imgs = getChartImages();

  // Build survey data table rows
  let surveyRows = '';
  stations.forEach((s, i) => {
    if (i === 0) return; // skip station 0 (entry)
    const prevInc = stations[i-1].inc;
    const prevAzi = stations[i-1].azi;
    const dls = calcDLS(prevInc, prevAzi, s.inc, s.azi, s.rodLen, unit);
    const lateralDev = Math.sqrt(
      Math.pow(s.easting  - stations[0].easting,  2) +
      Math.pow(s.northing - stations[0].northing, 2)
    );
    surveyRows += `
      <tr>
        <td>${s.rodNum}</td>
        <td>${s.rodLen.toFixed(2)}</td>
        <td>${s.md.toFixed(2)}</td>
        <td>${s.hDist.toFixed(2)}</td>
        <td>${s.tvd.toFixed(2)}</td>
        <td>${s.elev.toFixed(2)}</td>
        <td>${s.inc.toFixed(2)}</td>
        <td>${s.azi.toFixed(1)}</td>
        <td>${dls}</td>
        <td>${s.measDepth !== null ? s.measDepth.toFixed(2) : '—'}</td>
        <td>${s.measDepth !== null ? (s.measDepth - s.tvd).toFixed(2) : '—'}</td>
        <td>${s.easting.toFixed(2)}</td>
        <td>${s.northing.toFixed(2)}</td>
      </tr>`;
  });

  container.innerHTML = `
    <!-- ═══ REPORT HEADER ═══ -->
    <div class="report-header">
      <div class="report-title">
        <h2><i class="fas fa-drafting-compass" style="color:#1a6fc4;margin-right:8px;"></i>${proj}</h2>
        <p>HDD As-Built Drilling Profile Report &nbsp;·&nbsp; Generated: ${generatedDate}</p>
      </div>
      <div class="report-badge">
        <div class="badge-title">Job Number</div>
        <div class="badge-value">${jobNum}</div>
      </div>
    </div>

    <!-- ═══ PROJECT INFO ═══ -->
    <div class="report-section-title">Project Information</div>
    <div class="report-info-grid">
      <div class="report-info-item"><span class="ri-label">Contractor:</span><span class="ri-value">${contractor}</span></div>
      <div class="report-info-item"><span class="ri-label">Client / Owner:</span><span class="ri-value">${client}</span></div>
      <div class="report-info-item"><span class="ri-label">Operator / Driller:</span><span class="ri-value">${operator}</span></div>
      <div class="report-info-item"><span class="ri-label">Drill Machine:</span><span class="ri-value">${rigModel}</span></div>
      <div class="report-info-item"><span class="ri-label">Drill Date:</span><span class="ri-value">${drillDate}</span></div>
      <div class="report-info-item"><span class="ri-label">Pipe / Product:</span><span class="ri-value">${pipeDesc}</span></div>
      <div class="report-info-item"><span class="ri-label">Units:</span><span class="ri-value">${unit === 'metric' ? 'Metric (m, °)' : 'Imperial (ft, °)'}</span></div>
      <div class="report-info-item"><span class="ri-label">Report Date:</span><span class="ri-value">${generatedDate}</span></div>
    </div>

    <!-- ═══ DRILL SUMMARY ═══ -->
    <div class="report-section-title">Drill Summary</div>
    <div class="report-info-grid">
      <div class="report-info-item"><span class="ri-label">Total Rods:</span><span class="ri-value">${stats.totalRods}</span></div>
      <div class="report-info-item"><span class="ri-label">Total Measured Depth:</span><span class="ri-value">${stats.totalMD} ${u}</span></div>
      <div class="report-info-item"><span class="ri-label">Total Horiz. Distance:</span><span class="ri-value">${stats.totalHDist} ${u}</span></div>
      <div class="report-info-item"><span class="ri-label">Max True Vertical Depth:</span><span class="ri-value">${stats.maxTVD} ${u} (Rod #${stats.maxTVDAtRod})</span></div>
      <div class="report-info-item"><span class="ri-label">Entry Angle:</span><span class="ri-value">${entryAngle}°</span></div>
      <div class="report-info-item"><span class="ri-label">Exit Angle:</span><span class="ri-value">${exitAngle}°</span></div>
      <div class="report-info-item"><span class="ri-label">Initial Azimuth:</span><span class="ri-value">${initAzi}°</span></div>
      <div class="report-info-item"><span class="ri-label">Max Azimuth Deviation:</span><span class="ri-value">${stats.maxAziDev}°</span></div>
    </div>

    <!-- ═══ CHARTS ═══ -->
    <div class="report-section-title">As-Built Profiles</div>
    <div class="report-charts">
      <div class="report-chart-box">
        <h5><i class="fas fa-chart-line"></i> Vertical Profile (Side View)</h5>
        ${imgs.profile ? `<img src="${imgs.profile}" style="width:100%;display:block;" alt="Vertical Profile"/>` : '<p style="padding:20px;text-align:center;color:#aaa;">No chart available</p>'}
      </div>
      <div class="report-chart-box">
        <h5><i class="fas fa-map"></i> Plan View (Top-Down)</h5>
        ${imgs.plan ? `<img src="${imgs.plan}" style="width:100%;display:block;" alt="Plan View"/>` : '<p style="padding:20px;text-align:center;color:#aaa;">No chart available</p>'}
      </div>
    </div>

    <!-- ═══ SURVEY DATA TABLE ═══ -->
    <div class="report-section-title">Rod-by-Rod Survey Data</div>
    <table class="report-table">
      <thead>
        <tr>
          <th>Rod #</th>
          <th>Rod Len (${u})</th>
          <th>MD (${u})</th>
          <th>H. Dist (${u})</th>
          <th>TVD (${u})</th>
          <th>Calc Elev (${u})</th>
          <th>Incl (°)</th>
          <th>Azi (°)</th>
          <th>DLS</th>
          <th>Meas. Depth (${u})</th>
          <th>Ground Lvl (${u})</th>
          <th>Easting (${u})</th>
          <th>Northing (${u})</th>
        </tr>
      </thead>
      <tbody>${surveyRows}</tbody>
    </table>

    <!-- ═══ SIGNATURE BLOCK ═══ -->
    <div class="report-footer">
      <div class="sig-block">
        <div class="sig-line"></div>
        <div class="sig-label">Driller / Operator</div>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <div class="sig-label">Site Supervisor</div>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <div class="sig-label">Client Representative</div>
      </div>
    </div>

    <p style="text-align:center;font-size:10px;color:#aaa;margin-top:18px;">
      Generated by HDD As-Built Profile Maker &nbsp;|&nbsp; ${generatedDate}
    </p>
  `;
}

function val(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : '';
}
