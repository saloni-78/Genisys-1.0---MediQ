// ─── MediQ Frontend Application ───────────────────────────────────
const API = '';
const socket = io();
let charts = {};
let selectedMonitorPatient = null;
let lastDiagnosisData = null;

// ─── NAVIGATION ───────────────────────────────────────────────────
const viewTitles = {
  dashboard: 'Dashboard Overview', patients: 'Patient Management', registration: 'Smart Patient Registration',
  diagnosis: 'AI-Powered Diagnosis', appointments: 'Appointment Scheduling', queue: 'Smart Queue Management',
  monitoring: 'Real-Time Monitoring', emergency: 'Emergency Triage', records: 'Digital Health Records',
  beds: 'Bed Management System', doctors: 'Doctor Dashboard'
};

function switchView(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  const el = document.getElementById('view-' + view);
  const nav = document.querySelector(`[data-view="${view}"]`);
  if (el) el.classList.add('active');
  if (nav) nav.classList.add('active');
  document.getElementById('pageTitle').textContent = viewTitles[view] || view;
  if (view === 'dashboard') loadDashboard();
  if (view === 'patients') loadPatients();
  if (view === 'diagnosis') { loadPatientSelect('diagnosisPatient'); loadSymptoms(); }
  if (view === 'appointments') { loadAppointments(); loadPatientSelect('appt-patient'); loadDoctorSelect(); }
  if (view === 'queue') loadQueue();
  if (view === 'monitoring') loadPatientSelect('monitorPatient');
  if (view === 'emergency') { loadEmergencyCases(); loadPatientSelect('emerg-patient'); loadSymptoms('emergSymptoms'); }
  if (view === 'records') loadPatientSelect('recordsPatient');
  if (view === 'beds') loadBeds();
  if (view === 'doctors') loadDoctors();
  document.getElementById('sidebar').classList.remove('open');
}

document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', e => { e.preventDefault(); switchView(link.dataset.view); });
});
document.getElementById('mobileToggle')?.addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

