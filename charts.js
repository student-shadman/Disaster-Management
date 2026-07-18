'use strict';
/* ==========================================================================
   Sentinel EOC — Analytics Module (Chart.js)
   ========================================================================== */

let charts = { byType: null, bySeverity: null, byStatus: null, unitUtil: null };

function destroyChart(key) { if (charts[key]) { charts[key].destroy(); charts[key] = null; } }

const CHART_FONT = { family: "'Inter', sans-serif", size: 11 };
const GRID_COLOR = "rgba(148,163,184,0.12)";
const TEXT_COLOR = "#94A3B8";

function baseOptions(extra) {
  return Object.assign({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: TEXT_COLOR, font: CHART_FONT } },
      tooltip: { titleFont: CHART_FONT, bodyFont: CHART_FONT }
    }
  }, extra || {});
}

function renderAnalytics() {
  const incidents = getIncidents();
  const units = getUnits();

  /* Incidents by type */
  const typeKeys = Object.keys(DISASTER_TYPES);
  const typeCounts = typeKeys.map(t => incidents.filter(i => i.type === t).length);
  destroyChart('byType');
  charts.byType = new Chart(document.getElementById('chart-by-type'), {
    type: 'bar',
    data: {
      labels: typeKeys.map(t => DISASTER_TYPES[t].label),
      datasets: [{ data: typeCounts, backgroundColor: typeKeys.map(t => DISASTER_TYPES[t].color), borderRadius: 6 }]
    },
    options: baseOptions({
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: TEXT_COLOR, font: CHART_FONT, maxRotation: 40, minRotation: 40 }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { color: TEXT_COLOR, precision: 0 }, grid: { color: GRID_COLOR } }
      }
    })
  });

  /* Severity distribution */
  const sevKeys = Object.keys(SEVERITY);
  const sevCounts = sevKeys.map(s => incidents.filter(i => i.severity === s).length);
  destroyChart('bySeverity');
  charts.bySeverity = new Chart(document.getElementById('chart-by-severity'), {
    type: 'doughnut',
    data: {
      labels: sevKeys.map(s => SEVERITY[s].label),
      datasets: [{ data: sevCounts, backgroundColor: sevKeys.map(s => SEVERITY[s].color), borderWidth: 0 }]
    },
    options: baseOptions({ cutout: '65%' })
  });

  /* Status funnel */
  const statusCounts = STATUS_FLOW.map(s => incidents.filter(i => i.status === s).length);
  destroyChart('byStatus');
  charts.byStatus = new Chart(document.getElementById('chart-by-status'), {
    type: 'bar',
    data: {
      labels: STATUS_FLOW.map(s => STATUS_LABELS[s]),
      datasets: [{ data: statusCounts, backgroundColor: "#38BDF8", borderRadius: 6 }]
    },
    options: baseOptions({
      indexAxis: 'y',
      plugins: { legend: { display: false } },
      scales: {
        x: { beginAtZero: true, ticks: { color: TEXT_COLOR, precision: 0 }, grid: { color: GRID_COLOR } },
        y: { ticks: { color: TEXT_COLOR, font: CHART_FONT }, grid: { display: false } }
      }
    })
  });

  /* Unit utilization */
  const deployed = units.filter(u => u.status === 'deployed').length;
  const available = units.filter(u => u.status === 'available').length;
  destroyChart('unitUtil');
  charts.unitUtil = new Chart(document.getElementById('chart-unit-util'), {
    type: 'doughnut',
    data: {
      labels: ['Deployed', 'Available'],
      datasets: [{ data: [deployed, available], backgroundColor: ['#F77F00', '#52B788'], borderWidth: 0 }]
    },
    options: baseOptions({ cutout: '65%' })
  });

  renderAnalyticsSummary(incidents, units);
}

function renderAnalyticsSummary(incidents, units) {
  const el = document.getElementById('analytics-summary');
  const critical = incidents.filter(i => i.severity === 'critical' && i.status !== 'resolved').length;
  const avgAffected = incidents.length ? Math.round(incidents.reduce((a,b)=>a+(b.affectedPopulationEstimate||0),0)/incidents.length) : 0;
  const resolvedPct = incidents.length ? Math.round(incidents.filter(i=>i.status==='resolved').length / incidents.length * 100) : 0;
  el.innerHTML = `
    <div class="stat-box"><div class="val critical">${critical}</div><div class="lab">Active Critical Incidents</div></div>
    <div class="stat-box"><div class="val">${incidents.length}</div><div class="lab">Total Logged Incidents</div></div>
    <div class="stat-box"><div class="val">${resolvedPct}%</div><div class="lab">Resolved Rate</div></div>
    <div class="stat-box"><div class="val">${avgAffected.toLocaleString()}</div><div class="lab">Avg. Population Affected / Incident</div></div>
    <div class="stat-box"><div class="val">${units.filter(u=>u.status==='deployed').length}/${units.length}</div><div class="lab">Units Deployed</div></div>
  `;
}