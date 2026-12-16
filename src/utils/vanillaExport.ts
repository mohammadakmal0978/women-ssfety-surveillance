export const VANILLA_HTML_CODE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>HerSignal — Women Safety Surveillance System</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <header class="topbar">
    <a href="#home" class="brand">HerSignal</a>
    <nav class="nav-links" aria-label="Primary Navigation">
      <a href="#home">Home</a>
      <a href="#surveillance">Surveillance</a>
      <a href="#report">Report</a>
      <a href="#admin">Admin</a>
      <a href="#contact">Contact</a>
    </nav>
    <button id="headerSosBtn" class="btn-sos" type="button">Emergency SOS</button>
  </header>

  <main class="container">
    <section id="home" class="hero">
      <div class="hero-copy">
        <p class="kicker">Women Safety Surveillance · Real-Time Campus Dispatch</p>
        <h1>Immediate protection and smart campus surveillance.</h1>
        <p class="subtitle">
          One-tap SOS panic triggers, live GPS coordinates, SMS &amp; ring alerts,
          and verified patrol dispatch in one coordinated safety portal.
        </p>
        <div class="hero-actions">
          <button id="heroSosBtn" class="btn-sos" type="button">Trigger SOS Panic Alert</button>
          <a href="#about" class="btn-outline">About System</a>
        </div>
      </div>
      <div class="sos-panel">
        <h2>SOS &amp; Deterrent Console</h2>
        <p id="gpsStatus" class="mono">GPS: Waiting for location check...</p>
        <div class="sos-controls">
          <button id="getGpsBtn" class="btn-dark" type="button">Detect GPS Location</button>
          <button id="sirenBtn" class="btn-outline" type="button">Start Deterrent Siren</button>
          <button id="fakeCallBtn" class="btn-outline" type="button">Fake Incoming Call</button>
        </div>
        <div id="sosActiveBox" class="alert-box hidden"></div>
      </div>
    </section>

    <section id="about" class="section">
      <h2>About the Safety System</h2>
      <div class="grid-3">
        <article class="card">
          <h3>01. GPS Panic Alert</h3>
          <p>Broadcasts live latitude/longitude and notifies trusted guardians by SMS and ring call.</p>
        </article>
        <article class="card">
          <h3>02. Live India &amp; Kolkata GPS</h3>
          <p>Monitors Shakti patrol units, Pink Police Booths, and 28 States + 8 UTs across India.</p>
        </article>
        <article class="card">
          <h3>03. Incident &amp; Admin Control</h3>
          <p>Logs anonymous or named reports with case IDs and Zero-FIR guidance.</p>
        </article>
      </div>
    </section>

    <section id="surveillance" class="section">
      <h2>Live Patrol &amp; Safe Zone Dispatch</h2>
      <div class="grid-2">
        <div class="patrol-card">
          <div class="patrol-header">
            <span class="mono">Shakti-01 · Lalbazar / Park Street (Kolkata)</span>
            <span class="status-live">Patrolling</span>
          </div>
          <p>Pink Booth Coverage: Active · ETA: 2 min</p>
        </div>
        <div class="patrol-card">
          <div class="patrol-header">
            <span class="mono">Durga-02 · Salt Lake Sector V (Kolkata)</span>
            <span class="status-live">Available</span>
          </div>
          <p>Pink Booth Coverage: Active · ETA: 3 min</p>
        </div>
      </div>
    </section>

    <section id="report" class="section">
      <h2>Report an Incident</h2>
      <form id="incidentForm" class="form-card">
        <label>
          Category
          <select id="incCategory" required>
            <option value="Suspicious Activity">Suspicious Activity</option>
            <option value="Harassment">Harassment</option>
            <option value="Stalking">Stalking</option>
            <option value="Poor Lighting">Poor Lighting</option>
          </select>
        </label>
        <label>
          Sector
          <input id="incSector" type="text" placeholder="e.g., Central Library Plaza" required />
        </label>
        <label>
          Description
          <textarea id="incDesc" rows="3" minlength="10" placeholder="Describe the incident..." required></textarea>
        </label>
        <button class="btn-dark" type="submit">Submit Incident Report</button>
      </form>
      <div id="incidentList" class="list-stack"></div>
    </section>

    <section id="admin" class="section">
      <h2>Admin Control Queue</h2>
      <div id="adminQueue" class="list-stack">
        <p class="muted">Active SOS alerts and submitted incidents appear here for triage.</p>
      </div>
    </section>

    <section id="contact" class="section">
      <h2>24/7 Helplines &amp; Contact</h2>
      <p>Campus Control: <strong>1800-11-1091</strong> · Women Helpline: <strong>1091</strong> · NCW: <strong>181</strong> · Emergency: <strong>112</strong> · Cyber: <strong>1930</strong></p>
      <form id="contactForm" class="form-card">
        <input id="contactName" type="text" placeholder="Your Name" required />
        <input id="contactEmail" type="email" placeholder="Your Email" required />
        <textarea id="contactMsg" rows="3" placeholder="Safety inquiry or feedback..." required></textarea>
        <button class="btn-dark" type="submit">Send Inquiry</button>
      </form>
      <p id="contactStatus" class="muted"></p>
    </section>
  </main>

  <footer class="footer">
    <span>HerSignal Women Safety Surveillance System</span>
    <span>24/7 Campus Protection</span>
  </footer>

  <script src="app.js"></script>
