'use strict';
/* ==========================================================================
   Sentinel EOC — Storage Layer
   Wraps localStorage with JSON helpers and seeds demo data on first run.
   Everything after first load is fully offline (map tiles are the one
   exception — those need internet, same as any real mapping tool).
   ========================================================================== */

const DB_KEYS = {
  incidents: "sentinel.incidents",
  units: "sentinel.units",
  shelters: "sentinel.shelters",
  alerts: "sentinel.alerts",
  checklists: "sentinel.checklists",
  seeded: "sentinel.seeded",
  role: "sentinel.role",
  nextIncidentNum: "sentinel.nextIncidentNum"
};

const DB = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { console.error("Storage write failed", e); return false; }
  }
};

function seedIfNeeded() {
  if (DB.get(DB_KEYS.seeded, false)) return;
  DB.set(DB_KEYS.incidents, SEED_INCIDENTS);
  DB.set(DB_KEYS.units, SEED_UNITS);
  DB.set(DB_KEYS.shelters, SEED_SHELTERS);
  DB.set(DB_KEYS.alerts, SEED_ALERTS);
  DB.set(DB_KEYS.checklists, {});
  DB.set(DB_KEYS.nextIncidentNum, 1007);
  DB.set(DB_KEYS.seeded, true);
}

/* ---------------------------- Incidents ---------------------------- */
function getIncidents() { return DB.get(DB_KEYS.incidents, []); }
function saveIncidents(list) { DB.set(DB_KEYS.incidents, list); }
function getIncident(id) { return getIncidents().find(i => i.id === id) || null; }

function createIncident(data) {
  const list = getIncidents();
  const num = DB.get(DB_KEYS.nextIncidentNum, 1000);
  const incident = {
    id: "INC-" + num,
    type: data.type, title: data.title, description: data.description || "",
    severity: data.severity, status: "reported",
    lat: data.lat, lng: data.lng, locationName: data.locationName || "Unspecified location",
    reportedAt: Date.now(), reportedBy: data.reportedBy || "Citizen Report",
    affectedPopulationEstimate: data.affectedPopulationEstimate || 0,
    casualties: { injured: 0, missing: 0, fatalities: 0 },
    assignedUnits: [],
    updates: [{ time: Date.now(), author: data.reportedBy || "Citizen Report", text: "Incident reported." }]
  };
  list.unshift(incident);
  saveIncidents(list);
  DB.set(DB_KEYS.nextIncidentNum, num + 1);
  return incident;
}

function updateIncidentStatus(id, status, author) {
  const list = getIncidents();
  const inc = list.find(i => i.id === id);
  if (!inc) return null;
  inc.status = status;
  inc.updates.push({ time: Date.now(), author: author || "EOC Dispatch", text: `Status changed to "${STATUS_LABELS[status]}".` });
  saveIncidents(list);
  return inc;
}

function addIncidentLog(id, text, author) {
  const list = getIncidents();
  const inc = list.find(i => i.id === id);
  if (!inc) return null;
  inc.updates.push({ time: Date.now(), author: author || "EOC Dispatch", text });
  saveIncidents(list);
  return inc;
}

function updateIncidentCasualties(id, casualties) {
  const list = getIncidents();
  const inc = list.find(i => i.id === id);
  if (!inc) return null;
  inc.casualties = casualties;
  saveIncidents(list);
  return inc;
}

function assignUnitToIncident(unitId, incidentId) {
  const units = getUnits();
  const unit = units.find(u => u.id === unitId);
  if (!unit) return;
  // free from previous incident
  if (unit.currentIncidentId) {
    const list = getIncidents();
    const prev = list.find(i => i.id === unit.currentIncidentId);
    if (prev) prev.assignedUnits = prev.assignedUnits.filter(x => x !== unitId);
    saveIncidents(list);
  }
  unit.currentIncidentId = incidentId;
  unit.status = incidentId ? "deployed" : "available";
  saveUnits(units);
  if (incidentId) {
    const list = getIncidents();
    const inc = list.find(i => i.id === incidentId);
    if (inc && !inc.assignedUnits.includes(unitId)) {
      inc.assignedUnits.push(unitId);
      inc.updates.push({ time: Date.now(), author: "EOC Dispatch", text: `${unit.name} assigned to this incident.` });
    }
    saveIncidents(list);
  }
}

/* ------------------------------ Units ------------------------------ */
function getUnits() { return DB.get(DB_KEYS.units, []); }
function saveUnits(list) { DB.set(DB_KEYS.units, list); }

/* ----------------------------- Shelters ----------------------------- */
function getShelters() { return DB.get(DB_KEYS.shelters, []); }
function saveShelters(list) { DB.set(DB_KEYS.shelters, list); }
function updateShelterOccupancy(id, occupancy) {
  const list = getShelters();
  const s = list.find(x => x.id === id);
  if (!s) return;
  s.occupancy = Math.max(0, Math.min(s.capacity, occupancy));
  saveShelters(list);
}

/* ------------------------------ Alerts ------------------------------ */
function getAlerts() { return DB.get(DB_KEYS.alerts, []); }
function saveAlerts(list) { DB.set(DB_KEYS.alerts, list); }
function createAlert(data) {
  const list = getAlerts();
  const alert = {
    id: "ALT-" + (list.length + Date.now() % 1000),
    type: data.type, severity: data.severity, title: data.title,
    message: data.message, area: data.area,
    issuedAt: Date.now(), expiresAt: Date.now() + (data.durationHours || 12) * 3600000,
    active: true
  };
  list.unshift(alert);
  saveAlerts(list);
  return alert;
}
function deactivateAlert(id) {
  const list = getAlerts();
  const a = list.find(x => x.id === id);
  if (a) a.active = false;
  saveAlerts(list);
}

/* ----------------------------- Checklists ----------------------------- */
function getChecklistState(incidentId) {
  const all = DB.get(DB_KEYS.checklists, {});
  return all[incidentId] || {};
}
function setChecklistItem(incidentId, phase, index, checked) {
  const all = DB.get(DB_KEYS.checklists, {});
  if (!all[incidentId]) all[incidentId] = {};
  const key = phase + "-" + index;
  all[incidentId][key] = checked;
  DB.set(DB_KEYS.checklists, all);
}

/* ------------------------------- Role -------------------------------- */
function getRole() { return DB.get(DB_KEYS.role, "eoc"); }
function setRole(role) { DB.set(DB_KEYS.role, role); }