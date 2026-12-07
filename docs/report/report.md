# Smart Vitals: an Intelligent Patient Monitoring System for MedLink Community Health Trust

**Technical report** · CMS22301 Intelligent Systems and Emerging Technologies · Ravensbourne University London\
**Student:** Md Toriqul Islam · **Student ID:** 98168824 · **Repository:** <https://github.com/turagahmed150-maker/smart-vital>

## 1. Introduction

MedLink Community Health Trust wants to monitor outpatients with chronic conditions at home, so that a deterioration is noticed in hours rather than at the next appointment. Each patient wears sensors that measure heart rate, blood oxygen (SpO2), blood pressure, temperature and, for patients with diabetes, blood glucose. The brief asks for a prototype Intelligent Patient Monitoring System (IPMS) that:
- takes these readings in continuously;
- classifies each one as Normal, Warning or Critical with a machine learning model;
- alerts the patient's own clinician when a reading is Critical;
- keeps a secure history;
- shows trends on a dashboard.

Smart Vitals does this end to end:
- **Devices:** 60 simulated wearables publish a reading every 3 seconds over MQTT.
- **API:** validates each reading, classifies it with a gradient boosting model that looks at the patient's recent history, stores it, and raises one alert per Critical episode for the assigned clinician.
- **Dashboard:** clinicians sign in through a web dashboard that shows only their own patients, the model's verdict and how sure it is, trends, alerts and per-patient thresholds.

The system is a teaching prototype, not a medical device. No real patient data is used at any stage.

The report follows the brief's outputs:
- **Section 2** compares the approaches (Output 1).
- **Sections 3 to 5** describe the requirements, data, architecture and implementation (Output 2).
- **Section 6** presents the testing (Output 4).
- **Section 7** covers the ethical, security, privacy and sustainability implications (Output 3).
- **Section 8** reflects on limitations.

## 2. Critical evaluation of approaches (Output 1)

### 2.1 Which model?

I compared a baseline and four learning approaches on the same simulated data (`docs/approaches.md`, `notebooks/02_model_comparison.ipynb`). The baseline is the points rule that labels the data, applied to each reading. The learning approaches were:
- **A:** logistic regression on the current reading.
- **B:** a random forest on the current reading (Breiman, 2001).
- **C:** a random forest on the current reading plus the patient's recent history.
- **D:** histogram-based gradient boosting on the same history features (Friedman, 2001; Ke et al., 2017), as implemented in scikit-learn (Pedregosa et al., 2011).

Two choices make the comparison honest:
- **Unseen patients.** Every approach was tested on 48 patients that no model saw during training. The split is by patient, so readings from one person never appear on both sides. The test patients were set aside before any model was tuned, so the scores were not flattered by choices made while looking at them (Géron, 2022).
- **Cross-validation.** Each approach was also cross-validated with five patient-grouped folds.

I chose recall for Critical as the main measure, because a missed Critical reading can cost a life while a false alarm costs a clinician's time. False alarms per 100 Normal readings measure the opposite risk. Accuracy alone would mislead: about 80% of readings are Normal, so a model that never raised an alert would still look accurate (Kelleher, Mac Namee and D'Arcy, 2020).

| Approach | Recall for Critical (5-fold CV) | F1 (macro) | False alarms per 100 Normal | Size, time per reading |
|---|---|---|---|---|
| Points rule on the reading | 0.837 ± 0.040 | 0.832 | 0.116 | — |
| A: logistic regression | 0.722 ± 0.068 | 0.669 | 0.327 | 1.5 KB, about 1 ms |
| B: random forest | 0.836 ± 0.046 | 0.829 | 0.113 | 9.8 MB, about 28 ms |
| C: random forest + history | 0.855 ± 0.051 | 0.855 | 0.087 | 7.0 MB, about 29 ms |
| **D: gradient boosting + history** | 0.853 ± 0.036 | **0.865** | **0.078** | **318 KB, 2.7 ms** |

Logistic regression was clearly worst. A single weight per vital cannot express that a heart rate can be dangerous both when too low and when too high. History helped both tree models, because deterioration in the simulation builds over several minutes. C and D were close on recall. D had the best F1 and the fewest false alarms, and it was 22 times smaller and about 10 times faster than C. It also produces well-spread probabilities, which I use for the decision threshold and show to the clinician. I chose D (ADR 3).