// ─── THEME TOGGLE ─────────────────────────────────────────────────
function initTheme() {
  const saved = localStorage.getItem('mediq-theme') || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
  updateThemeIcon(saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('mediq-theme', next);
  updateThemeIcon(next);
}

function updateThemeIcon(theme) {
  const icon = document.getElementById('themeIcon');
  if (icon) icon.className = theme === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
}

document.getElementById('themeToggle')?.addEventListener('click', toggleTheme);

// ─── API HELPERS ──────────────────────────────────────────────────
async function api(path, opts = {}) {
  const res = await fetch(API + path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json();
}

const recentToasts = {};
const TOAST_DEDUP_MS = 30000;

function showToast(msg, type = 'success') {
  const now = Date.now();
  if (recentToasts[msg] && (now - recentToasts[msg]) < TOAST_DEDUP_MS) return;
  recentToasts[msg] = now;
  const container = document.getElementById('toastContainer');
  while (container.children.length >= 3) container.removeChild(container.firstChild);
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  const icons = { success: 'check-circle', error: 'times-circle', warning: 'exclamation-triangle', info: 'info-circle' };
  toast.innerHTML = `<i class="fas fa-${icons[type] || 'info-circle'}"></i> ${msg}`;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3500);
}

// ─── NOTIFICATION CENTER ──────────────────────────────────────────
let notifCount = 0;
const notifications = [];

function addNotification(msg, type = 'info') {
  notifications.unshift({ msg, type, time: new Date() });
  if (notifications.length > 50) notifications.pop();
  notifCount++;
  const badge = document.getElementById('notifBadge');
  if (badge) badge.textContent = notifCount;
  renderNotifications();
}

function renderNotifications() {
  const list = document.getElementById('notifList');
  if (!list) return;
  if (notifications.length === 0) {
    list.innerHTML = '<p class="notif-empty">No notifications yet</p>';
    return;
  }
  list.innerHTML = notifications.slice(0, 30).map(n => {
    const ago = getTimeAgo(n.time);
    return `<div class="notif-item notif-${n.type}"><div class="notif-item-text">${n.msg}</div><div class="notif-item-time">${ago}</div></div>`;
  }).join('');
}

function getTimeAgo(date) {
  const s = Math.floor((Date.now() - date.getTime()) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function toggleNotifPanel() {
  const panel = document.getElementById('notifPanel');
  panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
}

function clearNotifications() {
  notifications.length = 0;
  notifCount = 0;
  document.getElementById('notifBadge').textContent = '0';
  renderNotifications();
}

// Close notif panel on outside click
document.addEventListener('click', e => {
  const panel = document.getElementById('notifPanel');
  const bell = document.getElementById('notificationBell');
  if (panel && panel.style.display === 'block' && !panel.contains(e.target) && !bell.contains(e.target)) {
    panel.style.display = 'none';
  }
});

// ─── PATIENT SELECT HELPERS ───────────────────────────────────────
async function loadPatientSelect(selectId) {
  const patients = await api('/api/patients');
  const sel = document.getElementById(selectId);
  if (!sel) return;
  sel.innerHTML = '<option value="">Select Patient</option>' +
    patients.map(p => `<option value="${p.id}">${p.id} - ${p.name} (${p.age}/${p.gender})</option>`).join('');
}

async function loadDoctorSelect() {
  const docs = await api('/api/doctors');
  const sel = document.getElementById('appt-doctor');
  if (!sel) return;
  sel.innerHTML = '<option value="">Select Doctor</option>' +
    docs.map(d => `<option value="${d.name}">${d.name} - ${d.specialty}</option>`).join('');
}

// ─── DASHBOARD ────────────────────────────────────────────────────
let dashboardRefreshTimer = null;

function updateStatWithAnimation(elId, newValue) {
  const el = document.getElementById(elId);
  if (!el) return;
  const oldValue = el.textContent;
  if (String(oldValue) !== String(newValue)) {
    el.textContent = newValue;
    el.style.transition = 'none';
    el.style.transform = 'scale(1.15)';
    el.style.color = '#6366f1';
    requestAnimationFrame(() => {
      el.style.transition = 'transform 0.4s ease, color 0.4s ease';
      el.style.transform = 'scale(1)';
      el.style.color = '';
    });
  }
}

async function loadDashboard(pushData) {
  const s = pushData || await api('/api/dashboard/stats');
  updateStatWithAnimation('statPatients', s.totalPatients);
  updateStatWithAnimation('statAppointments', s.todayAppointments);
  updateStatWithAnimation('statQueue', s.waitingQueue);
  updateStatWithAnimation('statEmergency', s.emergencyCases);
  updateStatWithAnimation('statDiagnoses', s.totalDiagnoses);
  updateStatWithAnimation('statCritical', s.criticalPatients);
  updateStatWithAnimation('statDoctors', s.doctorsAvailable);
  updateStatWithAnimation('statAvgWait', s.avgWaitTime);

  if (charts.dept) charts.dept.destroy();
  const deptCtx = document.getElementById('deptChart')?.getContext('2d');
  if (deptCtx && s.departmentStats.length) {
    charts.dept = new Chart(deptCtx, {
      type: 'doughnut',
      data: { labels: s.departmentStats.map(d => d.department), datasets: [{ data: s.departmentStats.map(d => d.count), backgroundColor: ['#6366f1','#10b981','#f59e0b','#ef4444','#3b82f6','#a855f7','#14b8a6','#ec4899'], borderWidth: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: '#94a3b8', padding: 15, font: { size: 11 } } } } }
    });
  }

  if (charts.severity) charts.severity.destroy();
  const sevCtx = document.getElementById('severityChart')?.getContext('2d');
  if (sevCtx && s.severityDist.length) {
    const colors = { Critical: '#ef4444', High: '#f59e0b', Moderate: '#3b82f6', Low: '#10b981' };
    charts.severity = new Chart(sevCtx, {
      type: 'bar',
      data: { labels: s.severityDist.map(d => d.severity), datasets: [{ label: 'Cases', data: s.severityDist.map(d => d.count), backgroundColor: s.severityDist.map(d => colors[d.severity] || '#6366f1'), borderRadius: 8, borderSkipped: false }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: '#94a3b8' }, grid: { display: false } }, y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(99,102,241,0.08)' } } } }
    });
  }

  const tbody = document.getElementById('recentPatientsTable');
  if (tbody) {
    tbody.innerHTML = (s.recentPatients || []).map(p =>
      `<tr><td>${p.id}</td><td>${p.name}</td><td>${p.age}</td><td>${p.gender}</td><td>${p.blood_group || '-'}</td></tr>`
    ).join('');
  }

  // Start auto-refresh polling when dashboard is active
  startDashboardPolling();
}

function startDashboardPolling() {
  stopDashboardPolling();
  dashboardRefreshTimer = setInterval(() => {
    if (document.getElementById('view-dashboard')?.classList.contains('active')) {
      loadDashboard();
    } else {
      stopDashboardPolling();
    }
  }, 10000); // refresh every 10 seconds as fallback
}

function stopDashboardPolling() {
  if (dashboardRefreshTimer) {
    clearInterval(dashboardRefreshTimer);
    dashboardRefreshTimer = null;
  }
}

// ─── PATIENTS ─────────────────────────────────────────────────────
async function loadPatients(search = '') {
  const patients = await api('/api/patients' + (search ? `?search=${search}` : ''));
  const tbody = document.getElementById('patientsTable');
  tbody.innerHTML = patients.map(p => `
    <tr>
      <td><strong>${p.id}</strong></td><td>${p.name}</td><td>${p.age}</td><td>${p.gender}</td>
      <td>${p.phone || '-'}</td><td>${p.blood_group || '-'}</td><td>${(p.medical_history || 'None').substring(0, 30)}</td>
      <td><button class="btn btn-primary btn-sm" onclick="viewPatientRecord('${p.id}')"><i class="fas fa-eye"></i></button>
      <button class="btn btn-success btn-sm" onclick="startDiagnosis('${p.id}')"><i class="fas fa-brain"></i></button>
      <button class="btn btn-warning btn-sm" onclick="showRiskScore('${p.id}')"><i class="fas fa-shield-alt"></i></button></td>
    </tr>`).join('');
}

document.getElementById('patientSearch')?.addEventListener('input', e => loadPatients(e.target.value));

function viewPatientRecord(id) {
  switchView('records');
  setTimeout(() => { document.getElementById('recordsPatient').value = id; loadPatientRecord(id); }, 200);
}

function startDiagnosis(id) {
  switchView('diagnosis');
  setTimeout(() => { document.getElementById('diagnosisPatient').value = id; }, 200);
}

// ─── REGISTRATION ─────────────────────────────────────────────────
document.getElementById('registrationForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  const data = Object.fromEntries(new FormData(form));
  data.age = parseInt(data.age);
  try {
    const res = await api('/api/patients', { method: 'POST', body: JSON.stringify(data) });
    if (res.id) { showToast(`Patient ${res.name} registered! ID: ${res.id}`); form.reset(); switchView('patients'); }
    else showToast(res.error || 'Registration failed', 'error');
  } catch (err) { showToast('Registration failed', 'error'); }
});

// ─── AI DIAGNOSIS ─────────────────────────────────────────────────
async function loadSymptoms(gridId = 'symptomsGrid') {
  const symptoms = await api('/api/symptoms');
  const grid = document.getElementById(gridId);
  if (!grid) return;
  grid.innerHTML = symptoms.map(s => `
    <div class="symptom-chip" data-id="${s.id}" data-value="${s.id}">
      <i class="fas fa-${s.severity >= 4 ? 'exclamation-circle' : 'circle'}" style="font-size:0.6rem;color:${s.severity >= 4 ? '#ef4444' : s.severity >= 2 ? '#f59e0b' : '#10b981'}"></i>
      ${s.label}
    </div>`).join('');
  grid.querySelectorAll('.symptom-chip').forEach(chip => {
    chip.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); chip.classList.toggle('selected'); });
  });
}

