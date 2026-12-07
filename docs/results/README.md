# Results

The notebooks write their results here, for example `first_model.md` from notebook 01. Add screenshots (confusion matrix, dashboard, alerts) as evidence for Output 4, and commit them.

## What is here

| File | What it shows | Test |
|---|---|---|
| `first_model.md` | Notebook 01: majority-class baseline against the first random forest on 48 unseen patients | T2 |
| `model_comparison.md` | Notebook 02: five approaches, cross-validation, the chosen model's metrics, alert-level replay and results by group | T2, T15–T17, T19 |
| `confusion_matrices.png`, `confusion_chosen_model.png` | Confusion matrices for every approach, and for the final decision | T2 |
| `feature_importance.png` | Which inputs the chosen model relies on most | T2 |
| `containers.md` | The whole system in four containers, and the API outage test with Mosquitto | T12, T27 |
| `test-output/pytest.txt`, `test-output/vitest.txt` | Full output of the 129 Python and 131 dashboard tests (6 and 7 Dec 2026) | All |
| `screenshots/01-login.png` | Sign-in page | T23 |
| `screenshots/02-caseload.png` | A clinician's 20 patients by risk group, from the API | T24 |
| `screenshots/03-not-your-patient.png` | Another clinician's patient refused | T4 |
| `screenshots/04-patient-verdict.png` | The model's verdict and probabilities beside the rule | T24 |
| `screenshots/05-reading-history.png` | Stored reading history with the chance of Critical | T5, T24 |
| `screenshots/06-critical-alert.png` | A Critical alert after a simulated deterioration | T3, T25 |
| `screenshots/07-acknowledged.png` | The alert acknowledged, and the heart-rate trend | T6, T25 |
| `screenshots/08-outage.png` | The banner while the API is unreachable | T26 |
| `screenshots/09-docker-patient.png` | The dashboard served from its container | T12 |
