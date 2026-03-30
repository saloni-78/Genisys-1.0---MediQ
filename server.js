const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const Database = require('better-sqlite3');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── DATABASE SETUP ───────────────────────────────────────────────
const db = new Database(path.join(__dirname, 'healthcare.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS patients (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    age INTEGER,
    gender TEXT,
    phone TEXT,
    email TEXT,
    blood_group TEXT,
    address TEXT,
    emergency_contact TEXT,
    medical_history TEXT,
    allergies TEXT,
    registered_at TEXT DEFAULT (datetime('now')),
    status TEXT DEFAULT 'active'
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id TEXT PRIMARY KEY,
    patient_id TEXT,
    doctor_name TEXT,
    department TEXT,
    date TEXT,
    time TEXT,
    status TEXT DEFAULT 'scheduled',
    notes TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (patient_id) REFERENCES patients(id)
  );

  CREATE TABLE IF NOT EXISTS diagnoses (
    id TEXT PRIMARY KEY,
    patient_id TEXT,
    symptoms TEXT,
    severity TEXT,
    severity_score INTEGER,
    preliminary_diagnosis TEXT,
    recommended_specialty TEXT,
    recommended_tests TEXT,
    notes TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (patient_id) REFERENCES patients(id)
  );

  CREATE TABLE IF NOT EXISTS vitals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id TEXT,
    heart_rate INTEGER,
    systolic_bp INTEGER,
    diastolic_bp INTEGER,
    spo2 REAL,
    temperature REAL,
    respiratory_rate INTEGER,
    recorded_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (patient_id) REFERENCES patients(id)
  );

  CREATE TABLE IF NOT EXISTS queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id TEXT,
    priority INTEGER DEFAULT 3,
    priority_label TEXT DEFAULT 'Normal',
    department TEXT,
    status TEXT DEFAULT 'waiting',
    estimated_wait INTEGER,
    joined_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (patient_id) REFERENCES patients(id)
  );

  CREATE TABLE IF NOT EXISTS emergency_cases (
    id TEXT PRIMARY KEY,
    patient_id TEXT,
    description TEXT,
    triage_level TEXT,
    triage_color TEXT,
    severity_score INTEGER,
    status TEXT DEFAULT 'active',
    assigned_doctor TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (patient_id) REFERENCES patients(id)
  );

  CREATE TABLE IF NOT EXISTS doctors (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    specialty TEXT,
    department TEXT,
    phone TEXT,
    email TEXT,
    available INTEGER DEFAULT 1,
    status TEXT DEFAULT 'active'
  );

  CREATE TABLE IF NOT EXISTS prescriptions (
    id TEXT PRIMARY KEY,
    patient_id TEXT,
    doctor_name TEXT,
    diagnosis_id TEXT,
    medications TEXT,
    instructions TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (patient_id) REFERENCES patients(id)
  );

  CREATE TABLE IF NOT EXISTS beds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bed_number TEXT NOT NULL,
    ward TEXT NOT NULL,
    department TEXT,
    status TEXT DEFAULT 'available',
    patient_id TEXT,
    admitted_at TEXT,
    notes TEXT,
    FOREIGN KEY (patient_id) REFERENCES patients(id)
  );

  CREATE TABLE IF NOT EXISTS chat_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT,
    role TEXT,
    message TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

// ─── SEED DATA ────────────────────────────────────────────────────
const seedDoctors = () => {
  const count = db.prepare('SELECT COUNT(*) as c FROM doctors').get().c;
  if (count === 0) {
    const insert = db.prepare('INSERT INTO doctors (id, name, specialty, department, phone, email) VALUES (?,?,?,?,?,?)');
    const docs = [
      ['D001', 'Dr. Priya Sharma', 'Cardiologist', 'Cardiology', '9876543210', 'priya@mediq.com'],
      ['D002', 'Dr. Rajesh Kumar', 'Neurologist', 'Neurology', '9876543211', 'rajesh@mediq.com'],
      ['D003', 'Dr. Ananya Patel', 'Orthopedic', 'Orthopedics', '9876543212', 'ananya@mediq.com'],
      ['D004', 'Dr. Vikram Singh', 'General Physician', 'General Medicine', '9876543213', 'vikram@mediq.com'],
      ['D005', 'Dr. Meera Nair', 'Pediatrician', 'Pediatrics', '9876543214', 'meera@mediq.com'],
      ['D006', 'Dr. Arjun Reddy', 'Dermatologist', 'Dermatology', '9876543215', 'arjun@mediq.com'],
      ['D007', 'Dr. Kavita Desai', 'Pulmonologist', 'Pulmonology', '9876543216', 'kavita@mediq.com'],
      ['D008', 'Dr. Suresh Menon', 'Emergency Medicine', 'Emergency', '9876543217', 'suresh@mediq.com'],
    ];
    const tr = db.transaction(() => { docs.forEach(d => insert.run(...d)); });
    tr();
  }
};