document.getElementById('runDiagnosis')?.addEventListener('click', async () => {
  const patientId = document.getElementById('diagnosisPatient').value;
  if (!patientId) return showToast('Select a patient', 'warning');
  const selected = [...document.querySelectorAll('#symptomsGrid .symptom-chip.selected')].map(el => el.dataset.value);
  if (!selected.length) return showToast('Select at least one symptom', 'warning');

  const btn = document.getElementById('runDiagnosis');
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyzing...';
  btn.disabled = true;

  try {
    const res = await api('/api/diagnosis', { method: 'POST', body: JSON.stringify({ patient_id: patientId, symptoms: selected }) });
    lastDiagnosisData = { ...res, patient_id: patientId };
    const resultDiv = document.getElementById('diagnosisResult');
    resultDiv.style.display = 'block';

    const sevClass = res.severity.toLowerCase();
    const sevColors = { critical: '#ef4444', high: '#f59e0b', moderate: '#3b82f6', low: '#10b981' };

    document.getElementById('diagnosisResultContent').innerHTML = `
      <div class="severity-badge severity-${sevClass}"><i class="fas fa-${sevClass === 'critical' ? 'skull-crossbones' : sevClass === 'high' ? 'exclamation-triangle' : 'info-circle'}"></i> ${res.severity} (${res.severity_score}/10)</div>
      <div class="severity-meter"><div class="severity-fill" style="width:${res.severity_score*10}%;background:${sevColors[sevClass]}"></div></div>
      <div class="result-section"><h4>Possible Conditions</h4><div class="result-tags">${(res.possible_conditions||[]).map(c=>`<span class="result-tag">${c}</span>`).join('')}</div></div>
      <div class="result-section"><h4>Recommended Specialty</h4><div class="result-tags">${(res.all_specialties||[]).map(s=>`<span class="result-tag">${s}</span>`).join('')}</div></div>
      <div class="result-section"><h4>Recommended Tests</h4><div class="result-tags">${(res.recommended_tests||[]).map(t=>`<span class="result-tag">${t}</span>`).join('')}</div></div>
      <div class="result-section"><h4>AI Notes</h4><p class="ai-notes">${res.ai_notes || ''}</p></div>`;

    // Load treatment protocol
    loadTreatmentProtocol(res.possible_conditions || []);

    // Show action buttons
    document.getElementById('diagnosisActions').style.display = 'flex';
    showToast('AI Analysis complete!', 'info');
  } catch (err) { showToast('Analysis failed', 'error'); }
  btn.innerHTML = '<i class="fas fa-magic"></i> Run AI Analysis';
  btn.disabled = false;
});

// ─── TREATMENT PROTOCOL ───────────────────────────────────────────
async function loadTreatmentProtocol(conditions) {
  const section = document.getElementById('treatmentProtocolSection');
  if (!section || !conditions.length) return;
  try {
    const res = await api('/api/treatment-protocol', { method: 'POST', body: JSON.stringify({ conditions }) });
    if (res.protocols && res.protocols.length) {
      section.style.display = 'block';
      section.innerHTML = res.protocols.map(p => `
        <div class="protocol-card">
          <h4><i class="fas fa-clipboard-list"></i> Treatment Protocol: ${p.condition}</h4>
          <div style="margin-top:0.5rem">
            <strong style="font-size:0.78rem;color:var(--danger)">Immediate Actions:</strong>
            <ul class="protocol-list">${p.immediate.map(i => `<li>${i}</li>`).join('')}</ul>
          </div>
          <div style="margin-top:0.5rem">
            <strong style="font-size:0.78rem;color:var(--info)">Required Tests:</strong>
            <ul class="protocol-list">${p.tests.map(t => `<li>${t}</li>`).join('')}</ul>
          </div>
          <div style="margin-top:0.5rem;font-size:0.82rem">
            <span style="color:var(--text-secondary)">Specialist:</span> <strong>${p.specialist}</strong> &bull;
            <span style="color:var(--text-secondary)">Follow-up:</span> <strong>${p.followUp}</strong>
          </div>
        </div>`).join('');
    }
  } catch (err) { /* silently fail */ }
}

// ─── AI PRESCRIPTION GENERATOR ────────────────────────────────────
async function generatePrescription() {
  if (!lastDiagnosisData) return showToast('Run diagnosis first', 'warning');
  const btn = document.getElementById('genPrescriptionBtn');
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generating...';
  btn.disabled = true;

  try {
    const res = await api('/api/prescriptions/generate', {
      method: 'POST',
      body: JSON.stringify({
        patient_id: lastDiagnosisData.patient_id,
        conditions: lastDiagnosisData.preliminary_diagnosis || lastDiagnosisData.possible_conditions?.join(', '),
        doctor_name: 'Dr. Vikram Singh'
      })
    });

    const content = document.getElementById('prescriptionContent');
    content.innerHTML = `
      <div class="prescription-card">
        <div class="rx-header">
          <h2>℞ MediQ Hospital</h2>
          <p style="font-size:0.78rem;color:var(--text-muted)">AI-Generated Prescription • ${new Date().toLocaleDateString()}</p>
        </div>
        <div class="rx-patient-info">
          <div><span>Patient:</span> <strong>${res.patient.name}</strong></div>
          <div><span>Age/Gender:</span> <strong>${res.patient.age}/${res.patient.gender}</strong></div>
          <div><span>Blood Group:</span> <strong>${res.patient.blood_group || 'N/A'}</strong></div>
          <div><span>Allergies:</span> <strong>${res.patient.allergies || 'None'}</strong></div>
          <div><span>Conditions:</span> <strong>${res.conditions.join(', ')}</strong></div>
          <div><span>Doctor:</span> <strong>${res.doctor}</strong></div>
        </div>
        ${res.allergyWarnings.length ? res.allergyWarnings.map(w => `<div class="rx-warning allergy"><i class="fas fa-exclamation-triangle"></i> <strong>ALLERGY ALERT:</strong> ${w.drug} conflicts with known allergy to ${w.allergy}</div>`).join('') : ''}
        ${res.interactions.length ? res.interactions.map(i => `<div class="rx-warning interaction"><i class="fas fa-exclamation-circle"></i> <strong>Drug Interaction (${i.severity}):</strong> ${i.drug1} ↔ ${i.drug2} — ${i.note}</div>`).join('') : ''}
        <table class="rx-med-table">
          <thead><tr><th>Medication</th><th>Dosage</th><th>Frequency</th><th>Duration</th></tr></thead>
          <tbody>${res.medications.map(m => `<tr><td><strong>${m.name}</strong></td><td>${m.dosage}</td><td>${m.frequency}</td><td>${m.duration}</td></tr>`).join('')}</tbody>
        </table>
        <p style="font-size:0.75rem;color:var(--text-muted);margin-top:1rem;text-align:center">⚕️ AI-generated prescription. Must be reviewed and approved by a licensed physician.</p>
      </div>`;

    document.getElementById('prescriptionModal').style.display = 'grid';
    showToast('Prescription generated!', 'success');
  } catch (err) { showToast('Failed to generate prescription', 'error'); }
  btn.innerHTML = '<i class="fas fa-prescription"></i> AI Prescription';
  btn.disabled = false;
}

