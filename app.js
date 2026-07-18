'use strict';
/* ==========================================================================
   Sentinel EOC — Application Logic
   ========================================================================== */

let state = { view: 'dashboard', filters: { search: '', type: '', severity: '', status: '' }, activeIncidentId: null, role: 'eoc' };

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}

function timeAgo(ts) {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + 'm ago';
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + 'h ago';
  return Math.floor(hrs / 24) + 'd ago';
}
function fmtTime(ts) { return new Date(ts).toLocaleString(); }
function escapeHtml(s) { return (s + '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

/* ============================== ROLE ============================== */
function applyRole() {
  const isEoc = state.role === 'eoc';
  document.body.classList.toggle('role-citizen', !isEoc);
  document.querySelectorAll('.eoc-only').forEach(el => el.style.display = isEoc ? '' : 'none');
  document.getElementById('role-badge').textContent = isEoc ? 'Emergency Operations Center' : 'Citizen Reporter';
  document.getElementById('role-badge').className = 'role-badge ' + (isEoc ? 'eoc' : 'citizen');
  document.querySelectorAll('.nav-btn').forEach(btn => {
    const citizenAllowed = ['dashboard', 'incidents', 'map', 'alerts', 'resources'].includes(btn.dataset.view);
    btn.style.display = (isEoc || citizenAllowed) ? '' : 'none';
  });
}

function initRoleToggle() {
  document.getElementById('role-eoc-btn').addEventListener('click', () => { state.role = 'eoc'; setRole('eoc'); applyRole(); renderCurrentView(); });
  document.getElementById('role-citizen-btn').addEventListener('click', () => {
    state.role = 'citizen'; setRole('citizen'); applyRole();
    if (['resources','protocols','analytics'].includes(state.view) === false) renderCurrentView();
    else setView('dashboard');
  });
  document.getElementById('role-eoc-btn').classList.toggle('active', state.role === 'eoc');
  document.getElementById('role-citizen-btn').classList.toggle('active', state.role !== 'eoc');
}

/* ============================== NAV ============================== */
function setView(view) {
  state.view = view;
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  renderCurrentView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderCurrentView() {
  if (state.view === 'dashboard') renderDashboard();
  if (state.view === 'incidents') renderIncidentsList();
  if (state.view === 'map') { initMap('map-container'); syncMap(); invalidateMapSize(); }
  if (state.view === 'resources') renderResources();
  if (state.view === 'alerts') renderAlerts();
  if (state.view === 'protocols') renderProtocolsLibrary();
  if (state.view === 'analytics') renderAnalytics();
}

/* ============================== DASHBOARD ============================== */
function renderDashboard() {
  const incidents = getIncidents();
  const units = getUnits();
  const shelters = getShelters();
  const alerts = getAlerts().filter(a => a.active);

  const active = incidents.filter(i => i.status !== 'resolved');
  const critical = active.filter(i => i.severity === 'critical').length;
  const deployedUnits = units.filter(u => u.status === 'deployed').length;
  const totalAffected = active.reduce((a,b) => a + (b.affectedPopulationEstimate||0), 0);
  const shelterOccupancy = shelters.reduce((a,b)=>a+b.occupancy,0);
  const shelterCapacity = shelters.reduce((a,b)=>a+b.capacity,0);

  document.getElementById('dash-kpis').innerHTML = `
    <div class="kpi-card critical"><div class="kpi-val">${active.length}</div><div class="kpi-lab">Active Incidents</div></div>
    <div class="kpi-card"><div class="kpi-val">${critical}</div><div class="kpi-lab">Critical Right Now</div></div>
    <div class="kpi-card"><div class="kpi-val">${deployedUnits}/${units.length}</div><div class="kpi-lab">Units Deployed</div></div>
    <div class="kpi-card"><div class="kpi-val">${totalAffected.toLocaleString()}</div><div class="kpi-lab">Population Affected (est.)</div></div>
    <div class="kpi-card"><div class="kpi-val">${shelterOccupancy}/${shelterCapacity}</div><div class="kpi-lab">Shelter Occupancy</div></div>
    <div class="kpi-card"><div class="kpi-val">${alerts.length}</div><div class="kpi-lab">Active Public Alerts</div></div>
  `;

  const topIncidents = [...active].sort((a,b) => SEVERITY[b.severity].weight - SEVERITY[a.severity].weight).slice(0, 5);
  document.getElementById('dash-top-incidents').innerHTML = topIncidents.length ? topIncidents.map(incidentRowHtml).join('') :
    `<p class="muted">No active incidents. All clear.</p>`;
  wireIncidentRows('dash-top-incidents');

  const feed = [];
  incidents.forEach(i => i.updates.forEach(u => feed.push({ time: u.time, text: `${u.text}`, incidentTitle: i.title, id: i.id })));
  feed.sort((a,b) => b.time - a.time);
  document.getElementById('dash-feed').innerHTML = feed.slice(0, 8).map(f => `
    <div class="feed-item">
      <div class="feed-time">${timeAgo(f.time)}</div>
      <div class="feed-text"><strong>${escapeHtml(f.incidentTitle)}:</strong> ${escapeHtml(f.text)}</div>
    </div>
  `).join('') || `<p class="muted">No activity yet.</p>`;

  document.getElementById('dash-alerts').innerHTML = alerts.slice(0,3).map(a => `
    <div class="alert-mini" style="--sev-color:${SEVERITY[a.severity].color}">
      <div class="alert-mini-title">${escapeHtml(a.title)}</div>
      <div class="alert-mini-area">${escapeHtml(a.area)}</div>
    </div>
  `).join('') || `<p class="muted">No active alerts.</p>`;
}

/* ============================== INCIDENTS LIST ============================== */
function incidentRowHtml(inc) {
  const sev = SEVERITY[inc.severity];
  const typeInfo = DISASTER_TYPES[inc.type];
  return `
    <div class="incident-row" data-id="${inc.id}" tabindex="0" role="button">
      <div class="sev-bar" style="background:${sev.color}"></div>
      <div class="incident-row-main">
        <div class="incident-row-top">
          <span class="tag" style="background:${typeInfo.color}22;color:${typeInfo.color}">${typeInfo.label}</span>
          <span class="tag-outline status-${inc.status}">${STATUS_LABELS[inc.status]}</span>
          <span class="incident-id">${inc.id}</span>
        </div>
        <div class="incident-row-title">${escapeHtml(inc.title)}</div>
        <div class="incident-row-meta">${escapeHtml(inc.locationName)} · ${timeAgo(inc.reportedAt)} · ${inc.affectedPopulationEstimate.toLocaleString()} affected (est.)</div>
      </div>
      <div class="sev-badge" style="color:${sev.color};border-color:${sev.color}55">${sev.label}</div>
    </div>
  `;
}

function wireIncidentRows(containerId) {
  document.getElementById(containerId).querySelectorAll('.incident-row').forEach(row => {
    row.addEventListener('click', () => openIncidentDetail(row.dataset.id));
    row.addEventListener('keydown', e => { if (e.key === 'Enter') openIncidentDetail(row.dataset.id); });
  });
}

function renderIncidentsList() {
  populateTypeFilterOptions();
  const list = filteredIncidents();
  const container = document.getElementById('incidents-list');
  container.innerHTML = list.length ? list.map(incidentRowHtml).join('') :
    `<div class="empty-state">No incidents match your filters.</div>`;
  wireIncidentRows('incidents-list');
}

function populateTypeFilterOptions() {
  const sel = document.getElementById('filter-type');
  if (sel.options.length > 1) return;
  Object.keys(DISASTER_TYPES).forEach(t => {
    const opt = document.createElement('option');
    opt.value = t; opt.textContent = DISASTER_TYPES[t].label;
    sel.appendChild(opt);
  });
}

function filteredIncidents() {
  const { search, type, severity, status } = state.filters;
  const term = search.trim().toLowerCase();
  return getIncidents()
    .filter(i => !type || i.type === type)
    .filter(i => !severity || i.severity === severity)
    .filter(i => !status || i.status === status)
    .filter(i => !term || i.title.toLowerCase().includes(term) || i.locationName.toLowerCase().includes(term) || i.id.toLowerCase().includes(term))
    .sort((a,b) => (SEVERITY[b.severity].weight - SEVERITY[a.severity].weight) || (b.reportedAt - a.reportedAt));
}

function initIncidentFilters() {
  document.getElementById('filter-search').addEventListener('input', e => { state.filters.search = e.target.value; renderIncidentsList(); });
  document.getElementById('filter-type').addEventListener('change', e => { state.filters.type = e.target.value; renderIncidentsList(); });
  document.getElementById('filter-severity').addEventListener('change', e => { state.filters.severity = e.target.value; renderIncidentsList(); });
  document.getElementById('filter-status').addEventListener('change', e => { state.filters.status = e.target.value; renderIncidentsList(); });
}

/* ============================== REPORT INCIDENT FORM ============================== */
function initReportForm() {
  const typeSel = document.getElementById('report-type');
  Object.keys(DISASTER_TYPES).forEach(t => {
    const opt = document.createElement('option');
    opt.value = t; opt.textContent = DISASTER_TYPES[t].label;
    typeSel.appendChild(opt);
  });

  document.querySelectorAll('[data-open-report]').forEach(btn => btn.addEventListener('click', openReportModal));
  document.getElementById('report-close').addEventListener('click', closeReportModal);
  document.getElementById('report-overlay').addEventListener('click', e => { if (e.target.id === 'report-overlay') closeReportModal(); });

  document.getElementById('report-form').addEventListener('submit', e => {
    e.preventDefault();
    const title = document.getElementById('report-title').value.trim();
    const type = document.getElementById('report-type').value;
    const severity = document.getElementById('report-severity').value;
    const locationName = document.getElementById('report-location').value.trim();
    const description = document.getElementById('report-description').value.trim();
    const population = Number(document.getElementById('report-population').value) || 0;
    if (!title || !locationName) { toast('Please fill in the title and location.'); return; }

    const lat = 28.6 + (Math.random() - 0.5) * 0.2;
    const lng = 77.2 + (Math.random() - 0.5) * 0.2;

    const incident = createIncident({
      title, type, severity, locationName, description,
      affectedPopulationEstimate: population,
      reportedBy: state.role === 'eoc' ? 'EOC Staff' : 'Citizen Report',
      lat, lng
    });
    closeReportModal();
    toast(`Incident ${incident.id} reported.`);
    renderCurrentView();
    if (state.view === 'dashboard') renderDashboard();
  });
}
function openReportModal() {
  document.getElementById('report-form').reset();
  document.getElementById('report-overlay').classList.add('open');
}
function closeReportModal() { document.getElementById('report-overlay').classList.remove('open'); }

/* ============================== INCIDENT DETAIL ============================== */
function openIncidentDetail(id) {
  state.activeIncidentId = id;
  const inc = getIncident(id);
  if (!inc) return;
  renderIncidentDetail(inc);
  document.getElementById('detail-overlay').classList.add('open');
}
function closeIncidentDetail() {
  document.getElementById('detail-overlay').classList.remove('open');
  state.activeIncidentId = null;
}

function renderIncidentDetail(inc) {
  const sev = SEVERITY[inc.severity];
  const typeInfo = DISASTER_TYPES[inc.type];
  const isEoc = state.role === 'eoc';

  document.getElementById('detail-title').textContent = inc.title;
  document.getElementById('detail-id').textContent = inc.id;
  document.getElementById('detail-type-badge').textContent = typeInfo.label;
  document.getElementById('detail-type-badge').style.background = typeInfo.color + '22';
  document.getElementById('detail-type-badge').style.color = typeInfo.color;
  document.getElementById('detail-sev-badge').textContent = sev.label;
  document.getElementById('detail-sev-badge').style.borderColor = sev.color;
  document.getElementById('detail-sev-badge').style.color = sev.color;
  document.getElementById('detail-location').textContent = inc.locationName;
  document.getElementById('detail-description').textContent = inc.description || 'No description provided.';
  document.getElementById('detail-reported').textContent = `Reported ${fmtTime(inc.reportedAt)} by ${inc.reportedBy}`;
  document.getElementById('detail-population').textContent = inc.affectedPopulationEstimate.toLocaleString();
  document.getElementById('detail-injured').textContent = inc.casualties.injured;
  document.getElementById('detail-missing').textContent = inc.casualties.missing;
  document.getElementById('detail-fatalities').textContent = inc.casualties.fatalities;

  const stepper = document.getElementById('detail-status-stepper');
  stepper.innerHTML = STATUS_FLOW.map((s, idx) => {
    const currentIdx = STATUS_FLOW.indexOf(inc.status);
    const cls = idx < currentIdx ? 'done' : idx === currentIdx ? 'current' : '';
    return `<div class="step ${cls}" data-status="${s}"><div class="step-dot"></div><div class="step-lab">${STATUS_LABELS[s]}</div></div>`;
  }).join('');
  if (isEoc) {
    stepper.querySelectorAll('.step').forEach(step => {
      step.style.cursor = 'pointer';
      step.addEventListener('click', () => {
        updateIncidentStatus(inc.id, step.dataset.status, 'EOC Dispatch');
        toast('Status updated.');
        renderIncidentDetail(getIncident(inc.id));
        renderCurrentView();
      });
    });
  }

  document.getElementById('casualty-edit-wrap').style.display = isEoc ? 'flex' : 'none';
  if (isEoc) {
    document.getElementById('casualty-injured-input').value = inc.casualties.injured;
    document.getElementById('casualty-missing-input').value = inc.casualties.missing;
    document.getElementById('casualty-fatalities-input').value = inc.casualties.fatalities;
  }

  renderChecklist(inc);

  const log = document.getElementById('detail-log');
  log.innerHTML = [...inc.updates].reverse().map(u => `
    <div class="log-entry">
      <div class="log-time">${fmtTime(u.time)}</div>
      <div class="log-text"><strong>${escapeHtml(u.author)}:</strong> ${escapeHtml(u.text)}</div>
    </div>
  `).join('');

  renderIncidentResources(inc);

  document.getElementById('detail-map-link').onclick = () => { setView('map'); closeIncidentDetail(); setTimeout(() => flyToIncident(inc), 300); };
}

function renderChecklist(inc) {
  const protocol = PROTOCOLS[inc.type];
  const state_ = getChecklistState(inc.id);
  const phases = [['immediate','Immediate Actions'], ['shortTerm','Short-Term Actions'], ['longTerm','Long-Term Actions']];
  const wrap = document.getElementById('detail-checklist');
  wrap.innerHTML = phases.map(([key, label]) => `
    <div class="checklist-phase">
      <h5>${label}</h5>
      ${protocol[key].map((item, idx) => {
        const checked = state_[key + '-' + idx];
        return `<label class="checklist-item"><input type="checkbox" data-phase="${key}" data-idx="${idx}" ${checked ? 'checked' : ''}><span>${escapeHtml(item)}</span></label>`;
      }).join('')}
    </div>
  `).join('');
  wrap.querySelectorAll('input[type=checkbox]').forEach(cb => {
    cb.addEventListener('change', () => {
      setChecklistItem(inc.id, cb.dataset.phase, cb.dataset.idx, cb.checked);
    });
  });
}

function renderIncidentResources(inc) {
  const units = getUnits();
  const assigned = units.filter(u => inc.assignedUnits.includes(u.id));
  const available = units.filter(u => u.status === 'available');
  const wrap = document.getElementById('detail-resources');

  let html = `<div class="assigned-units">` + (assigned.length ? assigned.map(u => `
    <div class="unit-chip">${escapeHtml(u.name)} <span class="unit-type">${u.type}</span></div>
  `).join('') : `<p class="muted">No units assigned yet.</p>`) + `</div>`;

  if (state.role === 'eoc') {
    html += `
      <div class="assign-row">
        <select id="assign-unit-select">
          <option value="">Assign a unit…</option>
          ${available.map(u => `<option value="${u.id}">${escapeHtml(u.name)} (${u.type})</option>`).join('')}
        </select>
        <button class="btn btn-sm btn-accent" id="assign-unit-btn">Assign</button>
      </div>`;
  }
  wrap.innerHTML = html;

  if (state.role === 'eoc') {
    document.getElementById('assign-unit-btn').addEventListener('click', () => {
      const sel = document.getElementById('assign-unit-select');
      if (!sel.value) return;
      assignUnitToIncident(sel.value, inc.id);
      toast('Unit assigned.');
      renderIncidentDetail(getIncident(inc.id));
    });
  }
}

function initDetailModal() {
  document.getElementById('detail-close').addEventListener('click', closeIncidentDetail);
  document.getElementById('detail-overlay').addEventListener('click', e => { if (e.target.id === 'detail-overlay') closeIncidentDetail(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeIncidentDetail(); closeReportModal(); } });

  document.getElementById('add-log-btn').addEventListener('click', () => {
    const input = document.getElementById('add-log-input');
    const text = input.value.trim();
    if (!text || !state.activeIncidentId) return;
    addIncidentLog(state.activeIncidentId, text, 'EOC Dispatch');
    input.value = '';
    renderIncidentDetail(getIncident(state.activeIncidentId));
  });

  document.getElementById('save-casualties-btn').addEventListener('click', () => {
    if (!state.activeIncidentId) return;
    const casualties = {
      injured: Number(document.getElementById('casualty-injured-input').value) || 0,
      missing: Number(document.getElementById('casualty-missing-input').value) || 0,
      fatalities: Number(document.getElementById('casualty-fatalities-input').value) || 0
    };
    updateIncidentCasualties(state.activeIncidentId, casualties);
    toast('Casualty figures updated.');
    renderIncidentDetail(getIncident(state.activeIncidentId));
    if (state.view === 'dashboard') renderDashboard();
  });
}

/* ============================== MAP SYNC ============================== */
function syncMap() {
  renderMapLayers({
    incidents: getIncidents().filter(i => i.status !== 'resolved'),
    units: getUnits(),
    shelters: getShelters(),
    onIncidentClick: (id) => openIncidentDetail(id)
  });
}

/* ============================== RESOURCES ============================== */
function renderResources() {
  const units = getUnits();
  const shelters = getShelters();
  const isEoc = state.role === 'eoc';

  document.getElementById('units-grid').innerHTML = units.map(u => `
    <div class="unit-card">
      <div class="unit-card-top">
        <span class="unit-icon">${unitIcon(u.type)}</span>
        <span class="status-dot ${u.status}"></span>
      </div>
      <div class="unit-name">${escapeHtml(u.name)}</div>
      <div class="unit-meta">${capitalize(u.type)} · ${capitalize(u.status)}</div>
      ${u.currentIncidentId ? `<div class="unit-assignment">→ ${u.currentIncidentId}</div>` : ''}
      ${isEoc ? `<button class="btn btn-sm btn-ghost" data-unassign="${u.id}" ${u.status==='available' ? 'disabled':''}>Recall to base</button>` : ''}
    </div>
  `).join('');

  if (isEoc) {
    document.querySelectorAll('[data-unassign]').forEach(btn => {
      btn.addEventListener('click', () => {
        assignUnitToIncident(btn.dataset.unassign, null);
        toast('Unit recalled to base.');
        renderResources();
      });
    });
  }

  document.getElementById('shelters-grid').innerHTML = shelters.map(s => {
    const pct = Math.round((s.occupancy / s.capacity) * 100);
    return `
    <div class="shelter-card">
      <div class="shelter-name">${escapeHtml(s.name)}</div>
      <div class="shelter-bar"><div class="shelter-bar-fill" style="width:${pct}%"></div></div>
      <div class="shelter-meta">${s.occupancy} / ${s.capacity} occupied (${pct}%)</div>
      <div class="shelter-resources">
        ${s.resources.water ? '<span class="res-pill">💧 Water</span>' : ''}
        ${s.resources.food ? '<span class="res-pill">🍲 Food</span>' : ''}
        ${s.resources.medical ? '<span class="res-pill">⛑ Medical</span>' : ''}
      </div>
      ${isEoc ? `
        <div class="shelter-edit">
          <button class="btn-icon-sm" data-shelter-dec="${s.id}">−</button>
          <span>Adjust occupancy</span>
          <button class="btn-icon-sm" data-shelter-inc="${s.id}">+</button>
        </div>` : ''}
    </div>`;
  }).join('');

  if (isEoc) {
    document.querySelectorAll('[data-shelter-inc]').forEach(btn => btn.addEventListener('click', () => {
      const s = getShelters().find(x => x.id === btn.dataset.shelterInc);
      updateShelterOccupancy(s.id, s.occupancy + 10);
      renderResources();
    }));
    document.querySelectorAll('[data-shelter-dec]').forEach(btn => btn.addEventListener('click', () => {
      const s = getShelters().find(x => x.id === btn.dataset.shelterDec);
      updateShelterOccupancy(s.id, s.occupancy - 10);
      renderResources();
    }));
  }
}

function unitIcon(type) {
  const icons = { fire: '🚒', medical: '🚑', police: '🚓', rescue: '🚁', hazmat: '☣', ngo: '🤝' };
  return icons[type] || '🚨';
}
function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

/* ============================== ALERTS ============================== */
function renderAlerts() {
  const alerts = getAlerts().sort((a,b) => b.issuedAt - a.issuedAt);
  const isEoc = state.role === 'eoc';
  document.getElementById('alerts-list').innerHTML = alerts.map(a => `
    <div class="alert-card ${a.active ? '' : 'expired'}" style="--sev-color:${SEVERITY[a.severity].color}">
      <div class="alert-card-top">
        <span class="tag" style="background:${DISASTER_TYPES[a.type].color}22;color:${DISASTER_TYPES[a.type].color}">${DISASTER_TYPES[a.type].label}</span>
        <span class="sev-badge" style="color:${SEVERITY[a.severity].color};border-color:${SEVERITY[a.severity].color}55">${SEVERITY[a.severity].label}</span>
      </div>
      <div class="alert-card-title">${escapeHtml(a.title)}</div>
      <div class="alert-card-area">📍 ${escapeHtml(a.area)}</div>
      <div class="alert-card-msg">${escapeHtml(a.message)}</div>
      <div class="alert-card-meta">Issued ${timeAgo(a.issuedAt)} · ${a.active ? 'Active' : 'Expired/Deactivated'}</div>
      ${isEoc && a.active ? `<button class="btn btn-sm btn-ghost" data-deactivate="${a.id}">Deactivate</button>` : ''}
    </div>
  `).join('') || `<div class="empty-state">No alerts issued yet.</div>`;

  if (isEoc) {
    document.querySelectorAll('[data-deactivate]').forEach(btn => btn.addEventListener('click', () => {
      deactivateAlert(btn.dataset.deactivate);
      toast('Alert deactivated.');
      renderAlerts();
    }));
  }
}

function initAlertForm() {
  const typeSel = document.getElementById('alert-type');
  Object.keys(DISASTER_TYPES).forEach(t => {
    const opt = document.createElement('option');
    opt.value = t; opt.textContent = DISASTER_TYPES[t].label;
    typeSel.appendChild(opt);
  });
  document.getElementById('alert-form').addEventListener('submit', e => {
    e.preventDefault();
    const title = document.getElementById('alert-title').value.trim();
    const message = document.getElementById('alert-message').value.trim();
    const area = document.getElementById('alert-area').value.trim();
    const type = document.getElementById('alert-type').value;
    const severity = document.getElementById('alert-severity').value;
    const duration = Number(document.getElementById('alert-duration').value) || 12;
    if (!title || !message || !area) { toast('Please fill in all alert fields.'); return; }
    createAlert({ title, message, area, type, severity, durationHours: duration });
    document.getElementById('alert-form').reset();
    toast('Alert broadcast.');
    renderAlerts();
  });
}

/* ============================== PROTOCOLS LIBRARY ============================== */
function renderProtocolsLibrary() {
  const wrap = document.getElementById('protocols-library');
  wrap.innerHTML = Object.keys(DISASTER_TYPES).map(type => {
    const info = DISASTER_TYPES[type];
    const protocol = PROTOCOLS[type];
    return `
      <details class="protocol-accordion">
        <summary style="border-left:4px solid ${info.color}">${info.label}</summary>
        <div class="protocol-body">
          <h5>Immediate Actions</h5><ul>${protocol.immediate.map(i=>`<li>${escapeHtml(i)}</li>`).join('')}</ul>
          <h5>Short-Term Actions</h5><ul>${protocol.shortTerm.map(i=>`<li>${escapeHtml(i)}</li>`).join('')}</ul>
          <h5>Long-Term Actions</h5><ul>${protocol.longTerm.map(i=>`<li>${escapeHtml(i)}</li>`).join('')}</ul>
        </div>
      </details>`;
  }).join('');
}

/* ============================== INIT ============================== */
function init() {
  seedIfNeeded();
  state.role = getRole();

  document.querySelectorAll('.nav-btn').forEach(btn => btn.addEventListener('click', () => setView(btn.dataset.view)));
  initRoleToggle();
  applyRole();
  initIncidentFilters();
  initReportForm();
  initDetailModal();
  initAlertForm();

  setView('dashboard');
}

document.addEventListener('DOMContentLoaded', init);