Two further decisions moved recall past my target of 0.90:
- **A lower Critical threshold.** The model answers Critical when its probability of Critical is at least 0.2, instead of taking the most likely class. This is justified because a missed alert is worse than a false one (assumption A16). When errors have unequal costs, the sensible decision is the one with the lowest expected cost, not the most probable class (Russell and Norvig, 2021).
- **A safety net against late reactions.** Testing showed the model reacted one reading late when a single vital crashed suddenly, because its history features still looked calm. I added a safety net modelled on NEWS2's single-parameter trigger (Royal College of Physicians, 2017): any one vital that scores 3 points makes the reading Critical at once.

On the unseen patients the final decision reaches:
- recall for Critical of **0.904**;
- 0.07 false alarms per 100 Normal readings;
- a macro F1 of 0.831;
- recall of 0.854 on readings with a missing vital, against 0.646 for the rule.

Replayed as alerts, it caught all 52 true Critical episodes.

### 2.2 Where should the processing happen?

The second comparison was edge against cloud (`docs/approaches.md`, comparison 2; ADR 4).
- **Edge only.** Running everything on the wearable gives instant decisions and sends little data. But the clinician still has to be told over the network, every device must be updated when the model changes, and the device would need the patient's history and custom limits.
- **Cloud only.** Running everything in the cloud keeps the model in one place and gives it the full history. But it makes no decision at all during a network outage.

I chose a split, with decisions made in the cloud and simple local control kept on the device, as in the higher deployment levels of Bahga and Madisetti (2014):
- **Cloud:** the model runs in the cloud.
- **Device:** each device runs the simple points rule, warns locally and buffers its readings when it cannot reach the broker.

I measured both sides:
- **Delay:** from a reading being taken to it being classified and stored took a median of 0.7 s (95th percentile 1.3 s), well inside the 3-second reading interval.
- **Outage:** with the broker stopped for 21 s, the devices raised 39 local warnings. When the broker returned they delivered all 1,273 buffered readings, so none was lost.

The split costs some duplication, because the rule exists in two places. The device buffer also covers only the link from device to broker. Surviving an outage of the API itself depends on the broker queueing messages for it (section 6). Message-queuing middleware gives persistent communication, delivering to a receiver that is not running at the time, but only as long as its queues last (Tanenbaum and Van Steen, 2007).

## 3. Requirements, assumptions and data

`docs/requirements-checklist.md` maps each requirement (R1 to R11) to the code and to the test that proves it. All eleven are met. One qualification: R7's data-protection assessment (`docs/ethics-security-checklist.md`) describes what a real deployment would need, because there is no real deployment to assess. The brief allows a patient-facing view but does not require one, and I did not build one (A25).

I recorded 26 assumptions as I made them (`docs/assumptions.md`). The most important are:
- the labels come from the module's points rule applied to each patient's true state, not from clinical outcomes (A2, A14);
- deterioration builds over 20 to 60 minutes rather than appearing in one reading (A15);
- a missed Critical is worse than a false alarm (A16);
- each clinician has 20 patients and no patient is shared (A6).

**Data.** Real patient data is not allowed (R7), so I wrote my own simulator (`simulator/`, `data/DATA_CARD.md`).
- **Patients:** 240 training patients. Each one's risk group follows from chronic conditions, previous admissions and age (R1). Each has personal baselines.
- **Episodes:** occasional deterioration episodes, more frequent for higher-risk patients.
- **Sensor faults:** sensor noise and 2% dropouts per vital.
- **Labels:** the points rule applied to the patient's true state, with 2% of labels deliberately flipped, so a model cannot score perfectly just by copying the rule.

The resulting 43,200 readings are 81% Normal, 10% Warning and 10% Critical. The live feed uses the same simulator with rarer deteriorations (A8), plus duplicate, delayed, impossible and stalled messages for R9.

## 4. System design and architecture

![Architecture](../architecture.png)

The architecture has four parts:
- **Edge:** 60 simulated wearables publish to an MQTT broker with QoS 1, one topic per patient (OASIS, 2014). Each device keeps the points rule and a buffer.
- **Cloud API:** a FastAPI service, run as one container. It subscribes to the broker, validates and classifies each reading, and stores readings, alerts, thresholds and an access log in SQLite. It also serves a REST API.
- **Dashboard:** a Next.js application whose own server stands between the browser and the API.
- **Containers:** Docker Compose starts the broker (Mosquitto), API, simulator and dashboard together with one command (T12). Every port listens on the local machine only.