function closePrescriptionModal() {
  document.getElementById('prescriptionModal').style.display = 'none';
}

function printPrescription() {
  const content = document.getElementById('prescriptionContent').innerHTML;
  const win = window.open('', '_blank');
  win.document.write(`<html><head><title>Prescription</title><style>body{font-family:Inter,sans-serif;padding:2rem;color:#1e293b}table{width:100%;border-collapse:collapse}th,td{padding:8px;border:1px solid #e2e8f0;text-align:left}th{background:#f1f5f9}.rx-header{text-align:center;margin-bottom:1rem}.rx-warning{padding:8px;margin:8px 0;border-radius:6px;font-size:13px}.rx-warning.allergy{background:#fee2e2;border:1px solid #fca5a5;color:#dc2626}.rx-warning.interaction{background:#fef3c7;border:1px solid #fcd34d;color:#d97706}</style></head><body>${content}</body></html>`);
  win.document.close();
  win.print();
}

// ─── AI HEALTH RISK SCORE ─────────────────────────────────────────
async function viewPatientRisk() {
  if (!lastDiagnosisData) return showToast('Run diagnosis first', 'warning');
  showRiskScore(lastDiagnosisData.patient_id);
}

async function showRiskScore(patientId) {
  try {
    const res = await api(`/api/patients/${patientId}/risk-score`);
    const content = document.getElementById('riskContent');
    content.innerHTML = `
      <div class="risk-gauge">
        <div class="risk-score-circle" style="background:conic-gradient(${res.riskColor} ${res.riskScore * 3.6}deg, var(--bg-secondary) 0deg)">
          <div class="risk-score-value" style="color:${res.riskColor}">${res.riskScore}</div>
        </div>
        <div class="risk-score-label" style="color:${res.riskColor}">${res.riskLevel} Risk</div>
        <p style="font-size:0.78rem;color:var(--text-muted);margin-top:0.5rem">${res.patient_name} • ${res.totalDiagnoses} diagnoses • ${res.emergencyVisits} emergencies</p>
      </div>
      <div class="risk-factors-list">
        <h4 style="font-size:0.85rem;margin-bottom:0.75rem;color:var(--text-secondary)"><i class="fas fa-exclamation-circle"></i> Risk Factors</h4>
        ${res.riskFactors.map(f => `
          <div class="risk-factor-item">
            <span>${f.factor}</span>
            <span class="risk-factor-score" style="background:${f.impact === 'High' ? 'rgba(239,68,68,0.15);color:#ef4444' : 'rgba(59,130,246,0.15);color:#3b82f6'}">+${f.score}</span>
          </div>`).join('')}
      </div>
      <div class="risk-recommendations">
        <h4><i class="fas fa-lightbulb"></i> AI Recommendations</h4>
        ${res.recommendations.map(r => `<div class="risk-rec-item"><i class="fas fa-check-circle" style="color:var(--success)"></i> ${r}</div>`).join('')}
      </div>`;
    document.getElementById('riskModal').style.display = 'grid';
  } catch (err) { showToast('Failed to load risk score', 'error'); }
}

// ─── APPOINTMENTS ─────────────────────────────────────────────────
async function loadAppointments() {
  const appts = await api('/api/appointments');
  const tbody = document.getElementById('appointmentsTable');
  tbody.innerHTML = appts.map(a => `
    <tr>
      <td>${a.id}</td><td>${a.patient_name || a.patient_id}</td><td>${a.doctor_name}</td><td>${a.department}</td>
      <td>${a.date}</td><td>${a.time}</td>
      <td><span class="status-badge status-${a.status}">${a.status}</span></td>
      <td>${a.status === 'scheduled' ? `<button class="btn btn-success btn-sm" onclick="updateApptStatus('${a.id}','completed')"><i class="fas fa-check"></i></button>
        <button class="btn btn-danger btn-sm" onclick="updateApptStatus('${a.id}','cancelled')"><i class="fas fa-times"></i></button>` : ''}</td>
    </tr>`).join('');
}

document.getElementById('showNewApptForm')?.addEventListener('click', () => {
  document.getElementById('newApptForm').style.display = 'block';
});

document.getElementById('appointmentForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  try {
    const res = await api('/api/appointments', { method: 'POST', body: JSON.stringify(data) });
    if (res.id) { showToast('Appointment scheduled!'); e.target.reset(); document.getElementById('newApptForm').style.display = 'none'; loadAppointments(); }
  } catch (err) { showToast('Failed to schedule', 'error'); }
});

