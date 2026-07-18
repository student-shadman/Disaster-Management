'use strict';
/* ==========================================================================
   Sentinel EOC — Data Layer
   Standard, non-time-sensitive emergency management reference data
   (disaster categories + SOP checklists) plus demo seed records used only
   the first time the app runs (afterwards everything lives in localStorage).
   ========================================================================== */

const DISASTER_TYPES = {
  earthquake:  { label: "Earthquake",           color: "#B45309", icon: "quake" },
  flood:       { label: "Flood",                color: "#0EA5E9", icon: "flood" },
  cyclone:     { label: "Cyclone / Hurricane",  color: "#7C3AED", icon: "cyclone" },
  wildfire:    { label: "Wildfire",             color: "#E63946", icon: "fire" },
  industrial:  { label: "Industrial / Chemical",color: "#EAB308", icon: "industrial" },
  landslide:   { label: "Landslide",            color: "#78350F", icon: "landslide" },
  tsunami:     { label: "Tsunami",              color: "#155E75", icon: "tsunami" },
  pandemic:    { label: "Disease Outbreak",     color: "#16A34A", icon: "pandemic" },
  other:       { label: "Other Emergency",      color: "#64748B", icon: "other" }
};

const SEVERITY = {
  critical: { label: "Critical", color: "#E63946", weight: 4 },
  high:     { label: "High",     color: "#F77F00", weight: 3 },
  medium:   { label: "Medium",   color: "#FCBF49", weight: 2 },
  low:      { label: "Low",      color: "#52B788", weight: 1 }
};

const STATUS_FLOW = ["reported", "verified", "responding", "contained", "resolved"];
const STATUS_LABELS = {
  reported: "Reported", verified: "Verified", responding: "Responding",
  contained: "Contained", resolved: "Resolved"
};

/* ==========================================================================
   Standard Operating Procedure checklists per disaster type.
   General, widely-taught emergency-management practice (e.g. drop-cover-hold,
   triage principles, shelter-in-place vs evacuation) — not tied to any single
   jurisdiction's exact protocol. Presented as an educational/organizational
   template, not official regulatory guidance.
   ========================================================================== */