I kept the API as a *modular monolith*: one service with separate modules for ingest, classification, alerts, thresholds and security. I did not split it into microservices. The pilot needs about 20 readings a second, and one instance handles about 50 (A19). Splitting it would add network hops and failure points without any measured need. The cost is that the API cannot be scaled per module. The modules already communicate through plain functions, so they could be separated later.

Six architecture decision records explain the main choices (`docs/adr/`):
- **ADR 1:** the first model.
- **ADR 2:** Next.js for the dashboard.
- **ADR 3:** the final model.
- **ADR 4:** the overall architecture and the edge/cloud split.
- **ADR 5:** access control.
- **ADR 6:** how the dashboard connects to the API.

## 5. Implementation

**Ingestion (R2, R9).** Each message is checked against a schema. A message seen before, by its message ID or by the same patient and time, is stored once: QoS 1 delivers *at least* once, so the receiver must be idempotent (Kleppmann, 2017). Physically impossible values, such as SpO2 above 100%, are removed and recorded rather than scored (A10). A reading older than the patient's latest is filed in the history at its own time but never changes the current status. A missing vital is carried forward for at most three readings when the model's history features are built.

**Classification (R3, R10).** For each reading the API builds the patient's last ten readings and computes 29 features: the risk group and diabetes status, the six current vitals, a count of missing vitals, and for heart rate, SpO2, systolic pressure, temperature and glucose the last value, the 3- and 10-reading averages and the trend. The model gives a probability for each class, and the 0.2 threshold and the red flags then decide.

A clinician can set limits for one patient, for example a COPD patient whose usual SpO2 is 92%. The model was trained on the default limits, so readings are first mapped onto the default scale, piecewise between the patient's limits and the default ones (`app/thresholds.py`). This means a custom limit changes both the model's decision and the explanation. A test shows SpO2 92% is Normal for a patient with COPD limits and Warning for another patient. The API records whether the model or a red flag decided.

**Alerts (R4).** The first Critical reading opens one alert for the episode, for the assigned clinician. The alert holds the patient ID, the reading time, every vital and the vitals that failed. Further Critical readings are counted on the same alert rather than raising new ones, to limit alarm fatigue. An alert resolves only after three Normal readings in a row. A missing vital does not count towards recovery, and a Warning resets the count. An alert not acknowledged within 45 seconds is escalated; 45 seconds stands in for 45 minutes at the real reading rate.

**Storage and access control (R5, R6).**
- **Passwords and tokens:** passwords are hashed with scrypt. Sessions are random 256-bit tokens, stored only as hashes, and they expire after 8 hours.
- **Patient routes:** every patient route returns 403 "This patient is not on your list" unless the patient belongs to the signed-in clinician. It gives the same answer for patients who do not exist.
- **Logging:** every view, change and refusal is logged.
- **Dashboard sign-in:** the dashboard signs in through its own server. That server keeps the token in an httpOnly, SameSite=Strict cookie that page scripts cannot read, forwards only an allowed list of routes, and refuses requests from other websites (ADR 6).

**Dashboard (R1, R5, R8, R10).** Each clinician sees their own patients grouped by risk, updating as new readings arrive. A patient's page shows:
- each vital with its normal range;
- trend charts;
- the reading history, which can be downloaded as CSV;
- alerts with acknowledgement;
- a threshold editor;
- the latest verdict, with whether the model or a red flag decided, the model's probability for each class, and what the threshold rule alone would say.

The clinician therefore sees how sure the model is and why it raised an alert, and makes the decision. The dashboard loads each patient's last 200 readings, then asks for new ones every second.

## 6. Testing and evaluation (Output 4)

**Automatic tests.** 129 Python tests pass. They cover:
- the rules, NEWS2, cleaning, the simulator, faults and features;
- the model;
- 29 tests that run the real API with the real model against a fresh database.

131 dashboard tests also pass. `docs/test-plan.md` lists 27 test cases, each linked to a requirement, with the evidence; screenshots are in `docs/results/screenshots/`.

**Model metrics.** On the 48 unseen patients the final decision reached:
- recall for Critical of 0.904 and macro F1 of 0.831;
- 0.07 false alarms per 100 Normal readings;
- against the patients' true state (before the label noise), 96.4% of Critical readings found.