const seedPatients = () => {
  const count = db.prepare('SELECT COUNT(*) as c FROM patients').get().c;
  if (count === 0) {
    const insert = db.prepare('INSERT INTO patients (id,name,age,gender,phone,email,blood_group,address,emergency_contact,medical_history,allergies) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
    const patients = [
      ['P001','Amit Verma',45,'Male','9123456781','amit@mail.com','B+','Mumbai, Maharashtra','9123456700','Hypertension, Diabetes Type 2','Penicillin'],
      ['P002','Sneha Iyer',32,'Female','9123456782','sneha@mail.com','O+','Chennai, Tamil Nadu','9123456701','None','None'],
      ['P003','Rahul Gupta',58,'Male','9123456783','rahul@mail.com','A+','Delhi, NCR','9123456702','Heart Disease, High Cholesterol','Sulfa drugs'],
      ['P004','Fatima Khan',28,'Female','9123456784','fatima@mail.com','AB+','Hyderabad, Telangana','9123456703','Asthma','Dust, Pollen'],
      ['P005','Deepak Joshi',65,'Male','9123456785','deepak@mail.com','O-','Pune, Maharashtra','9123456704','COPD, Diabetes Type 1','Aspirin'],
      ['P006','Lakshmi Rao',41,'Female','9123456786','lakshmi@mail.com','B-','Bangalore, Karnataka','9123456705','Thyroid disorder','Iodine'],
    ];
    const tr = db.transaction(() => { patients.forEach(p => insert.run(...p)); });
    tr();

    // Seed some vitals
    const insertVitals = db.prepare('INSERT INTO vitals (patient_id,heart_rate,systolic_bp,diastolic_bp,spo2,temperature,respiratory_rate) VALUES (?,?,?,?,?,?,?)');
    const vitalsData = [
      ['P001',82,140,90,96.5,98.4,18],
      ['P002',72,120,80,98.2,98.6,16],
      ['P003',95,155,100,94.1,99.1,22],
      ['P004',78,118,76,97.8,98.2,17],
      ['P005',88,148,95,92.3,99.5,24],
      ['P006',74,125,82,97.5,98.1,16],
    ];
    const tr2 = db.transaction(() => { vitalsData.forEach(v => insertVitals.run(...v)); });
    tr2();

    // Seed queue
    const insertQueue = db.prepare('INSERT INTO queue (patient_id,priority,priority_label,department,estimated_wait) VALUES (?,?,?,?,?)');
    const queueData = [
      ['P001',2,'High','Cardiology',10],
      ['P003',1,'Critical','Cardiology',0],
      ['P004',3,'Normal','Pulmonology',25],
      ['P005',2,'High','Pulmonology',15],
    ];
    const tr3 = db.transaction(() => { queueData.forEach(q => insertQueue.run(...q)); });
    tr3();

    // Seed appointments
    const insertAppt = db.prepare('INSERT INTO appointments (id,patient_id,doctor_name,department,date,time,status,notes) VALUES (?,?,?,?,?,?,?,?)');
    const apptData = [
      ['A001','P001','Dr. Priya Sharma','Cardiology','2026-03-21','10:00','completed','Regular checkup'],
      ['A002','P002','Dr. Vikram Singh','General Medicine','2026-03-21','11:00','scheduled','Fever and cough consultation'],
      ['A003','P003','Dr. Priya Sharma','Cardiology','2026-03-21','14:00','scheduled','Follow-up for heart condition'],
      ['A004','P004','Dr. Kavita Desai','Pulmonology','2026-03-22','09:30','scheduled','Asthma review'],
      ['A005','P005','Dr. Kavita Desai','Pulmonology','2026-03-22','10:30','scheduled','COPD management'],
    ];
    const tr4 = db.transaction(() => { apptData.forEach(a => insertAppt.run(...a)); });
    tr4();
  }
};

const seedBeds = () => {
  const count = db.prepare('SELECT COUNT(*) as c FROM beds').get().c;
  if (count === 0) {
    const insert = db.prepare('INSERT INTO beds (bed_number, ward, department, status, patient_id, admitted_at) VALUES (?,?,?,?,?,?)');
    const beds = [
      ['ICU-01','ICU','Emergency','occupied','P003',"2026-03-20 08:00"],
      ['ICU-02','ICU','Emergency','occupied','P005',"2026-03-19 14:00"],
      ['ICU-03','ICU','Emergency','available',null,null],
      ['ICU-04','ICU','Emergency','maintenance',null,null],
      ['GW-01','General Ward','General Medicine','occupied','P001',"2026-03-21 09:00"],
      ['GW-02','General Ward','General Medicine','available',null,null],
      ['GW-03','General Ward','General Medicine','available',null,null],
      ['GW-04','General Ward','General Medicine','occupied','P002',"2026-03-21 11:00"],
      ['GW-05','General Ward','General Medicine','available',null,null],
      ['GW-06','General Ward','General Medicine','available',null,null],
      ['CW-01','Cardiac Ward','Cardiology','occupied','P003',"2026-03-20 08:00"],
      ['CW-02','Cardiac Ward','Cardiology','available',null,null],
      ['CW-03','Cardiac Ward','Cardiology','available',null,null],
      ['CW-04','Cardiac Ward','Cardiology','maintenance',null,null],
      ['PW-01','Pulmonary Ward','Pulmonology','occupied','P004',"2026-03-21 07:00"],
      ['PW-02','Pulmonary Ward','Pulmonology','occupied','P005',"2026-03-20 15:00"],
      ['PW-03','Pulmonary Ward','Pulmonology','available',null,null],
      ['PW-04','Pulmonary Ward','Pulmonology','available',null,null],
      ['PD-01','Pediatric Ward','Pediatrics','available',null,null],
      ['PD-02','Pediatric Ward','Pediatrics','available',null,null],
      ['PD-03','Pediatric Ward','Pediatrics','maintenance',null,null],
      ['SW-01','Surgical Ward','Orthopedics','available',null,null],
      ['SW-02','Surgical Ward','Orthopedics','occupied','P006',"2026-03-21 06:00"],
      ['SW-03','Surgical Ward','Orthopedics','available',null,null],
    ];
    const tr = db.transaction(() => { beds.forEach(b => insert.run(...b)); });
    tr();
  }
};

seedDoctors();
seedPatients();
seedBeds();

// ─── BROADCAST DASHBOARD STATS (real-time push) ───────────────────
let lastBroadcast = 0;
const BROADCAST_THROTTLE_MS = 500; // at most once every 500ms

function broadcastDashboardStats() {
  const now = Date.now();
  if (now - lastBroadcast < BROADCAST_THROTTLE_MS) {
    // Schedule a deferred broadcast so the latest state still gets sent
    if (!broadcastDashboardStats._pending) {
      broadcastDashboardStats._pending = setTimeout(() => {
        broadcastDashboardStats._pending = null;
        broadcastDashboardStats();
      }, BROADCAST_THROTTLE_MS);
    }
    return;
  }
  lastBroadcast = now;

  const totalPatients = db.prepare('SELECT COUNT(*) as c FROM patients').get().c;
  const todayAppointments = db.prepare("SELECT COUNT(*) as c FROM appointments WHERE date = date('now')").get().c;
  const waitingQueue = db.prepare("SELECT COUNT(*) as c FROM queue WHERE status = 'waiting'").get().c;
  const emergencyCases = db.prepare("SELECT COUNT(*) as c FROM emergency_cases WHERE status = 'active'").get().c;
  const totalDiagnoses = db.prepare('SELECT COUNT(*) as c FROM diagnoses').get().c;
  const criticalPatients = db.prepare("SELECT COUNT(*) as c FROM diagnoses WHERE severity = 'Critical'").get().c;
  const avgWaitTime = db.prepare("SELECT AVG(estimated_wait) as avg FROM queue WHERE status = 'waiting'").get().avg || 0;
  const departmentStats = db.prepare("SELECT department, COUNT(*) as count FROM appointments GROUP BY department ORDER BY count DESC").all();
  const severityDist = db.prepare("SELECT severity, COUNT(*) as count FROM diagnoses GROUP BY severity").all();
  const recentPatients = db.prepare("SELECT * FROM patients ORDER BY registered_at DESC LIMIT 5").all();

  io.emit('dashboard_stats_updated', {
    totalPatients,
    todayAppointments,
    waitingQueue,
    emergencyCases,
    totalDiagnoses,
    criticalPatients,
    avgWaitTime: Math.round(avgWaitTime),
    departmentStats,
    severityDist,
    recentPatients,
    doctorsAvailable: db.prepare("SELECT COUNT(*) as c FROM doctors WHERE available = 1").get().c,
  });
}

// ─── AI SYMPTOM ANALYSIS ENGINE ────────────────────────────────────
const symptomDatabase = {
  'fever': { severity: 2, specialties: ['General Medicine'], conditions: ['Viral Fever', 'Infection', 'Malaria', 'Dengue'] },
  'high_fever': { severity: 4, specialties: ['General Medicine', 'Emergency'], conditions: ['Severe Infection', 'Dengue', 'Typhoid'] },
  'headache': { severity: 1, specialties: ['General Medicine', 'Neurology'], conditions: ['Tension Headache', 'Migraine', 'Sinusitis'] },
  'severe_headache': { severity: 4, specialties: ['Neurology', 'Emergency'], conditions: ['Migraine', 'Meningitis', 'Brain Hemorrhage'] },
  'chest_pain': { severity: 5, specialties: ['Cardiology', 'Emergency'], conditions: ['Angina', 'Heart Attack', 'GERD', 'Costochondritis'] },
  'shortness_of_breath': { severity: 4, specialties: ['Pulmonology', 'Cardiology', 'Emergency'], conditions: ['Asthma', 'COPD', 'Heart Failure', 'Pneumonia'] },
  'cough': { severity: 1, specialties: ['General Medicine', 'Pulmonology'], conditions: ['Common Cold', 'Bronchitis', 'Allergic Cough'] },
  'persistent_cough': { severity: 3, specialties: ['Pulmonology'], conditions: ['Chronic Bronchitis', 'Tuberculosis', 'Lung Infection'] },
  'abdominal_pain': { severity: 2, specialties: ['General Medicine', 'Gastroenterology'], conditions: ['Gastritis', 'Appendicitis', 'Food Poisoning'] },
  'severe_abdominal_pain': { severity: 5, specialties: ['Emergency', 'Gastroenterology'], conditions: ['Appendicitis', 'Pancreatitis', 'Bowel Obstruction'] },
  'joint_pain': { severity: 2, specialties: ['Orthopedics'], conditions: ['Arthritis', 'Gout', 'Injury'] },
  'back_pain': { severity: 2, specialties: ['Orthopedics'], conditions: ['Muscle Strain', 'Herniated Disc', 'Sciatica'] },
  'dizziness': { severity: 2, specialties: ['Neurology', 'General Medicine'], conditions: ['Vertigo', 'Low BP', 'Anemia', 'Dehydration'] },
  'nausea_vomiting': { severity: 2, specialties: ['General Medicine', 'Gastroenterology'], conditions: ['Gastritis', 'Food Poisoning', 'Pregnancy'] },
  'skin_rash': { severity: 1, specialties: ['Dermatology'], conditions: ['Allergic Reaction', 'Eczema', 'Fungal Infection'] },
  'difficulty_breathing': { severity: 5, specialties: ['Emergency', 'Pulmonology'], conditions: ['Severe Asthma', 'Anaphylaxis', 'Pulmonary Embolism'] },
  'palpitations': { severity: 3, specialties: ['Cardiology'], conditions: ['Arrhythmia', 'Anxiety', 'Thyroid Disorder'] },
  'fatigue': { severity: 1, specialties: ['General Medicine'], conditions: ['Anemia', 'Thyroid Disorder', 'Depression', 'Diabetes'] },
  'blurred_vision': { severity: 3, specialties: ['Ophthalmology', 'Neurology'], conditions: ['Refractive Error', 'Diabetic Retinopathy', 'Stroke'] },
  'swelling_legs': { severity: 3, specialties: ['Cardiology', 'General Medicine'], conditions: ['Heart Failure', 'Kidney Disease', 'DVT'] },
  'blood_in_urine': { severity: 4, specialties: ['Urology', 'Emergency'], conditions: ['UTI', 'Kidney Stone', 'Bladder Cancer'] },
  'unconsciousness': { severity: 5, specialties: ['Emergency'], conditions: ['Stroke', 'Cardiac Arrest', 'Seizure', 'Hypoglycemia'] },
  'seizures': { severity: 5, specialties: ['Neurology', 'Emergency'], conditions: ['Epilepsy', 'Brain Tumor', 'Meningitis'] },
  'bleeding': { severity: 5, specialties: ['Emergency'], conditions: ['Trauma', 'Internal Bleeding', 'Hemorrhage'] },
};

function analyzeSymptoms(symptoms, patientAge, medicalHistory) {
  let totalSeverity = 0;
  let allConditions = new Set();
  let allSpecialties = new Set();
  let allTests = new Set();

  symptoms.forEach(s => {
    const data = symptomDatabase[s];
    if (data) {
      totalSeverity += data.severity;
      data.conditions.forEach(c => allConditions.add(c));
      data.specialties.forEach(sp => allSpecialties.add(sp));
    }
  });

  // Age factor
  if (patientAge > 60) totalSeverity += 2;
  else if (patientAge > 45) totalSeverity += 1;
  else if (patientAge < 5) totalSeverity += 2;

  // Medical history factor
  if (medicalHistory && medicalHistory !== 'None') {
    const riskConditions = ['heart disease', 'diabetes', 'copd', 'hypertension', 'cancer'];
    const history = medicalHistory.toLowerCase();
    riskConditions.forEach(rc => {
      if (history.includes(rc)) totalSeverity += 1;
    });
  }

  // Normalize to 1-10
  const normalizedSeverity = Math.min(10, Math.max(1, Math.round(totalSeverity)));

  // Determine severity label & triage
  let severityLabel, triageColor;
  if (normalizedSeverity >= 8) { severityLabel = 'Critical'; triageColor = 'red'; }
  else if (normalizedSeverity >= 6) { severityLabel = 'High'; triageColor = 'orange'; }
  else if (normalizedSeverity >= 4) { severityLabel = 'Moderate'; triageColor = 'yellow'; }
  else { severityLabel = 'Low'; triageColor = 'green'; }

  // Recommended tests based on symptoms
  const testMap = {
    'chest_pain': ['ECG', 'Troponin Test', 'Chest X-Ray'],
    'shortness_of_breath': ['Chest X-Ray', 'PFT', 'ABG Analysis'],
    'fever': ['CBC', 'Blood Culture', 'Urine Analysis'],
    'high_fever': ['CBC', 'Dengue NS1', 'Widal Test', 'Malaria Smear'],
    'headache': ['CT Scan Head', 'MRI Brain'],
    'abdominal_pain': ['Ultrasound Abdomen', 'CBC', 'LFT'],
    'blood_in_urine': ['Urine Analysis', 'Renal Function Test', 'Ultrasound KUB'],
    'palpitations': ['ECG', 'Echocardiogram', 'Thyroid Profile'],
    'fatigue': ['CBC', 'Thyroid Profile', 'Vitamin B12', 'Blood Sugar'],
  };

  symptoms.forEach(s => {
    if (testMap[s]) testMap[s].forEach(t => allTests.add(t));
  });

  const conditions = [...allConditions].slice(0, 5);
  return {
    severity: severityLabel,
    severity_score: normalizedSeverity,
    preliminary_diagnosis: conditions.join(', '),
    possible_conditions: conditions,
    recommended_specialty: [...allSpecialties][0] || 'General Medicine',
    all_specialties: [...allSpecialties],
    recommended_tests: [...allTests].slice(0, 6),
    triage_color: triageColor,
    ai_notes: generateAINotes(symptoms, severityLabel, conditions),
  };
}

function generateAINotes(symptoms, severity, conditions) {
  let notes = `AI Analysis Report:\n`;
  notes += `• ${symptoms.length} symptom(s) analyzed\n`;
  notes += `• Severity Level: ${severity}\n`;
  notes += `• Primary Condition Indicators: ${conditions.slice(0, 3).join(', ')}\n`;
  if (severity === 'Critical' || severity === 'High') {
    notes += `⚠️ URGENT: Immediate medical attention recommended.\n`;
  }
  notes += `• This is a preliminary AI assessment. Final diagnosis requires professional evaluation.`;
  return notes;
}

// ─── API ROUTES ────────────────────────────────────────────────────

// --- Patients ---
app.get('/api/patients', (req, res) => {
  const { search } = req.query;
  let patients;
  if (search) {
    patients = db.prepare("SELECT * FROM patients WHERE name LIKE ? OR id LIKE ? OR phone LIKE ?").all(`%${search}%`, `%${search}%`, `%${search}%`);
  } else {
    patients = db.prepare("SELECT * FROM patients ORDER BY registered_at DESC").all();
  }
  res.json(patients);
});

app.get('/api/patients/:id', (req, res) => {
  const patient = db.prepare("SELECT * FROM patients WHERE id = ?").get(req.params.id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  const diagnoses = db.prepare("SELECT * FROM diagnoses WHERE patient_id = ? ORDER BY created_at DESC").all(req.params.id);
  const appointments = db.prepare("SELECT * FROM appointments WHERE patient_id = ? ORDER BY date DESC").all(req.params.id);
  const latestVitals = db.prepare("SELECT * FROM vitals WHERE patient_id = ? ORDER BY recorded_at DESC LIMIT 1").get(req.params.id);
  const prescriptions = db.prepare("SELECT * FROM prescriptions WHERE patient_id = ? ORDER BY created_at DESC").all(req.params.id);

  res.json({ ...patient, diagnoses, appointments, vitals: latestVitals, prescriptions });
});

app.post('/api/patients', (req, res) => {
  const { name, age, gender, phone, email, blood_group, address, emergency_contact, medical_history, allergies } = req.body;
  const id = 'P' + Date.now().toString().slice(-6);
  try {
    db.prepare('INSERT INTO patients (id,name,age,gender,phone,email,blood_group,address,emergency_contact,medical_history,allergies) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .run(id, name, age, gender, phone, email, blood_group, address, emergency_contact, medical_history || 'None', allergies || 'None');
    const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(id);
    io.emit('patient_registered', patient);
    broadcastDashboardStats();
    res.status(201).json(patient);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/patients/:id', (req, res) => {
  const { name, age, gender, phone, email, blood_group, address, emergency_contact, medical_history, allergies } = req.body;
  try {
    db.prepare('UPDATE patients SET name=?,age=?,gender=?,phone=?,email=?,blood_group=?,address=?,emergency_contact=?,medical_history=?,allergies=? WHERE id=?')
      .run(name, age, gender, phone, email, blood_group, address, emergency_contact, medical_history, allergies, req.params.id);
    const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
    res.json(patient);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// --- AI Diagnosis ---
app.post('/api/diagnosis', (req, res) => {
  const { patient_id, symptoms } = req.body;
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(patient_id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  const result = analyzeSymptoms(symptoms, patient.age, patient.medical_history);
  const id = 'DG' + Date.now().toString().slice(-8);

  db.prepare('INSERT INTO diagnoses (id,patient_id,symptoms,severity,severity_score,preliminary_diagnosis,recommended_specialty,recommended_tests,notes) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(id, patient_id, JSON.stringify(symptoms), result.severity, result.severity_score, result.preliminary_diagnosis, result.recommended_specialty, JSON.stringify(result.recommended_tests), result.ai_notes);

  // Auto-add to queue with priority
  const priority = result.severity === 'Critical' ? 1 : result.severity === 'High' ? 2 : result.severity === 'Moderate' ? 3 : 4;
  const waitTimes = { 1: 0, 2: 10, 3: 25, 4: 40 };
  db.prepare('INSERT INTO queue (patient_id,priority,priority_label,department,estimated_wait) VALUES (?,?,?,?,?)')
    .run(patient_id, priority, result.severity, result.recommended_specialty, waitTimes[priority]);

  io.emit('new_diagnosis', { patient_id, ...result });
  io.emit('queue_updated');
  broadcastDashboardStats();

  res.json({ id, patient_id, ...result });
});

// --- Appointments ---
app.get('/api/appointments', (req, res) => {
  const { date, status, department } = req.query;
  let query = 'SELECT a.*, p.name as patient_name, p.age as patient_age, p.gender as patient_gender FROM appointments a JOIN patients p ON a.patient_id = p.id WHERE 1=1';
  const params = [];
  if (date) { query += ' AND a.date = ?'; params.push(date); }
  if (status) { query += ' AND a.status = ?'; params.push(status); }
  if (department) { query += ' AND a.department = ?'; params.push(department); }
  query += ' ORDER BY a.date, a.time';
  res.json(db.prepare(query).all(...params));
});

app.post('/api/appointments', (req, res) => {
  const { patient_id, doctor_name, department, date, time, notes } = req.body;
  const id = 'A' + Date.now().toString().slice(-6);
  db.prepare('INSERT INTO appointments (id,patient_id,doctor_name,department,date,time,notes) VALUES (?,?,?,?,?,?,?)')
    .run(id, patient_id, doctor_name, department, date, time, notes || '');
  const appt = db.prepare('SELECT a.*, p.name as patient_name FROM appointments a JOIN patients p ON a.patient_id = p.id WHERE a.id = ?').get(id);
  io.emit('appointment_created', appt);
  broadcastDashboardStats();
  res.status(201).json(appt);
});

app.put('/api/appointments/:id/status', (req, res) => {
  const { status } = req.body;
  db.prepare('UPDATE appointments SET status = ? WHERE id = ?').run(status, req.params.id);
  const appt = db.prepare('SELECT * FROM appointments WHERE id = ?').get(req.params.id);
  broadcastDashboardStats();
  res.json(appt);
});

// --- Queue ---
app.get('/api/queue', (req, res) => {
  const queue = db.prepare(`
    SELECT q.*, p.name as patient_name, p.age as patient_age, p.gender as patient_gender, p.blood_group
    FROM queue q JOIN patients p ON q.patient_id = p.id
    WHERE q.status = 'waiting'
    ORDER BY q.priority ASC, q.joined_at ASC
  `).all();
  res.json(queue);
});

app.put('/api/queue/:id/status', (req, res) => {
  const { status } = req.body;
  db.prepare('UPDATE queue SET status = ? WHERE id = ?').run(status, req.params.id);
  io.emit('queue_updated');
  broadcastDashboardStats();
  res.json({ success: true });
});

// --- Emergency ---
app.post('/api/emergency', (req, res) => {
  const { patient_id, description, symptoms } = req.body;
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(patient_id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  const analysis = symptoms ? analyzeSymptoms(symptoms, patient.age, patient.medical_history) : null;
  const severityScore = analysis ? analysis.severity_score : 8;
  let triageLevel, triageColor;
  if (severityScore >= 8) { triageLevel = 'Resuscitation'; triageColor = 'red'; }
  else if (severityScore >= 6) { triageLevel = 'Emergent'; triageColor = 'orange'; }
  else if (severityScore >= 4) { triageLevel = 'Urgent'; triageColor = 'yellow'; }
  else { triageLevel = 'Semi-Urgent'; triageColor = 'green'; }

  const id = 'EM' + Date.now().toString().slice(-8);
  db.prepare('INSERT INTO emergency_cases (id,patient_id,description,triage_level,triage_color,severity_score,assigned_doctor) VALUES (?,?,?,?,?,?,?)')
    .run(id, patient_id, description, triageLevel, triageColor, severityScore, 'Dr. Suresh Menon');

  // Priority queue entry
  db.prepare('INSERT INTO queue (patient_id,priority,priority_label,department,estimated_wait) VALUES (?,?,?,?,?)')
    .run(patient_id, 1, 'Emergency', 'Emergency', 0);

  const emergencyCase = db.prepare('SELECT e.*, p.name as patient_name, p.age as patient_age FROM emergency_cases e JOIN patients p ON e.patient_id = p.id WHERE e.id = ?').get(id);
  io.emit('emergency_alert', emergencyCase);
  io.emit('queue_updated');
  broadcastDashboardStats();
  res.status(201).json(emergencyCase);
});

app.get('/api/emergency', (req, res) => {
  const cases = db.prepare(`
    SELECT e.*, p.name as patient_name, p.age as patient_age, p.gender as patient_gender, p.blood_group
    FROM emergency_cases e JOIN patients p ON e.patient_id = p.id
    ORDER BY e.severity_score DESC, e.created_at DESC
  `).all();
  res.json(cases);
});

app.put('/api/emergency/:id/status', (req, res) => {
  const { status } = req.body;
  db.prepare('UPDATE emergency_cases SET status = ? WHERE id = ?').run(status, req.params.id);
  broadcastDashboardStats();
  res.json({ success: true });
});

// --- Vitals ---
app.get('/api/vitals/:patientId', (req, res) => {
  const vitals = db.prepare('SELECT * FROM vitals WHERE patient_id = ? ORDER BY recorded_at DESC LIMIT 20').all(req.params.patientId);
  res.json(vitals);
});

app.post('/api/vitals', (req, res) => {
  const { patient_id, heart_rate, systolic_bp, diastolic_bp, spo2, temperature, respiratory_rate } = req.body;
  db.prepare('INSERT INTO vitals (patient_id,heart_rate,systolic_bp,diastolic_bp,spo2,temperature,respiratory_rate) VALUES (?,?,?,?,?,?,?)')
    .run(patient_id, heart_rate, systolic_bp, diastolic_bp, spo2, temperature, respiratory_rate);
  io.emit('vitals_update', { patient_id, heart_rate, systolic_bp, diastolic_bp, spo2, temperature, respiratory_rate });
  res.status(201).json({ success: true });
});

// --- Doctors ---
app.get('/api/doctors', (req, res) => {
  const doctors = db.prepare('SELECT * FROM doctors ORDER BY name').all();
  res.json(doctors);
});

app.post('/api/doctors', (req, res) => {
  const { name, specialty, department, phone, email } = req.body;
  if (!name) return res.status(400).json({ error: 'Doctor name is required' });
  const id = 'D' + Date.now().toString().slice(-6);
  try {
    db.prepare('INSERT INTO doctors (id, name, specialty, department, phone, email) VALUES (?,?,?,?,?,?)')
      .run(id, name, specialty || '', department || '', phone || '', email || '');
    const doctor = db.prepare('SELECT * FROM doctors WHERE id = ?').get(id);
    broadcastDashboardStats();
    res.status(201).json(doctor);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/doctors/:id', (req, res) => {
  const { name, specialty, department, phone, email } = req.body;
  try {
    db.prepare('UPDATE doctors SET name=?, specialty=?, department=?, phone=?, email=? WHERE id=?')
      .run(name, specialty, department, phone, email, req.params.id);
    const doctor = db.prepare('SELECT * FROM doctors WHERE id = ?').get(req.params.id);
    if (!doctor) return res.status(404).json({ error: 'Doctor not found' });
    res.json(doctor);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/doctors/:id', (req, res) => {
  const doctor = db.prepare('SELECT * FROM doctors WHERE id = ?').get(req.params.id);
  if (!doctor) return res.status(404).json({ error: 'Doctor not found' });
  db.prepare('DELETE FROM doctors WHERE id = ?').run(req.params.id);
  broadcastDashboardStats();
  res.json({ success: true, message: `Doctor ${doctor.name} removed` });
});

// --- Prescriptions ---
app.post('/api/prescriptions', (req, res) => {
  const { patient_id, doctor_name, diagnosis_id, medications, instructions } = req.body;
  const id = 'RX' + Date.now().toString().slice(-8);
  db.prepare('INSERT INTO prescriptions (id,patient_id,doctor_name,diagnosis_id,medications,instructions) VALUES (?,?,?,?,?,?)')
    .run(id, patient_id, doctor_name, diagnosis_id, JSON.stringify(medications), instructions);
  res.status(201).json({ id, success: true });
});

// --- Dashboard Stats ---
app.get('/api/dashboard/stats', (req, res) => {
  const totalPatients = db.prepare('SELECT COUNT(*) as c FROM patients').get().c;
  const todayAppointments = db.prepare("SELECT COUNT(*) as c FROM appointments WHERE date = date('now')").get().c;
  const waitingQueue = db.prepare("SELECT COUNT(*) as c FROM queue WHERE status = 'waiting'").get().c;
  const emergencyCases = db.prepare("SELECT COUNT(*) as c FROM emergency_cases WHERE status = 'active'").get().c;
  const totalDiagnoses = db.prepare('SELECT COUNT(*) as c FROM diagnoses').get().c;
  const criticalPatients = db.prepare("SELECT COUNT(*) as c FROM diagnoses WHERE severity = 'Critical'").get().c;
  const avgWaitTime = db.prepare("SELECT AVG(estimated_wait) as avg FROM queue WHERE status = 'waiting'").get().avg || 0;
  const departmentStats = db.prepare("SELECT department, COUNT(*) as count FROM appointments GROUP BY department ORDER BY count DESC").all();
  const severityDist = db.prepare("SELECT severity, COUNT(*) as count FROM diagnoses GROUP BY severity").all();
  const recentPatients = db.prepare("SELECT * FROM patients ORDER BY registered_at DESC LIMIT 5").all();

  res.json({
    totalPatients,
    todayAppointments,
    waitingQueue,
    emergencyCases,
    totalDiagnoses,
    criticalPatients,
    avgWaitTime: Math.round(avgWaitTime),
    departmentStats,
    severityDist,
    recentPatients,
    doctorsAvailable: db.prepare("SELECT COUNT(*) as c FROM doctors WHERE available = 1").get().c,
  });
});

// --- Symptom List (for frontend) ---
app.get('/api/symptoms', (req, res) => {
  const symptoms = Object.keys(symptomDatabase).map(key => ({
    id: key,
    label: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    severity: symptomDatabase[key].severity,
  }));
  res.json(symptoms);
});

// ─── AI HEALTH CHATBOT ────────────────────────────────────────────
const chatResponses = {
  greeting: [
    "Hello! I'm MediQ AI Assistant. I can help you with health queries, symptom analysis, and general medical information. How can I assist you today?",
    "Hi there! I'm your AI health assistant. Feel free to ask me about symptoms, conditions, or general health advice."
  ],
  farewell: ["Take care! Remember to consult a healthcare professional for accurate diagnosis.", "Goodbye! Stay healthy and don't hesitate to reach out again."],
  unknown: ["I understand you're concerned. Could you describe your symptoms more specifically? I can help analyze them.", "I'd like to help! Please tell me more about what you're experiencing, and I'll provide relevant health information."]
};

function generateChatResponse(message) {
  const msg = message.toLowerCase().trim();

  // Greetings
  if (/^(hi|hello|hey|good\s*(morning|afternoon|evening))/.test(msg)) {
    return { type: 'greeting', response: chatResponses.greeting[Math.floor(Math.random() * chatResponses.greeting.length)] };
  }

  // Farewells
  if (/^(bye|goodbye|thanks|thank you|see you)/.test(msg)) {
    return { type: 'farewell', response: chatResponses.farewell[Math.floor(Math.random() * chatResponses.farewell.length)] };
  }

  // Symptom matching
  const matchedSymptoms = [];
  for (const [key, data] of Object.entries(symptomDatabase)) {
    const label = key.replace(/_/g, ' ');
    if (msg.includes(label) || msg.includes(key)) {
      matchedSymptoms.push({ key, ...data });
    }
  }

  if (matchedSymptoms.length > 0) {
    const allConditions = [...new Set(matchedSymptoms.flatMap(s => s.conditions))];
    const allSpecialties = [...new Set(matchedSymptoms.flatMap(s => s.specialties))];
    const maxSeverity = Math.max(...matchedSymptoms.map(s => s.severity));
    const severityLabel = maxSeverity >= 4 ? '🔴 High' : maxSeverity >= 2 ? '🟡 Moderate' : '🟢 Low';

    let response = `Based on your description, I've identified the following:\n\n`;
    response += `**Severity Level:** ${severityLabel}\n\n`;
    response += `**Possible Conditions:**\n${allConditions.slice(0, 5).map(c => `• ${c}`).join('\n')}\n\n`;
    response += `**Recommended Specialists:**\n${allSpecialties.slice(0, 3).map(s => `• ${s}`).join('\n')}\n\n`;

    if (maxSeverity >= 4) {
      response += `⚠️ **Important:** Your symptoms suggest a potentially serious condition. Please seek immediate medical attention.\n\n`;
    }
    response += `💡 *This is an AI preliminary assessment. Please consult a healthcare professional for accurate diagnosis.*`;

    return { type: 'analysis', response, symptoms: matchedSymptoms.map(s => s.key), severity: maxSeverity };
  }

  // Health tips
  if (/\b(health|tip|advice|prevent|wellness|diet|exercise|sleep)\b/.test(msg)) {
    const tips = [
      "🏥 **Health Tips:**\n\n• Stay hydrated — drink 8+ glasses of water daily\n• Exercise at least 30 minutes a day\n• Get 7-8 hours of quality sleep\n• Eat a balanced diet rich in fruits and vegetables\n• Schedule regular health check-ups\n• Manage stress through meditation or deep breathing\n• Wash hands frequently to prevent infections",
      "💪 **Wellness Advice:**\n\n• Maintain a healthy BMI through balanced nutrition\n• Limit processed food and sugar intake\n• Practice good posture, especially when working at a desk\n• Take breaks every hour to stretch and move\n• Stay up to date with vaccinations\n• Monitor your vitals regularly"
    ];
    return { type: 'tips', response: tips[Math.floor(Math.random() * tips.length)] };
  }

  // Emergency keywords
  if (/\b(emergency|unconscious|bleeding|heart\s*attack|stroke|seizure|accident|choking)\b/.test(msg)) {
    return {
      type: 'emergency',
      response: "🚨 **EMERGENCY DETECTED**\n\nIf someone is in immediate danger:\n\n1. **Call Emergency Services** (112/108) immediately\n2. Do NOT move the patient unless in danger\n3. Check for breathing and pulse\n4. If trained, perform CPR if needed\n5. Keep the person calm and warm\n6. Navigate to our **Emergency Triage** section to report this case\n\n⚠️ *Do not rely on AI for emergencies. Seek professional help immediately.*"
    };
  }

  // Medicine/drug queries
  if (/\b(medicine|drug|medication|tablet|dose|dosage|paracetamol|ibuprofen|antibiotic)\b/.test(msg)) {
    return {
      type: 'medicine',
      response: "💊 **Medication Information:**\n\nI can help with general medication information. However, please note:\n\n• Never self-medicate without consulting a doctor\n• Always check for drug allergies before taking medication\n• Follow prescribed dosage strictly\n• Be aware of potential drug interactions\n• Keep medications stored properly\n\nUse our **AI Prescription Generator** after diagnosis for personalized medication recommendations."
    };
  }

  return { type: 'general', response: chatResponses.unknown[Math.floor(Math.random() * chatResponses.unknown.length)] };
}

app.post('/api/chat', (req, res) => {
  const { message, session_id } = req.body;
  if (!message) return res.status(400).json({ error: 'Message required' });

  const sid = session_id || 'default';
  db.prepare('INSERT INTO chat_history (session_id, role, message) VALUES (?,?,?)').run(sid, 'user', message);

  const result = generateChatResponse(message);
  db.prepare('INSERT INTO chat_history (session_id, role, message) VALUES (?,?,?)').run(sid, 'assistant', result.response);

  res.json(result);
});

app.get('/api/chat/history/:sessionId', (req, res) => {
  const history = db.prepare('SELECT * FROM chat_history WHERE session_id = ? ORDER BY created_at ASC LIMIT 50').all(req.params.sessionId);
  res.json(history);
});

// ─── BED MANAGEMENT ───────────────────────────────────────────────
app.get('/api/beds', (req, res) => {
  const beds = db.prepare(`
    SELECT b.*, p.name as patient_name, p.age as patient_age
    FROM beds b LEFT JOIN patients p ON b.patient_id = p.id
    ORDER BY b.ward, b.bed_number
  `).all();
  res.json(beds);
});

app.get('/api/beds/stats', (req, res) => {
  const total = db.prepare('SELECT COUNT(*) as c FROM beds').get().c;
  const occupied = db.prepare("SELECT COUNT(*) as c FROM beds WHERE status='occupied'").get().c;
  const available = db.prepare("SELECT COUNT(*) as c FROM beds WHERE status='available'").get().c;
  const maintenance = db.prepare("SELECT COUNT(*) as c FROM beds WHERE status='maintenance'").get().c;
  const byWard = db.prepare(`SELECT ward, status, COUNT(*) as count FROM beds GROUP BY ward, status`).all();

  const wardStats = {};
  byWard.forEach(r => {
    if (!wardStats[r.ward]) wardStats[r.ward] = { total: 0, occupied: 0, available: 0, maintenance: 0 };
    wardStats[r.ward][r.status] = r.count;
    wardStats[r.ward].total += r.count;
  });

  res.json({ total, occupied, available, maintenance, occupancyRate: Math.round((occupied / total) * 100), wardStats });
});

app.put('/api/beds/:id', (req, res) => {
  const { status, patient_id } = req.body;
  if (status === 'occupied' && patient_id) {
    db.prepare('UPDATE beds SET status = ?, patient_id = ?, admitted_at = datetime("now") WHERE id = ?').run(status, patient_id, req.params.id);
  } else {
    db.prepare('UPDATE beds SET status = ?, patient_id = NULL, admitted_at = NULL WHERE id = ?').run(status, req.params.id);
  }
  const bed = db.prepare('SELECT b.*, p.name as patient_name FROM beds b LEFT JOIN patients p ON b.patient_id = p.id WHERE b.id = ?').get(req.params.id);
  res.json(bed);
});

// ─── AI PRESCRIPTION GENERATOR ────────────────────────────────────
const medicationDatabase = {
  'Viral Fever': [{ name: 'Paracetamol', dosage: '500mg', frequency: 'Twice daily', duration: '5 days' }, { name: 'Cetirizine', dosage: '10mg', frequency: 'Once daily', duration: '3 days' }],
  'Infection': [{ name: 'Amoxicillin', dosage: '500mg', frequency: 'Thrice daily', duration: '7 days' }, { name: 'Paracetamol', dosage: '500mg', frequency: 'SOS', duration: '5 days' }],
  'Migraine': [{ name: 'Sumatriptan', dosage: '50mg', frequency: 'SOS (max 2/day)', duration: 'As needed' }, { name: 'Domperidone', dosage: '10mg', frequency: 'Before meals', duration: '5 days' }],
  'Hypertension': [{ name: 'Amlodipine', dosage: '5mg', frequency: 'Once daily', duration: '30 days' }, { name: 'Losartan', dosage: '50mg', frequency: 'Once daily', duration: '30 days' }],
  'Asthma': [{ name: 'Salbutamol Inhaler', dosage: '100mcg', frequency: 'SOS', duration: 'As needed' }, { name: 'Montelukast', dosage: '10mg', frequency: 'Once at night', duration: '30 days' }],
  'Diabetes': [{ name: 'Metformin', dosage: '500mg', frequency: 'Twice daily', duration: '30 days' }, { name: 'Glimepiride', dosage: '1mg', frequency: 'Before breakfast', duration: '30 days' }],
  'Arthritis': [{ name: 'Diclofenac', dosage: '50mg', frequency: 'Twice daily', duration: '7 days' }, { name: 'Pantoprazole', dosage: '40mg', frequency: 'Before breakfast', duration: '7 days' }],
  'Gastritis': [{ name: 'Pantoprazole', dosage: '40mg', frequency: 'Before breakfast', duration: '14 days' }, { name: 'Domperidone', dosage: '10mg', frequency: 'Before meals', duration: '7 days' }],
  'Pneumonia': [{ name: 'Azithromycin', dosage: '500mg', frequency: 'Once daily', duration: '5 days' }, { name: 'Ambroxol', dosage: '30mg', frequency: 'Twice daily', duration: '7 days' }],
  'Common Cold': [{ name: 'Cetirizine', dosage: '10mg', frequency: 'Once at night', duration: '5 days' }, { name: 'Paracetamol', dosage: '500mg', frequency: 'SOS', duration: '3 days' }],
  'Angina': [{ name: 'Nitroglycerin', dosage: '0.5mg', frequency: 'SOS sublingual', duration: 'As needed' }, { name: 'Aspirin', dosage: '75mg', frequency: 'Once daily', duration: '30 days' }],
};

// Drug interaction database
const drugInteractions = {
  'Aspirin': { conflicts: ['Ibuprofen', 'Warfarin', 'Diclofenac'], severity: 'High', note: 'Increased bleeding risk' },
  'Metformin': { conflicts: ['Alcohol', 'Contrast dye'], severity: 'High', note: 'Risk of lactic acidosis' },
  'Amlodipine': { conflicts: ['Simvastatin >20mg'], severity: 'Moderate', note: 'Increased statin side effects' },
  'Warfarin': { conflicts: ['Aspirin', 'Ibuprofen', 'Vitamin K'], severity: 'Critical', note: 'Dangerous bleeding risk' },
  'Diclofenac': { conflicts: ['Aspirin', 'Lithium', 'ACE Inhibitors'], severity: 'High', note: 'GI bleeding and renal risk' },
  'Losartan': { conflicts: ['Potassium supplements', 'Spironolactone'], severity: 'High', note: 'Hyperkalemia risk' },
  'Amoxicillin': { conflicts: ['Methotrexate', 'Warfarin'], severity: 'Moderate', note: 'Altered drug effectiveness' },
};

app.post('/api/prescriptions/generate', (req, res) => {
  const { patient_id, diagnosis_id, conditions, doctor_name } = req.body;
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(patient_id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  let medications = [];
  let interactions = [];
  const conditionList = (conditions || '').split(',').map(c => c.trim());

  conditionList.forEach(condition => {
    const meds = medicationDatabase[condition] || [];
    medications.push(...meds);
  });

  // Remove duplicate meds
  const uniqueMeds = medications.filter((med, idx, arr) => arr.findIndex(m => m.name === med.name) === idx);

  // Check drug interactions
  uniqueMeds.forEach(med => {
    const interaction = drugInteractions[med.name];
    if (interaction) {
      uniqueMeds.forEach(otherMed => {
        if (otherMed.name !== med.name && interaction.conflicts.some(c => otherMed.name.includes(c))) {
          interactions.push({
            drug1: med.name, drug2: otherMed.name,
            severity: interaction.severity, note: interaction.note
          });
        }
      });
    }
  });

  // Check patient allergies
  let allergyWarnings = [];
  if (patient.allergies && patient.allergies !== 'None') {
    const allergies = patient.allergies.toLowerCase().split(',').map(a => a.trim());
    uniqueMeds.forEach(med => {
      allergies.forEach(allergy => {
        if (med.name.toLowerCase().includes(allergy) || allergy.includes(med.name.toLowerCase())) {
          allergyWarnings.push({ drug: med.name, allergy: allergy, severity: 'Critical' });
        }
      });
    });
  }

  const id = 'RX' + Date.now().toString().slice(-8);
  const docName = doctor_name || 'Dr. Vikram Singh';

  db.prepare('INSERT INTO prescriptions (id,patient_id,doctor_name,diagnosis_id,medications,instructions) VALUES (?,?,?,?,?,?)')
    .run(id, patient_id, docName, diagnosis_id || '', JSON.stringify(uniqueMeds), `AI-generated prescription for: ${conditionList.join(', ')}`);

  res.json({
    id, patient: { name: patient.name, age: patient.age, gender: patient.gender, blood_group: patient.blood_group, allergies: patient.allergies },
    medications: uniqueMeds, interactions, allergyWarnings, conditions: conditionList, doctor: docName,
    generated_at: new Date().toISOString()
  });
});

// ─── AI HEALTH RISK PREDICTION ────────────────────────────────────
app.get('/api/patients/:id/risk-score', (req, res) => {
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  const latestVitals = db.prepare('SELECT * FROM vitals WHERE patient_id = ? ORDER BY recorded_at DESC LIMIT 1').get(req.params.id);
  const diagnoses = db.prepare('SELECT * FROM diagnoses WHERE patient_id = ? ORDER BY created_at DESC').all(req.params.id);
  const emergencies = db.prepare('SELECT COUNT(*) as c FROM emergency_cases WHERE patient_id = ?').get(req.params.id).c;

  let riskScore = 0;
  let riskFactors = [];
  let recommendations = [];

  // Age risk
  if (patient.age > 65) { riskScore += 25; riskFactors.push({ factor: 'Senior Age (>65)', impact: 'High', score: 25 }); }
  else if (patient.age > 50) { riskScore += 15; riskFactors.push({ factor: 'Age >50', impact: 'Moderate', score: 15 }); }
  else if (patient.age < 5) { riskScore += 20; riskFactors.push({ factor: 'Infant/Toddler (<5)', impact: 'High', score: 20 }); }

  // Medical history risk
  if (patient.medical_history && patient.medical_history !== 'None') {
    const history = patient.medical_history.toLowerCase();
    const conditions = [
      { term: 'diabetes', score: 20, label: 'Diabetes' },
      { term: 'heart disease', score: 25, label: 'Heart Disease' },
      { term: 'hypertension', score: 18, label: 'Hypertension' },
      { term: 'copd', score: 22, label: 'COPD' },
      { term: 'cancer', score: 30, label: 'Cancer History' },
      { term: 'asthma', score: 12, label: 'Asthma' },
      { term: 'cholesterol', score: 14, label: 'High Cholesterol' },
      { term: 'thyroid', score: 10, label: 'Thyroid Disorder' },
    ];
    conditions.forEach(c => {
      if (history.includes(c.term)) {
        riskScore += c.score;
        riskFactors.push({ factor: c.label, impact: c.score >= 20 ? 'High' : 'Moderate', score: c.score });
      }
    });
  }

  // Vitals risk
  if (latestVitals) {
    if (latestVitals.heart_rate > 100) { riskScore += 10; riskFactors.push({ factor: 'Elevated Heart Rate', impact: 'Moderate', score: 10 }); }
    if (latestVitals.heart_rate < 60) { riskScore += 12; riskFactors.push({ factor: 'Low Heart Rate (Bradycardia)', impact: 'Moderate', score: 12 }); }
    if (latestVitals.systolic_bp > 140) { riskScore += 15; riskFactors.push({ factor: 'High Blood Pressure', impact: 'High', score: 15 }); }
    if (latestVitals.spo2 < 95) { riskScore += 18; riskFactors.push({ factor: 'Low Oxygen Saturation', impact: 'High', score: 18 }); }
    if (latestVitals.temperature > 100.4) { riskScore += 8; riskFactors.push({ factor: 'Fever', impact: 'Moderate', score: 8 }); }
  }

  // Diagnosis history risk
  const criticalDiagnoses = diagnoses.filter(d => d.severity === 'Critical' || d.severity === 'High');
  if (criticalDiagnoses.length > 0) {
    riskScore += criticalDiagnoses.length * 8;
    riskFactors.push({ factor: `${criticalDiagnoses.length} Critical/High Diagnoses`, impact: 'High', score: criticalDiagnoses.length * 8 });
  }

  // Emergency history
  if (emergencies > 0) {
    riskScore += emergencies * 10;
    riskFactors.push({ factor: `${emergencies} Emergency Visit(s)`, impact: 'High', score: emergencies * 10 });
  }

  // Normalize to 0-100
  riskScore = Math.min(100, Math.max(0, riskScore));

  // Risk level
  let riskLevel, riskColor;
  if (riskScore >= 75) { riskLevel = 'Critical'; riskColor = '#ef4444'; }
  else if (riskScore >= 50) { riskLevel = 'High'; riskColor = '#f59e0b'; }
  else if (riskScore >= 25) { riskLevel = 'Moderate'; riskColor = '#3b82f6'; }
  else { riskLevel = 'Low'; riskColor = '#10b981'; }

  // Recommendations
  if (riskScore >= 75) {
    recommendations = ['Immediate specialist consultation required', 'Intensive monitoring recommended', 'Regular vitals check every 2 hours', 'Review and update all medications'];
  } else if (riskScore >= 50) {
    recommendations = ['Schedule specialist appointment within 48 hours', 'Daily vitals monitoring', 'Dietary and lifestyle modifications recommended', 'Follow-up assessment in 1 week'];
  } else if (riskScore >= 25) {
    recommendations = ['Regular check-ups every 3 months', 'Maintain active lifestyle', 'Monitor vitals weekly', 'Follow prescribed treatment plan'];
  } else {
    recommendations = ['Annual health check-up recommended', 'Maintain healthy diet and exercise', 'Stay up to date with vaccinations', 'Practice preventive healthcare'];
  }

  res.json({
    patient_id: patient.id, patient_name: patient.name,
    riskScore, riskLevel, riskColor, riskFactors,
    recommendations, latestVitals,
    totalDiagnoses: diagnoses.length, emergencyVisits: emergencies,
    analyzedAt: new Date().toISOString()
  });
});

// ─── AI TREATMENT PROTOCOL ────────────────────────────────────────
const treatmentProtocols = {
  'Heart Attack': { immediate: ['Administer Aspirin 325mg', 'ECG monitoring', 'Nitroglycerin sublingual', 'IV access'], tests: ['Troponin I/T', 'CK-MB', '12-lead ECG', 'Chest X-Ray'], specialist: 'Interventional Cardiologist', followUp: '24-48 hours with cardiology' },
  'Stroke': { immediate: ['CT Scan Head stat', 'Check blood glucose', 'BP management', 'NIH Stroke Scale assessment'], tests: ['CT Angiography', 'MRI Brain', 'Coagulation panel', 'CBC'], specialist: 'Neurologist', followUp: 'ICU monitoring, repeat imaging in 24h' },
  'Pneumonia': { immediate: ['SpO2 monitoring', 'Start empirical antibiotics', 'IV fluid management'], tests: ['Chest X-Ray', 'Sputum culture', 'Blood culture', 'CBC with differential'], specialist: 'Pulmonologist', followUp: '48-72 hours antibiotic response check' },
  'Asthma': { immediate: ['Nebulization with Salbutamol', 'SpO2 monitoring', 'Peak flow assessment'], tests: ['PFT', 'Chest X-Ray', 'Allergy panel', 'ABG if severe'], specialist: 'Pulmonologist', followUp: 'Follow-up in 1 week' },
  'Appendicitis': { immediate: ['NPO status', 'IV antibiotics', 'Surgical consultation', 'Pain management'], tests: ['Ultrasound Abdomen', 'CT Abdomen', 'CBC', 'CRP'], specialist: 'General Surgeon', followUp: 'Post-op follow-up in 1 week' },
  'Dengue': { immediate: ['IV fluid resuscitation', 'Platelet monitoring', 'Absolute bed rest', 'Avoid NSAIDs'], tests: ['NS1 Antigen', 'Dengue IgM/IgG', 'CBC daily', 'Liver function tests'], specialist: 'Infectious Disease', followUp: 'Daily CBC until platelet recovery' },
  'Malaria': { immediate: ['Start antimalarials', 'Fluid management', 'Fever management'], tests: ['Peripheral smear', 'Rapid malaria test', 'CBC', 'LFT/RFT'], specialist: 'Infectious Disease', followUp: 'Follow-up smear in 48-72 hours' },
};

app.post('/api/treatment-protocol', (req, res) => {
  const { conditions } = req.body;
  if (!conditions || !conditions.length) return res.status(400).json({ error: 'No conditions provided' });

  const protocols = [];
  conditions.forEach(condition => {
    const protocol = treatmentProtocols[condition];
    if (protocol) {
      protocols.push({ condition, ...protocol });
    }
  });

  // If no exact match, generate generic protocol
  if (protocols.length === 0) {
    protocols.push({
      condition: conditions[0],
      immediate: ['Vitals monitoring', 'Patient stabilization', 'Detailed history taking', 'Symptomatic treatment'],
      tests: ['CBC', 'CMP', 'Urinalysis', 'Relevant imaging'],
      specialist: 'Consulting Physician',
      followUp: 'Re-evaluation in 24-48 hours'
    });
  }

  res.json({ protocols, generatedAt: new Date().toISOString() });
});

// ─── DOCTOR AVAILABILITY ──────────────────────────────────────────
app.put('/api/doctors/:id/availability', (req, res) => {
  const { available } = req.body;
  db.prepare('UPDATE doctors SET available = ? WHERE id = ?').run(available ? 1 : 0, req.params.id);
  const doctor = db.prepare('SELECT * FROM doctors WHERE id = ?').get(req.params.id);
  broadcastDashboardStats();
  res.json(doctor);
});

// ─── PATIENT REPORT ───────────────────────────────────────────────
app.get('/api/patients/:id/report', (req, res) => {
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  const diagnoses = db.prepare('SELECT * FROM diagnoses WHERE patient_id = ? ORDER BY created_at DESC').all(req.params.id);
  const appointments = db.prepare('SELECT * FROM appointments WHERE patient_id = ? ORDER BY date DESC').all(req.params.id);
  const vitals = db.prepare('SELECT * FROM vitals WHERE patient_id = ? ORDER BY recorded_at DESC LIMIT 10').all(req.params.id);
  const prescriptions = db.prepare('SELECT * FROM prescriptions WHERE patient_id = ? ORDER BY created_at DESC').all(req.params.id);
  const emergencies = db.prepare('SELECT * FROM emergency_cases WHERE patient_id = ? ORDER BY created_at DESC').all(req.params.id);

  res.json({ patient, diagnoses, appointments, vitals, prescriptions, emergencies, generatedAt: new Date().toISOString() });
});

// ─── REAL-TIME VITALS SIMULATOR ────────────────────────────────────
const alertCooldowns = {}; // Track last alert time per patient
const ALERT_COOLDOWN_MS = 60000; // 60 second cooldown between alerts per patient

function simulateVitals() {
  const patients = db.prepare("SELECT id FROM patients").all();
  patients.forEach(p => {
    const lastVitals = db.prepare("SELECT * FROM vitals WHERE patient_id = ? ORDER BY recorded_at DESC LIMIT 1").get(p.id);
    const base = lastVitals || { heart_rate: 75, systolic_bp: 120, diastolic_bp: 80, spo2: 97, temperature: 98.6, respiratory_rate: 16 };

    const newVitals = {
      patient_id: p.id,
      heart_rate: Math.max(50, Math.min(150, base.heart_rate + (Math.random() * 6 - 3))),
      systolic_bp: Math.max(90, Math.min(180, base.systolic_bp + (Math.random() * 4 - 2))),
      diastolic_bp: Math.max(60, Math.min(110, base.diastolic_bp + (Math.random() * 4 - 2))),
      spo2: Math.max(88, Math.min(100, base.spo2 + (Math.random() * 1 - 0.5))),
      temperature: Math.max(96, Math.min(104, base.temperature + (Math.random() * 0.4 - 0.2))),
      respiratory_rate: Math.max(12, Math.min(30, base.respiratory_rate + (Math.random() * 2 - 1))),
    };

    // Round values
    newVitals.heart_rate = Math.round(newVitals.heart_rate);
    newVitals.systolic_bp = Math.round(newVitals.systolic_bp);
    newVitals.diastolic_bp = Math.round(newVitals.diastolic_bp);
    newVitals.spo2 = Math.round(newVitals.spo2 * 10) / 10;
    newVitals.temperature = Math.round(newVitals.temperature * 10) / 10;
    newVitals.respiratory_rate = Math.round(newVitals.respiratory_rate);

    db.prepare('INSERT INTO vitals (patient_id,heart_rate,systolic_bp,diastolic_bp,spo2,temperature,respiratory_rate) VALUES (?,?,?,?,?,?,?)')
      .run(newVitals.patient_id, newVitals.heart_rate, newVitals.systolic_bp, newVitals.diastolic_bp, newVitals.spo2, newVitals.temperature, newVitals.respiratory_rate);

    io.emit('vitals_update', newVitals);

    // Check for critical vitals (with cooldown to prevent repeating alerts)
    const isCritical = newVitals.heart_rate > 120 || newVitals.heart_rate < 55 || newVitals.spo2 < 92 || newVitals.systolic_bp > 160 || newVitals.temperature > 103;
    const now = Date.now();
    const lastAlert = alertCooldowns[p.id] || 0;
    if (isCritical && (now - lastAlert) > ALERT_COOLDOWN_MS) {
      alertCooldowns[p.id] = now;
      io.emit('vitals_alert', { ...newVitals, alert: 'Critical vitals detected!' });
    }
  });
}

// Simulate vitals every 30 seconds (reduced frequency to prevent notification spam)
setInterval(simulateVitals, 30000);

// ─── SOCKET.IO ─────────────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  socket.on('disconnect', () => console.log('Client disconnected:', socket.id));
  socket.on('request_vitals', (patientId) => {
    const vitals = db.prepare('SELECT * FROM vitals WHERE patient_id = ? ORDER BY recorded_at DESC LIMIT 20').all(patientId);
    socket.emit('vitals_history', { patientId, vitals });
  });
});

// ─── START SERVER ──────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🏥 MediQ Healthcare System running on http://localhost:${PORT}`);
  console.log(`📊 Dashboard: http://localhost:${PORT}`);
  console.log(`🔌 WebSocket: Active`);
  console.log(`💾 Database: healthcare.db\n`);
});