const PROTOCOLS = {
  earthquake: {
    immediate: [
      "Broadcast Drop-Cover-Hold public alert if shaking is ongoing",
      "Activate EOC and establish incident command",
      "Deploy search & rescue (SAR) teams to highest-density damage zones first",
      "Check for secondary hazards: gas leaks, fires, collapsed structures, downed power lines",
      "Establish triage points near affected zones (START triage method)",
      "Open emergency shelters and begin population accounting"
    ],
    shortTerm: [
      "Conduct structural assessments (red/yellow/green tagging) on buildings",
      "Set up temporary medical stations for non-critical injuries",
      "Restore critical communication lines and set up public information updates",
      "Coordinate mutual aid requests if local capacity is exceeded",
      "Begin utility safety checks (gas, water, electricity)"
    ],
    longTerm: [
      "Conduct damage assessment survey for recovery funding",
      "Plan phased reopening of infrastructure and transport routes",
      "Provide psychological first aid and mental health support",
      "Review and update building codes / retrofit priorities",
      "After-action review and protocol update"
    ]
  },
  flood: {
    immediate: [
      "Issue evacuation or shelter-in-place orders for low-lying areas",
      "Deploy water rescue teams and boats to stranded populations",
      "Close roads and bridges at risk of submersion",
      "Activate flood barriers / sandbag deployment in vulnerable zones",
      "Establish emergency shelters on higher ground"
    ],
    shortTerm: [
      "Monitor river/dam levels and issue updated bulletins",
      "Distribute clean drinking water and prevent contamination exposure",
      "Set up mobile medical units for waterborne illness monitoring",
      "Coordinate power shutoffs in flooded electrical zones",
      "Assess and pump out flooded critical facilities (hospitals, water plants)"
    ],
    longTerm: [
      "Conduct home habitability inspections before re-entry",
      "Deploy mold/sanitation remediation guidance",
      "Support livelihood and crop-loss recovery programs",
      "Review drainage infrastructure and floodplain policy",
      "After-action review and protocol update"
    ]
  },
  cyclone: {
    immediate: [
      "Issue storm warning and mandatory evacuation for coastal/high-risk zones",
      "Pre-position rescue and medical teams outside the direct-impact zone",
      "Secure critical infrastructure (power, hospitals, water treatment)",
      "Open and staff storm shelters ahead of landfall",
      "Suspend non-essential travel, flights, and public transit"
    ],
    shortTerm: [
      "Deploy debris-clearance and downed-line crews once winds subside",
      "Conduct rapid needs assessment across affected zones",
      "Restore emergency power to hospitals and shelters first",
      "Distribute emergency food, water, and tarpaulin/repair kits",
      "Set up missing-persons and family reunification desk"
    ],
    longTerm: [
      "Coordinate structural rebuilding and housing assistance",
      "Restore agriculture and fishing livelihoods where affected",
      "Review evacuation-zone mapping and shelter capacity for next season",
      "After-action review and protocol update"
    ]
  },
  wildfire: {
    immediate: [
      "Issue evacuation orders along the fire's projected path",
      "Deploy firefighting units, air tankers, and establish containment lines",
      "Set up evacuation shelters upwind and outside the smoke plume",
      "Issue air-quality health advisories for vulnerable populations",
      "Establish incident command post at a safe perimeter distance"
    ],
    shortTerm: [
      "Monitor containment percentage and adjust evacuation zones",
      "Coordinate mutual aid crews and aerial resource rotation",
      "Set up respiratory health monitoring stations",
      "Assess and protect critical infrastructure in the fire's path",
      "Provide livestock/pet evacuation support where possible"
    ],
    longTerm: [
      "Conduct burn-area damage assessment and erosion-risk review",
      "Support debris removal and rebuilding permits",
      "Review fuel-management and defensible-space policy",
      "After-action review and protocol update"
    ]
  },
  industrial: {
    immediate: [
      "Establish hazard perimeter and evacuate/shelter-in-place as appropriate",
      "Identify the hazardous material involved and notify hazmat teams",
      "Deploy hazmat-trained responders with appropriate PPE",
      "Set up decontamination stations at perimeter entry/exit points",
      "Alert nearby hospitals of potential mass casualty / exposure cases"
    ],
    shortTerm: [
      "Conduct air and water quality monitoring around the site",
      "Coordinate with facility operators/regulators on containment",
      "Provide public health guidance on exposure symptoms",
      "Manage controlled site access for investigation and cleanup crews"
    ],
    longTerm: [
      "Conduct environmental remediation and long-term exposure monitoring",
      "Support affected workers/residents with medical follow-up",
      "Review facility safety compliance and preventive regulation",
      "After-action review and protocol update"
    ]
  },
  landslide: {
    immediate: [
      "Evacuate areas below identified unstable slopes",
      "Deploy search & rescue teams for buried/trapped individuals",
      "Close roads through the affected and adjoining unstable areas",
      "Establish a geotechnical hazard assessment team on site"
    ],
    shortTerm: [
      "Monitor slope movement with available sensors/visual inspection",
      "Set up temporary shelter for displaced residents",
      "Clear debris from access roads for emergency vehicles",
      "Coordinate utility repair where lines were severed"
    ],
    longTerm: [
      "Conduct slope stabilization and drainage improvement works",
      "Review land-use and building restrictions in high-risk zones",
      "After-action review and protocol update"
    ]
  },
  tsunami: {
    immediate: [
      "Issue tsunami warning and immediate evacuation to higher ground",
      "Halt port, beach, and low-lying coastal operations",
      "Pre-position SAR and medical teams outside the inundation zone",
      "Open inland shelters and manage evacuation traffic flow"
    ],
    shortTerm: [
      "Conduct search & rescue in the inundation zone once safe to enter",
      "Assess and restore critical coastal infrastructure",
      "Provide clean water and sanitation to displaced populations",
      "Support debris clearance and hazard marking along the coastline"
    ],
    longTerm: [
      "Support housing and livelihood recovery for coastal communities",
      "Review early-warning system coverage and evacuation routes",
      "After-action review and protocol update"
    ]
  },
  pandemic: {
    immediate: [
      "Activate public health emergency operations and case reporting",
      "Issue public guidance on symptoms, hygiene, and reporting channels",
      "Establish testing/triage sites and isolation capacity",
      "Coordinate with hospitals on surge capacity planning"
    ],
    shortTerm: [
      "Scale up contact tracing and containment measures",
      "Distribute protective equipment to healthcare and essential workers",
      "Set up supply chain monitoring for medical resources",
      "Provide regular public risk-communication updates"
    ],
    longTerm: [
      "Support vaccination / treatment rollout as applicable",
      "Provide economic and mental health support programs",
      "Review public health infrastructure and preparedness gaps",
      "After-action review and protocol update"
    ]
  },
  other: {
    immediate: [
      "Establish incident command and assess scope of the emergency",
      "Deploy appropriate first responders to the affected area",
      "Notify relevant authorities and activate mutual aid if needed",
      "Establish public communication on immediate safety guidance"
    ],
    shortTerm: [
      "Conduct needs assessment and resource allocation",
      "Provide continued public updates on the response status",
      "Coordinate with relevant agencies for specialized support"
    ],
    longTerm: [
      "Conduct recovery planning as applicable",
      "After-action review and protocol update"
    ]
  }
};