</body>
</html>`;

export const VANILLA_CSS_CODE = `:root {
  --bg: #f8fafc;
  --surface: #ffffff;
  --ink: #0f172a;
  --muted: #475569;
  --border: #e2e8f0;
  --rose: #e11d48;
  --rose-hover: #be123c;
  --emerald: #047857;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: system-ui, -apple-system, sans-serif;
  background: var(--bg);
  color: var(--ink);
  line-height: 1.55;
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2rem;
  padding: 0.9rem 2rem;
  background: rgba(255, 255, 255, 0.96);
  border-bottom: 1px solid var(--border);
}

.brand {
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--ink);
  text-decoration: none;
  white-space: nowrap;
}

.nav-links {
  display: flex;
  gap: 1.5rem;
}

.nav-links a {
  text-decoration: none;
  color: var(--muted);
  font-size: 0.9rem;
  font-weight: 500;
}

.nav-links a:hover {
  color: var(--ink);
}

.container {
  max-width: 1180px;
  margin: 0 auto;
  padding: 2rem 1.5rem 4rem;
}

.hero {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 1.5rem;
  margin-bottom: 3rem;
}

.hero-copy,
.sos-panel,
.card,
.form-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 1.75rem;
}

.kicker {
  font-size: 0.78rem;
  color: var(--muted);
  margin-bottom: 0.75rem;
}

h1 {
  font-size: clamp(1.9rem, 3.5vw, 2.8rem);
  line-height: 1.12;
  margin-bottom: 1rem;
}

h2 {
  font-size: 1.45rem;
  margin-bottom: 1rem;
}

.subtitle {
  color: var(--muted);
  margin-bottom: 1.5rem;
}

.hero-actions,
.sos-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

button,
.btn-outline {
  padding: 0.65rem 1.1rem;
  border-radius: 10px;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  border: 1px solid transparent;
}

.btn-sos {
  background: var(--rose);
  color: #ffffff;
}

.btn-sos:hover {
  background: var(--rose-hover);
}

.btn-dark {
  background: var(--ink);
  color: #ffffff;
}

.btn-outline {
  background: #ffffff;
  color: var(--ink);
  border-color: #cbd5e1;
}

.section {
  margin-top: 3rem;
}

.grid-3 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
}

.patrol-card {
  background: #0f172a;
  color: #f8fafc;
  border-radius: 14px;
  padding: 1.5rem;
}

.patrol-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.75rem;
}

.status-live {
  color: #34d399;
  font-size: 0.8rem;
}

.form-card {
  display: grid;
  gap: 0.9rem;
  max-width: 640px;
}

input,
select,
textarea {
  width: 100%;
  padding: 0.65rem 0.8rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.9rem;
}

.list-stack {
  display: grid;
  gap: 0.75rem;
  margin-top: 1rem;
}

.alert-box {
  margin-top: 1rem;
  padding: 1rem;
  border-radius: 10px;
  background: #fff1f2;
  border: 1px solid #fecdd3;
  color: #881337;
  font-size: 0.88rem;
}

.hidden {
  display: none;
}

.mono {
  font-family: ui-monospace, monospace;
  font-size: 0.82rem;
}

.muted {
  color: var(--muted);
  font-size: 0.88rem;
}

.footer {
  max-width: 1180px;
  margin: 0 auto;
  padding: 1.5rem;
  border-top: 1px solid var(--border);
  display: flex;
  justify-content: space-between;
  font-size: 0.85rem;
  color: var(--muted);
}