async function updateApptStatus(id, status) {
  await api(`/api/appointments/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
  showToast(`Appointment ${status}`);
  loadAppointments();
}

// ─── QUEUE ────────────────────────────────────────────────────────
async function loadQueue() {
  const queue = await api('/api/queue');
  let counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  queue.forEach(q => counts[q.priority] = (counts[q.priority] || 0) + 1);
  document.getElementById('qCritical').textContent = counts[1];
  document.getElementById('qHigh').textContent = counts[2];
  document.getElementById('qNormal').textContent = counts[3];
  document.getElementById('qLow').textContent = counts[4];

  const priorityColors = { 1: '#ef4444', 2: '#f59e0b', 3: '#3b82f6', 4: '#10b981' };
  const priorityBg = { 1: 'rgba(239,68,68,0.15)', 2: 'rgba(245,158,11,0.15)', 3: 'rgba(59,130,246,0.15)', 4: 'rgba(16,185,129,0.15)' };

  document.getElementById('queueList').innerHTML = queue.map((q, i) => `
    <div class="queue-item priority-${q.priority}">
      <div class="queue-patient-info">
        <span style="font-size:1.5rem;font-weight:800;color:var(--text-muted);min-width:40px">#${i + 1}</span>
        <div>
          <strong>${q.patient_name}</strong>
          <div style="font-size:0.8rem;color:var(--text-secondary)">${q.patient_age}y/${q.patient_gender} • ${q.blood_group || ''} • ${q.department}</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:1rem">
        <span class="queue-priority" style="background:${priorityBg[q.priority]};color:${priorityColors[q.priority]}">${q.priority_label}</span>
        <span class="queue-wait"><i class="fas fa-clock"></i> ${q.estimated_wait} min</span>
        <button class="btn btn-success btn-sm" onclick="completeQueue(${q.id})"><i class="fas fa-check"></i> Done</button>
      </div>
    </div>`).join('') || '<p style="color:var(--text-muted);text-align:center;padding:2rem">Queue is empty</p>';
}

async function completeQueue(id) {
  await api(`/api/queue/${id}/status`, { method: 'PUT', body: JSON.stringify({ status: 'completed' }) });
  showToast('Patient served'); loadQueue();
}

// ─── MONITORING ───────────────────────────────────────────────────
document.getElementById('monitorPatient')?.addEventListener('change', e => {
  selectedMonitorPatient = e.target.value;
  if (selectedMonitorPatient) loadVitals(selectedMonitorPatient);
});

async function loadVitals(patientId) {
  const vitals = await api(`/api/vitals/${patientId}`);
  if (vitals.length) updateVitalsDisplay(vitals[0]);
  renderVitalsChart(vitals.reverse());
}

function updateVitalsDisplay(v) {
  document.getElementById('vitalHR').textContent = v.heart_rate;
  document.getElementById('vitalBP').textContent = `${v.systolic_bp}/${v.diastolic_bp}`;
  document.getElementById('vitalSpO2').textContent = `${v.spo2}%`;
  document.getElementById('vitalTemp').textContent = `${v.temperature}°F`;
  document.getElementById('vitalRR').textContent = v.respiratory_rate;
  const hrCard = document.querySelector('.vital-hr');
  const spo2Card = document.querySelector('.vital-spo2');
  hrCard?.classList.toggle('vital-alert', v.heart_rate > 120 || v.heart_rate < 55);
  spo2Card?.classList.toggle('vital-alert', v.spo2 < 92);
}

function renderVitalsChart(vitals) {
  if (charts.vitals) charts.vitals.destroy();
  const ctx = document.getElementById('vitalsTimelineChart')?.getContext('2d');
  if (!ctx || !vitals.length) return;
  const labels = vitals.map((_, i) => `T-${vitals.length - i}`);
  charts.vitals = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: 'Heart Rate', data: vitals.map(v => v.heart_rate), borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,0.1)', tension: 0.4, fill: true },
        { label: 'SpO2', data: vitals.map(v => v.spo2), borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,0.1)', tension: 0.4, fill: true },
        { label: 'Systolic BP', data: vitals.map(v => v.systolic_bp), borderColor: '#a855f7', backgroundColor: 'rgba(168,85,247,0.1)', tension: 0.4, fill: true },
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#94a3b8', padding: 15 } } },
      scales: { x: { ticks: { color: '#64748b' }, grid: { color: 'rgba(99,102,241,0.06)' } }, y: { ticks: { color: '#64748b' }, grid: { color: 'rgba(99,102,241,0.06)' } } }
    }
  });
}

// ─── EMERGENCY ────────────────────────────────────────────────────
document.getElementById('emergencyForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  const symptoms = [...document.querySelectorAll('#emergSymptoms .symptom-chip.selected')].map(el => el.dataset.value);
  if (symptoms.length) data.symptoms = symptoms;
  try {
    const res = await api('/api/emergency', { method: 'POST', body: JSON.stringify(data) });
    if (res.id) { showToast('Emergency case reported!', 'warning'); e.target.reset(); document.querySelectorAll('#emergSymptoms .selected').forEach(c => c.classList.remove('selected')); loadEmergencyCases(); }
  } catch (err) { showToast('Failed to report', 'error'); }
});

async function loadEmergencyCases() {
  const cases = await api('/api/emergency');
  const triageColors = { red: '#ef4444', orange: '#f97316', yellow: '#eab308', green: '#22c55e' };
  const triageBg = { red: 'rgba(239,68,68,0.15)', orange: 'rgba(249,115,22,0.15)', yellow: 'rgba(234,179,8,0.15)', green: 'rgba(34,197,94,0.15)' };

  document.getElementById('emergencyCases').innerHTML = cases.map(c => `
    <div class="emergency-case-card triage-${c.triage_color}-card">
      <div class="case-header">
        <div>
          <strong style="font-size:1.05rem">${c.patient_name}</strong>
          <span style="font-size:0.82rem;color:var(--text-secondary);margin-left:0.75rem">${c.patient_age}y/${c.patient_gender || ''}</span>
        </div>
        <span class="case-triage-badge" style="background:${triageBg[c.triage_color]};color:${triageColors[c.triage_color]}">${c.triage_level}</span>
      </div>
      <p style="font-size:0.88rem;color:var(--text-secondary);margin-bottom:0.5rem">${c.description}</p>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span style="font-size:0.78rem;color:var(--text-muted)">Severity: ${c.severity_score}/10 • Assigned: ${c.assigned_doctor || 'N/A'}</span>
        <span class="status-badge status-${c.status}">${c.status}</span>
      </div>
    </div>`).join('') || '<p style="color:var(--text-muted);text-align:center;padding:2rem">No emergency cases</p>';
}

// ─── BED MANAGEMENT ───────────────────────────────────────────────
async function loadBeds() {
  const [beds, stats] = await Promise.all([api('/api/beds'), api('/api/beds/stats')]);

  document.getElementById('bedStatsGrid').innerHTML = `
    <div class="bed-stat-card"><h4>Total Beds</h4><div class="bed-stat-value" style="color:var(--primary-light)">${stats.total}</div></div>
    <div class="bed-stat-card"><h4>Occupied</h4><div class="bed-stat-value" style="color:var(--danger)">${stats.occupied}</div>
      <div class="bed-occupancy-bar"><div class="bed-occupancy-fill" style="width:${stats.occupancyRate}%"></div></div>
      <p style="font-size:0.72rem;color:var(--text-muted);margin-top:4px">${stats.occupancyRate}% occupancy</p></div>
    <div class="bed-stat-card"><h4>Available</h4><div class="bed-stat-value" style="color:var(--success)">${stats.available}</div></div>
    <div class="bed-stat-card"><h4>Maintenance</h4><div class="bed-stat-value" style="color:var(--warning)">${stats.maintenance}</div></div>`;

  // Group by ward
  const wards = {};
  beds.forEach(b => {
    if (!wards[b.ward]) wards[b.ward] = [];
    wards[b.ward].push(b);
  });

  document.getElementById('bedWardSections').innerHTML = Object.entries(wards).map(([ward, wardBeds]) => {
    const occ = wardBeds.filter(b => b.status === 'occupied').length;
    const total = wardBeds.length;
    return `
      <div class="bed-ward-section">
        <h3><i class="fas fa-hospital"></i> ${ward} <span style="font-size:0.78rem;color:var(--text-muted);font-weight:400;margin-left:0.5rem">${occ}/${total} occupied</span></h3>
        <div class="bed-grid">${wardBeds.map(b => `
          <div class="bed-item bed-${b.status}">
            <i class="fas fa-bed"></i>
            <div class="bed-number">${b.bed_number}</div>
            <div class="bed-patient">${b.status === 'occupied' ? (b.patient_name || 'Patient') : b.status === 'maintenance' ? '🔧 Maintenance' : '✓ Available'}</div>
          </div>`).join('')}
        </div>
      </div>`;
  }).join('');
}

// ─── DOCTORS DASHBOARD ────────────────────────────────────────────
document.getElementById('showAddDoctorForm')?.addEventListener('click', () => {
  document.getElementById('addDoctorCard').style.display = 'block';
});

document.getElementById('addDoctorForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  try {
    const res = await api('/api/doctors', { method: 'POST', body: JSON.stringify(data) });
    if (res.id) {
      showToast(`Doctor ${res.name} added successfully!`);
      e.target.reset();
      document.getElementById('addDoctorCard').style.display = 'none';
      loadDoctors();
    } else {
      showToast(res.error || 'Failed to add doctor', 'error');
    }
  } catch (err) { showToast('Failed to add doctor', 'error'); }
});

async function loadDoctors() {
  const doctors = await api('/api/doctors');
  document.getElementById('doctorsGrid').innerHTML = doctors.map(d => `
    <div class="doctor-card">
      <div class="doctor-avatar ${d.available ? 'available' : 'unavailable'}"><i class="fas fa-user-md"></i></div>
      <div class="doctor-info">
        <h4>${d.name}</h4>
        <p>${d.specialty} • ${d.department}</p>
        <p style="font-size:0.75rem;color:var(--text-muted)"><i class="fas fa-phone"></i> ${d.phone || 'N/A'} &bull; <i class="fas fa-envelope"></i> ${d.email || 'N/A'}</p>
        <span class="doctor-status ${d.available ? 'online' : 'offline'}">
          <i class="fas fa-circle" style="font-size:0.5rem"></i> ${d.available ? 'Available' : 'Unavailable'}
        </span>
      </div>
      <div class="doctor-toggle" style="display:flex;gap:0.4rem;flex-wrap:wrap">
        <button class="btn ${d.available ? 'btn-danger' : 'btn-success'} btn-sm" onclick="toggleDoctorAvailability('${d.id}', ${d.available ? 0 : 1})" title="${d.available ? 'Set Unavailable' : 'Set Available'}">
          <i class="fas fa-${d.available ? 'toggle-on' : 'toggle-off'}"></i>
        </button>
        <button class="btn btn-primary btn-sm" onclick="editDoctor('${d.id}')" title="Edit"><i class="fas fa-edit"></i></button>
        <button class="btn btn-danger btn-sm" onclick="deleteDoctor('${d.id}', '${d.name.replace(/'/g, "\\'")}')" title="Delete"><i class="fas fa-trash"></i></button>
      </div>
    </div>`).join('') || '<p style="color:var(--text-muted);text-align:center;padding:2rem">No doctors found. Add one above!</p>';
}

async function toggleDoctorAvailability(id, available) {
  await api(`/api/doctors/${id}/availability`, { method: 'PUT', body: JSON.stringify({ available }) });
  showToast(`Doctor ${available ? 'set available' : 'set unavailable'}`);
  loadDoctors();
}

async function editDoctor(id) {
  const doctors = await api('/api/doctors');
  const doc = doctors.find(d => d.id === id);
  if (!doc) return showToast('Doctor not found', 'error');
  document.getElementById('edit-doc-id').value = doc.id;
  document.getElementById('edit-doc-name').value = doc.name;
  document.getElementById('edit-doc-specialty').value = doc.specialty;
  document.getElementById('edit-doc-department').value = doc.department;
  document.getElementById('edit-doc-phone').value = doc.phone || '';
  document.getElementById('edit-doc-email').value = doc.email || '';
  document.getElementById('editDoctorModal').style.display = 'grid';
}

document.getElementById('editDoctorForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const id = document.getElementById('edit-doc-id').value;
  const data = Object.fromEntries(new FormData(e.target));
  try {
    const res = await api(`/api/doctors/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    if (res.id) {
      showToast(`Doctor ${res.name} updated!`);
      document.getElementById('editDoctorModal').style.display = 'none';
      loadDoctors();
    } else {
      showToast(res.error || 'Failed to update', 'error');
    }
  } catch (err) { showToast('Failed to update doctor', 'error'); }
});