/* ==========================================================================
   Seed demo data — used only to pre-populate the app on first run.
   ========================================================================== */
const SEED_INCIDENTS = [
  {
    id: "INC-1001", type: "flood", title: "Riverside District Flash Flood",
    description: "Rapid water rise along the Marne riverbank after sustained rainfall; several residential blocks reporting water entry.",
    severity: "critical", status: "responding",
    lat: 28.6139, lng: 77.2090, locationName: "Riverside District, Sector 12",
    reportedAt: Date.now() - 1000*60*60*5, reportedBy: "Citizen Report",
    affectedPopulationEstimate: 1200,
    casualties: { injured: 3, missing: 1, fatalities: 0 },
    assignedUnits: ["UNIT-2", "UNIT-5"],
    updates: [
      { time: Date.now() - 1000*60*60*5, author: "System", text: "Incident reported via citizen portal." },
      { time: Date.now() - 1000*60*60*4, author: "EOC Dispatch", text: "Verified via field patrol. Water rescue team dispatched." },
      { time: Date.now() - 1000*60*60*2, author: "Unit 2", text: "12 residents evacuated to Sector 12 Community Shelter." }
    ]
  },
  {
    id: "INC-1002", type: "wildfire", title: "Pine Ridge Wildfire",
    description: "Fast-moving brush fire spreading northeast, driven by high winds; approaching residential perimeter.",
    severity: "high", status: "responding",
    lat: 28.7041, lng: 77.1025, locationName: "Pine Ridge foothills",
    reportedAt: Date.now() - 1000*60*60*10, reportedBy: "Forest Watch Tower",
    affectedPopulationEstimate: 400,
    casualties: { injured: 0, missing: 0, fatalities: 0 },
    assignedUnits: ["UNIT-1"],
    updates: [
      { time: Date.now() - 1000*60*60*10, author: "System", text: "Detected by forest watch tower sensor." },
      { time: Date.now() - 1000*60*60*8, author: "EOC Dispatch", text: "Air tanker requested from regional command." }
    ]
  },
  {
    id: "INC-1003", type: "industrial", title: "Chemical Storage Leak — North Industrial Park",
    description: "Ammonia leak reported at cold-storage facility; localized evacuation in progress.",
    severity: "high", status: "verified",
    lat: 28.6304, lng: 77.2177, locationName: "North Industrial Park, Unit 14",
    reportedAt: Date.now() - 1000*60*60*2, reportedBy: "Facility Operator",
    affectedPopulationEstimate: 80,
    casualties: { injured: 2, missing: 0, fatalities: 0 },
    assignedUnits: [],
    updates: [
      { time: Date.now() - 1000*60*60*2, author: "System", text: "Reported by facility safety officer." },
      { time: Date.now() - 1000*60*60*1, author: "EOC Dispatch", text: "Hazmat team en route, perimeter being established." }
    ]
  },
  {
    id: "INC-1004", type: "earthquake", title: "M4.8 Tremor — Eastern Suburbs",
    description: "Moderate tremor reported; minor structural damage reported in older buildings.",
    severity: "medium", status: "contained",
    lat: 28.5950, lng: 77.2500, locationName: "Eastern Suburbs",
    reportedAt: Date.now() - 1000*60*60*30, reportedBy: "Seismic Monitoring Network",
    affectedPopulationEstimate: 3000,
    casualties: { injured: 5, missing: 0, fatalities: 0 },
    assignedUnits: ["UNIT-3"],
    updates: [
      { time: Date.now() - 1000*60*60*30, author: "System", text: "Seismic alert triggered automatically." },
      { time: Date.now() - 1000*60*60*26, author: "Unit 3", text: "Structural assessment underway; 2 buildings yellow-tagged." },
      { time: Date.now() - 1000*60*60*10, author: "EOC Dispatch", text: "Situation stable, downgraded to contained." }
    ]
  },
  {
    id: "INC-1005", type: "cyclone", title: "Cyclone Nira — Coastal Advisory",
    description: "Category 2 cyclone tracking toward the coast; landfall expected within 18 hours.",
    severity: "critical", status: "verified",
    lat: 28.5, lng: 77.35, locationName: "Coastal Zone A",
    reportedAt: Date.now() - 1000*60*60*1, reportedBy: "Meteorological Department",
    affectedPopulationEstimate: 15000,
    casualties: { injured: 0, missing: 0, fatalities: 0 },
    assignedUnits: [],
    updates: [
      { time: Date.now() - 1000*60*60*1, author: "System", text: "Advisory issued by meteorological department." }
    ]
  },
  {
    id: "INC-1006", type: "landslide", title: "Hillview Road Landslide",
    description: "Minor landslide following heavy rain; single-lane road blocked, no reported casualties.",
    severity: "low", status: "resolved",
    lat: 28.66, lng: 77.18, locationName: "Hillview Road, KM 4",
    reportedAt: Date.now() - 1000*60*60*72, reportedBy: "Highway Patrol",
    affectedPopulationEstimate: 20,
    casualties: { injured: 0, missing: 0, fatalities: 0 },
    assignedUnits: ["UNIT-4"],
    updates: [
      { time: Date.now() - 1000*60*60*72, author: "System", text: "Reported by highway patrol." },
      { time: Date.now() - 1000*60*60*68, author: "Unit 4", text: "Debris cleared, road reopened to single-lane traffic." },
      { time: Date.now() - 1000*60*60*60, author: "EOC Dispatch", text: "Marked resolved after follow-up inspection." }
    ]
  }
];