The confusion matrix is in `docs/results/confusion_chosen_model.png`, and accuracy, precision and recall per class are in `docs/results/model_comparison.md`.

Results by group show a weakness:

| Group | Recall for Critical |
|---|---|
| High risk | 0.955 |
| Medium risk | 0.905 |
| Low risk | **0.866**, below my target |
| With diabetes | 0.896 |
| Without diabetes | 0.907 |

**System tests.**
- **Throughput:** 1,199 of 1,200 live readings were stored. The missing one was a deliberately stalled sensor (T1).
- **Delay:** the median from reading to stored was 0.7 s (T21).
- **Broker outage:** a 21-second outage lost no readings (T20).
- **Access control:** a clinician opening another clinician's patient gets 403 both in the API and on the dashboard (T4, T23).
- **Simulated deterioration:** the patient turned Critical with "a 91% chance of Critical", and one alert appeared and was acknowledged (T25).
- **Containers:** all four services started with `docker compose up --build`. Within 40 seconds the API was healthy, with the model loaded and readings arriving through Mosquitto. Signing in through the dashboard container and simulating a deterioration opened an alert for the right clinician (T12, `docs/results/containers.md`).

**A failure found by testing, and fixed (T27).** I stopped the *API*, rather than the broker, for 60 seconds. The dashboard behaved correctly throughout:
- it showed a warning banner;
- it marked the patients Offline;
- it raised no false alert;
- it reconnected by itself.

The readings themselves were another matter, and the test took three runs.
1. **Lightweight local broker (amqtt), used without Docker:** 63 seconds of one patient's readings were never stored. The devices' buffer protects only the link from device to broker, and this broker did not queue messages for the absent API.
2. **Mosquitto in the containers:** the API's persistent session (QoS 1, `clean_session=False`) worked, but about 15% of the outage minute's readings were still lost. Mosquitto keeps only 1,000 messages for an absent client by default, and 60 patients send about 1,200 a minute.
3. **Mosquitto with that limit raised to 100,000:** 1,129 readings were stored for the outage minute, against 1,124 in the minute before and 1,131 in the minute after. All were filed at the time they were taken, and no alert was raised wrongly.

The limit now covers about 80 minutes of API downtime at the pilot's rate. A longer outage would still lose data, so a real service would need a durable queue and alerts on the broker's queue length. Earlier, I corrected the dashboard's banner, which had claimed that no reading would be lost.

## 7. Ethical, security, privacy, sustainability and societal implications (Output 3)

The full checklist and a STRIDE threat model (Shostack, 2014) are in `docs/ethics-security-checklist.md`.

**Privacy.** Health data is special category data under UK GDPR. A real MedLink service would rely on Article 9(2)(h), the provision of health care (UK GDPR; Data Protection Act 2018), and would need a Data Protection Impact Assessment. Floridi (2013) argues that personal information is part of who a person is, not just something they own. On that view, even pseudonymous vitals deserve protection. My design minimises data in three ways:
- only a pseudonymous ID and six vitals travel over MQTT;
- glucose is dropped for patients without diabetes;
- names and conditions never leave the API.

Retention is not yet built. At the real rate the pilot would store about 9.4 GB of readings a year, so a rule such as 90 days of raw readings followed by summaries would be needed.

**Security.** Access control, hashed passwords and tokens, the access log and the cookie design are described in section 5. The threat model identifies what remains open:
- the prototype broker accepts anonymous, unencrypted connections, and only on the local machine (A18). A deployment needs TLS and per-device credentials;
- sign-in has no lockout;
- the model file must come from a trusted source, because loading a joblib file runs code.

**Safety and fairness.** The design favours catching Critical readings, through the 0.2 threshold and the red flags, and limits alarm fatigue with one alert per episode. Two fairness problems remain:
- the model is weaker for low-risk patients;
- pulse oximeters overestimate SpO2 in patients with darker skin (Sjoding et al., 2020), which my simulator does not model.

Both would need validation on real, representative data before any clinical use. Software like this would be a medical device and would need clinical safety work before use with patients.

**Sustainability and society.** The chosen model trains in under a second and is 30 times smaller than the first random forest, so its computing cost is negligible. The larger costs are storage and the radios on the wearables. Patients with poor signal or limited digital skills could be left out. The dashboard shows them as Offline rather than safe, but a real service would need devices with their own mobile connection and a non-digital fallback.