async function deleteDoctor(id, name) {
  if (!confirm(`Are you sure you want to remove ${name}?`)) return;
  try {
    const res = await api(`/api/doctors/${id}`, { method: 'DELETE' });
    if (res.success) {
      showToast(`Doctor ${name} removed`);
      loadDoctors();
    } else {
      showToast(res.error || 'Failed to remove', 'error');
    }
  } catch (err) { showToast('Failed to remove doctor', 'error'); }
}

// ─── RECORDS ──────────────────────────────────────────────────────
document.getElementById('recordsPatient')?.addEventListener('change', e => {
  if (e.target.value) loadPatientRecord(e.target.value);
});

async function loadPatientRecord(id) {
  const p = await api(`/api/patients/${id}`);
  const container = document.getElementById('patientRecordDetail');

  container.innerHTML = `
    <div class="detail-header">
      <div class="patient-avatar-lg"><i class="fas fa-user"></i></div>
      <div class="detail-info">
        <h2>${p.name} <span style="font-size:0.85rem;color:var(--text-muted)">(${p.id})</span></h2>
        <div class="detail-meta">
          <span><i class="fas fa-birthday-cake"></i> ${p.age} years</span>
          <span><i class="fas fa-venus-mars"></i> ${p.gender}</span>
          <span><i class="fas fa-tint"></i> ${p.blood_group || 'N/A'}</span>
          <span><i class="fas fa-phone"></i> ${p.phone || 'N/A'}</span>
        </div>
        <div style="margin-top:0.75rem;display:flex;gap:0.5rem;flex-wrap:wrap">
          <button class="btn btn-primary btn-sm" onclick="showRiskScore('${p.id}')"><i class="fas fa-shield-alt"></i> Risk Score</button>
          <button class="btn btn-success btn-sm" onclick="exportReport('${p.id}')"><i class="fas fa-file-export"></i> Export Report</button>
        </div>
      </div>
    </div>
    <div class="records-grid">
      <div class="card">
        <h3><i class="fas fa-notes-medical"></i> Medical Info</h3>
        <div class="record-item"><strong>History:</strong> ${p.medical_history || 'None'}</div>
        <div class="record-item"><strong>Allergies:</strong> ${p.allergies || 'None'}</div>
        ${p.vitals ? `<div class="record-item"><strong>Latest Vitals:</strong> HR: ${p.vitals.heart_rate} | BP: ${p.vitals.systolic_bp}/${p.vitals.diastolic_bp} | SpO2: ${p.vitals.spo2}%</div>` : ''}
      </div>
      <div class="card">
        <h3><i class="fas fa-brain"></i> Diagnoses (${(p.diagnoses||[]).length})</h3>
        ${(p.diagnoses||[]).map(d => `<div class="record-item"><span class="status-badge status-${d.severity==='Critical'?'active':'scheduled'}">${d.severity}</span> ${d.preliminary_diagnosis}<br><small style="color:var(--text-muted)">${d.created_at}</small></div>`).join('') || '<p style="color:var(--text-muted)">No diagnoses</p>'}
      </div>
      <div class="card">
        <h3><i class="fas fa-calendar-check"></i> Appointments (${(p.appointments||[]).length})</h3>
        ${(p.appointments||[]).map(a => `<div class="record-item"><span class="status-badge status-${a.status}">${a.status}</span> ${a.doctor_name} • ${a.department}<br><small style="color:var(--text-muted)">${a.date} ${a.time}</small></div>`).join('') || '<p style="color:var(--text-muted)">No appointments</p>'}
      </div>
      <div class="card">
        <h3><i class="fas fa-prescription"></i> Prescriptions (${(p.prescriptions||[]).length})</h3>
        ${(p.prescriptions||[]).map(rx => `<div class="record-item">${rx.doctor_name}<br><small style="color:var(--text-muted)">${rx.created_at}</small></div>`).join('') || '<p style="color:var(--text-muted)">No prescriptions</p>'}
      </div>
    </div>`;
}