@media (max-width: 820px) {
  .hero,
  .grid-3,
  .grid-2 {
    grid-template-columns: 1fr;
  }
  .nav-links {
    display: none;
  }
}`;

export const VANILLA_JS_CODE = `// HerSignal Women Safety Surveillance — Standalone Client Logic
const state = {
  coords: { lat: 28.6145, lng: 77.2104 },
  alerts: [],
  incidents: [],
  sirenAudio: null,
  sirenTimer: null,
};

const gpsStatus = document.getElementById('gpsStatus');
const sosActiveBox = document.getElementById('sosActiveBox');
const adminQueue = document.getElementById('adminQueue');
const incidentList = document.getElementById('incidentList');

function detectLocation() {
  if (!navigator.geolocation) {
    gpsStatus.textContent = \`GPS Preset: \${state.coords.lat}, \${state.coords.lng}\`;
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      state.coords = {
        lat: Number(pos.coords.latitude.toFixed(5)),
        lng: Number(pos.coords.longitude.toFixed(5)),
      };
      gpsStatus.textContent = \`Live GPS: \${state.coords.lat}, \${state.coords.lng}\`;
    },
    () => {
      gpsStatus.textContent = \`Sector GPS: \${state.coords.lat}, \${state.coords.lng}\`;
    }
  );
}

function triggerSos() {
  const code = 'SOS-' + Math.floor(1000 + Math.random() * 9000);
  const entry = {
    code,
    lat: state.coords.lat,
    lng: state.coords.lng,
    time: new Date().toLocaleTimeString(),
    status: 'Active',
  };
  state.alerts.unshift(entry);
  sosActiveBox.classList.remove('hidden');
  sosActiveBox.textContent =
    \`\${entry.code} dispatched at \${entry.time} (GPS \${entry.lat}, \${entry.lng}). Shakti-01 patrol notified.\`;
  renderAdminQueue();
}

function toggleSiren() {
  const btn = document.getElementById('sirenBtn');
  if (state.sirenTimer) {
    clearInterval(state.sirenTimer);
    state.sirenTimer = null;
    if (state.sirenAudio) state.sirenAudio.close();
    state.sirenAudio = null;
    btn.textContent = 'Start Deterrent Siren';
    return;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.value = 720;
  gain.gain.value = 0.1;
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  let high = true;
  state.sirenAudio = ctx;
  state.sirenTimer = setInterval(() => {
    osc.frequency.setValueAtTime(high ? 1150 : 680, ctx.currentTime);
    high = !high;
  }, 400);
  btn.textContent = 'Stop Deterrent Siren';
}

function renderIncidents() {
  incidentList.innerHTML = '';
  state.incidents.forEach((inc) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.textContent = \`\${inc.caseId} · \${inc.category} (\${inc.sector}) — \${inc.description} [\${inc.status}]\`;
    incidentList.appendChild(card);
  });
}

function renderAdminQueue() {
  adminQueue.innerHTML = '';
  state.alerts.forEach((a) => {
    const row = document.createElement('div');
    row.className = 'card';
    row.textContent = \`\${a.code} · GPS \${a.lat}, \${a.lng} · Status: \${a.status}\`;
    adminQueue.appendChild(row);
  });
  state.incidents.forEach((inc) => {
    const row = document.createElement('div');
    row.className = 'card';
    row.textContent = \`\${inc.caseId} · \${inc.category} at \${inc.sector} · Status: \${inc.status}\`;
    adminQueue.appendChild(row);
  });
}

document.getElementById('headerSosBtn').addEventListener('click', triggerSos);
document.getElementById('heroSosBtn').addEventListener('click', triggerSos);
document.getElementById('getGpsBtn').addEventListener('click', detectLocation);
document.getElementById('sirenBtn').addEventListener('click', toggleSiren);
document.getElementById('fakeCallBtn').addEventListener('click', () => {
  setTimeout(() => {
    sosActiveBox.classList.remove('hidden');
    sosActiveBox.textContent = 'Incoming Call: Mom (Simulated Escort Call Active)';
  }, 3000);
});

document.getElementById('incidentForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const category = document.getElementById('incCategory').value;
  const sector = document.getElementById('incSector').value.trim();
  const description = document.getElementById('incDesc').value.trim();
  state.incidents.unshift({
    caseId: 'INC-' + Math.floor(1000 + Math.random() * 8999),
    category,
    sector,
    description,
    status: 'Pending',
  });
  e.target.reset();
  renderIncidents();
  renderAdminQueue();
});

document.getElementById('contactForm').addEventListener('submit', (e) => {
  e.preventDefault();
  document.getElementById('contactStatus').textContent = 'Inquiry submitted to Campus Safety Desk.';
  e.target.reset();
});`;