## 8. Limitations and critical reflection

**What works.** The system meets its brief end to end: readings flow from devices to the clinician with the model's verdict in about two seconds, and every requirement has a test.

**What does not, yet.**
- Low-risk recall (0.866) is below my target of 0.90.
- Readings survive an API outage only while the broker's queue lasts, about 80 minutes at the pilot's rate (T27). The local setup without Docker uses a broker that does not queue at all.
- Clinicians must keep the dashboard open: alerts reach them only on screen, with no pager, phone or email escalation.

**The biggest limitation is the data.** The labels come from a rule, so the model partly learns that rule, and its 0.904 recall says how well it recovers the rule under noise, not how well it predicts real deterioration. The simulator's choices about how deterioration builds favour history-based models, which may flatter approach D.

**What a real deployment would need:**
- validation on real, anonymised data with clinical outcomes;
- drift monitoring, which the stored probabilities already allow;
- TLS and per-device credentials;
- a retention rule;
- the trust's single sign-on;
- clinical safety approval.

**What I would do differently, and what I learned.**

I built the dashboard first, in Week 8, before any backend existed, and nothing was committed in Week 9 while I set up Python and Docker. The model, the API and the containers were then built in one compressed stretch in Week 10. The starter guide warned against exactly this: build a rough end-to-end "walking skeleton" first, then improve each part. Building the interface first meant building parts of it twice: its in-browser feed, sign-in and threshold storage were later replaced by calls to the API. If I started again, I would write the API contract and a thin, working path from simulator to dashboard in the first week. Then every later improvement would have landed on a system that already worked.

The most useful lesson came from testing failures rather than features. I had believed that QoS 1 and a buffer on each device meant no reading could be lost, and the dashboard's banner even said so. Stopping the API for a minute proved otherwise (T27). The buffer protected only the link from device to broker. The first broker did not queue messages for the absent API. Even Mosquitto lost readings until I found its default limit of 1,000 queued messages. The lesson was that a guarantee holds only along the whole path, and that defaults in infrastructure are decisions too. A claim of reliability needs a test that tries to break it.

On the modelling side, I learned why the module stresses splitting by patient and leading with recall for Critical rather than accuracy. A model that never raised an alert would still have looked about 80% accurate on my data. I also came to see the limits of my own results. Because the labels come from a rule, a recall of 0.904 shows how well the model recovers that rule under noise. It says nothing about how well it would predict real deterioration, and saying so plainly matters more than the number.

Finally, I used an AI coding assistant throughout (Appendix D). It made it possible to build and test far more than I could have alone in the time. It also meant I had to check its output rather than trust it: one figure it first wrote for the training data's label mix was wrong and had to be corrected against the data. Working this way taught me that verifying evidence is as much a part of engineering as writing code.

## 9. References

Bahga, A. and Madisetti, V. (2014) *Internet of things: a hands-on approach*. Atlanta, GA: VPT.

Breiman, L. (2001) 'Random forests', *Machine Learning*, 45(1), pp. 5–32.

*Data Protection Act 2018*, c. 12. London: The Stationery Office.

Floridi, L. (2013) *The ethics of information*. Oxford: Oxford University Press.

Friedman, J.H. (2001) 'Greedy function approximation: a gradient boosting machine', *The Annals of Statistics*, 29(5), pp. 1189–1232.

Géron, A. (2022) *Hands-on machine learning with Scikit-Learn, Keras and TensorFlow*. 3rd edn. Sebastopol, CA: O'Reilly Media.

Ke, G., Meng, Q., Finley, T., Wang, T., Chen, W., Ma, W., Ye, Q. and Liu, T.-Y. (2017) 'LightGBM: a highly efficient gradient boosting decision tree', in *Advances in Neural Information Processing Systems 30*. Red Hook, NY: Curran Associates, pp. 3146–3154.

Kelleher, J.D., Mac Namee, B. and D'Arcy, A. (2020) *Fundamentals of machine learning for predictive data analytics: algorithms, worked examples, and case studies*. 2nd edn. Cambridge, MA: MIT Press.

Kleppmann, M. (2017) *Designing data-intensive applications*. Sebastopol, CA: O'Reilly Media.