// ─── EXPORT PATIENT REPORT ────────────────────────────────────────
async function exportReport(patientId) {
  try {
    const r = await api(`/api/patients/${patientId}/report`);
    const p = r.patient;
    const win = window.open('', '_blank');
    win.document.write(`<html><head><title>Patient Report - ${p.name}</title>
    <style>body{font-family:Inter,Arial,sans-serif;padding:2rem;color:#1e293b;max-width:900px;margin:0 auto}h1{color:#4f46e5;border-bottom:3px solid #4f46e5;padding-bottom:0.5rem}h2{color:#6366f1;margin-top:1.5rem;font-size:1.1rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.3rem}table{width:100%;border-collapse:collapse;margin:0.5rem 0}th{background:#f1f5f9;padding:8px;text-align:left;font-size:12px;text-transform:uppercase;color:#64748b}td{padding:8px;border-bottom:1px solid #e2e8f0;font-size:13px}.badge{display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:600}.info-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0.5rem 0}.info-grid div{font-size:13px}.gen{text-align:center;color:#94a3b8;font-size:11px;margin-top:2rem;border-top:1px solid #e2e8f0;padding-top:1rem}</style></head><body>
    <h1>🏥 MediQ Patient Report</h1>
    <div class="info-grid">
      <div><strong>Name:</strong> ${p.name}</div><div><strong>ID:</strong> ${p.id}</div>
      <div><strong>Age:</strong> ${p.age}</div><div><strong>Gender:</strong> ${p.gender}</div>
      <div><strong>Blood Group:</strong> ${p.blood_group||'N/A'}</div><div><strong>Phone:</strong> ${p.phone||'N/A'}</div>
      <div><strong>Medical History:</strong> ${p.medical_history||'None'}</div><div><strong>Allergies:</strong> ${p.allergies||'None'}</div>
    </div>
    ${r.vitals.length ? `<h2>📊 Recent Vitals</h2><table><thead><tr><th>HR</th><th>BP</th><th>SpO2</th><th>Temp</th><th>RR</th><th>Recorded</th></tr></thead><tbody>${r.vitals.slice(0,5).map(v=>`<tr><td>${v.heart_rate}</td><td>${v.systolic_bp}/${v.diastolic_bp}</td><td>${v.spo2}%</td><td>${v.temperature}°F</td><td>${v.respiratory_rate}</td><td>${v.recorded_at}</td></tr>`).join('')}</tbody></table>` : ''}
    ${r.diagnoses.length ? `<h2>🧠 Diagnoses</h2><table><thead><tr><th>Severity</th><th>Diagnosis</th><th>Date</th></tr></thead><tbody>${r.diagnoses.map(d=>`<tr><td>${d.severity}</td><td>${d.preliminary_diagnosis}</td><td>${d.created_at}</td></tr>`).join('')}</tbody></table>` : ''}
    ${r.prescriptions.length ? `<h2>💊 Prescriptions</h2><table><thead><tr><th>Doctor</th><th>Date</th></tr></thead><tbody>${r.prescriptions.map(rx=>`<tr><td>${rx.doctor_name}</td><td>${rx.created_at}</td></tr>`).join('')}</tbody></table>` : ''}
    ${r.appointments.length ? `<h2>📅 Appointments</h2><table><thead><tr><th>Doctor</th><th>Date</th><th>Time</th><th>Status</th></tr></thead><tbody>${r.appointments.map(a=>`<tr><td>${a.doctor_name}</td><td>${a.date}</td><td>${a.time}</td><td>${a.status}</td></tr>`).join('')}</tbody></table>` : ''}
    <div class="gen">Generated by MediQ AI Healthcare System • ${new Date().toLocaleString()}</div>
    </body></html>`);
    win.document.close();
    showToast('Report exported!', 'success');
  } catch(err) { showToast('Failed to export report', 'error'); }
}

