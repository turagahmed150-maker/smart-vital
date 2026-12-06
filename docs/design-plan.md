# Design plan

**Name:** Md Toriqul Islam · **Student ID:** 98168824

The plan pitched in Week 7, written up on 6 December from the decisions recorded in the ADRs. Short answers; each one points to where the decision is justified in full.

## 1. Your two comparisons (Output 1)
- **Which model?** Five approaches on the same patients: the points rule (baseline), logistic regression, a random forest, a random forest with recent history, and gradient boosting with recent history.
- **Where does the processing happen?** Edge, cloud, or a split between them.
- **How I judge them:** recall for Critical on patients the model never saw, false alarms per 100 Normal readings, macro F1, recall with a vital missing, size and speed. For the processing question: time from reading to decision, behaviour in an outage, and privacy.
- Details: `docs/approaches.md`, ADR 3, ADR 4.

## 2. Data (R2, R7, R9)
- **Source:** my own Python simulator (`simulator/`). No real patient data, and the course demo data is not submitted as mine.
- **Patients and readings:** 240 patients whose risk group follows from their conditions, admissions and age. One reading a minute, with occasional deterioration episodes.
- **Labels:** the module's points rule applied to each patient's true state, with 2% flipped.
- **Problems built in for R9:** dropouts, impossible values, duplicates, late messages and stalled sensors, all switched on in the live feed.
- Details: `data/DATA_CARD.md`.

## 3. Your model (R3, Output 4)
- **Inputs (29 features):**
  - risk group and diabetes status;
  - the six latest vitals;
  - for heart rate, SpO2, systolic pressure, temperature and glucose: the last value, the 3- and 10-reading averages and the trend;
  - a count of missing vitals.

  The patient ID is never an input.
- **Models tried:** the five in section 1.
- **Main measure:** recall for Critical on unseen patients, with a split by patient. **Target:** at least 0.90, with at most 1 false alarm per 100 Normal readings.
- **Result:** gradient boosting with a 0.2 threshold and NEWS2-style red flags reached 0.904 (ADR 3, `docs/results/model_comparison.md`).

## 4. Architecture (R11)
- **Edge:** the wearables publish over MQTT. Each device also runs the points rule and buffers its readings, so it keeps warning when the cloud is unreachable.
- **Cloud:** a FastAPI service validates, classifies and stores each reading, and raises alerts.
- **Dashboard:** a Next.js dashboard with its own server in front of the API.
- **Containers:** broker, API, simulator and dashboard all run in containers with Docker Compose.
- **Why:** the model needs each patient's history, which lives in the cloud. The edge rule covers outages. Details: ADR 4, ADR 6.

## 5. Alerts, history and dashboard (R4, R6, R8, R10)
- **Alerts:** a Critical reading opens one alert per episode for the assigned clinician, with patient ID, time and vitals. It escalates if unacknowledged and resolves after three Normal readings.
- **History:** every reading and alert is stored in SQLite.
- **Dashboard:** each clinician sees their own patients by risk, with trend charts, reading history, alerts with acknowledgement, the model's verdict and confidence, and a per-patient threshold editor whose changes the API applies and audits.

## 6. Security and privacy (R5, R7)
- **Sign-in:** hashed passwords and expiring tokens. The API answers 403 for any patient not assigned to the clinician, and logs every access (ADR 5).
- **Dashboard:** the token is held in an httpOnly cookie by the dashboard's server (ADR 6).
- **Data:** only a pseudonymous ID and vitals travel over MQTT, and only simulated data is used.

## 7. The tension (Output 3)
Catching every Critical reading against alarm fatigue. A lower threshold and red flags miss fewer deteriorations but raise more alerts; one alert per episode keeps the extra alerts manageable. A second tension: privacy against clinical usefulness. Clinicians need the stored history, so readings must leave the device. Details: `docs/ethics-security-checklist.md`.

## 8. Key assumptions
- The labels come from a rule, not clinical outcomes.
- Deterioration builds over 20 to 60 minutes.
- A missed Critical is worse than a false alarm.
- Each clinician has 20 patients, and no patient is shared.

All 26 assumptions are in `docs/assumptions.md`.

## 9. Architecture sketch
`docs/architecture.png`.

## 10. Biggest risk and plan B
**Risk:** a model that is never connected to the rest of the system, or a live demo that fails on the day.

**Plan B:**
- build the system end to end first, then improve each part;
- keep the points rule as both the baseline and the edge fallback;
- have the dashboard's browser-only demonstration mode and the screenshots in `docs/results/screenshots/` ready if the live system fails.
