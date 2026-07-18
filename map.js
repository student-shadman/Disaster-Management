'use strict';
/* ==========================================================================
   Sentinel EOC — Map Module (Leaflet.js)
   Note: base map tiles require an internet connection, same as any live
   mapping tool (Google Maps, OSM, etc). Everything else in this app works
   fully offline.
   ========================================================================== */

let sentinelMap = null;
let markerLayers = { incidents: null, units: null, shelters: null };

function initMap(containerId) {
  if (sentinelMap) return sentinelMap;
  sentinelMap = L.map(containerId, { zoomControl: true }).setView([28.62, 77.21], 11);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18
  }).addTo(sentinelMap);

  markerLayers.incidents = L.layerGroup().addTo(sentinelMap);
  markerLayers.units = L.layerGroup().addTo(sentinelMap);
  markerLayers.shelters = L.layerGroup().addTo(sentinelMap);

  return sentinelMap;
}

function incidentDivIcon(incident) {
  const color = SEVERITY[incident.severity].color;
  const pulse = (incident.severity === 'critical' || incident.severity === 'high') ? 'pulse' : '';
  return L.divIcon({
    className: '',
    html: `<div class="map-pin ${pulse}" style="--pin-color:${color}"><span>!</span></div>`,
    iconSize: [26, 26], iconAnchor: [13, 26]
  });
}
function unitDivIcon(unit) {
  const color = unit.status === 'deployed' ? '#F77F00' : '#52B788';
  return L.divIcon({
    className: '',
    html: `<div class="map-unit" style="--pin-color:${color}">▲</div>`,
    iconSize: [20, 20], iconAnchor: [10, 10]
  });
}
function shelterDivIcon() {
  return L.divIcon({
    className: '',
    html: `<div class="map-shelter">⌂</div>`,
    iconSize: [22, 22], iconAnchor: [11, 11]
  });
}

function renderMapLayers(opts) {
  if (!sentinelMap) return;
  const { incidents, units, shelters, onIncidentClick } = opts;

  markerLayers.incidents.clearLayers();
  markerLayers.units.clearLayers();
  markerLayers.shelters.clearLayers();

  incidents.forEach(inc => {
    const marker = L.marker([inc.lat, inc.lng], { icon: incidentDivIcon(inc) });
    marker.bindPopup(`
      <div class="map-popup">
        <strong>${inc.title}</strong><br/>
        <span class="pill" style="background:${SEVERITY[inc.severity].color}">${SEVERITY[inc.severity].label}</span>
        <span class="pill-outline">${STATUS_LABELS[inc.status]}</span>
        <p>${inc.locationName}</p>
        <button class="map-popup-btn" data-open-incident="${inc.id}">View details</button>
      </div>
    `);
    marker.on('popupopen', () => {
      const btn = document.querySelector(`[data-open-incident="${inc.id}"]`);
      if (btn) btn.addEventListener('click', () => onIncidentClick(inc.id));
    });
    markerLayers.incidents.addLayer(marker);
  });

  units.forEach(u => {
    const marker = L.marker([u.lat, u.lng], { icon: unitDivIcon(u) });
    marker.bindPopup(`<div class="map-popup"><strong>${u.name}</strong><p>${u.status === 'deployed' ? 'Deployed to ' + (u.currentIncidentId || '') : 'Available'}</p></div>`);
    markerLayers.units.addLayer(marker);
  });

  shelters.forEach(s => {
    const marker = L.marker([s.lat, s.lng], { icon: shelterDivIcon() });
    marker.bindPopup(`<div class="map-popup"><strong>${s.name}</strong><p>Occupancy: ${s.occupancy} / ${s.capacity}</p></div>`);
    markerLayers.shelters.addLayer(marker);
  });
}

function flyToIncident(incident) {
  if (!sentinelMap) return;
  sentinelMap.flyTo([incident.lat, incident.lng], 14, { duration: 0.8 });
}

function invalidateMapSize() {
  if (sentinelMap) setTimeout(() => sentinelMap.invalidateSize(), 200);
}