// ─── AI CHATBOT ───────────────────────────────────────────────────
function toggleChatbot() {
  const panel = document.getElementById('chatbotPanel');
  panel.style.display = panel.style.display === 'none' ? 'flex' : 'none';
}

async function sendChat() {
  const input = document.getElementById('chatInput');
  const msg = input.value.trim();
  if (!msg) return;
  input.value = '';

  const messages = document.getElementById('chatMessages');
  messages.innerHTML += `<div class="chat-msg user"><div class="chat-avatar"><i class="fas fa-user"></i></div><div class="chat-bubble">${msg}</div></div>`;
  messages.innerHTML += `<div class="chat-msg assistant" id="chatTyping"><div class="chat-avatar"><i class="fas fa-robot"></i></div><div class="chat-bubble"><div class="chat-typing"><span></span><span></span><span></span></div></div></div>`;
  messages.scrollTop = messages.scrollHeight;

  try {
    const res = await api('/api/chat', { method: 'POST', body: JSON.stringify({ message: msg }) });
    document.getElementById('chatTyping')?.remove();
    const formatted = res.response.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
    messages.innerHTML += `<div class="chat-msg assistant"><div class="chat-avatar"><i class="fas fa-robot"></i></div><div class="chat-bubble">${formatted}</div></div>`;
  } catch (err) {
    document.getElementById('chatTyping')?.remove();
    messages.innerHTML += `<div class="chat-msg assistant"><div class="chat-avatar"><i class="fas fa-robot"></i></div><div class="chat-bubble">Sorry, I'm having trouble connecting. Please try again.</div></div>`;
  }
  messages.scrollTop = messages.scrollHeight;
}

// ─── SOCKET.IO REAL-TIME ──────────────────────────────────────────
socket.on('vitals_update', data => {
  if (selectedMonitorPatient && data.patient_id === selectedMonitorPatient) {
    updateVitalsDisplay(data);
  }
});

socket.on('vitals_alert', data => {
  showToast(`⚠️ Critical vitals for patient ${data.patient_id}: ${data.alert}`, 'warning');
  addNotification(`Critical vitals for patient ${data.patient_id}`, 'warning');
});

socket.on('emergency_alert', data => {
  document.getElementById('emergencyAlertText').textContent =
    `Patient: ${data.patient_name} (${data.patient_age}y) - Triage: ${data.triage_level} - Score: ${data.severity_score}/10`;
  document.getElementById('emergencyOverlay').style.display = 'grid';
  showToast('🚨 New emergency case reported!', 'error');
  addNotification(`Emergency: ${data.patient_name} - ${data.triage_level}`, 'error');
});

socket.on('patient_registered', data => {
  showToast(`New patient registered: ${data.name}`, 'info');
  addNotification(`New patient: ${data.name}`, 'info');
});

socket.on('queue_updated', () => {
  if (document.getElementById('view-queue').classList.contains('active')) loadQueue();
});

socket.on('new_diagnosis', () => {
  addNotification('New AI diagnosis completed', 'success');
});

socket.on('appointment_created', () => {
  if (document.getElementById('view-appointments')?.classList.contains('active')) loadAppointments();
});

// ─── REAL-TIME DASHBOARD UPDATES ──────────────────────────────────
socket.on('dashboard_stats_updated', (data) => {
  // Only update if dashboard view is currently active
  if (document.getElementById('view-dashboard')?.classList.contains('active')) {
    loadDashboard(data);
  }
});

// ─── INIT ─────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  loadDashboard();
});
