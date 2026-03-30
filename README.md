# MediQ

MediQ is a smart healthcare operations platform built to simplify patient management, diagnosis support, emergency handling, and hospital workflow monitoring from one unified dashboard.

This project was created at the **Genisys 1.0 Hackathon**.

## Overview

MediQ brings together multiple hospital workflows into a single web application:

- Patient registration and profile management
- AI-inspired symptom analysis and preliminary diagnosis support
- Smart queue and priority-based patient flow
- Appointment scheduling
- Emergency triage and alerting
- Real-time vitals monitoring
- Bed and ward management
- Doctor management and availability tracking
- Digital records, prescriptions, risk scoring, and treatment guidance

## Key Features

### Smart Patient Management
- Register new patients with personal, medical, and emergency details
- Search and browse patient records quickly
- View diagnoses, prescriptions, appointments, and vitals in one place

### Diagnosis Support
- Symptom-based preliminary diagnosis
- Severity scoring and specialty recommendation
- Suggested tests and AI-generated notes
- Auto-queueing patients based on urgency

### Emergency & Monitoring
- Emergency case reporting with triage classification
- Live vitals updates using Socket.IO
- Critical vitals alerts for rapid response
- Dashboard stats that update in real time

### Hospital Operations
- Appointment scheduling for departments and doctors
- Queue tracking with wait-time visibility
- Bed occupancy and ward-wise availability management
- Doctor directory with availability controls

### Clinical Assistance
- Prescription generation with allergy and drug interaction checks
- Patient risk score calculation based on age, vitals, history, and diagnosis data
- Treatment protocol suggestions for common conditions
- Built-in health assistant chat experience

## Tech Stack

- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express.js
- **Database:** SQLite with `better-sqlite3`
- **Realtime:** Socket.IO

## Project Structure

```text
MediQ/
├── public/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── server.js
├── healthcare.db
├── package.json
└── README.md
```

## Getting Started

### Prerequisites

- Node.js
- npm

### Installation

```bash
npm install
```

### Run the Project

```bash
npm start
```

The app will start on:

```text
http://localhost:3000
```

## Demo Data

The project includes seeded sample data for:

- Patients
- Doctors
- Appointments
- Queue entries
- Beds
- Vitals

This makes it easy to run the project locally and explore the full workflow without manual setup.

## API Highlights

Some of the main backend routes include:

- `GET /api/patients`
- `POST /api/patients`
- `POST /api/diagnosis`
- `GET /api/appointments`
- `POST /api/appointments`
- `GET /api/queue`
- `POST /api/emergency`
- `GET /api/vitals/:patientId`
- `GET /api/doctors`
- `GET /api/dashboard/stats`
- `POST /api/prescriptions/generate`
- `GET /api/patients/:id/risk-score`

## Why MediQ?

Healthcare systems often rely on disconnected tools for patient intake, monitoring, triage, records, and operations. MediQ aims to bring these workflows together into one faster, smarter, and more responsive platform for hospitals and clinics.

## Hackathon Note

MediQ was designed and developed during **Genisys 1.0 Hackathon** as a rapid innovation project focused on improving healthcare workflow automation and decision support.

## Future Improvements

- Secure authentication and role-based access
- Cloud deployment and multi-hospital support
- EHR integration
- More advanced AI/ML diagnosis models
- Analytics and reporting dashboards
- SMS/email notifications for patients and staff

## License

This project is built for hackathon/demo purposes. Add a license if you plan to publish or distribute it publicly.