OASIS (2014) *MQTT Version 3.1.1*. Edited by A. Banks and R. Gupta. OASIS Standard.

Pedregosa, F., Varoquaux, G., Gramfort, A., Michel, V., Thirion, B., Grisel, O., Blondel, M., Prettenhofer, P., Weiss, R., Dubourg, V., Vanderplas, J., Passos, A., Cournapeau, D., Brucher, M., Perrot, M. and Duchesnay, É. (2011) 'Scikit-learn: machine learning in Python', *Journal of Machine Learning Research*, 12, pp. 2825–2830.

Royal College of Physicians (2017) *National Early Warning Score (NEWS) 2: standardising the assessment of acute-illness severity in the NHS*. London: RCP.

Russell, S. and Norvig, P. (2021) *Artificial intelligence: a modern approach*. 4th edn. Hoboken, NJ: Pearson.

Shostack, A. (2014) *Threat modeling: designing for security*. Indianapolis, IN: Wiley.

Sjoding, M.W., Dickson, R.P., Iwashyna, T.J., Gay, S.E. and Valley, T.S. (2020) 'Racial bias in pulse oximetry measurement', *New England Journal of Medicine*, 383(25), pp. 2477–2478.

Tanenbaum, A.S. and Van Steen, M. (2007) *Distributed systems: principles and paradigms*. 2nd edn. Upper Saddle River, NJ: Pearson Prentice Hall.

*UK General Data Protection Regulation* (Regulation (EU) 2016/679 as retained in UK law by the European Union (Withdrawal) Act 2018).

## Appendices

- **A. User guide:** `README.md`, `app/README.md`, `dashboard/README.md`.
- **B. Test evidence:** `docs/test-plan.md`, `docs/results/`.
- **C. Progress log:** `docs/progress-log.md`.
- **D. Use of AI tools:** below.

## Appendix D: Use of AI tools

I used an AI coding assistant, **Claude Code (Anthropic)**, running in Visual Studio Code, throughout this project, from November to December 2026. This section sets out what it did, what I did and how its work was checked, as the university's regulations on AI require.

**How I worked with it.** I worked in phases. For each phase I set the goal and the rules from the brief and the starter guide. The assistant proposed options and produced the code or text. I ran and previewed the result on my own machine, and approved it before it was committed to the repository.

**What the AI assistant did**
- **Code:** wrote most of the code, from my instructions and decisions:
  - the patient simulator and training data generator;
  - the model notebooks and the model comparison;
  - the FastAPI backend (MQTT ingest, classification, alerts, storage, access control);
  - the Python and dashboard tests;
  - the Dockerfiles and Docker Compose set-up;
  - the clinician dashboard and its connection to the API.
- **Design and late fixes:** audited the dashboard against a design checklist and redesigned it, recording the direction in `dashboard/DESIGN.md`; fixed the history chart so it no longer joins readings across a gap in the feed; added the 30 min / All range switch.
- **Running the system:** ran the tests, the end-to-end measurements and the container tests, and captured the screenshots in `docs/results/`.
- **Documents:** drafted the written documents:
  - the requirements checklist, test plan, assumptions log, ADRs and data card;
  - the ethics and security checklist, the design plan write-up and the presentation plan;
  - this report, including the reflection in section 8, drafted from the record of the project;
  - the slide deck (`docs/report/Smart-Vitals-presentation.pptx`), built from screenshots of the running dashboard.

**What I did**
- **Brief:** chose how to interpret the brief, and set the requirements and the rules the work had to follow.
- **Decisions:** chose between the options the assistant presented. The decisions and the evidence behind them are recorded in the architecture decision records (`docs/adr/`).
- **Review:** previewed and approved each phase before it was committed.
- **Testing by hand:** used the running dashboard myself and reported problems, such as the history chart drawing a line across a gap in the readings, which the assistant then fixed.

**How the work was checked.** I did not take the assistant's output on trust:
- Every result in the report comes from the code in the repository and can be reproduced from it.
- Figures were checked against the data. One figure the assistant first wrote for the training data's label mix was wrong and was corrected (section 8).
- Tests were designed to break the system, not only to confirm it. Stopping the API (T27) showed that a claim of no lost readings was wrong, which led to the fix in the broker's settings.

**Responsibility.** I have read the code and documents submitted, and I take responsibility for them. No real patient data was given to the AI tool or used anywhere in the project.