const SEED_UNITS = [
  { id: "UNIT-1", name: "Fire & Rescue Alpha",  type: "fire",     status: "deployed",  lat: 28.705, lng: 77.10, currentIncidentId: "INC-1002" },
  { id: "UNIT-2", name: "Water Rescue Team 1",  type: "rescue",   status: "deployed",  lat: 28.615, lng: 77.21, currentIncidentId: "INC-1001" },
  { id: "UNIT-3", name: "Urban SAR Team",       type: "rescue",   status: "available", lat: 28.596, lng: 77.25, currentIncidentId: null },
  { id: "UNIT-4", name: "Highway Response Unit",type: "police",   status: "available", lat: 28.66,  lng: 77.18, currentIncidentId: null },
  { id: "UNIT-5", name: "Medical Response Team 2", type: "medical", status: "deployed", lat: 28.614, lng: 77.209, currentIncidentId: "INC-1001" },
  { id: "UNIT-6", name: "Hazmat Response Unit", type: "hazmat",   status: "available", lat: 28.63,  lng: 77.22, currentIncidentId: null },
  { id: "UNIT-7", name: "NGO Relief Corps",     type: "ngo",      status: "available", lat: 28.60,  lng: 77.20, currentIncidentId: null },
  { id: "UNIT-8", name: "Air Support Unit",     type: "fire",     status: "available", lat: 28.68,  lng: 77.12, currentIncidentId: null }
];

const SEED_SHELTERS = [
  { id: "SHL-1", name: "Sector 12 Community Shelter", lat: 28.617, lng: 77.213, capacity: 500, occupancy: 210, resources: { water: true, food: true, medical: true } },
  { id: "SHL-2", name: "Eastern Suburbs High School",  lat: 28.598, lng: 77.252, capacity: 300, occupancy: 40,  resources: { water: true, food: true, medical: false } },
  { id: "SHL-3", name: "Coastal Zone Evacuation Center", lat: 28.51, lng: 77.34, capacity: 2000, occupancy: 0, resources: { water: true, food: true, medical: true } },
  { id: "SHL-4", name: "Hillview Community Hall",      lat: 28.655, lng: 77.185, capacity: 150, occupancy: 0,  resources: { water: true, food: false, medical: false } }
];

const SEED_ALERTS = [
  {
    id: "ALT-1", type: "cyclone", severity: "critical",
    title: "Mandatory Evacuation — Coastal Zone A",
    message: "Cyclone Nira is expected to make landfall within 18 hours. All residents of Coastal Zone A must evacuate to designated shelters immediately.",
    area: "Coastal Zone A", issuedAt: Date.now() - 1000*60*60*1, expiresAt: Date.now() + 1000*60*60*24, active: true
  },
  {
    id: "ALT-2", type: "flood", severity: "high",
    title: "Flood Warning — Riverside District",
    message: "Water levels continue to rise along the Marne riverbank. Residents in low-lying areas should move to higher ground.",
    area: "Riverside District", issuedAt: Date.now() - 1000*60*60*5, expiresAt: Date.now() + 1000*60*60*12, active: true
  },
  {
    id: "ALT-3", type: "wildfire", severity: "high",
    title: "Air Quality Advisory — Pine Ridge Area",
    message: "Smoke from the Pine Ridge wildfire is affecting air quality. Sensitive groups should remain indoors with windows closed.",
    area: "Pine Ridge & surrounding areas", issuedAt: Date.now() - 1000*60*60*8, expiresAt: Date.now() + 1000*60*60*6, active: true
  }
];